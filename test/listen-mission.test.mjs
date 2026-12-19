import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.NeuroforgeAccounts={user:null};
globalThis.matchMedia=()=>({matches:false});
const {trial,board,setup,feedback}=await import('../assets/missions/listen.js');
const {settings}=await import('../assets/modules/data.js');
function source(){
 let n=741;
 return ()=>((n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296);
}
function correct({cue,calls}){
 return cue===0 ? calls[0]===2 : cue===1 ? calls[1]===2 : calls[0]===2 && calls[1]===2;
}

test('Aurora scores each beat from the cued sound and preserves the score across a pause',()=>{
 const rng=source(), answers=[new Set(),new Set(),new Set()];
 for(let level=1;level<=7;level++)for(let k=0;k<20;k++){
  const memory={};
  for(let index=0;index<12;index++){
   const input={memory,level,index};
   const t=trial(input,rng),{beats,kind,period}=t.score;
   assert.equal(kind,index%3);
   assert.ok([4,6].includes(beats.length));
   assert.ok(period>=1000);
   assert.equal(beats.length+1,t.choices.length);
   assert.equal(t.keyOffset,0);
   assert.equal(t.choices[t.answer],String(beats.filter(correct).length));
   assert.equal(t.selfRate,undefined);
   assert.equal(t.condition,['Selective','Switching','Divided'][kind]);
   const a=beats[0].cue,b=beats.at(-1).cue;
   if(kind===2)assert.equal(a,2);
   else assert.ok(a===0 || a===1);
   assert.equal(b,kind===1?1-a:a);
   for(const [i,{calls,cue}] of beats.entries()){
    assert.equal(cue,i<beats.length/2?a:b);
    assert.equal(calls.length,2);assert.ok(calls.every(n=>n===1||n===2));
   }
   answers[kind].add(t.answer);
   assert.deepEqual(trial(structuredClone(input),()=>assert.fail('rerolled')),t);
  }
 }
 for(const bins of answers)assert.equal(bins.size,7);
});
test('The coast, beat rail and answer buttons do not expose the hidden call count',()=>{
 for(let index=0;index<3;index++){
  const t=trial({index,level:7,practice:true,memory:{}},source());
  assert.equal(t.score.beats.length,4);
  assert.ok(t.answer>0&&t.answer<4);
  const altered=structuredClone(t);
  for(const beat of altered.score.beats)beat.calls=[1,1];
  altered.answer=0;
  const render=x=>board({},x).replace(/au\d+-/g,'au-');
  assert.equal(render(t),render(altered));
  assert.equal(render(t).match(/data-choice="\d" disabled/g)?.length,5);
 }
});

test('Aurora schedules both registers in mono, gates input until the last beat and cancels on exit',async t=>{
 const notes=[];
 const previous={window:globalThis.window,volume:settings.volume,stereo:settings.stereo};
 t.after(()=>{globalThis.window=previous.window;Object.assign(settings,{volume:previous.volume,stereo:previous.stereo})});
 settings.volume=40;settings.stereo=false;
 const noop=()=>{};
 class MockAudio {
  state="running";currentTime=0;
  createGain(){return {gain:{setValueAtTime:noop,linearRampToValueAtTime:noop},connect:noop,disconnect:noop}}
  createOscillator(){return {
    frequency:{value:0},connect:noop,disconnect:noop,
    start(at){this.at=at;notes.push(this)},stop(end){this.end=end}
  }}
 }
 globalThis.window={AudioContext:MockAudio};
 const rng=source();
 for(let level=1;level<=7;level++)for(let index=0;index<3;index++){
  notes.length=0;
  const task=trial({index,memory:{},level},rng),{beats,period}=task.score;
  let ready=0;
  const abort=new AbortController(), queue=[];
  const fake=()=>({classList:{add:noop,remove:noop},dataset:{},querySelector:()=>({})});
  const play=fake(),now=fake(), parts=beats.map(fake), samples=[fake(),fake()];
  const buttons=task.choices.map(()=>({disabled:true}));
  const answers={hidden:true,querySelectorAll:()=>buttons};
  const stage={...fake(),querySelectorAll:q=>q==='[data-sample]'?samples:parts,querySelector:()=>now};
  const map={'.au-stage':stage,'[data-listen]':play,'.au-now':now,'.au-answers':answers};
  const area={querySelector:q=>map[q]};
  setup({area,signal:abort.signal,alive:()=>true,ready:()=>ready++,later:(when,fn)=>queue.push({when,fn})},task);
  await samples[1].onclick();
  assert.equal(notes.filter(n=>n.frequency.value===880).length,2);
  assert.equal(ready,0);queue.shift().fn();notes.length=0;
  await play.onclick();
  assert.equal(ready,0);assert.equal(answers.hidden,true);
  // Count the audible root notes independently of the beat generator. Harmonics
  // have separate frequencies and cannot alter either count.
  for(let i=0;i<beats.length;i++){
   const begin=.44+i*period/1000;
   const roots=[220,880].map(hz=>notes.filter(n=>n.frequency.value===hz&&n.at>=begin-.001&&n.at<begin+period/1000-.001).length);
   assert.deepEqual(roots,beats[i].calls);
   // Even the final bell in a double must finish before the tower changes.
   // The visual cue must also arrive early enough to follow the next beat.
   const cueAt=queue[i].when;
   assert.ok(cueAt<=begin*1000-70);
   for(const note of notes.filter(n=>n.at<begin-.001))
     assert.ok(note.end*1000<=cueAt,"A previous sound overlaps the next cue at level "+level);
   queue[i].fn();assert.equal(stage.dataset.cue,String(beats[i].cue));
   assert.equal(ready,0);assert.ok(buttons.every(b=>b.disabled));
  }
  assert.ok(notes.every(n=>n.end*1000<queue.at(-1).when));
  if(index===1){
   abort.abort();queue.at(-1).fn();assert.equal(ready,0);
   assert.ok(notes.every(n=>n.end===undefined));assert.ok(answers.hidden);
  }else{
   queue.at(-1).fn();assert.equal(ready,1);
   assert.ok(buttons.every(b=>!b.disabled));
   feedback(area,task,{correct:false,choice:'3'});
   assert.match(now.textContent,/You counted 3.*Horn/);
   abort.abort();
  }
 }
});
