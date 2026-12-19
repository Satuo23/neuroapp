import test from "node:test";
import assert from "node:assert/strict";
import { vocab,glossary } from "../assets/modules/content.js";
globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const {trial,board,schedule,archiveDeck}=await import("../assets/missions/vocab.js");
const bank=[...vocab,...glossary];
const now=100000000;
const later=now+86400000;
function seeded(n){
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}
function simulated(entries,step=1){
  return {archive:{list:entries,puzzles:[],step}};
}
function spell(t,word){
  for(const ch of word){
    const i=t.tiles.findIndex((v,i)=>v===ch&&!t.picked.includes(i));
    assert.ok(i>=0);
    t.picked.push(i);
  }
}
test("Lantern Archive offers an objective Match, Context and Recall for every deck entry",()=>{
  const rng=seeded(7337);
  for(const [word,,meaning,,,tr] of bank){
    const memory=simulated([{word,status:"Review",previous:0}]);
    for(let index=0;index<3;index++){
      const c={memory,index,practice:true};
      const t=trial(c,rng);
      assert.equal(t.word,word);
      assert.ok(!t.selfRate&&!t.review&&!t.input);
      assert.ok(t.explanation.includes(meaning)&&t.explanation.includes(tr));
      const html=board({practice:true,trials:[]},t);
      assert.ok(!/undefined|NaN|data-rate/.test(html));
      assert.equal(t.condition,["Match","Context","Recall"][index]);
      if(index!==2){
        assert.equal(t.choices[t.answer],index?word:meaning);
        assert.equal(new Set(t.choices).size,3);
        if(index)assert.equal(t.clue.split("_").length,2);
      }else{
        assert.equal(t.noShortcuts,true);
        assert.equal(t.tiles.length,word.length+1);
        assert.equal(t.advance(0),false);
        assert.equal(t.check(1),false);
        assert.ok(!t.tiles.join("").includes(word));
        spell(t,word);
        assert.ok(t.advance(0)&&t.check(0));
        assert.equal(t.choices[0],word);
        t.picked.reverse();
        assert.equal(t.check(0),false);
      }
      const resumed=trial(structuredClone(c),()=>assert.fail("Re-rolled during pause"));
      assert.equal(resumed.clue,t.clue);
      assert.deepEqual(resumed.tiles,t.tiles);
      assert.equal(resumed.answer,t.answer);
    }
  }
});
test("all 15 rounds use five distinct words and avoid consecutive duplicates across passes",()=>{
  for(let seed=0;seed<64;seed++){
    const memory={},rng=seeded(seed),seen=[];
    for(let index=0;index<15;index++){
      const t=trial({index,level:5,practice:false,memory},rng);
      assert.ok(!seen.slice(-2).includes(t.word));
      seen.push(t.word);
      if(index>=10)assert.equal(t.tiles.length,t.word.length+2);
    }
    assert.equal(new Set(seen).size,5);
    for(const i of [0,5,10])assert.equal(new Set(seen.slice(i,i+5)).size,5);
  }
});
test("due words stay first, early review is always playable and cannot change due dates",()=>{
  const deck=Object.fromEntries(bank.map(([word])=>[word,{days:2,due:later}]));
  deck.calm.due=now-1;
  deck.ledger.due=now-5;
  delete deck.scarce;
  const list=archiveDeck(deck,5,seeded(9),now);
  assert.deepEqual(list.slice(0,3).map(t=>t.word),["ledger","calm","scarce"]);
  assert.ok(list.slice(3).every(t=>t.status==="Extra practice"));
  const extras=archiveDeck(Object.fromEntries(bank.map(([w])=>[w,{days:1,due:later}])),5,seeded(6),now);
  assert.equal(extras.length,5);
  assert.ok(extras.every(t=>t.status==="Extra practice"));
  const t=trial({memory:simulated(extras),practice:false,index:12});
  assert.equal(schedule(deck,t,{correct:true},{},now),null);
});
test("review schedule uses observed performance once, keeps extra fields, skips non-training sessions and stale changes",()=>{
  const deck={ledger:{due:now-1,days:4,custom:true},calm:{due:later,days:1}};
  const snapshot=structuredClone(deck);
  const memory=simulated(archiveDeck(deck,5,seeded(1),now));
  const t=trial({memory,index:13});
  assert.equal(t.word,"ledger");
  const session={opt:{},trials:["Match","Context"].map(condition=>({condition,word:t.word,correct:true}))};
  for(const alt of [{practice:true},{opt:{assessment:"daily"}},{opt:{ghost:{}}},{trials:[]}]){
    assert.equal(schedule(deck,t,{correct:true},{...session,...alt},now),null);
  }
  const pass=schedule(deck,t,{correct:true},session,now);
  assert.equal(pass.ledger.days,8);
  assert.equal(pass.ledger.due,now+8*86400000);
  assert.ok(pass.ledger.custom);
  assert.deepEqual(pass.calm,deck.calm);
  assert.equal(schedule(pass,t,{correct:false},session,now),null);
  session.trials[0].correct=false;
  assert.equal(schedule(deck,t,{correct:true},session,now).ledger.days,1);
  assert.equal(schedule(deck,t,{correct:false},session,now).ledger.due,now+600000);
  assert.deepEqual(deck,snapshot);
});
test("Recall supports repeated letters, typing, tile clicks, undo, clearing and abort", async t=>{
  const {setup}=await import("../assets/missions/vocab.js");
  const old=globalThis.document;
  t.after(()=>{if(old)globalThis.document=old;else delete globalThis.document});
  const doc=globalThis.document=new EventTarget();
  const ctl=new AbortController();
  const memory=simulated([{word:"ledger",status:"Review",previous:0}]);
  const task=trial({memory,index:2,practice:true});
  const tiles=task.tiles.map(()=>({})),slots=Array.from(task.word,()=>({}));
  let focused=false;
  const undo={},clear={},check={focus:()=>{focused=true}};
  const controls={"[data-undo]":undo,"[data-reset]":clear,'[data-choice="0"]':check};
  const root={querySelectorAll:q=>q==="[data-tile]"?tiles:slots,querySelector:q=>controls[q]};
  let ready=false,choice=-1;
  setup({area:{querySelector:()=>root},signal:ctl.signal,alive:()=>true,ready:()=>{ready=true},choose:i=>{choice=i}},task);
  assert.ok(ready&&check.disabled);
  const key=k=>doc.dispatchEvent(Object.assign(new Event("keydown"),{key:k}));
  doc.dispatchEvent(Object.assign(new Event("keydown"),{key:"e",isComposing:true}));
  const handled=Object.assign(new Event("keydown",{cancelable:true}),{key:"e"});
  handled.preventDefault();
  doc.dispatchEvent(handled);
  assert.equal(task.spelling(),"");
  tiles[task.tiles.indexOf("l")].onclick();
  assert.equal(task.spelling(),"l");
  undo.onclick();
  assert.equal(task.spelling(),"");
  key("e");key("e");key("e");
  assert.equal(task.spelling(),"ee");
  clear.onclick();
  Array.from(task.word).forEach(key);
  assert.equal(check.disabled,false);
  assert.ok(focused);
  assert.ok(tiles.every(el=>el.disabled));
  key("Enter");
  assert.equal(choice,0);
  assert.ok(task.advance(0)&&task.check(0));
  key("Backspace");
  assert.equal(task.spelling(),"ledge");
  ctl.abort();
  key("r");
  assert.equal(task.spelling(),"ledge");
});

