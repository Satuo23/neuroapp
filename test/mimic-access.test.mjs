import test from "node:test";
import assert from "node:assert/strict";
import {newSave,validAdventure} from "../assets/modules/frontier-state.js";
import {start,challenge,respond,replayState} from "../assets/mimic/model.js";
import {home,ending,archive} from "../assets/mimic/display.js";

test("The free encounter earns Lumen and can be replayed without opening level two",()=>{
  const save=newSave.mimic();
  assert.match(home(save,1,false),/Free encounter · Level 01/);
  assert.doesNotMatch(home(save,1,false),/Replay level|Classic Scanner <svg/);
  const run=start(save,1,145,"mimic-free",false);
  assert.match(home(run,1,false),/Resume · 0/);
  let result={save:run},scan;
  for(let i=0;i<6;i++){
    scan=challenge(result.save);
    result=respond(result.save,scan,scan.present,256,false);
  }
  const earned=result.save;
  assert.equal(earned.cleared,1);
  assert.equal(earned.best[0],6);
  assert.equal(start(earned,2,17,"mimic-next",false),earned);
  assert.equal(start(earned,2,17,"mimic-next",true).run.level,2);
  assert.match(ending(scan,result,false),/href="#\/membership">Continue with Pro/);
  assert.match(ending(scan,result,false),/Replay level 01/);
  assert.match(ending(scan,result,true),/Next · Recognition/);
  assert.match(home(earned,1,false),/Level 2, Recognition, locked/);
  assert.match(archive(earned,1),/Lumen/);
});

test("A free replay preserves earned specimens and the exact in-progress advanced scan",()=>{
  const initial={...newSave.mimic(),cleared:2,best:[4,5,0,0,0]};
  const run=start(initial,3,1729,"mimic-3");
  const scan=challenge(run);
  const saved=respond(run,scan,scan.present,267,false).save;
  const replay=replayState(saved,false);
  assert.equal(replay.checkpoint,3);
  assert.equal(replay.initial.run,null);
  assert.match(archive(replay.initial,2),/Prism/);
  const sample=start(replay.initial,1,1833,"mimic-replay",false);
  const round=challenge(sample);
  const persisted=replay.persist(respond(sample,round,round.present,310,false).save);
  assert.ok(validAdventure("mimic",persisted));
  assert.deepEqual(persisted,saved);
  assert.deepEqual(challenge(replayState(persisted,true).initial),challenge(saved));
});
