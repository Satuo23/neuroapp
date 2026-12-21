import test from "node:test";
import assert from "node:assert/strict";
import {recent,pair,verdict,calibration} from "../assets/other/trial.js";

const source=[1,0,3,2,3,0].map((answer,i)=>({
  answer,choice:i===4?1:answer,correct:i!==4,rt:i===3?1409:301+13*i
}));
test("Sora uses only complete, timed decisions from the latest six taps",()=>{
  assert.deepEqual(recent([]),[]);
  assert.deepEqual(recent(source.slice(1)),[]);
  for(const bad of [{rt:null},{rt:0},{choice:9},{correct:false}]){
    assert.deepEqual(recent([{...source[0],...bad},...source.slice(1)]),[]);
  }
  assert.deepEqual(recent([{},...source]),source);
  assert.equal(pair([],{}),null);
});
test("The two anonymous recordings share cues, retain original timings and assign a fair verdict",()=>{
  const before=structuredClone(source);
  for(const r of [.21,.86]){
    const out=pair(source,{rt:628,n:26,accuracy:.8},()=>r);
    assert.equal(out.own,r<.5?0:1);
    assert.deepEqual(out.runs[out.own],source);
    const echo=out.runs[1-out.own];
    assert.deepEqual(echo.map(t=>t.answer),source.map(t=>t.answer));
    assert.ok(echo.every(t=>t.rt>0&&t.correct===(t.answer===t.choice)));
    assert.notDeepEqual(echo,source);
    assert.equal(verdict(out,out.own).score,100);
    assert.equal(verdict(out,1-out.own).won,false);
    assert.deepEqual(verdict(out,out.own).traces,[]);
  }
  assert.deepEqual(source,before);
});
test("New players receive six varied cues, with no repeated neighbouring gates",()=>{
  const seq=calibration(()=>.5);
  assert.equal(seq.length,6);
  assert.equal(new Set(seq).size,4);
  assert.ok(seq.every((v,i)=>v>=0&&v<4&&v!==seq[i-1]));
});
