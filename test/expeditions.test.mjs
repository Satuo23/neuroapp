import test from "node:test";
import assert from "node:assert/strict";
import "../assets/progress.js";
globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const { buildTrial }=await import("../assets/modules/trials.js");
const { stageResults, stageRecap }=await import("../assets/modules/campaign.js");
const { expeditionScreen, expeditionStats }=await import("../assets/expeditions/view.js");
const { games }=await import("../assets/modules/data.js");

test("Quantum Decisions has one exact match and retains the level-dependent option count",()=>{
  for(let level=1;level<=7;level++){
    for(let index=0;index<10;index++){
      const config={id:17,mode:"Standard",level,index,total:10,memory:{}};
      const t=buildTrial(config);
      const count=Math.min(8,[2,4,6][index%3]+Math.floor((level-1)/2));
      assert.equal(t.choices.length,count);
      assert.equal(new Set(t.choices).size,count);
      const session={...config,game:games[16],trials:[],opt:{}};
      const html=expeditionScreen(session,t,expeditionStats(session));
      const labels=Array.from(html.matchAll(/class="cipher-seal" role="img" aria-label="([^"]+)"/g),m=>m[1]);
      assert.equal(labels.length,count+1);
      assert.equal(labels[0],labels[t.answer+1]);
    }
  }
});

test("Signal Hunter rotates signatures and keeps exactly the scheduled number of matches in both modes",()=>{
  for(const mode of games[5].modes){
    for(let level=1;level<=7;level++){
      const memory={ghostSignals:[true,false,true,false]};
      const keys=new Set();
      for(let index=0;index<4;index++){
        const t=buildTrial({id:6,mode,level,index,memory});
        const [key,...contacts]=Array.from(t.stim.matchAll(/class="ex-glyph" style="color:([^"]+)">\s*<svg[^>]*><path d="([^"]+)"/g),m=>m[1]+m[2]);
        keys.add(key);
        assert.equal(contacts.length,[12,16,20,25,30,36,42][level-1]);
        assert.equal(contacts.filter(x=>x===key).length,Number(memory.ghostSignals[index]));
        assert.equal(t.answer,memory.ghostSignals[index]?0:1);
      }
      assert.equal(keys.size,4);
    }
  }
});

test("Firewall keeps two locks per wave, never signals pitch visually and preserves timing and score",()=>{
  for(const mode of games[3].modes){
    const memory={};
    for(let index=0;index<24;index++){
      const wave=Math.floor(index/8);
      const config={id:4,index,mode,level:7,memory};
      const t=buildTrial(config);
      assert.equal(t.target,buildTrial(config).target);
      assert.equal(t.auto,Math.max(560,1510-6*123-wave*100));
      assert.equal(t.answer,t.target?0:-1);
      assert.equal(t.stim.match(/class="ex-lane"/g).length,wave+1);
      assert.ok(!t.stim.includes("data-packet"));
      let inserted,delay,callback,ready=false;
      const lane={insertAdjacentHTML:(_,html)=>{inserted=html;}};
      const board={dataset:{},querySelectorAll:()=>[lane,lane,lane]};
      t.setup({area:{querySelector:()=>board},prompt:()=>{},later:(ms,fn)=>{delay=ms;callback=fn;},ready:()=>{ready=true;}});
      assert.ok(delay>=230&&delay<=580);
      assert.equal(ready,false);
      callback();
      assert.equal(ready,true);
      assert.ok(inserted.includes('data-packet="'+(mode==="Auditory"?"audio":t.target?"open":"locked")+'"'));
      t.onAnswer(true);
    }
    for(const wave of memory.firewallWaves)assert.equal(wave.filter(x=>!x).length,2);
    assert.equal(memory.firewallScore,3450);
    assert.equal(memory.firewallCombo,24);
  }
});

test("Stage rewards and historical recaps use the same boundaries, and partial runs award nothing",()=>{
  const trials=Array.from({length:10},(_,i)=>({correct:i!==1 && i!==5}));
  for(const game of [6,17]){
    const s={game,trials,completed:true};
    assert.deepEqual(stageResults(game,trials).map(r=>r.win),[true,false,true]);
    assert.equal(stageRecap(s).match(/class="earned"/g).length,2);
    assert.equal(stageRecap({...s,completed:false}),"");
  }
  const wave=Array.from({length:24},(_,i)=>({target:i%4!==3,correct:i!==7}));
  assert.deepEqual(stageResults(4,wave).map(r=>r.win),[false,true,true]);
});
