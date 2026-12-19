import test from "node:test";
import assert from "node:assert/strict";
import { createRound, duration, judge } from "../assets/fluency/rules.js";
import { categories } from "../assets/fluency/categories.js";
import "../assets/progress.js";

globalThis.NeuroforgeAccounts = {user:null};
globalThis.matchMedia = () => ({matches:false});
const { variantFor } = await import("../assets/modules/races.js");
const { extraReport } = await import("../assets/modules/reports.js");
const P = globalThis.NeuroforgeProgress;
const category = (name, word, used = new Set()) => judge({name,kind:"category"},word,used);
const letter = (name, word, used = new Set()) => judge({name,kind:"letter"},word,used);

test("categories accept only listed forms and normalised phrases", () => {
  assert.equal(Object.keys(categories).length,13);
  for (const [name,pool] of Object.entries(categories)) {
    for (const entry of pool.split(/\s+/)) {
      const variants = entry.split("/").map(s=>s.replaceAll("_"," "));
      const {key} = category(name,variants[0]);
      assert.ok(key,entry);
      for (const alt of variants) assert.equal(category(name,alt).key,key,entry);
    }
    assert.ok(category(name,"qwertyuiop").error);
  }
  assert.equal(category("Countries"," New   Zealand ").key,"newzealand");
  assert.equal(category("Countries","Türkiye").key,"turkey");
  assert.equal(category("Animals","polar-bears").key,"polarbear");
  assert.equal(category("Animals","mice").key,"mouse");
  assert.equal(category("Transport","buses").key,"bus");
  assert.equal(category("Fruits","strawberries").key,"strawberry");
  assert.equal(category("Clothing","t-shirts").key,"tshirt");
  for (const bad of ["cat dog","cat, dog","c a t","fox123","dog\ncat","sheeps","dog!","apples",""]) {
    assert.ok(category("Animals",bad).error,bad);
  }
  assert.ok(category("Countries","Frances").error);
});

test("letters use the English dictionary, length and initial, including long words", () => {
  assert.equal(letter("A","  APPLES ").key,"apple");
  assert.equal(letter("S","strawberry").key,"strawberry");
  assert.equal(letter("C","café").key,"cafe");
  assert.equal(letter("C","colour").key,letter("C","color").key);
  assert.equal(letter("G","grey").key,letter("G","gray").key);
  assert.match(letter("S","rat").error,/Start with S/);
  for (const bad of ["ss","sun day","s123","sxxzxzx","sky,star","s-o-s","<script>"]) {
    assert.ok(letter("S",bad).error,bad);
  }
});

test("every answer is judged immediately, repeats break chains, three matches retune the mix", () => {
  const r = createRound("Radio mix",false,()=>0);
  assert.equal(r.state.prompt.name,"Animals");
  r.submit("ant",100);
  assert.match(r.submit("Ants",200).error,/Already/);
  assert.equal(r.state.chain,0);
  assert.ok(r.submit("wrong",300).error);
  assert.equal(r.submit("fox",400).clear,false);
  assert.equal(r.submit("wolf",500).clear,true);
  assert.equal(r.state.total,3);
  assert.equal(r.state.chain,2);
  assert.deepEqual(r.state.filled,[]);
  assert.equal(r.state.prompt.name,"A");
  assert.match(r.submit("ant",650).error,/Already/);
  assert.equal(r.trials.at(-1).rt,150);
  assert.equal(r.trials.at(-1).set,2);
  assert.equal(r.trials.filter(t=>t.correct).length,3);
  assert.ok(r.trials.every(t=>typeof t.correct==="boolean"));
  r.submit("artist",700);
  assert.match(r.skip(),/^A → /);
  assert.equal(r.state.total,4);
  assert.equal(r.state.prompt.name,"Foods");
  assert.equal(r.state.filled.length,0);
});

test("aliases and common plurals cannot be farmed across modes or categories", () => {
  const seen = new Set(["mouse","bike","wolf","dog","grey","usa","unitedstates","goose"]);
  for (const [name,word] of [["Animals","mice"],["Transport","bicycles"],["Animals","wolves"],
    ["Countries","USA"],["Colours","gray"],["Birds","geese"]]) {
    assert.match(category(name,word,seen).error,/Already/);
  }
  assert.match(letter("D","dogs",seen).error,/Already/);
});

test("no prompt repeats before the deck is exhausted; skipping gives an off-prompt example", () => {
  for (const [mode,count] of [["Semantic categories",13],["Initial letter",18]]) {
    const r = createRound(mode,false,()=>0);
    const seen = new Set();
    for (let i=0;i<count;i++) {
      const {prompt} = r.state;
      seen.add(prompt.name);
      const example = r.skip().split(" → ")[1];
      assert.ok(judge(prompt,example,new Set()).key);
      assert.notEqual(r.state.prompt.name,prompt.name);
    }
    assert.equal(seen.size,count);
    assert.equal(r.trials.length,0);
  }
});

test("the deadline is enforced on submission, practice is untimed, empty answers do not score", () => {
  const r=createRound("Initial letter",false,()=>0);
  assert.equal(r.submit("   ",100),null);
  assert.equal(r.submit("ant",duration-1).response,"ant");
  assert.equal(r.submit("arm",duration),null);
  assert.equal(r.trials.length,1);
  const p=createRound("Initial letter",true);
  assert.equal(p.submit("sea",duration+1000).response,"sea");
  assert.equal(p.state.chain,1);
  assert.equal(createRound("Initial letter").state.total,0);
});