test("Recall restores repeated letters on resume and forgets the draft when marked",()=>{
  const memory=simulated([{word:"ledger",status:"Review",previous:0}]);
  const c={memory,index:2,practice:true};
  const initial=trial(c,seeded(2));
  assert.equal(initial.resumeDraft,true);
  spell(initial,"ledge");
  const resumed=structuredClone(c);
  const restore=()=>trial(resumed,()=>assert.fail("reshuffled letters"));
  const next=restore();
  assert.equal(next.spelling(),"ledge");
  assert.deepEqual(next.picked,initial.picked);
  assert.equal(new Set(next.picked).size,5);
  assert.equal(next.advance(0),false);
  spell(next,"r");
  assert.ok(next.advance(0)&&next.check(0));
  next.onAnswer(true);
  assert.equal(restore().spelling(),"");
  assert.equal(restore().choices[0],"Check word");
  assert.equal(initial.spelling(),"ledge");
});

test("Lantern Archive explains skips and never offers silent pronunciation controls",async t=>{
  const {settings}=await import("../assets/modules/data.js");
  const {volume,voice}=settings;
  t.after(()=>Object.assign(settings,{volume,voice}));
  const memory=simulated(Array.from({length:5},()=>({word:"ledger",status:"Review",previous:0})));
  const recall=trial({memory,index:10});
  assert.match(recall.hint,/Skipping counts as a miss/);
  assert.ok(recall.advance(1));
  assert.equal(recall.check(1),false);
  assert.match(board({trials:[]},recall),/Skip &amp; reveal/);
  const match=trial({memory,index:0});
  for(const [volume,voice] of [[0,100],[100,0]]){
    Object.assign(settings,{volume,voice});
    assert.match(board({trials:[]},match),/data-pronounce disabled/);
  }
  Object.assign(settings,{volume:50,voice:100});
  assert.match(board({trials:[]},match),/aria-label="Pronounce word"/);
});
