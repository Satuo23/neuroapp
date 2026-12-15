import test from "node:test";
import assert from "node:assert/strict";
import {EventEmitter} from "node:events";
import {createArena} from "../rift.mjs";
import {match, challenge, ready, play, advance, route, PHOTO, GOAL} from "../assets/rift/rules.js";
import {validCode} from "../assets/rift/channel.js";

const solve = state => route(state).map(i => state.tiles[i]).join("");
function start() {
  const s = match();
  assert.equal(ready(s,0,0),true);
  assert.equal(ready(s,0,0),false);
  assert.equal(s.phase,"lobby");
  ready(s,1,0);
  assert.deepEqual(s.tiles,[]);
  assert.equal(play(s,0,s.turn,"0",2999),false);
  advance(s,3000);
  return s;
}

test("Rift rounds increase in length, reverse and skip only the decoy",()=>{
  for(let n=1;n<=9;n++)for(const random of [0,.32,.54,.9999]){
    const s=challenge(n,()=>random);
    assert.equal(s.reverse,[3,4,7,9].includes(n));
    assert.equal(s.skip>=0,n>=5);
    const order=route(s);
    assert.equal(order.length,n<=2?3:n<=6?4:5);
    assert.equal(order.includes(s.skip),false);
    assert.equal(order[0]===0,!s.reverse);
    assert.match(solve(s),/^[0-3]+$/);
    assert.doesNotMatch(solve(s),/(.)\1/);
  }
});

test("Rift penalties cost one step, retries are idempotent and close finishes replay",()=>{
  const s=start(), answer=solve(s);
  const prefix=answer.slice(0,2);
  play(s,0,s.turn,prefix,3400);
  assert.equal(play(s,0,s.turn,prefix[0],3401),false);
  const wrong=prefix+prefix[1];
  play(s,0,s.turn,wrong,3500);
  assert.equal(s.progress[0],1);
  assert.equal(play(s,0,s.turn,wrong,3600),false);
  assert.equal(s.errors[0],1);
  play(s,0,s.turn,wrong+answer.slice(1),3800);
  play(s,1,s.turn,answer,3800+PHOTO-1);
  advance(s,s.until);
  assert.equal(s.decision,"Photo tie");
  assert.deepEqual(s.score,[0,0]);
  advance(s,s.until);
  assert.equal(s.round,1);
  advance(s,s.until);
  assert.equal(play(s,0,s.turn-1,answer,s.opened+500),false);
});

test("Rift first to five, fastest solves and rematch series",()=>{
  const s=start();
  for(let n=1;n<=GOAL;n++){
    const at=s.opened+700-n;
    assert.equal(play(s,1,s.turn,solve(s),at),true);
    assert.equal(play(s,0,s.turn,solve(s),at+PHOTO),false);
    advance(s,s.until);
    assert.equal(s.score[1],n);
    advance(s,s.until);
    if(n<GOAL)advance(s,s.until);
  }
  assert.equal(s.phase,"over");
  assert.equal(s.best[1],695);
  const turn=s.turn;
  ready(s,1,50000);
  ready(s,0,50001);
  assert.deepEqual(s.wins,[0,1]);
  assert.deepEqual(s.score,[0,0]);
  assert.deepEqual(s.best,[0,0]);
  assert.equal(s.match,2);
  assert.ok(s.turn>turn);
});

test("Rift awards the lead at timeout and returns idle players to the lobby",()=>{
  const s=start();
  play(s,0,s.turn,solve(s)[0],s.until-1);
  advance(s,s.until);
  assert.equal(s.decision,"Time");
  for(let k=0;k<7;k++)advance(s,s.until);
  assert.equal(s.phase,"lobby");
  assert.deepEqual(s.ready,[false,false]);
});

function fixture(capacity) {
  let now=100;
  const arena=createArena({clock:()=>now,capacity});
  return {
    step(ms){now+=ms;arena.tick();},
    async send(action,seat={},data={}){
      const {code,secret}=seat;
      return structuredClone(await arena.handle({action,code,secret,...data},"local",new EventEmitter()));
    }
  };
}
test("Private rooms admit exactly two, keep seats private and never enter Quick Match",async()=>{
  const {send}=fixture(2);
  const host=await send("create");
  assert.ok(validCode(host.code));
  const quick=await send("quick");
  assert.notEqual(host.code,quick.code);
  await assert.rejects(send("join",quick),{status:404});
  await assert.rejects(send("create"),{status:503});
  assert.equal((await send("quick")).code,quick.code);
  const guest=await send("join",{code:host.code});
  assert.notEqual(host.secret,guest.secret);
  assert.ok(!JSON.stringify(guest).includes(host.secret));
  await assert.rejects(send("join",host),{status:409});
  await assert.rejects(send("resume",{code:host.code}),{status:403});
  assert.equal((await send("react",host,{index:2})).signals[0].index,2);
  assert.equal((await send("react",host,{index:5})).signals[0].index,2);
  const state=await send("resume",guest);
  const waiting=send("watch",guest,{version:state.version});
  await send("leave",host);
  assert.deepEqual(await waiting,{closed:true});
  await assert.rejects(send("resume",guest),{status:410});
});

test("Room watchers see the same board, recover after absence and expire",async()=>{
  const {send,step}=fixture();
  const a=await send("quick"), b=await send("quick");
  await send("ready",a,{match:0});
  const round=await send("ready",b,{match:0});
  const watch=send("watch",a,{version:round.version});
  step(3000);
  const {state}=await watch;
  assert.equal(state.phase,"live");
  assert.deepEqual((await send("resume",b)).state,state);
  step(300);
  const keys=solve(state).slice(0,2);
  await send("keys",b,{turn:state.turn,keys});
  assert.deepEqual((await send("resume",a)).state.progress,[0,2]);
  step(7000);
  await send("resume",a);
  step(1000);step(1650);step(1450);step(2000);
  assert.equal((await send("resume",a)).state.phase,"away");
  const returned=await send("resume",b);
  assert.equal(returned.state.phase,"count");
  assert.deepEqual(returned.state.score,[0,1]);
  assert.deepEqual(returned.state.tiles,[]);
  step(35001);
  await assert.rejects(send("resume",a),{status:410});
});