test("records rank by accepted words in the same mode; earlier manual history stays readable", () => {
  const game={id:31};
  const session=(id,n,wrong=0)=>({game:31,id,variant:variantFor(31,{}),mode:"Radio mix",seconds:60,
    date:"2026-01-0"+id,completed:true,trials:Array.from({length:n+wrong},(_,i)=>({
      correct:i<n,rt:3000,condition:"Animals",response:"fox",set:1,
    }))});
  const a=session(1,2),b=session(2,3,2);
  assert.equal(a.variant,"On Air");
  const legacy={...a,variant:"",trials:[{wordCount:22,correct:null}]};
  const other={...session(3,25),mode:"Initial letter"};
  assert.equal(P.personalRecord(b,[a,b,other,legacy]),"3 words");
  assert.equal(P.recordStatus(b,[a,b]).improved,true);
  assert.equal(P.recordStatus(session(4,3),[b]).improved,false);
  assert.equal(P.grade(legacy),null);
  assert.ok(P.grade(session(5,1))<70);
  assert.equal(P.grade(session(6,12)),100);
  assert.match(extraReport(game,legacy),/22 validated words/);
  assert.match(extraReport(game,b),/fox, fox, fox/);
  assert.doesNotMatch(extraReport(game,b),/validated words/);
});

const {play} = await import("../assets/fluency/studio.js");
const {launch,stopSession}=await import("../assets/modules/engine.js");
const {games}=await import("../assets/modules/data.js");
function studio(t, quick=true) {
  const nodes = new Map(), saved = [];
  function get(selector) {
    if (!nodes.has(selector)) {
      const el = Object.assign(new EventTarget(), {
        classList:{toggle(){}}, style:{}, dataset:{}, focus(){}, select(){},
        click(){this.dispatchEvent(new Event("click"));},
      });
      nodes.set(selector,el);
    }
    return nodes.get(selector);
  }
  const host={querySelector:get, querySelectorAll:()=>[1,2,3].map(get)};
  const globals=["document","window","location"].map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]);
  for (const [name] of globals) globalThis[name]=get(name);
  t.after(()=>{
    stopSession();
    for(const [name,before] of globals) {
      if(before)Object.defineProperty(globalThis,name,before);
      else delete globalThis[name];
    }
  });
  let now=0, exits=0;
  t.mock.method(performance,"now",()=>now);
  t.mock.method(Math,"random",()=>0);
  window.scrollTo=()=>{};
  document.body={classList:{add(){},remove(){}}};
  launch(games[30],{studio:{play},mode:"Radio mix",variant:"On Air",quick},
    host,session=>saved.push(session),()=>exits++);
  const answer=get("#vf-answer");
  return {get,saved,answer,exits:()=>exits,advance:ms=>{now+=ms},
    submit(value){answer.value=value;get("form").dispatchEvent(new Event("submit"));}};
}

test("On Air saves only submitted responses and freezes elapsed time, including repeated pauses",t=>{
  const {get,saved,answer,advance,submit,exits}=studio(t);
  advance(1200);
  submit("fox");
  answer.value="do";
  get("[data-session-exit]").click();
  assert.equal(get("#vf-save").hidden,false);
  assert.equal(get("#vf-exit").textContent,"Discard session");
  assert.match(get(".vf-curtain p").textContent,/1 submitted answer as a partial/);
  advance(85000);
  get("#vf-resume").click();
  assert.equal(answer.value,"do");
  advance(800);
  submit("dog");
  advance(500);
  submit("dog");
  answer.value="new draft";
  document.hidden=true;
  document.dispatchEvent(new Event("visibilitychange"));
  advance(40000);
  get("[data-pause]").click();
  get("#vf-save").click();
  get("#vf-save").click();
  assert.equal(saved.length,1);
  const {trials,seconds,completed}=saved[0];
  assert.equal(seconds,2.5);
  assert.equal(completed,false);
  assert.equal(exits(),0);
  assert.deepEqual(trials.map(r=>[r.response,r.correct,r.rt]),[
    ["fox",true,1200],["dog",true,800],["dog",false,500]]);
  assert.equal(P.recordStatus(saved[0],saved),null);
  assert.match(extraReport({id:31},saved[0]),/fox, dog/);
});

test("On Air never offers to save practice or empty rounds and still expires at 60 active seconds",t=>{
  const {get,saved,advance,submit}=studio(t,false);
  submit("fox");
  get("[data-pause]").click();
  assert.equal(get("#vf-save").hidden,true);
  get("#vf-save").click();
  get("#vf-resume").click();
  get(".vf-skip").click();
  get("[data-session-exit]").click();
  assert.equal(get("#vf-save").hidden,true);
  get("#vf-resume").click();
  advance(duration);
  get("[data-pause]").click();
  assert.equal(get("#vf-save").hidden,true);
  assert.equal(get("#vf-resume").textContent,"Try again");
  get("#vf-resume").click();
  advance(2000);
  submit("dog");
  get("[data-pause]").click();
  advance(8000);
  get("#vf-resume").click();
  advance(duration-2000);
  submit("fox");
  assert.equal(saved.length,1);
  assert.equal(saved[0].completed,true);
  assert.equal(saved[0].seconds,60);
  assert.deepEqual(saved[0].trials.map(r=>r.response),["dog"]);
});

for (const home of [true,false]) {
  test("On Air discards without saving and returns to "+(home?"Home":"the studio"),t=>{
    const {get,saved,submit,exits}=studio(t);
    submit("fox");
    get(home?"[data-session-home]":"[data-session-exit]").click();
    assert.equal(get("#vf-exit").textContent,home?"Discard and return home":"Discard session");
    get("#vf-exit").click();
    get("#vf-save").click();
    assert.equal(saved.length,0);
    assert.equal(exits(),home?0:1);
    if(home) assert.equal(location.hash,"/home");
  });
}
