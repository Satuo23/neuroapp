import test from "node:test";
import assert from "node:assert/strict";
import {startAnalytics, startGuideAnalytics} from "../assets/modules/site-analytics.js";

const origin = "https://cereora.com";
const campaign = "?utm_source=instagram&utm_medium=social&utm_campaign=mine_five_seconds";
const catalogue = {activeGames:[{id:16,name:"Lightspeed"}], labs:[], duelNames:{mine:"MINE!"}};
const original=Object.getOwnPropertyDescriptors(globalThis);

function storage() {
  const values = new Map();
  return {
    getItem:key => values.get(key) ?? null,
    setItem:(key, value) => values.set(key, value),
    removeItem:key => values.delete(key)
  };
}

// Each case uses a new document, with isolated stubs instead of network calls.
function page(t, {path="/", hash="", search="", host=origin, canonical=origin+path,
                  local=storage(), session=storage(), signals={}, defer=false, referrer="https://www.instagram.com/PRIVATE?query=SECRET"}={}) {
  const frames=[], notices=[], scripts=[], cookies=[], events={};
  const location={origin:host, pathname:path, hash, search};
  const window={
    localStorage:local, sessionStorage:session, navigator:signals,
    addEventListener(type, fn){ events[type]=fn; }
  };
  const document={
    title:"PRIVATE", referrer,
    head:{append(css){assert.equal(css.href,"/assets/account/analytics-choice.css");}},
    get cookie(){ return "cereora_ga=one; cereora_ga_ND4KXPDJ6M=two; keep_me=three"; },
    set cookie(value){ cookies.push(value); },
    querySelector(selector){
      if (selector === "a.play") return {addEventListener(type,fn){events[type]=fn;}};
      return selector === 'link[rel="canonical"]' ? {getAttribute:() => canonical} : null;
    },
    addEventListener(){},
    createElement(type){
      const base={type, setAttribute(){}, remove(){ this.removed=true; }};
      if (type==="link") return base;
      if (type==="div") return {...base,querySelectorAll(selector){
        assert.equal(selector,"button");
        return this.buttons=[...this.innerHTML.matchAll(/<button [^>]*value="([^"]+)"/g)].map(([,value])=>({value}));
      }};
      assert.equal(type,"iframe");
      return {...base,style:{},getAttribute(key){return this[key];},contentWindow:{},contentDocument:{
        location:{pathname:"/assets/measurement.html"},body:{style:{}},
        createElement(){return {};},head:{append:el=>scripts.push(el.src)}
      }};
    },
    body:{prepend(el){notices.push(el);},append(el){
      assert.equal(el.type,"iframe");
      frames.push(el);
      if(!defer) el.onload();
    }}
  };
  for(const [key,value] of Object.entries({window,localStorage:local,location,document,navigator:signals})) {
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>original[key] ? Object.defineProperty(globalThis,key,original[key]) : delete globalThis[key]);
  }
  const views=()=>frames.flatMap(frame=>frame.contentWindow.dataLayer||[])
    .filter(item=>item[1]==="page_view").map(item=>item[2]);
  return {frames,notices,scripts,cookies,location,local,session,events,views,
    click(value){notices.at(-1).buttons.find(button=>button.value===value).onclick();},
    go(hash){ location.hash=hash; events.hashchange(); }
  };
}

test("public deep links ask before loading Google, and only once per document", t=>{
  const p=page(t,{hash:"#/mine",search:campaign+"&email=PRIVATE&gclid=SECRET"});
  startAnalytics(catalogue);
  startAnalytics(catalogue);
  p.events.pageshow({persisted:true});
  assert.equal(p.notices.length,1);
  assert.deepEqual(p.notices[0].buttons.map(b=>b.value),["later","no","yes"]);
  assert.equal(p.frames.length,0);
  p.click("yes");
  assert.equal(p.notices[0].removed,true);
  assert.equal(p.local.getItem("nf.gaConsent"),"yes");
  p.go("#/mine/PRIVATE");
  p.go("#/exercise/16");
  p.events.online();
  assert.equal(p.scripts.length,1);
  assert.deepEqual(p.views().map(v=>v.page_location),[origin+"/mine"+campaign,origin+"/exercise/16"]);
  assert.equal(p.views()[1].page_referrer,origin+"/mine");
  assert.doesNotMatch(JSON.stringify(p.frames[0].contentWindow.dataLayer),/PRIVATE|SECRET|email|gclid/);
});

test("declining on an exercise persists the no and keeps Google off",t=>{
  const p=page(t,{hash:"#/exercise/16"});
  startAnalytics(catalogue);
  p.click("no");
  p.go("#/home");
  assert.equal(p.local.getItem("nf.gaConsent"),"no");
  assert.equal(p.notices.length,1);
  assert.equal(p.frames.length,0);
});

test("Not now suppresses prompts on subsequent pages in this tab without consenting",t=>{
  const p=page(t,{path:"/games/mine/"});
  startGuideAnalytics();
  assert.match(p.notices[0].innerHTML,/aria-label="Not now"/);
  assert.match(p.notices[0].innerHTML,/href="\/#\/account"/);
  p.click("later");
  assert.equal(p.local.getItem("nf.gaConsent"),null);
  assert.equal(p.notices[0].removed,true);
  assert.equal(p.frames.length,0);
  const next=page(t,{hash:"#/mine",local:p.local,session:p.session});
  startAnalytics(catalogue);
  next.go("#/home");
  assert.equal(next.notices.length,0);
  assert.equal(next.frames.length,0);
});

