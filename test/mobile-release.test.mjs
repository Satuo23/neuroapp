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
