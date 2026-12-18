import test from "node:test";
import assert from "node:assert/strict";
import { railTrial, sonarTrial } from "../assets/expeditions/attention.js";
import { flankerTrial } from "../assets/modules/flanker.js";

const fixed={ri:(_min,max)=>max,shuffle:values=>values,pick:values=>values[0]};

test("The formation changes with difficulty without moving the centre off its mark",()=>{
  const layouts=["line","wedge","wedge","split","split","echelon","echelon"];
  for(const [index,layout] of layouts.entries()){
    const t=flankerTrial({index:0,total:10,level:index+1,mode:"Compass",memory:{}},fixed);
    assert.equal(t.formation,layout);
    assert.match(t.stim,/--offset:0" aria-hidden="true" class="echo-cell echo-centre"/);
    assert.equal(t.stim.includes("data-bearing="),false);
    assert.equal(t.feedbackMs,400);
  }
});

test("Sonar starts on exposure, hides the contacts at recall and shows the answer after a choice",()=>{
  for(const mode of ["Identification","Spatial cueing"]){
    for(let level=1;level<=7;level++){
      const t=sonarTrial({level,mode},fixed);
      assert.equal(t.location,"Lower right");
      assert.ok(t.stim.includes(mode==="Spatial cueing"?"↓":"+"));
      assert.doesNotMatch(t.stim,/sn-blip/);
      const layer={replaceChildren(){this.innerHTML="";}};
      const zones=[0,1,2,3].map(()=>({disabled:true,classList:new Set()}));
      const board={dataset:{},querySelector:s=>s===".sn-contacts"?layer:{},querySelectorAll:()=>zones};
      const area={querySelector:()=>board};
      let delay,fire,ready=false,choice;
      t.setup({area,prompt(){},ready(){ready=true;},choose:i=>{choice=i;},later(ms,fn){delay=ms;fire=fn;}});
      assert.equal(delay,550);
      assert.equal(ready,false);
      fire();
      assert.ok(ready);
      assert.equal(delay,[1350,1050,800,640,510,400,320][level-1]);
      assert.equal(board.dataset.phase,"scan");
      const scan=layer.innerHTML;
      assert.equal(scan.match(/class="sn-blip"/g).length,4*(1+Math.floor(level/2)));
      assert.equal(scan.match(/data-echo="diamond"/g).length,1);
      fire();
      assert.equal(board.dataset.phase,"recall");
      assert.equal(layer.innerHTML,"");
      zones[0].onclick();
      assert.equal(choice,0);
      t.reveal(area,{correct:false});
      assert.equal(board.dataset.phase,"resolved");
      assert.equal(layer.innerHTML,scan);
      assert.ok(zones.every(z=>z.disabled));
      assert.ok(zones[t.answer].classList.has("sn-hit"));
    }
  }
});

test("Rail reconnect accepts ports in order and excludes repair time from the number task",t=>{
  const previous=globalThis.document;
  globalThis.document=new EventTarget();
  t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;});
  for(let level=1;level<=7;level++){
    const interrupted=Array.from({length:10},(_,index)=>railTrial({level,index},fixed))
      .filter(trial=>trial.condition==="Resumption");
    assert.equal(interrupted.length,level<4?3:5);
    const trial=interrupted[0];
    const ports=["A","B","C","D"].map(port=>({dataset:{port}}));
    const route=ports.map(()=>({classList:new Set()}));
    const hint={dataset:{},removeAttribute(){delete this.dataset.retry;}};
    const area={querySelector:()=>hint,querySelectorAll:s=>s==="[data-port]"?ports:route};
    let displayed,delay,mask,starts=0;
    trial.setup({area,alive:()=>true,signal:new AbortController().signal,stim:html=>{displayed=html;},
      ready(){starts++;assert.match(displayed,/data-rail="live"/);},later(ms,fn){delay=ms;mask=fn;}});
    assert.equal(displayed.match(/data-port=/g).length,level<3?2:level<6?3:4);
    assert.doesNotMatch(displayed,/rt-number/);
    ports[1].onclick();
    assert.ok(hint.dataset.retry);
    const steps=level<4?1:level<7?2:3;
    for(let i=0;i<steps;i++){
      assert.equal(starts,0);
      assert.equal(delay,undefined);
      if(i===0)document.dispatchEvent(Object.assign(new Event("keydown"),{key:"a"}));
      else ports[i].onclick();
      assert.ok(ports[i].disabled);
    }
    assert.equal(starts,1);
    assert.equal(trial.answer,0);
    assert.equal(delay,[undefined,undefined,2300,1850,1480,1150,900][level-1]);
    if(mask){mask();assert.match(displayed,/data-rail="hold"/);}
  }
});

test("Stage rewards use the course goals and skip assessments and partial runs",async()=>{
  globalThis.matchMedia=()=>({matches:false});
  globalThis.NeuroforgeAccounts={user:null};
  const {stageResults,stageRecap}=await import("../assets/modules/campaign.js");
  const trials=Array.from({length:10},(_,n)=>({correct:![0,1,5].includes(n)}));
  for(const game of [2,5,8]){
    const session={game,trials,completed:true};
    assert.deepEqual(stageResults(game,trials).map(s=>s.win),[game===2,game===2,true]);
    assert.equal(stageRecap(session).match(/class="earned"/g).length,game===2?3:1);
    assert.equal(stageRecap({...session,assessment:true}),"");
    assert.equal(stageRecap({...session,completed:false}),"");
  }
});