test("static guide analytics use canonical paths, suppress fragments and honour withdrawal",t=>{
  const p=page(t,{path:"/games/mine/",hash:"#PRIVATE",search:campaign+"&invite=SECRET"});
  startGuideAnalytics();
  assert.equal(p.frames.length,0);
  p.click("yes");
  p.go("#top");
  p.events.pageshow({persisted:true});
  assert.equal(p.scripts.length,1);
  assert.deepEqual(p.views().map(v=>v.page_location),[origin+"/games/mine/"+campaign]);
  assert.doesNotMatch(JSON.stringify(p.frames[0].contentWindow.dataLayer),/PRIVATE|SECRET/);
  p.local.setItem("nf.gaConsent","no");
  p.events.storage({key:"nf.gaConsent"});
  assert.equal(p.frames[0].removed,true);
  assert.deepEqual(p.cookies.map(v=>v.split("=")[0]),["cereora_ga","cereora_ga_ND4KXPDJ6M"]);
  assert.ok(p.cookies.every(v=>v.includes("Max-Age=0")));
});

test("the directory accepts a previous opt-in and ignores category hash changes",t=>{
  const p=page(t,{path:"/games/"});
  p.local.setItem("nf.gaConsent","yes");
  startGuideAnalytics();
  p.go("#speed");
  assert.equal(p.notices.length,0);
  assert.deepEqual(p.views().map(v=>v.page_location),[origin+"/games/"]);
});

test("unknown, ambiguous or incomplete campaign fields never reach the data layer",t=>{
  for (const search of [campaign+"&utm_medium=referral",campaign.replace("instagram","my_email"),
    campaign.replace("social","my_room"),campaign.replace("mine_five_seconds","new_campaign"),
    "?utm_source=instagram&utm_medium=social",campaign+"%0A", "?token=SECRET"]) {
    const p=page(t,{hash:"#/exercise/16",search});
    p.local.setItem("nf.gaConsent","yes");
    startAnalytics(catalogue);
    assert.equal(p.views()[0].page_location,origin+"/exercise/16");
    assert.doesNotMatch(JSON.stringify(p.frames[0].contentWindow.dataLayer),/utm_|SECRET|my_room|my_email/);
  }
});

test("off-origin, mismatched or malformed guide canonicals never start measurement",t=>{
  for(const options of [{host:"https://example.org"}, {canonical:origin+"/games/wrong/"},
    {canonical:"https://example.org/games/mine/"},{canonical:origin+"/games/mine/?code=PRIVATE"},
    {path:"/account/"},{path:"/games/x/y/"},{canonical:null}]) {
    const p=page(t,{path:"/games/mine/",...options});
    p.local.setItem("nf.gaConsent","yes");
    startGuideAnalytics();
    assert.equal(p.frames.length,0);
  }
});

test("DNT, GPC, disabled usage counts and unavailable storage take priority on guides",t=>{
  for(const reason of ["doNotTrack","globalPrivacyControl","noPulse","storage"]) {
    const p=page(t,{path:"/games/",signals:{[reason]:reason==="doNotTrack"?"1":true}});
    p.local.setItem("nf.gaConsent","yes");
    if(reason==="noPulse") p.local.setItem("nf.noPulse","1");
    if(reason==="storage") p.local.getItem=()=>{throw Error("denied");};
    startGuideAnalytics();
    assert.equal(p.frames.length,0);
    assert.equal(p.notices.length,0);
  }
});

test("private screens, payment routes and room codes never trigger a prompt",t=>{
  const p=page(t,{hash:"#/account"});
  startAnalytics(catalogue);
  for(const hash of ["#/result/PRIVATE","#/membership/annual","#/mine/PRIVATE","#/profile"]) p.go(hash);
  assert.equal(p.notices.length,0);
  assert.equal(p.frames.length,0);
});

test("a consent change before the measurement frame loads prevents tag insertion",t=>{
  const p=page(t,{path:"/games/",defer:true});
  startGuideAnalytics();
  p.click("yes");
  p.local.setItem("nf.gaConsent","no");
  p.frames[0].onload();
  assert.equal(p.scripts.length,0);
  assert.equal(p.frames[0].removed,true);
});

test("a player may opt in after a tagged guide without sending the guide query or a second view",t=>{
  for(const host of [origin, "https://example.org"]){
    const p=page(t,{hash:"#/mine",referrer:host+"/games/mine/"+campaign+"&email=SECRET"});
    startAnalytics(catalogue);
    assert.equal(p.frames.length,0);
    p.click("yes");
    assert.deepEqual(p.views().map(v=>v.page_location),[origin+"/mine"+(host===origin?campaign:"")]);
    assert.doesNotMatch(JSON.stringify(p.views()),/SECRET|email|games\/mine/);
  }
});

test("a consented guide Play click sends the canonical game only and stops on withdrawal",t=>{
  const p=page(t,{path:"/games/draw-or-die/",search:"?room=PRIVATE"});
  startGuideAnalytics();
  p.events.click();
  assert.equal(p.frames.length,0);
  p.click("yes");
  p.events.click();
  p.local.setItem("nf.gaConsent","no");
  p.events.click();
  const actions=p.frames[0].contentWindow.dataLayer.filter(e=>e[1]==="select_content");
  assert.deepEqual(actions.map(e=>e[2]),[{send_to:"G-ND4KXPDJ6M", content_type:"game",item_id:"draw-or-die"}]);
});

test("an offline public page starts no tags and prompts only after reconnecting",t=>{
  const signals={onLine:false};
  const p=page(t,{hash:"#/mine",signals});
  startAnalytics(catalogue);
  assert.equal(p.notices.length,0);
  assert.equal(p.frames.length,0);
  signals.onLine=true;
  p.events.online();
  assert.equal(p.notices.length,1);
  assert.equal(p.frames.length,0);
});
