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

function loadDotEnvIfPresent() {
  const envPath = path.join(ROOT_DIR, ".env");
  try {
    if (!fs.existsSync(envPath)) return;
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch (_) {
    // Ignore malformed .env
  }
}

loadDotEnvIfPresent();

const DATABASE_URL = process.env.DATABASE_URL || "";

function getGeminiApiKey() {
  return String(process.env.GEMINI_API_KEY || "").trim();
}

function getPreferredGeminiModels({ preferFast = false } = {}) {
  const custom = String(process.env.GEMINI_MODEL || "").trim();
  const fastDefaults = ["gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.8-flash-lite", "gemini-3.8-flash"];
  const defaults = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.5-flash"];
  const base = preferFast ? fastDefaults : defaults;
  if (!custom) return base;
  if (preferFast) {
    return [...base.filter(m => m !== custom), custom];
  }
  return [custom, ...base.filter(m => m !== custom)];
}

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

      await dbPool.query(`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);

      await dbPool.query(`
        CREATE TABLE IF NOT EXISTS sessions (
          token TEXT PRIMARY KEY,
          user_id TEXT NOT NULL,
          expires_at TIMESTAMPTZ NOT NULL
        );
      `);

      await dbPool.query(`
        CREATE TABLE IF NOT EXISTS household_members (
          user_id TEXT NOT NULL,
          profile_id TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'member',
          PRIMARY KEY (user_id, profile_id)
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
  inviteCode: "DAWN01",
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
  quickSearches: ["🤠 Pioneer Woman", "✨ How Sweet Eats", "🍋 Ina Garten", "🐟 Salmon", "🍤 Shrimp"],
  isDefault: true
};

const AUTH_FILE = path.join(DATA_DIR, "users.json");

function generateInviteCode(seedId = "") {
  if (seedId === "dawn") return "DAWN01";
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

function ensureProfileInviteCodes(store) {
  let changed = false;
  const used = new Set();
  for (const p of store.profiles || []) {
    if (!p.inviteCode || used.has(p.inviteCode)) {
      let code = generateInviteCode(p.id);
      while (used.has(code)) code = generateInviteCode();
      p.inviteCode = code;
      changed = true;
    }
    used.add(p.inviteCode);
  }
  return changed;
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(String(password), salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, keyHex] = storedHash.split(":");
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function parseCookies(req) {
  const header = req.headers.cookie || "";
  const out = {};
  header.split(";").forEach(part => {
    const idx = part.indexOf("=");
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      out[k] = v;
    }
  });
  return out;
}

function setSessionCookie(res, token) {
  const maxAge = 60 * 60 * 24 * 30; // 30 days
  res.setHeader("Set-Cookie", `ft_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`);
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", "ft_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
}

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
        const store = {
          adminPinHash: res.rows[0].value.adminPinHash || null,
          profiles: res.rows[0].value.profiles
        };
        if (ensureProfileInviteCodes(store)) {
          await saveProfilesStore(store);
        }
        return store;
      }
    } catch (err) {
      console.warn("PostgreSQL loadProfilesStore error:", err.message);
    }
  }
  const fileStore = loadProfilesStoreFromFile();
  if (ensureProfileInviteCodes(fileStore)) {
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(PROFILES_FILE, JSON.stringify(fileStore, null, 2), "utf-8");
    } catch (_) {}
  }
  return fileStore;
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

const COOKBOOKS_FILE = path.join(DATA_DIR, "family_cookbooks.json");

function generateCookbookCode(existingCodes = new Set()) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 25; attempt++) {
    let code = "";
    for (let i = 0; i < 6; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existingCodes.has(code)) return code;
  }
  return "CB" + Date.now().toString(36).slice(-4).toUpperCase();
}

async function loadCookbooksStore() {
  await initDatabase();
  if (dbPool) {
    try {
      const res = await dbPool.query("SELECT value FROM app_settings WHERE key = 'family_cookbooks_store'");
      if (res.rows.length > 0 && res.rows[0].value && Array.isArray(res.rows[0].value.cookbooks)) {
        return { cookbooks: res.rows[0].value.cookbooks };
      }
    } catch (e) {
      console.warn("Could not load family_cookbooks_store from Postgres:", e.message);
    }
  }
  if (fs.existsSync(COOKBOOKS_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(COOKBOOKS_FILE, "utf-8"));
      if (parsed && Array.isArray(parsed.cookbooks)) return parsed;
    } catch (_) {}
  }
  return { cookbooks: [] };
}

async function saveCookbooksStore(store) {
  await initDatabase();
  if (dbPool) {
    await dbPool.query(
      `INSERT INTO app_settings (key, value, updated_at)
       VALUES ('family_cookbooks_store', $1::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify(store)]
    );
    return;
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(COOKBOOKS_FILE, JSON.stringify(store, null, 2), "utf-8");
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

function loadAuthFile() {
  try {
    if (fs.existsSync(AUTH_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(AUTH_FILE, "utf-8"));
      return {
        users: parsed.users || [],
        sessions: parsed.sessions || [],
        memberships: parsed.memberships || []
      };
    }
  } catch (_) {}
  return { users: [], sessions: [], memberships: [] };
}

function saveAuthFile(data) {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(AUTH_FILE, JSON.stringify(data, null, 2), "utf-8");
}

async function getUserBySession(req) {
  const cookies = parseCookies(req);
  const token = cookies.ft_session || req.headers["x-session-token"] || "";
  if (!token) return null;
  await initDatabase();

  if (dbPool) {
    const res = await dbPool.query(
      `SELECT u.id, u.name, u.email
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = $1 AND s.expires_at > NOW()`,
      [token]
    );
    return res.rows[0] || null;
  }

  const auth = loadAuthFile();
  const sess = auth.sessions.find(s => s.token === token && new Date(s.expiresAt).getTime() > Date.now());
  if (!sess) return null;
  const user = auth.users.find(u => u.id === sess.userId);
  return user ? { id: user.id, name: user.name, email: user.email } : null;
}

async function getUserHouseholdIds(userId) {
  if (!userId) return [];
  await initDatabase();
  if (dbPool) {
    const res = await dbPool.query("SELECT profile_id FROM household_members WHERE user_id = $1", [userId]);
    return res.rows.map(r => r.profile_id);
  }
  const auth = loadAuthFile();
  return auth.memberships.filter(m => m.userId === userId).map(m => m.profileId);
}

async function addHouseholdMember(userId, profileId, role = "member") {
  const safeId = sanitizeProfileId(profileId);
  await initDatabase();
  if (dbPool) {
    await dbPool.query(
      `INSERT INTO household_members (user_id, profile_id, role)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id, profile_id) DO NOTHING`,
      [userId, safeId, role]
    );
    return;
  }
  const auth = loadAuthFile();
  if (!auth.memberships.some(m => m.userId === userId && m.profileId === safeId)) {
    auth.memberships.push({ userId, profileId: safeId, role });
    saveAuthFile(auth);
  }
}

async function createSessionForUser(userId) {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 24 * 30);
  await initDatabase();
  if (dbPool) {
    await dbPool.query("INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, $3)", [token, userId, expiresAt]);
  } else {
    const auth = loadAuthFile();
    auth.sessions.push({ token, userId, expiresAt: expiresAt.toISOString() });
    saveAuthFile(auth);
  }
  return token;
}

async function findUserByEmail(email) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  await initDatabase();
  if (dbPool) {
    const res = await dbPool.query("SELECT id, name, email, password_hash FROM users WHERE email = $1", [cleanEmail]);
    return res.rows[0] || null;
  }
  const auth = loadAuthFile();
  const u = auth.users.find(x => x.email === cleanEmail);
  return u ? { id: u.id, name: u.name, email: u.email, password_hash: u.passwordHash } : null;
}

async function createUserRecord({ name, email, password }) {
  const id = "usr_" + crypto.randomBytes(10).toString("hex");
  const cleanName = String(name || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const passwordHash = hashPassword(password);
  await initDatabase();

  if (dbPool) {
    await dbPool.query(
      "INSERT INTO users (id, name, email, password_hash) VALUES ($1, $2, $3, $4)",
      [id, cleanName, cleanEmail, passwordHash]
    );
  } else {
    const auth = loadAuthFile();
    auth.users.push({ id, name: cleanName, email: cleanEmail, passwordHash, createdAt: new Date().toISOString() });
    saveAuthFile(auth);
  }
  return { id, name: cleanName, email: cleanEmail };
}

async function deleteSessionToken(req) {
  const cookies = parseCookies(req);
  const token = cookies.ft_session || req.headers["x-session-token"] || "";
  if (!token) return;
  await initDatabase();
  if (dbPool) {
    await dbPool.query("DELETE FROM sessions WHERE token = $1", [token]);
  } else {
    const auth = loadAuthFile();
    auth.sessions = auth.sessions.filter(s => s.token !== token);
    saveAuthFile(auth);
  }
}

async function updateUserRecord(userId, { name, newPassword }) {
  await initDatabase();
  if (dbPool) {
    if (name && newPassword) {
      await dbPool.query("UPDATE users SET name = $1, password_hash = $2 WHERE id = $3", [name, hashPassword(newPassword), userId]);
    } else if (name) {
      await dbPool.query("UPDATE users SET name = $1 WHERE id = $2", [name, userId]);
    } else if (newPassword) {
      await dbPool.query("UPDATE users SET password_hash = $1 WHERE id = $2", [hashPassword(newPassword), userId]);
    }
    const res = await dbPool.query("SELECT id, name, email FROM users WHERE id = $1", [userId]);
    return res.rows[0] || null;
  }
  const auth = loadAuthFile();
  const u = auth.users.find(x => x.id === userId);
  if (!u) return null;
  if (name) u.name = name;
  if (newPassword) u.passwordHash = hashPassword(newPassword);
  saveAuthFile(auth);
  return { id: u.id, name: u.name, email: u.email };
}

async function listAllUsersWithHouseholds() {
  await initDatabase();
  if (dbPool) {
    const usersRes = await dbPool.query("SELECT id, name, email, created_at FROM users ORDER BY created_at ASC");
    const memRes = await dbPool.query("SELECT user_id, profile_id, role FROM household_members");
    const byUser = {};
    for (const m of memRes.rows) {
      if (!byUser[m.user_id]) byUser[m.user_id] = [];
      byUser[m.user_id].push(m.profile_id);
    }
    return usersRes.rows.map(u => ({
      id: u.id,
      name: u.name,
      email: u.email,
      createdAt: u.created_at,
      households: byUser[u.id] || []
    }));
  }
  const auth = loadAuthFile();
  return auth.users.map(u => ({
    id: u.id,
    name: u.name,
    email: u.email,
    createdAt: u.createdAt,
    households: auth.memberships.filter(m => m.userId === u.id).map(m => m.profileId)
  }));
}

async function deleteUserRecord(userId) {
  await initDatabase();
  if (dbPool) {
    await dbPool.query("DELETE FROM sessions WHERE user_id = $1", [userId]);
    await dbPool.query("DELETE FROM household_members WHERE user_id = $1", [userId]);
    await dbPool.query("DELETE FROM users WHERE id = $1", [userId]);
    return;
  }
  const auth = loadAuthFile();
  auth.sessions = auth.sessions.filter(s => s.userId !== userId);
  auth.memberships = auth.memberships.filter(m => m.userId !== userId);
  auth.users = auth.users.filter(u => u.id !== userId);
  saveAuthFile(auth);
}

const pendingShareItems = new Map();

function readRawBufferBody(req, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        req.destroy();
        reject(new Error("Payload too large"));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function parseMultipartShareRequest(buffer, contentTypeHeader) {
  const result = { title: "", text: "", url: "", imageBase64: "", mimeType: "image/jpeg" };
  const boundaryMatch = String(contentTypeHeader || "").match(/boundary=(?:"([^"]+)"|([^;\s]+))/i);
  if (!boundaryMatch) return result;
  const boundary = boundaryMatch[1] || boundaryMatch[2];
  const boundaryBuf = Buffer.from(`--${boundary}`);

  let pos = 0;
  while (pos < buffer.length) {
    const start = buffer.indexOf(boundaryBuf, pos);
    if (start === -1) break;
    const partStart = start + boundaryBuf.length;
    if (buffer.slice(partStart, partStart + 2).toString() === "--") break;

    const headerStart = partStart + (buffer.slice(partStart, partStart + 2).toString() === "\r\n" ? 2 : 0);
    const headerEnd = buffer.indexOf(Buffer.from("\r\n\r\n"), headerStart);
    if (headerEnd === -1) break;

    const headersStr = buffer.slice(headerStart, headerEnd).toString("utf-8");
    const bodyStart = headerEnd + 4;
    const nextBoundary = buffer.indexOf(boundaryBuf, bodyStart);
    if (nextBoundary === -1) break;

    let bodyEnd = nextBoundary;
    if (buffer[bodyEnd - 2] === 13 && buffer[bodyEnd - 1] === 10) bodyEnd -= 2;
    const partBody = buffer.slice(bodyStart, bodyEnd);

    const nameMatch = headersStr.match(/name="([^"]+)"/i);
    const filenameMatch = headersStr.match(/filename="([^"]+)"/i);
    const ctMatch = headersStr.match(/Content-Type:\s*([^\r\n;]+)/i);
    const fieldName = nameMatch ? nameMatch[1].toLowerCase() : "";

    if (filenameMatch || (ctMatch && /image\//i.test(ctMatch[1])) || fieldName === "media") {
      if (partBody.length > 0 && !result.imageBase64) {
        result.imageBase64 = partBody.toString("base64");
        result.mimeType = ctMatch ? ctMatch[1].trim() : "image/jpeg";
      }
    } else {
      const val = partBody.toString("utf-8").trim();
      if (fieldName === "title") result.title = val;
      else if (fieldName === "text") result.text = val;
      else if (fieldName === "url") result.url = val;
    }
    pos = nextBoundary;
  }
  return result;
}

function readJsonBody(req, maxBytes = 5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > maxBytes) {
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
  ".svg": "image/svg+xml",
  ".apk": "application/vnd.android.package-archive"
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
      } else if (Array.isArray(item)) {
        steps.push(...extractInstructions(item));
      } else if (item && typeof item === "object") {
        if (item.text) {
          steps.push(decodeHtmlEntities(String(item.text).replace(/<[^>]+>/g, "").trim()));
        } else if (item.description && !item.itemListElement) {
          steps.push(decodeHtmlEntities(String(item.description).replace(/<[^>]+>/g, "").trim()));
        } else if (item.itemListElement) {
          steps.push(...extractInstructions(item.itemListElement));
        } else if (item.steps) {
          steps.push(...extractInstructions(item.steps));
        }
      }
    }
    return steps.filter(Boolean);
  }
  if (typeof inst === "object") {
    if (inst.text) return [decodeHtmlEntities(String(inst.text).replace(/<[^>]+>/g, "").trim())];
    if (inst.itemListElement) return extractInstructions(inst.itemListElement);
    if (inst.steps) return extractInstructions(inst.steps);
  }
  return [];
}

function extractStepsFromHtmlBody(html) {
  // Look for ordered lists or step containers in the page HTML
  const olBlocks = [...html.matchAll(/<ol[^>]*>([\s\S]*?)<\/ol>/gi)];
  for (const ol of olBlocks) {
    const items = [...ol[1].matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)]
      .map(m => decodeHtmlEntities(m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()))
      .filter(t => t.length > 25 && t.length < 700 && /\b(heat|bake|cook|preheat|mix|stir|whisk|combine|add|simmer|boil|roast|sear|brown|season|pour|chop|slice|dice|drain|serve|oven|skillet|pot|pan|minutes?|degrees|°F)\b/i.test(t));
    if (items.length >= 2) return items.slice(0, 12);
  }

  const stepItems = [...html.matchAll(/<(?:li|div|p)[^>]*class=["'][^"']*(?:instruction|direction|step-body|recipe-step)[^"']*["'][^>]*>([\s\S]*?)<\/(?:li|div|p)>/gi)]
    .map(m => decodeHtmlEntities(m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()))
    .filter(t => t.length > 25 && t.length < 700);
  if (stepItems.length >= 2) return stepItems.slice(0, 12);

  return [];
}

async function fetchHtml(targetUrl, customHeaders = null) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const defaultHeaders = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9"
    };
    const res = await fetch(targetUrl, {
      signal: controller.signal,
      headers: customHeaders || defaultHeaders
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timeout);
  }
}

function isSocialPostUrl(urlStr) {
  return /(?:^|\.)(?:instagram\.com|instagr\.am|tiktok\.com|facebook\.com|fb\.watch|youtube\.com\/shorts)/i.test(String(urlStr || ""));
}

function extractInstagramShortcode(urlStr) {
  const s = String(urlStr || "");
  if (/instagram\.com\/share\//i.test(s)) return null;
  const m = s.match(/instagram\.com\/(?:(?!share\b)[^/]+\/)?(p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i);
  if (!m) return null;
  const kind = m[1].toLowerCase() === "reels" ? "reel" : m[1].toLowerCase();
  return { kind, code: m[2] };
}

async function resolveInstagramShareUrl(urlStr) {
  const s = String(urlStr || "").trim();
  if (!/instagram\.com\/share\/|instagr\.am\//i.test(s)) return s;

  const uas = [
    "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
    "TelegramBot (like TwitterBot)",
    "WhatsApp/2.24.12.78 A",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
  ];

  for (const ua of uas) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(s, {
        redirect: "manual",
        signal: controller.signal,
        headers: { "User-Agent": ua, "Accept": "text/html,*/*" }
      });
      const loc = res.headers.get("location");
      if (loc) {
        const absLoc = new URL(loc, s).toString();
        if (extractInstagramShortcode(absLoc)) return absLoc;
      }
      const resFollow = await fetch(s, {
        redirect: "follow",
        signal: controller.signal,
        headers: { "User-Agent": ua, "Accept": "text/html,*/*" }
      });
      if (resFollow.url && extractInstagramShortcode(resFollow.url)) {
        return resFollow.url;
      }
      const html = await resFollow.text();
      const canonMatch = html.match(/https?:\/\/(?:www\.)?instagram\.com\/(?:p|reel|reels|tv)\/[A-Za-z0-9_-]+/i);
      if (canonMatch && extractInstagramShortcode(canonMatch[0])) {
        return canonMatch[0];
      }
    } catch (_) {
    } finally {
      clearTimeout(timeout);
    }
  }
  return s;
}

function extractMetaAttr(tag, attrName) {
  const dbl = tag.match(new RegExp(`\\b${attrName}\\s*=\\s*"([^"]*)"`, "i"));
  if (dbl) return decodeHtmlEntities(dbl[1].trim());
  const sgl = tag.match(new RegExp(`\\b${attrName}\\s*=\\s*'([^']*)'`, "i"));
  if (sgl) return decodeHtmlEntities(sgl[1].trim());
  return "";
}

