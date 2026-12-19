import test from "node:test";
import assert from "node:assert/strict";
import {trial,board,hero} from "../assets/missions/architect.js";

const decks={Reconstruction:24,Grammar:20,Clarity:48};
function rng(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function run(mode,seed){
  const random=rng(seed),memory={};
  return Array.from({length:decks[mode]},(_,index)=>trial({mode,index,memory},random));
}

test("Skyline Studio keeps a stable, independently shuffled deck for each mode",()=>{
  const memory={};
  for(const mode of Object.keys(decks)){
    const questions=new Set(),random=rng(987);
    for(let index=0;index<decks[mode];index++){
      const t=trial({mode,index,memory},random);
      assert.equal(t.condition,mode);
      assert.ok(!questions.has(t.brief));
      questions.add(t.brief);
      const again=trial({mode,index,memory:structuredClone(memory)},()=>assert.fail("rerolled on resume"));
      assert.equal(again.target,t.target);
      assert.deepEqual(again.tiles,t.tiles);
      assert.deepEqual(again.choices,t.choices);
      assert.ok(!t.input&&!t.selfRate&&t.explanation);
    }
  }
});

test("Reconstruction checks the brief, word order and full use of tiles",()=>{
  for(let i=1;i<=10;i++){
    for(const t of run("Reconstruction",i)){
      const expected=t.target.slice(0,-1).toLowerCase();
      assert.ok(t.validate());
      assert.equal(t.check(0),false);
      assert.ok(t.tiles.every(w=>/^[a-z ]+$/.test(w)));
      assert.notEqual(expected,t.tiles.join(" "));
      const order=t.tiles.map((_,j)=>j).sort((a,b)=>expected.indexOf(t.tiles[a])-expected.indexOf(t.tiles[b]));
      t.placed=order;
      assert.equal(t.validate(),"");
      assert.equal(t.check(0),true);
      assert.equal(t.choices[0],t.target);
      const link=t.tiles[order[2]];
      if(link==="after"||link==="before"){
        const early=order.slice(link==="after"?3:0,link==="after"?5:2).map(j=>t.tiles[j]).join(" ");
        assert.equal(early,t.brief.split(".")[0].toLowerCase());
      }else{
        assert.ok(t.brief.toLowerCase().startsWith(t.tiles[order[2]]+" was "+t.tiles[order[1]]+" by "+t.tiles[order[0]]));
      }
      t.placed=[...order].reverse();
      assert.equal(t.check(0),false);
    }
  }
});

test("Grammar tests both subjects independently, including distractor nouns",()=>{
  const positions=new Set(),combos=new Set();
  for(let i=0;i<12;i++)for(const t of run("Grammar",321+i)){
    const verbs=t.pairs.map(({subject,verbs})=>{
      const plural=subject.endsWith("s")&&subject!=="bus";
      return verbs[Number(plural)];
    });
    assert.equal(new Set(t.choices).size,4);
    assert.equal(t.choices[t.answer],verbs.join(" · "));
    positions.add(t.answer);
    combos.add(t.pairs.map(p=>p.verbs.indexOf(p.answer)).join(""));
  }
  assert.equal(positions.size,4);assert.equal(combos.size,4);
});

test("Clarity uses four equal-word-count alternatives with one correct match for direction and timing",()=>{
  for(let i=1;i<=12;i++){
    const rows=run("Clarity",i);
    assert.equal(new Set(rows.slice(0,4).map(t=>t.rule)).size,4);
    for(const t of rows){
      assert.equal(new Set(t.choices).size,4);
      assert.equal(new Set(t.choices.map(s=>s.split(" ").length)).size,1);
      const before=/earlier than|came later|ahead of/.test(t.brief);
      const role=t.brief.includes("destination")?"from the "+t.brief.split("began at the ")[1].split(" ")[0]+" for":
        t.brief.includes("finished second")?t.brief.split("right behind ")[1].split(".")[0]+" beat":
        t.brief.split(" from ")[1].split(".")[0]+(t.brief.includes("borrowed")?" lent":" gave");
      const valid=t.choices.filter(s=>s.includes(role)&&s.includes(before?" before ":" after "));
      assert.deepEqual(valid,[t.choices[t.answer]]);
    }
  }
});

test("Each skyline has unique gradient ids and uses locally rendered artwork",()=>{
  const pages=[hero(),...Object.keys(decks).map(mode=>board({},run(mode,55)[0]))];
  const defs=new Set();
  for(const p of pages){
    assert.doesNotMatch(p,/NaN|undefined|https?:/);
    assert.match(p,/arc34-city/);
    for(const [,id] of p.matchAll(/id="([^"]+)"/g)){assert.ok(!defs.has(id));defs.add(id)}
  }
});

test("Reconstruction resumes placed phrases without revealing or carrying over the answer",()=>{
  const c={mode:"Reconstruction",index:0,memory:{}};
  const task=trial(c,rng(42));
  assert.equal(task.resumeDraft,true);
  const order=task.tiles.map((_,i)=>i).sort((a,b)=>
    task.target.toLowerCase().indexOf(task.tiles[a])-task.target.toLowerCase().indexOf(task.tiles[b]));
  task.placed.push(...order.slice(0,2));
  const resumed=structuredClone(c);
  const restore=()=>trial(resumed,()=>assert.fail("reshuffled a draft"));
  const next=restore();
  assert.deepEqual(next.placed,order.slice(0,2));
  assert.equal((board({},next).match(/data-drop=/g)||[]).length,2);
  assert.ok(next.validate());
  next.placed.push(...order.slice(2));
  assert.ok(next.check(0));
  next.onAnswer(true);
  assert.deepEqual(restore().placed,[]);
  assert.deepEqual(restore().choices,["Check sentence"]);
  assert.deepEqual(task.placed,order.slice(0,2));
  for(const mode of ["Grammar","Clarity"])
    assert.ok(!trial({mode,memory:{},index:0}).resumeDraft);
});
