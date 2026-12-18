import test from "node:test";
import assert from "node:assert/strict";
import * as L from "../assets/heist/locks.js";
import * as H from "../assets/heist/rules.js";
import {planTrack,rival} from "../assets/heist/rival.js";
import {createArena} from "../rift.mjs";

function start(a,b){
  const s=H.match();
  H.ready(s,0,0,{kit:a});H.ready(s,1,0,{kit:b});H.advance(s,1900);
  return s;
}
function move(s,i,op,n=0,epoch=s.players[i].epoch){
  return H.command(s,i,{op,n,seq:s.players[i].ack+1,epoch});
}
function one(s,kind){return s.cases.findIndex(c=>c.tier===1&&c.kinds[0]===kind);}
function keys(s,i){
  const lock=H.view(s,i).puzzle;
  if(lock.kind==="clock"||lock.kind==="crystal")return L.wheelPlan(lock);
  if(lock.kind==="mirror")return L.mirrorPlan(lock.grid);
  if(lock.kind==="threads")return L.threadPlan(lock.grid);
  if(lock.kind==="palace"){
    H.advance(s,s.at+s.players[i].wait-s.t);
    return [H.view(s,i).puzzle.grid.findIndex((x,k)=>lock.grid[k]!==x)];
  }
  if(lock.kind==="sigil")return lock.pattern.map(n=>lock.grid.indexOf(n));
  if(lock.kind==="track")return planTrack(lock.grid);
  H.advance(s,s.at+s.players[i].wait-s.t);
  return lock.pattern;
}
function solve(s,i){
  for(const n of keys(s,i))assert.ok(move(s,i,"key",n));
}

