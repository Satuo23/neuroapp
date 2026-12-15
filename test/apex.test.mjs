import {test} from "node:test";
import assert from "node:assert/strict";
import {newSave,validAdventure,adventure,monthKey} from "../assets/modules/frontier-state.js";
import {holdPlan,encounter,verdict,clearGuardian,order,finishPrix,standings,pilotTime} from "../assets/modules/competition.js";

globalThis.matchMedia=()=>({matches:false});
globalThis.NeuroforgeAccounts={user:null};
const {buildTrial}=await import("../assets/modules/trials.js");
const {voyages,badgeEarned,voyageShelf}=await import("../assets/modules/stages.js");

test("Grand Prix cumulative times permit overtakes and keep sector and track records independently",()=>{
  const initial=newSave.prix();
  const run=t=>Array(9).fill(t);
  assert.throws(()=>finishPrix(initial,2,run(280)));
  for(const t of [0,99,1501,1799,undefined,NaN])assert.throws(()=>finishPrix(initial,0,run(t)));
  assert.equal(order(0,[450]).at(-1).id,0);
  assert.equal(order(0,[450,121]).at(0).id,0);
  assert.equal(order(0,[400,200]).find(r=>r.id===3).ms,pilotTime(0,2,0)+pilotTime(0,2,1));
  const first=finishPrix(initial,0,run(226));
  assert.equal(first.pos,0);
  const retry=finishPrix(first.next,0,[210,210,210,1800,...Array(5).fill(300)]);
  assert.equal(retry.next.scores[0],2034);
  assert.equal(retry.next.splits[0],630);
  assert.equal(retry.ms,3930);
  assert.deepEqual(first.next.wins,[1,1,1,1,1]);
  assert.deepEqual(initial,newSave.prix());
});
test("Five planets score one trophy per UTC month, with pilot memory across seasons",()=>{
  let state=newSave.prix();
  for(let i=0;i<5;i++){
    const finish=finishPrix(state,i,Array(9).fill(275));
    assert.equal(finish.trophy,i===4);
    state=finish.next;
    assert.ok(validAdventure("prix",state));
  }
  assert.equal(standings(state.scores)[0].points,60);
  assert.equal(finishPrix(state,4,Array(9).fill(190)).trophy,false);
  assert.equal(monthKey(new Date("2026-01-01T00:00Z"))-monthKey(new Date("2025-12-31T23:59Z")),1);
  const archived={...state,season:monthKey()-1,medals:[monthKey()-1]};
  const next=adventure(()=>archived,"prix");
  assert.deepEqual(next.scores,[0,0,0,0,0]);
  assert.deepEqual(next.medals,archived.medals);
  assert.deepEqual(next.wins,archived.wins);
  assert.equal(validAdventure("prix",{...archived,scores:[0,2800,0,0,0]}),false);
});
test("All bosses have exactly two holds, four actionable waves and equivalent visual cues",()=>{
  for(let id=0;id<6;id++)for(const value of [0,.36,.74,.999]){
    const rand=()=>value,holds=holdPlan(id,rand);
    const packets=Array.from({length:6},(_,n)=>encounter(id,n,false,0,rand,holds));
    assert.equal(packets.filter(p=>!p.targets.length).length,2);
    packets.forEach((p,n)=>{
      const alt=encounter(id,n,true,0,rand,holds);
      assert.deepEqual(alt.targets,p.targets);
      assert.deepEqual(alt.lanes,p.lanes);
      assert.equal(alt.limit,p.limit);
      assert.equal(verdict(p,[]),"waiting");
      assert.equal(verdict(p,[],true),p.targets.length?"miss":"hit");
      assert.equal(verdict(p,[...p.targets].reverse(),true),"hit");
      p.lanes.forEach((_,i)=>{
        if(!p.targets.includes(i))assert.equal(verdict(p,[i]),"wrong");
      });
      if(p.targets.length===2)assert.equal(verdict(p,[p.targets[1]]),"waiting");
      if(p.marked>=0)assert.equal(p.lanes[(p.marked+1)%3],"OPEN");
      assert.ok(encounter(id,n,false,75,rand,holds).limit>=780);
    });
    if(id===1||id===5)assert.ok(packets.some(p=>p.targets.length===2));
    if(id===2)assert.ok(packets.every((p,n)=>!n||p.limit<packets[n-1].limit));
    if(id===3||id===5)assert.ok(packets.some(p=>p.rule.includes("LOCK")));
    if(id>=4)assert.deepEqual(new Set(packets.filter(p=>p.audio).map(p=>p.targets.length)),new Set([0,1]));
  }
});
test("Survival and perfect marks require real boss progress",()=>{
  let state=newSave.gauntlet();
  assert.equal(clearGuardian(state,1,6),state);
  assert.equal(clearGuardian(state,0,4),state);
  for(let id=0;id<6;id++)state=clearGuardian(state,id,id%2?5:6);
  assert.equal(state.cleared,6);
  assert.equal(state.perfect,21);
  assert.equal(clearGuardian(state,1,6).perfect,23);
  assert.ok(validAdventure("gauntlet",state));
  assert.ok(!validAdventure("gauntlet",{...state,cleared:1}));
});
test("Reactor heat stays bounded and never affects scoring or the deadline",()=>{
  const c={id:22,level:1,total:10,memory:{},opt:{numberLevel:1,deadline:4}};
  for(let i=0;i<10;i++){
    const trial=buildTrial({...c,index:i,mode:i%2?"Addition":"Comparison"});
    assert.equal(trial.auto,4000);
    trial.onAnswer(i>=4);
    const el={};
    assert.ok(trial.reveal(el,{correct:i>=4}));
    assert.match(el.innerHTML,/od-thermal/);
    assert.equal(c.memory.heat,i<4?Math.min(6,2*i+2):9-i);
  }
  assert.equal(c.memory.charge,6);
});
test("Audio monitors show no answer clues and identify differences after the choice",()=>{
  for(const id of [12,14]){
    const first=buildTrial({id,level:1});
    for(let i=0;i<30;i++){
      const t=buildTrial({id,level:5});
      assert.equal(t.stim,first.stim);
      const el={},text=t.reveal(el,{correct:true});
      assert.equal(/Same pitch|Identical tracks/.test(text),t.answer===0);
      assert.ok(!el.innerHTML.includes("data-replay"));
    }
  }
});
test("Mission badges derive from complete sessions and count each game once",()=>{
  const run=game=>({game,completed:true,trials:[true,true,true,true,false].map(correct=>({correct}))});
  const s=run(7);
  assert.equal(badgeEarned(s),true);
  assert.equal(badgeEarned({...s,completed:false}),false);
  assert.equal(badgeEarned({...s,assessment:"initial"}),false);
  assert.equal(badgeEarned({...s,trials:s.trials.slice(1)}),false);
  assert.equal(badgeEarned({...s,game:40,trials:[{correct:null}]}),true);
  const runs=Object.keys(voyages).map(Number).map(run);
  assert.match(voyageShelf([...runs,s]),/8 \/ 8/);
});
