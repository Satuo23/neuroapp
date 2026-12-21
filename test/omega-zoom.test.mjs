import test from "node:test";
import assert from "node:assert/strict";
import {mission,puzzle,round} from "../assets/omega/zoom.js";
import {sequence} from "../assets/omega/records.js";

test("Infinite Universe includes both readings in every puzzle and preserves the same dive after pause",()=>{
  const seen=new Set();
  for(let level=1;level<=5;level++)for(let index=0;index<mission.levels[level-1].rounds;index++){
    const seed=index+743*level;
    const path=puzzle(level,index,sequence(seed));
    assert.deepEqual(path,puzzle(level,index,sequence(seed)));
    assert.equal(path.length,[1,1,2,2,3][level-1]);
    path.forEach((step,i)=>{
      assert.equal(step.answer,step.local?step.small:step.big);
      assert.ok(step.options.includes(step.big)&&step.options.includes(step.small));
      assert.equal(new Set(step.options).size,step.options.length);
      if(level===3&&i){
        assert.equal(step.big,path[0].big);
        assert.equal(step.small,path[0].small);
        assert.notEqual(step.local,path[0].local);
      }
      if(i&&level>=4)assert.equal(step.big,path[i-1].small);
      seen.add(step.big);seen.add(step.small);
    });
  }
  assert.equal(seen.size,10);
});

test("Inside the atom, one decision covers three calls and the galaxy returns only on a pass",()=>{
  for(const perfect of [true,false]){
    let listener;
    const host={querySelector:()=>({addEventListener:(type,fn)=>{listener=fn}})};
    const results=[],frames=[];
    const level=5,index=4,seed=789;
    const steps=puzzle(level,index,sequence(seed));
    round({level,index,random:sequence(seed),total:5,prior:Array.from({length:4},(_,i)=>({correct:i<3})),
      host,signal:new AbortController().signal,scene:f=>frames.push(f),finish:r=>results.push(r)});
    for(const [i,step] of steps.entries()){
      assert.equal(results.length,0);
      const zoom=(step.options.indexOf(step.answer)+Number(!perfect&&i===1))%4;
      const event={target:{closest:()=>({dataset:{zoom}})}};
      const onClick=listener;
      onClick(event);
      onClick(event);
    }
    assert.equal(results.length,1);
    assert.equal(results[0].correct,perfect);
    assert.equal(!!frames.at(-1).reveal,perfect);
  }
});
