import test from "node:test";
import assert from "node:assert/strict";
globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const {games}=await import("../assets/modules/data.js");
const {makeScene}=await import("../assets/missions/scene.js");
const {variantFor,totalFor,raceOptions}=await import("../assets/modules/races.js");
const {extraReport}=await import("../assets/modules/reports.js");

test("Five new games offer scored rounds and a separate practice block",async()=>{
  for (const [id,file,count,n] of [[11,"listen",12,3],[26,"reversal",16,3],[30,"semantic",20,3],[34,"architect",10,2],[39,"vocab",15,3]]){
    const game=games[id-1],mode=game.modes[0];
    const scene=makeScene(id,await import("../assets/missions/"+file+".js"));
    assert.equal(scene.practice,n);
    assert.equal(totalFor(id,mode),count);
    const variant=variantFor(id,{mode});
    assert.ok(mode===scene.title||variant===scene.title);
    const opt={mode,variant};
    const s={index:0,total:count,level:1,memory:{},trials:[],game,opt,mode};
    assert.ok(scene.instructions(game,mode));
    const t=scene.trial(s);
    const html=scene.screen(s,t);
    assert.match(html,/class="ms-play/);
    assert.match(html,/id="responses"/);
    assert.doesNotMatch(html,/data-rate=|data-reveal=|undefined|NaN/);
    assert.ok(t.check||Number.isInteger(t.answer));
    const trials=Array.from({length:count},()=>({condition:t.condition,correct:true,level:1,rt:600}));
    const saved={game:id,...opt,trials,date:new Date().toISOString(),completed:true,id:"example"};
    assert.match(extraReport(game,saved),/100%/);
    if ([30,34].includes(id)){
      assert.ok(raceOptions(saved));
      assert.equal(raceOptions({...saved,variant:""}),null);
    }
  }
  for (const mode of games[10].modes.slice(1)) assert.equal(totalFor(11,mode),3);
  assert.equal(games[10].modes.length,3);
});
