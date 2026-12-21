import {test} from "node:test";
import assert from "node:assert/strict";
import {mission,hunt,recording} from "../assets/omega/hunter.js";

const rng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const energy=(samples,start=0,end=samples.length)=>{
  let sum=0;
  for(let n=start;n<end;n++)sum+=samples[n]**2;
  return sum;
};

test("The Invisible Hunter has five solvable stages and no impossible paths",()=>{
  assert.equal(mission.levels.length,5);
  const random=rng(289);
  for(let level=1;level<=5;level++){
    const answers=new Set();
    for(let n=0;n<90;n++){
      const h=hunt(level,random);
      assert.ok(h.choices[h.correct]);
      assert.ok(h.line.length<=170);
      answers.add(h.correct);
      const [a,b]=h.events.map(e=>e.lane);
      if(level===1)assert.equal(a,b);
      if(level<=3)assert.equal(a,h.answer);
      if(level===3)assert.equal(h.far,h.correct>=2);
      if(level===4){
        assert.equal(Math.abs(a-b),1);
        assert.equal(h.answer,b===1?2-a:1);
      }
      if(level===5)assert.equal(new Set([a,b,h.answer]).size,3);
    }
    assert.equal(answers.size,[2,3,4,3,3][level-1]);
  }
});

test("The Invisible Hunter places the synthesized clue in the chosen lane and preserves replay",()=>{
  const rate=16000;
  for(const [lane,value] of [[0,.14],[1,.4],[2,.89]]){
    const clue=hunt(2,()=>value);
    const samples=recording(clue,rate,32);
    assert.deepEqual(samples,recording(clue,rate,32));
    const [L,R]=samples.map(ch=>energy(ch));
    assert.ok(L>0&&R>0);
    if(lane===0)assert.ok(L>R*25);
    if(lane===1)assert.equal(L,R);
    if(lane===2)assert.ok(R>L*25);
    assert.ok(samples.every(ch=>ch.every(v=>Math.abs(v)<1)));
  }
});

test("The Invisible Hunter keeps the echo window the same duration for near and far steps",()=>{
  const rate=16000;
  const [close,distant]=[.67,.2].map(p=>{
    const h=hunt(3,()=>p);return recording(h,rate,3)[h.answer/2];
  });
  assert.equal(close.length,distant.length);
  assert.equal(energy(close,rate*.68),0);
  const regions=[0,.34,.68].map(s=>energy(distant,Math.round(s*rate),Math.round((s+.28)*rate)));
  assert.ok(regions[0]>regions[1]&&regions[1]>regions[2]&&regions[2]>0);
});
