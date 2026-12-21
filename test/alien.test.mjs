import test from "node:test";
import assert from "node:assert/strict";
import {answer,begin,candidates,cleared,labels,laws,previous,probe,ruleName,streak,teachCount,teachingLaw} from "../assets/alien/model.js";
import {adventure,newSave,validAdventure} from "../assets/modules/frontier-state.js";

const save=(cleared=0)=>({...newSave.alien(),cleared});
const start=(level,custom=0)=>begin(save(level-1),level,73,"alien-test",custom);
const truth=(r,n)=>+laws[r.law].test(n,previous(r));

test("Teaching preserves ordered traits even when both XOR literals are inverted",()=>{
  for(const op of ["and","or","xor"])for(const [a,left] of labels.entries())for(const [b,right] of labels.entries()){
    if((a>>1)===(b>>1))continue;
    const law=teachingLaw(op,a,b);
    assert.equal(ruleName(law,a),op==="xor"?"Exactly one of "+left+" and "+right:left+" "+op+" "+right);
    assert.equal(law,teachingLaw(op,b,a));
    if(op==="xor")assert.equal(law,teachingLaw(op,a^1,b^1));
  }
});

test("A teaching checkpoint keeps Cube and Blue through resume and Sora's reveal",()=>{
  const state=save(4),law=teachingLaw("xor",1,3),chosen="Exactly one of Cube and Blue";
  let r=begin(state,5,73,"alien-test",law,1);
  const n=probe(r);
  r=answer(r,n,truth(r,n)).r;
  const checkpoint={...state,run:r};
  assert.ok(validAdventure("alien",checkpoint));
  r=adventure(()=>JSON.parse(JSON.stringify(checkpoint)),"alien").run;
  assert.equal(ruleName(r.law,r.first),chosen);
  assert.equal(probe(r),probe({...r,first:0}));
  for(let step=0;step<32&&candidates(r).length>1;step++){
    const next=probe(r);
    r=answer(r,next,truth(r,next)).r;
  }
  assert.deepEqual(candidates(r),[law]);
  assert.equal(ruleName(candidates(r)[0],r.first),chosen);
  const legacy=start(5,law);
  assert.ok(validAdventure("alien",{...state,run:legacy}));
  assert.equal(ruleName(legacy.law,legacy.first),"Exactly one of Orb and Amber");
  assert.equal(ruleName(law,9),laws[law].name);
  for(const first of [-1,10,1.1,"1",null])assert.equal(validAdventure("alien",{...state,run:{...r,first}}),false);
  assert.equal(validAdventure("alien",{...state,run:{...start(4),first:1}}),false);
});

test("Sora identifies all 110 authored laws from experiments alone",()=>{
  assert.equal(teachCount,110);
  for(let law=0;law<teachCount;law++){
    let r=start(5,law);
    for(let step=0;step<32;step++){
      const pool=candidates(r),n=probe(r);
      assert.ok(pool.includes(law));
      const next=answer(r,n,+laws[law].test(n));
      assert.ok(next.ok);
      r=next.r;
      assert.ok(candidates(r).length<pool.length);
      if(next.won)break;
    }
    assert.deepEqual(candidates(r),[law]);
  }
});

test("Identical observations give the same next experiment regardless of the secret",()=>{
  const r=answer(start(5,0),0,1).r;
  const n=probe(r);
  for(const law of candidates(r))assert.equal(probe({...r,law}),n);
  assert.equal(probe({...r,get law(){throw Error("secret was accessed")}}),n);
  const retry=answer(r,n,1-truth(r,n));
  assert.ok(retry.retry);
  assert.deepEqual(retry.r,r);
  assert.equal(probe(retry.r),n);
});

test("Evolution uses the previous specimen even after a refusal",()=>{
  const first=begin(save(2),3,0,"alien-evolution");
  assert.equal(laws[first.law].name,"Keep shape");
  const refusal=answer(first,1,2);
  assert.equal(refusal.truth,0);
  assert.equal(previous(refusal.r),1);
  const acceptance=answer(refusal.r,3,2);
  assert.equal(acceptance.truth,1);
  assert.ok(candidates(acceptance.r).includes(first.law));
});

test("Intelligence targets the least explored trait",()=>{
  for(let trait=0;trait<5;trait++){
    const s=save(3);
    s.changes=[6,7,2,5,9];
    s.changes[trait]=0;
    for(let i=0;i<32;i++){
      const rule=laws[begin(s,4,i*32,"alien-adaptive").law];
      assert.ok([rule.a>>1,rule.b>>1].includes(trait));
    }
  }
});

test("Only valid, unlocked checkpoints restore",()=>{
  const run=answer(start(1),29,2).r;
  const valid={...save(),run};
  assert.ok(validAdventure("alien",valid));
  assert.deepEqual(adventure(()=>structuredClone(valid),"alien"),valid);
  for(const patch of [{level:2},{law:11},{seed:-1},{id:"unknown"},{log:[[32,0,2]]},{log:[[0,1,3]]}]){
    const corrupt={...valid,run:{...run,...patch}};
    assert.equal(validAdventure("alien",corrupt),false);
    assert.deepEqual(adventure(()=>corrupt,"alien"),save());
  }
});

test("A missed prediction resets the streak and all five encounters unlock in order",()=>{
  let state=save();
  for(let level=1;level<=5;level++){
    assert.equal(begin(state,level+1,1,"alien-locked"),null);
    let r=begin(state,level,1234,"alien-"+level,109);
    if(level!==5){
      r=answer(r,0,2).r;
      r=answer(r,31,2).r;
      r=answer(r,1,truth(r,1)).r;
      assert.equal(streak(r),1);
      r=answer(r,0,1-truth(r,0)).r;
      assert.equal(streak(r),0);
    }
    let done=false;
    for(let i=0;i<32&&!done;i++){
      const n=probe(r,level!==5),result=answer(r,n,truth(r,n));
      if(level!==5)assert.equal(result.won,i===2);
      r=result.r;
      done=result.won;
    }
    assert.ok(done);
    state=cleared(state,r);
    assert.equal(state.run,null);
    assert.equal(state.cleared,level);
    assert.ok(validAdventure("alien",state));
  }
  assert.deepEqual(state.changes,[4,4,4,4,4]);
});
