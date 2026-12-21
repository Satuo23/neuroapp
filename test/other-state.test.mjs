import test from "node:test";
import assert from "node:assert/strict";
import {newSave,validAdventure} from "../assets/modules/frontier-state.js";
import {complete,choose,ready,restore,trained,games,editTimeline} from "../assets/other/state.js";
test("Free keeps Instinct and the original, with trained rivals preserved across plan changes",()=>{
 const original=newSave.other();
 const rival=editTimeline(original,"select",1,false);
 assert.equal(rival.path,1);
 assert.equal(editTimeline(rival,"select",0,false).path,0);
 for(const i of [2,3])assert.equal(editTimeline(rival,"select",i,false),rival);
 for(const i of [0,1,2])assert.equal(editTimeline(rival,"train",i,false),rival);
 const trained=editTimeline(original,"train",2,true);
 assert.equal(trained.path,3);
 assert.equal(trained.steps[2],1);
 assert.equal(editTimeline(trained,"train",2,false),trained);
 const resume=editTimeline(editTimeline(trained,"select",0,false),"select",3,true);
 assert.deepEqual(resume,trained);
 assert.deepEqual(original,newSave.other());
 assert.ok(validAdventure("other",resume));
});
test("Eighth memory requires seven records and three wins, and versions restore",()=>{
 let s=newSave.other();
 assert.equal(choose(s,7,1),s);
 for(const k of games)s=complete(s,k,{won:true,score:90,traces:[{choice:0,answer:0,correct:true,rt:323}]});
 assert.ok(!ready(s,6)&&ready(s,7));
 for(const i of [1,2,3]){
  const n=choose(s,7,i,500);
  assert.ok(validAdventure("other",n));
  if(i===2)assert.equal(trained(n,2,86400500),1);
  if(i===3)assert.equal(n.traces.length,0);
  assert.deepEqual(restore(n,0).traces,s.traces);
 }
});
