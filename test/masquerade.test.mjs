import test from "node:test";
import assert from "node:assert/strict";
import {EventEmitter} from "node:events";
import {createArena} from "../rift.mjs";
import * as rules from "../assets/masquerade/rules.js";

const {match,ready,command,advance,pause,resume,view,unlockAt}=rules;
function seeded(seed=28){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
function start(seed,solo=false){
  const s=match({random:seeded(seed),solo});
  ready(s,0,0);
  if(!solo)ready(s,1,0);
  advance(s,3000);
  return s;
}
const elapsed=(s,t)=>advance(s,3000+Math.round(t*1000));

test("The invitation hides both masks, routes and instructions until the countdown",()=>{
  const s=match();
  assert.deepEqual(Object.keys(view(s,0)),["phase","match","ready"]);
  ready(s,1,0);
  assert.equal(s.phase,"lobby");
  ready(s,0,1250);
  assert.equal(command(s,0,{kind:"expose",id:s.players[1]}),false);
  advance(s,4250);
  const a=view(s,0),b=view(s,1);
  assert.equal(a.t,0);
  assert.notEqual(a.me,b.me);
  assert.deepEqual(a.crowd,b.crowd);
  assert.equal(a.crowd.length,24);
  assert.ok(a.crowd.every(p=>p.length===5&&p.every(Number.isFinite)));
  assert.equal(new Set(a.jobs).size,3);
  for(const key of ["result","players","exits","people","paths","suspects","random"])assert.ok(!(key in a));
});

test("The four acts have varied social behaviour, bounded movement and staggered exits",()=>{
  const s=start(4);
  let dances=0,talks=0,first=0,last=0,prior=0;
  const original=view(s,0).crowd;
  for(let i=1;i<=180;i++){
    elapsed(s,i/2);
    for(const a of s.people){
      assert.ok(a.x>=101&&a.x<=899&&a.y>=212&&a.y<=740);
      assert.ok(Math.hypot(a.vx,a.vy)<=a.speed+.01);
      if(a.partner>=0){
        assert.equal(s.people[a.partner].partner,a.id);
        if(a.pair.dance)dances++;else talks++;
      }
    }
    const exits=s.people.filter(a=>a.away).length;
    if(exits>prior){first||=s.t;last=s.t;prior=exits;}
    if(i===40)assert.ok(s.people.every(a=>Math.hypot(a.x-original[a.id][0],a.y-original[a.id][1])>1));
    if(i===50)assert.equal(s.act,1);
    if(i===80)assert.equal(s.act,2);
  }
  assert.ok(dances&&talks);
  assert.ok(first>=62&&last>first);
  assert.equal(prior,10);
  assert.ok(s.players.every(i=>!s.people[i].away));
  assert.equal(s.result.reason,"time");
  assert.equal(s.result.paths.length,182);
});

test("Orders require lingering, unlock over time and give only delayed witness evidence",()=>{
  const s=start(24);
  const target=s.jobs[0][0];
  command(s,0,{kind:"visit",id:target});
  while(!s.counts[0]&&s.t<18)elapsed(s,s.t+.05);
  assert.equal(s.counts[0],1);
  assert.deepEqual(view(s,1).clues,[]);
  const t=s.t;
  elapsed(s,t+2.95);
  assert.deepEqual(view(s,1).clues,[]);
  elapsed(s,t+3);
  const [c]=view(s,1).clues;
  assert.equal(c.id,target);
  assert.equal(new Set(c.masks).size,5);
  assert.ok(c.masks.includes(s.players[0]));
  assert.ok(!c.masks.includes(s.players[1]));
  elapsed(s,20.95);
  assert.equal(s.counts[0],1);
});

test("Each station can be reached through crowds, with an escape only after all three orders",()=>{
  const reached=new Set();
  for(let seed=0;seed<12;seed++){
    const s=start(seed);
    let order=-1;
    for(let i=0;i<=180;i++){
      elapsed(s,i/2);
      if(s.phase==="end")break;
      const n=s.counts[0];
      if(order!==n&&s.t>=(unlockAt[n]||0)){
        const id=s.jobs[0][n]??6;
        reached.add(id);
        command(s,0,{kind:"visit",id});order=n;
      }
    }
    assert.equal(s.result.reason,"escape","seed "+seed);
    assert.equal(s.result.winner,0);
    assert.equal(s.result.counts[0],3);
    assert.ok(s.t>43);
  }
  assert.equal(reached.size,7);
});

test("Solo rival can win by collecting secrets and the player can rematch",()=>{
  const s=start(32,true);
  elapsed(s,90);
  assert.equal(s.result.winner,1);
  assert.equal(s.result.reason,"escape");
  assert.ok(ready(s,0,94000));
  assert.equal(s.match,2);
  assert.equal(s.phase,"play");
  assert.equal(view(s,0).result,undefined);
  assert.deepEqual(s.counts,[0,0]);
});

test("Paused time never advances the ballroom. False accusations cost the round",()=>{
  const s=start(40);
  elapsed(s,6);
  pause(s);elapsed(s,40);
  assert.equal(s.t,6);
  assert.ok(!command(s,1,{kind:"walk",x:200,y:500}));
  resume(s,43000);advance(s,43100);
  assert.equal(s.t,6.1);
  const id=s.people.find(a=>!s.players.includes(a.id)).id;
  for(const invalid of [null,44,s.players[0],-1,NaN,"1"])assert.ok(!command(s,0,{kind:"expose",id:invalid}));
  assert.ok(!command(s,0,{kind:"walk",x:Infinity,y:450}));
  assert.ok(command(s,0,{kind:"expose",id}));
  assert.equal(s.result.winner,1);
  assert.equal(s.result.target,id);
  assert.ok(!command(s,0,{kind:"expose",id:s.players[1]}));
});

test("Online room hides move timing and gives a consistent result, rematch and stale command rejection",async()=>{
  let now=100;
  const arena=createArena({rules,clock:()=>now});
  const post=(action,{code,secret}={},extra={})=>arena.handle({action,code,secret,...extra},"local",new EventEmitter());
  const a=await post("create");
  const b=await post("join",{code:a.code});
  await post("ready",a,{match:1});await post("ready",b,{match:1});
  now+=3100;arena.tick();
  const first=await post("resume",a);
  const second=await post("resume",b);
  const move=await post("move",a,{match:1,kind:"walk",x:440,y:600});
  assert.equal(move.version,first.version);
  assert.equal(second.version,first.version);
  assert.ok(!("players" in move.state));
  const watch=post("watch",b,{version:second.version});
  const win=await post("move",a,{match:1,kind:"expose",id:second.state.me,winner:1});
  assert.equal(win.state.result.winner,0);
  assert.deepEqual((await watch).state.result,win.state.result);
  await post("ready",b,{match:1});await post("ready",a,{match:1});
  now+=3600;arena.tick();
  const latest=await post("resume",b);
  const stale=await post("move",a,{match:1,kind:"expose",id:latest.state.me});
  assert.equal(stale.state.match,2);
  assert.equal(stale.state.phase,"play");
  assert.equal(stale.state.result,undefined);
  await post("leave",a);
  assert.deepEqual(await post("watch",b,{version:latest.version}),{closed:true});
  await assert.rejects(post("resume",b),{status:410});
});
