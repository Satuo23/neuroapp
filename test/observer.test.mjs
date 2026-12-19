import test from "node:test";
import assert from "node:assert/strict";
import { observerTrial, pose } from "../assets/observer/rules.js";

const rules = ["Hold", "Widen", "Switch", "Return"];
const epsilon = 1e-8;
function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

// Derive the target from what was shown, without reading a stored answer.
function follow(condition, { events, n, moves }) {
  const shown = events.map(event => event.fish);
  assert.ok(shown.every(fish => Number.isInteger(fish) && fish >= 0 && fish < n));
  assert.ok(events.every(({at}) => Number.isInteger(at) && at >= 0 && at < moves.length));
  if (condition === "Hold") {
    assert.equal(shown.length, 1);
    assert.equal(events[0].mark, "star");
    return shown[0];
  }
  if (condition === "Widen") {
    assert.ok(events.every(({mark}) => mark === "ripple"));
    const counts = Array(n).fill(0);
    for (const fish of shown) counts[fish]++;
    assert.equal(counts.filter(count => count === 2).length, 1);
    assert.equal(counts.filter(count => count === 1).length, n - 1);
    const target = counts.indexOf(2);
    assert.ok(shown.lastIndexOf(target) - shown.indexOf(target) >= 2);
    return target;
  }
  assert.deepEqual(events.map(e => e.mark), ["star", "diamond"]);
  assert.ok(events[1].at > events[0].at, "the koi swim before the second cue");
  assert.notEqual(shown[0], shown[1]);
  return condition === "Switch" ? shown[1] : shown[0];
}

function grid(n) {
  const width = n / 2;
  return Array.from({ length:n }, (_, i) => [i % width, Math.floor(i / width)]);
}

function samePoint([x,y], [u,v]) {
  return Math.abs(x - u) < epsilon && Math.abs(y - v) < epsilon;
}

function check(trial, index) {
  const { condition, choices, answer, board } = trial;
  assert.equal(condition, rules[index % 4]);
  assert.ok([4,6].includes(board.n));
  assert.equal(choices.length, board.n);
  assert.equal(new Set(choices).size, board.n);
  assert.ok(trial.prompt && trial.hint && trial.question && trial.explanation);
  assert.ok(!trial.input && !trial.selfRate && !trial.review);
  const fish = follow(condition, board);
  // Compare the physical stopping places with the selectable slots, catching
  // swapped indices even if the stored slots and answer share the same bug.
  const points = grid(board.n);
  assert.ok(board.moves.length > 0);
  const end = pose(board, board.moves.length - 1, 1);
  const places = end.map(p => points.findIndex(q => samePoint(p, q)));
  assert.deepEqual([...places].sort(), points.map((_,i) => i));
  assert.deepEqual(places, board.slots);
  assert.equal(answer, places[fish]);
  if (condition === "Switch" || condition === "Return") {
    const other = board.events.find(event => event.fish !== fish);
    assert.equal(trial.lure, places[other.fish]);
    assert.notEqual(trial.lure, answer);
  } else {
    assert.equal(trial.lure, -1);
  }
}

test("all four cues lead to one correct fish and cover the available answer positions", () => {
  const rng = seeded(0x75e5a518);
  const positions = new Map();
  for (let level = 1; level <= 7; level++) {
    for (let run = 0; run < 24; run++) {
      const memory = {};
      for (let index = 0; index < 16; index++) {
        const trial = observerTrial({ index, level, memory, practice:false }, rng);
        check(trial, index);
        const key = trial.condition + trial.board.n;
        if (!positions.has(key)) positions.set(key, new Set());
        positions.get(key).add(trial.answer);
      }
    }
  }
  for (const rule of rules) {
    for (const n of [4,6]) {
      assert.equal(positions.get(rule + n)?.size, n, rule + " with " + n + " fish");
    }
  }
});

