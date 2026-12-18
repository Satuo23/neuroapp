import test from "node:test";
import assert from "node:assert/strict";
import {EventEmitter} from "node:events";
import {player,start,advance,move,view,evaluate,base,INTRO} from "../assets/mine/rules.js";
import {stock,keyWinners,planJump} from "../assets/mine/keys.js";
import {highlights} from "../assets/mine/moments.js";
import {createMine} from "../mine.mjs";

const game=()=>{
  const s=start([player(0),player(1)],2,0);
  advance(s,INTRO);return s;
};
const send=(s,i,d)=>move(s,i,{round:s.round,match:s.match,...d},s.deadline-1);
const pick=(s,i,n,bid=0,seq=1)=>send(s,i,{op:"pick",seq,n,bid});
const step=s=>advance(s,s.deadline);

test("Highest key bid alone takes a pile, ties carry forward, other prizes resolve independently",()=>{
  assert.deepEqual(evaluate(base,[0,0,0,1,1,2],[1,0,2,2,2,1]),{
    counts:[3,2,1],earnings:[0,0,1000,0,0,300],next:[1000,900,300]});
  assert.deepEqual(keyWinners([0,0,0],[1,1,2]),[2,-1,-1]);
  assert.deepEqual(keyWinners([1,1,1],[2,1,2]),[-1,-1,-1]);
  assert.deepEqual(keyWinners([-1,1,2],[0,0,0]),[-1,1,2]);
  for(let n=0;n<729;n++){
    const bids=Array.from({length:6},(_,i)=>Math.floor(n/3**i)%3);
    const top=Math.max(...bids);
    const winners=bids.flatMap((b,i)=>b===top?[i]:[]);
    const scored=evaluate(base,[0,0,0,0,0,0],bids);
    assert.equal(scored.earnings.reduce((a,b)=>a+b,0),winners.length===1?1000:0);
    if(winners.length===1)assert.equal(scored.earnings[winners[0]],1000);
  }
});

