// Service worker: η σελίδα ανοίγει και χωρίς internet.
// Κρατά ένα αντίγραφο μόνο σε αυτή τη συσκευή. Δεν στέλνει τίποτα πουθενά.
const CACHE = "diabasma-public-2026-12-02-ad5ee8978362";
const CORE = ["./", "./index.html", "./manifest.webmanifest", "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-180.png"];
const APP_URL = new URL("./index.html", self.location.href).href;
const PUBLIC_URLS = new Set(CORE.map(path => new URL(path, self.location.href).href));

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("diabasma-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET") return;
  const publicAsset = PUBLIC_URLS.has(url.href);
  if (req.mode === "navigate" && !publicAsset) return;
  // Η σελίδα: πρώτα από το δίκτυο, για να φαίνονται αμέσως οι νέες ενότητες. Χωρίς δίκτυο, από το αντίγραφο.
  if (req.mode === "navigate") {
    e.respondWith(fetch(req)
      .then(async res => {
        if (!res.ok || res.redirected || !(res.headers.get("content-type") || "").includes("text/html")) {
          return (await caches.open(CACHE)).match(APP_URL).then(hit => hit || res);
        }
        const cache = await caches.open(CACHE);
        await cache.put(APP_URL, res.clone());
        return res;
      })
      .catch(async () => (await caches.open(CACHE)).match(APP_URL).then(hit => hit || Response.error())));
    return;
  }
  // Εικονίδια και γραμματοσειρές: από το αντίγραφο, και ανανέωση στο παρασκήνιο.
  const fonts = url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";
  if (publicAsset || fonts) {
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => {
      const net = fetch(req).then(async res => { if (res.ok || res.type === "opaque") await c.put(req, res.clone()); return res; }).catch(() => hit || Response.error());
      e.waitUntil(net);
      return hit || net;
    })));
  }
});
