import test from "node:test";
import assert from "node:assert/strict";
import {
  bearing, crosses, order, parallaxTrial, sees, solve, symbols,
} from "../assets/parallax/rules.js";

const tasks = ["Sightlines", "Orientation", "Last seen"];
const gates = [0, 1, 2];
function random(seed) {
  return () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 0x100000000;
  };
}

// Solve for the distances along the two segments independently of the
// orientation tests in crosses(). The wall and sight ray must meet internally.
function blocked([x,y], [a,b], [[u,v], [c,d]]) {
  const det = (a-x)*(d-v) - (b-y)*(c-u);
  if (det === 0) return false;
  const ray = ((u-x)*(d-v) - (v-y)*(c-u)) / det;
  const wall = ((u-x)*(b-y) - (v-y)*(a-x)) / det;
  return ray > 0 && ray < 1 && wall > 0 && wall < 1;
}

function view(board, scout) {
  const eye = board.eyes[scout], [x,y] = eye;
  const visible = [];
  for (const gate of gates) {
    const point = board.gates[gate];
    const clear = !board.walls.some(w => blocked(eye, point, w));
    assert.equal(sees(board, scout, gate), clear);
    if (!clear) continue;
    // Screen coordinates have positive y below the origin. Clockwise is right.
    const angle = Math.atan2(point[1]-y, point[0]-x) - Math.atan2(-y,-x);
    const offset = Math.atan2(Math.sin(angle), Math.cos(angle));
    assert.ok(Math.abs(offset) < Math.PI/2);
    assert.ok(Math.abs(bearing(eye, point) - offset) < 1e-10);
    assert.ok(visible.every(p => Math.abs(p.offset - offset) > 1e-6), "tied directions");
    visible.push({gate, offset});
  }
  const expected = visible.sort((a,b) => a.offset - b.offset).map(p => p.gate);
  assert.deepEqual(order(board, scout), expected);
  return expected;
}

function independentlySolve(board) {
  const {who, ask, kind, events} = board;
  assert.ok(who === 0 || who === 1);
  if (kind === 2) {
    const remembered = [null, null];
    let previous;
    for (const {gate, awake} of events) {
      assert.ok(gates.includes(gate));
      assert.notEqual(gate, previous);
      previous = gate;
      for (const scout of [0, 1]) {
        assert.equal(typeof awake[scout], "boolean");
        if (awake[scout]) remembered[scout] = gate;
      }
    }
    assert.ok(gates.includes(remembered[who]));
    if (board.pair) {
      assert.ok(gates.includes(remembered[1-who]));
      assert.notEqual(remembered[0], remembered[1]);
      assert.equal(solve({...board, who:1-who}), remembered[1-who]);
    }
    return remembered[who];
  }
  const mine = view(board, who);
  const other = view(board, 1-who);
  if (kind === 1) {
    assert.ok(mine.length >= 2);
    if (ask === "middle") assert.equal(mine.length, 3);
    return {left:mine[0], right:mine.at(-1), middle:mine[1]}[ask];
  }
  const candidates = {
    clear: mine, hidden: gates.filter(i => !mine.includes(i)),
    both: mine.filter(i => other.includes(i)), only: mine.filter(i => !other.includes(i)),
  }[ask];
  assert.equal(candidates.length, 1, "sightline puzzle must have one solution");
  return candidates[0];
}

function check(trial) {
  const {board} = trial;
  assert.equal(trial.condition, tasks[board.kind]);
  assert.deepEqual(trial.choices, symbols);
  assert.equal(new Set(trial.choices).size, 3);
  assert.ok(gates.includes(trial.answer));
  assert.equal(trial.answer, independentlySolve(board));
  // Rotate the geometry around the observatory, not just its display angle.
  const a = (board.angle + 137) * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  const rotate = ([x,y]) => [c*x-s*y, s*x+c*y];
  const transformed = {...board, angle:0, eyes:board.eyes.map(rotate),
    gates:board.gates.map(rotate), walls:board.walls.map(w => w.map(rotate))};
  delete transformed.answer;
  assert.equal(trial.answer, solve(transformed));
  assert.ok(trial.prompt && trial.hint && trial.explanation);
  assert.ok(!trial.input && !trial.selfRate && !trial.review);
}

test("only crossings between the scout and gate block a sightline", () => {
  const a = [0,0], b = [4,0];
  assert.equal(crosses(a,b,[[2,-1],[2,1]]), true);
  assert.equal(crosses(b,a,[[2,1],[2,-1]]), true);
  for (const wall of [
    [[-1,-1],[-1,1]], [[7,-1],[7,1]], [[2,1],[2,3]], [[0,2],[4,2]], [[2,0],[2,1]],
  ]) assert.equal(crosses(a,b,wall), false);
  const open = {kind:0, ask:"clear", who:0, eyes:[[0,4],[0,-4]], gates:[[-2,0],[0,0],[2,0]], walls:[]};
  assert.deepEqual(order(open,0), [0,1,2]);
  assert.deepEqual(order(open,1), [2,1,0]);
  assert.throws(() => solve(open));
  assert.throws(() => solve({...open, ask:"hidden"}));
});