function extractMetaValuesByKeys(html, targetKeys) {
  const keySet = new Set(targetKeys.map(k => k.toLowerCase()));
  const results = [];
  const metaTags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of metaTags) {
    const prop = (extractMetaAttr(tag, "property") || extractMetaAttr(tag, "name")).toLowerCase();
    if (prop && keySet.has(prop)) {
      const content = extractMetaAttr(tag, "content");
      if (content) results.push(content);
    }
  }
  return results;
}

function extractJsonStringValueAfterKey(source, keyToken) {
  const keyIdx = source.indexOf(keyToken);
  if (keyIdx === -1) return null;
  const colonIdx = source.indexOf(":", keyIdx + keyToken.length);
  if (colonIdx === -1) return null;
  const quoteStart = source.indexOf('"', colonIdx + 1);
  if (quoteStart === -1) return null;

  let i = quoteStart + 1;
  while (i < source.length) {
    const ch = source[i];
    if (ch === "\\") {
      i += 2;
      continue;
    }
    if (ch === '"') {
      return source.slice(quoteStart, i + 1);
    }
    i++;
  }
  return null;
}

function extractInstagramEmbedContext(html) {
  const result = {
    username: "",
    caption: "",
    slideUrls: []
  };

  const rawJsonLiteral = extractJsonStringValueAfterKey(html, '"contextJSON"');
  if (rawJsonLiteral) {
    try {
      const innerStr = JSON.parse(rawJsonLiteral);
      const ctx = JSON.parse(innerStr);
      const media = (ctx && ctx.gql_data && ctx.gql_data.shortcode_media) || (ctx && ctx.context && ctx.context.media) || null;
      if (media) {
        if (media.owner && media.owner.username) {
          result.username = media.owner.username;
        }
        const capEdges = media.edge_media_to_caption && media.edge_media_to_caption.edges;
        if (Array.isArray(capEdges) && capEdges[0] && capEdges[0].node && capEdges[0].node.text) {
          result.caption = String(capEdges[0].node.text).trim();
        }
        const sidecarEdges = media.edge_sidecar_to_children && media.edge_sidecar_to_children.edges;
        if (Array.isArray(sidecarEdges) && sidecarEdges.length > 0) {
          result.slideUrls = sidecarEdges
            .map(e => e && e.node && e.node.display_url)
            .filter(Boolean);
        } else if (media.display_url) {
          result.slideUrls = [media.display_url];
        }
      }
    } catch (_) {}
  }

  if (!result.username) {
    const descVals = extractMetaValuesByKeys(html, ["description", "og:description", "og:title"]);
    for (const d of descVals) {
      const uMatch = d.match(/-\s*([A-Za-z0-9._]{2,30})\s+on\s+[A-Z][a-z]+/i) ||
                     d.match(/\(@([A-Za-z0-9._]{2,30})\)/);
      if (uMatch && uMatch[1]) {
        result.username = uMatch[1];
        break;
      }
    }
  }

  if (!result.slideUrls.length) {
    const embImg = html.match(/<img[^>]+class=["'][^"']*EmbeddedMediaImage[^"']*["'][^>]+src="([^"]+)"/i);
    if (embImg && embImg[1]) {
      result.slideUrls = [decodeHtmlEntities(embImg[1])];
    } else {
      const ogImgs = extractMetaValuesByKeys(html, ["og:image", "twitter:image"]);
      if (ogImgs.length > 0) {
        result.slideUrls = [ogImgs[0]];
      }
    }
  }

  return result;
}

async function fetchImageAsInlinePart(imageUrl) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(imageUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8"
      }
    });
    if (!res.ok) return null;
    const contentType = (res.headers.get("content-type") || "image/jpeg").split(";")[0].trim().toLowerCase();
    const mimeType = /^image\/(jpeg|png|webp|heic|heif)$/.test(contentType) ? contentType : "image/jpeg";
    const arrayBuf = await res.arrayBuffer();
    if (!arrayBuf || arrayBuf.byteLength < 1000 || arrayBuf.byteLength > 8 * 1024 * 1024) return null;
    return {
      mimeType,
      data: Buffer.from(arrayBuf).toString("base64")
    };
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function extractMetaDescriptionAndBodyText(html) {
  // Strip script and style tags first so inline JS/CSS never leaks into extracted caption text
  const strippedHtml = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ");

  const chunks = [];
  const metaVals = extractMetaValuesByKeys(html, [
    "og:title",
    "twitter:title",
    "og:description",
    "description",
    "twitter:description"
  ]);
  for (const val of metaVals) {
    if (val && !chunks.includes(val)) chunks.push(val);
  }

  const titleTagMatch = strippedHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleTagMatch && titleTagMatch[1]) {
    const tClean = decodeHtmlEntities(titleTagMatch[1].replace(/\s+/g, " ").trim());
    if (tClean.length > 10 && !/^Instagram$/i.test(tClean) && !chunks.includes(tClean)) {
      chunks.push(tClean);
    }
  }

  // Instagram /embed/captioned/ places visible caption inside Caption div
  const captionMatches = [...strippedHtml.matchAll(/class=["'][^"']*Caption[^"']*["'][^>]*>([\s\S]*?)<\/div>/gi)];
  for (const cm of captionMatches) {
    const cleaned = decodeHtmlEntities(cm[1].replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/[ \t]+/g, " ").trim());
    if (cleaned.length > 15) chunks.push(cleaned);
  }

  // JSON caption fields sometimes embedded in scripts
  const jsonCaptionMatches = [...html.matchAll(/"caption"\s*:\s*\{[^{}]*"text"\s*:\s*"((?:\\.|[^"\\]){15,})"/gi)];
  for (const jm of jsonCaptionMatches) {
    try {
      const unescaped = JSON.parse(`"${jm[1]}"`);
      chunks.push(unescaped);
    } catch (_) {}
  }

  return chunks.join("\n\n").trim();
}

function normalizeExtractedRecipeItem(item, sourceUrl, defaultChef) {
  if (!item || !Array.isArray(item.ingredients)) return null;
  const ingredients = item.ingredients.map(i => String(i || "").trim()).filter(Boolean);
  if (ingredients.length < 2) return null;

  const m = item.macros || {};
  const hasMacros = Number(m.calories) > 0 || Number(m.proteinGrams) > 0;
  const storeTag = String(item.storeTag || "").trim();

  return {
    title: String(item.title || "Imported Social Recipe").trim(),
    chef: String(item.chef || defaultChef).trim(),
    storeTag,
    sourceUrl: sourceUrl || "Social Import",
    prepTime: String(item.prepTime || "15 min").trim(),
    cookTime: String(item.cookTime || "25 min").trim(),
    macros: hasMacros ? {
      calories: Math.round(Number(m.calories) || 0),
      proteinGrams: Math.round(Number(m.proteinGrams) || 0),
      carbsGrams: Math.round(Number(m.carbsGrams) || 0),
      fatGrams: Math.round(Number(m.fatGrams) || 0),
      fiberGrams: Math.round(Number(m.fiberGrams) || 0)
    } : null,
    ingredients,
    steps: Array.isArray(item.steps) && item.steps.length
      ? item.steps.map(s => String(s || "").trim()).filter(Boolean)
      : ["Prepare and cook using your household swaps listed above."]
  };
}

async function parseUnstructuredRecipeWithGemini({
  rawText = "",
  imageBase64 = "",
  mimeType = "image/jpeg",
  extraImages = [],
  slideHint = "",
  sourceUrl = "",
  defaultChef = "Social Recipe"
}) {
  const parts = [];
  const prompt = `You are extracting structured cooking recipes from an Instagram post/carousel, Reel, TikTok, social media caption, screenshot, a photo of a handwritten / printed family recipe card, OR a photo of a cooked/plated dish (reverse-engineering the complete recipe using the photo and any user notes).
${sourceUrl ? `Source URL: ${sourceUrl}\n` : ""}${slideHint ? `${slideHint}\n` : ""}${rawText ? `\nPost Caption / Extracted Text:\n${rawText.slice(0, 12000)}\n` : ""}
Task:
1. Read BOTH the text caption AND all attached photos/screenshots carefully (including handwritten index cards, cookbook pages, text message screenshots, or multi-part recipes like a cake + frosting shown on two cards in one photo!).
2. If one image contains a main dish/cake PLUS a companion frosting/sauce/glaze card (like "Pumpkin Bundt Cake" + "Cream Cheese Frosting"), combine them into ONE complete recipe with all ingredients and steps clearly labeled—OR if the image contains distinct separate meals (like "5 Cozy Soups"), extract each as its own item in "recipes".
3. CRITICAL ACCURACY RULE: Whenever the post, caption, or slide image explicitly shows a measurement or container/package size (e.g., "1 - 24 oz jar marinara", "1 (15 oz) can diced tomatoes", "12 oz pasta", "16 oz cottage cheese"), PRESERVE that exact measurement and container size verbatim (formatted cleanly like "1 jar (24 oz) marinara sauce") — NEVER convert explicit jars, cans, boxes, or ounces into cups or change the creator's exact numbers! Only fill in practical chef measurements for 4-6 servings when a roundup/teaser post completely omits quantities.
4. Every recipe's "steps" array MUST contain 4 to 6 thorough, step-by-step cooking instructions that include exact oven temperatures (e.g. 375°F / 400°F), pan/pot heat levels (medium-high, low simmer), cooking times in minutes (e.g. "simmer for 15-20 minutes" so Cook Mode's built-in timers activate!), and specific ingredient measurements right inside the steps (e.g. "Whisk in 4 cups chicken broth and 1 cup wild rice..."). NEVER return vague 1-line summaries like "Cook meat and add broth".
5. Even if an Instagram Reel caption uses 'Comment RECIPE' and does not list all measurements in the caption text, as long as you can identify the dish from the caption or attached cover image, set "hasRecipe": true and build the complete recipe! Only set "hasRecipe" to false if there are NO photos/thumbnails AND the text has zero dish/food clues.

Return ONLY valid JSON matching this exact schema:
{
  "hasRecipe": true,
  "reason": "",
  "recipes": [
    {
      "title": "Clean Recipe Title (no hashtags or 'Comment RECIPE' clutter)",
      "chef": "Creator handle or site name (e.g. '@creator' or '${defaultChef}')",
      "storeTag": "If the post/slide/caption is themed around a specific grocery store (e.g. 'Aldi', 'Trader Joe\\'s', 'Costco', 'Publix', 'Walmart', 'Sam\\'s Club'), put that store name here; otherwise ''",
      "prepTime": "15 min",
      "cookTime": "25 min",
      "macros": {
        "calories": 0,
        "proteinGrams": 0,
        "carbsGrams": 0,
        "fatGrams": 0,
        "fiberGrams": 0
      },
      "ingredients": [
        "1.5 lbs boneless skinless chicken thighs",
        "2 tbsp olive oil"
      ],
      "steps": [
        "Step 1...",
        "Step 2..."
      ]
    }
  ]
}`;

  parts.push({ text: prompt });

  const cleanBase64 = String(imageBase64 || "").replace(/^data:[^;]+;base64,/i, "").trim();
  if (cleanBase64) {
    const safeMime = /^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(mimeType || "")
      ? (mimeType.toLowerCase() === "image/jpg" ? "image/jpeg" : mimeType.toLowerCase())
      : "image/jpeg";
    parts.push({ inlineData: { mimeType: safeMime, data: cleanBase64 } });
  }

  for (const imgObj of (extraImages || [])) {
    if (imgObj && imgObj.data) {
      if (imgObj.label) parts.push({ text: imgObj.label });
      parts.push({ inlineData: { mimeType: imgObj.mimeType || "image/jpeg", data: imgObj.data } });
    }
  }

  const parsed = await callGeminiJson(parts, 0.2);
  const rawList = Array.isArray(parsed?.recipes)
    ? parsed.recipes
    : (parsed && Array.isArray(parsed.ingredients) ? [parsed] : []);

  const cleanRecipes = rawList
    .map(r => normalizeExtractedRecipeItem(r, sourceUrl, defaultChef))
    .filter(Boolean);

  if (!parsed || !parsed.hasRecipe || cleanRecipes.length === 0) {
    const err = new Error(
      parsed?.reason ||
      "Instagram/social post didn't expose the full recipe publicly (many creators hide it behind 'Comment RECIPE' or Instagram login). Take a quick screenshot of the recipe or paste the caption below!"
    );
    err.needsCaptionFallback = true;
    throw err;
  }

  return {
    ...cleanRecipes[0],
    allRecipes: cleanRecipes
  };
}

async function scrapeSocialRecipeUrl(rawTargetUrl, targetTitle = "") {
  if (/instagram\.com\/direct\/(?:t|inbox)/i.test(String(rawTargetUrl || ""))) {
    const err = new Error(
      "That link (instagram.com/direct/t/...) is your private Instagram DM chat window rather than the Reel itself! Click on the Reel thumbnail inside your DM first to open the Reel (so the address bar changes to instagram.com/reel/... or instagram.com/p/...), or tap the Share / Copy Link button on the Reel."
    );
    err.needsCaptionFallback = false;
    throw err;
  }
  const targetUrl = await resolveInstagramShareUrl(rawTargetUrl);
  const ig = extractInstagramShortcode(targetUrl);
  let collectedText = "";
  let defaultChef = "Instagram";
  let extraImages = [];
  let slideHint = "";

  if (ig) {
    let requestedSlideIdx = 0; // 1-based if ?img_index=N is present
    try {
      const uObj = new URL(targetUrl);
      const idxParam = parseInt(uObj.searchParams.get("img_index") || "", 10);
      if (idxParam >= 1) requestedSlideIdx = idxParam;
    } catch (_) {}

    const igEmbedHeaders = {
      "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      "Referer": "https://www.wordpress.com/",
      "Sec-Fetch-Dest": "iframe",
      "Sec-Fetch-Mode": "navigate",
      "Sec-Fetch-Site": "cross-site"
    };

    const igFbBotHeaders = {
      "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
    };

    const igTelegramHeaders = {
      "User-Agent": "TelegramBot (like TwitterBot)",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
    };

    const igWhatsAppHeaders = {
      "User-Agent": "WhatsApp/2.24.12.78 A",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
    };

    const attempts = [
      { url: `https://www.instagram.com/${ig.kind}/${ig.code}/embed/captioned/`, headers: igEmbedHeaders },
      { url: `https://www.instagram.com/p/${ig.code}/embed/captioned/`, headers: igEmbedHeaders },
      { url: `https://www.instagram.com/${ig.kind}/${ig.code}/`, headers: igFbBotHeaders },
      { url: `https://www.instagram.com/${ig.kind}/${ig.code}/`, headers: igTelegramHeaders },
      { url: `https://www.instagram.com/${ig.kind}/${ig.code}/`, headers: igWhatsAppHeaders }
    ];

    let embedCtx = { username: "", caption: "", slideUrls: [] };
    for (const attempt of attempts) {
      try {
        const html = await fetchHtml(attempt.url, attempt.headers);
        const ctx = extractInstagramEmbedContext(html);
        if (ctx.username && !embedCtx.username) embedCtx.username = ctx.username;
        if (ctx.caption && ctx.caption.length > embedCtx.caption.length) embedCtx.caption = ctx.caption;
        if (ctx.slideUrls.length > embedCtx.slideUrls.length) embedCtx.slideUrls = ctx.slideUrls;

        if (!embedCtx.caption) {
          const fallbackText = extractMetaDescriptionAndBodyText(html);
          if (fallbackText && fallbackText.length > collectedText.length) {
            collectedText = fallbackText;
          }
        }
        if ((embedCtx.caption || collectedText.length > 40) && embedCtx.slideUrls.length >= 1) break;
      } catch (_) {}
    }

    if (embedCtx.username) {
      defaultChef = `@${embedCtx.username} (Instagram)`;
    }
    if (embedCtx.caption) {
      collectedText = `${embedCtx.username ? "@" + embedCtx.username + ": " : ""}${embedCtx.caption}`;
    }

    // Many Instagram food posts put recipes across multiple carousel slides ("5 salads", "5 cozy soups")
    if (embedCtx.slideUrls.length > 0) {
      const total = embedCtx.slideUrls.length;
      const maxSlides = 15;
      const indicesToFetch = [];

      if (total <= maxSlides) {
        for (let s = 1; s <= total; s++) indicesToFetch.push(s);
      } else {
        // When >15 slides, Slide 1 is typically cover and last slide is CTA; grab Slides 2..16 (and ensure requestedSlideIdx is included)
        for (let s = 2; s <= total && indicesToFetch.length < maxSlides; s++) {
          indicesToFetch.push(s);
        }
        if (requestedSlideIdx >= 1 && requestedSlideIdx <= total && !indicesToFetch.includes(requestedSlideIdx)) {
          indicesToFetch[indicesToFetch.length - 1] = requestedSlideIdx;
          indicesToFetch.sort((a, b) => a - b);
        }
      }

      if (total > 1) {
        slideHint = `This Instagram post is a ${total}-slide carousel. Extract ALL distinct recipes found across the caption and slides.${requestedSlideIdx >= 1 ? ` (Note: user opened the link from Slide #${requestedSlideIdx}, so place Slide #${requestedSlideIdx}'s recipe first in the array!)` : ""}${targetTitle ? ` IMPORTANT: The user is specifically re-pulling "${targetTitle}" — make sure to find its exact slide and transcribe every ingredient and measurement verbatim!` : ""}`;
      }

      const downloaded = await Promise.all(
        indicesToFetch.map(async slideNum => {
          const part = await fetchImageAsInlinePart(embedCtx.slideUrls[slideNum - 1]);
          if (!part) return null;
          return {
            label: `[Instagram Slide #${slideNum} of ${total}${slideNum === requestedSlideIdx ? " — VIEWED SLIDE" : ""}]`,
            mimeType: part.mimeType,
            data: part.data
          };
        })
      );
      extraImages = downloaded.filter(Boolean);
    }
  } else {
    defaultChef = new URL(targetUrl).hostname.replace(/^www\./, "");
    try {
      const html = await fetchHtml(targetUrl);
      collectedText = extractMetaDescriptionAndBodyText(html);
    } catch (_) {}

    // TikTok public oEmbed often contains the full video caption even when direct HTML is gated
    if (/tiktok\.com/i.test(targetUrl)) {
      defaultChef = "TikTok";
      try {
        const oembedRes = await fetch(`https://www.tiktok.com/oembed?url=${encodeURIComponent(targetUrl)}`);
        if (oembedRes.ok) {
          const oembed = await oembedRes.json();
          if (oembed && oembed.title) {
            collectedText = `${oembed.author_name ? "@" + oembed.author_name + ": " : ""}${oembed.title}\n${collectedText}`;
            if (oembed.author_name) defaultChef = `@${oembed.author_name} (TikTok)`;
          }
        }
      } catch (_) {}
    }
  }

  if ((!collectedText || collectedText.length < 25) && extraImages.length === 0) {
    const err = new Error(
      "Instagram hid this post behind a login wall. Take a quick screenshot of the recipe slide/caption in Instagram and attach it below!"
    );
    err.needsCaptionFallback = true;
    throw err;
  }

  return await parseUnstructuredRecipeWithGemini({
    rawText: collectedText,
    extraImages,
    slideHint,
    sourceUrl: targetUrl,
    defaultChef
  });
}

function extractTitleAndSiteFromUrl(targetUrl) {
  try {
    const u = new URL(targetUrl);
    const host = u.hostname.replace(/^www\./i, "");
    const siteMap = {
      "simplyrecipes.com": "Simply Recipes",
      "allrecipes.com": "AllRecipes",
      "seriouseats.com": "Serious Eats",
      "thepioneerwoman.com": "The Pioneer Woman",
      "howsweeteats.com": "How Sweet Eats",
      "foodnetwork.com": "Food Network",
      "bonappetit.com": "Bon Appétit",
      "epicurious.com": "Epicurious",
      "delish.com": "Delish",
      "eatingwell.com": "EatingWell",
      "southernliving.com": "Southern Living",
      "skinnytaste.com": "Skinnytaste",
      "recipetineats.com": "RecipeTin Eats",
      "pinchofyum.com": "Pinch of Yum",
      "thedefineddish.com": "The Defined Dish",
      "halfbakedharvest.com": "Half Baked Harvest",
      "damndelicious.net": "Damn Delicious",
      "nytimes.com": "NYT Cooking",
      "cooking.nytimes.com": "NYT Cooking"
    };
    const chef = siteMap[host.toLowerCase()] || host;
    const segments = u.pathname
      .split("/")
      .map(s => s.trim())
      .filter(s => s && !/^(recipes?|food-cooking|article|a\d+|\d+)$/i.test(s));
    const lastSeg = segments[segments.length - 1] || host;
    const cleanSlug = decodeURIComponent(lastSeg)
      .replace(/\.(html?|php|aspx?)$/i, "")
      .replace(/[-_]+\d{4,}$/g, "")
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, c => c.toUpperCase())
      .trim();
    return {
      title: cleanSlug || "Imported Chef Recipe",
      chef
    };
  } catch (_) {
    return { title: "Imported Chef Recipe", chef: "Online Chef" };
  }
}

async function scrapeRecipeFromUrl(targetUrl, targetTitle = "") {
  if (isSocialPostUrl(targetUrl)) {
    return await scrapeSocialRecipeUrl(targetUrl, targetTitle);
  }

  let html = "";
  let fetchErr = null;
  try {
    html = await fetchHtml(targetUrl);
  } catch (err) {
    fetchErr = err;
  }

  // If the recipe site blocks cloud IPs with HTTP 402 (Cloudflare Pay-Per-Crawl), 403, or 429, use Gemini + URL/search context!
  if (!html && getGeminiApiKey()) {
    const { title: slugTitle, chef: siteChef } = extractTitleAndSiteFromUrl(targetUrl);
    let snippetContext = "";
    try {
      const rssUrl = `https://www.bing.com/search?q=${encodeURIComponent(targetUrl + " " + slugTitle)}&format=rss`;
      const rssXml = await fetchHtml(rssUrl);
      const descMatches = [...rssXml.matchAll(/<description>([\s\S]*?)<\/description>/gi)]
        .map(m => decodeHtmlEntities(m[1].replace(/<[^>]+>/g, " ").trim()))
        .filter(t => t.length > 25);
      if (descMatches.length) snippetContext = descMatches.slice(0, 4).join("\n");
    } catch (_) {}

    return await parseUnstructuredRecipeWithGemini({
      rawText: `Recipe URL: ${targetUrl}\nSource Publication / Chef: ${siteChef}\nDish Name from URL: ${slugTitle}\n${snippetContext ? `Search Snippets:\n${snippetContext}\n` : ""}\nProvide the complete, authentic "${slugTitle}" recipe in the style of ${siteChef} with exact ingredient measurements for 4-6 servings and 5-6 detailed step-by-step cooking instructions (including exact temperatures, grill/stove heat levels, and cooking times in minutes so Cook Mode timers work).`,
      sourceUrl: targetUrl,
      defaultChef: siteChef
    });
  }

  if (!html && fetchErr) {
    throw fetchErr;
  }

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

        let steps = extractInstructions(recipeObj.recipeInstructions);
        if (steps.length < 2) {
          steps = extractStepsFromHtmlBody(html);
        }
        let authorName = "";
        if (recipeObj.author) {
          const a = Array.isArray(recipeObj.author) ? recipeObj.author[0] : recipeObj.author;
          authorName = typeof a === "string" ? a : (a.name || "");
        }

        const cleanTitle = decodeHtmlEntities(recipeObj.name || "Imported Recipe");
        const hasTimerInSteps = steps.some(s => /\b\d+(?:\s*-\s*\d+)?\s*(?:minutes?|mins?|hours?|hrs?)\b/i.test(s));
        const needsDetailScan = steps.length < 4 || steps.join(" ").length < 280 || !hasTimerInSteps;
        if (needsDetailScan && getGeminiApiKey()) {
          try {
            const enriched = await parseUnstructuredRecipeWithGemini({
              rawText: `Recipe Title: ${cleanTitle}\nExisting Ingredients:\n${ingredients.join("\n")}\nExisting Steps:\n${steps.join("\n")}\n\nExpand into 5-6 complete, detailed step-by-step chef instructions with exact oven temperatures, stove heat levels, ingredient measurements inside the sentences, and cooking times in minutes (e.g. "bake for 25 minutes", "simmer for 15 minutes") so Cook Mode countdown timers activate automatically.`,
              sourceUrl: targetUrl,
              defaultChef: decodeHtmlEntities(authorName || new URL(targetUrl).hostname.replace(/^www\./, ""))
            });
            if (enriched && Array.isArray(enriched.steps) && enriched.steps.length >= 3) {
              steps = enriched.steps;
            }
          } catch (_) {}
        }

        return {
          title: cleanTitle,
          chef: decodeHtmlEntities(authorName || new URL(targetUrl).hostname.replace(/^www\./, "")),
          sourceUrl: targetUrl,
          prepTime: parseIsoDuration(recipeObj.prepTime) || "15 min",
          cookTime: parseIsoDuration(recipeObj.cookTime || recipeObj.totalTime) || "25 min",
          ingredients,
          steps: steps.length ? steps : ["Preheat oven or skillet over medium-high heat, season ingredients generously, and cook for 20 minutes until tender and heated through."]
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
    let fallbackSteps = ["Prepare ingredients using your household swaps.", `Full original directions at: ${targetUrl}`];
    if (getGeminiApiKey()) {
      try {
        const enriched = await parseUnstructuredRecipeWithGemini({
          rawText: `Recipe Title: ${title}\nIngredients:\n${liMatches.slice(0, 18).join("\n")}\n\nGenerate 5-6 complete, detailed step-by-step chef cooking directions with exact temperatures, ingredient measurements, and cooking times in minutes so Cook Mode timers activate.`,
          sourceUrl: targetUrl,
          defaultChef: new URL(targetUrl).hostname.replace(/^www\./, "")
        });
        if (enriched && Array.isArray(enriched.steps) && enriched.steps.length >= 3) {
          fallbackSteps = enriched.steps;
        }
      } catch (_) {}
    }
    return {
      title,
      chef: new URL(targetUrl).hostname.replace(/^www\./, ""),
      sourceUrl: targetUrl,
      prepTime: "15 min",
      cookTime: "25 min",
      ingredients: liMatches.slice(0, 18),
      steps: fallbackSteps
    };
  }

  // 3. Gemini AI fallback for blogs/pages with custom HTML layout
  if (getGeminiApiKey()) {
    const plainBody = decodeHtmlEntities(
      html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    ).slice(0, 12000);
    if (plainBody.length > 80) {
      return await parseUnstructuredRecipeWithGemini({
        rawText: `${title}\n\n${plainBody}`,
        sourceUrl: targetUrl,
        defaultChef: new URL(targetUrl).hostname.replace(/^www\./, "")
      });
    }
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

  // 4. If fewer than 4 direct matches were found and Gemini is configured, pull popular recipes from across top food sources
  if (unique.length < 4 && getGeminiApiKey() && qLower.length >= 2) {
    try {
      const aiResults = await discoverRecipesWithGemini({
        promptQuery: query,
        currentWeekTitles: [],
        favoriteTitles: [],
        dietary: { glutenFree: true, dairyFree: true, noSourCream: true }
      });
      for (const r of aiResults) {
        const key = r.title.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(r);
        }
      }
    } catch (_) {}
  }

  return unique.slice(0, 8);
}

// ============================================================================
// FRIDGE-TO-MEAL PLANNER (GEMINI VISION + MACRO-BALANCED MEAL GENERATION)
// ============================================================================
function extractJsonFromModelText(text) {
  const raw = String(text || "").trim();
  if (!raw) throw new Error("Empty response from Gemini");
  const stripped = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(stripped);
  } catch (_) {
    const firstBrace = stripped.indexOf("{");
    const lastBrace = stripped.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(stripped.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("Could not parse structured recipe response from Gemini.");
  }
}

async function sendGeminiGenerateRequest({ apiKey, model, parts, temperature, thinkingMode, timeoutMs = 45000 }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const generationConfig = {
    responseMimeType: "application/json",
    temperature
  };
  if (thinkingMode === "low") {
    generationConfig.thinkingConfig = { thinkingLevel: "LOW" };
  } else if (thinkingMode === "off") {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  try {
    const apiRes = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig
      }),
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    const payload = await apiRes.json().catch(() => null);
    return { apiRes, payload };
  } catch (err) {
    clearTimeout(timeoutId);
    throw err;
  }
}

async function callGeminiJson(parts, temperature = 0.3, options = {}) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    const err = new Error("GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Railway Variables (or local .env) to enable photo scanning and meal generation.");
    err.missingKey = true;
    throw err;
  }

  const hasImagePart = Array.isArray(parts) && parts.some(p => p && p.inlineData);
  const perModelTimeoutMs = options.timeoutMs || (hasImagePart ? 60000 : 18000);
  const models = getPreferredGeminiModels({ preferFast: Boolean(options.preferFast) });
  const modelErrors = [];

  for (const model of models) {
    const thinkingMode = /gemini-3|gemini-4/i.test(model)
      ? "low"
      : (/gemini-2\.5/i.test(model) ? "off" : "none");

    try {
      let { apiRes, payload } = await sendGeminiGenerateRequest({
        apiKey,
        model,
        parts,
        temperature,
        thinkingMode,
        timeoutMs: perModelTimeoutMs
      });

      // If a model doesn't accept thinkingConfig, retry immediately without it
      if (!apiRes.ok && thinkingMode !== "none" && apiRes.status === 400 && /thinking/i.test(payload?.error?.message || "")) {
        ({ apiRes, payload } = await sendGeminiGenerateRequest({
          apiKey,
          model,
          parts,
          temperature,
          thinkingMode: "none",
          timeoutMs: perModelTimeoutMs
        }));
      }

      if (!apiRes.ok) {
        const msg = payload?.error?.message || `Gemini API returned HTTP ${apiRes.status}`;
        modelErrors.push(`${model}(${apiRes.status}): ${msg}`);
        const err = new Error(msg);
        err.status = apiRes.status;
        const isInvalidKey = /API_KEY_INVALID|API key not valid/i.test(msg);
        if (!isInvalidKey) {
          err.shouldTryNextModel = true;
          lastError = err;
          continue;
        }
        throw err;
      }

      const contentParts = (payload?.candidates?.[0]?.content?.parts || []).filter(p => !p.thought);
      const text = contentParts
        .map(p => p.text || "")
        .join("\n")
        .trim();
      return extractJsonFromModelText(text);
    } catch (err) {
      if (err.name === "AbortError") {
        modelErrors.push(`${model}: timeout`);
        lastError = new Error(`Gemini models timed out (${modelErrors.join(" | ")}).`);
        continue;
      }
      if (err.shouldTryNextModel || err.isModelUnavailable) {
        lastError = new Error(`Gemini error (${modelErrors.join(" | ")})`);
        continue;
      }
      modelErrors.push(`${model}: ${err.message}`);
      lastError = new Error(`Gemini error (${modelErrors.join(" | ")})`);
      continue;
    }
  }

  throw lastError || new Error("No compatible Gemini model responded.");
}

