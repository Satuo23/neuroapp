import test from "node:test";
import assert from "node:assert/strict";
import {tapes,memoryKey} from "../assets/omega/catalog.js";
import {sequence,start,settle,session,roundSeed,threshold,echo} from "../assets/omega/records.js";
import {newSave,adventure,validAdventure} from "../assets/modules/frontier-state.js";

const hit={correct:true,rt:570,detail:"On target",tag:"Test",choice:"Yes"};
test("Every Omega campaign has a working five-level contract, durable progression and independent replay",async()=>{
  assert.equal(new Set(tapes.map(t=>memoryKey(t[0]))).size,7);
  assert.equal(memoryKey(25),"alien");
  for(const [id,slug,title] of tapes){
    if(id===25)continue;
    const {mission,create,round}=await import("../assets/omega/"+slug+".js");
    assert.equal(mission.title,title);
    assert.equal(typeof create,"function");
    assert.equal(typeof round,"function");
    assert.equal(mission.levels.length,5);
    const key=memoryKey(id),records=[];
    let save=newSave[key]();
    for(let level=1;level<=5;level++){
      const {rounds}=mission.levels[level-1];
      assert.ok(rounds>=3&&rounds<=10);
      assert.equal(start(save,level+1,12,"omega-locked"),save);
      save=start(save,level,4000+level,"omega-"+level);
      for(let i=0;i<rounds;i++){
        const token=roundSeed(save.run),good=i<threshold(rounds);
        const copy=adventure(()=>structuredClone(save),key);
        assert.deepEqual(copy,save);
        assert.equal(sequence(token)(),sequence(roundSeed(copy.run))());
        const result=settle(save,token,rounds,{...hit,correct:good},1370);
        const s=session(id,mission,copy.run,result,new Date(),"2026-12-21");
        assert.equal(result.done,i===rounds-1);
        if(result.done){
          assert.ok(result.won);assert.equal(result.next.cleared,level);
          assert.equal(s.trials.length,rounds);records.unshift(s);
          assert.equal(echo(records,id,mission,level).length,rounds);
        }else assert.equal(s,null);
        save=result.next;
        assert.ok(validAdventure(key,save));
        assert.equal(settle(save,token,rounds,hit,150),null);
      }
    }
    assert.equal(save.cleared,5);
    const replay=start(save,1,0,"omega-replay");
    assert.equal(replay.cleared,5);
    assert.equal(validAdventure(key,{...replay,run:{...replay.run,level:6}}),false);
  }
});
test("Unsuccessful attempts leave records intact and do not restore a memory",()=>{
  let save=start(newSave.omega9(),1,423,"omega-signal");
  for(let i=0;i<3;i++){
    const result=settle(save,roundSeed(save.run),3,{...hit,correct:false},210);
    save=result.next;
    assert.equal(result.won,false);
    assert.equal(save.cleared,0);
  }
  assert.equal(save.run,null);
  assert.deepEqual(save.best,[0,0,0,0,0]);
});
