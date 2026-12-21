import test from "node:test";
import assert from "node:assert/strict";
import {mission,pattern,decode,evaluate,round} from "../assets/omega/split.js";
import {sequence} from "../assets/omega/records.js";

test("Split Consciousness can resume a seeded trial and grades both clocks independently",()=>{
  const rules=new Set();
  for(let stage=1;stage<=5;stage++){
    for(let i=0;i<mission.levels[stage-1].rounds;i++){
      const next=()=>pattern(stage,i,sequence(71030+stage*23+i));
      const q=next();
      assert.deepEqual(q,next());
      const {visual:v,aural:a,flipV,flipA,beats}=q;
      assert.equal(v===-1,stage===1&&(i===2||i===3));
      assert.equal(a===-1,stage===1&&i<2);
      if(stage===3||stage===5)assert.notEqual(v,a);
      if(stage===4){assert.equal(v,a);assert.notEqual(flipV,flipA)}
      if(stage===5)rules.add([flipV,flipA].join("/"));
      const expectedV=v<0?-1:flipV?1-beats[v][0]:beats[v][0];
      const expectedA=a<0?-1:flipA?1-beats[a][1]:beats[a][1];
      assert.deepEqual(decode(q),[expectedV,expectedA]);
      const result=evaluate(q,expectedV,expectedA);
      assert.ok(result.correct&&result.tag.length<=44&&result.choice.length<=48&&result.detail.length<=170);
      if(v>=0)assert.match(evaluate(q,1-expectedV,expectedA).detail,/Shape missed/);
      if(a>=0)assert.match(evaluate(q,expectedV,1-expectedA).detail,/Sound missed/);
      if(a>=0&&v>=0)assert.match(evaluate(q,1-expectedV,1-expectedA).detail,/Both missed/);
    }
  }
  assert.equal(rules.size,4);
});

test("Off-beat distractors are ignored and a miss only changes the pace",()=>{
  const q=pattern(5,0,sequence(83));
  const slow=pattern(5,0,sequence(83),[{correct:false}]);
  assert.ok(slow.step>q.step);
  assert.deepEqual({...slow,step:q.step},q);
  slow.beats[slow.visual][1]^=1;
  slow.beats[slow.aural][0]^=1;
  assert.deepEqual(decode(slow),decode(q));
});

test("A replay does not submit a second answer or record an unassisted decision time",()=>{
  const controller=new AbortController(),timers=[],results=[];
  const element=()=>({classList:{toggle(){},replace(){}},addEventListener(type,handler){this.tap=handler}});
  const button=element(),answers=[element(),element()];
  const host={querySelector:sel=>sel===".split-start"?button:element(),querySelectorAll:()=>answers};
  round({level:1,index:0,random:sequence(9),host,signal:controller.signal,
    later:fn=>timers.push(fn),scene(){},finish:o=>results.push(o)});
  const flush=()=>{while(timers.length)timers.shift()()};
  button.tap();answers[0].tap();assert.equal(results.length,0);
  flush();button.tap();flush();answers[0].tap();answers[1].tap();
  assert.equal(results.length,1);assert.equal(results[0].rt,null);
  controller.abort();
});

test("The two solo listening trials always include a bell and a quiet beat",()=>{
  for(const actual of [0,1])for(const response of [0,1]){
    const prior=[{choice:response?"Tone":"Silence",correct:response===actual}];
    const q=pattern(1,3,sequence(10),prior);
    assert.deepEqual(decode(q),[-1,1-actual]);
  }
});

test("The sound lane does not reveal the answer and stopping the trial disconnects playing notes",()=>{
  function simulate(bit){
    const ctrl=new AbortController(),signal=ctrl.signal;
    const pending=[],scenes=[],voices=[];
    const element=()=>({classList:{toggle(){},replace(){}},addEventListener(type,handler){this.tap=handler}});
    const button=element(),elements=new Map([[".split-start",button]]);
    const host={querySelector(sel){if(!elements.has(sel))elements.set(sel,element());return elements.get(sel)},querySelectorAll:()=>[element(),element()]};
    const audio={
      state:"running",currentTime:10,
      createGain:()=>({gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}}),
      createOscillator(){
        const v={frequency:{},start(){this.began=true},stop(){},connect(){},disconnect(){this.removed=true}};
        voices.push(v);return v;
      }
    };
    round({level:1,index:2,random:()=>bit*.9,host,signal,audio,volume:.4,scene:v=>scenes.push(v),later:fn=>pending.push(fn)});
    assert.equal(voices.length,0);
    button.tap();pending.shift()();
    assert.equal(voices.length>0,!!bit);
    ctrl.abort();
    assert.ok(voices.every(v=>v.began&&v.removed));
    return {scenes,focus:elements.get(".split-focus").innerHTML};
  }
  assert.deepEqual(simulate(0),simulate(1));
});
