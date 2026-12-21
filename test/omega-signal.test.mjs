import test from "node:test";
import assert from "node:assert/strict";
import {mission,schedule,assess} from "../assets/omega/signal.js";
import {sequence} from "../assets/omega/records.js";
const watch=(level,index,seed,prior=[])=>schedule({level,index,random:sequence(seed),prior});

test("K7X watches are reproducible, variable and have unambiguous targets",()=>{
  assert.equal(mission.levels.length,5);
  for(const [i,stage] of mission.levels.entries()){
    const positions=new Set();
    for(let index=0;index<stage.rounds;index++){
      for(let seed=1;seed<=20;seed++){
        const w=watch(i+1,index,seed);
        assert.deepEqual(w,watch(i+1,index,seed));
        const targets=w.slots.filter(v=>v.hit);
        assert.ok(targets.length>0&&targets.length<=2);
        positions.add(w.slots.findIndex(v=>v.hit));
        for(const s of w.slots){
          assert.equal(s.hit,s.code===w.target);
          assert.ok(s.ms>=850);
        }
        if(i>=2)assert.ok(w.slots.slice(0,-1).some(s=>s.idle>=1000));
        if(i>=1)assert.ok(w.slots.some(v=>v.code===w.target.split("").reverse().join("")));
      }
    }
    assert.ok(positions.size>=4);
  }
  assert.equal(watch(4,0,672).target,"7X");
  assert.equal(watch(4,1,672).target,"X7");
  assert.ok(watch(5,1,1,[{correct:false}]).slots[0].ms>watch(5,1,1).slots[0].ms);
});

test("One result covers every hit, miss and false alarm including dead air",()=>{
  const slots=[{code:"X",hit:true},{code:"",hit:false},{code:"H",hit:false},{code:"X",hit:true}];
  const answer=taps=>assess("X",slots,taps);
  const perfect=answer([310,null,null,490]);
  assert.equal(perfect.correct,true);
  assert.equal(perfect.rt,400);
  assert.equal(answer([]).correct,false);
  assert.equal(answer([]).rt,null);
  assert.equal(answer([10,12,null,90]).correct,false);
  assert.match(answer([10,12,null,90]).detail,/gap/);
  assert.match(answer([10,null,12]).detail,/H.+Missed X/);
  assert.equal(answer([10,null,12]).rt,10);
});