test("Museum has nine unique works, private contracts, and solvable circuits for both thieves",()=>{
  for(let round=0;round<80;round++){
    const s=start(),[a,b]=s.players;
    assert.equal(new Set(s.cases.map(c=>c.art)).size,9);
    assert.ok(a.marks.every(n=>!b.marks.includes(n)));
    for(const n of H.cells){
      const k=s.cases[n].kinds.indexOf("track");
      if(k===-1)continue;
      assert.deepEqual(a.puzzles[n][k].grid,b.puzzles[n][k].grid);
      assert.notEqual(a.puzzles[n][k].grid,b.puzzles[n][k].grid);
    }
    for(const p of [a,b]){
      assert.deepEqual(p.marks.map(n=>s.cases[n].tier),[1,2,3]);
      for(const lock of p.puzzles.flat().filter(l=>l.kind==="track")){
        assert.equal(H.flow(lock.grid).open,false);
        const turns=planTrack(lock.grid);
        assert.ok(turns.length);
        for(const n of turns)H.solveStep(lock,n);
        assert.ok(H.flow(lock.grid).open);
      }
    }
  }
});
test("Two thieves at one case, one award, no late keypress can steal or duplicate it",()=>{
  const s=start(),n=one(s,"sigil");
  for(const i of [1,0])move(s,i,"go",n);
  const [a,b]=s.players;
  const late=keys(s,1).at(-1),old=b.epoch;
  for(const k of keys(s,1).slice(0,-1))move(s,1,"key",k);
  solve(s,0);
  assert.equal(s.cases[n].owner,0);
  assert.equal(a.score,200+(a.marks.includes(n)?H.BONUS:0));
  assert.equal(b.target,-1);
  assert.ok(!move(s,1,"key",late,old));
  assert.ok(!move(s,1,"go",n));
  assert.equal(b.score,0);
});
test("A phantom hides the real destination for nine seconds without exposing either private board",()=>{
  const s=start(),n=one(s,"echo"),k=one(s,"track");
  move(s,0,"go",n);move(s,0,"fake",k);
  assert.equal(H.view(s,0).players[0].trail.n,n);
  const theirs=H.view(s,1);
  assert.equal(theirs.players[0].trail.n,k);
  for(const prop of ["marks","fake","keys","puzzles","decoys","target","ack"])assert.ok(!(prop in theirs.players[0]));
  assert.equal(theirs.puzzle,undefined);
  assert.equal(theirs.fake,null);
  assert.ok(!move(s,0,"fake",k));
  H.advance(s,s.at+9000);
  assert.equal(H.view(s,1).players[0].trail.n,n);
});
test("Echo cannot be entered early, wrong answers restart it and replay never reveals other locks",()=>{
  const s=start(),n=one(s,"echo");
  move(s,0,"go",n);
  const first=H.view(s,0).puzzle.pattern[0];
  assert.ok(!move(s,0,"key",first));
  H.advance(s,s.at+4000);
  assert.ok(!H.view(s,0).puzzle.pattern);
  assert.ok(move(s,0,"key",(first+1)%9));
  assert.equal(s.players[0].bad,1);
  assert.ok(!move(s,0,"replay"));
  H.advance(s,s.at+4000);
  assert.ok(move(s,0,"replay"));
  solve(s,0);
  assert.equal(s.cases[n].owner,0);
});
test("Batched taps are idempotent and cannot spill into another lock, progress survives travel",()=>{
  const s=start(),n=s.cases.findIndex(c=>c.tier>1&&c.kinds[0]==="sigil");
  move(s,0,"go",n);
  const moves=[...keys(s,0),1].map((n,j)=>({op:"key",n,seq:j+2,epoch:1}));
  assert.ok(H.command(s,0,{moves}));
  const after=H.view(s,0);
  assert.equal(after.keys[n],1);
  assert.equal(after.bad,0);
  assert.ok(!H.command(s,0,{moves}));
  assert.deepEqual(H.view(s,0),after);
  move(s,0,"back");move(s,0,"go",n);
  assert.equal(s.players[0].keys[n],1);
  assert.equal(H.view(s,0).puzzle.kind,s.cases[n].kinds[1]);
});
test("First exit shortens the clock, pause preserves it, timeout halves only the late player's haul",()=>{
  const s=start(),[a,b]=s.players;
  assert.ok(!move(s,0,"exit"));
  for(const i of [0,1]){move(s,i,"go",one(s,i?"track":"sigil"));solve(s,i);}
  move(s,0,"exit");
  assert.equal(s.until-s.t,H.EXIT);
  assert.ok(!move(s,0,"go",one(s,"echo")));
  H.pause(s);H.advance(s,200000);
  assert.equal(s.until-s.t,H.EXIT);
  H.resume(s,200000);H.advance(s,200000+H.EXIT);
  assert.equal(a.secured,a.score);assert.equal(b.secured,b.score/2);
  H.ready(s,0,250000);H.ready(s,1,250000);
  assert.equal(s.match,2);assert.equal(s.players[0].score,0);
  assert.equal(s.until,H.DURATION);
  assert.ok(!move(s,1,"go",0));
});
test("Emptying the gallery secures both hauls",()=>{
  const s=start();
  for(const n of [...H.cells,H.VAULT]){
    move(s,n%2,"go",n);
    for(let j=0;j<s.cases[n].tier;j++)solve(s,n%2);
  }
  assert.equal(s.reason,"empty");
  for(const p of s.players)assert.equal(p.secured,p.score);
});
test("All three solo opponents collect a prize from a legal start",()=>{
  for(const i of [0,1,2]){
    const s=start(),bot=rival(i);
    for(let t=2000;t<75000&&!s.players[1].score;t+=50){H.advance(s,t);bot(s);}
    assert.ok(s.players[1].score>0);
  }
});
test("Private room keeps seat-specific state through reload and refuses a previous match number",async()=>{
  let now=0;
  const arena=createArena({rules:H,clock:()=>now});
  const send=async(action,seat,more={})=>arena.handle({action,code:seat?.code,secret:seat?.secret,...more},"test");
  const host=await send("create"),guest=await send("join",host);
  await send("ready",host,{match:0});await send("ready",guest,{match:0});
  now=2200;
  const request={match:0,moves:[{op:"go",n:1,seq:1}]};
  assert.equal((await send("move",host,request)).state.target,-1);
  const mine=await send("move",host,{...request,match:1});
  assert.equal(mine.state.target,1);
  assert.equal((await send("resume",guest)).state.target,-1);
  assert.deepEqual((await send("resume",host)).state.puzzle,mine.state.puzzle);
});

