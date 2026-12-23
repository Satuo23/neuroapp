import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
async function filesUnder(directory) {
  const files = [];
  for (const entry of await readdir(path.join(root, directory), { withFileTypes: true })) {
    const name = path.posix.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await filesUnder(name));
    else if (entry.isFile()) files.push(name);
  }
  return files;
}

const files = ["index.html", "manifest.webmanifest", ...await filesUnder("credits"), ...await filesUnder("assets")].sort();
const homeArt = new Set([
  "assets/raceway/silver.webp",
  "assets/arcade/mark.svg",
  "assets/arcade/wordmark.svg",
]);
const homeScripts = new Set([
  "omega/catalog","accounts", "feedback", "install", "media-map", "progress", "start", "workspace",
  "modules/multiplayer","modules/multiplayer-rooms","rift/channel","modules/frontier-state","modules/frontier","modules/fleet","modules/hangar","modules/victory","modules/campaign","modules/cases","modules/universe","modules/membership","modules/entitlements",
  "modules/trends", "modules/career", "modules/pilot", "modules/races", "modules/race-view",
  "modules/app", "modules/stages", "modules/data", "modules/game-art", "modules/game-frame", "modules/icons", "modules/metrics", "modules/sound",
].map(name => `assets/${name}.js`));
// Game-specific styles can be saved with the offline games rather than on first visit.
const core = files.filter(file => (/\.(html|css|woff2|webmanifest)$/.test(file) && !file.startsWith("assets/account/") && !file.startsWith("assets/other/") && !file.startsWith("assets/omega/") && !file.startsWith("assets/alien/") && !file.startsWith("assets/mimic/") && !file.startsWith("assets/draw/") && !file.startsWith("assets/planet/") && !file.startsWith("assets/hangar/") && !file.startsWith("assets/missions/") && !file.startsWith("assets/observer/") && !file.startsWith("assets/parallax/") && !file.startsWith("assets/expeditions/") && !file.startsWith("assets/raceway/") && !file.startsWith("assets/fluency/") && !file.startsWith("assets/heist/") && !file.startsWith("assets/sunfall/") && !file.startsWith("assets/mine/") && !file.startsWith("assets/skyspell/") && !file.startsWith("assets/rift/") && !file.startsWith("assets/flanker/") && !["assets/cargo-inspector.css","assets/night-watch.css","assets/lexical-reactor.css","assets/specials.css","assets/apex.css","assets/odyssey.css"].includes(file)) || homeScripts.has(file) ||
  /^assets\/arcade\/icon-/.test(file) || homeArt.has(file));
const digest = createHash("sha256").update(await readFile(path.join(root, "sw.js")));
for (const file of files) digest.update(file).update(await readFile(path.join(root, file)));
const coreSet = new Set(core);
const manifest = { version: digest.digest("hex").slice(0, 16), core, extras: files.filter(file => !coreSet.has(file)) };
const output = "self.offlineFiles = " + JSON.stringify(manifest, null, 2) + ";\n";
const target = path.join(root, "offline-files.js");
if (process.argv.includes("--check")) {
  if (await readFile(target, "utf8") !== output) throw Error("Refresh the offline manifest with node scripts/update-offline.mjs");
} else {
  await writeFile(target, output);
}
