import test from "node:test";
import assert from "node:assert/strict";
import "../assets/progress.js";

globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const {career}=await import("../assets/modules/career.js");
const {fleet}=await import("../assets/modules/fleet.js");
const {deriveHangar}=await import("../assets/hangar/progression.js");
const {fleetView,specimenRack}=await import("../assets/hangar/deck.js");
const pilot=career([]);
const ships=fleet(pilot,"2026-12-21",0);
const model=deriveHangar(pilot);

test("Bay 07 opens after The Mirror, but only the complete flight key grants a flight",()=>{
  const bay=(decoded,unlocked=false)=>fleetView(ships,{...model,decoded,unlocked},true);
  assert.match(bay(4),/hd-sealed/);
  assert.match(bay(4),/data-scan/);
  const open=bay(5);
  assert.match(open,/hd-doors/);
  assert.match(open,/data-reveal/);
  assert.match(open,/data-inspect/);
  assert.match(open,/hull-6.webp/);
  assert.doesNotMatch(open,/hd-sealed|data-scan|data-flight/);
  assert.match(bay(5,true),/data-flight/);
  assert.match(bay(0,true),/data-flight/);
  assert.equal(model.found,0);
});

test("Reactor links to each decoded specimen and keeps later signals hidden",()=>{
  for(const input of [0,null,NaN,-1,5.1,"5",999])assert.equal(specimenRack(input),"");
  for(let i=1;i<=5;i++){
    const cards=specimenRack(i);
    const links=Array.from(cards.matchAll(/href="#\/mimic\/archive\/(\d+)"/g),m=>Number(m[1]));
    assert.deepEqual(links,Array.from({length:i},(_,j)=>j+1));
    assert.equal(cards.includes("The Mirror"),i===5);
    assert.equal(cards.includes("#/hangar/omega"),i===5);
    assert.match(cards,/href="#\/mimic"/);
  }
});