function unlockVault(s){
  for(const kind of ["sigil","track","echo"]){
    assert.equal(H.view(s,0).cases.length,9);
    assert.equal(move(s,0,"go",9),false);
    move(s,0,"go",one(s,kind));solve(s,0);
  }
  assert.equal(s.cases[9].value,1200);
}
test("The third theft unlocks one shared three-stage vault. A key cannot bypass it",()=>{
  const s=start();
  unlockVault(s);
  for(const i of [0,1]){
    move(s,i,"go",9);
    assert.equal(move(s,i,"power",1),false);
    assert.deepEqual(s.players[i].used,[]);
  }
  const a=s.players[0].score;
  solve(s,0);move(s,0,"back");move(s,0,"go",9);
  assert.equal(H.view(s,0).keys[9],1);
  solve(s,0);solve(s,0);
  assert.equal(s.players[0].score,a+1200);
  assert.equal(s.players[1].target,-1);
  assert.equal(move(s,1,"go",9),false);
  assert.equal(s.midnight,100+450+3*H.BEAT);
  assert.equal(s.until,H.DURATION);
  assert.ok(move(s,0,"go",s.cases.findIndex(c=>c.owner<0)));
  assert.ok(move(s,0,"power",1));
  assert.equal(move(s,0,"power",1),false);
});
test("Five instruments are offered every round. Every generated layout has a legal solution",()=>{
  for(let j=0;j<150;j++){
    const s=start();
    for(const kind of L.midnightKinds){
      const n=s.cases.findIndex(c=>c.kinds[0]===kind);
      assert.ok(n>=0);assert.ok(move(s,0,"go",n));
      const lock=H.view(s,0).puzzle;
      assert.equal(lock.kind,kind);
      assert.deepEqual(s.players[0].puzzles[n],s.players[1].puzzles[n]);
      if(kind==="mirror")assert.equal(L.beam(lock.grid).open,false);
      if(kind==="threads")assert.ok(L.crossings(lock.grid).red.size>0);
      const turns=keys(s,0);
      assert.ok(turns.length);
      for(const k of turns)assert.ok(move(s,0,"key",k));
      assert.equal(s.players[0].keys[n],1);
    }
  }
});
test("Memory Palace hides the replacement until the reveal, rejects early guesses and restarts on a miss",()=>{
  const s=start();
  const n=s.cases.findIndex(c=>c.kinds[0]==="palace");
  move(s,1,"go",n);
  const first=H.view(s,1).puzzle;
  assert.ok(!("replacement" in first)&&!("changed" in first));
  assert.equal(move(s,1,"key",0),false);
  H.advance(s,s.at+s.players[1].wait-s.t-300);
  assert.ok(H.view(s,1).puzzle.grid.every(k=>k===-1));
  H.advance(s,s.at+300);
  const next=H.view(s,1).puzzle;
  assert.equal(next.grid.filter((x,k)=>x!==first.grid[k]).length,1);
  assert.ok(move(s,1,"key",next.grid.findIndex((x,k)=>x===first.grid[k])));
  assert.equal(s.players[1].bad,1);
  assert.equal(H.view(s,1).puzzle.stage,"study");
});
test("Counterfeit disguises both ownership and payout. A second solve never awards the same prize",()=>{
  const s=start(["counterfeit","master"]);
  const n=one(s,"sigil");
  move(s,1,"go",n);
  move(s,0,"power",0);move(s,0,"go",n);move(s,0,"power",1);
  assert.equal(H.view(s,1).cases[n].owner,-1);
  assert.equal(H.view(s,1).players[0].score,0);
  assert.equal(H.view(s,1).replica,-1);
  assert.ok(s.players[0].score>=200);
  solve(s,1);
  assert.equal(H.view(s,1).cases[n].owner,0);
  assert.equal(s.players[1].score,0);
  assert.equal(H.view(s,1).fooled,true);
  assert.equal(H.view(s,1).players[0].score,s.players[0].score);
  assert.equal(s.midnight,null);
});
test("Monocle discloses Phantom and replicas, Blackout hides location for exactly eight active seconds",()=>{
  const s=start(["counterfeit","phantom"],["monocle","blackout"]);
  const n=one(s,"track");
  move(s,0,"power",0);move(s,0,"go",n);solve(s,0);
  move(s,0,"fake",one(s,"echo"));move(s,1,"go",n);
  assert.equal(H.view(s,1).exposed,null);
  move(s,1,"power",0);
  assert.equal(H.view(s,1).target,-1);
  assert.equal(H.view(s,1).exposed.trail.n,one(s,"echo"));
  assert.equal(H.view(s,1).players[0].trail.n,n);
  assert.equal(H.view(s,1).cases[n].owner,0);
  move(s,1,"power",1);
  H.advance(s,s.at+7999);
  assert.equal(H.view(s,0).players[1].trail,null);
  H.advance(s,s.at+1);
  assert.equal(H.view(s,0).players[1].trail.n,n);
});
test("Kits must contain two distinct abilities, stay private, and reset on rematch",()=>{
  const s=H.match();
  for(const kit of [["master"],["inside","inside"],["mist","blackout"],null,["master","phantom","inside"]]){
    assert.equal(H.ready(s,0,0,{kit}),false);
  }
  H.ready(s,0,0,{kit:["inside","master"]});
  assert.ok(!H.view(s,1).kits);
  H.ready(s,1,0);H.advance(s,2000);
  assert.equal(H.view(s,0).intel,null);
  assert.equal(move(s,0,"fake",4),false);
  assert.equal(move(s,0,"power",2),false);
  move(s,0,"power",0);
  assert.deepEqual(H.view(s,0).intel,s.players[1].marks);
  assert.equal(H.view(s,1).intel,null);
  assert.ok(!H.view(s,1).players[0].kit);
  H.advance(s,185000);
  H.ready(s,1,185000);H.ready(s,0,185000);
  assert.deepEqual(H.view(s,0).used,[]);
  assert.deepEqual(H.view(s,0).kit,H.starter);
  assert.equal(s.midnight,null);
});
