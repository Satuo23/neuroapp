import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {runInNewContext} from "node:vm";
import "../assets/progress.js";
import * as T from "../assets/hangar/three.js";
import {makeCities} from "../assets/planet/cities.js";
import {makeSurface} from "../assets/planet/surface.js";
import {project} from "../assets/planet/scene.js";
globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const {activeGames,games,settings}=await import("../assets/modules/data.js");
const {coreGames}=await import("../assets/modules/entitlements.js");
const {career}=await import("../assets/modules/career.js");
const {planetModel,arrivalDetails,stages}=await import("../assets/planet/model.js");
const {universeView}=await import("../assets/modules/universe.js");

function run(game,n,extra={}){
  const t=new Date(Date.UTC(2026,10,1+n,8,0,0));
  return {id:"flight-"+game+"-"+n,date:t.toISOString(),localDay:t.toISOString().slice(0,10),
    game,mode:games[game-1].modes[0],completed:true,trials:[{correct:true,level:1,rt:310}],...extra};
}
test("every playable game powers exactly one city, and every region has a free launch",()=>{
  const runs=activeGames.map(({id},i)=>run(id,i));
  const {step,lit,zones}=planetModel(career(runs)).snapshot();
  assert.equal(step,40);assert.equal(lit,6);
  assert.deepEqual(zones.flatMap(z=>z.games).sort((a,b)=>a-b),activeGames.map(g=>g.id));
  assert.equal(new Set(zones.map(z=>z.name)).size,6);
  assert.ok(zones.every(z=>z.games.includes(z.pick)));
  globalThis.NeuroforgeAccounts.membership={full:false};
  try{
    const free=planetModel(career(runs)).snapshot();
    assert.ok(free.zones.every(z=>coreGames.includes(z.pick)));
  }finally{delete globalThis.NeuroforgeAccounts.membership}
});

test("rewinding growth preserves milestones, source sessions, ship and account preferences",()=>{
  const runs=Array.from({length:18},(_,i)=>run(16,i));
  const skipped=[{tutorial:true},{practice:true},{assessment:"baseline"},{completed:false},{trials:[]}].map((v,i)=>run(40,i,v));
  const player=career([...runs,...skipped,runs[4],run(21,99,{completed:undefined})]);
  const before=structuredClone({player,settings});
  const data=planetModel(player);
  assert.equal(data.latest,3);
  assert.equal(data.visits.length,19);
  const present=data.snapshot();
  for(let n=18;n>=0;n--){
    const snap=data.snapshot(n);
    assert.equal(snap.zones[1].level,stages.filter(s=>s<=n).length);
    assert.equal(snap.zones[1].count,n);
    assert.equal(snap.zones[5].count,0);
    assert.equal(snap.zones[3].count,0);
  }
  for(const s of skipped)assert.equal(arrivalDetails(s,player),undefined);
  for(const [n,r] of runs.entries()){
    const a=arrivalDetails(r,player);
    assert.equal(a.i,1);
    assert.equal(a.count,n+1);
    assert.equal(!!a.building,stages.includes(n+1));
  }
  assert.deepEqual(data.snapshot(),present);
  assert.deepEqual({player,settings},before);
});

test("all six regions build four landmarks and keep their old star map missions",()=>{
  const ids=[2,16,29,18,24,40];
  const runs=ids.flatMap(id=>Array.from({length:15},(_,n)=>run(id,n)));
  const pilot=career([...runs,run(6,18),run(4,19)]);
  const model=planetModel(pilot);
  assert.deepEqual(model.snapshot().zones.map(r=>r.level),[4,4,4,4,4,4]);
  assert.equal(model.satellites.length,3);
  assert.equal((universeView(pilot,0).match(/data-orbit=/g)||[]).length,6);
  for(const zone of model.snapshot().zones){
    assert.equal(zone.buildings.length,4);
    assert.equal(zone.next,null);
    for(const [i,n] of stages.entries()){
      assert.equal(arrivalDetails(run(ids[zone.i],n-1),pilot).building,zone.buildings[i]);
    }
  }
});

test("the interactive pins share the 3D camera position, including longitude wrap and close zoom",()=>{
  const rad=Math.PI/180;
  for(const {lon,lat} of planetModel(career([])).snapshot().zones){
    for(const d of [1.52,4]){
      const q=project(lon,lat,lon+360,lat,d,140,190,180);
      assert.ok(Math.abs(q.x-190)<1e-7&&Math.abs(q.y-180)<1e-7&&q.visible);
      assert.ok(!project(lon,lat,lon+180,-lat,d,140,190,180).visible);
      const cam=new T.PerspectiveCamera(360*Math.atan(180/(140*Math.sqrt(d*d-1)))/Math.PI,380/360,.08,16);
      cam.position.z=d;cam.updateMatrixWorld();
      const v=new T.Vector3(Math.cos(lat*rad)*Math.cos(lon*rad),Math.sin(lat*rad),-Math.cos(lat*rad)*Math.sin(lon*rad));
      v.applyEuler(new T.Euler((lat-5)*rad,-Math.PI/2-(lon+9)*rad,0,"XYZ")).project(cam);
      const shifted=project(lon,lat,lon+9,lat-5,d,140,190,180);
      assert.ok(Math.abs(shifted.x-(1+v.x)*190)<1e-7);
      assert.ok(Math.abs(shifted.y-(1-v.y)*180)<1e-7);
    }
  }
});

test("the city meshes grow at each level and the surface and cities release their resources",()=>{
  const regions=planetModel(career([])).snapshot().zones;
  const surface=makeSurface(T,{terrain:new T.Texture(),relief:new T.Texture(),weather:new T.Texture()});
  let last=0;
  for(let level=0;level<=4;level++){
    const cities=makeCities(T,regions.map(z=>({...z,level})));
    cities.update({time:1,selected:3,arrival:.5,motion:true});
    surface.update({time:1,sun:new T.Vector3(.7,.2,.5).normalize(),levels:regions.map(()=>level),motion:false});
    let vertices=0;
    for(const obj of cities.group.children){
      const a=obj.geometry.getAttribute("position");
      assert.ok(a.array.every(Number.isFinite));vertices+=a.count;
    }
    assert.ok(vertices>last);last=vertices;
    cities.dispose();assert.equal(cities.group.children.length,0);
  }
  surface.dispose();assert.equal(surface.group.children.length,0);
});

test("the offline library includes the whole planet while the home shell loads none of its assets",()=>{
  const self={};
  runInNewContext(readFileSync("offline-files.js","utf8"),{self});
  const {core,extras}=self.offlineFiles;
  for(const file of readdirSync("assets/planet")){
    assert.ok(!core.includes("assets/planet/"+file),file);
    assert.ok(extras.includes("assets/planet/"+file),file);
  }
});
