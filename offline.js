"use strict";

// Only cache public assets needed to reopen the home page. Usage stays in
// localStorage. Provider pages and external requests bypass this worker.
const scope = self.registration.scope;
const cacheName = "tokens-home-v3-" + scope;
const homeFiles = ["./", "buttery.css", "buttery.js", "style.css", "home.css", "shared.js", "tracking.js", "app.js",
  "icons.svg", "logos/brand.svg", "logos/deepseek-whale-white.png", "data.json"];
const assets = new Set(homeFiles.map(file => new URL(file, scope).href));

self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(homeFiles)));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    // Only superseded versions of this worker's own cache for this exact scope.
    const ownCache = key => key.startsWith("tokens-home-") && key.endsWith("-" + scope);
    await Promise.all(keys.filter(key => key !== cacheName && ownCache(key)).map(key => caches.delete(key)));
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(scope)) return;
  const url = new URL(request.url);
  url.search = url.hash = "";
  const file = url.href.slice(scope.length);
  const key = file === "index.html" ? scope : url.href;
  if (!assets.has(key) && !/^logos\/[a-z0-9]+\.png$/.test(file)) return;

  // Always prefer fresh prices. Fall back only when the network is unavailable.
  const response = fetch(request);
  const cache = caches.open(cacheName);
  event.waitUntil(response.then(result => {
    if (result.ok) {
      const copy = result.clone();
      return cache.then(store => store.put(key, copy));
    }
  }).catch(() => {}));
  event.respondWith(response.catch(async () => (await cache).match(key)));
});