test("Only the final valid bid spends keys, even if uncontested. Misses cost zero",()=>{
  const s=game();
  for(const bid of [-1,3,1.5,"1",null,true,Infinity,NaN])assert.equal(pick(s,0,0,bid),false);
  assert.ok(pick(s,0,0,2));
  assert.ok(pick(s,0,1,0,3));
  assert.ok(!pick(s,0,2,1,2));
  assert.ok(pick(s,0,2,2,4));
  assert.equal(view(s,0).bid,2);
  assert.equal(view(s,0).players[0].keys,stock);
  step(s);
  assert.deepEqual(s.players.map(p=>p.keys),[1,3]);
  assert.deepEqual(s.history[0].bids,[2,0]);
  assert.deepEqual(s.history[0].earnings,[300,0]);
  step(s);step(s);
  assert.ok(!pick(s,0,0,2));
  assert.ok(pick(s,0,0,1));assert.ok(pick(s,1,0,1));
  step(s);
  assert.deepEqual(s.players.map(p=>p.keys),[0,2]);
  assert.deepEqual(s.history[1].earnings,[0,0]);
  step(s);assert.ok(!pick(s,0,1,1));assert.ok(pick(s,0,1,0));
});
test("A private bid neither wakes a rival's poll nor changes public stock. Resume restores the whole move",async()=>{
  let t=0;
  const room=createMine({clock:()=>t});
  const call=(seat,action,d={})=>room.handle({code:seat?.code,secret:seat?.secret,action,...d},"test",new EventEmitter());
  const a=call(null,"create"),b=call(a,"join");
  call(a,"start");t=INTRO;room.tick();
  const before=call(b,"resume");
  const watch=call(b,"watch",{version:before.version});
  const d={match:1,round:1,n:0,op:"pick",bid:2,seq:1};
  call(a,"move",d);
  assert.deepEqual(call(b,"resume"),before);
  call(a,"move",{...d,op:"point",n:2,seq:3});
  const notice=await watch;
  assert.equal(notice.state.players[0].signal,2);
  assert.equal(notice.state.players[0].keys,3);
  assert.equal(notice.state.bid,0);assert.equal(notice.state.choice,-1);
  assert.deepEqual(notice.state.trail,[]);
  call(a,"move",{...d,n:1,seq:2,bid:1});
  const {state}=call(a,"resume");
  assert.deepEqual([state.choice,state.bid,state.ack],[1,1,2]);
  call(b,"move",{...d,n:1});
  t=state.deadline;room.tick();
  const result=call(a,"resume").state;
  assert.deepEqual(result.last.earnings,[0,600]);
  assert.deepEqual(result.last.bids,[1,2]);
  assert.deepEqual(result.trail,[[1,1]]);
  assert.deepEqual(result.players.map(p=>p.keys),[2,1]);
});
test("Mutual trust refunds one after spending, capped at three. Broken and missed deals pay nothing",()=>{
  for(const [n,expected] of [[1,[1,0]],[0,[0,0]],[-1,[0,0]]]){
    const s=game();
    pick(s,0,1,1);step(s);step(s);
    assert.ok(send(s,0,{op:"offer",peer:1,mine:0,theirs:1}));
    assert.ok(send(s,1,{op:"accept",peer:0}));
    step(s);
    pick(s,0,0,1);if(n>=0)pick(s,1,n);
    step(s);const h=s.history[1];
    assert.deepEqual(h.refunds,expected);
    assert.equal(s.players[0].keys,1+expected[0]);assert.equal(s.players[1].keys,3);
    advance(s,s.deadline-1);assert.equal(s.players[0].keys,1+expected[0]);
  }
});
test("Trail shows only the two latest reveals. Preview matches next payouts, including double loot",()=>{
  const s=game();let preview;
  for(let round=1;round<=7;round++){
    if(s.phase==="deal"){
      if(round===7){
        send(s,0,{op:"offer",peer:1,mine:0,theirs:1});send(s,1,{op:"accept",peer:0});
      }
      step(s);
    }
    if(preview)assert.deepEqual(preview,s.values);
    assert.deepEqual(view(s,0).trail,s.history.slice(-2).map(h=>h.picks));
    pick(s,0,0,round===7?2:0);pick(s,1,1,round===7?1:0);
    step(s);
    preview=view(s,0).preview;
    if(round===6)assert.deepEqual(preview,[2000,1200,2400]);
    step(s);
  }
  assert.equal(preview,null);
  assert.deepEqual(s.history[6].refunds,[0,0]);
  assert.deepEqual(s.players.map(p=>p.keys),[1,2]);
  const fresh=start(s.players,2,0,2);
  assert.deepEqual(fresh.players.map(p=>p.keys),[3,3]);
  assert.deepEqual(view(fresh,0).trail,[]);
});
test("Key winners earn Locksmith credit without fictitious shared losses",()=>{
  const s=game();pick(s,0,2,1);pick(s,1,2,0);step(s);
  const {scene,awards}=highlights(s.history);
  assert.equal(scene.locksmith,0);
  assert.deepEqual(awards.find(a=>a.kind==="lock").ids,[0]);
  assert.ok(!awards.some(a=>a.kind==="rivals"||a.kind==="crash"));
});
test("Bots plan with public resources and never overspend",()=>{
  const players=[player(1,true,true),player(2)];
  const info={players,history:[],round:7,rounds:7,values:base};
  const plan=()=>planJump(info,0,0,0,()=>.5);
  players[1].keys=0;assert.equal(plan().bid,1);
  players[1].keys=1;assert.equal(plan().bid,2);
  players[0].keys=0;assert.equal(plan().bid,0);
  for(let size=2;size<=6;size++){
    const s=start([],size,0);advance(s,100000);
    for(const [i,p] of s.players.entries()){
      assert.ok(p.keys>=0&&p.keys<=stock);
      assert.equal(stock-p.keys,s.history.reduce((n,h)=>n+h.bids[i],0));
    }
  }
});
