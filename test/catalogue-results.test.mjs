import test from "node:test";
import assert from "node:assert/strict";
import "../assets/workspace.js";
import "../assets/progress.js";
globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const {activeGames,games,labs,labGames,historyLabel,baselineStatus}=await import("../assets/modules/data.js");
const {metricDetails}=await import("../assets/modules/measurements.js");
const {raceOptions}=await import("../assets/modules/races.js");
const {buildTrial}=await import("../assets/modules/trials.js");

test("every new title, original title and selectable mode can be found in the home library",()=>{
  for (const [id,title] of [[11,"Aurora Sound"],[26,"Sky Ferry"],[28,"Parallax"],[30,"Star Atlas"],[34,"Skyline Studio"],[39,"Lantern Archive"],[40,"The Return"]]) {
    const game=games[id-1];
    assert.equal(game.edition,title);
    for (const name of [title,game.name,...game.modes]) {
      const words=name.toLowerCase().split(/\s+/);
      const matches=activeGames.filter(g=>NeuroforgeWorkspace.matchesGame(g,labs[g.lab],words));
      assert.ok(matches.includes(game),name);
    }
  }
  assert.deepEqual(labGames(0,"audio").map(g=>g.id),[1,4,11,12,13,14,15]);
  assert.equal(labGames(0,"visual").length,10);
  assert.equal(labGames(0,"all").length,15);
});

test("history distinguishes unfinished runs, old reflections and current editions",()=>{
  assert.equal(historyLabel({game:28,mode:"Standard"}),"Perspective Engine · Reflection");
  assert.equal(historyLabel({game:30,mode:"20 concepts",variant:"Star Atlas",completed:false}),
    "Semantic Constellation · Star Atlas · 20 concepts · Partial");
  assert.equal(historyLabel({game:30,mode:"20 concepts"}),"Semantic Constellation · 20 concepts");
  assert.match(historyLabel({game:40,mode:"The Return"}),/Steady Observer · The Return$/);
});

test("only complete runs in the selected assessment unlock the next stage",()=>{
  const run=(game,assessment,completed=true)=>({game,assessment,completed,trials:[{correct:true}]});
  const sessions=[run(16),run(2,"other"),run(16,"current",false)];
  assert.equal(baselineStatus(null,sessions).done.length,0);
  assert.equal(baselineStatus("current",sessions).next,16);
  for(const [game,next] of [[16,2],[2,24],[24,undefined]]){
    sessions.push(run(game,"current"));
    assert.equal(baselineStatus("current",sessions).next,next);
  }
});

test("word, sound and cargo targets do not create false signal-detection reports",()=>{
  const trials=Array.from({length:120},(_,i)=>({condition:"Biology",target:"cell",ruleType:"Repair",
    question:"Story "+i,rt:420,correct:i%2===0}));
  for(const id of [11,26,30,34]) {
    const report=metricDetails(games[id-1],{trials,seconds:120});
    assert.doesNotMatch(report,/False alarms|Hits \/ misses|Sensitivity/);
    if([26,30].includes(id)) assert.doesNotMatch(report,/Story/);
    assert.match(report,/50%/);
  }
  const report=metricDetails(games[2],{seconds:15,trials:[
    {target:true,correct:true},{target:true,correct:false},{target:false,correct:false},
    {target:false,correct:null},{target:"word",correct:false}]});
  assert.match(report,/Hits \/ misses<\/small><b>1 \/ 1/);
  assert.match(report,/False alarms<\/small><b>1</);
  assert.match(report,/Sensitivity/);
});

test("guided listening renders the previously chosen sources and levels",()=>{
  let html;
  const memory={scapes:["Birds","Rain","Clock ticking"],mixLevels:[0,.37,1]};
  assert.throws(()=>buildTrial({id:11,mode:"Beginner · 90 seconds",practice:false,index:1,memory,level:1})
    .setup({stim(markup){html=markup;throw new Error("stop before sound")},area:{}}),/stop before sound/);
  assert.match(html,/<option selected>Birds/);
  assert.deepEqual([...html.matchAll(/type="range"[^>]*value="(\d+)"/g)].map(m=>+m[1]),[0,37,100]);
});

test("ghost eligibility ignores irrelevant colour settings and rejects mismatched visual cues",()=>{
  for(const [game,mode,hasCue] of [[1,"Auditory Stroop",false],[1,games[0].modes[0],true],[24,"Number rules",false],[24,"Letter and colour",true]]){
    const source={id:"run",game,mode,completed:true,colourCues:true,date:"2025-08-01",trials:Array.from({length:10},()=>({correct:true,level:1,rt:450}))};
    assert.ok(raceOptions(source,true));
    assert.equal(Boolean(raceOptions(source,false)),!hasCue);
  }
});

test("new offline releases offer refresh on home without interrupting a session",async()=>{
  const {runInNewContext}=await import("node:vm");
  const {readFile}=await import("node:fs/promises");
  const serviceWorker=new EventTarget();
  let reloads=0,home,button;
  const context={navigator:{serviceWorker},matchMedia:()=>({matches:false}),
    location:{protocol:"https:",reload(){reloads++}},
    window:{isSecureContext:true,addEventListener(){}},
    document:{querySelector:()=>home,querySelectorAll:()=>[],addEventListener(){},
      createElement:()=>({dataset:{}})}};
  runInNewContext(await readFile(new URL("../assets/install.js",import.meta.url),"utf8"),context);
  const sync=context.NeuroforgeInstall.sync;
  const hub={querySelector:()=>button,prepend(node){assert.ok(!button);button=node}};
  home=hub;
  serviceWorker.controller={};
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  assert.equal(button,undefined);
  home=null;
  serviceWorker.controller={};
  serviceWorker.dispatchEvent(new Event("controllerchange"));
  assert.equal(button,undefined);
  home=hub;
  sync();sync();
  assert.equal(reloads,0);
  assert.match(button.textContent,/Refresh/);
  button.onclick();
  assert.equal(reloads,1);
});
