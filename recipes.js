// Curated 100% Gluten-Free & Dairy-Free Family Recipe Database
// Tailored for 4 Adults:
// - Dawn (Wife): 100% GF & DF, loves Sweet Potatoes, loves properly seasoned Salmon & Shrimp, Pioneer Woman & How Sweet Eats fan
// - Husband: Hates sour cream, cream cheese & heavy mayo sauces (light mayo in slaw/grinder salad is fine); eats regular potatoes
// - Grace (24, Daughter): Won't eat salmon/shrimp/seafood (configurable swap built in!); eats regular potatoes
// - Mom: Lives with family, does all grocery shopping, eats Sweet Potatoes & seasoned Salmon/Shrimp with Dawn

window.PIONEER_WOMAN_SWAPS = [
  {
    original: "Ree's or Jessica's Stick of Butter (for pan-searing & skillet glazes)",
    swap: "Country Crock Plant Butter (Olive or Avocado Oil sticks) OR Extra-Virgin Olive Oil",
    ratio: "1:1 exact measurement",
    tip: "Browns, melts, and caramelizes onions, salmon, or shrimp in a skillet just like dairy butter with zero dairy."
  },
  {
    original: "Sour Cream or Cream Cheese (which Dawn can't have Dairy & Husband hates anyway!)",
    swap: "Skip completely! Use a 'Velouté Splash': GF Chicken Broth + 1 tbsp Plant Butter + splash of Unsweetened Plain Oat Milk",
    ratio: "Replaces 1 cup sour cream/cream cheese with smooth, savory broth-silk (zero tang, zero heavy gloop!)",
    tip: "Gives pasta bakes and skillets moisture without any sour cream tang or heavy cream cheese texture—win-win for both of you!"
  },
  {
    original: "Bland Fish / Under-Seasoned Seafood",
    swap: "Dawn's Bold Salmon & Shrimp Rubs: Smoked Paprika + Garlic Powder + Onion Powder + Cumin + Brown Sugar/Honey + Fresh Lime or Lemon",
    ratio: "2 tbsp seasoning rub per 3 salmon fillets or 1.25 lbs shrimp (+ use the extra rub on Grace's swap protein!)",
    tip: "Gives salmon and shrimp a caramelized, restaurant-quality crust while using the exact same spice bowl on Grace's chicken or steak."
  },
  {
    original: "All-Purpose Flour or Panko Breadcrumbs (for Meatloaf, Cutlets or Gravies)",
    swap: "4C Gluten-Free Italian Breadcrumbs (for Italian Meatloaf!) OR Bob's Red Mill 1-to-1 GF Flour (Blue Bag)",
    ratio: "1:1 for meatloaf binding, dredging & pan gravies",
    tip: "4C Gluten-Free Seasoned Breadcrumbs keep Pioneer Woman's Italian Meatloaf super tender and flavorful!"
  },
  {
    original: "Egg Noodles (in Slow Cooker Chicken Noodle Soup)",
    swap: "Jovial Gluten-Free Brown Rice Egg Tagliatelle OR Barilla GF Rotini/Spaghetti broken in pieces",
    ratio: "1 box (9-12 oz), boiled separately or added in the last 12-15 minutes of slow cooking",
    tip: "Jovial GF Tagliatelle nests look and taste just like homemade wide egg noodles and hold their bite in hot broth!"
  },
  {
    original: "Pizza Dough & Mozzarella (for Mini Calzones)",
    swap: "Wholly Wholesome GF Pizza Dough Ball (frozen aisle) or Simple Mills Pizza Dough Mix + Miyoko's Pourable/Violife DF Mozzarella",
    ratio: "Bake Dawn's GF/DF Mini Calzones on Parchment Tray 1, and regular dough/cheese calzones on Tray 2 if desired!",
    tip: "Brushing the tops of GF calzones with olive oil + garlic powder + Italian herbs makes them bake up golden brown."
  }
];

window.GRACE_SWAP_OPTIONS = {
  "chicken-tenders": {
    label: "🍗 Chicken Breast Tenders / Cutlets (Default)",
    groceryItem: "Chicken breast tenders (Grace's No-Seafood Swap)",
    groceryAmount: "1/2 lb (3-4 tenders)",
    aisle: "Meat & Poultry",
    cookInstruction: "Season Grace's chicken tenders with the exact same spice rub/glaze and cook on a separate small tray or skillet alongside the seafood (or in the skillet right before the shrimp!)."
  },
  "steak-bites": {
    label: "🥩 Sirloin Steak Bites / Strips",
    groceryItem: "Sirloin steak strips or bites (Grace's No-Seafood Swap)",
    groceryAmount: "1/2 lb",
    aisle: "Meat & Poultry",
    cookInstruction: "Toss Grace's sirloin steak bites in the same seasoning and sear/roast in a separate small pan for 6-8 minutes."
  },
  "rotisserie-chicken": {
    label: "🍗 Ready-to-Eat Rotisserie / Pulled Chicken",
    groceryItem: "Plain GF Rotisserie or Pre-Cooked Chicken (Grace's Swap)",
    groceryAmount: "1 pack / 2 cups",
    aisle: "Meat & Poultry",
    cookInstruction: "Warm Grace's pulled chicken with a spoonful of the pan glaze or over the grits/rice—zero extra raw meat to cook!"
  },
  "grace-own": {
    label: "🥡 Grace Makes Her Own / Leftovers",
    groceryItem: null,
    groceryAmount: null,
    aisle: null,
    cookInstruction: "Grace is doing her own dinner or warming up leftovers tonight—just cook the salmon/shrimp for Dawn, Husband & Mom!"
  }
};

window.SEAFOOD_SEASONING_PROFILES = {
  "recipe-default": {
    label: "✨ Recipe's Signature Seasoning (Default)",
    boostNote: null
  },
  "blackened-honey-lime": {
    label: "🔥 Blackened Cajun-Honey-Lime Crust (Smoked Paprika, Garlic, Cumin, Brown Sugar, Lime)",
    boostNote: "Dawn's Seasoning Override: Rub salmon/shrimp generously with 1.5 tsp smoked paprika, 1 tsp garlic powder, 1 tsp onion powder, 1/2 tsp cumin, 1/2 tsp oregano, salt, black pepper, and a drizzle of honey + fresh lime juice!"
  },
  "garlic-herb-butter": {
    label: "🧄 Savory Garlic-Herb, Old Bay & Lemon Plant-Butter",
    boostNote: "Dawn's Seasoning Override: Sear/roast salmon or shrimp in 3 tbsp melted Plant Butter with 4 minced garlic cloves, 1.5 tsp Old Bay (GF) or Italian herbs, fresh lemon zest/juice, and chopped parsley!"
  },
  "sweet-chili-tamari": {
    label: "🍯 Sticky Garlic-Ginger Tamari & Crispy Sesame Glaze",
    boostNote: "Dawn's Seasoning Override: Glaze salmon or shrimp with 3 tbsp GF Tamari, 2 tbsp honey or maple syrup, 1 tbsp sesame oil, 2 cloves minced garlic, and 1 tsp grated ginger!"
  }
};

