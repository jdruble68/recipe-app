// Dawn's Family Recipe Hub — Local Companion Server
// Enables live recipe pulling from any URL (Pioneer Woman, How Sweet Eats, Food Network, Pinterest, AllRecipes, etc.)
// and live Chef Recipe Search with zero CORS restrictions.

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { URL } = require("url");

const PORT = process.env.PORT || 3456;
const ROOT_DIR = __dirname;
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : (fs.existsSync("/data") ? "/data" : ROOT_DIR);
const PROFILES_FILE = path.join(DATA_DIR, "profiles.json");
const DATABASE_URL = process.env.DATABASE_URL || "";

let dbPool = null;
let dbReadyPromise = null;

function initDatabase() {
  if (!DATABASE_URL) return Promise.resolve(false);
  if (dbReadyPromise) return dbReadyPromise;

  dbReadyPromise = (async () => {
    try {
      const { Pool } = require("pg");
      const isInternal = /localhost|127\.0\.0\.1|\.internal/i.test(DATABASE_URL);
      dbPool = new Pool({
        connectionString: DATABASE_URL,
        ssl: isInternal ? false : { rejectUnauthorized: false },
        max: 10,
        idleTimeoutMillis: 30000
      });

      await dbPool.query(`
        CREATE TABLE IF NOT EXISTS app_settings (
          key TEXT PRIMARY KEY,
          value JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await dbPool.query(`
        CREATE TABLE IF NOT EXISTS profile_states (
          profile_id TEXT PRIMARY KEY,
          state JSONB NOT NULL,
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      // One-time migration from local JSON files if Postgres tables are empty
      const existingSettings = await dbPool.query("SELECT value FROM app_settings WHERE key = 'profiles_store'");
      if (existingSettings.rows.length === 0) {
        const localStore = loadProfilesStoreFromFile();
        await dbPool.query(
          "INSERT INTO app_settings (key, value) VALUES ('profiles_store', $1::jsonb) ON CONFLICT (key) DO NOTHING",
          [JSON.stringify(localStore)]
        );
        for (const p of localStore.profiles) {
          const stateFile = getStateFileForProfile(p.id);
          if (fs.existsSync(stateFile)) {
            try {
              const raw = JSON.parse(fs.readFileSync(stateFile, "utf-8"));
              const stateObj = raw && raw.state !== undefined ? raw.state : raw;
              if (stateObj) {
                await dbPool.query(
                  "INSERT INTO profile_states (profile_id, state) VALUES ($1, $2::jsonb) ON CONFLICT (profile_id) DO NOTHING",
                  [sanitizeProfileId(p.id), JSON.stringify(stateObj)]
                );
              }
            } catch (_) {}
          }
        }
      }

      console.log("🐘 Connected to PostgreSQL database successfully");
      return true;
    } catch (err) {
      console.error("⚠️ PostgreSQL init failed, falling back to JSON files:", err.message);
      dbPool = null;
      return false;
    }
  })();

  return dbReadyPromise;
}

const DEFAULT_DAWN_PROFILE = {
  id: "dawn",
  name: "Dawn's Family Table",
  emoji: "🤠",
  members: "Dawn, Husband, Grace & Mom",
  subtitle: "❤️ Dawn, Husband, Grace & Mom • 🐟 Seasoned Salmon/Shrimp + Grace's Swap • 🍠 Sweet Potato Split",
  dietary: {
    glutenFree: true,
    dairyFree: true,
    noSourCream: true,
    noSeafood: false,
    vegetarian: false,
    nutFree: false,
    lowCarb: false,
    seafoodSwapBar: true,
    dislikes: "sour cream, cream cheese"
  },
  stores: ["Aldi", "Publix", "Walmart", "Food Lion"],
  isDefault: true
};

function sanitizeProfileId(rawId) {
  const cleaned = String(rawId || "dawn")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || "dawn";
}

function getStateFileForProfile(profileId) {
  const safeId = sanitizeProfileId(profileId);
  if (safeId === "dawn") {
    const dataPath = path.join(DATA_DIR, "family-state.json");
    if (DATA_DIR !== ROOT_DIR && !fs.existsSync(dataPath) && fs.existsSync(path.join(ROOT_DIR, "family-state.json"))) {
      return path.join(ROOT_DIR, "family-state.json");
    }
    return dataPath;
  }
  return path.join(DATA_DIR, `state-${safeId}.json`);
}

function hashPin(pin) {
  return crypto.createHash("sha256").update(`recipeapp:${String(pin)}`).digest("hex");
}

function loadProfilesStoreFromFile() {
  try {
    if (fs.existsSync(PROFILES_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(PROFILES_FILE, "utf-8"));
      if (parsed && Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        return {
          adminPinHash: parsed.adminPinHash || null,
          profiles: parsed.profiles
        };
      }
    }
  } catch (err) {
    console.warn("Could not read profiles.json:", err.message);
  }
  return {
    adminPinHash: null,
    profiles: [DEFAULT_DAWN_PROFILE]
  };
}

async function loadProfilesStore() {
  await initDatabase();
  if (dbPool) {
    try {
      const res = await dbPool.query("SELECT value FROM app_settings WHERE key = 'profiles_store'");
      if (res.rows.length > 0 && res.rows[0].value && Array.isArray(res.rows[0].value.profiles)) {
        return {
          adminPinHash: res.rows[0].value.adminPinHash || null,
          profiles: res.rows[0].value.profiles
        };
      }
    } catch (err) {
      console.warn("PostgreSQL loadProfilesStore error:", err.message);
    }
  }
  return loadProfilesStoreFromFile();
}

async function saveProfilesStore(store) {
  await initDatabase();
  if (dbPool) {
    await dbPool.query(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES ('profiles_store', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify(store)]
    );
    return;
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(PROFILES_FILE, JSON.stringify(store, null, 2), "utf-8");
}

async function loadProfileState(profileId) {
  const safeId = sanitizeProfileId(profileId);
  await initDatabase();
  if (dbPool) {
    const res = await dbPool.query("SELECT state FROM profile_states WHERE profile_id = $1", [safeId]);
    if (res.rows.length > 0) {
      return { ok: true, state: res.rows[0].state };
    }
    return { ok: true, state: null };
  }
  const stateFile = getStateFileForProfile(safeId);
  if (fs.existsSync(stateFile)) {
    const raw = fs.readFileSync(stateFile, "utf-8");
    return JSON.parse(raw);
  }
  return { ok: true, state: null };
}

async function saveProfileState(profileId, stateObj) {
  const safeId = sanitizeProfileId(profileId);
  await initDatabase();
  if (dbPool) {
    await dbPool.query(
      `INSERT INTO profile_states (profile_id, state, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (profile_id) DO UPDATE SET state = EXCLUDED.state, updated_at = NOW()`,
      [safeId, JSON.stringify(stateObj)]
    );
    return;
  }
  const stateFile = getStateFileForProfile(safeId);
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(stateFile, JSON.stringify({ ok: true, state: stateObj }, null, 2), "utf-8");
}

async function deleteProfileState(profileId) {
  const safeId = sanitizeProfileId(profileId);
  await initDatabase();
  if (dbPool) {
    await dbPool.query("DELETE FROM profile_states WHERE profile_id = $1", [safeId]);
    return;
  }
  const stateFile = getStateFileForProfile(safeId);
  if (fs.existsSync(stateFile)) {
    try { fs.unlinkSync(stateFile); } catch (_) {}
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 5 * 1024 * 1024) {
        req.destroy();
        reject(new Error("Payload too large"));
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml"
};

// Built-in instant Chef Catalog fallback & accelerator so searches for popular Pioneer Woman,
// How Sweet Eats, Ina Garten, Skinnytaste & Defined Dish meals always return rich results even if a site rate-limits search
const CHEF_CATALOG = [
  {
    title: "Pioneer Woman's Salisbury Steak with Onion Gravy",
    chef: "The Pioneer Woman (Ree Drummond)",
    sourceUrl: "https://www.thepioneerwoman.com/food-cooking/recipes/a9916/salisbury-steak-recipe/",
    prepTime: "15 min",
    cookTime: "25 min",
    ingredients: [
      "2 lbs lean ground beef",
      "1/2 cup seasoned breadcrumbs",
      "1 large egg",
      "2 tbsp Worcestershire sauce",
      "1 tsp dry mustard",
      "4 tbsp salted butter",
      "2 large yellow onions, thinly sliced",
      "1/4 cup all-purpose flour",
      "3 cups beef broth",
      "1 tsp seasoned salt & black pepper"
    ],
    steps: [
      "Mix ground beef, breadcrumbs (auto-swapped to GF!), egg, 1 tbsp Worcestershire, dry mustard, salt, and pepper; shape into 6 oval patties.",
      "Brown patties in a large skillet for 4 minutes per side; transfer to a plate.",
      "In the same skillet, melt butter (plant butter) and caramelize the sliced onions for 10 minutes.",
      "Sprinkle in flour (GF 1-to-1 flour), cook 1 minute, then whisk in beef broth and remaining Worcestershire.",
      "Return Salisbury steaks to the onion gravy and simmer 10 minutes until cooked through."
    ]
  },
  {
    title: "Pioneer Woman's Chicken Tortilla Soup",
    chef: "The Pioneer Woman (Ree Drummond)",
    sourceUrl: "https://www.thepioneerwoman.com/food-cooking/recipes/a11595/chicken-tortilla-soup/",
    prepTime: "15 min",
    cookTime: "30 min",
    ingredients: [
      "2 lbs boneless skinless chicken breasts, cooked and shredded",
      "2 tbsp olive oil",
      "1 large onion, diced",
      "2 bell peppers, diced",
      "4 cloves garlic, minced",
      "1 tbsp ground cumin & 1 tbsp chili powder",
      "6 cups chicken broth",
      "1 can (14.5 oz) diced tomatoes",
      "1 can (15 oz) black beans, rinsed",
      "1 cup frozen corn",
      "8 corn tortillas, cut into strips",
      "2 avocados, diced"
    ],
    steps: [
      "Sauté diced onion, bell peppers, and garlic in olive oil with cumin and chili powder for 5 minutes.",
      "Pour in chicken broth, diced tomatoes, black beans, corn, and shredded chicken. Simmer 20 minutes.",
      "Bake or crisp the corn tortilla strips at 400°F for 8 minutes until crunchy.",
      "Serve soup topped with crispy GF corn tortilla strips and fresh diced avocado (no sour cream needed!)."
    ]
  },
  {
    title: "Pioneer Woman's 16-Minute Honey-Chipotle Glazed Salmon (or Chicken)",
    chef: "The Pioneer Woman (Ree Drummond)",
    sourceUrl: "https://www.thepioneerwoman.com/food-cooking/recipes/",
    prepTime: "5 min",
    cookTime: "12 min",
    ingredients: [
      "3 fresh salmon fillets (6 oz each)",
      "3 tbsp honey",
      "2 tbsp Dijon mustard",
      "1.5 tsp smoked paprika & chili powder",
      "1 tsp garlic powder",
      "1 large lime, juiced",
      "2 tbsp olive oil"
    ],
    steps: [
      "Season salmon fillets (and Grace's chicken swap on a separate pan) with smoked paprika, chili powder, garlic powder, salt, and pepper.",
      "Whisk honey, Dijon mustard, lime juice, and olive oil.",
      "Sear or roast at 425°F for 12 minutes, brushing generously with the honey-lime glaze!"
    ]
  },
  {
    title: "Pioneer Woman's Beef Stroganoff (Remade without Sour Cream!)",
    chef: "The Pioneer Woman (Ree Drummond)",
    sourceUrl: "https://www.thepioneerwoman.com/food-cooking/recipes/",
    prepTime: "15 min",
    cookTime: "25 min",
    ingredients: [
      "2 lbs top sirloin steak, cut into strips",
      "4 tbsp salted butter",
      "12 oz sliced cremini mushrooms",
      "1 medium yellow onion, diced",
      "3 cloves garlic, minced",
      "3 tbsp all-purpose flour",
      "2 cups beef broth",
      "1 tbsp Worcestershire sauce",
      "1 tsp Dijon mustard",
      "1/2 cup sour cream",
      "12 oz wide egg noodles"
    ],
    steps: [
      "Sear seasoned sirloin strips quickly in 2 tbsp plant butter; transfer to a plate.",
      "Sauté mushrooms, onion, and garlic in remaining plant butter for 6 minutes until browned.",
      "Sprinkle in GF flour, whisk in GF beef broth, Worcestershire, and Dijon mustard.",
      "Stir in the savory broth-oat-milk velouté swap (instead of sour cream!) and return beef to the skillet. Serve over Jovial GF Egg Noodles."
    ]
  },
  {
    title: "Pioneer Woman's Sheet Pan Cajun Sausage, Shrimp, Corn & Potatoes",
    chef: "The Pioneer Woman (Ree Drummond)",
    sourceUrl: "https://www.thepioneerwoman.com/food-cooking/recipes/",
    prepTime: "10 min",
    cookTime: "25 min",
    ingredients: [
      "1.25 lbs large peeled & deveined shrimp",
      "1 lb smoked andouille or mild sausage, sliced into coins",
      "3 ears corn, cut into 2-inch rounds",
      "4 tbsp salted butter, melted",
      "1 tbsp Old Bay or Cajun seasoning",
      "3 cloves garlic, minced",
      "1 lemon, cut into wedges"
    ],
    steps: [
      "Preheat oven to 425°F. Roast potatoes and corn rounds with half the melted plant butter and Old Bay for 15 minutes.",
      "Add sliced sausage and seasoned shrimp to the sheet pan (keep Grace's chicken/sausage portion on a separate small tray).",
      "Roast 8-10 more minutes until shrimp are pink and sizzling; squeeze fresh lemon over top."
    ]
  },
  {
    title: "How Sweet Eats: Crispy Firecracker Chicken (or Shrimp) Meatballs",
    chef: "Jessica Merchant (How Sweet Eats)",
    sourceUrl: "https://www.howsweeteats.com/",
    prepTime: "10 min",
    cookTime: "15 min",
    ingredients: [
      "1.5 lbs ground chicken",
      "1/2 cup panko breadcrumbs",
      "1 large egg",
      "3 cloves garlic, minced",
      "1/3 cup honey",
      "3 tbsp soy sauce",
      "1 tbsp rice vinegar",
      "1 tsp smoked paprika & garlic powder",
      "2 cups jasmine rice",
      "1 bunch green onions, sliced"
    ],
    steps: [
      "Preheat oven to 425°F. Mix ground chicken, GF breadcrumbs, egg, garlic powder, salt, and pepper; roll into meatballs and bake 15 minutes.",
      "Whisk honey, GF tamari, rice vinegar, garlic, and smoked paprika in a skillet for 2 minutes until bubbly.",
      "Toss hot meatballs in the sticky glaze and serve over jasmine rice."
    ]
  },
  {
    title: "How Sweet Eats: Sheet Pan Honey-Mustard Salmon & Crispy Potatoes",
    chef: "Jessica Merchant (How Sweet Eats)",
    sourceUrl: "https://www.howsweeteats.com/",
    prepTime: "10 min",
    cookTime: "20 min",
    ingredients: [
      "3 fresh salmon fillets (6 oz each)",
      "3 tbsp Dijon mustard",
      "3 tbsp honey",
      "1 tbsp apple cider vinegar",
      "1 tsp smoked paprika & garlic powder",
      "1 bunch broccolini or asparagus",
      "3 tbsp olive oil"
    ],
    steps: [
      "Roast divided sweet potatoes (Dawn & Mom) and regular potatoes (Husband & Grace) at 425°F for 12 minutes.",
      "Whisk Dijon, honey, apple cider vinegar, smoked paprika, and garlic powder.",
      "Brush glaze over the 3 salmon fillets (and Grace's chicken tenders on a separate tray) and bake 12-14 minutes."
    ]
  },
  {
    title: "Ina Garten's (Barefoot Contessa)Weeknight Lemon Skillet Chicken",
    chef: "Ina Garten (Barefoot Contessa)",
    sourceUrl: "https://www.foodnetwork.com/",
    prepTime: "10 min",
    cookTime: "25 min",
    ingredients: [
      "2 lbs boneless chicken breasts or thighs",
      "1/4 cup olive oil",
      "4 cloves garlic, minced",
      "1/3 cup dry white wine or chicken broth",
      "2 lemons (1 zested & juiced, 1 sliced)",
      "2 tsp fresh thyme & oregano",
      "2 tbsp salted butter"
    ],
    steps: [
      "Sear seasoned chicken in olive oil in a hot cast-iron skillet for 5 minutes per side.",
      "Add garlic, lemon slices, thyme, oregano, lemon juice, and GF chicken broth.",
      "Bake or simmer 12-15 minutes, then swirl in 2 tbsp plant butter for a glossy lemon-herb pan sauce."
    ]
  },
  {
    title: "The Defined Dish: Hibachi-Style Steak & Shrimp Bowls with Ginger Drizzle",
    chef: "Alex Snodgrass (The Defined Dish)",
    sourceUrl: "https://thedefineddish.com/",
    prepTime: "15 min",
    cookTime: "15 min",
    ingredients: [
      "1.5 lbs sirloin steak, cubed",
      "1 lb large peeled shrimp",
      "1/3 cup soy sauce",
      "3 tbsp salted butter",
      "2 zucchini, diced",
      "1 yellow onion, diced",
      "2 cups jasmine rice",
      "2 tbsp toasted sesame oil & 3 cloves garlic"
    ],
    steps: [
      "Cook jasmine rice. Sauté diced zucchini and onion in sesame oil until crisp-tender.",
      "Sear cubed sirloin steak (Grace gets extra steak!) in plant butter, garlic, and GF tamari.",
      "In the last 4 minutes, sear the seasoned shrimp separately with garlic-tamari plant butter."
    ]
  },
  {
    title: "Skinnytaste: Crispy Air-Fryer / Oven Blackened Salmon Bites & Mango Avocado Salsa",
    chef: "Gina Homolka (Skinnytaste)",
    sourceUrl: "https://www.skinnytaste.com/",
    prepTime: "10 min",
    cookTime: "10 min",
    ingredients: [
      "1.5 lbs skinless salmon fillets, cubed into bite-size pieces",
      "1.5 tsp smoked paprika",
      "1 tsp garlic powder, onion powder & cumin",
      "2 ripe avocados, diced",
      "1 cup diced mango or cherry tomatoes",
      "1/4 cup diced red onion & fresh cilantro",
      "2 limes, juiced",
      "2 cups cooked rice"
    ],
    steps: [
      "Toss cubed salmon in one bowl and Grace's cubed chicken in another bowl with olive oil, smoked paprika, cumin, garlic powder, and salt.",
      "Air-fry or roast at 425°F for 8-10 minutes until crispy on the outside.",
      "Serve over rice or sweet potatoes topped with fresh avocado-lime salsa."
    ]
  }
];

function decodeHtmlEntities(str) {
  if (!str) return "";
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(dec));
}

function parseIsoDuration(iso) {
  if (!iso || typeof iso !== "string") return "";
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?/i);
  if (!match) return iso;
  const hrs = parseInt(match[1] || "0", 10);
  const mins = parseInt(match[2] || "0", 10);
  if (hrs && mins) return `${hrs} hr ${mins} min`;
  if (hrs) return `${hrs} hr`;
  if (mins) return `${mins} min`;
  return "20 min";
}

function findRecipeInJsonLd(obj) {
  if (!obj) return null;
  if (Array.isArray(obj)) {
    for (const item of obj) {
      const found = findRecipeInJsonLd(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof obj === "object") {
    const type = obj["@type"];
    const isRecipe =
      type === "Recipe" ||
      (Array.isArray(type) && type.includes("Recipe"));
    if (isRecipe && (obj.recipeIngredient || obj.ingredients)) {
      return obj;
    }
    if (obj["@graph"]) {
      const found = findRecipeInJsonLd(obj["@graph"]);
      if (found) return found;
    }
    for (const k of Object.keys(obj)) {
      if (typeof obj[k] === "object") {
        const found = findRecipeInJsonLd(obj[k]);
        if (found) return found;
      }
    }
  }
  return null;
}

function extractInstructions(inst) {
  if (!inst) return [];
  if (typeof inst === "string") {
    return inst
      .split(/\r?\n|(?<=\.)\s+(?=[A-Z])/)
      .map(s => decodeHtmlEntities(s.replace(/<[^>]+>/g, "").trim()))
      .filter(s => s.length > 5);
  }
  if (Array.isArray(inst)) {
    let steps = [];
    for (const item of inst) {
      if (typeof item === "string") {
        steps.push(decodeHtmlEntities(item.replace(/<[^>]+>/g, "").trim()));
      } else if (item && typeof item === "object") {
        if (item.text) {
          steps.push(decodeHtmlEntities(String(item.text).replace(/<[^>]+>/g, "").trim()));
        } else if (item.itemListElement) {
          steps.push(...extractInstructions(item.itemListElement));
        }
      }
    }
    return steps.filter(Boolean);
  }
  return [];
}

async function fetchHtml(targetUrl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9"
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timeout);
  }
}

async function scrapeRecipeFromUrl(targetUrl) {
  let html = await fetchHtml(targetUrl);

  // If Dawn pasted a Pinterest pin link, check if Pinterest links out to a real recipe blog URL
  if (/pinterest\.com\/pin\//i.test(targetUrl)) {
    const extMatch = html.match(/"link"\s*:\s*"(https?:\\\/\\\/[^"]+)"/i) ||
                     html.match(/href="(https?:\/\/(?!www\.pinterest)[^"]+)"/i);
    if (extMatch && extMatch[1]) {
      const realUrl = extMatch[1].replace(/\\\//g, "/");
      try {
        html = await fetchHtml(realUrl);
        targetUrl = realUrl;
      } catch (_) {
        // Keep Pinterest HTML if external site fails
      }
    }
  }

  // 1. Look for JSON-LD Recipe blocks
  const ldMatches = [...html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  for (const m of ldMatches) {
    try {
      const cleaned = m[1].trim();
      const parsed = JSON.parse(cleaned);
      const recipeObj = findRecipeInJsonLd(parsed);
      if (recipeObj) {
        const rawIngs = recipeObj.recipeIngredient || recipeObj.ingredients || [];
        const ingredients = (Array.isArray(rawIngs) ? rawIngs : [rawIngs])
          .map(i => decodeHtmlEntities(String(i).replace(/<[^>]+>/g, "").trim()))
          .filter(Boolean);

        const steps = extractInstructions(recipeObj.recipeInstructions);
        let authorName = "";
        if (recipeObj.author) {
          const a = Array.isArray(recipeObj.author) ? recipeObj.author[0] : recipeObj.author;
          authorName = typeof a === "string" ? a : (a.name || "");
        }

        return {
          title: decodeHtmlEntities(recipeObj.name || "Imported Recipe"),
          chef: decodeHtmlEntities(authorName || new URL(targetUrl).hostname.replace(/^www\./, "")),
          sourceUrl: targetUrl,
          prepTime: parseIsoDuration(recipeObj.prepTime) || "15 min",
          cookTime: parseIsoDuration(recipeObj.cookTime || recipeObj.totalTime) || "25 min",
          ingredients,
          steps: steps.length ? steps : ["Follow recipe preparation and cooking steps using the GF/DF swaps listed."]
        };
      }
    } catch (_) {
      // Continue trying next JSON-LD block
    }
  }

  // 2. Fallback HTML parser if site didn't use JSON-LD
  const titleMatch = html.match(/<meta[^>]*property=["']og:title["'][^>]*content=["']([^"']+)["']/i) ||
                     html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const title = titleMatch ? decodeHtmlEntities(titleMatch[1].trim()) : "Imported Online Recipe";

  // Extract list items that look like measurements
  const liMatches = [...html.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
    .map(m => decodeHtmlEntities(m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()))
    .filter(text => text.length > 3 && text.length < 140 && /^(\d+|½|⅓|¼|⅔|¾|one|two|a\s)/i.test(text));

  if (liMatches.length >= 3) {
    return {
      title,
      chef: new URL(targetUrl).hostname.replace(/^www\./, ""),
      sourceUrl: targetUrl,
      prepTime: "15 min",
      cookTime: "25 min",
      ingredients: liMatches.slice(0, 18),
      steps: ["Prepare ingredients using Dawn's automatic GF/DF and No-Sour-Cream swaps.", `Full original directions at: ${targetUrl}`]
    };
  }

  throw new Error("Could not find structured recipe ingredients on that page. Try pasting another recipe link or using Chef Search!");
}

async function searchRecipesOnline(query) {
  const qLower = query.toLowerCase().trim();
  const words = qLower.split(/\s+/).filter(w => w.length > 2);

  // 1. Match from our curated Chef Catalog
  const catalogMatches = CHEF_CATALOG.filter(item => {
    const hay = `${item.title} ${item.chef} ${item.ingredients.join(" ")}`.toLowerCase();
    return words.every(w => hay.includes(w)) || words.some(w => item.title.toLowerCase().includes(w));
  });

  // 2. Also query TheMealDB public recipe API for broad general searches
  let mealDbMatches = [];
  try {
    const cleanQ = query
      .replace(/pioneer woman('s)?|ree drummond|how sweet eats|jessica merchant|ina garten|barefoot contessa|skinnytaste/gi, "")
      .trim();
    if (cleanQ.length >= 2) {
      const apiRes = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(cleanQ)}`);
      if (apiRes.ok) {
        const data = await apiRes.json();
        if (data && Array.isArray(data.meals)) {
          mealDbMatches = data.meals.slice(0, 6).map(m => {
            const ings = [];
            for (let i = 1; i <= 20; i++) {
              const ing = (m[`strIngredient${i}`] || "").trim();
              const meas = (m[`strMeasure${i}`] || "").trim();
              if (ing) ings.push(`${meas} ${ing}`.trim());
            }
            const steps = (m.strInstructions || "")
              .split(/\r?\n/)
              .map(s => s.trim())
              .filter(s => s.length > 8);
            return {
              title: m.strMeal,
              chef: m.strSource ? new URL(m.strSource).hostname.replace(/^www\./, "") : `${m.strArea || "Classic"} Chef Recipe`,
              sourceUrl: m.strSource || m.strYoutube || "https://www.themealdb.com",
              prepTime: "15 min",
              cookTime: "25 min",
              ingredients: ings,
              steps: steps.length ? steps : ["Cook using Dawn's GF/DF converted ingredients."]
            };
          });
        }
      }
    }
  } catch (_) {
    // Ignore external API failure
  }

  // 3. Try live DuckDuckGo Lite / Bing RSS search to discover real URLs from thepioneerwoman.com, howsweeteats.com, foodnetwork.com, allrecipes.com
  let webDiscovered = [];
  try {
    const rssUrl = `https://www.bing.com/search?q=${encodeURIComponent(query + " recipe")}&format=rss`;
    const rssXml = await fetchHtml(rssUrl);
    const items = [...rssXml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 4);
    for (const itemMatch of items) {
      const block = itemMatch[1];
      const linkMatch = block.match(/<link>([^<]+)<\/link>/i);
      const titleMatch = block.match(/<title>([^<]+)<\/title>/i);
      if (linkMatch && linkMatch[1] && /^https?:\/\//i.test(linkMatch[1])) {
        const candidateUrl = decodeHtmlEntities(linkMatch[1].trim());
        // Skip video/search/pinterest index pages
        if (!/youtube\.com|bing\.com|google\.com/i.test(candidateUrl)) {
          try {
            const scraped = await scrapeRecipeFromUrl(candidateUrl);
            if (scraped && scraped.ingredients && scraped.ingredients.length >= 3) {
              webDiscovered.push(scraped);
            }
          } catch (_) {
            // If individual page blocks scraping, skip gracefully
          }
        }
      }
    }
  } catch (_) {
    // Fallback to catalog + MealDB
  }

  // Combine and deduplicate by title
  const combined = [...webDiscovered, ...catalogMatches, ...mealDbMatches];
  const seen = new Set();
  const unique = [];
  for (const r of combined) {
    const key = r.title.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(r);
    }
  }

  return unique.slice(0, 8);
}

const server = http.createServer(async (req, res) => {
  // Enable CORS so even if Dawn opens index.html directly via file://, it can still talk to localhost:3456!
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-Admin-Pin");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsedUrl = new URL(req.url, `http://localhost:${PORT}`);

  // Health check endpoint (shows whether PostgreSQL or local JSON is active)
  if (parsedUrl.pathname === "/api/health" && req.method === "GET") {
    await initDatabase();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, storage: dbPool ? "postgresql" : "json-file" }));
    return;
  }

  // API: Profile Registry & Admin PIN
  if (parsedUrl.pathname === "/api/profiles") {
    if (req.method === "GET") {
      const store = await loadProfilesStore();
      const providedPin = req.headers["x-admin-pin"] || "";
      const isAdminUnlocked = !store.adminPinHash || (Boolean(providedPin) && hashPin(providedPin) === store.adminPinHash);
      const requestedId = sanitizeProfileId(parsedUrl.searchParams.get("profile") || "dawn");
      const visibleProfiles = isAdminUnlocked
        ? store.profiles
        : store.profiles.filter(p => p.id === requestedId);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: true,
        hasPin: Boolean(store.adminPinHash),
        isAdminUnlocked,
        profiles: visibleProfiles.length ? visibleProfiles : [store.profiles[0]]
      }));
      return;
    }

    if (req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        const store = await loadProfilesStore();
        const providedPin = req.headers["x-admin-pin"] || body.adminPin || "";
        if (store.adminPinHash && hashPin(providedPin) !== store.adminPinHash) {
          res.writeHead(403, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: "Invalid Admin PIN" }));
          return;
        }

        const incoming = body.profile || {};
        const name = String(incoming.name || "").trim();
        if (!name) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: "Profile name is required" }));
          return;
        }

        const id = sanitizeProfileId(incoming.id || name);
        const existingIdx = store.profiles.findIndex(p => p.id === id);
        const cleanProfile = {
          id,
          name,
          emoji: String(incoming.emoji || "🍽️").trim() || "🍽️",
          members: String(incoming.members || "").trim(),
          subtitle: String(incoming.subtitle || "").trim(),
          dietary: {
            glutenFree: Boolean(incoming.dietary && incoming.dietary.glutenFree),
            dairyFree: Boolean(incoming.dietary && incoming.dietary.dairyFree),
            noSourCream: Boolean(incoming.dietary && incoming.dietary.noSourCream),
            noSeafood: Boolean(incoming.dietary && incoming.dietary.noSeafood),
            vegetarian: Boolean(incoming.dietary && incoming.dietary.vegetarian),
            nutFree: Boolean(incoming.dietary && incoming.dietary.nutFree),
            lowCarb: Boolean(incoming.dietary && incoming.dietary.lowCarb),
            seafoodSwapBar: Boolean(incoming.dietary && incoming.dietary.seafoodSwapBar),
            dislikes: String((incoming.dietary && incoming.dietary.dislikes) || "").trim()
          },
          stores: Array.isArray(incoming.stores) && incoming.stores.length
            ? incoming.stores.map(s => String(s).trim()).filter(Boolean)
            : (typeof incoming.stores === "string" && incoming.stores.trim()
                ? incoming.stores.split(",").map(s => s.trim()).filter(Boolean)
                : ["Aldi", "Publix", "Walmart", "Food Lion"]),
          isDefault: id === "dawn"
        };

        if (existingIdx >= 0) {
          store.profiles[existingIdx] = cleanProfile;
        } else {
          store.profiles.push(cleanProfile);
        }
        await saveProfilesStore(store);

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, profile: cleanProfile, profiles: store.profiles }));
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
      return;
    }

    if (req.method === "DELETE") {
      const targetId = sanitizeProfileId(parsedUrl.searchParams.get("id"));
      const store = await loadProfilesStore();
      const providedPin = req.headers["x-admin-pin"] || "";
      if (store.adminPinHash && hashPin(providedPin) !== store.adminPinHash) {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Invalid Admin PIN" }));
        return;
      }
      if (targetId === "dawn") {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "The default profile cannot be deleted" }));
        return;
      }
      store.profiles = store.profiles.filter(p => p.id !== targetId);
      await saveProfilesStore(store);
      await deleteProfileState(targetId);

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, profiles: store.profiles }));
      return;
    }
  }

  // API: Verify Admin PIN (to unlock Profile Switcher & Admin Mode)
  if (parsedUrl.pathname === "/api/admin/verify" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      const store = await loadProfilesStore();
      const pin = req.headers["x-admin-pin"] || body.pin || "";
      const valid = !store.adminPinHash || (Boolean(pin) && hashPin(pin) === store.adminPinHash);
      if (!valid) {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Incorrect Admin PIN" }));
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, isAdminUnlocked: true, profiles: store.profiles }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // API: Set / Clear Admin PIN
  if (parsedUrl.pathname === "/api/admin/pin" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      const store = await loadProfilesStore();
      const currentPin = req.headers["x-admin-pin"] || body.currentPin || "";
      if (store.adminPinHash && hashPin(currentPin) !== store.adminPinHash) {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Current Admin PIN is incorrect" }));
        return;
      }
      const newPin = String(body.newPin || "").trim();
      store.adminPinHash = newPin ? hashPin(newPin) : null;
      await saveProfilesStore(store);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, hasPin: Boolean(store.adminPinHash) }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // API 0: Shared Family Cloud State (per-profile isolation!)
  if (parsedUrl.pathname === "/api/state") {
    const profileId = sanitizeProfileId(parsedUrl.searchParams.get("profile") || "dawn");
    if (req.method === "GET") {
      try {
        const result = await loadProfileState(profileId);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, state: null }));
      }
      return;
    }
    if (req.method === "POST") {
      try {
        const parsed = await readJsonBody(req);
        await saveProfileState(profileId, parsed);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      } catch (err) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: err.message }));
      }
      return;
    }
  }

  // API 1: Scrape any Recipe URL
  if (parsedUrl.pathname === "/api/fetch-recipe") {
    const targetUrl = parsedUrl.searchParams.get("url");
    if (!targetUrl) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Missing url parameter" }));
      return;
    }
    try {
      const recipe = await scrapeRecipeFromUrl(targetUrl);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, recipe }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // API 2: Search recipes by Chef or Dish Name
  if (parsedUrl.pathname === "/api/search-recipes") {
    const q = parsedUrl.searchParams.get("q") || "";
    try {
      const results = await searchRecipesOnline(q);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, results }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message, results: [] }));
    }
    return;
  }

  // Serve Static Files
  let filePath = parsedUrl.pathname === "/" ? "/index.html" : parsedUrl.pathname;
  const safePath = path.normalize(filePath).replace(/^(\.\.[\/\\])+/, "");
  const absPath = path.join(ROOT_DIR, safePath);

  fs.readFile(absPath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("Not found");
      return;
    }
    const ext = path.extname(absPath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(content);
  });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`🤠 Dawn's Family Recipe App running on port ${PORT}`);
  initDatabase();
});
