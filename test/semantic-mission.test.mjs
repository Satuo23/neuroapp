import {test} from 'node:test';
import assert from 'node:assert/strict';
import {semanticBank} from '../assets/modules/content.js';
import {trial, board, setup, feedback, hero} from '../assets/missions/semantic.js';

const byTerm = new Map(semanticBank.map(r=>[r[0],r[4]]));
const rngFor = seed => () => ((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
function play(total,seed,practice=false){
  const rng=rngFor(seed), memory={};
  return Array.from({length:total},(_,index)=>trial({total,memory,index,practice},rng));
}
test('Star Atlas draws distinct targets, balanced domains and rotating tasks at every session length', ()=>{
  for(const total of [20,50,100,120]){
    const trials=play(total,81);
    assert.equal(new Set(trials.map(t=>t.target)).size,total);
    assert.equal(new Set(trials.map(t=>t.question)).size,total);
    const domains=new Set(trials.map(t=>t.condition));
    assert.equal(domains.size,12);
    for(const domain of domains){
      const count=trials.filter(t=>t.condition===domain).length;
      assert.ok(count===Math.ceil(total/12)||count===Math.floor(total/12));
    }
    for(let i=0;i<total-2;i+=3)
      assert.equal(new Set(trials.slice(i,i+3).map(t=>t.ruleType)).size,3);
  }
  assert.deepEqual(play(3,97,true).map(t=>t.ruleType),['Identify','Connect','Repair']);
});

test('all 120 terms can be identified and linked, and each repair has exactly one false link within its domain',()=>{
  const links=new Map(),scenes=new Set(),answers=new Set();
  const runs=Array.from({length:29},(_,i)=>play(120,1517*i+9540)).flat();
  for(const t of runs.filter(t=>t.ruleType==='Connect')){
    const term=t.text,meaning=t.choices[t.answer];
    if(links.has(term))assert.equal(links.get(term),meaning);
    links.set(term,meaning);
  }
  const reverse=new Map([...links].map(([term,meaning])=>[meaning,term]));
  assert.equal(links.size,120);
  assert.equal(reverse.size,120);
  const fixed=new Set();
  for(const t of runs){
    const {target,ruleType,condition,choices,answer,options}=t;
    answers.add(answer);
    assert.equal(byTerm.get(target),condition);
    assert.equal(choices.length,3);
    assert.equal(new Set(choices).size,3);
    assert.ok(t.explanation.includes(links.get(target)));
    assert.ok(t.explanation.includes(target));
    assert.ok(Number.isInteger(answer)&&answer>=0&&answer<=2);
    if(ruleType==='Identify'){
      scenes.add(t.text);
      assert.equal(choices[answer],target);
      for(const term of choices)assert.equal(byTerm.get(term),condition);
    } else if(ruleType==='Connect'){
      assert.equal(t.text,target);
      for(const link of choices)assert.equal(byTerm.get(reverse.get(link)),condition);
    } else {
      fixed.add(target);
      assert.equal(choices[answer],options[answer].join(' → '));
      for(const [i,[name,link]] of options.entries()){
        assert.equal(byTerm.get(name),condition);
        assert.equal(byTerm.get(reverse.get(link)),condition);
        assert.equal(links.get(name)!==link,i===answer);
      }
      assert.equal(options[answer][0],target);
      assert.ok(t.explanation.includes(reverse.get(options[answer][1])));
    }
  }
  assert.equal(answers.size,3);
  assert.equal(fixed.size,120);
  assert.equal(scenes.size,120);
});

test('practice and paused runs retain the same board and fully render three selectable nodes',()=>{
  for(const practice of [false,true]){
    const c={index:0,total:practice?3:120,memory:{},practice};
    for(;c.index<c.total;c.index++){
      const t=trial(c);
      const copy=trial(structuredClone(c),()=>assert.fail('rerolled on resume'));
      assert.deepEqual(copy,t);
      const markup=board({...c,trials:[]},t);
      assert.doesNotMatch(markup,/undefined|NaN|data-(?:correct|answer)/);
      for(const i of [0,1,2])assert.ok(markup.includes('data-choice="'+i+'"'));
      for(const label of t.options.flat())assert.ok(markup.includes(label));
    }
  }
  assert.match(hero(),/atlas-compass/);
});

test('repair restores the correct meaning after selection, and practice does not add to the chart',()=>{
  const t=play(3,231,true)[2];
  const meaning={textContent:''};
  const node={classList:{add(){}},querySelector:()=>meaning};
  const map={querySelectorAll:()=>[],dataset:{},querySelector:()=>node};
  const area={querySelector:q=>{assert.equal(q,'.atlas-map');return map}};
  let ready=0;
  setup({area,ready:()=>ready++},t,{practice:true});
  assert.equal(ready,1);
  feedback(area,t,{correct:true},{practice:true});
  assert.ok(meaning.textContent&&t.explanation.includes(meaning.textContent));
  assert.notEqual(meaning.textContent,t.options[t.answer][1]);
});

test('Star Atlas keeps the visible and spoken chart in sync, including repeated domains',()=>{
  const [t]=play(3,92,true);
  const markers=new Set(),count={},track={setAttribute(k,v){this[k]=v}};
  const current={classList:{add(){markers.add(t.condition)}}};
  const map={dataset:{},querySelector:()=>({classList:{add(){}}})};
  const area={
    querySelector:q=>({'.atlas-map':map,'.atlas-track .now':current,'.atlas-track':track,'.atlas-count':count})[q],
    querySelectorAll:()=>[...markers]
  };
  assert.match(board({trials:[]},t),/role="img" aria-label="0 of 12 constellations lit"/);
  for(let i=0;i<2;i++){
    feedback(area,t,{correct:true},{practice:false});
    assert.equal(count.textContent,'1 / 12 lit');
    assert.equal(track['aria-label'],'1 of 12 constellations lit');
  }
});

test('Star Atlas does not mark related properties as broken definitions',()=>{
  // A ribosome catalyses peptide-bond formation. A predator is an ecological
  // role. Reduced response to repetition alone cannot distinguish extinction
  // from habituation. Test every potential foil, including unshown repair links.
  const overlaps=new Map([
    ['Ribosome',['Enzyme']],['Enzyme',['Ribosome']],['Predator',['Niche']],
    ['Habituation',['Priming','Extinction']],['Extinction',['Habituation']]
  ]);
  const memory={};
  trial({index:0,total:120,memory},rngFor(537));
  for(const {id,nodes,wrong} of memory.atlas){
    const term=semanticBank[id][0],near=[...nodes,wrong].filter(n=>n!==id);
    assert.equal(new Set(near).size,3);
    for(const distractor of near){
      const other=semanticBank[distractor][0];
      assert.ok(!overlaps.get(term)?.includes(other),term+' + '+other);
    }
  }
});
