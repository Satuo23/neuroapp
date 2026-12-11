import test from "node:test";
import assert from "node:assert/strict";
import { flankerTrial } from "../assets/modules/flanker.js";

const context = {level:1, index:0, total:10, mode:"Standard"};
const widths = [3,5,5,7,7,9,9];
const exposures = [1450,1150,900,700,550,430,330];

test("Standard preserves all seven exposures, row widths, answer order and congruency", () => {
  for (const aligned of [true,false]) for (const right of [true,false]) {
    for (let level = 1; level <= 7; level++) {
      const flips = [right, aligned];
      const trial = flankerTrial({...context,level,memory:{}}, {coin:() => flips.shift() ?? true});
      const row = trial.flankerRow, middle = (row.length-1)/2;
      assert.equal(row.length,widths[level-1]);
      assert.deepEqual(trial.choices,["← Left","Right →"]);
      assert.equal(trial.answer,Number(right));
      assert.equal(row[middle],right ? "R" : "L");
      for (const n of [-1,1]) assert.equal(row[middle+n] === row[middle],aligned);
      assert.equal(trial.condition,aligned ? "Congruent" : "Incongruent");
      let ready = false, masked = false;
      const panel = {
        classList:{add(name) { assert.equal(name,"echo-masked"); masked = true; }},
        querySelector:() => ({setAttribute() {}}),
      };
      trial.setup({area:{querySelector:() => panel}, ready() { ready = true; },
        later(ms, callback) {
          assert.ok(ready);
          assert.equal(masked,false);
          assert.equal(ms,exposures[level-1]);
          callback();
        }});
      assert.ok(masked);
      assert.equal(trial.auto,undefined);
    }
  }
});

test("Interference shuffles seven opposing rows per run while practice teaches both cases", () => {
  const memory = {};
  let shuffles = 0;
  const random = {coin:() => false, shuffle(list) { shuffles++; return list.reverse(); }};
  const conditions = Array.from({length:10},(_,index) =>
    flankerTrial({...context,mode:"Interference",index,memory},random).condition);
  assert.equal(shuffles,1);
  assert.equal(conditions.filter(c=>c === "Incongruent").length,7);
  for (const [index,condition] of ["Congruent","Incongruent"].entries()) {
    const trial = flankerTrial({...context,mode:"Interference",practice:true,index,memory:{}},random);
    assert.equal(trial.condition,condition);
  }
  assert.equal(shuffles,1);
});

test("signal review supports historical results and replays only valid saved rows", async () => {
  globalThis.matchMedia = () => ({matches:false});
  globalThis.NeuroforgeAccounts = {user:null};
  const {flankerResult} = await import("../assets/modules/flanker-view.js");
  const session = {mode:"Standard", trials:[{correct:false,choice:"Right →",rt:408,condition:"Incongruent"}]};
  assert.doesNotMatch(flankerResult(session).detail,/data-echo-pick/);
  session.trials[0].flankerRow = 'L<script>';
  assert.doesNotMatch(flankerResult(session).detail,/<script>|data-echo-pick/);
  session.trials[0].flankerRow = "RLR";
  const {detail} = flankerResult(session);
  assert.match(detail,/data-echo-pick="0"/);
  assert.match(detail,/Centre left/);
  assert.match(detail,/408 ms/);
});

test("Compass covers every bearing, with seven conflicting rows and replayable answers", () => {
  const memory = {};
  const targets = new Set();
  let conflict = 0;
  for (let index = 0; index < 10; index++) {
    const trial = flankerTrial({...context,mode:"Compass",level:7,index,memory},
      {coin:()=>true,shuffle:items=>items.slice().reverse()});
    const centre = trial.flankerRow[4];
    targets.add(centre);
    assert.equal("LRUD"[trial.answer],centre);
    assert.equal(trial.choices.length,4);
    const different = trial.flankerRow[3] !== centre;
    assert.equal(different,trial.flankerRow[5] !== centre);
    assert.equal(different,trial.condition === "Incongruent");
    conflict += Number(different);
  }
  assert.equal(targets.size,4);
  assert.equal(conflict,7);
});
