const PREFIX = "neuroforge-arcade-" + self.registration.scope + "-";
const CACHE = PREFIX + "37b8aa362a19";
const FILES = [
  "./index.html",
  "./manifest.webmanifest",
  "./assets/accounts.js",
  "./assets/lexical-reactor.js",
  "./assets/lexical-reactor.css",
  "./assets/reactor-chamber.webp",
  "./assets/night-edition.js",
  "./assets/night-edition.css",
  "./assets/night-newsroom.webp",
  "./assets/arcade/cube-wide.png",
  "./assets/arcade/cube.png",
  "./assets/arcade/forge-pixel.ttf",
  "./assets/arcade/glyph.png",
  "./assets/arcade/icon-180.png",
  "./assets/arcade/icon-192.png",
  "./assets/arcade/icon-32.png",
  "./assets/arcade/icon-512.png",
  "./assets/arcade/lightspeed.png",
  "./assets/arcade/orbit.png",
  "./assets/arcade/prism.png",
  "./assets/arcade/radar-wide.png",
  "./assets/arcade/radar.png",
  "./assets/arcade/wave.png",
  "./assets/arcade.css",
  "./assets/attention-next.css",
  "./assets/attention-season.css",
  "./assets/holo-field.svg",
  "./assets/holo-mesh.svg",
  "./assets/holographic.css",
  "./assets/install.js",
  "./assets/motion/exhaust.png",
  "./assets/motion/fulcrum.png",
  "./assets/motion/launch-canyon.png",
  "./assets/motion/lever.png",
  "./assets/motion/orbit-dome.png",
  "./assets/motion/pan.png",
  "./assets/motion/shuttle.png",
  "./assets/motion-games.css",
  "./assets/neural-atlas.svg",
  "./assets/playfields/archive-compact.png",
  "./assets/playfields/archive.png",
  "./assets/playfields/beam.png",
  "./assets/playfields/cipher.png",
  "./assets/playfields/docks-compact.png",
  "./assets/playfields/docks.png",
  "./assets/playfields/hit.png",
  "./assets/playfields/lake-compact.png",
  "./assets/playfields/lake.png",
  "./assets/playfields/orb-selected.png",
  "./assets/playfields/orb.png",
  "./assets/playfields/outpost-compact.png",
  "./assets/playfields/outpost.png",
  "./assets/playfields/peripheral-sky.png",
  "./assets/playfields/quarry-compact.png",
  "./assets/playfields/quarry.png",
  "./assets/playfields/retry.png",
  "./assets/playfields/studio-compact.png",
  "./assets/playfields/studio.png",
  "./assets/playfields/tape.png",
  "./assets/playfields/token-circle.png",
  "./assets/playfields/token-diamond.png",
  "./assets/playfields/token-square.png",
  "./assets/playfields/token-triangle.png",
  "./assets/playfields.css",
  "./assets/progress.js",
  "./assets/training.css",
  "./assets/ultra/game-10.svg",
  "./assets/ultra/game-11.svg",
  "./assets/ultra/game-12.svg",
  "./assets/ultra/game-13.svg",
  "./assets/ultra/game-14.svg",
  "./assets/ultra/game-15.svg",
  "./assets/ultra/game-16.svg",
  "./assets/ultra/game-17.svg",
  "./assets/ultra/game-18.svg",
  "./assets/ultra/game-19.svg",
  "./assets/ultra/game-20.svg",
  "./assets/ultra/game-21.svg",
  "./assets/ultra/game-22.svg",
  "./assets/ultra/game-23.svg",
  "./assets/ultra/game-24.svg",
  "./assets/ultra/game-25.svg",
  "./assets/ultra/game-26.svg",
  "./assets/ultra/game-27.svg",
  "./assets/ultra/game-28.svg",
  "./assets/ultra/game-29.svg",
  "./assets/ultra/game-30.svg",
  "./assets/ultra/game-31.svg",
  "./assets/ultra/game-32.svg",
  "./assets/ultra/game-33.svg",
  "./assets/ultra/game-34.svg",
  "./assets/ultra/game-35.svg",
  "./assets/ultra/game-36.svg",
  "./assets/ultra/game-37.svg",
  "./assets/ultra/game-38.svg",
  "./assets/ultra/game-39.svg",
  "./assets/ultra/game-40.svg",
  "./assets/ultra/game-41.svg",
  "./assets/ultra/game-42.svg",
  "./assets/ultra/game-7.svg",
  "./assets/ultra/game-8.svg",
  "./assets/ultra/game-9.svg",
  "./assets/ultra/hero.svg",
  "./assets/ultra/lab-0.svg",
  "./assets/ultra/lab-1.svg",
  "./assets/ultra/lab-2.svg",
  "./assets/ultra/lab-3.svg",
  "./assets/ultra/lab-4.svg",
  "./assets/ultra.css",
  "./assets/unified.css",
  "./assets/voice-bank.js",
  "./assets/workspace.css",
  "./assets/workspace.js"
];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)));
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || !event.request.url.startsWith(self.registration.scope)) return;
  if (event.request.url.startsWith(self.registration.scope+"api/")) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const url = new URL(event.request.url);
    const root = self.registration.scope;
    if (event.request.mode === "navigate" && (url.origin+url.pathname === root || url.origin+url.pathname === root+"index.html")) {
      return await cache.match(root+"index.html") || fetch(event.request);
    }
    return await cache.match(event.request) || fetch(event.request);
  })());
});