test("a scout who wakes again updates their memory, including on a return trip", () => {
  const events = [
    {gate:0, awake:[true,true]}, {gate:2, awake:[false,true]},
    {gate:1, awake:[true,false]}, {gate:0, awake:[false,true]},
  ];
  assert.equal(solve({kind:2, who:0, events}), 1);
  assert.equal(solve({kind:2, who:1, events}), 0);
});

test("scored puzzles have a unique, independently reproducible answer across all seven levels", () => {
  const rng = random(0x951ac87);
  const asked = new Set(), watchedEnd = new Set();
  for (let level = 1; level <= 7; level++) {
    const answers = tasks.map(() => new Set());
    for (let run = 0; run < 64; run++) {
      const memory = {};
      for (let index = 0; index < 12; index++) {
        const trial = parallaxTrial({index, level, memory}, rng);
        const {kind, ask, who, events} = trial.board;
        assert.equal(kind, index % 3);
        check(trial);
        answers[kind].add(trial.answer);
        if (kind === 2) watchedEnd.add(events.at(-1).awake[who]);
        else asked.add(ask);
      }
    }
    for (const found of answers) assert.deepEqual(found, new Set(gates));
  }
  assert.deepEqual(asked, new Set(["clear","hidden","both","only","left","middle","right"]));
  assert.deepEqual(watchedEnd, new Set([true,false]));
});

test("practice and scored rounds resume without rerolling choices, perspective or landings", () => {
  for (const practice of [true, false]) {
    const rng = random(0x719bbd), memory = {};
    const rounds = Array.from({length:practice ? 3 : 12}, (_,index) => {
      const trial = parallaxTrial({index, level:1+index%7, practice, memory}, rng);
      assert.equal(trial.condition, tasks[index%3]);
      check(trial);
      return structuredClone(trial);
    });
    const saved = structuredClone(memory);
    rounds.forEach((trial,index) => {
      const resumed = parallaxTrial({index, practice, memory:saved}, () => assert.fail("rerolled on resume"));
      assert.deepEqual(resumed, trial);
    });
  }
});

test("rapid rotations, reset, dragging and reduced motion use consistent scout bearings",async t=>{
  let reduced=false,frame=0;
  const frames=new Map();
  const controller=new AbortController();
  globalThis.matchMedia=()=>({matches:reduced});
  globalThis.NeuroforgeAccounts={user:null};
  globalThis.document=new EventTarget();
  globalThis.requestAnimationFrame=fn=>{frames.set(++frame,fn);return frame};
  globalThis.cancelAnimationFrame=id=>frames.delete(id);
  t.after(()=>{
    controller.abort();
    for(const name of ["matchMedia","NeuroforgeAccounts","document","requestAnimationFrame","cancelAnimationFrame"])delete globalThis[name];
  });
  const {connect}=await import("../assets/parallax/view.js");
  const trial=parallaxTrial({index:1,memory:{}},random(82432));
  let angle;
  const dial={setAttribute(_,value){angle=Number(value.slice(7,-1))}};
  const map=Object.assign(new EventTarget(),{
    querySelector:key=>key===".px-dial"?dial:{},querySelectorAll:()=>[],
    getBoundingClientRect:()=>({width:300}),hasPointerCapture:()=>true
  });
  const right={dataset:{turn:"1"}},reset={};
  const area={querySelector:key=>key===".px-map"?map:key==="[data-reset]"?reset:{},querySelectorAll:()=>[right]};
  const settle=()=>{
    for(const paint of frames.values())paint(performance.now()+600);
    frames.clear();
  };
  connect({signal:controller.signal,area,alive:()=>true,ready(){}},trial);
  const initial=angle;
  right.onclick();right.onclick();
  settle();
  assert.equal(angle,initial+90);
  reset.onclick();settle();
  assert.equal(angle,initial);
  right.onclick();
  for(const [type,x] of [["pointerdown",15],["pointermove",35],["pointerup",35]]){
    const event=Object.assign(new Event(type),{pointerId:33,isPrimary:true,button:0,clientX:x});
    (type==="pointerup"?document:map).dispatchEvent(event);
  }
  assert.equal(angle,initial+20);
  reduced=true;
  right.onclick();
  assert.equal(angle,initial+65);
  assert.equal(frames.size,0);
});
