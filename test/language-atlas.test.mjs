import test from "node:test";
import assert from "node:assert/strict";
import {readFile,stat} from "node:fs/promises";
import {journeys,spareCarriages,dispatches,fieldNotes,argumentsDeck} from "../assets/language/decks.js";
import {reviewPool,groups,passages,semanticBank} from "../assets/modules/content.js";
import clips from "../assets/voice-bank.js";

globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const {games}=await import("../assets/modules/data.js");
const {topics,totalFor}=await import("../assets/modules/races.js");
const {atlas,collection,seal}=await import("../assets/modules/atlas.js");
const {buildTrial}=await import("../assets/modules/trials.js");
const {orderFor,fluencyWords,matchesWord,reviewInterval}=await import("../assets/language/play.js");
const run=(id,count,mode=games[id-1].modes[0],opt={})=>{
  const memory={};
  return Array.from({length:count},(_,index)=>buildTrial({id,mode,level:4,index,opt,memory,total:count}));
};

test("nine illustrated stages, all modes launch, and game artwork stays out of the initial cache", async()=>{
  const {core,extras}=JSON.parse((await readFile("offline-files.js","utf8")).split(" = ")[1].split(";")[0]);
  assert.ok(core.includes("assets/modules/atlas.js"));
  assert.equal(Object.keys(atlas).length,9);
  for (const key of Object.keys(atlas)){
    const id=+key;
    const art="assets/language/"+id+".webp";
    assert.ok(extras.includes(art));
    assert.ok((await stat(art)).size<60000);
    for(const mode of games[id-1].modes){
      const trials=run(id,totalFor(id,mode),mode);
      for(const t of trials){
        assert.match(t.stim,/class="la-scene"/);
        assert.ok(t.prompt && t.choices.length);
        assert.doesNotMatch(t.stim,/\bundefined\b/);
        if(t.answer!==null)assert.ok(t.choices[t.answer]);
      }
    }
  }
});

test("recent prompts move behind unseen items and new ghost races replay the source cards",()=>{
  const dates=["2026-01-01","2026-01-02"];
  const prior=dates.map((date,i)=>({date,trials:[{cardId:i+1}]}));
  assert.deepEqual(orderFor(4,prior,a=>a.reverse()),[3,0,1,2]);
  for(const id of [30,34,36,38]){
    const trials=run(id,10),replay=run(id,10,undefined,{ghost:{trials}});
    assert.deepEqual(replay.map(t=>t.cardId),trials.map(t=>t.cardId));
    assert.deepEqual(replay.map(t=>t.question),trials.map(t=>t.question));
  }
});
test("all 120 star anchors are distinct and reverse clues are answerable",()=>{
  const trials=run(30,120,"120 concepts");
  assert.equal(new Set(trials.map(t=>t.target)).size,120);
  trials.forEach((t,i)=>{
    const [word,meaning]=semanticBank[t.cardId];
    assert.equal(t.choices[t.answer],i%3===2?word:meaning);
    assert.equal(new Set(t.choices).size,3);
  });
});
test("each train puzzle has three target segments and a unique near miss in both languages",()=>{
  assert.equal(journeys.length,40);
  for(const [i,mode] of games[34].modes.slice(0,2).entries()){
    const trials=run(35,journeys.length,mode);
    assert.equal(new Set(trials.map(t=>t.title)).size,40);
    for(const t of trials){
      const pair=journeys[t.cardId];
      assert.equal(t.title,pair[i].join(" "));
      assert.equal(t.solution,pair[1-i].join(" "));
      assert.equal(new Set([...pair[1-i],spareCarriages[t.cardId][1-i]]).size,4);
      assert.ok(t.validate());
      assert.equal(t.check(),false);
    }
  }
});
test("studio counts repeats once, keeps category matches separate and checks initial letters",()=>{
  assert.equal(Object.keys(groups).length,12);
  assert.deepEqual(fluencyWords("Cat, CAT.  horse\nfox!"),["cat","cat","horse","fox"]);
  const f={category:"Animals",dict:{cat:"Mammal"},accepted:{Animals:["capybara"]}};
  assert.ok(matchesWord(f,"cat")&&matchesWord(f,"capybara"));
  assert.ok(!matchesWord(f,"constructor"));
  assert.equal(matchesWord({...f,letter:true,category:"S"},"cat"),false);
});
test("the reading topic determines five questions and every broadcast has a recording",async()=>{
  assert.deepEqual(topics,[...fieldNotes,...passages].map(p=>p[0]));
  for(const topic of topics){
    const trials=run(33,5,"Standard",{topic});
    assert.equal(new Set(trials.map(t=>t.question)).size,5);
    assert.ok(trials.every(t=>t.condition===topic && new Set(t.choices).size===3));
  }
  const broadcasts=run(36,16);
  assert.equal(new Set(broadcasts.map(t=>t.title)).size,16);
  for(const p of [...passages,...fieldNotes])assert.ok((await stat(clips[p[2]])).size>5000);
  for(const [word] of reviewPool({}))assert.ok((await stat(clips[word])).size>2000);
});
test("each paper story keeps one subject across three increasingly short cuts",()=>{
  for(const [title,source,a,b,c,d,e,f] of dispatches){
    const counts=[source,a,c,e].map(s=>s.split(" ").length);
    assert.ok(counts.every((n,i)=>!i||counts[i-1]>n),title);
    assert.equal(new Set([a,b,c,d,e,f]).size,6);
  }
  const hand=run(37,3);
  assert.equal(new Set(hand.map(t=>t.title)).size,1);
  assert.ok(hand.every(t=>t.choices.length===2));
});
test("every gambit opens distinct positions and offers three distinct claims",()=>{
  const trials=run(38,argumentsDeck.length);
  assert.equal(new Set(trials.map(t=>t.cardId)).size,24);
  assert.ok(trials.every(t=>new Set(t.choices).size===3));
});
test("glasshouse draws due words first and schedules recall without changing practice preferences",()=>{
  const pool=reviewPool({});
  assert.equal(new Set(pool.map(([w])=>w)).size,90);
  assert.deepEqual(reviewInterval({},false,0),{days:0,due:600000});
  assert.deepEqual(reviewInterval({days:3},true,0),{days:6,due:518400000});
  const deck={prudent:{days:0,due:10},brief:{days:2,due:Date.now()+99999}};
  const due=reviewPool(deck);
  assert.equal(due[0][0],"prudent");
  assert.ok(!due.some(w=>w[0]==="brief"));
  for(const t of run(39,90)){
    assert.match(t.body,/_____/);
    assert.equal(t.choices[t.answer],t.word);
    assert.equal(new Set(t.choices).size,4);
  }
});
test("seals require completion and the right score, deduplicate replays and ignore assessments",()=>{
  const run={game:38,completed:true,trials:Array.from({length:10},(_,i)=>({correct:i<6}))};
  assert.ok(seal(run));
  assert.ok(!seal({...run,game:30}));
  assert.ok(!seal({...run,completed:false}));
  assert.ok(!seal({...run,assessment:"test"}));
  assert.ok(!seal({...run,game:31,trials:[{wordCount:4}]}));
  assert.ok(seal({...run,game:31,trials:[{wordCount:5}]}));
  assert.match(collection([run,run]),/1 \/ 9 seals/);
});
