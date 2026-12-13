import test from "node:test";
import assert from "node:assert/strict";
import {readFile,stat} from "node:fs/promises";
import "../assets/progress.js";
import {adventure,investigate,newSave,packetWave,phaseScore,planets,raceScore,validAdventure} from "../assets/modules/frontier-state.js";
globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const {fleet,loadout,vessel}=await import("../assets/modules/fleet.js");
const {career}=await import("../assets/modules/career.js");
const {resumePoint}=await import("../assets/modules/frontier.js");
const {victory}=await import("../assets/modules/victory.js");
const {metrics}=await import("../assets/modules/metrics.js");
const {evidence}=await import("../assets/modules/transmission.js");
const {games}=await import("../assets/modules/data.js");

test("Sovereign has six decisions and two holds per wave, retries keep checkpoints, victory resets the duel",()=>{
  let state=newSave.revenge();
  for(let i=0;i<3;i++){
    const wave=packetWave(i);
    assert.equal(wave.filter(p=>!p.pass).length,2);
    assert.ok(wave.every(({pass,lane,cells})=>pass===cells[lane]&&cells.length===(i?3:1)));
    const perfect=wave.map(p=>({...p,right:true}));
    const leak=structuredClone(perfect);
    leak.find(p=>!p.pass).right=false;
    assert.equal(phaseScore(state,leak).next,state);
    const miss=structuredClone(perfect);
    miss.find(p=>p.pass).right=false;
    assert.ok(phaseScore(state,miss).clear);
    const result=phaseScore(state,perfect);
    assert.equal(result.flawless,i===2);
    state=result.next;
    assert.ok(validAdventure("revenge",state));
  }
  assert.deepEqual(state,{at:0,wins:1,phase:0,perfect:0});
  assert.throws(()=>phaseScore(state,[]));
});
test("each circuit has independent sector records, two wins advance and launch errors cost a sector",()=>{
  let state=newSave.circuit();
  const race=t=>Array(9).fill(t);
  assert.throws(()=>raceScore(state,2,race(250)));
  assert.throws(()=>raceScore(state,0,race(10)));
  assert.throws(()=>raceScore(state,0,[240]));
  const loss=raceScore(state,0,[null,234,221,null,226,301,150,175,200]);
  assert.equal(loss.wins,1);
  assert.equal(loss.next.cups,0);
  assert.deepEqual(loss.next.bests.slice(0,3),[0,0,175]);
  state=loss.next;
  for(let i=0;i<planets.length;i++){
    const result=raceScore(state,i,[null,...Array(8).fill(225)]);
    assert.equal(result.wins,2);
    state=result.next;
    assert.ok(validAdventure("circuit",state));
    assert.equal(state.cups,i+1);
    const f=fleet(career([]),"2026-12-03",state.cups);
    assert.equal(loadout(f,{ship:4}).ship,i<2?0:4);
    assert.equal(loadout(f,{ship:5}).ship,i<4?0:5);
  }
  const replay=raceScore(state,0,race(300));
  assert.equal(replay.splits[2].prior,175);
  assert.equal(replay.next.bests[2],175);
  assert.equal(replay.next.cups,5);
  assert.match(vessel(5,3),/ft-icon/);
});
test("the chosen tape controls evidence and all three endings survive case replays",()=>{
  let s=newSave.transmission();
  for(const [lead,outcome] of [[1,3],[2,2],[1,1]]){
    s=investigate(s,lead);
    assert.equal(evidence(s).length,1);
    for(let i=1;i<4;i++)s=investigate(s);
    assert.equal(evidence(s)[2],lead===1?"Pier Nine":"Dome Six");
    assert.throws(()=>investigate(s,4));
    s=investigate(s,outcome);
    assert.ok(validAdventure("transmission",s));
    assert.equal(evidence(s).length,5);
    s=investigate(s);
    assert.equal(s.step,0);
    assert.equal(s.lead,0);
  }
  assert.equal(s.archive,7);
});
test("invalid adventure saves fall back locally without touching history",()=>{
  for(const [key,entry] of Object.entries(newSave)){
    assert.ok(validAdventure(key,entry()));
    for(const broken of [null,[],{...entry(),at:Infinity},{...entry(),extra:true}]){
      assert.deepEqual(adventure(()=>broken,key),entry());
    }
  }
  assert.ok(!validAdventure("transmission",{...newSave.transmission(),step:4}));
  assert.ok(!validAdventure("revenge",{...newSave.revenge(),phase:9}));
  assert.ok(!validAdventure("circuit",{...newSave.circuit(),bests:[100]}));
  assert.ok(!validAdventure("constructor",{}));
});
test("the last chapter outranks the nearby unlock, retaining two alternatives and a one-click Phoenix flight",()=>{
  const runs=[16,6,4,19].map((game,i)=>({id:"a"+i,game,mode:games[game-1].modes[0],date:new Date(Date.now()-5000+i*1000).toISOString(),
    completed:true,seconds:45,trials:Array.from({length:game===4?24:10},(_,j)=>({correct:true,rt:230,target:j%4!==0}))}));
  const player=career(runs.slice(0,3)),f=fleet(player);
  assert.equal(resumePoint(player,f).game,19);
  const page=victory(runs[2],player,[1,18,24],metrics(runs[2].trials),true,true,f);
  const ids=Array.from(page.matchAll(/data-pick="(\d+)"/g),m=>+m[1]);
  assert.equal(ids[0],19);
  assert.equal(new Set(ids).size,3);
  assert.match(page,/Sovereign’s Revenge/);
  const final=career(runs);
  const view=fresh=>victory(runs[3],final,[1],metrics(runs[3].trials),true,fresh,fleet(final));
  assert.match(view(true),/data-fly="3"/);
  assert.doesNotMatch(view(false),/data-fly="3"/);
  assert.equal(resumePoint(final,fleet(final)),undefined);
});
test("all 42 covers are distinct WebP assets, loaded outside the initial shell",async()=>{
  const core=JSON.parse((await readFile("offline-files.js","utf8")).split(" = ")[1].split(";")[0]).core;
  const unique=new Set();
  for(const game of games){
    const file="assets/sleeves/"+game.id+".webp";
    assert.ok(!core.includes(file));
    assert.ok((await stat(file)).size<60000);
    const bytes=await readFile(file);
    assert.equal(bytes.toString("ascii",8,12),"WEBP");
    unique.add(bytes.toString("base64"));
  }
  assert.equal(unique.size,42);
  assert.ok(!core.includes("assets/modules/specials.js"));
  assert.ok(!core.includes("assets/specials.css"));
});
