import test from 'node:test';
import assert from 'node:assert/strict';
import '../assets/progress.js';
import {caseStep,caseNames,caseEnding} from '../assets/modules/cases.js';
import {coreGames,availablePlan} from '../assets/modules/entitlements.js';
globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const {activeGames}=await import('../assets/modules/data.js');
const {career}=await import('../assets/modules/career.js');
const {sector,worlds}=await import('../assets/modules/universe.js');
const {canRace,tailoredPlan}=await import('../assets/modules/membership.js');
const {waveStats,nextCore,sectorIndex}=await import('../assets/modules/campaign.js');

function run(game,day,extra={}){
  const time=new Date(2026,10,day,12);
  return {game,id:game+'-'+day,completed:true,mode:'Standard',date:time.toISOString(),
    trials:Array.from({length:10},()=>({correct:true,rt:300})),...extra};
}
test('five destinations cover the entire library and reward completed training only',()=>{
  const history=[run(2,1),run(4,2),run(6,1,{assessment:true}),run(6,2,{completed:false})];
  const c=career(history);
  const sectors=worlds.slice(0,5).map((_,i)=>sector(c,i));
  assert.deepEqual(sectors.flatMap(s=>s.members).sort((a,b)=>a-b),activeGames.map(g=>g.id));
  assert.ok(sectors.every(s=>s.path.every(i=>coreGames.includes(i)&&s.members.includes(i))));
  assert.equal(sectors[0].next,6);
  assert.equal(sector(career([...history,run(6,3)]),0).complete,true);
  const visits=[run(40,1),run(40,1,{id:'again'}),run(40,2)];
  assert.equal(sector(career(visits),4).count,2);
  assert.equal(sector(career([...visits,run(40,3)]),4).complete,true);
  const elite=career([2,16,29].flatMap(id=>[1,2,3,4,5,6,7,8].map(day=>run(id,day))));
  assert.equal(sector(elite,5).complete,true);
  elite.gamesPlayed.get(29).tier=2;
  assert.equal(sector(elite,5).complete,false);
});
test('every case has four ten-clue routes and ghost races replay the same leads',()=>{
  assert.equal(caseNames.length,2);
  for(const mode of caseNames){
    const routes=new Set(),endings=new Set();
    for(const a of [0,1])for(const b of [0,1]){
      const memory={},trials=[],texts=[];
      for(let index=0;index<10;index++){
        const {row,fork,lead,ending}=caseStep({index,mode,memory});
        assert.ok(row[2].some(line=>line.includes('['+row[0]+']')));
        assert.ok(!row[2][row[3]].includes('['));
        assert.ok(row[4].length>=3);
        assert.equal(!!fork,[1,5].includes(index));
        if(fork)fork.choose(index===1?a:b);
        texts.push(row[0]);trials.push({lead});
        if(index===9)assert.equal(ending,caseEnding({mode,trials}));
      }
      routes.add(texts.join('|'));endings.add(caseEnding({mode,trials}));
      const ghostMemory={};
      for(let index=0;index<10;index++){
        const race=caseStep({mode,index,memory:ghostMemory,opt:{ghost:{trials}}});
        assert.equal(race.row[0],texts[index]);assert.equal(race.fork,null);
      }
    }
    assert.equal(routes.size,4);assert.equal(endings.size,2);
  }
  assert.equal(caseStep({mode:'Standard'}),null);
});
test('boss armour, flight stages and reactor combinations track performance',()=>{
  const log=Array.from({length:8},(_,i)=>({correct:i<6,target:i>=2}));
  assert.equal(waveStats(log).clear,true);
  log[0].correct=false;log[7].correct=true;
  assert.equal(waveStats(log).clear,false);
  assert.deepEqual(log.concat([{},{}]).map((_,i)=>sectorIndex(i)),[0,0,0,0,1,1,1,2,2,2]);
  let core=nextCore(null,0,true);
  core=nextCore(core,1,false);core=nextCore(core,2,true);
  assert.equal(core.rank,0);
  assert.deepEqual(nextCore(core,1,true),{rank:1,mask:0});
});
test('the daily programme remains playable and the preview includes unlimited races',()=>{
  const today={ghostId:'prior',completed:true,date:new Date().toISOString()};
  assert.equal(canRace(16,[today]),true);
  const plan=tailoredPlan(career([]),'2',5);
  assert.equal(plan[0].g.lab,2);
  assert.equal(new Set(plan.map(x=>x.g.id)).size,5);
  globalThis.NeuroforgeAccounts.membership={mode:'test',full:false};
  try{
    assert.equal(canRace(16,[today]),false);
    assert.equal(canRace(16,[]),true);
    assert.equal(canRace(3,[]),false);
    assert.deepEqual(availablePlan([3,2],false),[2]);
    assert.equal(availablePlan([3],false).length,3);
    assert.ok(tailoredPlan(career([]),'2',5).every(x=>coreGames.includes(x.g.id)));
  }finally{delete globalThis.NeuroforgeAccounts.membership;}
});
