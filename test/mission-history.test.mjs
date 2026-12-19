import test from "node:test";
import assert from "node:assert/strict";
import "../assets/progress.js";
globalThis.NeuroforgeAccounts = {user:null};
globalThis.matchMedia = () => ({matches:false});
const {games,labs} = await import("../assets/modules/data.js");
const {variantFor} = await import("../assets/modules/races.js");
const {trendGroups,comparisonPanel} = await import("../assets/modules/trends.js");
const {extraReport} = await import("../assets/modules/reports.js");
const progress = globalThis.NeuroforgeProgress;
function sample(game,day,options={}) {
  return {game,id:"id"+day,date:`2026-11-${day}T10:00:00Z`,localDay:"2026-11-"+day,
    seconds:60,completed:true,mode:games[game-1].modes[0],variant:variantFor(game,{}),
    trials:[{correct:true,rt:620},{correct:false,rt:800}],...options};
}

test("new game cards keep the scored edition visible after a later legacy sync",()=>{
  for(const game of [11,26,30,34,39]){
    const current=sample(game,11);
    const old=sample(game,12,{
      mode:game===11?games[10].modes[1]:[30,34].includes(game)?current.mode:"Standard",
      variant:"",trials:game===39?[{correct:null,rt:null,selfRating:2}]:[{correct:true,rt:400}]
    });
    const all=[old,current],original=structuredClone(all);
    assert.match(progress.card(games[game-1],all),/Best 50% accuracy · 620 ms/,"game "+game);
    assert.equal(progress.personalRecord(current,all),"50% accuracy · 620 ms");
    assert.equal(progress.recordStatus(current,all).previous,null);
    if([30,34].includes(game)){
      const panel=comparisonPanel(trendGroups([current,old]));
      assert.ok(panel.includes(current.variant));
      assert.match(panel,/Original/);
    }
    assert.deepEqual(all,original);
  }
});

test("colour cues separate records only for tasks where a letter cue appears",()=>{
  for (const [game,mode,affected] of [[1,null,true],[1,"Auditory Stroop",false],[6,null,true],[24,"Shape and colour",true],
    [24,"Number rules",false],[25,null,true],[11,null,false],[26,null,false],[28,null,false],
    [30,null,false],[34,null,false],[39,null,false],[40,null,false]]) {
    const without=sample(game,11,mode?{mode}:{});
    const withCues=sample(game,12,{mode:without.mode,colourCues:true});
    const groups=trendGroups([without,withCues]);
    assert.equal(groups.length,affected?2:1,"game "+game);
    assert.equal(comparisonPanel(groups).includes("Colour cues"),affected);
    assert.equal(extraReport(games[game-1],withCues).includes("Letter cues"),affected);
    assert.equal(progress.personalRecord(withCues,[without]),affected?"":"50% accuracy · 620 ms");
    assert.equal(!!progress.recordStatus(withCues,[without]).previous,!affected);
  }
});

test("guided minutes remain visible beside scores without counting races, practice or partial runs",()=>{
  const current=sample(40,11);
  const walk=sample(40,12,{mode:"Meta-awareness",seconds:120,trials:[{correct:null,rt:null}]});
  const sameDay={...walk,id:"another",seconds:60,localDay:current.localDay};
  const others=[{practice:true},{assessment:"a"},{completed:false},{ghostId:"id11"}].map((flags,i)=>
    sample(40,13+i,{...flags,trials:[{correct:true,rt:10}]}));
  const chart=progress.abilities([current,walk,sameDay,...others],games,labs);
  assert.match(chart,/50% accuracy/);
  assert.match(chart,/2026-11-11 → 2026-11-12 · 2 min practice time/);
  assert.doesNotMatch(chart,/2026-11-1[3-6]/);
  assert.equal(progress.personalRecord(current,[current,...others]),"50% accuracy · 620 ms");
  assert.equal(progress.runReview(others[0],[current]),"");
});

test("listening probes count towards accuracy while their guided minutes stay separate",()=>{
  const mode=games[10].modes[1];
  const guide=sample(11,12,{mode,seconds:120});
  const mission=sample(11,12,{seconds:240});
  const chart=progress.abilities([guide,mission],games,labs);
  assert.match(chart,/50% accuracy/);
  assert.match(chart,/2 min practice time/);
  assert.doesNotMatch(chart,/6 min practice time/);
});

test("the analytics chart handles a large history and preserves spikes and endpoints",async()=>{
  const {renderChart}=await import("../assets/modules/metrics.js");
  const trials=Array.from({length:144000},(_,i)=>({correct:true,rt:i===61234?2300:700}));
  trials[0]={correct:false,rt:4000};
  trials[2].rt=600;
  trials[3].rt=900;
  trials.at(-1).rt=200;
  const svg=renderChart(trials);
  assert.match(svg,/>2300<\/text>/);
  assert.match(svg,/Trial 2 · 700 ms/);
  assert.match(svg,/Trial 144000 · 200 ms/);
  assert.doesNotMatch(svg,/NaN|Infinity|4000 ms/);
  assert.ok(svg.length<90000);
});
