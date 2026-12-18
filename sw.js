importScripts("./offline-files.js");
const {version, core, extras} = self.offlineFiles;
const scope = self.registration.scope;
const prefix = "neuroforge-arcade-" + scope + "-";
const cacheName = prefix + version;
const absolute = path => new URL(path, scope).href;
const index = absolute("index.html");
const saved = absolute(".offline-library-ready");
const allowed = new Set([...core, ...extras].map(absolute));
let download;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(core.map(file => new Request(absolute(file), {cache:"reload"})));
    // Keep the old working edition if a player’s saved library cannot be updated.
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName && await (await caches.open(key)).match(saved)) {
        await saveLibrary();
        break;
      }
    }
    // Activate only after the complete update has succeeded. Open games
    // continue running, and the next navigation sees the current routes.
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function copyLibrary() {
  const cache = await caches.open(cacheName);
  if (await cache.match(saved)) return;
  for (let i = 0; i < extras.length; i += 6) {
    await Promise.all(extras.slice(i, i + 6).map(async file => {
      const url = absolute(file);
      if (!await cache.match(url)) await cache.add(url);
    }));
  }
  await cache.put(saved, new Response(version));
}
function saveLibrary() {
  if (!download) download = copyLibrary().finally(() => { download = null; });
  return download;
}
self.addEventListener("message", event => {
  const port = event.ports[0];
  if (!port || !["SAVE_LIBRARY", "LIBRARY_STATUS"].includes(event.data)) return;
  event.waitUntil((async () => {
    try {
      if (event.data === "SAVE_LIBRARY") await saveLibrary();
      const cache = await caches.open(cacheName);
      port.postMessage(await cache.match(saved) ? "saved" : "available");
    } catch {
      port.postMessage("error");
    }
  })());
});
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const page = request.mode === "navigate" && [scope, index].includes(url.origin + url.pathname);
  const key = page ? index : url.href;
  if (!allowed.has(key) || request.headers.has("range")) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const hit = await cache.match(key);
    if (hit) return hit;
    const response = await fetch(request);
    if (response.ok && !response.redirected) {
      try { await cache.put(key, response.clone()); } catch { /* A full store still permits online play. */ }
    }
    return response;
  })());
});
