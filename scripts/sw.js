const scope = new URL(self.registration.scope);
const prefix = `drawit-static:${scope.href}:`;
const cacheName = prefix + bundle.revision;
const paths = new Set(bundle.files.map((file) => new URL(file, scope).href));
const index = new URL("index.html", scope).href;
const assets = new URL("assets/", scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(cacheName)
      .then((cache) =>
        cache.addAll(
          [...paths].map((url) => new Request(url, { cache: "reload" })),
        ),
      ),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const others = (await caches.keys()).filter(
        (key) => key.startsWith(prefix) && key !== cacheName,
      );
      await Promise.all(others.slice(0, -1).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "activate") event.waitUntil(self.skipWaiting());
});

async function offlineNavigation(request) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response.ok) return response;
    return (await cache.match(index)) ?? response;
  } catch {
    return (await cache.match(index)) ?? Response.error();
  }
}

async function staticAsset(request) {
  const current = await (await caches.open(cacheName)).match(request);
  if (current) return current;
  const others = (await caches.keys()).filter(
    (name) => name !== cacheName && name.startsWith(prefix),
  );
  for (const name of others.reverse()) {
    const cached = await (await caches.open(name)).match(request);
    if (cached) return cached;
  }
  return fetch(request);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;
  if (
    request.mode === "navigate" &&
    (url.pathname === scope.pathname ||
      url.pathname === new URL(index).pathname)
  ) {
    event.respondWith(offlineNavigation(request));
  } else if (
    paths.has(url.href) ||
    (!url.search && url.href.startsWith(assets))
  ) {
    event.respondWith(staticAsset(request));
  }
});
