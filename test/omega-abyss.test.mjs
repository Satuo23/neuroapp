import test from "node:test";
import assert from "node:assert/strict";
import {mission,recording,notes,report} from "../assets/omega/abyss.js";
import {sequence,threshold} from "../assets/omega/records.js";

test("Abyss recordings replay exactly, place doubles on varied beats and leave a full gap between beats",()=>{
  assert.equal(mission.levels.length,5);
  for(let level=1;level<=5;level++){
    const seen=new Set();
    for(let seed=1;seed<=70;seed++){
      const track=recording(level,0,sequence(seed)),events=notes(track);
      assert.deepEqual(events,notes(recording(level,0,sequence(seed))));
      const {streams,period,beats}=track;
      assert.equal(new Set(streams.map(s=>s.voice)).size,streams.length);
      assert.equal(events[0].time,0);
      assert.equal(events[0].voice,streams[0].voice);
      assert.ok(events.slice(1).every(e=>e.time>=1));
      for(const stream of streams){
        const times=events.slice(1).filter(n=>n.voice===stream.voice).map(n=>n.time);
        const first=times[0];
        const pairs=Array.from({length:beats},(_,i)=>times.filter(t=>Math.abs(t-first-i*period)<.22));
        pairs.forEach((hits,i)=>assert.equal(hits.length,i===stream.beat?2:1));
        for(let i=1;i<times.length;i++)assert.ok(times[i]-times[i-1]>.19);
      }
      const target=streams[0];
      seen.add(target.beat);
      for(const double of [true,false]){
        const feedback=report(track,[],double);
        assert.equal(feedback.correct,(target.beat>=0)===double);
        assert.ok(feedback.detail.length<=170);
      }
      if(level===4)assert.deepEqual(streams.slice(0,2).map(s=>s.voice),[0,3]);
      if(level===5)assert.equal(track.depth,10000);
    }
    assert.ok(seen.has(-1)&&seen.size>=4);
  }
});

test("A missed voice returns, and guessing the same answer cannot clear a dive",()=>{
  const failed={tag:"Moon whale · single",correct:false};
  assert.equal(recording(3,2,sequence(4),[failed]).streams[0].voice,1);
  for(const [i,{rounds}] of mission.levels.entries()){
    for(const double of [true,false]){
      const prior=[];
      for(let j=0;j<rounds;j++){
        const plan=recording(i+1,j,sequence(83*j+i),prior);
        prior.push(report(plan,prior,double));
      }
      assert.ok(prior.filter(r=>r.correct).length<threshold(rounds));
    }
  }
});