function formatDietaryRulesForPrompt(dietary = {}) {
  const rules = [];
  if (dietary.glutenFree) rules.push("100% Gluten-Free (use certified GF tamari, GF pasta/flour/breadcrumbs; no wheat)");
  if (dietary.dairyFree) rules.push("100% Dairy-Free (use plant butter, olive oil, unsweetened oat/almond milk, dairy-free cheese or skip dairy)");
  if (dietary.noSourCream) rules.push("NO sour cream and NO cream cheese");
  if (dietary.noSeafood) rules.push("NO seafood or fish");
  if (dietary.vegetarian) rules.push("Vegetarian (no meat, poultry, or fish)");
  if (dietary.nutFree) rules.push("Nut-Free (no tree nuts or peanuts)");
  if (dietary.lowCarb) rules.push("Low-Carb friendly (prefer cauliflower rice, zucchini, greens over heavy starch)");
  if (dietary.customRules) rules.push(`Additional custom household dietary rules / swaps: ${dietary.customRules}`);
  if (dietary.dislikes) rules.push(`Avoid these disliked ingredients: ${dietary.dislikes}`);
  if (dietary.seafoodSwapBar) {
    rules.push("If any meal uses salmon or shrimp, include a simple chicken/steak swap note for non-seafood eaters.");
  }
  return rules.length ? rules.join("\n- ") : "No special restrictions";
}