window.INITIAL_RECIPES = [
  // =========================================================================
  // ❤️ DAWN'S REGULAR FAMILY FAVORITES (PIONEER WOMAN + PINTEREST REGULARS)
  // =========================================================================
  {
    id: "pw-italian-meatloaf",
    title: "❤️🤠 Pioneer Woman's Bacon-Wrapped Italian Meatloaf & Dual Potatoes",
    category: "Family Regulars",
    isFamilyRegular: true,
    isPioneerWoman: true,
    isHowSweetEats: false,
    cookbookNote: "One of Dawn's regular Pioneer Woman favorites! Made 100% GF/DF using 4C Gluten-Free Italian Breadcrumbs, Rao's Marinara glaze, Italian herbs, and crispy bacon on top!",
    energy: "cozy",
    energyLabel: "❤️ Family Regular (Hands-Off Bake)",
    prepTime: "12 min",
    cookTime: "45 min",
    servings: 6,
    hasPotatoSplit: true,
    hasFishSwap: false,
    potatoSwapNote: "Roast Sweet Potatoes on one side of a sheet pan for Dawn & Mom, and Yukon Gold/Russet potatoes on the other side for Husband & Grace right alongside the meatloaf!",
    fishSwapNote: null,
    optionalSideNote: "Shaping into 4-6 individual mini meatloaves cuts baking time down to 25 minutes on a busy school night!",
    momShoppingTip: "Grab 4C Gluten-Free Seasoned Italian Breadcrumbs (or plain GF crumbs + Italian seasoning) and thick-cut bacon.",
    helperTasks: [
      { assignee: "Mom", task: "Cube or wedge the sweet potatoes (for Dawn & Mom) and regular potatoes (for Husband & Grace) so they roast at the same time as the meatloaf." },
      { assignee: "Husband or Grace", task: "Whisk the eggs, GF breadcrumbs, garlic, Italian seasoning, and splash of marinara in a large bowl before adding the beef." }
    ],
    ingredients: [
      { item: "Ground beef (85/15 or 80/20)", amount: "2 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Bacon slices (GF)", amount: "6 slices", aisle: "Meat & Poultry", note: "Laid across the top of the meatloaf" },
      { item: "Gluten-Free Italian Seasoned Breadcrumbs (4C brand)", amount: "1 cup", aisle: "Pantry & Baking", note: "100% GF binder" },
      { item: "Marinara sauce (Rao's GF/DF)", amount: "1.5 cups", aisle: "Grains & Pasta", note: "1/2 cup in meat + 1 cup glazed on top" },
      { item: "Eggs", amount: "2 large", aisle: "Dairy & Plant Alternatives", note: "Naturally DF" },
      { item: "Fresh garlic (minced), Italian seasoning & onion powder", amount: "2 tsp each", aisle: "Spices", note: "" },
      { item: "Sweet potatoes", amount: "2 medium", aisle: "Produce", note: "For Dawn & Mom" },
      { item: "Russet or Yukon Gold potatoes", amount: "3 medium", aisle: "Produce", note: "For Husband & Grace" }
    ],
    steps: [
      "Preheat oven to 375°F (or 400°F if making faster mini meatloaves). Line a rimmed baking sheet with foil.",
      "Gently mix ground beef, GF Italian breadcrumbs, eggs, 1/2 cup marinara, garlic, Italian seasoning, salt, and pepper. Shape into a loaf (or 4 mini loaves).",
      "Spread the remaining 1 cup marinara sauce over the top and lay bacon slices across the loaf.",
      "Place sweet potatoes on one side of a second tray and regular potatoes on the other. Bake everything for 40-45 minutes (25 mins for mini loaves) until internal temp hits 160°F."
    ]
  },
  {
    id: "pw-shrimp-and-grits-grace-swap",
    title: "❤️🤠 Pioneer Woman's Spicy Bacon-Garlic Shrimp & Grits (+ Grace's Chicken Swap)",
    category: "Family Regulars",
    isFamilyRegular: true,
    isPioneerWoman: true,
    isHowSweetEats: false,
    cookbookNote: "Dawn's Pioneer Woman Shrimp & Grits! Corn grits are naturally 100% Gluten-Free—simmered in GF chicken broth + plant butter so they're velvety without dairy or cream cheese, topped with crispy bacon and boldly seasoned Cajun-garlic shrimp!",
    energy: "medium",
    energyLabel: "❤️ Family Regular (25-Min Skillet)",
    prepTime: "10 min",
    cookTime: "15 min",
    servings: 4,
    hasPotatoSplit: false,
    hasFishSwap: true,
    potatoSwapNote: null,
    fishSwapNote: "Cook the bacon first, then sear Grace's Cajun-seasoned Chicken Tenders in the smoky bacon drippings and set on her plate over a scoop of creamy grits BEFORE adding the shrimp to the skillet!",
    optionalSideNote: "Cooking Grace's chicken before the shrimp in the same bacon skillet means zero seafood contact for Grace and maximum flavor for everyone!",
    momShoppingTip: "Buy Quaker or Bob's Red Mill Stone-Ground / Quick Corn Grits (100% GF corn), 1.25 lbs peeled jumbo shrimp, bacon, and Grace's swap protein.",
    helperTasks: [
      { assignee: "Mom", task: "Whisk the corn grits into simmering GF chicken broth and plant butter on low heat." },
      { assignee: "Grace", task: "Slice the green onions and pat the chicken tenders dry; Husband pats the shrimp dry and seasons them." }
    ],
    ingredients: [
      { item: "Large peeled & deveined jumbo shrimp", amount: "1.25 lbs", aisle: "Seafood", note: "For Dawn, Husband & Mom" },
      { item: "Grace's Swap Protein (Chicken Tenders)", amount: "1/2 lb", aisle: "Meat & Poultry", note: "Grace's No-Seafood Swap", isGraceSwap: true },
      { item: "Thick-cut bacon (chopped)", amount: "6 slices", aisle: "Meat & Poultry", note: "" },
      { item: "Corn grits (Quaker Old Fashioned or Bob's Red Mill GF)", amount: "1 cup dry", aisle: "Grains & Pasta", note: "100% Gluten-Free Corn" },
      { item: "Chicken broth (Certified GF)", amount: "4 cups", aisle: "Canned Goods", note: "Cooking grits in broth makes them super flavorful!" },
      { item: "Plant-based butter (Country Crock Plant Butter)", amount: "4 tbsp", aisle: "Dairy & Plant Alternatives", note: "Stirred into hot grits" },
      { item: "Smoked paprika, Cajun/Old Bay seasoning & garlic powder", amount: "1.5 tsp each", aisle: "Spices", note: "Properly seasoned shrimp!" },
      { item: "Fresh garlic (minced), lemon juice & green onions", amount: "4 cloves + 1 lemon + 1 bunch", aisle: "Produce", note: "" }
    ],
    steps: [
      "Bring 4 cups GF chicken broth to a boil, whisk in 1 cup grits, turn heat to low, cover, and simmer 10-12 minutes until thick. Stir in 3 tbsp plant butter, salt, and black pepper.",
      "Meanwhile, crisp the chopped bacon in a large skillet; remove bacon bits with a slotted spoon, leaving 2 tbsp drippings in the pan.",
      "Sear Grace's seasoned chicken tenders in the bacon drippings first (4 mins per side) and transfer to her plate over warm grits.",
      "Add the boldly seasoned shrimp and minced garlic to the hot skillet; sear 2 minutes per side until pink, hit with fresh lemon juice, and spoon shrimp, pan juices, bacon, and green onions over the grits!"
    ]
  },
  {
    id: "pw-crockpot-spaghetti",
    title: "❤️🤠 Pioneer Woman's Famous Crockpot Spaghetti & Rich Meat Sauce",
    category: "Family Regulars",
    isFamilyRegular: true,
    isPioneerWoman: true,
    isHowSweetEats: false,
    cookbookNote: "One of Dawn's regular lifelines! Slow-simmered Italian beef & herb meat sauce that cooks all day while she's at work/class, served over Gluten-Free Spaghetti.",
    energy: "low",
    energyLabel: "❤️⚡ Family Regular (Crockpot Lifesaver)",
    prepTime: "10 min",
    cookTime: "6 hrs slow",
    servings: 6,
    hasPotatoSplit: false,
    hasFishSwap: false,
    potatoSwapNote: null,
    fishSwapNote: null,
    optionalSideNote: "Pro Tip for GF Pasta: Either stir broken Barilla GF Spaghetti directly into the slow cooker with 1.5 cups extra broth/water for the last 20 minutes, OR boil the GF spaghetti fresh in 9 minutes so leftovers stay firm!",
    momShoppingTip: "Pick up 2 jars of Rao's Marinara (or 1 large 28-oz can crushed tomatoes + 1 jar marinara) and 2 boxes of Barilla Gluten-Free Spaghetti.",
    helperTasks: [
      { assignee: "Husband", task: "Brown the ground beef with onion and garlic in the morning (or the night before!) and dump into the slow cooker with the sauces." },
      { assignee: "Grace or Mom", task: "Boil the GF spaghetti (or stir broken spaghetti into the crockpot 20 mins before eating) and toss a green salad." }
    ],
    ingredients: [
      { item: "Ground chuck / lean ground beef", amount: "2 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Marinara sauce (Rao's GF/DF)", amount: "2 jars (24 oz each)", aisle: "Grains & Pasta", note: "100% GF/DF" },
      { item: "Gluten-Free Spaghetti (Barilla GF)", amount: "1.5 boxes (18 oz)", aisle: "Grains & Pasta", note: "" },
      { item: "Beef broth (Certified GF)", amount: "1 cup", aisle: "Canned Goods", note: "" },
      { item: "Yellow onion (diced) & minced garlic", amount: "1 onion + 4 cloves", aisle: "Produce", note: "" },
      { item: "Italian seasoning, dried oregano & basil", amount: "1 tbsp total", aisle: "Spices", note: "" },
      { item: "Bagged Italian green salad", amount: "1 bag", aisle: "Produce", note: "" }
    ],
    steps: [
      "Brown ground beef and diced onion in a skillet; drain fat and transfer to the slow cooker.",
      "Add marinara sauce, GF beef broth, minced garlic, and Italian seasoning. Cook on LOW for 6 hours.",
      "20 minutes before dinner, either boil the GF spaghetti in salted water and toss with the slow-cooker sauce, OR break the GF spaghetti in half and stir right into the slow cooker on HIGH with 1 extra cup warm water for 18-20 minutes."
    ]
  },
  {
    id: "pinterest-italian-grinder-salad",
    title: "❤️📌 Viral Italian Grinder Salad ('Sub-in-a-Bowl' + Optional Sub Rolls)",
    category: "Family Regulars",
    isFamilyRegular: true,
    isPioneerWoman: false,
    isHowSweetEats: false,
    cookbookNote: "From Dawn's Pinterest links! All the zesty, crunchy flavors of an Italian deli sub in a giant chopped salad bowl—naturally Gluten-Free & Dairy-Free with a light red-wine vinaigrette (just 2 tbsp mayo for the whole bowl, zero sour cream!).",
    energy: "low",
    energyLabel: "❤️⚡ 15-Min No-Cook Regular!",
    prepTime: "15 min",
    cookTime: "0 min (No Cook!)",
    servings: 4,
    hasPotatoSplit: false,
    hasFishSwap: false,
    potatoSwapNote: null,
    fishSwapNote: null,
    optionalSideNote: "Zero stove or oven needed! Husband & Grace can pile the Grinder Salad onto crusty hoagie rolls if they want a sandwich, while Dawn & Mom enjoy big loaded bowls (or with kettle chips!).",
    momShoppingTip: "Grab Applegate or Boar's Head GF/DF deli turkey, Genoa salami, and pepperoni, plus a jar of mild banana pepper rings!",
    helperTasks: [
      { assignee: "Grace", task: "Finely shred the iceberg/romaine lettuce, thinly slice the red onion, and halve the cherry tomatoes." },
      { assignee: "Husband", task: "Slice the salami, pepperoni, and deli turkey into bite-size ribbons and whisk the dressing." }
    ],
    ingredients: [
      { item: "Crisp Romaine & Iceberg lettuce (finely chopped/shredded)", amount: "2 heads (or 2 bags)", aisle: "Produce", note: "" },
      { item: "Deli oven-roasted turkey breast (Boar's Head or Applegate GF)", amount: "1/2 lb", aisle: "Meat & Poultry", note: "100% GF/DF" },
      { item: "Genoa salami & sliced pepperoni (GF)", amount: "4 oz each", aisle: "Meat & Poultry", note: "" },
      { item: "Mild banana pepper rings (with a splash of juice!)", amount: "1/2 cup", aisle: "Condiments & Sauces", note: "Secret to Grinder flavor" },
      { item: "Cherry tomatoes (halved) & red onion (thinly sliced)", amount: "1 pint + 1/2 onion", aisle: "Produce", note: "" },
      { item: "Chickpeas (1 can, rinsed — optional protein boost)", amount: "1 can (15 oz)", aisle: "Canned Goods", note: "" },
      { item: "Olive oil, red wine vinegar, Italian herbs & 2 tbsp light mayo", amount: "1/4 cup oil + 2 tbsp vinegar + 2 tbsp mayo", aisle: "Condiments & Sauces", note: "Light, tangy sub shop dressing" }
    ],
    steps: [
      "In the bottom of a large salad bowl, whisk olive oil, red wine vinegar, 1 tbsp banana pepper juice, 2 tbsp light mayo, garlic powder, dried oregano, salt, and black pepper.",
      "Pile in the finely shredded lettuce, sliced turkey, salami, pepperoni, banana peppers, red onion, cherry tomatoes, and chickpeas.",
      "Toss everything together right before serving so the lettuce stays super crisp!"
    ]
  },
  {
    id: "pinterest-chili-lime-sweet-potato-taco-bowls",
    title: "❤️📌 Chili-Lime Sweet Potato & Seasoned Beef Taco Bowls (+ Potato Split)",
    category: "Family Regulars",
    isFamilyRegular: true,
    isPioneerWoman: false,
    isHowSweetEats: false,
    cookbookNote: "From Dawn's Pinterest links! Roasted chili-lime sweet potatoes, savory taco beef, black beans, corn, and avocado—100% GF/DF and zero sour cream.",
    energy: "medium",
    energyLabel: "❤️ Family Regular (25-Min Bowl)",
    prepTime: "10 min",
    cookTime: "20 min",
    servings: 4,
    hasPotatoSplit: true,
    hasFishSwap: false,
    potatoSwapNote: "Roast the Chili-Lime Sweet Potato cubes on the left side of the sheet pan for Dawn & Mom, and Chili-Lime Yukon Gold cubes (or serve over cilantro rice) for Husband & Grace!",
    fishSwapNote: null,
    optionalSideNote: "Finished with fresh lime juice, diced avocado, and pico de gallo instead of sour cream.",
    momShoppingTip: "Pick up 2 large sweet potatoes (Dawn & Mom), 3 gold potatoes or jasmine rice (Husband & Grace), ground beef/turkey, black beans, and avocados.",
    helperTasks: [
      { assignee: "Mom", task: "Dice the sweet potatoes and gold potatoes into 1/2-inch cubes so they roast quickly in 20 minutes." },
      { assignee: "Grace", task: "Rinse the black beans, dice the avocados, and cut limes into wedges." }
    ],
    ingredients: [
      { item: "Sweet potatoes (diced into 1/2-inch cubes)", amount: "2 large", aisle: "Produce", note: "For Dawn & Mom" },
      { item: "Yukon Gold potatoes (or Jasmine Rice)", amount: "3 medium", aisle: "Produce", note: "For Husband & Grace" },
      { item: "Lean ground beef or ground turkey", amount: "1.25 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Black beans (rinsed & drained)", amount: "1 can (15 oz)", aisle: "Canned Goods", note: "" },
      { item: "Roasted corn kernels (canned or frozen)", amount: "1 cup", aisle: "Canned Goods", note: "" },
      { item: "Avocados & Fresh Pico de Gallo", amount: "2 avocados + 1 tub pico", aisle: "Produce", note: "Naturally DF toppings" },
      { item: "Chili powder, cumin, smoked paprika & garlic powder", amount: "1.5 tsp each", aisle: "Spices", note: "Used on both potatoes & beef" },
      { item: "Fresh limes", amount: "2 medium", aisle: "Produce", note: "" }
    ],
    steps: [
      "Preheat oven to 425°F. Toss cubed sweet potatoes (left side of pan) and gold potatoes (right side of pan) with olive oil, chili powder, cumin, garlic powder, and salt. Roast 20 minutes until caramelized.",
      "Meanwhile, brown the ground beef/turkey in a skillet with the same chili-cumin spice blend and a splash of water. Warm the black beans and corn.",
      "Squeeze fresh lime juice over the hot roasted potatoes, and build bowls with potatoes, taco beef, black beans, corn, avocado, and pico de gallo!"
    ]
  },
  {
    id: "pinterest-mini-calzones-modular",
    title: "❤️📌 Sheet-Pan Mini Italian Calzones (Dawn's GF/DF Tray + Family Tray)",
    category: "Family Regulars",
    isFamilyRegular: true,
    isPioneerWoman: false,
    isHowSweetEats: false,
    cookbookNote: "From Dawn's Pinterest links! The ultimate 'Modular Meal'—bake Dawn's GF/DF Mini Calzones on Tray 1 using GF pizza dough & dairy-free mozzarella, and regular refrigerated pizza dough on Tray 2 for anyone else!",
    energy: "medium",
    energyLabel: "❤️ Fun Friday Family Regular",
    prepTime: "15 min",
    cookTime: "15 min",
    servings: 4,
    hasPotatoSplit: false,
    hasFishSwap: false,
    potatoSwapNote: null,
    fishSwapNote: null,
    optionalSideNote: "Uses Rao's Marinara for dipping and pepperoni + cooked Italian sausage inside (zero ricotta or cream cheese needed!).",
    momShoppingTip: "Grab Wholly Wholesome Gluten-Free Pizza Dough (frozen/bakery) or Simple Mills Almond Flour Pizza Dough Mix + Violife or Miyoko's Dairy-Free Mozzarella for Dawn, plus 1 tube Pillsbury Pizza Crust for the second tray!",
    helperTasks: [
      { assignee: "Grace", task: "Set out small bowls of pepperoni, cooked sausage, sliced mushrooms/peppers, and warm Rao's marinara so everyone can stuff their own calzones." },
      { assignee: "Husband", task: "Line two baking sheets with parchment paper (keep Tray 1 strictly Gluten-Free & Dairy-Free for Dawn!)." }
    ],
    ingredients: [
      { item: "Gluten-Free Pizza Dough (Wholly Wholesome or Simple Mills)", amount: "1 pack", aisle: "Frozen", note: "For Dawn's Tray 1 (100% GF/DF)" },
      { item: "Refrigerated Pizza Dough tube (optional for Tray 2)", amount: "1 tube", aisle: "Dairy & Plant Alternatives", note: "For Husband, Grace & Mom if desired" },
      { item: "Dairy-Free Mozzarella Shreds (Violife or Miyoko's)", amount: "1 bag", aisle: "Dairy & Plant Alternatives", note: "Melts inside Dawn's calzones" },
      { item: "Sliced pepperoni & cooked mild Italian sausage (GF/DF)", amount: "1 pack each", aisle: "Meat & Poultry", note: "" },
      { item: "Pizza or Marinara Sauce (Rao's GF/DF)", amount: "1 jar (24 oz)", aisle: "Grains & Pasta", note: "Inside calzones + warm dipping bowls" },
      { item: "Olive oil, garlic powder & Italian herbs", amount: "2 tbsp oil + 1 tsp herbs", aisle: "Spices", note: "Brushed on top instead of butter" },
      { item: "Bagged Caesar/Italian green salad", amount: "1 bag", aisle: "Produce", note: "" }
    ],
    steps: [
      "Preheat oven to 400°F. On Parchment Tray 1, roll/pat Dawn's GF pizza dough into 2-3 circles. On Tray 2, cut the remaining dough into circles.",
      "Spoon 2 tbsp marinara, pepperoni, sausage, and DF mozzarella onto half of each circle (use DF mozzarella on Tray 1).",
      "Fold dough over into half-moons, crimp edges with a fork, cut a small steam slit on top, and brush with garlic-herb olive oil.",
      "Bake 14-16 minutes until golden brown and serve with warm marinara for dipping!"
    ]
  },
  {
    id: "pinterest-slow-cooker-chicken-noodle-soup",
    title: "❤️📌 Cozy Slow-Cooker Herbed Chicken Noodle Soup (100% GF/DF)",
    category: "Family Regulars",
    isFamilyRegular: true,
    isPioneerWoman: false,
    isHowSweetEats: false,
    cookbookNote: "From Dawn's Pinterest links! Classic golden slow-cooker chicken soup made with Jovial Gluten-Free Egg Noodles so the whole family eats out of one soothing pot.",
    energy: "low",
    energyLabel: "❤️⚡ Zero Energy (Crockpot Classic)",
    prepTime: "10 min",
    cookTime: "6 hrs slow",
    servings: 6,
    hasPotatoSplit: false,
    hasFishSwap: false,
    potatoSwapNote: null,
    fishSwapNote: null,
    optionalSideNote: "Adding a tablespoon of Plant Butter and a pinch of turmeric gives the broth that rich, golden homemade color without any dairy!",
    momShoppingTip: "Pick up 1 box of Jovial Gluten-Free Brown Rice Tagliatelle / Egg Noodles (or Barilla GF Rotini) and 2 cartons of Certified GF Chicken Broth.",
    helperTasks: [
      { assignee: "Mom", task: "Slice 4 carrots, 3 stalks of celery, and 1 diced onion and place in the slow cooker with the chicken and broth." },
      { assignee: "Husband", task: "Shred the cooked chicken with two forks 20 minutes before dinner and stir in the GF noodles." }
    ],
    ingredients: [
      { item: "Boneless skinless chicken breasts or thighs", amount: "2 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Chicken broth (Certified GF)", amount: "8 cups (2 cartons)", aisle: "Canned Goods", note: "" },
      { item: "Gluten-Free Egg Noodles (Jovial GF Tagliatelle or Barilla GF Rotini)", amount: "1 box (9-12 oz)", aisle: "Grains & Pasta", note: "Added in last 15 mins!" },
      { item: "Carrots & celery stalks (sliced)", amount: "4 carrots + 3 celery", aisle: "Produce", note: "" },
      { item: "Yellow onion (diced) & minced garlic", amount: "1 onion + 3 cloves", aisle: "Produce", note: "" },
      { item: "Plant-based butter (for rich golden broth)", amount: "2 tbsp", aisle: "Dairy & Plant Alternatives", note: "100% DF" },
      { item: "Dried thyme, rosemary, bay leaf & fresh parsley", amount: "1 tsp each", aisle: "Spices", note: "" }
    ],
    steps: [
      "Place chicken, carrots, celery, onion, garlic, thyme, rosemary, bay leaf, plant butter, and GF chicken broth into the slow cooker.",
      "Cook on LOW for 6 hours until chicken is tender.",
      "Remove chicken, shred with two forks, and return to the pot. Turn slow cooker to HIGH, stir in the Gluten-Free Egg Noodles, and cook 12-15 minutes until tender."
    ]
  },
  {
    id: "pinterest-ultimate-crockpot-chili",
    title: "❤️📌 The Ultimate Slow-Cooker Beef & Bean Chili (+ Dual Potato Option)",
    category: "Family Regulars",
    isFamilyRegular: true,
    isPioneerWoman: false,
    isHowSweetEats: false,
    cookbookNote: "From Dawn's Pinterest links! Thick, smoky, award-winning slow-cooker chili that is naturally 100% Gluten-Free & Dairy-Free (and needs zero sour cream!).",
    energy: "low",
    energyLabel: "❤️⚡ Zero Energy (Crockpot Legend)",
    prepTime: "12 min",
    cookTime: "6-8 hrs slow",
    servings: 6,
    hasPotatoSplit: true,
    hasFishSwap: false,
    potatoSwapNote: "Serve in bowls with GF tortilla chips, OR ladle over baked Sweet Potatoes for Dawn & Mom and baked Russets for Husband & Grace!",
    fishSwapNote: null,
    optionalSideNote: "A tablespoon of cocoa powder or a splash of GF beef broth gives the chili incredible depth without any hidden wheat flour.",
    momShoppingTip: "Avoid store-bought chili seasoning packets that list wheat flour—our simple pantry blend of chili powder, cumin, smoked paprika, and garlic is 100% GF and tastes 10x better!",
    helperTasks: [
      { assignee: "Husband", task: "Brown the ground beef with diced onion and garlic, then transfer to the slow cooker." },
      { assignee: "Mom", task: "Open and rinse the kidney and pinto beans and dump all cans and spices into the crockpot." }
    ],
    ingredients: [
      { item: "Ground beef (85/15)", amount: "2 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Dark red kidney beans & pinto beans (canned)", amount: "1 can each (15 oz)", aisle: "Canned Goods", note: "Rinsed and drained" },
      { item: "Crushed tomatoes & fire-roasted diced tomatoes", amount: "1 large can (28 oz) + 1 can (14.5 oz)", aisle: "Canned Goods", note: "" },
      { item: "Beef broth (Certified GF)", amount: "1 cup", aisle: "Canned Goods", note: "" },
      { item: "Yellow onion & red bell pepper (diced)", amount: "1 each", aisle: "Produce", note: "" },
      { item: "Chili powder (2 tbsp), cumin (1 tbsp), smoked paprika & garlic powder", amount: "Spice blend", aisle: "Spices", note: "100% GF homemade chili mix" },
      { item: "Avocados & Certified GF Corn Tortilla Chips", amount: "2 avocados + 1 bag chips", aisle: "Produce", note: "No sour cream needed!" },
      { item: "Optional: 2 Sweet Potatoes (Dawn/Mom) + 2 Russets (Husband/Grace)", amount: "4 potatoes", aisle: "Produce", note: "Great for Chili-Stuffed Potatoes!" }
    ],
    steps: [
      "Brown ground beef, diced onion, and bell pepper in a skillet over medium-high heat; drain fat and transfer to the slow cooker.",
      "Stir in kidney beans, pinto beans, crushed tomatoes, diced tomatoes, GF beef broth, chili powder, cumin, smoked paprika, garlic powder, salt, and pepper.",
      "Cook on LOW for 6-8 hours so the flavors meld into a thick, rich chili.",
      "Serve in bowls with diced avocado and crispy GF tortilla chips (or over baked sweet/regular potatoes)!"
    ]
  },

  // =========================================================================
  // BOLDLY SEASONED SALMON & SHRIMP FAVORITES (WITH GRACE'S AUTOMATIC SWAP!)
  // =========================================================================
  {
    id: "hse-blackened-honey-lime-salmon-bowls",
    title: "✨ How Sweet Eats: Blackened Honey-Lime Salmon (+ Grace's Swap)",
    category: "How Sweet Eats",
    isFamilyRegular: false,
    isPioneerWoman: false,
    isHowSweetEats: true,
    cookbookNote: "Jessica Merchant's ultimate properly-seasoned salmon! Coated in a bold smoky-sweet blackened rub (smoked paprika, garlic, cumin, brown sugar) and finished with fresh lime—never bland!",
    energy: "medium",
    energyLabel: "⏱️ 20-Min Weeknight",
    prepTime: "8 min",
    cookTime: "12 min",
    servings: 4,
    hasPotatoSplit: true,
    hasFishSwap: true,
    potatoSwapNote: "Serve with roasted Sweet Potato cubes for Dawn & Mom, and crispy Gold Potatoes or Cilantro-Lime Rice for Husband & Grace.",
    fishSwapNote: "Rub 3 salmon fillets (Dawn, Husband, Mom) AND Grace's swap protein with the exact same bold blackened spice mix; cook on separate trays so Grace's never touches fish!",
    optionalSideNote: "Topped with fresh diced avocado and mango/pico salsa—100% GF/DF and zero sour cream.",
    momShoppingTip: "Buy 3 center-cut salmon fillets (for Dawn, Husband & Mom) + Grace's swap protein. Smoked paprika is the secret to the restaurant crust!",
    helperTasks: [
      { assignee: "Grace", task: "Mix the blackened spice rub in a small bowl (smoked paprika, garlic powder, onion powder, cumin, brown sugar, salt & pepper)." },
      { assignee: "Husband", task: "Cube the sweet potatoes and regular potatoes (or start the rice cooker) and slice the avocados." }
    ],
    ingredients: [
      { item: "Fresh salmon fillets", amount: "3 fillets (6 oz each)", aisle: "Seafood", note: "For Dawn, Husband & Mom" },
      { item: "Grace's Swap Protein (Chicken Tenders)", amount: "1/2 lb", aisle: "Meat & Poultry", note: "Grace's No-Seafood Swap", isGraceSwap: true },
      { item: "Smoked paprika, garlic powder, onion powder & cumin", amount: "1 tsp each", aisle: "Spices", note: "Bold blackened seasoning rub" },
      { item: "Brown sugar & honey", amount: "1 tbsp each", aisle: "Pantry & Baking", note: "Caramelizes the salmon crust" },
      { item: "Fresh limes", amount: "2 medium", aisle: "Produce", note: "Squeeze over hot salmon" },
      { item: "Sweet potatoes (cubed)", amount: "2 medium", aisle: "Produce", note: "For Dawn & Mom" },
      { item: "Yukon Gold potatoes or Jasmine Rice", amount: "3 medium (or 2 cups rice)", aisle: "Produce", note: "For Husband & Grace" },
      { item: "Avocados", amount: "2 medium", aisle: "Produce", note: "Diced for bowls" }
    ],
    steps: [
      "Preheat oven to 425°F (or heat a cast-iron skillet). Pat the 3 salmon fillets and Grace's swap protein dry with paper towels.",
      "Mix smoked paprika, garlic powder, onion powder, cumin, brown sugar, salt, and pepper. Rub generously over the salmon (Tray 1) and Grace's protein (Tray 2).",
      "Roast or sear for 12-14 minutes until the salmon has a dark, caramelized spiced crust and flakes easily.",
      "Drizzle with warm honey and fresh lime juice. Serve with sweet potatoes (Dawn & Mom) and regular potatoes/rice (Husband & Grace)."
    ]
  },
  {
    id: "maple-dijon-salmon-chicken-sheet-pan",
    title: "Crispy Maple-Tamari-Mustard Glazed Salmon (+ Grace's Swap)",
    category: "Sheet Pan",
    isFamilyRegular: false,
    isPioneerWoman: false,
    isHowSweetEats: true,
    cookbookNote: "Uses a bold 4-ingredient glaze (GF Tamari, Dijon mustard, pure maple syrup, and garlic-ginger) brushed on twice and broiled for 1 minute at the end for sticky, caramelized edges!",
    energy: "medium",
    energyLabel: "⏱️ 25-Min Weeknight",
    prepTime: "10 min",
    cookTime: "16 min",
    servings: 4,
    hasPotatoSplit: true,
    hasFishSwap: true,
    potatoSwapNote: "Steam or microwave-bake 2 sweet potatoes for Dawn & Mom, and 2 russet potatoes for Husband & Grace.",
    fishSwapNote: "Bake the 3 salmon fillets on Tray 1 and Grace's swap protein on Tray 2 with the exact same savory maple-tamari-mustard glaze!",
    optionalSideNote: "Use plant butter (Country Crock Plant Butter) and chives on the baked potatoes—no sour cream needed!",
    momShoppingTip: "Grab 3 salmon fillets (Dawn, Husband, Mom) + Grace's swap protein so both trays finish in 16 minutes.",
    helperTasks: [
      { assignee: "Husband", task: "Pierce 2 sweet potatoes and 2 russet potatoes with a fork and microwave on 'Potato' setting so they're ready immediately." },
      { assignee: "Grace", task: "Trim asparagus spears and whisk the maple syrup, GF tamari, Dijon mustard, and garlic." }
    ],
    ingredients: [
      { item: "Fresh salmon fillets", amount: "3 fillets (6 oz each)", aisle: "Seafood", note: "For Dawn, Husband & Mom" },
      { item: "Grace's Swap Protein (Chicken Tenders)", amount: "1/2 lb", aisle: "Meat & Poultry", note: "Grace's No-Seafood Swap", isGraceSwap: true },
      { item: "Sweet potatoes", amount: "2 medium", aisle: "Produce", note: "For Dawn & Mom" },
      { item: "Russet baking potatoes", amount: "2 medium", aisle: "Produce", note: "For Husband & Grace" },
      { item: "Fresh asparagus", amount: "1 bunch", aisle: "Produce", note: "" },
      { item: "Tamari (GF soy sauce)", amount: "3 tbsp", aisle: "International & Soy", note: "Must be GF Tamari" },
      { item: "Dijon mustard & pure maple syrup", amount: "2 tbsp each", aisle: "Condiments & Sauces", note: "Bold savory-sweet glaze" },
      { item: "Minced garlic & smoked paprika", amount: "3 cloves + 1/2 tsp paprika", aisle: "Produce", note: "" }
    ],
    steps: [
      "Preheat oven to 400°F. Season salmon fillets (Tray 1) and Grace's protein (Tray 2) with salt, pepper, and smoked paprika.",
      "Whisk GF tamari, Dijon mustard, maple syrup, and minced garlic. Brush generously over both the salmon and Grace's tray.",
      "Arrange asparagus around the pan with olive oil and salt. Roast 14-16 minutes, then broil on HIGH for 1-2 minutes until the glaze bubbles and caramelizes!",
      "Serve alongside the warm sweet potatoes (Dawn & Mom) and regular potatoes (Husband & Grace)."
    ]
  },
  {
    id: "shrimp-chicken-fajita-sheet-pan",
    title: "🤠 Pioneer Woman's Sizzling Sheet Pan Shrimp Fajitas (+ Grace's Fajita Pan)",
    category: "Sheet Pan",
    isFamilyRegular: false,
    isPioneerWoman: true,
    isHowSweetEats: false,
    cookbookNote: "Heavily seasoned Tex-Mex chili-lime shrimp roasted with charred bell peppers and red onions!",
    energy: "medium",
    energyLabel: "⏱️ 20-Min Weeknight",
    prepTime: "10 min",
    cookTime: "12 min",
    servings: 4,
    hasPotatoSplit: false,
    hasFishSwap: true,
    potatoSwapNote: null,
    fishSwapNote: "Roast Grace's protein + peppers on Pan 1, and the boldly seasoned chili-lime shrimp + peppers on Pan 2 so there's zero seafood contact for Grace.",
    optionalSideNote: "Served with warm corn tortillas (100% GF), fresh lime juice, salsa, and sliced avocado—zero sour cream needed!",
    momShoppingTip: "Avoid bland or wheat-thickened fajita packets—buy Siete Mild/Spicy Taco Seasoning (100% GF/DF) or use the bold spice blend below.",
    helperTasks: [
      { assignee: "Grace", task: "Slice bell peppers and onion into thin strips and divide between two sheet pans." },
      { assignee: "Husband", task: "Warm corn tortillas wrapped in damp paper towels right before serving." }
    ],
    ingredients: [
      { item: "Large peeled & deveined tail-off shrimp", amount: "1.25 lbs", aisle: "Seafood", note: "For Dawn, Husband & Mom" },
      { item: "Grace's Swap Protein (Chicken Tenders)", amount: "3/4 lb", aisle: "Meat & Poultry", note: "Grace's No-Seafood Swap", isGraceSwap: true },
      { item: "Bell peppers (red, yellow, green)", amount: "3 large", aisle: "Produce", note: "" },
      { item: "Yellow or red onion", amount: "1 large", aisle: "Produce", note: "" },
      { item: "Corn tortillas (or Siete almond flour tortillas)", amount: "12 tortillas", aisle: "Grains & Pasta", note: "Check 100% corn (GF)" },
      { item: "Avocados & Fresh Salsa", amount: "2 avocados + 1 tub salsa", aisle: "Produce", note: "Sliced for topping" },
      { item: "Limes", amount: "2 medium", aisle: "Produce", note: "" },
      { item: "Chili powder, cumin, smoked paprika, garlic & onion powder", amount: "1.5 tsp each", aisle: "Spices", note: "Generous fajita seasoning" }
    ],
    steps: [
      "Preheat oven to 425°F. Place half the sliced peppers & onions with Grace's protein on Pan 1 and the remaining peppers & onions on Pan 2.",
      "Toss both pans + the shrimp with olive oil and the bold chili-cumin-smoked-paprika spice mix. Bake Pan 1 and Pan 2 (veggies only) for 8 minutes.",
      "Add the seasoned shrimp to Pan 2 and bake both pans for 6-7 more minutes until shrimp are pink and sizzling.",
      "Squeeze fresh lime juice over both pans and serve with warm corn tortillas, salsa, and sliced avocado."
    ]
  },

  // =========================================================================
  // JESSICA MERCHANT ("HOW SWEET EATS") & PIONEER WOMAN EXTRA FAVORITES
  // =========================================================================
  {
    id: "hse-sticky-honey-ginger-chicken-meatballs",
    title: "✨ How Sweet Eats: Sticky Honey-Ginger Chicken Meatballs & Broccoli Rice Bowls",
    category: "How Sweet Eats",
    isFamilyRegular: false,
    isPioneerWoman: false,
    isHowSweetEats: true,
    cookbookNote: "Inspired by Jessica Merchant's famous weeknight glazed meatballs! Bright, sweet-savory honey-ginger-garlic glaze with zero heavy sauces.",
    energy: "medium",
    energyLabel: "⏱️ 25-Min Sheet Pan",
    prepTime: "10 min",
    cookTime: "15 min",
    servings: 4,
    hasPotatoSplit: false,
    hasFishSwap: false,
    potatoSwapNote: null,
    fishSwapNote: null,
    optionalSideNote: "Uses certified GF breadcrumbs (or almond flour) so the meatballs bake up tender on a single sheet pan alongside the broccoli!",
    momShoppingTip: "Pick up 1.5 lbs ground chicken (or turkey), San-J Gluten-Free Tamari, and 4C Gluten-Free Plain Breadcrumbs (or almond flour).",
    helperTasks: [
      { assignee: "Grace", task: "Start 2 cups of jasmine rice in the rice cooker and slice green onions." },
      { assignee: "Husband", task: "Whisk the honey, GF tamari, garlic, and ginger glaze in a small saucepan for 2 minutes." }
    ],
    ingredients: [
      { item: "Ground chicken or ground turkey", amount: "1.5 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Gluten-Free Breadcrumbs (or Almond Flour)", amount: "1/2 cup", aisle: "Pantry & Baking", note: "4C GF Crumbs or Bob's Red Mill Almond Flour" },
      { item: "Egg", amount: "1 large", aisle: "Dairy & Plant Alternatives", note: "Binder for meatballs" },
      { item: "Tamari (GF soy sauce)", amount: "1/3 cup", aisle: "International & Soy", note: "Certified GF" },
      { item: "Honey", amount: "1/4 cup", aisle: "Pantry & Baking", note: "" },
      { item: "Toasted sesame oil & rice vinegar", amount: "1 tbsp each", aisle: "International & Soy", note: "" },
      { item: "Minced garlic & grated ginger", amount: "1 tbsp each", aisle: "Produce", note: "" },
      { item: "Broccoli florets", amount: "2 bags (12 oz each)", aisle: "Produce", note: "" },
      { item: "Jasmine rice", amount: "2 cups dry", aisle: "Grains & Pasta", note: "" }
    ],
    steps: [
      "Preheat oven to 425°F. Mix ground chicken, GF breadcrumbs, egg, 1 tsp garlic powder, and salt; roll into 16-20 meatballs on one side of a parchment-lined sheet pan.",
      "Toss broccoli florets with olive oil and salt on the other side of the sheet pan. Bake 15 minutes until meatballs hit 165°F.",
      "Simmer GF tamari, honey, sesame oil, rice vinegar, garlic, and ginger in a small pan for 3 minutes until sticky, then toss the baked meatballs in the glaze.",
      "Serve over warm jasmine rice with the roasted broccoli and sesame seeds."
    ]
  },
  {
    id: "hse-burst-cherry-tomato-herb-chicken",
    title: "✨ How Sweet Eats: Sheet Pan Burst Cherry Tomato, Garlic & Basil Chicken (+ Dual Potatoes)",
    category: "How Sweet Eats",
    isFamilyRegular: false,
    isPioneerWoman: false,
    isHowSweetEats: true,
    cookbookNote: "A signature Jessica Merchant 'Everyday Dinners' style meal—sweet cherry tomatoes burst in olive oil, garlic, and balsamic to make a light, vibrant pan juice (zero dairy, zero heavy cream!).",
    energy: "low",
    energyLabel: "⚡ Low Energy (One-Pan Roast)",
    prepTime: "10 min",
    cookTime: "25 min",
    servings: 4,
    hasPotatoSplit: true,
    hasFishSwap: false,
    potatoSwapNote: "Roast cubed Sweet Potatoes on the left side of the sheet pan for Dawn & Mom, and crispy Yukon Gold potatoes on the right side for Husband & Grace!",
    fishSwapNote: null,
    optionalSideNote: "The jammy roasted cherry tomatoes and garlic olive oil spooned over chicken and potatoes tastes like summer in Italy.",
    momShoppingTip: "Grab 2 pints of sweet cherry or grape tomatoes and a bunch of fresh basil in the produce section.",
    helperTasks: [
      { assignee: "Mom", task: "Cube the 2 sweet potatoes and 3 Yukon Gold potatoes and toss with olive oil." },
      { assignee: "Husband", task: "Smash 5 cloves of garlic with the side of a knife and tear the fresh basil leaves." }
    ],
    ingredients: [
      { item: "Boneless skinless chicken breasts or thighs", amount: "2 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Sweet cherry or grape tomatoes (whole)", amount: "2 pints", aisle: "Produce", note: "No slicing needed—they burst in the oven!" },
      { item: "Sweet potatoes (cubed)", amount: "2 medium", aisle: "Produce", note: "For Dawn & Mom" },
      { item: "Yukon Gold potatoes (cubed)", amount: "3 medium", aisle: "Produce", note: "For Husband & Grace" },
      { item: "Fresh garlic cloves (smashed) & fresh basil", amount: "5 cloves + 1 bunch basil", aisle: "Produce", note: "" },
      { item: "Extra-virgin olive oil & balsamic vinegar", amount: "1/4 cup oil + 2 tbsp balsamic", aisle: "Pantry & Baking", note: "Naturally GF/DF" },
      { item: "Italian seasoning", amount: "2 tsp", aisle: "Spices", note: "" }
    ],
    steps: [
      "Preheat oven to 425°F. Place cubed sweet potatoes on the left of a large sheet pan and gold potatoes on the right; roast for 10 minutes first.",
      "Add chicken breasts/thighs and whole cherry tomatoes + smashed garlic cloves to the center of the pan. Drizzle with olive oil, balsamic vinegar, Italian seasoning, salt, and pepper.",
      "Roast 18-20 more minutes until chicken is 165°F and tomatoes are blistered and bursting.",
      "Press a few tomatoes with a fork to create a juicy pan sauce, scatter fresh torn basil over top, and serve!"
    ]
  },
  {
    id: "hse-honey-mustard-pretzel-crusted-chicken",
    title: "✨ How Sweet Eats: Crispy GF Pretzel & Almond-Crusted Honey Mustard Chicken",
    category: "How Sweet Eats",
    isFamilyRegular: false,
    isPioneerWoman: false,
    isHowSweetEats: true,
    cookbookNote: "One of Jessica Merchant's most-loved recipes! Uses crushed Gluten-Free pretzels + almond flour for an unbelievably crunchy baked crust.",
    energy: "medium",
    energyLabel: "⏱️ 25-Min Family Hit",
    prepTime: "10 min",
    cookTime: "16 min",
    servings: 4,
    hasPotatoSplit: true,
    hasFishSwap: false,
    potatoSwapNote: "Bake alongside sweet potato wedges for Dawn & Mom, and regular potato wedges for Husband & Grace.",
    fishSwapNote: null,
    optionalSideNote: "The honey-Dijon glaze is made purely from Dijon mustard, honey, and a touch of olive oil—no mayo or sour cream!",
    momShoppingTip: "Snyder's of Hanover Gluten-Free Mini Pretzels (in the white/blue GF bag) crush up into the best crispy coating ever!",
    helperTasks: [
      { assignee: "Grace", task: "Put 2 cups of GF pretzels in a zip-top bag and crush them into coarse crumbs with a rolling pin." },
      { assignee: "Husband", task: "Whisk Dijon mustard, honey, and 1 tbsp olive oil in a bowl." }
    ],
    ingredients: [
      { item: "Thin-sliced chicken breast cutlets or tenders", amount: "2 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Gluten-Free Pretzels (Snyder's of Hanover GF)", amount: "1 bag (8 oz)", aisle: "Snacks", note: "Crush 2 cups for breading" },
      { item: "Almond flour (or GF 1-to-1 flour)", amount: "1/2 cup", aisle: "Pantry & Baking", note: "Helps crumbs stick!" },
      { item: "Dijon mustard", amount: "1/3 cup", aisle: "Condiments & Sauces", note: "Naturally DF/GF" },
      { item: "Honey", amount: "1/4 cup", aisle: "Pantry & Baking", note: "" },
      { item: "Sweet potatoes", amount: "2 medium", aisle: "Produce", note: "For Dawn & Mom" },
      { item: "Russet or gold potatoes", amount: "3 medium", aisle: "Produce", note: "For Husband & Grace" },
      { item: "Steamed green beans or broccoli", amount: "1 bag (12 oz)", aisle: "Produce", note: "" }
    ],
    steps: [
      "Preheat oven to 400°F. Start roasting the divided sweet potato wedges and regular potato wedges on Tray 1.",
      "Mix crushed GF pretzel crumbs with almond flour, 1 tsp garlic powder, and black pepper in a shallow dish.",
      "Brush thin chicken cutlets with the honey-Dijon mixture, press into the pretzel-almond crumbs, and arrange on Tray 2.",
      "Bake for 15-16 minutes until super crunchy and golden. Serve with any extra honey-mustard drizzle on the side."
    ]
  },
  {
    id: "pw-drip-beef-slow-cooker",
    title: "🤠 Pioneer Woman's Famous Slow-Cooker Italian 'Drip Beef'",
    category: "Pioneer Woman",
    isFamilyRegular: false,
    isPioneerWoman: true,
    isHowSweetEats: false,
    cookbookNote: "Inspired by Ree's iconic 2-part Drip Beef—made 100% GF/DF with plant butter & safe Italian seasonings (no sour cream or heavy sauces!).",
    energy: "low",
    energyLabel: "⚡ Zero Energy (Crockpot Legend)",
    prepTime: "5 min",
    cookTime: "8 hrs slow",
    servings: 6,
    hasPotatoSplit: true,
    hasFishSwap: false,
    potatoSwapNote: "Spoon the juicy peperoncini Drip Beef over baked or mashed Sweet Potatoes for Dawn & Mom, and over mashed white potatoes or toasted rolls for Husband & Grace!",
    fishSwapNote: null,
    optionalSideNote: "Pure savory beef juice, plant butter, and tangy mild peperoncini—zero sour cream or cream cheese anywhere.",
    momShoppingTip: "Grab a 16-oz jar of whole mild peperoncini peppers (juice and all!) and Certified GF Beef Broth.",
    helperTasks: [
      { assignee: "Mom", task: "Toss chuck roast, beef broth, plant butter, Italian seasoning, and the WHOLE jar of peperoncini (with juice!) into the slow cooker in the morning." },
      { assignee: "Husband", task: "Shred the tender beef with two forks and bake/mash the sweet potatoes and regular potatoes." }
    ],
    ingredients: [
      { item: "Beef chuck roast (boneless)", amount: "3.5 to 4 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Beef broth (Certified GF)", amount: "1 cup", aisle: "Canned Goods", note: "" },
      { item: "Whole mild peperoncini peppers (with liquid)", amount: "1 jar (12-16 oz)", aisle: "Condiments & Sauces", note: "Adds tang without being too spicy" },
      { item: "Plant-based butter (Country Crock Plant Butter)", amount: "1/2 stick (4 tbsp)", aisle: "Dairy & Plant Alternatives", note: "Ree's richness, 100% DF" },
      { item: "Italian seasoning, garlic powder & onion powder", amount: "1.5 tsp each", aisle: "Spices", note: "Replaces store packets that hide wheat" },
      { item: "Sweet potatoes (for serving)", amount: "2 medium", aisle: "Produce", note: "For Dawn & Mom" },
      { item: "Russet potatoes or rolls (for serving)", amount: "3 medium (or 1 pack rolls)", aisle: "Produce", note: "For Husband & Grace" }
    ],
    steps: [
      "Place the chuck roast in the slow cooker. Season generously with salt, pepper, Italian seasoning, garlic powder, and onion powder.",
      "Pour in the GF beef broth and dump in the entire jar of peperoncini peppers along with at least half the jar's juice. Top with the plant butter.",
      "Cook on LOW for 8 hours until the meat falls apart at the touch of a fork.",
      "Shred right in the savory juices and serve over warm sweet potatoes (Dawn & Mom) and regular potatoes or rolls (Husband & Grace)."
    ]
  },
  {
    id: "pw-marlboro-man-steak-skillet",
    title: "🤠 Pioneer Woman's 'Marlboro Man' Caramelized Onion Steak & Dual Potatoes",
    category: "Pioneer Woman",
    isFamilyRegular: false,
    isPioneerWoman: true,
    isHowSweetEats: false,
    cookbookNote: "Ree's #1 family favorite! Uses plant-butter sticks and Lea & Perrins GF Worcestershire for that legendary sweet-savory onion pan glaze.",
    energy: "medium",
    energyLabel: "⏱️ 25-Min Ranch Favorite",
    prepTime: "10 min",
    cookTime: "18 min",
    servings: 4,
    hasPotatoSplit: true,
    hasFishSwap: false,
    potatoSwapNote: "Serve the thinly sliced steak and caramelized onion juices right over roasted Sweet Potato wedges (Dawn & Mom) and crispy Russet wedges or rolls (Husband & Grace)!",
    fishSwapNote: null,
    optionalSideNote: "No flour, no sour cream, no dairy needed—just mountains of golden onions, plant butter, and Worcestershire.",
    momShoppingTip: "Ask the butcher for thinly sliced ribeye or sirloin (or slice partially frozen sirloin thin), and grab Country Crock Plant Butter sticks.",
    helperTasks: [
      { assignee: "Grace", task: "Slice 2 large yellow onions into thin rings." },
      { assignee: "Husband", task: "Cut the sweet potatoes and russet potatoes into wedges and start roasting them at 425°F." }
    ],
    ingredients: [
      { item: "Cube steaks or thinly sliced sirloin/ribeye steak", amount: "2 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Yellow onions (thinly sliced)", amount: "2 large", aisle: "Produce", note: "" },
      { item: "Plant-based butter (Country Crock Plant Butter sticks)", amount: "6 tbsp", aisle: "Dairy & Plant Alternatives", note: "100% Dairy-Free" },
      { item: "Lea & Perrins Worcestershire Sauce (GF)", amount: "2 tbsp", aisle: "Condiments & Sauces", note: "Naturally GF/DF" },
      { item: "Sweet potatoes (cut in wedges)", amount: "2 medium", aisle: "Produce", note: "For Dawn & Mom" },
      { item: "Russet potatoes (cut in wedges)", amount: "3 medium", aisle: "Produce", note: "For Husband & Grace" },
      { item: "Steamed green beans or side salad", amount: "1 bag", aisle: "Produce", note: "" }
    ],
    steps: [
      "Roast sweet potato wedges on the left side of a sheet pan and russet wedges on the right side at 425°F for 22 minutes.",
      "Melt 4 tbsp plant butter in a large skillet over medium heat and cook the sliced onions for 10-12 minutes until deep golden brown; remove onions to a plate.",
      "Raise heat to high, add remaining 2 tbsp plant butter, and sear the seasoned steak strips for 2 minutes per side.",
      "Toss the caramelized onions back in with 2 tbsp Worcestershire sauce, and spoon over the sweet and regular potatoes!"
    ]
  },
  {
    id: "pw-pan-fried-pork-chops-country-gravy",
    title: "🤠 Pioneer Woman's Pan-Fried Pork Chops & Savory Skillet Gravy (GF/DF)",
    category: "Pioneer Woman",
    isFamilyRegular: false,
    isPioneerWoman: true,
    isHowSweetEats: false,
    cookbookNote: "Crispy seasoned GF 1-to-1 flour crust + real skillet drippings gravy made with GF chicken broth and a splash of unsweetened oat milk (no sour cream or cream cheese!).",
    energy: "medium",
    energyLabel: "⏱️ 25-Min Ranch Classic",
    prepTime: "10 min",
    cookTime: "15 min",
    servings: 4,
    hasPotatoSplit: true,
    hasFishSwap: false,
    potatoSwapNote: "Serve with mashed Sweet Potatoes (mashed with plant butter) for Dawn & Mom, and mashed Yukon Gold potatoes for Husband & Grace!",
    fishSwapNote: null,
    optionalSideNote: "Light, peppered broth-based pan gravy—never heavy or gloopy.",
    momShoppingTip: "Buy thin-cut boneless pork loin chops and Bob's Red Mill 1-to-1 Gluten-Free Baking Flour (blue bag).",
    helperTasks: [
      { assignee: "Mom", task: "Boil sweet potatoes in one pot and Yukon Gold potatoes in another pot for quick mashing." },
      { assignee: "Husband", task: "Mix the GF flour with seasoned salt, black pepper, paprika, and garlic powder in a shallow dish." }
    ],
    ingredients: [
      { item: "Boneless or bone-in thin pork chops", amount: "2 lbs (6-8 thin chops)", aisle: "Meat & Poultry", note: "" },
      { item: "Gluten-Free 1-to-1 Flour (Bob's Red Mill Blue Bag)", amount: "3/4 cup", aisle: "Pantry & Baking", note: "For dredging + 2 tbsp for gravy" },
      { item: "Plant-based butter + Avocado/Canola oil", amount: "3 tbsp each", aisle: "Dairy & Plant Alternatives", note: "" },
      { item: "Chicken broth (Certified GF)", amount: "1.5 cups", aisle: "Canned Goods", note: "" },
      { item: "Unsweetened plain oat milk", amount: "1/2 cup", aisle: "Dairy & Plant Alternatives", note: "Make sure it says Unsweetened & Plain!" },
      { item: "Sweet potatoes", amount: "2 medium", aisle: "Produce", note: "For Dawn & Mom" },
      { item: "Yukon Gold potatoes", amount: "1.5 lbs", aisle: "Produce", note: "For Husband & Grace" },
      { item: "Lawry's Seasoned Salt (GF), cayenne & lots of black pepper", amount: "1 tsp each", aisle: "Spices", note: "Ree's signature seasoning" }
    ],
    steps: [
      "Dredge thin pork chops in the seasoned GF 1-to-1 flour. Fry in a large skillet with oil and plant butter over medium-high heat for 3-4 minutes per side until golden crispy; transfer to a warm plate.",
      "Sprinkle 2 tbsp of the seasoned GF flour into the skillet drippings and whisk for 1-2 minutes.",
      "Slowly whisk in the GF chicken broth and unsweetened oat milk. Simmer 4 minutes with plenty of black pepper until smooth and velvety.",
      "Serve pork chops and skillet gravy alongside the mashed sweet potatoes and regular mashed potatoes."
    ]
  },
  {
    id: "family-pumpkin-bundt-cake",
    title: "🍰 Pumpkin Bundt Cake with Cream Cheese Frosting",
    category: "Desserts",
    isFamilyRegular: true,
    isPioneerWoman: false,
    isHowSweetEats: false,
    cookbookNote: "Shared from your Small Group Chat handwritten recipe card! Includes both the moist spiced Pumpkin Bundt Cake and the classic Cream Cheese Frosting (toggle Gluten-Free or Dairy-Free ON/OFF anytime to switch between original ingredients and swaps!).",
    energy: "cozy",
    energyLabel: "🍰 Family Dessert (Handwritten Card)",
    prepTime: "15 min",
    cookTime: "60 min",
    servings: 8,
    hasPotatoSplit: false,
    hasFishSwap: false,
    potatoSwapNote: null,
    fishSwapNote: null,
    optionalSideNote: "Let the bundt cake cool completely before spreading or piping the frosting over the top.",
    momShoppingTip: "Pick up 1 can (15-16 oz) pure pumpkin puree, powdered sugar, and cream cheese (or dairy-free frosting ingredients if making DF).",
    helperTasks: [
      { assignee: "Helper", task: "Set the cream cheese and butter out on the counter ahead of time so they soften to room temperature for the frosting." },
      { assignee: "Mom or Grace", task: "Generously grease and flour (or GF flour) the bundt cake pan so the cake releases cleanly." }
    ],
    ingredients: [
      { item: "Granulated sugar", amount: "2 cups", aisle: "Pantry & Baking", note: "Cake batter" },
      { item: "Large eggs", amount: "4 large", aisle: "Dairy & Plant Alternatives", note: "Cake batter" },
      { item: "Vegetable or canola oil", amount: "1 cup", aisle: "Pantry & Baking", note: "Cake batter" },
      { item: "All-Purpose Flour", amount: "2 cups", aisle: "Pantry & Baking", note: "Cake batter" },
      { item: "Baking soda", amount: "2 tsp", aisle: "Pantry & Baking", note: "Cake batter" },
      { item: "Salt", amount: "1/2 tsp", aisle: "Spices", note: "Cake batter" },
      { item: "Ground cinnamon", amount: "2 tsp", aisle: "Spices", note: "Cake batter" },
      { item: "Canned pumpkin puree (16 oz / 15 oz can)", amount: "1 can (16 oz)", aisle: "Canned Goods", note: "Cake batter" },
      { item: "Cream Cheese (softened — for Frosting)", amount: "1 package (8 oz)", aisle: "Dairy & Plant Alternatives", note: "Frosting", originalItem: "Cream Cheese (for Frosting)", originalAmount: "1 package (8 oz)" },
      { item: "Butter (softened — for Frosting)", amount: "1 stick (1/2 cup)", aisle: "Dairy & Plant Alternatives", note: "Frosting", originalItem: "Butter (for Frosting)", originalAmount: "1 stick (1/2 cup)" },
      { item: "Powdered sugar (confectioners' sugar)", amount: "3 3/4 cups", aisle: "Pantry & Baking", note: "Frosting" },
      { item: "Pure vanilla extract", amount: "2 tsp", aisle: "Pantry & Baking", note: "Frosting" }
    ],
    steps: [
      "Preheat oven to 350°F. Generously grease and flour (or GF flour) a standard bundt cake pan.",
      "Mix 2 cups sugar and 4 eggs together in a very large mixing bowl until well combined. Add 1 cup oil and mix until smooth.",
      "Add the dry ingredients (2 cups flour, 2 tsp baking soda, 1/2 tsp salt, and 2 tsp cinnamon) and mix just until incorporated. Blend in 1 can (16 oz) pumpkin puree.",
      "Pour batter evenly into the prepared bundt cake pan. Bake at 350°F for 60 minutes, or until firm to the touch and a toothpick inserted comes out clean.",
      "Cool the cake in the pan for 15 minutes, then invert onto a wire rack or cake plate to cool completely.",
      "Make the Cream Cheese Frosting: Let 1 package (8 oz) cream cheese and 1 stick butter come to room temperature, then beat them together until creamy. Add 3 3/4 cups powdered sugar and 2 tsp vanilla and beat until smooth, then frost the cooled bundt cake!"
    ]
  }
];

