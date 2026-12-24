import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import "../assets/progress.js";
import {newSave,adventure,validAdventure} from "../assets/modules/frontier-state.js";

globalThis.matchMedia=()=>({matches:false});
const account=globalThis.NeuroforgeAccounts={user:null,membership:{full:false,mode:"live"}};
const store=new Map();
globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
const {career}=await import("../assets/modules/career.js");
const {universeView,worlds}=await import("../assets/modules/universe.js");
const {planetModel}=await import("../assets/planet/model.js");
const {depart,scan,stops,symbols,predict,verdict,house,checkpoint,commit,cityName,routeFor,collected}=await import("../assets/other/signal.js");
const {pattern,connectChart}=await import("../assets/planet/chart.js");
const {contact,searchPanel}=await import("../assets/planet/beacon.js");
const {search}=await import("../assets/other/search.js");

function play(s,evade=true){
  const moves=[];
  for(let i=0;i<5;i++)moves.push((predict(s,moves)+Number(evade))%3);
  return moves;
}
const reload=s=>adventure(()=>structuredClone(s),"signal");
test("Six searches visit all six cities, keep past beacons and resume every stop",()=>{
  const zones=planetModel(career([])).snapshot().zones;
  let s=newSave.signal();
  for(let i=0;i<6;i++){
    const start=depart(s,2,i*443);
    assert.equal(cityName(start),zones[start.city].name);
    assert.equal(routeFor(start),"universe/search");
    assert.equal(scan(start,(start.city+1)%6),start);
    assert.equal(house(start,1),start);
    assert.equal(depart(start,3,5),start);
    s=reload(scan(start,start.city));
    const route=stops(s);
    assert.equal(new Set(route).size,3);
    assert.match(searchPanel(s,zones[start.city],""),/Follow the signal/);
    for(const j of route){
      assert.equal(routeFor(s),"universe/signal");
      assert.equal(scan(s,(j+1)%6),s);
      s=reload(scan(s,j));
      assert.deepEqual(stops(s),route);
    }
    assert.equal(routeFor(s),"other/signal");
    assert.equal(s.step,5);
    assert.equal(verdict(s,[2,1,0]),s);
    assert.equal(verdict(s,[0,1,2,3,4]),s);
    assert.equal(reload(verdict(s,play(s,false))).step,5);
    const won=reload(verdict(s,play(s)));
    assert.equal(won.best,5);
    assert.equal(house(won,3),won);
    s=reload(house(won,1+i%2));
    assert.equal(collected(s),i+1);
    assert.ok(contact(s).includes(i%2?worlds[route[2]][0]:cityName(s)));
    assert.equal(verdict(s,play(s)),s);
  }
  assert.equal(s.marks,63);
  assert.notEqual(depart(s,0,0).city,s.city);
});
test("All star patterns have one readable answer, including after rotation or reflection",()=>{
  const all=new Set();
  for(let seed=0;seed<256;seed++){
    const s=depart(newSave.signal(),seed%6,seed*65537);
    const ids=symbols(s);
    assert.equal(new Set(ids).size,6);
    for(const [turn,j] of stops(s).entries()){
      all.add(j);
      const shown=pattern(ids[j],turn);
      const transformed=shown.map(k=>turn===0?k:turn===1?8-k:Math.floor(k/3)*3+2-k%3);
      assert.deepEqual(ids.map((g,i)=>pattern(g).join()===transformed.join()?i:null).filter(i=>i!==null),[j]);
    }
  }
  assert.equal(all.size,6);
});
test("Prediction uses the previous gates only and three escapes advance the round",()=>{
  const s={...newSave.signal(),step:5,seed:17};
  assert.equal(predict(s,[0,2,0]),2);
  assert.equal(predict(s,[1,1,2]),1);
  const tally=[0,0,0,0,0,0];
  for(let code=0;code<243;code++){
    const moves=Array.from({length:5},(_,n)=>Math.floor(code/3**n)%3);
    const result=verdict(s,moves);
    assert.equal(result.step,result.best>=3?6:5);
    tally[result.best]++;
  }
  assert.deepEqual(tally,[1,10,40,80,80,32]);
});
test("Corrupt saves fall back, and the search cannot change an old double or training record",()=>{
  const s=newSave.signal();
  for(const patch of [{city:-1},{step:8},{seed:4294967296},{marks:64},{step:7,home:1,best:3},
    {step:6,best:2},{step:4,home:2},{home:3},{best:6},{marks:NaN},{city:2.4},{path:1}]){
    assert.equal(validAdventure("signal",{...s,...patch}),false);
    assert.deepEqual(reload({...s,...patch}),s);
  }
  const old=JSON.stringify({...newSave.other(),path:2,steps:[1,2,3]});
  store.set("nf.other",old);store.set("nf.sessions","[]");
  const next=depart(s,4,34);
  assert.ok(commit(next));
  assert.equal(checkpoint().city,4);
  assert.equal(store.get("nf.other"),old);
  assert.equal(store.get("nf.sessions"),"[]");
  assert.ok(validAdventure("other",JSON.parse(old)));
  const self={};
  runInNewContext(readFileSync("offline-files.js","utf8"),{self});
  for(const file of ["other/search.js","other/signal.js","planet/chart.js","planet/map.css","planet/contact.css"]){
    assert.ok(self.offlineFiles.extras.includes("assets/"+file));
  }
});
test("New players can depart, decode the actual chart and settle without purchasing or starting a training run",()=>{
  store.clear();
  globalThis.location={hash:""};
  let html="",mode="",lastScene;
  const controller=search({profile:()=>({n:0,rt:1100}),recent:()=>[],save:newSave.other,warn:assert.fail,
    show:(_,body,pose)=>{html=body;mode=pose},scene:v=>lastScene=v,panel:{querySelector:()=>null}});
  const click=(signal,i)=>controller.handle({dataset:{signal,i}});
  controller.open();
  assert.match(html,/Search Aurelia/);
  assert.equal(mode,"signal");
  click("depart");
  let s=checkpoint();
  assert.equal(location.hash,"/universe/search");
  commit(scan(s,s.city));
  s=checkpoint();
  const buttons=worlds.map((_,i)=>({dataset:{orbit:String(i)},classList:{remove(){},toggle(){}},
    setAttribute(){},removeAttribute(){},focus(){},querySelector:()=>({insertAdjacentHTML(){}})}));
  const elements=new Map();
  const map={classList:{add(){}},querySelectorAll:()=>buttons,querySelector:q=>{
    if(!elements.has(q))elements.set(q,{setAttribute(){},querySelector:()=>({focus(){}})});
    return elements.get(q);
  }};
  connectChart(map,true,assert.fail);
  const tap=i=>map.onclick({target:{closest:sel=>sel==="[data-orbit]"?buttons[i]:null}});
  const route=stops(s);
  tap((route[0]+1)%6);
  assert.equal(checkpoint().step,2);
  for(const j of route){tap(j);assert.ok(buttons[j].disabled)}
  assert.match(elements.get(".sky-detail").innerHTML,/Face your double/);
  assert.equal(checkpoint().step,5);
  controller.open();
  for(const i of play(checkpoint()))click("gate",String(i));
  assert.match(html,/You surprised me/);
  click("choose");click("house","2");
  assert.equal(checkpoint().home,2);
  assert.equal(lastScene.marks,1<<s.city);
  assert.ok(html.includes(worlds[route[2]][0]));
  assert.deepEqual([...store.keys()],["nf.signal"]);
});
test("Star chart suggests a playable unfinished world and retains the Pro gate",()=>{
  const empty=universeView(career([]),0);
  assert.match(empty,/data-sky-stop="1"/);
  assert.match(empty,/aria-current="step"/);
  const c=career([29,32].map(game=>({game,id:String(game),date:"2026-12-20T08:00:00Z",
    mode:"Standard",completed:true,trials:[{correct:true,rt:360}]})));
  assert.match(universeView(c,0),/data-sky-stop="2"/);
  assert.match(universeView(c,5),/Explore Pro/);
  assert.doesNotMatch(universeView(c,5),/data-trail=/);
});
