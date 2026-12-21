import test from "node:test";
import assert from "node:assert/strict";
import {mission,fragment,decode} from "../assets/omega/lost.js";
import {sequence} from "../assets/omega/records.js";

test("Lost Civilisation archives have distinct playable clues and reproducible capsule slots",()=>{
  const names=new Set();
  for(const [i,stage] of mission.levels.entries()){
    for(let j=0;j<stage.rounds;j++){
      const read=correct=>fragment(i+1,j,j?[{correct}]:[],sequence(27+j));
      const q=read(true),alternate=read(false);
      assert.deepEqual(read(true),q);
      names.add(q.name);
      if(j){
        assert.notEqual(q.log,alternate.log);
        assert.notDeepEqual(q.answer,alternate.answer);
        assert.ok(alternate.repair);
      }
      for(const v of [q,alternate]){
        assert.equal(new Set(v.choices).size,v.choices.length);
        assert.equal(new Set(v.order).size,v.choices.length);
        assert.ok(decode(v,v.answer));
        assert.ok(!decode(v,[]));
        assert.ok(!decode(v,[...v.answer,0]));
        if(v.answer.length===2){
          assert.ok(!decode(v,[v.answer[0],v.answer[0]]));
          assert.equal(decode(v,v.answer.toReversed()),!v.ordered);
        }
      }
    }
  }
  assert.equal(names.size,20);
});

test("The salt line changes its cause if the archivist loses the water record",()=>{
  const wells=fragment(1,1,[{correct:true}],sequence(7));
  const boats=fragment(1,1,[{correct:false}],sequence(7));
  assert.match(wells.log,/pipe/);
  assert.match(boats.log,/jars/);
  assert.ok(!decode(boats,wells.answer));
  assert.ok(!decode(wells,boats.answer));
});
