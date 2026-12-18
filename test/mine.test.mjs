import test from "node:test";
import assert from "node:assert/strict";
import {EventEmitter} from "node:events";
import {DEAL,audit,botPledge} from "../assets/mine/deals.js";
import {highlights} from "../assets/mine/moments.js";
import {trajectory} from "../assets/mine/stunts.js";
import {createMine} from "../mine.mjs";
import {player,start,advance,move,view,evaluate,decide,record,base,INTRO,PICK,SHOW} from "../assets/mine/rules.js";
import {newSave,validAdventure} from "../assets/modules/frontier-state.js";

const run=()=>start([player(0),player(1)],2,0);
const pick=(n,seq=1,round=1,op="pick")=>({op,n,seq,round,match:1});

test("Only an uncontested pick pays. Unclaimed piles grow by half their base amount",()=>{
  assert.deepEqual(evaluate(base,[0,0,1,2]),{counts:[2,1,1],earnings:[0,0,600,300],next:[1500,600,300]});
  assert.deepEqual(evaluate(base,[0,0,-1,0,2,2]),{counts:[3,0,2],earnings:[0,0,0,0,0,0],next:[1500,900,450]});
  assert.deepEqual(evaluate([4000,600,900],[0,2]).next,[1000,900,300]);
});
test("Private picks stay private even if changed. Public bluffs and reactions do not change them",()=>{
  const s=run();
  assert.equal(move(s,0,pick(0),1),false);
  advance(s,INTRO);
  const before=view(s,1);
  assert.ok(move(s,0,pick(0),INTRO));
  assert.ok(move(s,0,pick(2,2),INTRO));
  assert.deepEqual(view(s,1),before);
  assert.ok(move(s,0,pick(1,3,1,"point"),INTRO));
  assert.ok(move(s,0,pick(4,4,1,"quip"),INTRO));
  const theirs=view(s,1);
  assert.equal(theirs.players[0].signal,1);assert.equal(theirs.players[0].quip,4);
  assert.equal(theirs.choice,-1);assert.equal(view(s,0).choice,2);
  assert.ok(!theirs.history&&!theirs.last&&!theirs.choices&&!theirs.plans);
  advance(s,INTRO+PICK);
  assert.deepEqual(view(s,1).last.picks,[2,-1]);
  assert.deepEqual(view(s,1).last.earnings,[300,0]);
});
test("No duplicate, invalid, early, late or cross-round moves score",()=>{
  const s=run();advance(s,INTRO);
  for(const d of [pick(-1),pick(3),pick(1.2),pick("1"),pick(1,1,2),pick(2,0),pick(0,1,1,"rank"),{...pick(1),match:0}]){
    assert.equal(move(s,0,d,INTRO),false);
  }
  assert.ok(move(s,0,pick(1),INTRO));
  assert.ok(!move(s,0,pick(2),INTRO));
  assert.ok(!move(s,0,pick(2,2),INTRO+PICK));
  advance(s,INTRO+PICK+SHOW);
  assert.equal(s.round,2);
  assert.equal(s.phase,"deal");
  assert.ok(!move(s,0,pick(0,2,2),s.deadline-1));
  advance(s,s.deadline);
  assert.ok(!move(s,0,pick(1,3),s.deadline-1));
  assert.ok(move(s,0,pick(0,2,2),s.deadline-1));
});
test("Seven rounds, exactly one double-value finale, no time extension or repeated scores",()=>{
  const s=run();
  let t=INTRO;
  for(let round=1;round<=7;round++){
    advance(s,t);
    if([2,4,7].includes(round)){
      assert.equal(s.phase,"deal");t+=DEAL;advance(s,t);
    }
    assert.equal(s.phase,"pick");assert.equal(s.deadline-t,5000);
    assert.equal(s.round,round);
    assert.equal(s.values[0],round===7?2000:1000);
    if(round===7)assert.deepEqual(s.values,[2000,4800,2400]);
    assert.ok(move(s,0,pick(0,1,round),t));
    advance(s,t+PICK-1);assert.equal(s.phase,"pick");
    advance(s,t+PICK);assert.equal(s.phase,"reveal");
    t+=PICK+SHOW;
  }
  advance(s,t);advance(s,t+50000);
  assert.equal(t,84900);assert.equal(s.phase,"end");assert.equal(s.players[0].score,8000);
  const summary=view(s,0);
  const save=record(newSave.mine(),summary,0);
  assert.equal(save.wins,1);assert.equal(save.totals[0],7);assert.equal(save.best,8000);
  assert.ok(validAdventure("mine",{...save,gold:true}));
  assert.ok(!validAdventure("mine",{...save,hero:1,gold:true}));
  assert.equal(record(save,summary,0),undefined);
});
test("Computer thieves pick on every turn without needing a human choice and use different strategies",()=>{
  const s=start([player(5)],6,0);advance(s,99000);
  assert.equal(new Set(s.players.map(p=>p.hero)).size,6);
  assert.equal(s.history.length,7);
  for(const {picks} of s.history){
    assert.equal(picks[0],-1);
    assert.ok(picks.slice(1).every(n=>n>=0&&n<3));
  }
  assert.equal(decide(0,1,base,[-1,-1],[],()=>0),0);
  assert.equal(decide(1,1,base,[-1,-1],[],()=>0),2);
  assert.equal(decide(2,1,base,[0,-1],[{picks:[0,1],signals:[0,-1]}],()=>0),1);
});
function arena(){
  let now=0;
  const a=createMine({clock:()=>now});
  return {send:(action,p,extra={})=>a.handle({action,code:p?.code,secret:p?.secret,...extra},"loopback",new EventEmitter()),
    tick:t=>{now=t;a.tick();}};
}
test("Six private seats, host control, private acknowledgements, reconnect and late joins",async()=>{
  const {send,tick}=arena();
  const host=send("create",null,{hero:2});
  const crew=Array.from({length:5},()=>send("join",host,{hero:2}));
  assert.throws(()=>send("join",host),/six seats/);
  assert.equal(send("start",crew[0]).state.phase,"lobby");
  const {state}=send("start",host,{size:2});
  assert.equal(state.players.length,6);
  assert.equal(new Set(state.players.map(p=>p.hero)).size,6);
  assert.throws(()=>send("join",host),/started/);
  assert.throws(()=>send("resume",{...host,secret:null}),/expired/);
  tick(INTRO);
  const a=send("resume",host);
  const watching=send("watch",crew[2],{version:a.version});
  assert.equal(send("move",host,pick(1)).version,a.version);
  assert.equal(send("resume",host).state.choice,1);
  assert.equal(send("resume",crew[0]).state.choice,-1);
  send("move",host,pick(0,2,1,"point"));
  const snap=await watching;
  assert.equal(snap.state.players[0].signal,0);assert.equal(snap.state.choice,-1);
  assert.equal(JSON.stringify(snap).includes(host.secret),false);
  for(const p of crew)send("move",p,pick(2));
  tick(INTRO+PICK);
  for(const p of crew)assert.deepEqual(send("resume",p).state.last.earnings,[600,0,0,0,0,0]);
});
test("Quick match pairs two people and closes to third parties. A submitted pick can survive reloading.",()=>{
  const {send,tick}=arena();
  const a=send("quick"),b=send("quick");
  assert.equal(a.code,b.code);assert.equal(b.state.phase,"intro");
  assert.throws(()=>send("join",a),/invitation/);
  tick(INTRO);send("move",a,pick(0));
  assert.equal(send("resume",a).state.choice,0);
  tick(13000);send("resume",a);
  assert.equal(send("resume",a).state.players[1].bot,true);
  send("resume",b);
  assert.equal(send("resume",a).state.players[1].bot,false);
});
test("Lobby transfers ownership. Mid-game exit leaves a playable crew and rematch works",()=>{
  const {send,tick}=arena(),x=send("create"),y=send("join",x),z=send("join",x);
  send("leave",x);
  assert.equal(send("resume",y).side,0);
  assert.equal(send("start",y,{size:4}).state.players.length,4);
  send("leave",z);
  for(let t=9000;t<85000;t+=9000){tick(t);send("resume",y);}
  tick(85000);
  const s=send("resume",y).state;
  assert.equal(s.phase,"end");assert.ok(s.players[1].bot);
  const next=send("again",y,{match:1}).state;
  assert.equal(next.match,2);assert.equal(next.phase,"intro");
  assert.ok(next.players.every(p=>!p.score));
  tick(121000);assert.throws(()=>send("resume",y),/left/);
});
test("A faster public bluff cannot swallow a late-arriving private tap",()=>{
  const s=run();advance(s,INTRO);
  assert.ok(move(s,0,pick(2,3,1,"point"),INTRO+1));
  assert.equal(view(s,0).ack,0);
  assert.ok(move(s,0,pick(1,2),INTRO+2));
  assert.ok(!move(s,0,pick(0,1),INTRO+3));
  assert.equal(view(s,0).choice,1);assert.equal(view(s,1).players[0].signal,2);
  assert.equal(view(s,0).revision,3);
});

