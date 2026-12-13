import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/progress.js';
globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const {games}=await import('../assets/modules/data.js');
const {career}=await import('../assets/modules/career.js');
const {fleet,loadout,defence,sovereign,waveStats}=await import('../assets/modules/fleet.js');
const {hangarView,photoFinish}=await import('../assets/modules/hangar.js');
const {buildTrial}=await import('../assets/modules/trials.js');
const {victory}=await import('../assets/modules/victory.js');
const {metrics}=await import('../assets/modules/metrics.js');
const sunday="2026-12-13",monday="2026-12-14";
function run(game,n=0,localDay=sunday){
 const trials=Array.from({length:game===4?24:10},(_,i)=>({correct:true,rt:270,level:1,target:game===4?i%4!==3:undefined}));
 return {game,id:"run-"+game+"-"+n,completed:true,localDay,date:localDay+"T12:"+String(n).padStart(2,"0")+":00.000Z",trials,mode:games[game-1].modes[0]};
}
test("boss powers are distinct bonus conditions and preserve the original base fight",()=>{
 const log=run(4).trials.slice(0,8);
 for(const i of [0,1,2])assert.equal(waveStats(log,i).elite,true);
 log[1].correct=false;log[5].correct=false;
 assert.ok([0,1,2].every(i=>waveStats(log,i).clear&&!waveStats(log,i).elite));
 log[1].correct=true;
 assert.equal(waveStats(log,0).elite,true);
 assert.equal(waveStats(log,1).elite,true);
 assert.equal(waveStats(log.slice(0,6),2).hits,4);
 log[3].correct=false;
 assert.equal(waveStats(log,0).clear,false);
 assert.equal(waveStats(log.slice(0,7)).clear,false);
});
test("Sovereign rotates on local Mondays and permits one permanent crown per week",()=>{
 const a=run(4,0),b=run(4,1),c=run(4,2,monday);
 assert.equal(sovereign(sunday).week,"2026-12-07");
 assert.equal(sovereign(monday).week,monday);
 assert.equal(new Set([sunday,monday,'2026-12-21'].map(d=>sovereign(d).title)).size,3);
 const f=fleet(career([c,a,b,b]),monday);
 assert.equal(f.weeks.size,2);
 assert.deepEqual(f.elite,[3,3,3]);assert.deepEqual(f.trophies,[3,3,3]);
 assert.ok(f.events.get(a.id).rewards.includes("Sovereign crown"));
 assert.deepEqual(f.events.get(b.id).rewards,[]);
 assert.deepEqual(f.engines,[true,false,true,true]);
 a.trials[3].correct=false;
 assert.equal(defence(a.trials,sunday).crown,false);
 assert.equal(defence(a.trials.slice(0,23),sunday).crown,false);
});
test("the escape route is ordered, repeatable and ignores skipped, partial and assessment runs",()=>{
 const first=run(16),scan=run(6,3),boss=run(4,4),dock=run(19,5);
 const history=[first,first,run(4,1),{...run(6,2),completed:false},{...run(6,1),assessment:'a'},run(29,2)];
 assert.equal(fleet(career(history)).stage,1);
 const c=career([...history,dock,boss,scan]);
 const f=fleet(c);
 assert.equal(f.stage,0);assert.equal(f.laps,1);
 assert.ok(f.events.get(dock.id).rewards.includes("Phoenix ship"));
 assert.ok(f.ships[3]);assert.match(hangarView(f,"escape"),/Phoenix unlocked/);
 const twice=fleet(career([...c.runs,run(16,6,monday),run(6,7,monday),run(4,8,monday),run(19,9,monday)]));
 assert.equal(twice.laps,2);assert.equal(twice.events.get("run-19-9").rewards.length,0);
 assert.equal(hangarView(twice,"ships").includes("undefined"),false);
});
test("ship and engine unlocks use clean launches, distinct training days and valid equipped items",()=>{
 const empty=fleet(career([]));
 assert.deepEqual(loadout(empty,{ship:3,engine:2}),{ship:0,engine:0});
 const one=run(16),two=run(16,1),three=run(16,2);
 const f=fleet(career([one,two,three]));
 assert.deepEqual(f.ships,[true,true,false,false,false,false]);
 assert.deepEqual(f.engines,[true,true,false,false]);
 const more=fleet(career([one,two,run(16,3,monday)]));
 assert.ok(more.ships[2]);
 assert.deepEqual(loadout(more,{ship:2,engine:1}),{ship:2,engine:1});
 one.trials[8].correct=false;one.trials[9].correct=false;
 assert.ok(!fleet(career([one])).ships[1]);
});
test("ship style never exposes ghost data before response or changes the stimulus schedule",()=>{
 const old=run(16),s=run(16,1);
 const trial=buildTrial({id:16,index:0,total:10,level:2,mode:"Visual",memory:{},practice:false,opt:{ship:3,engine:1,ghost:old}});
 assert.match(trial.stim,/data-ship="3"/);
 assert.doesNotMatch(trial.stim,/data-chase|270 ms/);
 s.ghostId=old.id;
 const race={outcome:-1,source:old,player:{hits:9,median:240},ghost:{hits:10,median:270},gap:-1,time:30};
 assert.match(photoFinish(s,race),/Your ghost wins/);
 assert.equal(photoFinish(run(6),race),"");
});
test("a chapter recommends the next game once even when it is also the next daily task",()=>{
 const s=run(16),c=career([s]);
 const html=victory(s,c,[16,6],metrics(s.trials),true,true,fleet(c));
 assert.equal(html.match(/data-pick="6"/g).length,1);
 assert.match(html,/Daily \+ escape/);
 assert.equal(html.match(/data-pick=/g).length,3);
});
