import test from "node:test";
import assert from "node:assert/strict";
import {cargoInspection} from "../assets/cargo-inspector.js";
import {nightWatch} from "../assets/night-watch.js";

globalThis.matchMedia = () => ({matches:false});
globalThis.NeuroforgeAccounts = {user:null};
const {buildTrial} = await import("../assets/modules/trials.js");
const syms = ["◇", "○", "△", "□", "+", "×", "≋", "⊙"];
const pick = items => items[0];

test("every cargo mode keeps its alphabet, length, answer order and single-symbol mismatch", () => {
  for (const [mode, alphabet] of [["Letters","ABCEFHJK"],["Numbers","12346789"],["Symbols",syms]]) {
    for (let level = 1; level <= 7; level++) {
      for (const match of [true,false]) {
        const trial = cargoInspection({mode,level,index:0,total:10,memory:{}}, {
          syms,pick,ri:(_,end)=>end,coin:()=>match,
        });
        const codes = [...trial.stim.matchAll(/aria-label="(?:Manifest|Arrival): ([^"]+)"/g)].map(m => m[1].split(" "));
        const length = Math.min(9,level+3);
        assert.equal(codes.length,2);
        for (const code of codes) {
          assert.equal(code.length,length);
          assert.ok(code.every(char=>alphabet.includes(char)));
        }
        const differences = codes[0].flatMap((char,i)=>char === codes[1][i] ? [] : [i]);
        assert.deepEqual(differences,match ? [] : [length-1]);
        assert.deepEqual(trial.choices,["Same","Different"]);
        assert.equal(trial.answer,match ? 0 : 1);
        assert.equal(trial.size,length + " characters");
      }
    }
  }
});

test("Final Rush occurs only for the final three scored inspections", () => {
  for (const practice of [false,true]) for(let index = 0; index < 10; index++) {
    const trial = buildTrial({id:19,mode:"Letters",level:3,index,total:10,practice,memory:{}});
    assert.equal(trial.stim.includes("Final Rush"),!practice && index >= 7);
  }
});

test("night watch preserves target schedule, practice signals, distractors and response windows", t => {
  const random = t.mock.method(Math,"random",()=>0.1);
  for (const probability of [0.0999,0.1,0.9]) {
    random.mock.mockImplementation(()=>probability);
    for (let index = 0; index < 30; index++) for (const practice of [false,true]) {
      const level = index % 7 + 1;
      const trial = nightWatch({index,level,total:30,practice,memory:{}}, {
        pick(items) { assert.equal(items.join(""),"ABCEFHJKMNRSTV"); return items.at(-1); },
        ri(low,high) { assert.deepEqual([low,high],[160,650]); return 650; },
      });
      const target = practice ? index === 0 : index % 5 === 1 || probability < .1;
      assert.equal(trial.target,target);
      assert.equal(trial.answer,target ? 0 : -1);
      assert.equal(trial.condition,target ? "Go signal" : "Withhold");
      assert.equal(trial.auto,1750-level*75);
      const text = {data:"+"};
      let callback, ready=false;
      trial.setup({area:{querySelector:()=>({firstChild:text})},
        later(delay,fn) {assert.equal(delay,650);callback=fn;},
        ready() {ready=true;assert.equal(text.data,target ? "X" : "V");}});
      assert.equal(text.data,"+");
      assert.equal(ready,false);
      callback();
      assert.equal(ready,true);
    }
  }
});

test("Zoom has a separate focus label and a plain instruction for each scope", t => {
  for (const value of [0.1,0.9]) {
    const rng=t.mock.method(Math,"random",()=>value);
    const trial=buildTrial({id:10,level:1,index:0,total:10,memory:{}});
    assert.match(trial.prompt,/^Identify the (large letter|small letters)$/);
    assert.equal(trial.focusBadge.label,trial.prompt.endsWith("letters") ? "Focus · Local elements" : "Focus · Global shape");
    rng.mock.restore();
  }
});

test("Focus Endurance still uses its original board and duration at every level", () => {
  for(let level=1;level<=7;level++) {
    const trial=buildTrial({id:9,level,index:1,total:99999,practice:false,memory:{}});
    assert.equal(trial.auto,1450-(level-1)*65);
    assert.match(trial.stim,/watch-display idle/);
    assert.equal(trial.showControlsBeforeSignal,undefined);
    assert.equal(trial.reveal,undefined);
  }
});