const dealStart=INTRO+PICK+SHOW;
const request=(op,peer=1)=>({op,peer,mine:0,theirs:1,round:2,match:1});
test("Private offers stay between partners, including after a reload. A promise never locks a pick",()=>{
  const {send,tick}=arena(),a=send("create"),b=send("join",a),c=send("join",a);
  send("start",a);tick(6000);
  for(const p of [a,b,c])send("resume",p);
  tick(dealStart);
  const before=send("resume",c).state;
  send("move",a,request("offer"));
  assert.equal(send("resume",b).state.deal.status,"pending");
  assert.deepEqual(send("resume",c).state,before);
  send("move",b,request("accept",0));
  assert.deepEqual(send("resume",c).state,before);
  tick(dealStart+DEAL);
  const sealed=send("resume",b).state;
  assert.equal(sealed.deal.status,"sealed");
  assert.equal(sealed.choice,-1);
  assert.equal(send("resume",c).state.deal,null);
  send("move",a,pick(1,1,2));send("move",b,pick(1,1,2));
  assert.equal(send("resume",b).state.players[0].trust.broken,0);
  tick(dealStart+DEAL+PICK);
  const {last,players}=send("resume",c).state;
  assert.deepEqual(last.earnings,[0,0,0]);
  assert.deepEqual(players[0].trust,{kept:0,broken:1});
  assert.deepEqual(players[1].trust,{kept:1,broken:0});
  assert.equal(last.deals.length,1);
  assert.equal(audit(last,0).result,"broken");
});
test("Deals reject races, impersonation, duplicates, stale offers and impossible splits",()=>{
  const s=start([0,1,2,3].map(i=>player(i)),4,0);
  advance(s,dealStart);
  const m=(i,op,peer,extra={})=>move(s,i,{...request(op,peer),...extra},dealStart+200);
  for(const extra of [{peer:6},{peer:0},{peer:"1"},{mine:2.5},{theirs:0},{theirs:-1},{round:1},{match:2}]){
    assert.ok(!m(0,"offer",1,extra));
  }
  assert.ok(!move(s,0,request("offer"),s.deadline));
  assert.ok(m(0,"offer",1));
  assert.ok(!m(1,"offer",0));
  assert.ok(!m(0,"accept",1));assert.ok(!m(2,"accept",0));
  assert.ok(!m(2,"offer",1));assert.ok(!m(0,"offer",3));
  assert.ok(!m(1,"accept",3));assert.ok(m(1,"accept",0));
  assert.ok(!m(1,"decline",0));
  assert.ok(m(3,"offer",2));assert.ok(m(2,"decline",3));
  advance(s,s.deadline);
  assert.equal(view(s,2).deal,null);
  assert.equal(view(s,3).deal,null);
  assert.ok(!m(0,"offer",1));
  advance(s,s.deadline);
  assert.equal(view(s,2).last.deals.length,1);
  assert.equal(audit(s.history[1],0).result,"missed");
  assert.equal(s.players[0].trust.broken,0);
  advance(s,s.deadline);
  assert.equal(view(s,0).deal,null);
});
test("Bots can honor or break a deal without seeing the player's secret choice",()=>{
  const s=start([player(0)],2,0);
  advance(s,dealStart);advance(s,dealStart+2050);
  assert.equal(view(s,0).deal.from,1);
  assert.ok(move(s,0,request("accept"),dealStart+2070));
  advance(s,dealStart+2100);
  assert.equal(s.deadline,dealStart+3050);
  advance(s,s.deadline);
  const own=s.offers[1].mine;
  assert.equal(botPledge(s,1,()=>0),own);
  assert.notEqual(botPledge(s,1,()=>.99),own);
  advance(s,s.deadline);
  assert.ok(s.history[1].picks[1]>=0);
});
test("Expired, declined and passed deals cannot create a reputation or give away a proposal",()=>{
  for(const reply of ["pass","decline","ignore"]){
    const s=run();advance(s,dealStart);
    if(reply==="pass")move(s,0,request("pass"),dealStart);
    else move(s,0,request("offer"),dealStart);
    if(reply==="decline")move(s,1,request("decline",0),dealStart+20);
    advance(s,s.deadline);
    assert.equal(view(s,0).deal,null);
    advance(s,s.deadline);
    assert.deepEqual(s.history[1].deals,[]);
    assert.deepEqual(s.players[0].trust,{kept:0,broken:0});
  }
});
test("A match's highlights count real collisions, unduplicated missed prizes and successful bluffs",()=>{
  const event=(picks,signals,deals=[])=>({...evaluate(base,picks),values:base,picks,signals,deals});
  const history=[event([1,1,0,1],[-1,-1,2,0],[{from:0,to:1,mine:0,theirs:1}]),
    event([0,0,1,-1],[-1,1,1,-1]),event([2,1,-1,1],[-1,-1,-1,-1])];
  const {scene,awards}=highlights(history);
  assert.equal(scene.index,0);
  assert.deepEqual(scene.liars,[0]);
  const by=k=>awards.find(a=>a.kind===k);
  assert.equal(awards.length,6);
  assert.deepEqual(by("rivals").ids,[0,1]);assert.equal(by("rivals").missed,1600);
  assert.equal(by("lie").value,1);
  assert.deepEqual(by("bluff").ids,[2]);assert.equal(by("bluff").value,1);
  assert.equal(by("lucky").value,1000);assert.equal(by("grab").value,2);
  assert.deepEqual(by("crash").ids,[1]);
  assert.equal(highlights([event([-1,-1],[-1,-1])]).awards.length,0);
  const old=newSave.mine();delete old.kept;delete old.broken;
  assert.ok(validAdventure("mine",old));
  const save=record(old,{receipt:"test",players:[player(0),player(1)],phase:"end",history},0);
  assert.equal(save.broken,1);assert.ok(validAdventure("mine",save));
  assert.equal(record(save,{receipt:"test",phase:"end"},0),undefined);
  assert.equal(validAdventure("mine",{...save,kept:3}),false);
});
test("Each thief has a distinct trajectory and arrives back at the start on the same frame",()=>{
  const paths=[0,1,2,3,4,5].map(hero=>trajectory(hero,140,-280,0,true));
  assert.equal(new Set(paths.map(path=>path[13].transform)).size,6);
  for(const path of paths){
    assert.equal(path[24].x,140);assert.equal(path[24].y,-280);
    assert.ok(Math.abs(path.at(-1).x)<.001&&Math.abs(path.at(-1).y)<.001);
    assert.equal(path.at(-1).opacity,1);
  }
});
