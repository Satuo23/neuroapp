import test from "node:test";
import assert from "node:assert/strict";
import {flight,judge} from "../assets/other/fusion.js";

test("Fusion gates can always be solved from the marked shape and the notes",()=>{
  for(const accuracy of [0,.65,.99]){
    const gates=flight({n:12,accuracy},()=>.44);
    assert.equal(gates.length,7);
    assert.equal(gates[0].interference,false);
    assert.ok(gates.some(g=>g.interference&&g.call===g.tone));
    assert.equal(gates.filter(g=>g.call!==g.tone).length,accuracy>=.81?2:3);
    for(const g of gates){
      if(!g.interference)assert.equal(g.call,g.tone);
      const right=g.frames[g.lock]*2+g.tone;
      const answers=[0,1,2,3].map(choice=>judge(g,choice));
      assert.equal(answers.filter(a=>a.correct).length,1);
      assert.equal(answers[right].correct,true);
      assert.equal(answers[right].trusted,g.call===g.tone);
      assert.ok(answers.every(a=>a.answer===right));
    }
  }
});

test("A demo flight still has both pitch orders and both shapes",()=>{
  const route=flight({n:0});
  assert.equal(new Set(route.map(g=>g.tone)).size,2);
  assert.equal(new Set(route.map(g=>g.frames[g.lock])).size,2);
  assert.match(judge({lock:1,frames:[0,1],tone:1,call:0},3).detail,/Good override/);
});
