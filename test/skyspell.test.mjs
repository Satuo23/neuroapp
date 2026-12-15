import test from "node:test";
import assert from "node:assert/strict";
import {EventEmitter} from "node:events";
import {createArena} from "../rift.mjs";
import * as rules from "../assets/skyspell/rules.js";
import {clues} from "../assets/skyspell/clues.js";
import words from "../assets/skyspell/bank.js";
const {match,board,findPath,ready,advance,examine,scores,play,solutions,rivalMove,pause,resume}=rules;
function rng(){
  let x=227899;
  return ()=>((x=Math.imul(x,1664525)+1013904223)>>>0)/4294967296;
}
function game(){
  const s=match();
  ready(s,0,1000);ready(s,1,2000);
  assert.equal(s.phase,"count");
  assert.equal(s.letters,"");
  advance(s,5000,rng());
  return s;
}
test("Skyspell weaves five traceable clues, with no repeated contracts on rematch",()=>{
  const random=rng(),dictionary=new Set(words);
  assert.ok(dictionary.size>70000);
  for(const answer of Object.keys(clues)){
    assert.equal(answer.length,5);assert.ok(dictionary.has(answer));
  }
  let previous=[];
  for(let n=0;n<1000;n++){
    const s={...match(),...board(random,previous)};
    assert.equal(s.letters.length,25);
    assert.equal(new Set(s.targets).size,5);
    for(const word of s.targets){
      assert.ok(!previous.includes(word));
      assert.equal(examine(s,findPath(s.letters,word)).word,word);
    }
    previous=s.targets;
  }
});
test("Only valid, new words on adjacent, distinct tiles score",()=>{
  const s=game();
  for(const path of [null,"abc",[0,1],[0,1,0],[0,1,24],[0,1,2.1],[0,1,-1],[0,1,25],[0,1,"2"],Array(10).fill(5)]){
    assert.equal(play(s,0,s.turn,path,5100),false);
  }
  const path=findPath(s.letters,s.targets[0]);
  assert.equal(play(s,0,s.turn-1,path,5100),false);
  assert.equal(play(s,0,s.turn,path,5100),true);
  assert.equal(s.bank[0],8);
  assert.equal(play(s,1,s.turn,path,5200),false);
  assert.equal(play(s,0,s.turn,path,5600),false);
  assert.equal(play(s,1,s.turn,findPath(s.letters,s.targets[1]),s.until),false);
  assert.equal(s.moves.length,1);
});
test("Capturing a tile breaks a diagonal supply line without stealing banked points",()=>{
  const s=game();
  s.letters="XXXXXXCATXXXXXXXXXXXXXXXX";
  s.owner[0]=s.owner[6]=s.owner[12]=0;
  s.bank[0]=7;
  assert.equal(scores(s)[0].total,15);
  assert.equal(play(s,1,s.turn,[6,7,8],5400),true);
  assert.equal(s.moves[0].stolen,1);
  assert.deepEqual(scores(s).map(t=>t.total),[9,4]);
  s.owner[18]=s.owner[24]=s.owner[12]=1;
  assert.equal(scores(s)[1].bonus,5);
});
test("A pause preserves the board and timer, expires old inputs and supports rematches",()=>{
  const s=game(),letters=s.letters,turn=s.turn;
  const first=findPath(letters,s.targets[0]);
  play(s,0,s.turn,first,5500);
  pause(s,10000);resume(s,24000);advance(s,27000);
  assert.equal(s.letters,letters);
  assert.equal(s.until,82000);
  assert.equal(play(s,1,turn,findPath(letters,s.targets[1]),28000),false);
  advance(s,s.until);
  assert.equal(s.winner,0);
  assert.deepEqual(s.wins,[1,0]);
  ready(s,0,83000);ready(s,1,84000);advance(s,87000);
  assert.equal(s.moves.length,0);
  assert.deepEqual(s.wins,[1,0]);
  assert.notEqual(s.letters,letters);
  advance(s,s.until);
  assert.equal(s.winner,-1);
});
test("Bot moves are real legal words and missed words can be replayed",()=>{
  const s=game(),paths=solutions(s.letters);
  assert.ok(paths.size>90);
  for(const [word,path] of paths)assert.equal(examine(s,path).word,word);
  for(let level=0;level<=2;level++){
    const path=rivalMove(s,paths,level,rng());
    assert.equal(play(s,1,s.turn,path,10000+1000*level),true);
  }
});
test("Separate online queues, server validation and synchronized word captures",async()=>{
  let now=1000;
  const sky=createArena({rules,clock:()=>now}),rift=createArena({clock:()=>now});
  const post=async(arena,action,{code,secret}={},data={})=>
    structuredClone(await arena.handle({action,code,secret,...data},"local",new EventEmitter()));
  const a=await post(sky,"quick");
  const stranger=await post(rift,"quick");
  assert.equal(stranger.count,1);
  const b=await post(sky,"quick");
  assert.equal(b.code,a.code);
  await post(sky,"ready",a,{match:0});
  await post(sky,"ready",b,{match:0});
  now+=3000;sky.tick();
  const {state,version}=await post(sky,"resume",b);
  const turn=state.turn,path=findPath(state.letters,state.targets[0]);
  assert.equal((await post(sky,"keys",a,{turn,keys:"012"})).version,version);
  assert.equal((await post(sky,"word",a,{turn,path:[0,0,0],points:900})).version,version);
  const watch=post(sky,"watch",b,{version});
  now+=800;
  const accepted=await post(sky,"word",a,{turn,path,points:999});
  assert.equal(accepted.state.bank[0],8);
  assert.deepEqual((await watch).state,accepted.state);
  assert.equal((await post(sky,"word",b,{turn,path})).state.moves.length,1);
});
