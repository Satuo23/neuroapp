import test from "node:test";
import assert from "node:assert/strict";
import {publicScreen, consentState, startAnalytics} from "../assets/modules/site-analytics.js";

const catalogue = {
  activeGames: [{id:16, name:"Lightspeed"}],
  labs: [{id:"speed", name:"Processing Speed"}],
  duelNames: {draw:"DRAW OR DIE!"}
};
const screen = hash => publicScreen(hash, catalogue);

test("public page views use catalogue labels and omit room codes and route details", () => {
  for (const hash of ["", "#/", "#/home", "#/home/games"]) {
    assert.deepEqual(screen(hash), {path:"/", title:"Cognitive Lab"});
  }
  assert.deepEqual(screen("#/draw/ABC234"), {path:"/draw", title:"DRAW OR DIE!"});
  assert.deepEqual(screen("#/exercise/16/assessment"), {path:"/exercise/16", title:"Lightspeed"});
  assert.deepEqual(screen("#/lab/speed/extra"), {path:"/lab/speed", title:"Processing Speed"});
  assert.deepEqual(screen("#/membership"), {path:"/membership", title:"Cereora Pro"});
});

test("private, payment, unknown and non-catalogue pages are excluded", () => {
  for (const hash of [
    "#/account", "#/account/recover", "#/account/code", "#/account/receipt", "#/profile",
    "#/history", "#/result/private-session", "#/analytics", "#/settings",
    "#/membership/annual", "#/membership/monthly", "#/membership/success", "#/membership/cancel",
    "#/lab/unknown", "#/exercise/35", "#/exercise/16?query=private", "#/constructor", "#/__proto__"
  ]) assert.equal(screen(hash), null, hash);
});

function browser(choice, pulse = "0") {
  const values = new Map([["nf.gaConsent", choice], ["nf.noPulse", pulse]]);
  return {navigator:{}, localStorage:{getItem:key => values.get(key) ?? null}};
}

test("Google Analytics requires an explicit choice separate from usage counts", () => {
  for (const choice of [null, "", "1", "true", "unknown"]) {
    assert.equal(consentState(browser(choice)), "ask");
  }
  assert.equal(consentState(browser("no")), "no");
  assert.equal(consentState(browser("yes")), "yes");
});

test("privacy controls and inaccessible storage override a saved opt-in", () => {
  assert.equal(consentState(browser("yes", "1")), "blocked");
  for (const signal of [{globalPrivacyControl:true}, {doNotTrack:"1"}]) {
    assert.equal(consentState({...browser("yes"), navigator:signal}), "blocked");
  }
  assert.equal(consentState({...browser("yes"), doNotTrack:"1"}), "blocked");
  assert.equal(consentState({navigator:{}, get localStorage() { throw Error("Denied"); }}), "blocked");
});

test("the published container gets one safe page view per screen and stops on withdrawal", t => {
  const listeners = {}, scripts = [], frames = [];
  const location = {origin:"https://cereora.com", hash:"#/draw/ABC234"};
  const values = new Map([["nf.gaConsent", "no"]]);
  const localStorage = {getItem:key => values.get(key) ?? null};
  const document = {
    cookie:"", referrer:"https://www.instagram.com/path?q=secret",
    querySelector:() => null, addEventListener() {},
    createElement(type) {
      assert.equal(type, "iframe");
      return {
        style:{}, setAttribute(){}, getAttribute(key){ return this[key]; },
        remove(){ this.removed = true; }, contentWindow:{},
        contentDocument:{
          location:{pathname:"/assets/measurement.html"}, body:{style:{}},
          createElement(){return {};}, head:{append:script => scripts.push(script.src)}
        }
      };
    },
    body:{append(frame) {frames.push(frame); frame.onload();}}
  };
  const window = {localStorage, navigator:{}, addEventListener(key,fn){listeners[key]=fn;}};
  for (const [key, value] of Object.entries({window, location, document, localStorage, navigator:window.navigator})) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, {value, configurable:true});
    t.after(() => prior ? Object.defineProperty(globalThis,key,prior) : delete globalThis[key]);
  }

  startAnalytics(catalogue);
  assert.equal(frames.length,0);
  values.set("nf.gaConsent","yes");
  listeners.storage({key:"nf.gaConsent"});
  assert.deepEqual(scripts,["https://www.googletagmanager.com/gtm.js?id=GTM-K8QGLF3R"]);
  const data = frames[0].contentWindow.dataLayer;
  assert.equal(data[0][2].ad_storage,"denied");
  assert.equal(data[1][1].send_page_view,false);
  assert.equal(data[2].event,"gtm.js");
  location.hash="#/draw/DEF567";
  listeners.hashchange();
  location.hash="#/exercise/16";
  listeners.hashchange();
  const views = data.filter(item => item[1] === "page_view").map(item => item[2]);
  assert.deepEqual(views.map(v => v.page_location),["https://cereora.com/draw","https://cereora.com/exercise/16"]);
  assert.equal(views[0].page_referrer,"https://www.instagram.com/");
  assert.equal(views[0].send_to,"G-ND4KXPDJ6M");
  assert.doesNotMatch(JSON.stringify(data),/ABC234|DEF567|secret/);

  values.set("nf.gaConsent","no");
  listeners.storage({key:"nf.gaConsent"});
  assert.equal(frames[0].removed,true);
  assert.equal(frames[0].contentWindow["ga-disable-G-ND4KXPDJ6M"],true);
  location.hash="#/lab/speed";
  listeners.hashchange();
  assert.equal(scripts.length,1);
});
