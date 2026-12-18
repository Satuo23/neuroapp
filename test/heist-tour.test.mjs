import test from "node:test";
import assert from "node:assert/strict";
import {match,ready,command,advance,pause,resume,view,VAULT} from "../assets/heist/rules.js";
import * as rules from "../assets/heist/rules.js";
import {guide,lesson,lessonRival} from "../assets/heist/lesson.js";
import {places,prizeArt,localBonus,displayCase,recordTour,levelOf,milestones} from "../assets/heist/tour.js";
import {newSave,validAdventure} from "../assets/modules/frontier-state.js";
import {createArena} from "../rift.mjs";

const start=site=>{
  const s=match(site);
  for(const i of [0,1])ready(s,i,0);
  advance(s,1801);return s;
};
const move=(s,i,op,n,epoch=s.players[i].epoch)=>command(s,i,{op,n,epoch,seq:s.players[i].ack+1});
function take(s,i){
  const n=s.cases.findIndex(c=>c.tier===1&&c.owner===-1);
  assert.ok(move(s,i,"go",n));assert.ok(move(s,i,"power",1));
  return n;
}
const wait=(s,ms)=>advance(s,s.at+ms);

test("Six sites deal two exclusive treasures each and retain a consistent board on rematch",()=>{
  assert.equal(start(6).site,0);
  for(const site of places.keys()){
    const s=start(site),ids=s.cases.map(c=>c.art);
    assert.equal(new Set(ids).size,9);
    assert.deepEqual(ids.filter(n=>n>=10).sort(),prizeArt(site));
    assert.ok(!ids.includes(VAULT));
    assert.equal(view(s,0).site,view(s,1).site);
    assert.ok(!("receipt" in view(s,1)));
    const receipt=s.receipt;
    wait(s,s.until);ready(s,0,s.at);ready(s,1,s.at);
    assert.equal(view(s,0).site,site);assert.notEqual(s.receipt,receipt);
  }
});
test("Site bonuses follow the time, previous ordinary locks, clean solves, orbit and royal pair",()=>{
  const s=start(1),p=s.players[0];
  const bonus=n=>localBonus(s,p,n);
  assert.equal(bonus(0),120);wait(s,18000);
  assert.equal(bonus(0),0);assert.equal(bonus(1),120);
  s.cases=[{tier:1,art:20},{tier:1,art:21},{tier:2},{tier:3}];
  s.site=2;p.loot=[0,9];
  assert.equal(bonus(1),140);assert.equal(bonus(2),0);
  s.site=3;assert.equal(bonus(0),80);p.misses[0]++;assert.equal(bonus(0),0);
  s.site=4;assert.equal(bonus(2),0);
  p.loot.push(2);assert.equal(bonus(3),240);p.loot.push(3);assert.equal(bonus(3),0);
  s.site=5;p.loot=[];assert.equal(bonus(0),100);p.loot.push(0);
  assert.equal(bonus(1),220);assert.equal(bonus(9),0);
});
test("A counterfeit masks the entire adjusted amount until exposed",()=>{
  const s=start(3);
  s.players[0].kit=["counterfeit","master"];
  move(s,0,"power",0);take(s,0);
  assert.ok(s.players[0].score>=280);
  assert.equal(view(s,1).players[0].score,0);
  move(s,0,"exit");wait(s,15000);
  assert.equal(view(s,1).players[0].score,s.players[0].secured);
});
for(const route of [0,1,2])test("Getaway "+route+" secures the haul, rejects stale inputs and pays at most 160",()=>{
  const s=start(0);
  assert.equal(move(s,0,"escape",route),false);
  take(s,0);take(s,1);
  const haul=s.players[0].score;
  for(const n of [-1,1.1,3,"1"])assert.equal(move(s,0,"escape",n),false);
  assert.ok(move(s,0,"escape",route));
  assert.equal(view(s,1).run,null);
  const path=view(s,0).run.memory;
  assert.ok(move(s,1,"exit"));
  assert.equal(s.phase,"play");
  if(route!==2)assert.equal(move(s,0,"stride",0,0),false);
  if(route===1){assert.equal(new Set(path).size,4);wait(s,2300);}
  for(let step=0;step<4;step++){
    wait(s,500);
    const r=view(s,0).run;
    assert.equal(r.step,step);
    assert.equal(r.memory,undefined);
    assert.equal(r.path,undefined);
    const pick=route===0?r.cue:route===1?path[step]:r.faces.indexOf(r.cue);
    assert.equal(move(s,0,"stride",pick,step-1),false);
    assert.equal(move(s,0,"stride",-1,step),false);
    assert.equal(move(s,0,"go",0),false);
    assert.ok(move(s,0,"stride",pick,step));
  }
  assert.equal(s.phase,"end");assert.equal(s.reason,"escaped");
  assert.equal(s.players[0].secured,haul+160);
  assert.equal(s.players[1].secured,s.players[1].score);
});
test("Misses and pausing never risk an escaped haul or extend the rival deadline",()=>{
  const s=start(1);take(s,0);take(s,1);move(s,0,"escape",0);
  const t=s.t;
  wait(s,510);pause(s);wait(s,45000);resume(s,s.at+45000);
  assert.equal(s.t,t+510);
  assert.equal(s.until,t+15000);
  move(s,0,"stride",(view(s,0).run.cue+1)%3,0);
  wait(s,10000);assert.ok(view(s,0).run.done);assert.equal(s.phase,"play");
  wait(s,5000);assert.equal(s.reason,"timeout");
  assert.equal(s.players[0].secured,s.players[0].score);
  assert.equal(s.players[1].secured,Math.floor(s.players[1].score/2));
  assert.equal(recordTour(newSave.heist(),view(s,1),1).next.collection,0);
});
test("A late second getaway ends on the first deadline including when both are outside",()=>{
  const s=start(1);take(s,0);take(s,1);move(s,0,"escape",1);
  wait(s,13500);move(s,1,"escape",2);
  assert.equal(view(s,1).run.deadline,s.until);
  wait(s,1500);assert.equal(s.reason,"escaped");
  for(const p of s.players)assert.equal(p.score,p.secured);
});
test("Only explicit private exhibits expose a collection and play clears it",async()=>{
  const arena=createArena({rules,clock:()=>100});
  const send=(action,seat,more={})=>arena.handle({action,code:seat?.code,secret:seat?.secret,...more},"test");
  const a=await send("create",null,{site:5}),b=await send("join",a,{site:2});
  assert.equal(b.state.site,5);
  const gallery=displayCase({...newSave.heist(),collection:8});
  for(const invalid of [{rank:10},{collection:-1},{collection:2**22},{style:4}]){
    assert.equal((await send("exhibit",a,{gallery:{...gallery,...invalid}})).state.shared,false);
  }
  await send("exhibit",a,{gallery:{...gallery,xp:97}});
  assert.deepEqual((await send("resume",b)).state.guestGallery,gallery);
  await send("exhibit",a,{gallery:null});
  assert.equal((await send("resume",b)).state.guestGallery,null);
  await send("exhibit",a,{gallery});
  await send("ready",a,{match:0});
  assert.ok(!("guestGallery" in (await send("ready",b,{match:0})).state));
  const x=await send("quick");
  assert.equal((await send("exhibit",x,{gallery})).state.shared,false);
});
test("Career validation, rank rewards, rarest item, replay protection and no duplicate discovery XP",()=>{
  let save=newSave.heist();
  for(const [index,xp] of milestones.entries()){
    assert.equal(levelOf(xp),index);
    assert.ok(validAdventure("heist",{...save,xp,style:index}));
  }
  for(const invalid of [{collection:2**22},{site:6},{wins:1},{style:1},{recent:["bad!"]}]){
    assert.equal(validAdventure("heist",{...save,...invalid}),false);
  }
  const s=start(5),caseId=take(s,0);
  s.cases[caseId].art=21;
  assert.equal(recordTour(save,view(s,0),0),undefined);
  move(s,0,"exit");wait(s,15000);
  const result=view(s,0),record=recordTour(save,result,0);
  assert.equal(record.next.collection,1<<21);
  assert.equal(record.next.wins,1);assert.equal(record.xp,85);
  save=record.next;
  assert.equal(recordTour(save,result,0),undefined);
  for(let i=0;i<40;i++){
    const next=recordTour(save,{...result,receipt:"new-"+i},0);
    assert.equal(next.xp,70);save=next.next;
  }
  assert.equal(save.recent.length,32);
  assert.ok(validAdventure("heist",save));
});
test("Practice plays the same commands and produces a real vault and a banked 550",()=>{
  const s=lesson(0);
  for(const [op,n] of [["go",4],["key",3],["key",5],["key",7],["key",0],["go",2],["power",1]]){
    assert.equal(guide(view(s,0))[3],op+"-"+n);
    assert.ok(move(s,0,op,n));lessonRival(s);
  }
  assert.equal(s.cases[9].value,1200);
  assert.equal(guide(view(s,0))[3],"escape");
  move(s,0,"escape",1);lessonRival(s);wait(s,10000);
  assert.equal(s.players[0].secured,550);
});