async function scanFridgeOrReceiptImage({ imageBase64, mimeType, sourceType = "auto" }) {
  const cleanBase64 = String(imageBase64 || "").replace(/^data:[^;]+;base64,/i, "").trim();
  if (!cleanBase64) {
    throw new Error("Please select or capture a photo first.");
  }

  const safeMime = /^image\/(jpeg|jpg|png|webp|heic|heif)$/i.test(mimeType || "")
    ? (mimeType.toLowerCase() === "image/jpg" ? "image/jpeg" : mimeType.toLowerCase())
    : "image/jpeg";

  const modeHint = sourceType === "receipt"
    ? "The user indicated this is a GROCERY RECEIPT. Expand store receipt abbreviations into clear, plain English ingredient names and ignore store info, taxes, coupons, totals, and non-food household items."
    : sourceType === "fridge"
      ? "The user indicated this is a FRIDGE or PANTRY photo. Identify visible food items, proteins, produce, condiments, dairy/plant alternatives, and leftovers."
      : "Detect automatically whether this is a fridge/pantry photo or a grocery receipt. For receipts, expand abbreviations into clear ingredient names and skip non-food items, taxes, and totals.";

  const prompt = `You are helping a busy family meal planner identify available food ingredients from an image.
${modeHint}

Return ONLY valid JSON matching this exact structure:
{
  "detectedSource": "fridge" | "receipt" | "pantry",
  "summary": "Short 1-sentence friendly summary of what was spotted",
  "items": [
    {
      "name": "Plain English ingredient name (e.g. Boneless Skinless Chicken Breast)",
      "quantity": "Estimated amount or pack size if visible (e.g. '1.5 lbs', '1 bunch', 'about 1/2 bag', or '1')",
      "category": "Produce" | "Meat & Poultry" | "Seafood" | "Dairy & Plant Alternatives" | "Canned Goods" | "Grains & Pasta" | "Condiments & Sauces" | "Frozen" | "Spices" | "Pantry & Baking"
    }
  ]
}

Rules:
- Only include actual food/cooking items (no paper towels, soap, taxes, subtotals, dates, or store logos).
- Deduplicate obvious repeats.
- Keep item names clean and recipe-friendly.`;

  const result = await callGeminiJson([
    { text: prompt },
    { inlineData: { mimeType: safeMime, data: cleanBase64 } }
  ], 0.2);

  const items = Array.isArray(result.items)
    ? result.items
        .map(it => ({
          name: String(it?.name || "").trim(),
          quantity: String(it?.quantity || "1").trim() || "1",
          category: String(it?.category || "Pantry & Baking").trim() || "Pantry & Baking"
        }))
        .filter(it => it.name)
    : [];

  return {
    detectedSource: String(result.detectedSource || sourceType || "fridge"),
    summary: String(result.summary || `Found ${items.length} food item(s).`),
    items
  };
}

async function generateFridgeMeals({
  detectedItems = [],
  extraNotes = "",
  goalMode = "glp1",
  servings = 4,
  mealCount = 3,
  dietary = {},
  profileName = "Family Table"
}) {
  const cleanItems = (Array.isArray(detectedItems) ? detectedItems : [])
    .map(it => typeof it === "string" ? it.trim() : `${it?.quantity ? it.quantity + " " : ""}${it?.name || ""}`.trim())
    .filter(Boolean);

  if (!cleanItems.length && !String(extraNotes || "").trim()) {
    throw new Error("Add or scan at least one ingredient before generating meals.");
  }

  const count = Math.max(1, Math.min(4, Number(mealCount) || 3));
  const targetServings = Math.max(1, Math.min(8, Number(servings) || 4));

  const goalInstructions = {
    glp1: "GLP-1 Friendly & Macro-Balanced: Prioritize lean protein (aim for 30g+ protein per serving), high dietary fiber (6g+ when possible), gentle healthy fats, lower added sugar/grease, and satisfying moderate portions that are easy to digest and reheat well for busy parents.",
    "high-protein": "High-Protein / Lower-Carb Family Meals: Aim for 35g+ protein per serving with non-starchy veggies and lighter carbs.",
    balanced: "Balanced Weeknight Family Dinners: Practical, comforting, protein-rich meals with veggies and balanced carbs that busy parents can cook in 20-35 minutes."
  };

  const goalText = goalInstructions[goalMode] || goalInstructions.glp1;
  const dietaryText = formatDietaryRulesForPrompt(dietary);

  const prompt = `You are a practical chef and registered-dietitian-style meal planner for "${profileName}".
Available ingredients detected from the user's fridge/receipt:
${cleanItems.map(x => `- ${x}`).join("\n") || "- (None scanned; use notes below)"}
${extraNotes ? `\nAdditional items / notes from user:\n${extraNotes}` : ""}

Nutrition & Lifestyle Goal:
${goalText}

Mandatory Household Dietary Rules (NEVER violate these):
- ${dietaryText}

Task:
Create ${count} distinct, realistic, delicious recipes (${targetServings} servings each) that maximize use of the available ingredients above and minimize extra shopping. Assume basic household staples like salt, black pepper, olive oil, and water are on hand unless specialty items are needed.

Return ONLY valid JSON matching this exact schema:
{
  "meals": [
    {
      "title": "Descriptive recipe title",
      "prepTime": "10 min",
      "cookTime": "20 min",
      "servings": ${targetServings},
      "summary": "1-sentence appetizing description",
      "glp1Tip": "Short practical nutrition/GLP-1 or busy-parent prep tip (e.g. portioning or protein-first tip)",
      "macros": {
        "calories": 420,
        "proteinGrams": 36,
        "carbsGrams": 28,
        "fatGrams": 16,
        "fiberGrams": 7
      },
      "ingredientsUsingFridge": ["Chicken breast", "Broccoli"],
      "missingIngredients": [
        { "item": "Ingredient to buy", "amount": "1 can", "aisle": "Canned Goods" }
      ],
      "allIngredients": [
        { "item": "Full ingredient name", "amount": "1.5 lbs", "aisle": "Meat & Poultry", "note": "Optional prep or GF/DF label note" }
      ],
      "steps": [
        "Clear step 1...",
        "Clear step 2..."
      ],
      "helperTasks": [
        { "assignee": "Partner / Helper", "task": "Short 5-min early prep task" }
      ]
    }
  ],
  "combinedMissingList": [
    { "item": "Missing ingredient name", "amount": "Total amount if making all suggested meals", "aisle": "Produce", "forMeals": ["Meal Title"] }
  ]
}

Important:
- "missingIngredients" MUST ONLY include ingredients NOT already present in the user's available ingredients list (and skip salt/pepper/water).
- Keep aisle values within: "Produce", "Meat & Poultry", "Seafood", "Dairy & Plant Alternatives", "Canned Goods", "Grains & Pasta", "Condiments & Sauces", "International & Soy", "Frozen", "Spices", "Snacks", "Pantry & Baking".
- Ensure every recipe strictly obeys all Mandatory Household Dietary Rules.`;

  const result = await callGeminiJson([{ text: prompt }], 0.5);
  const meals = Array.isArray(result.meals) ? result.meals : [];
  const combinedMissingList = Array.isArray(result.combinedMissingList) ? result.combinedMissingList : [];

  return {
    meals: meals.map(m => ({
      title: String(m?.title || "Fridge Meal Idea").trim(),
      prepTime: String(m?.prepTime || "15 min"),
      cookTime: String(m?.cookTime || "20 min"),
      servings: Number(m?.servings) || targetServings,
      summary: String(m?.summary || "").trim(),
      glp1Tip: String(m?.glp1Tip || "").trim(),
      macros: {
        calories: Math.round(Number(m?.macros?.calories) || 0),
        proteinGrams: Math.round(Number(m?.macros?.proteinGrams) || 0),
        carbsGrams: Math.round(Number(m?.macros?.carbsGrams) || 0),
        fatGrams: Math.round(Number(m?.macros?.fatGrams) || 0),
        fiberGrams: Math.round(Number(m?.macros?.fiberGrams) || 0)
      },
      ingredientsUsingFridge: Array.isArray(m?.ingredientsUsingFridge) ? m.ingredientsUsingFridge.map(s => String(s || "").trim()).filter(Boolean) : [],
      missingIngredients: Array.isArray(m?.missingIngredients)
        ? m.missingIngredients.map(mi => ({
            item: String(mi?.item || "").trim(),
            amount: String(mi?.amount || "1").trim() || "1",
            aisle: String(mi?.aisle || "Pantry & Baking").trim() || "Pantry & Baking"
          })).filter(mi => mi.item)
        : [],
      allIngredients: Array.isArray(m?.allIngredients)
        ? m.allIngredients.map(ai => ({
            item: String(ai?.item || "").trim(),
            amount: String(ai?.amount || "1").trim() || "1",
            aisle: String(ai?.aisle || "Pantry & Baking").trim() || "Pantry & Baking",
            note: String(ai?.note || "").trim()
          })).filter(ai => ai.item)
        : [],
      steps: Array.isArray(m?.steps) ? m.steps.map(s => String(s || "").trim()).filter(Boolean) : [],
      helperTasks: Array.isArray(m?.helperTasks) ? m.helperTasks : []
    })),
    combinedMissingList: combinedMissingList
      .map(ci => ({
        item: String(ci?.item || "").trim(),
        amount: String(ci?.amount || "1").trim() || "1",
        aisle: String(ci?.aisle || "Pantry & Baking").trim() || "Pantry & Baking",
        forMeals: Array.isArray(ci?.forMeals) ? ci.forMeals.map(s => String(s || "").trim()).filter(Boolean) : []
      }))
      .filter(ci => ci.item)
  };
}

