// Family Table Offline Service Worker
// Caches the app shell & grocery data so the app works even in grocery stores with poor reception.

const CACHE_NAME = "family-table-pwa-v122";
const SHARE_CACHE_NAME = "family-table-shared-media-v1";
const APP_SHELL = [
  "/",
  "/index.html",
  "/app.js",
  "/recipes.js",
  "/manifest.json",
  "/dawn-avatar.png",
  "/icon-192.png",
  "/icon-512.png",
  "/icon-maskable-512.png"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME && k !== SHARE_CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  const url = new URL(req.url);

  // Intercept Android / OS Share Sheet POST (supports sharing photos, handwritten recipe cards, screenshots, or links!)
  if (req.method === "POST" && url.origin === self.location.origin && url.pathname === "/share-target") {
    event.respondWith((async () => {
      try {
        const formData = await req.formData();
        const title = String(formData.get("title") || "").trim();
        const text = String(formData.get("text") || "").trim();
        const sharedUrl = String(formData.get("url") || "").trim();
        const mediaFiles = formData.getAll("media").filter(f => f && typeof f.size === "number" && f.size > 0);

        const shareCache = await caches.open(SHARE_CACHE_NAME);
        let hasImage = false;
        if (mediaFiles.length > 0) {
          const file = mediaFiles[0];
          await shareCache.put(
            new Request("/__shared-recipe-image"),
            new Response(file, {
              headers: {
                "Content-Type": file.type || "image/jpeg",
                "X-Shared-Filename": encodeURIComponent(file.name || "shared-recipe.jpg")
              }
            })
          );
          hasImage = true;
        }

        await shareCache.put(
          new Request("/__shared-recipe-meta"),
          new Response(JSON.stringify({ title, text, url: sharedUrl, hasImage, ts: Date.now() }), {
            headers: { "Content-Type": "application/json" }
          })
        );

        const redirectParams = new URLSearchParams();
        redirectParams.set("share", "1");
        if (hasImage) redirectParams.set("sharedImage", "1");
        if (title) redirectParams.set("title", title);
        if (text) redirectParams.set("text", text);
        if (sharedUrl) redirectParams.set("url", sharedUrl);

        return Response.redirect(`/?${redirectParams.toString()}`, 303);
      } catch (err) {
        return Response.redirect("/?share=1", 303);
      }
    })());
    return;
  }

  if (req.method !== "GET") return;

  // Never intercept or cache binary APK downloads or the Android installer page
  if (
    url.pathname === "/download-apk" ||
    url.pathname === "/android" ||
    url.pathname.endsWith(".apk") ||
    url.pathname.startsWith("/.well-known/")
  ) {
    return;
  }

  // Network-first for API GET requests (profiles, state, health) with offline cache fallback
  if (url.origin === self.location.origin && url.pathname.startsWith("/api/")) {
    if (url.pathname.startsWith("/api/fetch-recipe") || url.pathname.startsWith("/api/search-recipes")) {
      return; // Live search/import requires network
    }
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Network-first for navigation / HTML, Stale-while-revalidate for static assets & Tailwind/Fonts
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match("/index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      const networkFetch = fetch(req)
        .then(res => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
