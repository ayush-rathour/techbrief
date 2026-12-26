const SHELL = "tb-shell-v1";
const FILES = [
  "./",
  "index.html",
  "legal.html",
  "style.css",
  "script.js",
  "manifest.webmanifest",
  "favicon.svg",
  "icon-192.png",
];
const CDN = /(fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net)$/;

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(SHELL)
      .then((c) => c.addAll(FILES))
      .then(() => skipWaiting()),
  );
});
self.addEventListener("activate", (e) => e.waitUntil(clients.claim()));

async function put(req, res) {
  if (res.ok || res.type === "opaque")
    (await caches.open(SHELL)).put(req, res.clone());
  return res;
}
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin)
    // newest files when online, cached files when not
    e.respondWith(
      fetch(req)
        .then((r) => put(req, r))
        .catch(() => caches.match(req, { ignoreSearch: true })),
    );
  else if (CDN.test(url.hostname))
    e.respondWith(
      caches
        .match(req)
        .then((hit) => hit || fetch(req).then((r) => put(req, r))),
    );
  else if (req.destination === "image")
    e.respondWith(caches.match(req.url).then((hit) => hit || fetch(req)));
});