test("the repeated ripple is not predictable from the last cue and practice has a gentler pace", () => {
  const rng = seeded(0x58082c41);
  const outcomes = new Set();
  for (let run = 0; run < 64; run++) {
    const { board } = observerTrial({ index:1, level:1, memory:{} }, rng);
    const fish = follow("Widen", board);
    outcomes.add(fish === board.events.at(-1).fish);
  }
  assert.deepEqual(outcomes, new Set([true,false]));
  for (let index = 0; index < 4; index++) {
    const get = (level, practice) => observerTrial({ level, practice, index, memory:{} }, rng).board;
    const tutorial = get(7, true), initial = get(1, false), advanced = get(7, false);
    for (const key of ["beatMs", "pulseMs"]) {
      assert.ok(tutorial[key] >= initial[key]);
      assert.ok(initial[key] > advanced[key] && advanced[key] > 0);
    }
  }
});

test("fish remain distinct inside the pond and follow continuous tracks across beats", () => {
  const rng = seeded(0x390eff81);
  let beats = 0;
  for (let level = 1; level <= 7; level++) {
    const memory = {};
    for (let index = 0; index < 16; index++) {
      const { board } = observerTrial({ index, level, memory, practice:false }, rng);
      let last = grid(board.n);
      for (let beat = 0; beat < board.moves.length; beat++) {
        beats++;
        for (let frame = 0; frame <= 32; frame++) {
          const points = pose(board, beat, frame / 32);
          assert.equal(points.length, board.n);
          for (let i = 0; i < board.n; i++) {
            const [x,y] = points[i];
            assert.ok(x >= -0.5 - epsilon && x <= board.n / 2 - 0.5 + epsilon);
            assert.ok(y >= -0.5 - epsilon && y <= 1.5 + epsilon);
            if (!frame) assert.ok(samePoint(points[i], last[i]), "jump between beats");
            for (let j = 0; j < i; j++) {
              const [u,v] = points[j];
              assert.ok(Math.hypot(x - u, y - v) >= 0.56 - epsilon, "overlapping koi");
            }
          }
          last = points;
        }
      }
    }
  }
  assert.ok(beats > 0);
});

test("practice covers every cue and resuming either mode preserves the swim and its answer", () => {
  for (const practice of [true,false]) {
    const memory = {}, rng = seeded(0xdc38bc61);
    for (let index = 0; index < (practice ? 4 : 16); index++) {
      const context = { index, level:1 + index % 7, practice, memory };
      const trial = observerTrial(context, rng);
      check(trial, index);
      const resumed = observerTrial(structuredClone(context), () => assert.fail("rerolled on resume"));
      assert.deepEqual(resumed.board, trial.board);
      assert.equal(resumed.answer, trial.answer);
      assert.deepEqual(resumed.choices, trial.choices);
      assert.equal(resumed.prompt, trial.prompt);
    }
  }
});

test("a height change as controls reflow cannot transpose koi between slots", async t => {
  globalThis.NeuroforgeAccounts={user:null};
  globalThis.matchMedia=()=>({matches:false});
  const {connect}=await import("../assets/observer/view.js");
  const controller=new AbortController();
  globalThis.window=new EventTarget();
  globalThis.cancelAnimationFrame=()=>{};
  t.after(()=>{
    controller.abort();
    delete globalThis.window;
    delete globalThis.cancelAnimationFrame;
    delete globalThis.NeuroforgeAccounts;
    delete globalThis.matchMedia;
  });
  let height=392;
  const width=360;
  const trial=observerTrial({index:8,memory:{}},seeded(6413));
  const nodes=trial.board.slots.map(()=>({style:{},querySelector:()=>({style:{}})}));
  const water={
    querySelectorAll:()=>nodes,
    getBoundingClientRect:()=>({width,height}),
    style:{setProperty(){}}
  };
  const area={
    classList:{contains:()=>false},
    querySelector:key=>key===".so-water"?water:{querySelector:()=>({focus(){}})}
  };
  const positions=()=>nodes.map(({style})=>{
    const [,x,y]=style.transform.match(/translate3d\(([^p]+)px,([^p]+)px/);
    return [x/width,y/height];
  });
  connect({area,signal:controller.signal},trial);
  const before=positions();
  assert.equal(new Set(before.map(([x])=>x)).size,2);
  height=365;
  window.dispatchEvent(new Event("resize"));
  positions().forEach((position,i)=>assert.ok(samePoint(position,before[i]),
    "the same fish must stay in each relative position when prompt height changes"));
});
