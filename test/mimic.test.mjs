import test from 'node:test';
import assert from 'node:assert/strict';
import {adventure,newSave,validAdventure} from '../assets/modules/frontier-state.js';
import {stages,codes,start,challenge,xray,profile,respond,session} from '../assets/mimic/model.js';

const fresh=newSave.mimic;
const play=(save=fresh(),level=1)=>start(save,level,1729+level,'mimic-'+level);
function answer(save,hit=true,wager=false){
  const c=challenge(save);
  return respond(save,c,hit?c.present:!c.present,321,wager,12345);
}
const record=(outcome,run)=>session(outcome,run,'2026-12-21T01:21:43Z','2026-12-21',45);

test('Five encounters preserve exact frame order, match location and earned specimens on reload',()=>{
  let save=fresh();
  assert.equal(start(save,2,37,'mimic-2'),save);
  const seen=new Set();
  for(let level=1;level<=5;level++){
    save=play(save,level);
    for(let turn=0;turn<6;turn++){
      const c=challenge(save);
      assert.equal(c.turn,turn);
      assert.equal(c.boss,turn>=3);
      assert.deepEqual(challenge(adventure(()=>structuredClone(save),'mimic')),c);
      const matched=[];
      c.frames.forEach(({rows,ms},j)=>{
        assert.equal(rows.length,c.dual?2:1);
        assert.ok(ms>0);
        rows.forEach((v,k)=>{
          assert.ok(codes[v]);
          if(v===c.target)matched.push([j,k]);
        });
      });
      assert.deepEqual(matched,c.present?[[c.answer,c.channel]]:[]);
      assert.notEqual(c.target,c.foil);
      assert.ok(c.frames.some(f=>f.rows.includes(c.foil)));
      if(c.family===1)assert.equal(codes[c.foil],[...codes[c.target]].reverse().join(''));
      if(c.family===2)assert.equal(c.foil,save.recent.at(-1)[1]);
      if(level===3)assert.ok(new Set(c.frames.map(f=>f.ms)).size>1);
      if(level===4)assert.ok(c.dual);
      seen.add(c.family);
      const result=answer(save);
      if(turn<5)assert.equal(respond(result.save,c,c.present,321,false),null);
      else {
        assert.ok(result.won);
        assert.equal(result.strikes,3);
        assert.equal(result.save.run,null);
        const s=record(result,save.run);
        assert.deepEqual([s.game,s.mode,s.variant,s.trials.length],[20,'The Mimic',stages[level-1].title,6]);
      }
      save=result.save;
      assert.ok(validAdventure('mimic',save));
      assert.equal(save.cleared,level-Number(turn<5));
    }
  }
  assert.equal(seen.size,6);
  assert.deepEqual(save.best,[6,6,6,6,6]);
  assert.equal(play(save,6),save);
});

test('The Mirror reuses a missed pattern and profiles decisions without counting assisted response times',()=>{
  const wrong=[4,2,5,1,0,315,0,0],bait=[4,2,5,0,1,290,1,0];
  const recent=[wrong,bait,[0,3,1,1,1,500,1,0],[0,0,1,0,0,340,0,0],[0,2,3,0,0,120,0,1]];
  const p=profile(recent);
  assert.deepEqual([p.misses,p.falseAlarms,p.hits,p.bets,p.betsWon,p.rt],[1,1,1,2,1,420]);
  assert.equal(p.ranked[0].i,4);
  const c=challenge(play({...fresh(),cleared:4,best:[5,5,5,5,0],recent},5));
  assert.ok(c.adaptive&&c.repeated&&c.dual);
  assert.deepEqual([c.family,c.target,c.foil],wrong.slice(0,3));
});

test('X-ray inspects one frame per scan, overcharge respects energy and exhaustion cannot earn a session',()=>{
  const save=play();
  assert.equal(xray(save,challenge(save).frames.length),save);
  const checked=xray(save,0);
  assert.deepEqual(challenge(checked),challenge(save));
  assert.equal(checked.run.energy,4);
  assert.equal(xray(checked,1),checked);
  let outcome=answer(checked,true,true);
  assert.equal(outcome.delta,3);
  assert.equal(outcome.save.run.lens,0);
  for(let i=0;i<3;i++)outcome=answer(outcome.save,false,true);
  assert.equal(outcome.energy,1);
  const low=outcome.save;
  assert.equal(xray(low,0),low);
  const loss=answer(low,false,true);
  assert.equal(loss.events.at(-1)[6],0);
  assert.ok(loss.done&&!loss.won);
  assert.equal(record(loss,low.run),null);
  assert.equal(loss.save.cleared,0);
});

test('A boss requires two clean decisions even with full starting rounds and remaining energy',()=>{
  let save=play(),result;
  for(let n=0;n<6;n++){
    result=answer(save,n<4);
    save=result.save;
  }
  assert.equal(result.strikes,1);
  assert.ok(result.done&&!result.won&&result.energy>0);
  assert.equal(save.cleared,0);
  assert.equal(play(save,2),save);
});

test('Corrupt checkpoints cannot unlock levels and recent decisions stay bounded',()=>{
  const save=play(),event=[0,1,0,1,1,350,0,0];
  for(const broken of [{...save,cleared:5},{...save,recent:[event.slice(1)]},
    {...save,run:{...save.run,energy:10}},{...save,run:{...save.run,id:'bad-id'}}]){
    assert.equal(validAdventure('mimic',broken),false);
    assert.deepEqual(adventure(()=>broken,'mimic'),fresh());
  }
  const next=answer({...save,recent:Array(96).fill(event)}).save;
  assert.equal(next.recent.length,96);
  assert.ok(validAdventure('mimic',next));
});
