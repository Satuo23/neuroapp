import test from "node:test";
import assert from "node:assert/strict";
import {readFile, stat} from "node:fs/promises";
import {runInNewContext} from "node:vm";
import {grammarSentences, claritySentences, translations} from "../assets/modules/content.js";

globalThis.NeuroforgeAccounts = {user: null};
globalThis.matchMedia = () => ({matches: false});
const {buildTrial} = await import("../assets/modules/trials.js");

test("the first-visit offline shell stays within 1 MB and defers audio and game code", async () => {
  const root = new URL("../", import.meta.url);
  const self = {};
  runInNewContext(await readFile(new URL("offline-files.js", root), "utf8"), {self});
  const {core, extras} = self.offlineFiles;
  assert.ok((await stat(new URL("index.html", root))).size < 12_000);
  assert.ok(!core.some(path => path.endsWith(".mp3") || /\/(engine|trials|voice-bank)\.js$/.test(path)));
  assert.ok(extras.includes("assets/modules/trials.js"));
  assert.ok(core.includes("assets/raceway/silver.webp"));
  for (const asset of ["navigation.css","media/instrument-serif.woff2","arcade/mark.svg"])
    assert.ok(core.includes("assets/"+asset),asset);
  assert.ok(core.includes("assets/lab-home.css") && core.includes("assets/game-cards.css"));
  assert.ok(!core.some(path => /holo-(mesh|field)\.svg$/.test(path)));
  const sizes = await Promise.all(core.map(async path => (await stat(new URL(path, root))).size));
  assert.ok(sizes.reduce((sum, size) => sum + size, 0) < 1_000_000);
});

test("Cereora keeps the original install identity and caches the current launcher icons", async () => {
  const root = new URL("../", import.meta.url);
  const read = name => readFile(new URL(name, root), "utf8");
  const manifest = JSON.parse(await read("manifest.webmanifest"));
  assert.equal(manifest.id, "./");
  assert.equal(manifest.start_url, "./index.html#/home");
  assert.equal(manifest.name, "Cereora");
  assert.equal(manifest.short_name, "Cereora");
  assert.ok(manifest.icons.some(icon => icon.purpose === "maskable" && icon.sizes === "512x512"));
  const self = {};
  runInNewContext(await read("offline-files.js"), {self});
  const {core} = self.offlineFiles;
  assert.ok(core.includes("assets/arcade/wordmark.svg"));
  assert.ok(!core.includes("assets/arcade/cereora-share.png"));
  const html = await read("index.html");
  const icons = Array.from(html.matchAll(/<link rel="(?:apple-touch-icon|icon)"[^>]*sizes="([^"]+)" href="([^"]+)"/g),
    ([,sizes,src]) => ({sizes,src}));
  assert.deepEqual(icons.map(i => i.sizes).sort(), ["16x16", "180x180", "32x32"]);
  for (const {src,sizes} of [...manifest.icons, ...icons]) {
    assert.ok(core.includes(src.replace(/^\.\//, "")), src);
    const png = await readFile(new URL(src, root));
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), sizes);
  }
});

test("translation draws every pair once per deck in either direction", () => {
  for (const [mode, from, to] of [["Turkish → English",0,1],["English → Turkish",1,0]]) {
    const memory = {}, seen = new Set();
    for (let index = 0; index < translations.length; index++) {
      const trial = buildTrial({id:35, mode, memory, index});
      const pair = translations.find(row => trial.stim.includes(row[from]));
      assert.ok(pair);
      assert.ok(trial.review.includes(pair[to]));
      assert.ok(!seen.has(pair));
      seen.add(pair);
    }
  }
});
test("each sentence mode uses its own complete deck without repetition", () => {
  for (const [mode, bank] of [["Grammar",grammarSentences],["Clarity",claritySentences],["Reconstruction",[...grammarSentences,...claritySentences]]]) {
    const memory = {}, seen = new Set();
    for (let index = 0; index < bank.length; index++) {
      const trial = buildTrial({id:34, mode, memory, index});
      const correct = mode === "Reconstruction" ? trial.explanation : trial.choices[trial.answer];
      const row = bank.find(([answer]) => answer === correct);
      assert.ok(row);
      if (mode !== "Reconstruction") assert.deepEqual(new Set(trial.choices), new Set(row));
      assert.ok(!seen.has(correct));
      seen.add(correct);
    }
  }
});