// Clean, family-friendly starter recipes for brand-new household profiles
window.GENERIC_STARTER_RECIPES = [
  {
    id: "starter-tuscan-garlic-herb-skillet-chicken",
    title: "🍗 One-Pan Garlic & Herb Skillet Chicken with Roasted Potatoes",
    category: "Household Favorite",
    isFamilyRegular: true,
    isPioneerWoman: false,
    isHowSweetEats: false,
    cookbookNote: "A 25-minute weeknight favorite with golden pan-seared chicken, blistered cherry tomatoes, garlic, and crispy baby potatoes.",
    energy: "medium",
    energyLabel: "⏱️ 25-Min One-Pan",
    prepTime: "10 min",
    cookTime: "20 min",
    servings: 4,
    hasPotatoSplit: false,
    hasFishSwap: false,
    potatoSwapNote: null,
    fishSwapNote: null,
    optionalSideNote: "Serve with a simple green salad or crusty bread.",
    momShoppingTip: "Pick up thin-sliced chicken breasts, baby Yukon Gold potatoes, and a pint of cherry tomatoes.",
    helperTasks: [
      { assignee: "Helper", task: "Halve the baby potatoes and mince 4 cloves of garlic." }
    ],
    ingredients: [
      { item: "Boneless skinless chicken breasts (or thighs)", amount: "2 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Baby Yukon Gold potatoes (halved)", amount: "1.5 lbs", aisle: "Produce", note: "" },
      { item: "Cherry or grape tomatoes", amount: "1 pint", aisle: "Produce", note: "" },
      { item: "Fresh spinach", amount: "3 cups", aisle: "Produce", note: "" },
      { item: "Garlic cloves (minced)", amount: "4 cloves", aisle: "Produce", note: "" },
      { item: "Chicken broth", amount: "3/4 cup", aisle: "Canned Goods", note: "" },
      { item: "Olive oil", amount: "2 tbsp", aisle: "Pantry & Baking", note: "" },
      { item: "Italian seasoning", amount: "1.5 tsp", aisle: "Spices", note: "" }
    ],
    steps: [
      "Toss halved baby potatoes with 1 tbsp olive oil, salt, and pepper, and roast at 425°F for 20 minutes until golden and tender.",
      "Season 2 lbs chicken with Italian seasoning, salt, and pepper. Sear in 1 tbsp olive oil in a large skillet over medium-high heat for 5-6 minutes per side until cooked through (165°F); transfer to a plate.",
      "Add 4 cloves minced garlic and 1 pint cherry tomatoes to the skillet and cook for 3 minutes until tomatoes begin to burst.",
      "Pour in 3/4 cup chicken broth and 3 cups fresh spinach, simmer 2 minutes until wilted, and return the chicken to the pan to coat in the savory garlic-herb juices."
    ]
  },
  {
    id: "starter-honey-garlic-salmon-sheet-pan",
    title: "🐟 Sheet-Pan Honey Garlic Glazed Salmon & Crispy Broccoli",
    category: "Quick & Healthy",
    isFamilyRegular: true,
    isPioneerWoman: false,
    isHowSweetEats: false,
    cookbookNote: "Sweet-savory honey, garlic, and lemon glaze baked on a single sheet pan in under 20 minutes.",
    energy: "medium",
    energyLabel: "⏱️ 20-Min Sheet Pan",
    prepTime: "10 min",
    cookTime: "14 min",
    servings: 4,
    hasPotatoSplit: false,
    hasFishSwap: false,
    potatoSwapNote: null,
    fishSwapNote: null,
    optionalSideNote: "Great over steamed jasmine rice or quinoa.",
    momShoppingTip: "Grab 4 fresh salmon fillets (about 6 oz each) and 2 crowns of broccoli.",
    helperTasks: [
      { assignee: "Helper", task: "Whisk the honey, soy sauce/tamari, lemon juice, and minced garlic in a small bowl." }
    ],
    ingredients: [
      { item: "Salmon fillets", amount: "4 fillets (1.5 lbs)", aisle: "Seafood", note: "" },
      { item: "Broccoli florets", amount: "4 cups (2 crowns)", aisle: "Produce", note: "" },
      { item: "Honey", amount: "3 tbsp", aisle: "Pantry & Baking", note: "" },
      { item: "Soy sauce", amount: "2 tbsp", aisle: "International & Soy", note: "" },
      { item: "Fresh lemon juice", amount: "1 tbsp", aisle: "Produce", note: "" },
      { item: "Garlic cloves (minced)", amount: "3 cloves", aisle: "Produce", note: "" },
      { item: "Olive oil", amount: "2 tbsp", aisle: "Pantry & Baking", note: "" },
      { item: "Jasmine rice", amount: "1.5 cups", aisle: "Grains & Pasta", note: "" }
    ],
    steps: [
      "Preheat oven to 400°F and line a large rimmed baking sheet with parchment paper or foil.",
      "Arrange 4 cups broccoli florets on one side of the sheet pan, toss with 2 tbsp olive oil, salt, and pepper, and roast for 8 minutes first.",
      "Whisk together 3 tbsp honey, 2 tbsp soy sauce, 1 tbsp lemon juice, and 3 cloves minced garlic.",
      "Place the 4 salmon fillets on the sheet pan, brush generously with the honey-garlic glaze, and bake for 12-14 minutes until salmon flakes easily with a fork."
    ]
  },
  {
    id: "starter-slow-cooker-chicken-tortilla-soup",
    title: "🍲 Slow-Cooker Fiesta Chicken Tortilla Soup",
    category: "Slow Cooker",
    isFamilyRegular: true,
    isPioneerWoman: false,
    isHowSweetEats: false,
    cookbookNote: "Set-it-and-forget-it slow cooker comfort soup loaded with shredded chicken, black beans, sweet corn, and fire-roasted tomatoes.",
    energy: "low",
    energyLabel: "⚡ Slow Cooker (5-Min Prep)",
    prepTime: "10 min",
    cookTime: "6 hrs slow",
    servings: 6,
    hasPotatoSplit: false,
    hasFishSwap: false,
    potatoSwapNote: null,
    fishSwapNote: null,
    optionalSideNote: "Top bowls with diced avocado, fresh lime, and crispy tortilla strips.",
    momShoppingTip: "Pick up canned black beans, fire-roasted diced tomatoes, chicken broth, and ripe avocados.",
    helperTasks: [
      { assignee: "Helper", task: "Dice 1 yellow onion and 2 avocados for topping." }
    ],
    ingredients: [
      { item: "Boneless skinless chicken breasts", amount: "2 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Chicken broth", amount: "6 cups", aisle: "Canned Goods", note: "" },
      { item: "Fire-roasted diced tomatoes", amount: "1 can (14.5 oz)", aisle: "Canned Goods", note: "" },
      { item: "Black beans (rinsed & drained)", amount: "1 can (15 oz)", aisle: "Canned Goods", note: "" },
      { item: "Sweet corn kernels", amount: "1 cup", aisle: "Frozen", note: "" },
      { item: "Yellow onion (diced)", amount: "1 medium", aisle: "Produce", note: "" },
      { item: "Ground cumin & chili powder", amount: "1 tbsp each", aisle: "Spices", note: "" },
      { item: "Avocados (diced, for serving)", amount: "2 medium", aisle: "Produce", note: "" },
      { item: "Tortilla chips or strips", amount: "1 bag", aisle: "Snacks", note: "" }
    ],
    steps: [
      "Place 2 lbs chicken breasts, 6 cups chicken broth, 1 can fire-roasted diced tomatoes, 1 can rinsed black beans, 1 cup corn, 1 diced onion, 1 tbsp cumin, and 1 tbsp chili powder into the slow cooker.",
      "Cover and cook on LOW for 6 hours (or HIGH for 3 hours) until chicken is tender.",
      "Shred the chicken with two forks right in the pot, stir well, and ladle into bowls topped with diced avocado and crispy tortilla strips."
    ]
  },
  {
    id: "starter-sweet-potato-beef-taco-bowls",
    title: "🌮 Crispy Taco Beef & Roasted Sweet Potato Burrito Bowls",
    category: "Bowls & Skillets",
    isFamilyRegular: true,
    isPioneerWoman: false,
    isHowSweetEats: false,
    cookbookNote: "Build-your-own burrito bowls with chili-lime roasted sweet potatoes, savory seasoned ground beef, black beans, and avocado.",
    energy: "medium",
    energyLabel: "⏱️ 25-Min Family Bowls",
    prepTime: "10 min",
    cookTime: "20 min",
    servings: 4,
    hasPotatoSplit: false,
    hasFishSwap: false,
    potatoSwapNote: null,
    fishSwapNote: null,
    optionalSideNote: "Everyone can customize their own bowl with salsa, lettuce, and lime wedges.",
    momShoppingTip: "Grab lean ground beef, 2 large sweet potatoes, black beans, and your favorite salsa.",
    helperTasks: [
      { assignee: "Helper", task: "Peel and cube the sweet potatoes into 1/2-inch dice." }
    ],
    ingredients: [
      { item: "Lean ground beef (or ground turkey)", amount: "1.5 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Sweet potatoes (peeled & cubed)", amount: "2 large", aisle: "Produce", note: "" },
      { item: "Black beans (rinsed & drained)", amount: "1 can (15 oz)", aisle: "Canned Goods", note: "" },
      { item: "Romaine lettuce (chopped)", amount: "1 head", aisle: "Produce", note: "" },
      { item: "Avocados (sliced)", amount: "2 medium", aisle: "Produce", note: "" },
      { item: "Fresh salsa (pico de gallo)", amount: "1 cup", aisle: "Produce", note: "" },
      { item: "Chili powder, cumin & garlic powder", amount: "1 tsp each", aisle: "Spices", note: "" },
      { item: "Olive oil", amount: "2 tbsp", aisle: "Pantry & Baking", note: "" }
    ],
    steps: [
      "Preheat oven to 425°F. Toss cubed sweet potatoes with 2 tbsp olive oil, 1 tsp chili powder, and salt; roast on a sheet pan for 22 minutes until caramelized.",
      "Brown 1.5 lbs ground beef in a large skillet over medium-high heat for 7-8 minutes; drain excess fat and stir in cumin, garlic powder, salt, and a splash of water.",
      "Warm the rinsed black beans and assemble bowls with romaine lettuce, roasted sweet potatoes, taco beef, black beans, avocado, and salsa."
    ]
  },
  {
    id: "starter-weeknight-bolognese-pasta",
    title: "🍝 Classic Weeknight Beef Bolognese & Pasta",
    category: "Pasta Night",
    isFamilyRegular: true,
    isPioneerWoman: false,
    isHowSweetEats: false,
    cookbookNote: "Rich, slow-tasting Italian meat sauce made in 25 minutes with garlic, onion, Italian herbs, and crushed tomatoes.",
    energy: "low",
    energyLabel: "⏱️ 25-Min Comfort Classic",
    prepTime: "10 min",
    cookTime: "20 min",
    servings: 6,
    hasPotatoSplit: false,
    hasFishSwap: false,
    potatoSwapNote: null,
    fishSwapNote: null,
    optionalSideNote: "Serve with roasted garlic green beans or a Caesar side salad.",
    momShoppingTip: "Grab 1.5 lbs ground beef, 2 jars of your favorite marinara sauce, and 16 oz spaghetti or penne.",
    helperTasks: [
      { assignee: "Helper", task: "Bring a large pot of salted water to a boil for the pasta." }
    ],
    ingredients: [
      { item: "Lean ground beef (or Italian sausage)", amount: "1.5 lbs", aisle: "Meat & Poultry", note: "" },
      { item: "Spaghetti or penne pasta", amount: "16 oz (1 lb)", aisle: "Grains & Pasta", note: "" },
      { item: "Marinara or crushed tomato sauce", amount: "2 jars (24 oz each)", aisle: "Canned Goods", note: "" },
      { item: "Yellow onion (diced)", amount: "1 medium", aisle: "Produce", note: "" },
      { item: "Garlic cloves (minced)", amount: "4 cloves", aisle: "Produce", note: "" },
      { item: "Italian seasoning", amount: "2 tsp", aisle: "Spices", note: "" },
      { item: "Fresh basil or parsley", amount: "1/4 cup", aisle: "Produce", note: "" }
    ],
    steps: [
      "Brown 1.5 lbs ground beef and 1 diced onion in a large Dutch oven or deep skillet over medium-high heat for 7-8 minutes; add 4 cloves minced garlic and 2 tsp Italian seasoning for the last minute.",
      "Pour in 2 jars (24 oz each) marinara sauce and simmer gently on medium-low for 15 minutes while the pasta water comes to a boil.",
      "Boil 16 oz pasta in salted water until al dente, drain, and toss with the warm Bolognese meat sauce and fresh basil."
    ]
  },
  {
    id: "starter-pumpkin-bundt-cake",
    title: "🍰 Spiced Pumpkin Bundt Cake with Cream Cheese Frosting",
    category: "Desserts",
    isFamilyRegular: true,
    isPioneerWoman: false,
    isHowSweetEats: false,
    cookbookNote: "Moist, warmly spiced pumpkin bundt cake topped with smooth homemade cream cheese frosting.",
    energy: "cozy",
    energyLabel: "🍰 Homemade Dessert",
    prepTime: "15 min",
    cookTime: "60 min",
    servings: 8,
    hasPotatoSplit: false,
    hasFishSwap: false,
    potatoSwapNote: null,
    fishSwapNote: null,
    optionalSideNote: "Cool the bundt cake completely before frosting.",
    momShoppingTip: "Pick up 1 can (15-16 oz) pure pumpkin puree, powdered sugar, and 1 package cream cheese.",
    helperTasks: [
      { assignee: "Helper", task: "Set the cream cheese and butter out ahead of time so they soften to room temperature." }
    ],
    ingredients: [
      { item: "Granulated sugar", amount: "2 cups", aisle: "Pantry & Baking", note: "Cake batter" },
      { item: "Large eggs", amount: "4 large", aisle: "Dairy & Plant Alternatives", note: "Cake batter" },
      { item: "Vegetable or canola oil", amount: "1 cup", aisle: "Pantry & Baking", note: "Cake batter" },
      { item: "All-Purpose Flour", amount: "2 cups", aisle: "Pantry & Baking", note: "Cake batter" },
      { item: "Baking soda", amount: "2 tsp", aisle: "Pantry & Baking", note: "Cake batter" },
      { item: "Salt", amount: "1/2 tsp", aisle: "Spices", note: "Cake batter" },
      { item: "Ground cinnamon", amount: "2 tsp", aisle: "Spices", note: "Cake batter" },
      { item: "Canned pumpkin puree (16 oz / 15 oz can)", amount: "1 can (16 oz)", aisle: "Canned Goods", note: "Cake batter" },
      { item: "Cream Cheese (softened — for Frosting)", amount: "1 package (8 oz)", aisle: "Dairy & Plant Alternatives", note: "Frosting", originalItem: "Cream Cheese (for Frosting)", originalAmount: "1 package (8 oz)" },
      { item: "Butter (softened — for Frosting)", amount: "1 stick (1/2 cup)", aisle: "Dairy & Plant Alternatives", note: "Frosting", originalItem: "Butter (for Frosting)", originalAmount: "1 stick (1/2 cup)" },
      { item: "Powdered sugar (confectioners' sugar)", amount: "3 3/4 cups", aisle: "Pantry & Baking", note: "Frosting" },
      { item: "Pure vanilla extract", amount: "2 tsp", aisle: "Pantry & Baking", note: "Frosting" }
    ],
    steps: [
      "Preheat oven to 350°F. Generously grease and flour a standard bundt cake pan.",
      "Mix 2 cups sugar and 4 eggs together in a very large mixing bowl until well combined. Add 1 cup oil and mix until smooth.",
      "Add the dry ingredients (2 cups flour, 2 tsp baking soda, 1/2 tsp salt, and 2 tsp cinnamon) and mix just until incorporated. Blend in 1 can (16 oz) pumpkin puree.",
      "Pour batter evenly into the prepared bundt cake pan. Bake at 350°F for 60 minutes, or until firm to the touch.",
      "Cool in the pan for 15 minutes, then invert onto a wire rack to cool completely.",
      "Beat room-temperature 8 oz cream cheese and 1 stick butter together until smooth, then beat in 3 3/4 cups powdered sugar and 2 tsp vanilla and frost the cooled cake."
    ]
  }
];
