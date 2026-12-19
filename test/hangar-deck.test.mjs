import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { runInNewContext } from "node:vm";
import "../assets/progress.js";
import * as T from "../assets/hangar/three.js";
import { buildShip } from "../assets/hangar/ship.js";

globalThis.NeuroforgeAccounts = {user:null};
globalThis.matchMedia = () => ({matches:false});
const {activeGames,settings} = await import("../assets/modules/data.js");
const {career} = await import("../assets/modules/career.js");
const {fleet} = await import("../assets/modules/fleet.js");
const {deriveHangar} = await import("../assets/hangar/progression.js");
const {deckNav,fleetView} = await import("../assets/hangar/deck.js");

test("the new deck keeps previous pages, six loadout slots and four engine trails", () => {
  const nav = deckNav("ships");
  assert.deepEqual([...nav.matchAll(/href="#\/hangar\/(\w+)"/g)].map(m=>m[1]),
    ["ships","reactor","echo","omega","bosses","escape"]);
  assert.equal(nav.match(/aria-current="page"/g).length,1);
  const player = career([]), saved = structuredClone(settings);
  const html = fleetView(fleet(player,"2026-12-19",0),deriveHangar(player));
  assert.equal(html.match(/data-craft=/g).length,6);
  assert.equal(html.match(/data-trail=/g).length,4);
  assert.match(html,/data-inspect/);
  assert.match(html,/Preview locked Manta/);
  assert.match(html,/href="#\/hangar\/omega"/);
  assert.deepEqual(settings,saved);
});

test("the last distinct game replaces Bay 07's scan with a flight without equipping Omega", () => {
  const before = structuredClone(settings);
  const records = activeGames.map(g => ({
    id:"test-"+g.id,game:g.id,mode:g.modes[0],date:"2026-12-18T12:00:00Z",
    completed:true,trials:[{level:1,correct:true,rt:412}],
  }));
  function bay(runs) {
    const p = career(runs);
    return fleetView(fleet(p,"2026-12-19",0),deriveHangar(p),true);
  }
  const locked = bay(records.slice(1));
  assert.match(locked,/39 \/ 40 fragments/);
  assert.match(locked,/data-scan/);
  assert.doesNotMatch(locked,/data-flight/);
  const open = bay(records);
  assert.match(open,/data-flight/);
  assert.match(open,/Fly Omega/);
  assert.doesNotMatch(open,/data-(scan|filter-parts|craft)/);
  assert.deepEqual(settings,before);
});

function vertices(ship,levels) {
  const group = buildShip(T,{ship,levels});
  let total=0;
  assert.equal(group.userData.mounts.length,6);
  for(const mesh of group.children) {
    const pos = mesh.geometry.getAttribute("position");
    assert.ok(pos.array.every(Number.isFinite));
    if(!mesh.material.isShaderMaterial)total+=pos.count;
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  return total;
}

test("every hull gains real geometry and each system adds parts at every tier", () => {
  for(let i=0;i<7;i++){
    const base = vertices(i,[]);
    assert.ok(base>0);
    assert.ok(vertices(i,Array(6).fill(3))>base);
  }
  for(let s=0;s<6;s++){
    let previous = vertices(0,[]);
    for(let level=1;level<=3;level++){
      const levels = Array(6).fill(0);
      levels[s]=level;
      const next = vertices(0,levels);
      assert.ok(next>previous,"system "+s+" level "+level);
      previous=next;
    }
  }
});

test("the complete scene is available offline without growing the home download", () => {
  const self = {};
  runInNewContext(readFileSync(new URL("../offline-files.js",import.meta.url),"utf8"),{self});
  const {core,extras} = self.offlineFiles;
  for(const name of readdirSync(new URL("../assets/hangar/",import.meta.url))) {
    assert.ok(extras.includes("assets/hangar/"+name),name);
    assert.ok(!core.includes("assets/hangar/"+name),name);
  }
  assert.ok(extras.includes("credits/three.txt"));
});
