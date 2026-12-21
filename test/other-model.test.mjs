import test from "node:test";
import assert from "node:assert/strict";
import {profileFor,simulate,reply} from "../assets/other/model.js";

const now=Date.parse("2026-12-21T10:00:00Z");
const run=(days,game,flags)=>({id:String(days),game,date:new Date(now-days*86400000).toISOString(),mode:"Classic",
  trials:flags.map((v,i)=>({correct:v,rt:200+i*50}))});
const history=[run(.5,20,[true,false,true,true,false]),run(4,16,[true,true,true,true,true]),run(12,20,[true,false,true])];

test("Dated profiles do not borrow future or undated evidence",()=>{
  const samples=[...history,history[0],{...run(33,2,[true]),practice:true},run(36,3,[null]),run(-1,16,[true])];
  const duel=[{correct:true,rt:135}];
  const p=key=>profileFor(samples,key,duel,now);
  assert.equal(p("current").n,14);
  assert.equal(p("day").n,8);
  assert.equal(p("week").n,3);
  assert.equal(p("month"),null);
  assert.equal(p("best").accuracy,1);
  assert.equal(p("current").regions[3].n,8);
  assert.equal(p("current").regions[4].accuracy,null);
  assert.equal(p("week").asOf,history[2].date);
});

test("Post-error hesitation uses comparable correct responses in a single run",()=>{
  const s=run(3,2,[true,false,true,true,false,true,true,false,true,true]);
  for(const [i,t] of s.trials.entries())t.rt=s.trials[i-1]?.correct===false?680:400;
  const p=profileFor([s],"current",[],now);
  assert.equal(p.hesitation,280);
  assert.equal(p.timed,7);
  assert.equal(p.rt,400);
  assert.match(reply("What changes after a mistake?",p,[s]),/280 ms/);
  assert.equal(profileFor(history,"current",[],now).hesitation,null);
});

test("Branches stay independent and demos never invent measured regions",()=>{
  const p=profileFor(history,"current",[],now),copy=structuredClone(p);
  const fast=simulate(p,"instinct"),exact=simulate(fast,"precision");
  assert.ok(fast.rt<p.rt&&exact.rt>p.rt);
  assert.ok(fast.accuracy<p.accuracy&&exact.accuracy>p.accuracy);
  assert.deepEqual(exact,simulate(p,"precision"));
  assert.deepEqual(p,copy);
  const demo=profileFor([]);
  assert.ok(demo.simulated&&demo.n===0&&demo.regions.every(r=>!r.n));
  assert.match(reply("What should I practise?",demo,[]),/demo/);
  assert.match(reply("How was Neural Scanner?",p,history),/60%/);
  assert.match(reply("Am I improving?",p,history),/67% to 60%/);
  assert.match(reply("Show my instinct timeline",p,history),/simulation/);
});
