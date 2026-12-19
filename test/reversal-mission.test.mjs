import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.NeuroforgeAccounts = {user:null};
globalThis.matchMedia = () => ({matches:false});
const { trial, board, setup, feedback, hero } = await import('../assets/missions/reversal.js');

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 2**32;
  };
}
function run(seed, practice=false) {
  const state = {practice, total:practice?3:16, memory:{}}, random=seeded(seed);
  return Array.from({length:state.total},(_,index)=>trial({...state,index},random));
}

// Read only the rendered evidence and the preceding proven destination.
// The source of truth here is what the player sees, never an internal flag.
function deduce(t, html, last) {
  if (html.includes('Routes unchanged')) {
    assert.ok(last);
    const direction = last.answer ? 'East' : 'West';
    assert.ok(html.includes(last.target+' → '+direction));
    return t.target===last.target ? last.answer : 1-last.answer;
  }
  assert.ok(html.includes('Test flight'));
  const log = html.split('sf-sky')[0];
  const test = log.match(/(Sun|Moon)<\/span>.*?(West|East)<\/span>.*?(Docked|Failed)/);
  assert.ok(test);
  const dock = test[2]==='West' ? 0 : 1;
  const tested = test[3]==='Docked' ? dock : 1-dock;
  return test[1]===t.target ? tested : 1-tested;
}
test('Sky Ferry  · every dispatch can be solved from the displayed evidence',()=>{
  const cues=new Set(), answers=new Set(), schedules=new Set();
  for (let seed=0;seed<256;seed++) {
    const legs=run(seed*1357819+3);
    let turns=[], prior;
    for (const [index,t] of legs.entries()) {
      const html = board({index},t);
      assert.equal(deduce(t,html,legs[index-1]),t.answer);
      const sun=t.target==='Sun'?t.answer:1-t.answer;
      assert.equal(t.condition,!index?'Launch':sun===prior?'Hold':'Reversal');
      if (t.condition==='Reversal') {
        assert.notEqual(t.ruleType,'Recall');
        turns.push(index);
        assert.match(t.explanation,/Routes swapped/);
      }
      if (t.ruleType==='Recall') {
        assert.equal(t.condition,'Hold');
        assert.notEqual(legs[index-1].ruleType,'Recall');
      }
      // The tested cargo can be the opposite of the requested cargo. Keep
      // both in the review instead of showing an answer without a question.
      assert.ok(t.recap.includes(t.question));
      assert.ok(t.recap.includes(t.explanation));
      assert.equal(t.choices.length,2);
      assert.match(t.explanation,new RegExp(t.target+' docks at '+(t.answer?'East':'West')));
      assert.equal(html.match(/data-choice="/g).length,2);
      assert.ok(t.manualContinue && !t.selfRate && !t.input);
      answers.add(t.target+t.answer); cues.add(t.ruleType);
      prior=sun;
    }
    assert.ok(turns.length>=3);
    assert.ok(turns.every((n,i)=>n-(turns[i-1]??0)>=2 && n-(turns[i-1]??0)<=5));
    schedules.add(turns.join(','));
  }
  assert.equal(answers.size,4);
  assert.equal(cues.size,3);
  assert.ok(schedules.size>100);
});
test('Sky Ferry · practice teaches a verified dock, opposite cargo and a failed probe after a swap',()=>{
  const [first,other,flip]=run(5,true);
  assert.equal(first.leg.testLoad,first.leg.load);
  assert.equal(first.ruleType,'Docked');
  assert.notEqual(other.leg.testLoad,other.leg.load);
  assert.equal(other.ruleType,'Docked');
  assert.equal(flip.condition,'Reversal');
  assert.equal(flip.ruleType,'Turned away');
  assert.ok(hero().includes('sf-ship'));
});
test('Sky Ferry · resume retains the entire flight plan without a second draw',()=>{
  const memory={};
  const random=seeded(1729);
  for (let index=0;index<16;index++) {
    const first=trial({index,total:16,memory},random);
    const second=trial({index,total:16,memory:structuredClone(memory)},()=>assert.fail('rerolled'));
    assert.deepEqual(first,second);
  }
});
test('Sky Ferry · a cloud crossing can reveal the log without scoring or resubmitting',()=>{
  const t=run(37).find(t=>t.ruleType==='Recall');
  let ready=0,alive=true;
  const log={hidden:false}, entry={hidden:true};
  const tags=[0,1].map(()=>({classList:new Set()}));
  const ports=tags.map(tag=>({querySelector:()=>tag}));
  const panel={classList:new Set()};
  panel.classList.add=(...args)=>args.forEach(c=>Set.prototype.add.call(panel.classList,c));
  const area={querySelector:s=>({'.sf-board':panel,'[data-sf-log]':log,'[data-sf-entry]':entry}[s])};
  panel.querySelector=area.querySelector;panel.querySelectorAll=()=>ports;
  setup({area,alive:()=>alive,ready:()=>ready++},t,{});
  assert.equal(ready,1);
  log.onclick();
  assert.equal(entry.hidden,false);assert.equal(log.hidden,true);
  alive=false;
  feedback(area,t,{choice:t.choices[1-t.answer],correct:false},{opt:{assessment:true}});
  assert.ok(tags[t.answer].classList.has('sf-ok'));
  assert.ok(tags[1-t.answer].classList.has('sf-no'));
  assert.ok(panel.classList.has('sf-to'+t.answer));
  assert.equal(ready,1);
});
