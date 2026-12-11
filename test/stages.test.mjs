import assert from "node:assert/strict";
import { test } from "node:test";
import { stat } from "node:fs/promises";

globalThis.NeuroforgeAccounts = {user:null};
globalThis.matchMedia = () => ({matches:false});
const {buildTrial} = await import("../assets/modules/trials.js");
const {stageStyle} = await import("../assets/modules/stages.js");

test("each game scene resolves relative to the stage stylesheet", async () => {
  const sheet = new URL("../assets/stages.css", import.meta.url);
  const urls = new Set();
  for (let id=1; id<=42; id++) {
    const path = stageStyle(id).match(/url\(([^)]+)\)/)[1];
    urls.add(new URL(path, sheet).href);
  }
  assert.ok(urls.size >= 17);
  for (const url of urls) assert.ok((await stat(new URL(url))).isFile());
});

test("comparison and arithmetic modes respect the selected response window", () => {
  for (const mode of ["Comparison","Addition","Subtraction","Multiplication","Division","Mixed"]) {
    for (const deadline of [0,4,8]) {
      const trial = buildTrial({id:22, mode, level:1, index:0, total:10, memory:{}, opt:{deadline, numberLevel:1}});
      assert.equal(trial.windowSeconds, deadline || undefined);
      assert.equal(trial.auto, deadline*1000 || undefined);
      assert.equal(new Set(trial.choices).size,trial.choices.length);
      assert.ok(trial.choices[trial.answer]);
      if (mode === "Comparison") {
        const [,left,right] = trial.stim.match(/<b>(\d+)\s+(\d+)<\/b>/);
        assert.equal(trial.choices[trial.answer], Number(left)>Number(right) ? "Left" : "Right");
      }
    }
  }
});

test("Neural Scanner deals six different targets and marks only patterns in the stream", () => {
  const memory = {}, targets = new Set();
  for (let index=0; index<6; index++) {
    const trial = buildTrial({id:20, mode:"Standard", level:2, index, memory});
    const target = trial.prompt.split("pattern ")[1];
    targets.add(target);
    const stream = [];
    let elapsed = 0, ready = false;
    trial.setup({
      later(delay, fn) { elapsed=delay; fn(); },
      stim(markup) { stream.push([...markup.matchAll(/<span>(.)<\/span>/g)].map(m=>m[1]).join(" ")); },
      prompt(text) { assert.ok(text.includes(target)); },
      ready() { ready=true; }
    });
    assert.ok(ready);
    assert.equal(elapsed,6*(650-2*40));
    assert.equal(stream.pop(),"?");
    assert.equal(stream.length,6);
    assert.equal(stream.filter(p=>p===target).length,trial.answer===0 ? 1 : 0);
  }
  assert.equal(targets.size,6);
});

test("Argument Architect presents ten different situations per session", () => {
  const memory = {}, prompts = new Set();
  for (let index=0; index<10; index++) {
    const trial = buildTrial({id:38, memory, index});
    assert.equal(trial.choices.length,3);
    assert.ok(trial.choices[trial.answer]);
    prompts.add(trial.stim);
  }
  assert.equal(prompts.size,10);
});
