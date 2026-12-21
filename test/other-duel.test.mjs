import test from "node:test";
import assert from "node:assert/strict";
import {architect,challenge,rivalMove,tally} from "../assets/other/duel.js";
const rng=()=>.59;
const profile={n:100,accuracy:.8,rt:1000,regions:[{n:50,accuracy:.95},{n:50,accuracy:.52}]};
test("Fight your past self starts with a weaker region and revisits misses",()=>{
  assert.equal(architect(profile,[],rng),1);
  assert.equal(architect(profile,[{area:1,correct:false},{area:0,correct:true}],rng),1);
  assert.equal(architect({accuracy:.65,regions:[]},[],rng),0);
});
test("The double locks independently and only a correct answer can win a speed bonus",()=>{
  const q=challenge(0,[{choice:0,correct:false},{choice:0,correct:false}],rng);
  assert.equal(q.foil,0);
  assert.equal(q.stim[2],q.options[q.answer]);
  const fast=rivalMove({...profile,rt:650},q,rng);
  const slow=rivalMove(profile,q,rng);
  assert.ok(fast.rt<slow.rt);
  assert.deepEqual(tally(fast,slow),[3,2]);
  assert.deepEqual(tally({...fast,correct:false},slow),[0,3]);
});
test("All seven challenges offer four distinct options",()=>{
  for(let i=0;i<7;i++)for(let seed=0;seed<100;seed++){
    const q=challenge(i,[],()=>seed/100);
    assert.equal(new Set(q.options).size,4);
    assert.notEqual(q.answer,q.foil);
    assert.ok(q.options[q.answer]);
  }
});
