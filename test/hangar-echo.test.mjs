import test from "node:test";
import assert from "node:assert/strict";
globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const {games}=await import("../assets/modules/data.js");
const {totalFor,raceOptions}=await import("../assets/modules/races.js");
const {echoCourses,echoView}=await import("../assets/hangar/echo.js");
function sample(n,hits=10,rt=410,options={}) {
  const game=options.game??16,mode=options.mode??games[game-1].modes[0];
  return {run:{id:"e"+n,date:new Date(2026,11,1,n).toISOString(),completed:true,game,mode,
    trials:Array.from({length:totalFor(game,mode)},(_,i)=>({level:2,correct:i<hits,rt})), ...options}};
}
test("Echo Fleet selects existing raceable flights by setup without scoring rematches",()=>{
  const entries=[sample(1,9),sample(2,5),sample(3,10,500),sample(4,10,470),sample(5,7,20),
    sample(6,6,100,{mode:"Auditory"}),sample(7,10,30,{ghostId:"e4"}),
    sample(8,1,10,{assessment:"xyz"}),sample(9,1,0,{practice:true}),sample(10,1,80,{tutorial:true}),
    sample(11,0,0,{completed:false}), sample(12,10,5,{id:'"bad"'}),sample(13,10,2,{game:40})];
  const before=structuredClone(entries);
  const courses=echoCourses(entries);
  assert.equal(courses.length,2);
  assert.equal(courses[0].slots[0].run.mode,"Auditory");
  assert.equal(courses[1].count,5);
  assert.deepEqual(courses[1].slots.map(p=>p.run.id),["e1","e5","e4","e2"]);
  for (const {slots} of courses) for(const slot of slots) if(slot) assert.ok(raceOptions(slot.run));
  const page=echoView({entries});
  assert.match(page,/data-race="e6"/);
  assert.match(page,/data-hec-course/);
  assert.doesNotMatch(page,/bad|e13"/);
  assert.deepEqual(entries,before);
});
test("Echo Fleet separates variants and follows colour-cue eligibility",()=>{
  const entries=[sample(1,10,40,{game:6,colourCues:true}),sample(2,10,70,{game:6,colourCues:false}),
    sample(3,10,400,{game:33,variant:"Science"}),sample(4,10,500,{game:33,variant:"History"})];
  for (const flag of [false,true]) {
    const courses=echoCourses(entries,flag);
    assert.equal(courses.length,3);
    assert.equal(courses[2].slots[0].run.colourCues,flag);
  }
});
test("First flight unlocks real roles without inventing a Shadow, scores or a timer",()=>{
  const empty=echoView({entries:[]});
  assert.match(empty,/Play Lightspeed/);
  assert.doesNotMatch(empty,/data-race=|data-hec-scrub/);
  const entries=[sample(1,10,null)];
  const [course]=echoCourses(entries);
  assert.equal(course.slots[3],null);
  assert.equal(course.slots[2].median,null);
  const html=echoView({entries});
  assert.equal(html.match(/class="hec-lane"/g).length,1);
  assert.match(html,/Origin · Recent · Prime/);
  assert.doesNotMatch(html,/0 ms/);
  entries.push(sample(2,7,80));
  entries[1].run.trials[3].level=3;
  assert.match(echoView({entries}),/Levels differ/);
});
