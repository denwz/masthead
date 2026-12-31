// web/offline.js puts these in: every file of this build, and a name that changes with any of them.
const files = "FILES";
const cacheName = "CACHE_NAME";

/** Keeps the whole app, so that it opens offline. A newer build waits until no page uses this one any more. */
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(cacheName).then((cache) => cache.addAll(files.map((file) => new Request(file, { cache: "reload" })))),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== cacheName).map((name) => caches.delete(name)))),
  );
});

/** Only the app's own files: papers, sites and pictures go straight to the network, as without this worker. */
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) {
    return;
  }
  const kept = caches.open(cacheName).then((cache) => cache.match(request.mode === "navigate" ? "/" : request));
  event.respondWith(kept.then((response) => response ?? fetch(request)));
});