async function discoverRecipesWithGemini({
  promptQuery = "",
  currentWeekTitles = [],
  favoriteTitles = [],
  dietary = {},
  profileName = "Dawn's Family Table",
  members = "Dawn, Husband, Grace & Mom",
  graceSwapLabel = "Chicken Breast Tenders"
}) {
  const rules = [];
  if (dietary.glutenFree) rules.push("100% Gluten-Free (use GF pasta, GF 1-to-1 flour, 4C GF breadcrumbs, GF Tamari instead of soy sauce)");
  if (dietary.dairyFree) rules.push("100% Dairy-Free (use plant-based butter, unsweetened plain oat milk or coconut milk, dairy-free shreds)");
  if (dietary.noSourCream) {
    rules.push(dietary.dairyFree
      ? "STRICTLY NO sour cream, NO cream cheese, and NO heavy mayo sauces (use savory broth + plant butter + splash of oat milk for creamy sauces)"
      : "STRICTLY NO sour cream and NO cream cheese (use regular butter, broth, or milk/cream for creamy sauces)");
  }
  if (!dietary.glutenFree) rules.push("Gluten is ALLOWED — use standard regular ingredients (do NOT add 'gluten-free' notes or substitutions)");
  if (!dietary.dairyFree) rules.push("Dairy is ALLOWED — use standard real butter, milk, cheese, and cream (do NOT substitute plant butter or oat milk)");
  if (dietary.noSeafood) rules.push("No fish or seafood");
  if (dietary.vegetarian) rules.push("Vegetarian");
  if (dietary.nutFree) rules.push("Nut-Free");
  if (dietary.lowCarb) rules.push("Low-Carb / Keto friendly");
  if (dietary.customRules) rules.push(`Additional custom household dietary rules / swaps: ${dietary.customRules}`);
  if (dietary.dislikes) rules.push(`Avoid these disliked ingredients: ${dietary.dislikes}`);
  if (dietary.seafoodSwapBar) {
    rules.push(`If suggesting a Salmon or Shrimp dish, season it boldly (never bland!) and note that Grace gets ${graceSwapLabel} cooked in a separate pan with the same seasoning`);
  }

  const weekContext = Array.isArray(currentWeekTitles) && currentWeekTitles.length
    ? currentWeekTitles.join("; ")
    : "None selected yet";
  const favContext = Array.isArray(favoriteTitles) && favoriteTitles.length
    ? favoriteTitles.slice(0, 12).join("; ")
    : "Pioneer Woman comfort food, How Sweet Eats (Jessica Merchant) weeknight sheet pans & bowls, Italian Meatloaf, Shrimp & Grits, Chili-Lime Sweet Potato Taco Bowls";

  const userRequest = String(promptQuery || "").trim()
    ? `User Request / Craving / Search: "${String(promptQuery).trim()}"`
    : `User Request: Suggest 4 new, crowd-pleasing family dinners that complement their current week's menu (offering great variety in proteins, cooking methods, and flavors without repeating what is already planned this week).`;

  const prompt = `You are a culinary curator designing 4 delicious dinner recipes for "${profileName}" (Household members: ${members}).

${userRequest}

Draw inspiration from a WIDE variety of the most popular, top-rated recipe creators and culinary sources—such as Pinch of Yum, RecipeTin Eats (Nagi), Skinnytaste (Gina Homolka), The Defined Dish (Alex Snodgrass), Half Baked Harvest, Damn Delicious, AllRecipes, Food Network, Serious Eats, NYT Cooking, Delish, Nom Nom Paleo, The Pioneer Woman, and How Sweet Eats. Make sure the 4 recipes represent diverse, popular sources (do NOT limit to just Pioneer Woman or How Sweet Eats unless specifically requested).

Current Meals Already Planned This Week (DO NOT repeat these—complement them!):
${weekContext}

Household's Favorite Go-To Recipes (for taste & comfort reference):
${favContext}

Mandatory Household Dietary Rules:
${rules.length ? rules.map(r => `- ${r}`).join("\n") : "- Standard family-friendly dinner"}

Return ONLY valid JSON with this exact structure:
{
  "results": [
    {
      "title": "Descriptive, appetizing recipe title",
      "chef": "Popular source style (e.g., 'Pinch of Yum Style', 'RecipeTin Eats Style', 'The Defined Dish Style', 'Skinnytaste Style', 'AllRecipes Favorite')",
      "prepTime": "10 min",
      "cookTime": "20 min",
      "whyItFits": "1 short sentence explaining why this is a popular favorite and how it fits their week",
      "macros": {
        "calories": 480,
        "proteinGrams": 38
      },
      "ingredients": [
        "2 lbs boneless skinless chicken thighs",
        "3 tbsp plant-based butter",
        "..."
      ],
      "steps": [
        "Step 1 (include exact oven temp / heat level, ingredient measurements, and cooking time in minutes)...",
        "Step 2 (include exact measurements, pan technique, and time in minutes)...",
        "Step 3 (include finishing touches, doneness cues, and serving details)...",
        "Step 4..."
      ]
    }
  ]
}`;

  const parsed = await callGeminiJson([{ text: prompt }], 0.5, { preferFast: true, timeoutMs: 25000 });
  const rawList = Array.isArray(parsed?.results) ? parsed.results : (Array.isArray(parsed?.recipes) ? parsed.recipes : []);
  return rawList.slice(0, 6).map(r => ({
    title: String(r?.title || "Chef Inspired Family Dinner").trim(),
    chef: String(r?.chef || "✨ Gemini Chef").trim(),
    sourceUrl: "Gemini AI Custom Selection",
    prepTime: String(r?.prepTime || "12 min").trim(),
    cookTime: String(r?.cookTime || "20 min").trim(),
    whyItFits: String(r?.whyItFits || "").trim(),
    macros: r?.macros ? {
      calories: Math.round(Number(r.macros.calories) || 0),
      proteinGrams: Math.round(Number(r.macros.proteinGrams) || 0)
    } : null,
    ingredients: Array.isArray(r?.ingredients) ? r.ingredients.map(i => String(i || "").trim()).filter(Boolean) : [],
    steps: Array.isArray(r?.steps) ? r.steps.map(s => String(s || "").trim()).filter(Boolean) : []
  })).filter(r => r.ingredients.length > 0);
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

  // Handle Android / OS Share Target POST directly on the server (works even when TWA bypasses Service Worker!)
  if (parsedUrl.pathname === "/share-target" && req.method === "POST") {
    try {
      const rawBuf = await readRawBufferBody(req, 15 * 1024 * 1024);
      const ct = req.headers["content-type"] || "";
      let shareData = { title: "", text: "", url: "", imageBase64: "", mimeType: "image/jpeg" };
      if (/multipart\/form-data/i.test(ct)) {
        shareData = parseMultipartShareRequest(rawBuf, ct);
      } else {
        const params = new URLSearchParams(rawBuf.toString("utf-8"));
        shareData.title = params.get("title") || "";
        shareData.text = params.get("text") || "";
        shareData.url = params.get("url") || "";
      }

      const shareId = crypto.randomBytes(8).toString("hex");
      pendingShareItems.set(shareId, { ...shareData, ts: Date.now() });
      // Clean up expired share items older than 5 minutes
      for (const [k, v] of pendingShareItems.entries()) {
        if (Date.now() - v.ts > 5 * 60 * 1000) pendingShareItems.delete(k);
      }

      res.writeHead(303, { Location: `/?share=1&shareId=${shareId}` });
      res.end();
    } catch (_) {
      res.writeHead(303, { Location: "/?share=1" });
      res.end();
    }
    return;
  }

  // Retrieve pending server-parsed Share Target payload
  if (parsedUrl.pathname === "/api/shared-payload" && req.method === "GET") {
    const id = String(parsedUrl.searchParams.get("id") || "").trim();
    const item = pendingShareItems.get(id) || null;
    if (item) pendingShareItems.delete(id);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: Boolean(item), payload: item }));
    return;
  }

  // Digital Asset Links (required for Android Trusted Web Activity / Google Play Store full-screen verification)
  if (parsedUrl.pathname === "/.well-known/assetlinks.json" && req.method === "GET") {
    const pkgName = String(process.env.ANDROID_PACKAGE_NAME || "com.jsdrapps.familytable").trim();
    const defaultPrint = "B2:BD:70:BB:17:F4:2D:13:9E:2C:0C:92:1A:39:1E:81:4D:FD:3C:52:3B:4C:89:78:AE:8E:E4:BA:2D:78:EE:61,2D:4D:D8:A1:53:D9:A0:7A:07:C4:23:98:48:79:10:3D:BD:D9:D8:59:02:0A:31:C5:42:A5:AF:3D:A5:8A:92:31,5E:B8:51:50:0E:65:73:A3:A0:09:BE:7F:41:81:E4:77:53:84:6B:8B:FB:1B:40:8F:87:DC:D8:93:C2:04:14:2F,BF:0B:D6:08:9F:4F:19:8E:6A:2C:4B:46:36:A7:BD:7D:D5:2A:6D:CC:24:7C:A3:10:6B:63:4E:0C:C4:92:75:5A,2A:62:51:22:63:A6:62:A3:08:A3:12:B2:9B:7E:8E:F0:A8:C5:62:90:BB:0D:E5:FE:78:26:E9:2A:88:0B:52:1C,19:50:45:CA:AD:54:EB:E8:CC:E5:A7:92:D5:3E:4D:4A:B1:ED:26:86:1D:96:98:40:9B:D0:40:8D:4A:67:C6:A8";
    const rawPrints = String(process.env.ANDROID_SHA256_FINGERPRINTS || defaultPrint)
      .split(",")
      .map(s => s.trim())
      .filter(Boolean);
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: pkgName,
          sha256_cert_fingerprints: rawPrints
        }
      }
    ], null, 2));
    return;
  }

  // Dedicated Android Installer Page (/android)
  if (parsedUrl.pathname === "/android" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
    res.end(`<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Install Family Table for Android</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:32px auto;padding:0 18px;line-height:1.5;color:#1c1917;background:#f1f5f9}.card{background:#fff;border:1px solid #cbd5e1;border-radius:24px;padding:26px;box-shadow:0 4px 16px rgba(0,0,0,0.06);text-align:center}img{width:76px;height:76px;border-radius:20px;box-shadow:0 2px 8px rgba(0,0,0,0.12)}h1{color:#33415C;font-size:22px;margin:14px 0 6px}p{font-size:14px;color:#57534e;margin:0 0 18px}.btn{display:block;background:#B85028;color:#fff;text-decoration:none;font-weight:800;font-size:16px;padding:15px 20px;border-radius:16px;box-shadow:0 3px 10px rgba(184,80,40,0.3)}.steps{text-align:left;background:#f8fafc;border:1px solid #e2e8f0;border-radius:16px;padding:14px 18px;margin-top:20px;font-size:13px;color:#334155}.steps li{margin-bottom:8px}</style>
</head><body>
<div class="card">
  <img src="/dawn-avatar.png" alt="Family Table" />
  <h1>Family Table — Android App</h1>
  <p>Native Android package (1.1 MB) with full-screen Cook Mode &amp; Share-from-Messages photo support.</p>
  <a class="btn" href="/FamilyTable-v2.apk" download="FamilyTable-v2.apk">📲 Download FamilyTable-v2.apk</a>
  <div class="steps">
    <strong>Quick Install Steps:</strong>
    <ol style="padding-left:18px;margin:8px 0 0">
      <li>Tap the orange button above to download <strong>FamilyTable-v2.apk</strong>.</li>
      <li>When Chrome finishes downloading, tap <strong>Open</strong>.</li>
      <li>Tap <strong>Install</strong> (if Play Protect prompts you, tap <strong>More details → Install anyway</strong>).</li>
    </ol>
  </div>
  <p style="margin-top:18px;font-size:13px"><a href="/" style="color:#33415C;font-weight:700">← Back to Web App</a></p>
</div>
</body></html>`);
    return;
  }

  // Direct Native Android APK Download Route (/download-apk or /FamilyTable-v2.apk)
  if (
    (parsedUrl.pathname === "/download-apk" ||
      parsedUrl.pathname === "/FamilyTable.apk" ||
      parsedUrl.pathname === "/FamilyTable-v1.apk" ||
      parsedUrl.pathname === "/FamilyTable-v2.apk") &&
    (req.method === "GET" || req.method === "HEAD")
  ) {
    const apkPath = path.join(ROOT_DIR, "FamilyTable.apk");
    if (fs.existsSync(apkPath)) {
      const stat = fs.statSync(apkPath);
      res.writeHead(200, {
        "Content-Type": "application/vnd.android.package-archive",
        "Content-Disposition": 'attachment; filename="FamilyTable-v2.apk"',
        "Content-Length": stat.size,
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "Accept-Ranges": "bytes"
      });
      if (req.method === "HEAD") {
        res.end();
      } else {
        fs.createReadStream(apkPath).pipe(res);
      }
      return;
    }
  }

  // Privacy Policy page (required for Google Play Store)
  if (parsedUrl.pathname === "/privacy" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Privacy Policy — Family Table</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:740px;margin:40px auto;padding:0 20px;line-height:1.6;color:#1c1917;background:#faf8f5}h1,h2{color:#33415C}a{color:#B85028}</style>
</head><body>
<h1>Privacy Policy — Family Table</h1>
<p><strong>Effective Date:</strong> December 2026</p>
<p>Family Table is a meal planning and grocery list application designed to help households organize recipes, dietary preferences, and shopping lists.</p>
<h2>1. Information We Collect</h2>
<ul>
  <li><strong>Account Information:</strong> When you create an account, we store your name, email address, and a securely salted/hashed password.</li>
  <li><strong>Household Data:</strong> Recipes, weekly meal plans, grocery lists, dietary preferences, and preferred store lists you save in the app.</li>
</ul>
<h2>2. How We Use Information</h2>
<p>Your data is used solely to sync your recipes, meal plans, and grocery lists across your household members' devices via your private household invite code. We do not sell or share your personal data with third-party advertisers.</p>
<h2>3. Data Deletion</h2>
<p>You can delete your account at any time directly inside the app (under <strong>Account → Delete My Account</strong>) or on our <a href="/delete-account">Account Deletion Page</a>.</p>
<p><a href="/">← Back to Family Table</a></p>
</body></html>`);
    return;
  }

  // Public Account Deletion page (required by Google Play Store Data Safety policy)
  if (parsedUrl.pathname === "/delete-account" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(`<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>Delete Account — Family Table</title>
<style>body{font-family:system-ui,-apple-system,sans-serif;max-width:540px;margin:40px auto;padding:0 20px;line-height:1.6;color:#1c1917;background:#faf8f5}.card{background:#fff;border:1px solid #e7e5e4;border-radius:20px;padding:24px;box-shadow:0 2px 8px rgba(0,0,0,0.04)}h1{color:#33415C;margin-top:0}input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #d6d3d1;border-radius:10px;margin-bottom:12px;font-size:14px}button{width:100%;background:#b91c1c;color:#fff;border:none;padding:12px;border-radius:10px;font-weight:700;cursor:pointer}#msg{margin-top:12px;font-size:14px;font-weight:600}a{color:#B85028}</style>
</head><body>
<div class="card">
  <h1>Delete Your Account</h1>
  <p>Enter your Family Table account email and password below to permanently delete your login credentials and session history. (Shared household recipes remain intact for other family members.)</p>
  <form id="delForm">
    <label>Email Address</label>
    <input type="email" id="email" required placeholder="you@example.com" />
    <label>Password</label>
    <input type="password" id="password" required placeholder="••••••••" />
    <button type="submit">Permanently Delete My Account</button>
  </form>
  <div id="msg"></div>
  <p style="margin-top:20px;font-size:13px"><a href="/">← Back to Family Table</a> • <a href="/privacy">Privacy Policy</a></p>
</div>
<script>
document.getElementById("delForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!confirm("Are you sure you want to permanently delete your account?")) return;
  const msgEl = document.getElementById("msg");
  msgEl.textContent = "Deleting account...";
  msgEl.style.color = "#33415C";
  try {
    const res = await fetch("/api/auth/delete-account", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: document.getElementById("email").value,
        password: document.getElementById("password").value
      })
    });
    const data = await res.json();
    if (data.ok) {
      msgEl.style.color = "#15803d";
      msgEl.textContent = "✓ Your account has been permanently deleted.";
      document.getElementById("delForm").reset();
    } else {
      msgEl.style.color = "#b91c1c";
      msgEl.textContent = data.error || "Could not delete account.";
    }
  } catch (err) {
    msgEl.style.color = "#b91c1c";
    msgEl.textContent = "Network error. Please try again.";
  }
});
</script>
</body></html>`);
    return;
  }

  // API: Auth — Current User & Linked Households
  if (parsedUrl.pathname === "/api/auth/me" && req.method === "GET") {
    const user = await getUserBySession(req);
    if (!user) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, user: null, households: [] }));
      return;
    }
    const store = await loadProfilesStore();
    const memberIds = await getUserHouseholdIds(user.id);
    const households = store.profiles.filter(p => memberIds.includes(p.id));
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true, user, households }));
    return;
  }

  // API: Auth — Register (Create New Household OR Join via 6-Char Invite Code)
  if (parsedUrl.pathname === "/api/auth/register" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim();
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const mode = body.mode === "join" ? "join" : "create";
      const inviteCode = String(body.inviteCode || "").trim().toUpperCase();
      const householdName = String(body.householdName || "").trim();

      if (!name || !email || !email.includes("@")) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Please enter a valid name and email address." }));
        return;
      }
      if (password.length < 6) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Password must be at least 6 characters." }));
        return;
      }

      const existing = await findUserByEmail(email);
      if (existing) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "An account with this email already exists. Please Sign In." }));
        return;
      }

      const store = await loadProfilesStore();
      let targetProfile = null;

      if (mode === "join") {
        if (!inviteCode) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: "Please enter a 6-character Household Invite Code." }));
          return;
        }
        targetProfile = store.profiles.find(p => (p.inviteCode || "").toUpperCase() === inviteCode);
        if (!targetProfile) {
          res.writeHead(404, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: `No household found with invite code "${inviteCode}".` }));
          return;
        }
      } else {
        const hName = householdName || `${name}'s Family Table`;
        let newId = sanitizeProfileId(hName);
        if (store.profiles.some(p => p.id === newId)) {
          newId = `${newId}-${crypto.randomBytes(2).toString("hex")}`;
        }
        let code = generateInviteCode();
        while (store.profiles.some(p => p.inviteCode === code)) code = generateInviteCode();

        const reqDiet = body.dietary && typeof body.dietary === "object" ? body.dietary : {};
        targetProfile = {
          id: newId,
          name: hName,
          emoji: "🍽️",
          members: name,
          subtitle: "",
          inviteCode: code,
          dietary: {
            glutenFree: Boolean(reqDiet.glutenFree),
            dairyFree: Boolean(reqDiet.dairyFree),
            noSourCream: Boolean(reqDiet.noSourCream),
            noSeafood: Boolean(reqDiet.noSeafood),
            vegetarian: Boolean(reqDiet.vegetarian),
            nutFree: Boolean(reqDiet.nutFree),
            lowCarb: Boolean(reqDiet.lowCarb),
            seafoodSwapBar: false,
            dislikes: String(reqDiet.dislikes || "").trim()
          },
          stores: ["Aldi", "Publix", "Walmart", "Food Lion"],
          quickSearches: ["🍗 Chicken", "🥩 Beef", "🍝 Pasta", "🍲 Soup", "🥗 High Protein"],
          isDefault: false
        };
        store.profiles.push(targetProfile);
        await saveProfilesStore(store);
      }

      const user = await createUserRecord({ name, email, password });
      await addHouseholdMember(user.id, targetProfile.id, mode === "create" ? "owner" : "member");
      const token = await createSessionForUser(user.id);
      setSessionCookie(res, token);

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, user, activeProfileId: targetProfile.id, households: [targetProfile] }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // API: Auth — Login
  if (parsedUrl.pathname === "/api/auth/login" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const userRow = await findUserByEmail(email);
      if (!userRow || !verifyPassword(password, userRow.password_hash)) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Invalid email or password." }));
        return;
      }

      const token = await createSessionForUser(userRow.id);
      setSessionCookie(res, token);

      const store = await loadProfilesStore();
      const memberIds = await getUserHouseholdIds(userRow.id);
      const households = store.profiles.filter(p => memberIds.includes(p.id));

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: true,
        user: { id: userRow.id, name: userRow.name, email: userRow.email },
        households,
        activeProfileId: households[0]?.id || "dawn"
      }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // API: Auth — Join Additional Household with Invite Code (when already signed in)
  if (parsedUrl.pathname === "/api/auth/join" && req.method === "POST") {
    try {
      const user = await getUserBySession(req);
      if (!user) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Please sign in first." }));
        return;
      }
      const body = await readJsonBody(req);
      const inviteCode = String(body.inviteCode || "").trim().toUpperCase();
      const store = await loadProfilesStore();
      const targetProfile = store.profiles.find(p => (p.inviteCode || "").toUpperCase() === inviteCode);
      if (!targetProfile) {
        res.writeHead(404, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: `No household found with invite code "${inviteCode}".` }));
        return;
      }

      await addHouseholdMember(user.id, targetProfile.id, "member");
      const memberIds = await getUserHouseholdIds(user.id);
      const households = store.profiles.filter(p => memberIds.includes(p.id));
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, joinedProfile: targetProfile, households }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // API: Auth — Logout
  if (parsedUrl.pathname === "/api/auth/logout" && req.method === "POST") {
    await deleteSessionToken(req);
    clearSessionCookie(res);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ ok: true }));
    return;
  }

  // API: Auth — Update Own Account (Name / Password)
  if (parsedUrl.pathname === "/api/auth/update-profile" && req.method === "POST") {
    try {
      const user = await getUserBySession(req);
      if (!user) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Please sign in first." }));
        return;
      }
      const body = await readJsonBody(req);
      const name = String(body.name || "").trim();
      const newPassword = String(body.newPassword || "");
      if (!name) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Name cannot be empty." }));
        return;
      }
      if (newPassword && newPassword.length < 6) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "New password must be at least 6 characters." }));
        return;
      }
      const updated = await updateUserRecord(user.id, { name, newPassword: newPassword || null });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, user: updated }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // API: Auth — Delete Own Account (Self-service in-app or via /delete-account form)
  if (parsedUrl.pathname === "/api/auth/delete-account" && req.method === "POST") {
    try {
      const sessionUser = await getUserBySession(req);
      const body = await readJsonBody(req);
      let targetUserId = sessionUser ? sessionUser.id : null;

      if (!targetUserId) {
        const email = String(body.email || "").trim().toLowerCase();
        const password = String(body.password || "");
        const userRow = await findUserByEmail(email);
        if (!userRow || !verifyPassword(password, userRow.password_hash)) {
          res.writeHead(401, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: "Invalid email or password." }));
          return;
        }
        targetUserId = userRow.id;
      }

      await deleteUserRecord(targetUserId);
      clearSessionCookie(res);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // API: Admin — List or Delete Registered User Accounts
  if (parsedUrl.pathname === "/api/admin/users") {
    const store = await loadProfilesStore();
    const providedPin = req.headers["x-admin-pin"] || "";
    if (store.adminPinHash && hashPin(providedPin) !== store.adminPinHash) {
      res.writeHead(403, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: "Invalid Admin PIN" }));
      return;
    }
    if (req.method === "GET") {
      const users = await listAllUsersWithHouseholds();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, users }));
      return;
    }
    if (req.method === "DELETE") {
      const targetId = String(parsedUrl.searchParams.get("id") || "").trim();
      if (!targetId) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Missing user id" }));
        return;
      }
      await deleteUserRecord(targetId);
      const users = await listAllUsersWithHouseholds();
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, users }));
      return;
    }
  }

  // API: Admin — Reset Any User's Password
  if (parsedUrl.pathname === "/api/admin/users/reset-password" && req.method === "POST") {
    try {
      const store = await loadProfilesStore();
      const body = await readJsonBody(req);
      const providedPin = req.headers["x-admin-pin"] || body.adminPin || "";
      if (store.adminPinHash && hashPin(providedPin) !== store.adminPinHash) {
        res.writeHead(403, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Invalid Admin PIN" }));
        return;
      }
      const userId = String(body.userId || "").trim();
      const newPassword = String(body.newPassword || "");
      if (!userId || newPassword.length < 6) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Password must be at least 6 characters." }));
        return;
      }
      await updateUserRecord(userId, { name: null, newPassword });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    } catch (err) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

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
      const user = await getUserBySession(req);
      const memberIds = user ? await getUserHouseholdIds(user.id) : [];
      const providedPin = req.headers["x-admin-pin"] || "";
      const hasValidPin = Boolean(store.adminPinHash && providedPin && hashPin(providedPin) === store.adminPinHash);
      const isDawnOwnerWithoutPin = !store.adminPinHash && (!user || memberIds.includes("dawn"));
      const isAdminUnlocked = hasValidPin || isDawnOwnerWithoutPin;
      const requestedId = sanitizeProfileId(parsedUrl.searchParams.get("profile") || "dawn");
      let visibleProfiles;
      if (isAdminUnlocked) {
        visibleProfiles = store.profiles;
      } else if (user && memberIds.length > 0) {
        visibleProfiles = store.profiles.filter(p => memberIds.includes(p.id));
      } else {
        visibleProfiles = store.profiles.filter(p => p.id === requestedId);
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: true,
        hasPin: true,
        isAdminUnlocked,
        profiles: visibleProfiles.length ? visibleProfiles : [store.profiles[0]]
      }));
      return;
    }

    if (req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        const store = await loadProfilesStore();
        const user = await getUserBySession(req);
        const providedPin = req.headers["x-admin-pin"] || body.adminPin || "";
        const incoming = body.profile || {};
        const name = String(incoming.name || "").trim();
        if (!name) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: "Profile name is required" }));
          return;
        }
        const id = sanitizeProfileId(incoming.id || name);
        const memberIds = user ? await getUserHouseholdIds(user.id) : [];
        const canEditAsMember = Boolean(user && memberIds.includes(id));
        const hasValidPin = Boolean(store.adminPinHash && providedPin && hashPin(providedPin) === store.adminPinHash);
        const isDawnOwnerWithoutPin = !store.adminPinHash && (!user || memberIds.includes("dawn"));
        const isAdminUnlocked = hasValidPin || isDawnOwnerWithoutPin;

        if (!isAdminUnlocked && !canEditAsMember) {
          res.writeHead(403, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: "Please sign in to your account (or enter the Admin PIN) to edit this profile." }));
          return;
        }

        const existingIdx = store.profiles.findIndex(p => p.id === id);
        const existingProfile = existingIdx >= 0 ? store.profiles[existingIdx] : null;
        let inviteCode = existingProfile?.inviteCode || incoming.inviteCode || generateInviteCode(id);
        if (!existingProfile) {
          while (store.profiles.some(p => p.inviteCode === inviteCode)) inviteCode = generateInviteCode();
        }
        const cleanProfile = {
          id,
          name,
          emoji: String(incoming.emoji || "🍽️").trim() || "🍽️",
          members: String(incoming.members || "").trim(),
          subtitle: String(incoming.subtitle || "").trim(),
          inviteCode,
          dietary: {
            glutenFree: Boolean(incoming.dietary && incoming.dietary.glutenFree),
            dairyFree: Boolean(incoming.dietary && incoming.dietary.dairyFree),
            noSourCream: Boolean(incoming.dietary && incoming.dietary.noSourCream),
            noSeafood: Boolean(incoming.dietary && incoming.dietary.noSeafood),
            vegetarian: Boolean(incoming.dietary && incoming.dietary.vegetarian),
            nutFree: Boolean(incoming.dietary && incoming.dietary.nutFree),
            lowCarb: Boolean(incoming.dietary && incoming.dietary.lowCarb),
            seafoodSwapBar: Boolean(incoming.dietary && incoming.dietary.seafoodSwapBar),
            customRules: String((incoming.dietary && incoming.dietary.customRules !== undefined) ? incoming.dietary.customRules : (existingProfile?.dietary?.customRules || "")).trim(),
            dislikes: String((incoming.dietary && incoming.dietary.dislikes) || "").trim()
          },
          customFoodTypes: Array.isArray(incoming.customFoodTypes)
            ? incoming.customFoodTypes.map(s => String(s).trim()).filter(Boolean)
            : (typeof incoming.customFoodTypes === "string"
                ? incoming.customFoodTypes.split(",").map(s => s.trim()).filter(Boolean)
                : (Array.isArray(existingProfile?.customFoodTypes) ? existingProfile.customFoodTypes : [])),
          stores: Array.isArray(incoming.stores) && incoming.stores.length
            ? incoming.stores.map(s => String(s).trim()).filter(Boolean)
            : (typeof incoming.stores === "string" && incoming.stores.trim()
                ? incoming.stores.split(",").map(s => s.trim()).filter(Boolean)
                : (existingProfile?.stores?.length ? existingProfile.stores : ["Aldi", "Publix", "Walmart", "Food Lion"])),
          quickSearches: Array.isArray(incoming.quickSearches) && incoming.quickSearches.length
            ? incoming.quickSearches.map(s => String(s).trim()).filter(Boolean)
            : (typeof incoming.quickSearches === "string" && incoming.quickSearches.trim()
                ? incoming.quickSearches.split(",").map(s => s.trim()).filter(Boolean)
                : (existingProfile?.quickSearches?.length
                    ? existingProfile.quickSearches
                    : (id === "dawn"
                        ? ["🤠 Pioneer Woman", "✨ How Sweet Eats", "🍋 Ina Garten", "🐟 Salmon", "🍤 Shrimp"]
                        : ["🍗 Chicken", "🥩 Beef", "🍝 Pasta", "🍲 Soup", "🥗 High Protein"]))),
          recipeFilterPills: Array.isArray(incoming.recipeFilterPills)
            ? incoming.recipeFilterPills.map(s => String(s).trim()).filter(Boolean)
            : (typeof incoming.recipeFilterPills === "string"
                ? incoming.recipeFilterPills.split(",").map(s => s.trim()).filter(Boolean)
                : (Array.isArray(existingProfile?.recipeFilterPills)
                    ? existingProfile.recipeFilterPills
                    : (id === "dawn"
                        ? ["🍗 Grace Swap", "⚡ Slow Cooker", "🍠 Sweet Potato Split"]
                        : ["⚡ Slow Cooker"]))),
          graceSwapItems: Array.isArray(incoming.graceSwapItems) && incoming.graceSwapItems.length
            ? incoming.graceSwapItems.map(s => String(s).trim()).filter(Boolean)
            : (typeof incoming.graceSwapItems === "string" && incoming.graceSwapItems.trim()
                ? incoming.graceSwapItems.split(",").map(s => s.trim()).filter(Boolean)
                : (existingProfile?.graceSwapItems?.length
                    ? existingProfile.graceSwapItems
                    : [
                        "🍗 Chicken Breast Tenders (1/2 lb)",
                        "🥩 Sirloin Steak Bites (1/2 lb)",
                        "🍗 Rotisserie / Pulled Chicken (2 cups)",
                        "🥡 Makes Own / Leftovers"
                      ])),
          enableQuickSearches: incoming.enableQuickSearches !== undefined ? Boolean(incoming.enableQuickSearches) : (existingProfile?.enableQuickSearches !== false),
          enableRecipeFilterPills: incoming.enableRecipeFilterPills !== undefined ? Boolean(incoming.enableRecipeFilterPills) : (existingProfile?.enableRecipeFilterPills !== false),
          enableGraceSwap: incoming.enableGraceSwap !== undefined ? Boolean(incoming.enableGraceSwap) : (existingProfile?.enableGraceSwap !== false),
          enableFamilyHelperPrep: incoming.enableFamilyHelperPrep !== undefined ? Boolean(incoming.enableFamilyHelperPrep) : Boolean(existingProfile?.enableFamilyHelperPrep),
          enableAutoPlanButtons: incoming.enableAutoPlanButtons !== undefined ? Boolean(incoming.enableAutoPlanButtons) : Boolean(existingProfile?.enableAutoPlanButtons),
          hiddenPlanBoards: Array.isArray(incoming.hiddenPlanBoards)
            ? incoming.hiddenPlanBoards.map(s => String(s).trim()).filter(Boolean)
            : (Array.isArray(existingProfile?.hiddenPlanBoards) ? existingProfile.hiddenPlanBoards : []),
          enableBar: Boolean(incoming.enableBar !== undefined ? incoming.enableBar : existingProfile?.enableBar),
          barPrefs: String(incoming.barPrefs !== undefined ? incoming.barPrefs : (existingProfile?.barPrefs || "")).trim(),
          isDefault: id === "dawn"
        };

        if (existingIdx >= 0) {
          store.profiles[existingIdx] = cleanProfile;
        } else {
          store.profiles.push(cleanProfile);
        }
        await saveProfilesStore(store);

        const visibleAfterSave = isAdminUnlocked
          ? store.profiles
          : store.profiles.filter(p => memberIds.includes(p.id) || p.id === cleanProfile.id);

        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, profile: cleanProfile, profiles: visibleAfterSave }));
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
        const parsed = await readJsonBody(req, 15 * 1024 * 1024);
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

  // API 1: Scrape any Recipe URL (Blogs, Pinterest, Instagram, TikTok, etc.)
  if (parsedUrl.pathname === "/api/fetch-recipe") {
    const targetUrl = parsedUrl.searchParams.get("url");
    const targetTitle = parsedUrl.searchParams.get("targetTitle") || "";
    if (!targetUrl) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Missing url parameter" }));
      return;
    }
    try {
      const scraped = await scrapeRecipeFromUrl(targetUrl, targetTitle);
      const recipes = (scraped && Array.isArray(scraped.allRecipes) && scraped.allRecipes.length)
        ? scraped.allRecipes
        : [scraped];
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, recipe: recipes[0], recipes }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: false,
        needsCaptionFallback: !!err.needsCaptionFallback,
        missingKey: !!err.missingKey,
        error: err.message
      }));
    }
    return;
  }

  // API 0c: Private Family Cookbooks (Invite-Code Recipe Sharing Across Households)
  if (parsedUrl.pathname === "/api/cookbooks" && req.method === "GET") {
    try {
      const profileId = sanitizeProfileId(parsedUrl.searchParams.get("profile") || "dawn");
      const store = await loadCookbooksStore();
      const mine = (store.cookbooks || [])
        .filter(cb => Array.isArray(cb.memberProfileIds) && cb.memberProfileIds.includes(profileId))
        .map(cb => ({
          id: cb.id,
          name: cb.name,
          code: cb.code,
          createdByProfileId: cb.createdByProfileId,
          memberCount: (cb.memberProfileIds || []).length,
          recipes: Array.isArray(cb.recipes) ? cb.recipes : []
        }));
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, cookbooks: mine }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message, cookbooks: [] }));
    }
    return;
  }

  if (parsedUrl.pathname === "/api/cookbooks/create" && req.method === "POST") {
    try {
      const body = await readJsonBody(req, 512 * 1024);
      const profileId = sanitizeProfileId(body?.profileId || "dawn");
      const name = String(body?.name || "").trim().slice(0, 60);
      if (!name) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Please enter a Family Cookbook name." }));
        return;
      }
      const store = await loadCookbooksStore();
      const existingCodes = new Set((store.cookbooks || []).map(c => String(c.code || "").toUpperCase()));
      const newCb = {
        id: "cb-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
        name,
        code: generateCookbookCode(existingCodes),
        createdByProfileId: profileId,
        createdAt: new Date().toISOString(),
        memberProfileIds: [profileId],
        recipes: []
      };
      store.cookbooks.push(newCb);
      await saveCookbooksStore(store);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, cookbook: { ...newCb, memberCount: 1 } }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (parsedUrl.pathname === "/api/cookbooks/join" && req.method === "POST") {
    try {
      const body = await readJsonBody(req, 512 * 1024);
      const profileId = sanitizeProfileId(body?.profileId || "dawn");
      const code = String(body?.code || "").trim().toUpperCase();
      if (!code) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Please enter a Family Cookbook invite code." }));
        return;
      }
      const store = await loadCookbooksStore();
      const cb = (store.cookbooks || []).find(c => String(c.code || "").toUpperCase() === code);
      if (!cb) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: `No Family Cookbook found with code "${code}". Check the code and try again!` }));
        return;
      }
      if (!Array.isArray(cb.memberProfileIds)) cb.memberProfileIds = [];
      if (!cb.memberProfileIds.includes(profileId)) {
        cb.memberProfileIds.push(profileId);
        await saveCookbooksStore(store);
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, cookbook: { ...cb, memberCount: cb.memberProfileIds.length } }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (parsedUrl.pathname === "/api/cookbooks/leave" && req.method === "POST") {
    try {
      const body = await readJsonBody(req, 512 * 1024);
      const profileId = sanitizeProfileId(body?.profileId || "dawn");
      const cookbookId = String(body?.cookbookId || "").trim();
      const store = await loadCookbooksStore();
      const cb = (store.cookbooks || []).find(c => c.id === cookbookId);
      if (cb && Array.isArray(cb.memberProfileIds)) {
        cb.memberProfileIds = cb.memberProfileIds.filter(id => id !== profileId);
        await saveCookbooksStore(store);
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (parsedUrl.pathname === "/api/cookbooks/share" && req.method === "POST") {
    try {
      const body = await readJsonBody(req, 2 * 1024 * 1024);
      const profileId = sanitizeProfileId(body?.profileId || "dawn");
      const cookbookId = String(body?.cookbookId || "").trim();
      const sharedByName = String(body?.sharedByName || "Family Member").trim().slice(0, 80);
      const shareNote = String(body?.shareNote || "").trim().slice(0, 240);
      const rawRecipe = body?.recipe;
      if (!rawRecipe || !rawRecipe.title) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Missing recipe data." }));
        return;
      }
      const store = await loadCookbooksStore();
      const cb = (store.cookbooks || []).find(c => c.id === cookbookId && Array.isArray(c.memberProfileIds) && c.memberProfileIds.includes(profileId));
      if (!cb) {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Cookbook not found or you are not a member." }));
        return;
      }
      if (!Array.isArray(cb.recipes)) cb.recipes = [];
      const cleanRecipe = {
        title: String(rawRecipe.title || "").trim(),
        prepTime: String(rawRecipe.prepTime || "15 min").trim(),
        cookTime: String(rawRecipe.cookTime || "25 min").trim(),
        servings: Number(rawRecipe.servings) || 4,
        category: String(rawRecipe.category || "Family Shared").trim(),
        customType: rawRecipe.customType || "",
        energy: rawRecipe.energy || "medium",
        energyLabel: String(rawRecipe.energyLabel || `Shared by ${sharedByName}`).trim(),
        sourceUrl: String(rawRecipe.sourceUrl || "").trim(),
        storeTag: String(rawRecipe.storeTag || "").trim(),
        macros: rawRecipe.macros || null,
        cookbookNote: String(rawRecipe.cookbookNote || "").trim(),
        ingredients: Array.isArray(rawRecipe.ingredients)
          ? rawRecipe.ingredients.filter(i => i && !i.isGraceSwap).map(i => ({
              item: String(i.originalItem || i.item || "").trim(),
              amount: String(i.originalAmount || i.amount || "1").trim(),
              aisle: String(i.aisle || "").trim()
            }))
          : [],
        steps: Array.isArray(rawRecipe.steps) ? rawRecipe.steps.map(s => String(s || "").trim()).filter(Boolean) : []
      };

      const entry = {
        shareId: "sh-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
        sharedAt: new Date().toISOString(),
        sharedByProfileId: profileId,
        sharedByName,
        shareNote,
        recipe: cleanRecipe
      };
      // Replace if same household already shared exact same title, otherwise prepend newest first
      const dupIdx = cb.recipes.findIndex(
        x => x.sharedByProfileId === profileId && String(x.recipe?.title || "").toLowerCase() === cleanRecipe.title.toLowerCase()
      );
      if (dupIdx >= 0) cb.recipes[dupIdx] = entry;
      else cb.recipes.unshift(entry);

      await saveCookbooksStore(store);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, cookbook: { ...cb, memberCount: cb.memberProfileIds.length } }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  if (parsedUrl.pathname === "/api/cookbooks/unshare" && req.method === "POST") {
    try {
      const body = await readJsonBody(req, 512 * 1024);
      const profileId = sanitizeProfileId(body?.profileId || "dawn");
      const cookbookId = String(body?.cookbookId || "").trim();
      const shareId = String(body?.shareId || "").trim();
      const store = await loadCookbooksStore();
      const cb = (store.cookbooks || []).find(c => c.id === cookbookId && Array.isArray(c.memberProfileIds) && c.memberProfileIds.includes(profileId));
      if (cb && Array.isArray(cb.recipes)) {
        cb.recipes = cb.recipes.filter(x => !(x.shareId === shareId && (x.sharedByProfileId === profileId || cb.createdByProfileId === profileId)));
        await saveCookbooksStore(store);
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, cookbook: cb ? { ...cb, memberCount: cb.memberProfileIds.length } : null }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // API 1b: Parse Pasted Instagram/Social Caption or Screenshot via Gemini
  if (parsedUrl.pathname === "/api/parse-social-recipe" && req.method === "POST") {
    try {
      const body = await readJsonBody(req, 12 * 1024 * 1024);
      const rawText = String(body?.captionText || "").trim();
      const imageBase64 = String(body?.imageBase64 || "").trim();
      const mimeType = String(body?.mimeType || "image/jpeg").trim();
      const sourceUrl = String(body?.sourceUrl || "").trim();

      if (!rawText && !imageBase64) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Paste a recipe caption or attach a screenshot first." }));
        return;
      }

      // If the user pasted a URL into the caption box (with no screenshot attached), scrape the URL + slides automatically!
      const urlInTextMatch = rawText.match(/https?:\/\/[^\s"'<>]+/i);
      const nonUrlChars = rawText.replace(/https?:\/\/[^\s"'<>]+/gi, "").trim();
      if (!imageBase64 && urlInTextMatch && nonUrlChars.length < 30) {
        const cleanDetectedUrl = urlInTextMatch[0].replace(/[),.;!?]+$/, "");
        const scraped = await scrapeRecipeFromUrl(cleanDetectedUrl);
        const recipes = (scraped && Array.isArray(scraped.allRecipes) && scraped.allRecipes.length)
          ? scraped.allRecipes
          : [scraped];
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: true, recipe: recipes[0], recipes }));
        return;
      }

      const scraped = await parseUnstructuredRecipeWithGemini({
        rawText,
        imageBase64,
        mimeType,
        sourceUrl,
        defaultChef: "Instagram / Social"
      });
      const recipes = (scraped && Array.isArray(scraped.allRecipes) && scraped.allRecipes.length)
        ? scraped.allRecipes
        : [scraped];
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, recipe: recipes[0], recipes }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: false,
        missingKey: !!err.missingKey,
        error: err.message
      }));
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

  // API 3: Fridge-to-Meal Planner — Status, Photo/Receipt Scan, and Meal Generation
  if (parsedUrl.pathname === "/api/fridge/status" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({
      ok: true,
      configured: !!getGeminiApiKey(),
      model: getPreferredGeminiModels()[0]
    }));
    return;
  }

  if (parsedUrl.pathname === "/api/fridge/scan" && req.method === "POST") {
    try {
      const body = await readJsonBody(req, 12 * 1024 * 1024);
      const data = await scanFridgeOrReceiptImage(body || {});
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, ...data }));
    } catch (err) {
      const statusCode = err.message === "Payload too large" ? 413 : (err.missingKey ? 400 : 200);
      res.writeHead(statusCode, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, missingKey: !!err.missingKey, error: err.message }));
    }
    return;
  }

  if (parsedUrl.pathname === "/api/fridge/generate-meals" && req.method === "POST") {
    try {
      const body = await readJsonBody(req, 2 * 1024 * 1024);
      const data = await generateFridgeMeals(body || {});
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, ...data }));
    } catch (err) {
      res.writeHead(err.missingKey ? 400 : 200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, missingKey: !!err.missingKey, error: err.message }));
    }
    return;
  }

  // API 3b: Enrich / Expand Recipe Cooking Details & Measurements with Gemini
  if (parsedUrl.pathname === "/api/enrich-recipe-details" && req.method === "POST") {
    try {
      const body = await readJsonBody(req, 512 * 1024);
      const title = String(body?.title || "Family Dinner").trim();
      const currentIngs = Array.isArray(body?.ingredients) ? body.ingredients : [];
      const currentSteps = Array.isArray(body?.steps) ? body.steps : [];
      const dietary = body?.dietary || { glutenFree: true, dairyFree: true, noSourCream: true };
      const dietaryText = formatDietaryRulesForPrompt(dietary);

      const prompt = `You are an expert executive chef expanding a recipe ("${title}") so a busy parent has crystal-clear, foolproof cooking details and exact ingredient measurements for 4-6 servings.

Current Ingredients on card:
${currentIngs.map(x => `- ${x}`).join("\n") || "- Standard ingredients for this dish"}

Current Steps on card:
${currentSteps.map((s, idx) => `${idx + 1}. ${s}`).join("\n") || "- None"}

Household Dietary Preferences:
- ${dietaryText}

Task:
1. Ensure every ingredient in "ingredients" starts with an exact, practical measurement (e.g. "2 lbs ground beef", "4 cups chicken broth", "1 cup wild rice", "2 medium carrots, diced", "1.5 tsp Italian seasoning"). Keep all existing ingredients and add any essential aromatics/seasonings needed so the dish turns out delicious.
2. Write 5 to 6 thorough, step-by-step cooking instructions in "steps" that include:
   - Exact oven preheat temperature (e.g. 375°F / 400°F) or stove heat level (medium-high heat, low simmer)
   - Specific ingredient measurements right inside the sentences (so the cook doesn't have to look back and forth)
   - Exact cooking/simmering/baking times in minutes (e.g. "simmer for 18-20 minutes" or "bake for 45 minutes" so Cook Mode's built-in countdown timers appear on each step!)
   - Visual doneness cues (e.g. "until golden brown and internal temp reaches 165°F").

Return ONLY valid JSON with this exact structure:
{
  "prepTime": "15 min",
  "cookTime": "30 min",
  "ingredients": [
    "2 lbs ...",
    "1 cup ..."
  ],
  "steps": [
    "Step 1...",
    "Step 2...",
    "Step 3...",
    "Step 4...",
    "Step 5..."
  ]
}`;

      const parsed = await callGeminiJson([{ text: prompt }], 0.3, { preferFast: true, timeoutMs: 22000 });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: true,
        prepTime: String(parsed?.prepTime || "").trim(),
        cookTime: String(parsed?.cookTime || "").trim(),
        ingredients: Array.isArray(parsed?.ingredients) ? parsed.ingredients.map(s => String(s || "").trim()).filter(Boolean) : [],
        steps: Array.isArray(parsed?.steps) ? parsed.steps.map(s => String(s || "").trim()).filter(Boolean) : []
      }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // API 3c: Master Holiday / Event Cooking Timeline & Oven Coordinator
  if (parsedUrl.pathname === "/api/holiday-timeline" && req.method === "POST") {
    try {
      const body = await readJsonBody(req, 1024 * 1024);
      const boardName = String(body?.boardName || "Holiday Menu").trim();
      const profileName = String(body?.profileName || "Dawn's Family Table").trim();
      const dishes = Array.isArray(body?.dishes) ? body.dishes : [];

      if (dishes.length === 0) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ ok: false, error: "Add at least one dish to your plan first." }));
        return;
      }

      const dishesText = dishes.map((d, idx) => {
        const ings = Array.isArray(d.ingredients) ? d.ingredients.slice(0, 10).join(", ") : "";
        const steps = Array.isArray(d.steps) ? d.steps.slice(0, 4).join(" | ") : "";
        return `${idx + 1}. [${d.slot || "Event"}] "${d.title}" (Assigned Chef: ${d.chefAssignee || "Dawn"}, Prep: ${d.prepTime || "15m"}, Cook: ${d.cookTime || "25m"})\n   Ingredients: ${ings}\n   Steps: ${steps}`;
      }).join("\n\n");

      const prompt = `You are a warm, organized executive chef creating a stress-free Master Cooking & Oven Countdown Schedule for "${boardName}" (${profileName}).

Here are the planned dishes and who is making each one:
${dishesText}

Create a practical 4-phase reverse-countdown game plan so everything comes out hot and on time without oven bottlenecks:
1. "📅 1–2 Days Ahead (Make-Ahead & Early Prep)" — What can be baked ahead, chopped, marinated, or assembled early.
2. "🌅 Morning Of (Early Kitchen Prep)" — Slow cooker items, dough/casserole assembly, setting out ingredients.
3. "🔥 1–2 Hours Before Serving (Oven & Stovetop Coordination)" — Exact oven temperatures, which dishes can share the oven at 350°F/375°F/400°F, and when to put mains in.
4. "🍽️ Final 30 Minutes (Finishing Touches & Serving)" — Resting meats, tossing salads/dressings, warming rolls/sides, and plating.

Return ONLY valid JSON with this exact structure:
{
  "title": "${boardName} — Master Cooking & Oven Game Plan",
  "ovenStrategy": "One concise sentence explaining how to coordinate oven temperatures and stovetop burners across these specific dishes.",
  "phases": [
    {
      "phaseTitle": "📅 1–2 Days Ahead (Make-Ahead)",
      "tasks": [
        { "dish": "Dish Name", "who": "👩‍🍳 Dawn", "instruction": "Clear, specific make-ahead step..." }
      ]
    },
    {
      "phaseTitle": "🌅 Morning Of",
      "tasks": [
        { "dish": "Dish Name", "who": "👵 Mom", "instruction": "Clear morning prep step..." }
      ]
    },
    {
      "phaseTitle": "🔥 1–2 Hours Out (Oven & Mains)",
      "tasks": [
        { "dish": "Dish Name", "who": "👩‍🍳 Dawn", "instruction": "Exact oven temp & timing step..." }
      ]
    },
    {
      "phaseTitle": "🍽️ Final 30 Minutes (Finish & Serve)",
      "tasks": [
        { "dish": "Dish Name", "who": "👧 Grace", "instruction": "Final toss/warm/serve step..." }
      ]
    }
  ]
}`;

      const parsed = await callGeminiJson([{ text: prompt }], 0.3, { preferFast: true, timeoutMs: 25000 });
      const cleanStr = (v, fallback = "") => String(v || fallback).replace(/[\uFFFD\u0000-\u0008\u000B\u000C\u000E-\u001F]+/g, "").replace(/\s{2,}/g, " ").trim();
      const cleanPhases = (Array.isArray(parsed?.phases) ? parsed.phases : []).map(ph => ({
        phaseTitle: cleanStr(ph?.phaseTitle, "Prep Window"),
        tasks: (Array.isArray(ph?.tasks) ? ph.tasks : []).map(t => ({
          dish: cleanStr(t?.dish, "Kitchen Task"),
          who: cleanStr(t?.who, ""),
          instruction: cleanStr(t?.instruction, "")
        }))
      }));
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: true,
        timeline: {
          title: cleanStr(parsed?.title, `${boardName} — Master Cooking Game Plan`),
          ovenStrategy: cleanStr(parsed?.ovenStrategy, ""),
          phases: cleanPhases
        }
      }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // API 3d: Sommelier & Bar Drink Pairing Suggestions (Wine, Cocktail & Zero-Proof Mocktail)
  if (parsedUrl.pathname === "/api/drink-pairing" && req.method === "POST") {
    try {
      const body = await readJsonBody(req, 512 * 1024);
      const title = String(body?.title || "Family Dinner").trim();
      const dishes = Array.isArray(body?.dishes) ? body.dishes : [];
      const ingredients = Array.isArray(body?.ingredients) ? body.ingredients : [];
      const dietary = body?.dietary || {};
      const barPrefs = String(body?.barPrefs || "").trim();
      const dietaryText = formatDietaryRulesForPrompt(dietary);

      const contextText = dishes.length > 0
        ? `Menu / Event: ${title}\nPlanned Dishes:\n${dishes.map((d, i) => `${i + 1}. ${d}`).join("\n")}`
        : `Recipe: ${title}\nKey Ingredients: ${ingredients.slice(0, 12).join(", ")}`;

      const skipWine = /\bno\s+wine\b|\bskip\s+wine\b|\bwithout\s+wine\b/i.test(barPrefs);
      const skipBeer = /\bno\s+beer\b|\bskip\s+beer\b|\bwithout\s+beer\b/i.test(barPrefs);
      const skipCocktail = /\bno\s+cocktails?\b|\bskip\s+cocktails?\b|\bwithout\s+cocktails?\b/i.test(barPrefs);
      const skipMocktail = /\bno\s+mocktails?\b|\bskip\s+mocktails?\b|\bwithout\s+mocktails?\b|\bno\s+zero[- ]?proof\b/i.test(barPrefs);

      const prompt = `You are a friendly, practical sommelier, cicerone (beer expert), and home bartender recommending approachable drink pairings for a home cook.

${contextText}

Household Dietary Rules (respect gluten-free / dairy-free if enabled!):
- ${dietaryText}
${barPrefs ? `\nHousehold Drink Preferences & Dislikes (STRICTLY FOLLOW THESE! Never recommend any style, spirit, or category the user said "no", "not", or "do not prefer" to!):\n- ${barPrefs}\n` : ""}
Provide crowd-pleasing, easy-to-find pairings for the requested categories (set any skipped category to null):
${skipWine ? "1. Wine Pairing: SKIP (return null)" : "1. A Wine Pairing (specific varietal/style and why it pairs well)"}
${skipBeer ? "2. Beer Pairing: SKIP (return null)" : "2. A Beer Pairing (specific beer style & approachable example—strictly honoring any beer likes/dislikes above)"}
${skipCocktail ? "3. Signature Cocktail: SKIP (return null)" : "3. A Signature Cocktail (name, 3–4 simple bar ingredients with amounts, and 1-sentence mixing step—strictly honoring preferred spirits like whiskey/vodka/etc.)"}
${skipMocktail ? "4. Zero-Proof Mocktail: SKIP (return null)" : "4. A Zero-Proof Mocktail (festive, non-alcoholic option for anyone not drinking)"}

Return ONLY valid JSON with this exact structure:
{
  "heading": "Drink Pairings for ${title}",
  "wine": ${skipWine ? "null" : `{
    "name": "e.g., Crisp Sauvignon Blanc or Pinot Noir",
    "why": "One concise sentence on why it complements the flavors."
  }`},
  "beer": ${skipBeer ? "null" : `{
    "name": "e.g., Crisp Vienna Lager or Amber Lager (e.g., Samuel Adams Boston Lager or Modelo Negra)",
    "why": "One concise sentence on why it complements the flavors."
  }`},
  "cocktail": ${skipCocktail ? "null" : `{
    "name": "e.g., Rosemary Cranberry Spritz",
    "ingredients": "e.g., 2 oz vodka, 2 oz cranberry juice, 1/2 oz lime, splash club soda",
    "howToMake": "One concise mixing sentence."
  }`},
  "mocktail": ${skipMocktail ? "null" : `{
    "name": "e.g., Sparkling Pomegranate Ginger Fizz",
    "ingredients": "e.g., 3 oz ginger beer, 2 oz pomegranate juice, fresh lime wedge",
    "howToMake": "One concise mixing sentence."
  }`}
}`;

      const parsed = await callGeminiJson([{ text: prompt }], 0.4, { preferFast: true, timeoutMs: 20000 });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({
        ok: true,
        pairing: {
          heading: String(parsed?.heading || `Drink Pairings for ${title}`),
          wine: skipWine ? null : (parsed?.wine || null),
          beer: skipBeer ? null : (parsed?.beer || null),
          cocktail: skipCocktail ? null : (parsed?.cocktail || null),
          mocktail: skipMocktail ? null : (parsed?.mocktail || null)
        }
      }));
    } catch (err) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, error: err.message }));
    }
    return;
  }

  // API 3: Gemini Recipe Discovery Based on Dawn's Current Selection & Cravings
  if (parsedUrl.pathname === "/api/gemini-discover-recipes" && req.method === "POST") {
    try {
      const body = await readJsonBody(req, 1024 * 1024);
      const results = await discoverRecipesWithGemini(body || {});
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, results }));
    } catch (err) {
      res.writeHead(err.missingKey ? 400 : 200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: false, missingKey: !!err.missingKey, error: err.message, results: [] }));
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
