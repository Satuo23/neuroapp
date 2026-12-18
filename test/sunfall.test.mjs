import test from "node:test";
import assert from "node:assert/strict";
import {EventEmitter} from "node:events";
import {createArena} from "../rift.mjs";
import {predictor} from "../assets/sunfall/controls.js";
import * as rules from "../assets/sunfall/rules.js";
const {W,H,match,ready,advance,apply,forecast,landing,command,clusters,lead,pair,plan,cellsOf}=rules;

function start(){
  const s=match({seed:5});
  ready(s,0,0);ready(s,1,0);advance(s,2600);
  return s;
}
function play(s,k,i=0){return apply(s,i,k,s.players[i].n);}

test("Sunfall gives both sides identical bags and a two-wave opening across palettes",()=>{
  for(let seed=0;seed<100;seed++){
    const s=match({seed});
    const [a,b]=s.players;
    assert.deepEqual(a,b);
    assert.equal(forecast(a).power,4);
    a.x--;
    const f=forecast(a);
    assert.equal(f.power,12);
    assert.equal(f.removed,8);
    assert.equal(f.waves.length,2);
    assert.ok(clusters(f.grid).every(g=>g.length<4));
    assert.equal(b.x,3);
    const bag=Array.from({length:8},(_,i)=>pair(seed,i+1)).flat();
    for(const k of [1,2,3,4])assert.equal(bag.filter(j=>j===k).length,4);
  }
});
test("Orthogonal adjacency excludes diagonal gems and does not wrap between rows",()=>{
  const grid=Array(W*H).fill(0);
  for(const i of [0,W+1,2*W+2,3*W+3,5*W-1,5*W])grid[i]=1;
  assert.ok(clusters(grid).every(g=>g.length===1));
  grid[1]=grid[2]=1;
  assert.equal(clusters(grid)[0].length,4);
});
test("Split landing handles both vertical orders, rotations kick away from walls and swap expires",()=>{
  const s=start(),p=s.players[0],gems=p.gems;
  p.grid.fill(0);p.grid[(H-1)*W+3]=4;
  assert.deepEqual(landing(p).map(g=>g[1]),[H-2,H-1]);
  assert.ok(play(s,"spin"));
  assert.deepEqual(landing(p).map(g=>g[1]),[H-3,H-2]);
  assert.ok(play(s,"spin"));assert.ok(play(s,"spin"));
  assert.deepEqual(landing(p).map(g=>g[1]),[H-2,H-3]);
  while(play(s,"left")){}
  assert.equal(p.x,0);
  assert.ok(play(s,"reverse"));
  assert.equal(p.x,1);
  assert.ok(play(s,"swap"));assert.ok(!play(s,"swap"));
  assert.deepEqual(p.next,gems);
  play(s,"drop");
  assert.deepEqual(p.gems,gems);assert.ok(!p.swapped);
});
test("Server gravity respects the countdown, landing adjustment, pause and a single automatic lock",()=>{
  const s=match();
  ready(s,0,100);ready(s,1,200);
  assert.ok(!play(s,"drop"));
  advance(s,2800);
  while(play(s,"down")){}
  advance(s,3160);
  assert.equal(s.players[0].n,0);
  play(s,"left");
  advance(s,3300);
  rules.pause(s);advance(s,13300);
  assert.equal(s.t,500);
  assert.ok(!play(s,"right"));
  rules.resume(s,13300);
  advance(s,13620);
  assert.equal(s.players[0].n,1);
  assert.equal(s.players[0].score,12);
  assert.equal(s.players[0].highlight.points,12);
});
test("A successful drop moves the same sun for both players, including double time and spills",()=>{
  const s=start(),[a,b]=s.players;
  play(s,"left");play(s,"drop");
  assert.equal(lead(s),12);assert.equal(lead(s,1),-12);
  s.t=75000;play(s,"left",1);play(s,"drop",1);
  assert.equal(b.score,24);assert.equal(lead(s,1),12);
  a.grid.fill(0);
  for(let y=1;y<H;y++)a.grid[y*W+3]=1+y%2;
  a.gems=[3,4];
  play(s,"drop");
  assert.equal(a.spills,1);assert.equal(lead(s,1),24);
  assert.ok(a.grid.every(v=>!v));
});
test("Reaching the goal, timeout draws and fresh rematches are authoritative",()=>{
  const s=start();
  s.players[0].score=44;play(s,"drop");
  assert.equal(s.phase,"end");assert.equal(s.winner,0);
  assert.ok(!play(s,"drop",1));
  ready(s,0,3000);ready(s,1,3100);
  assert.equal(s.match,2);assert.equal(s.players[0].score,0);
  assert.equal(s.players[0].highlight,null);
  advance(s,97000);
  assert.equal(s.phase,"end");assert.equal(s.winner,-1);assert.equal(s.reason,"time");
});
test("Local prediction survives an old frame, partial acknowledgement and duplicate transmission",()=>{
  const s=start(),client=predictor(0);
  const snap=()=>structuredClone(rules.view(s));
  client.sync(snap());
  const old=snap();
  client.push("left");client.push("drop");client.push("right");
  const keys=client.batch();
  assert.equal(client.current().players[0].score,12);
  assert.equal(s.players[0].score,0);
  command(s,0,{keys:keys.slice(0,1)});
  client.sync(snap());client.sync(old);
  assert.equal(client.batch().length,2);
  assert.equal(client.current().players[0].x,4);
  const retry=client.batch();
  command(s,0,{keys:retry});command(s,0,{keys:retry});
  client.sync(snap());
  assert.equal(client.batch().length,0);
  assert.equal(s.players[0].n,1);
  assert.equal(s.players[0].score,12);
  command(s,0,{keys:[[4,0,"drop"]]});
  assert.equal(s.players[0].n,1);
  assert.ok(!command(s,0,{keys:[[5,1,"score"]]}));
});
test("All solo levels use legal actions, giving exactly the predicted stack",()=>{
  for(const level of [0,1,2]){
    const s=start();
    let count=0;
    while(s.phase==="play"&&count++<20){
      const path=plan(s.players[0],level,()=>.91);
      const last=path.pop();
      for(const k of path)assert.ok(play(s,k));
      const p=s.players[0];
      for(const [x,y] of cellsOf(p))assert.ok(x>=0&&x<W&&y>=0&&y<H&&!p.grid[y*W+x]);
      const predicted=forecast(p);
      assert.ok(play(s,last));
      if(!p.last.spill)assert.deepEqual(p.grid,predicted.grid);
    }
    assert.ok(count>1);
  }
});
test("Private duel syncs inputs, reconnects both sides, rejects stale rounds and releases the room",async()=>{
  let time=20;
  const arena=createArena({rules,clock:()=>time});
  const send=(action,{code,secret}={},data={})=>arena.handle({action,code,secret,...data},"local",new EventEmitter());
  const a=await send("create"),b=await send("join",{code:a.code});
  await send("ready",a,{match:1});await send("ready",b,{match:1});
  time+=2680;arena.tick();
  const frame=await send("resume",b);
  const watch=send("watch",b,{version:frame.version});
  const keys=[[1,0,"left"],[2,0,"drop"]];
  const accepted=await send("move",a,{keys,match:1,score:500});
  assert.equal(accepted.state.players[0].score,12);
  time+=180;arena.tick();
  assert.equal((await watch).state.players[0].score,12);
  assert.equal((await send("resume",a)).state.players[0].ack,2);
  assert.equal((await send("move",b,{keys,match:0})).state.players[1].score,0);
  await send("leave",b);
  await assert.rejects(send("resume",a),{status:410});
});
