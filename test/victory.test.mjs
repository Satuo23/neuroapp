import test from "node:test";
import assert from "node:assert/strict";
import "../assets/progress.js";
globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const {career}=await import("../assets/modules/career.js");
const {games,activeGames}=await import("../assets/modules/data.js");
const {metrics}=await import("../assets/modules/metrics.js");
const {nextGames,victory}=await import("../assets/modules/victory.js");
const {availablePlan,inPlan}=await import("../assets/modules/entitlements.js");
const P=globalThis.NeuroforgeProgress;
const run=(game,more={})=>({id:String(game),game,mode:games[game-1].modes[0],completed:true,date:new Date().toISOString(),seconds:70,
 trials:Array.from({length:10},()=>({rt:247,correct:game===40?null:true})),...more});

test("active and historical games get valid suggestions after a run",()=>{
 for(const full of [true,false]){
  globalThis.NeuroforgeAccounts.membership={full};
  for(const g of games){
    const s=run(g.id);
    for(const plan of [[16,18,29],[s.game],[]]){
      const player=career([s]),options=nextGames(s,player,plan);
      assert.equal(options.picks.length,3);
      assert.equal(new Set([s.game,...options.picks.map(p=>p.id)]).size,4);
      assert.ok(options.picks.every(p=>inPlan(p.id,full)));
      const page=victory(s,player,plan,metrics(s.trials),false,true);
      assert.doesNotMatch(page,/undefined|NaN/);
    }
  }
 }
 delete globalThis.NeuroforgeAccounts.membership;
});
test("skill recommendations follow the run, keeping trail and daily goals",()=>{
 const s=run(16),c=career([s,run(18)]),ids=()=>nextGames(s,c,[16,18,29]).picks.map(p=>p.id);
 assert.deepEqual(ids(),[17,19,29]);
 s.trials[0]={correct:false,note:"Anticipation"};
 assert.deepEqual(ids(),[4,19,29]);
 const f=run(4);f.trials[2]={target:false,correct:false};
 assert.equal(nextGames(f,career([f]),[1]).picks[0].id,3);
 assert.ok(nextGames(s,c,[16,18]).picks.some(p=>p.id===40 && p.tag==="Change of pace" && p.reason.includes("The Return")));
});
test("only genuine personal bests celebrate and assessments and incomplete runs keep their own flow",()=>{
 const s=run(16);
 const previous=run(16,{id:"before",date:new Date(Date.now()-1000).toISOString(),trials:[{rt:265,correct:true}]});
 const page=victory(s,career([previous,s]),[16],metrics(s.trials),true,true);
 assert.match(page,/18 ms faster/);
 assert.match(page,/vx-best/);
 assert.ok(!P.recordStatus({...s,ghostId:"before"},[previous]));
 for(const extra of [{assessment:"baseline"},{completed:false},{practice:true}]){
   const skip=run(2,extra);
   assert.equal(nextGames(skip,career([skip]),[]),null);
 }
});

test("retired games keep historical records but do not appear in the catalogue or plans",()=>{
  assert.deepEqual(activeGames.map(g=>g.id),games.map(g=>g.id).filter(id=>id!==35&&id!==37));
  assert.equal(activeGames.length,40);
  assert.deepEqual(availablePlan([35,23,37],true),[23]);
  assert.deepEqual(availablePlan([35,37],true),[1,18,24]);
  globalThis.NeuroforgeAccounts.membership={full:true};
  try {
    for(const id of [35,37]){
      const s=run(id);
      const player=career([s]);
      assert.equal(player.gamesPlayed.get(id).runs,1);
      const page=victory(s,player,[35,37,23],metrics(s.trials),false,false);
      assert.match(page,new RegExp(games[id-1].name));
      assert.doesNotMatch(page, /href="#\/exercise\/(35|37)"/);
    }
  } finally {
    delete globalThis.NeuroforgeAccounts.membership;
  }
});
