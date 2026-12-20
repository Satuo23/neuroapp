import test from 'node:test';
import assert from 'node:assert/strict';
import {start,advance,move,view,player,sprint} from '../assets/draw/rules.js';
import {laneAt,types,worlds,surge} from '../assets/draw/circuit.js';

const pilots=[player(0),player(1)];
const cmd=(g,op,n=1,rest={})=>({op,match:g.match,round:g.round,seq:n,...rest});

test('Chaos Circuit worlds have reachable main roads, timed jumps, and connected green forks',()=>{
  const tracks=new Set();
  for(const id of Object.keys(worlds)){
    const g=sprint(4,0,1,pilots,id);
    assert.equal(g.world,id);
    tracks.add(JSON.stringify(g.road));
    for(const [k,x] of g.road.entries()){
      assert.ok(Math.abs(x)<=.78);
      if(k)assert.ok(Math.abs(x-g.road[k-1])<=.2351);
    }
    advance(g,2900);
    assert.equal(view(g,1).ramps[0],11);
    for(const p of g.paths){
      assert.equal(p.xs[0],g.road[p.start]);
      assert.equal(p.xs.at(-1),g.road[p.start+p.xs.length-1]);
      assert.ok(p.xs.some((x,j)=>laneAt(g,p.start+j,x).extra>0));
    }
  }
  assert.equal(tracks.size,4);
  assert.equal(sprint(2,0,1,pilots,'unknown').world,'tokyo');
});

test('One editable fork per Architect survives its lock and carries over to the revenge round',()=>{
  const g=start(pilots,2,0,1,'void');
  const split=cmd(g,'split',1,{points:[[6,.82],[8,.63]]});
  assert.equal(move(g,1,split,0),false);
  assert.equal(move(g,0,split,0),true);
  assert.equal(move(g,0,cmd(g,'draw',2,{points:[[14,-.4],[30,0]]}),0),true);
  assert.equal(g.paths.length,1);
  const path=structuredClone(g.paths[0]);
  assert.equal(path.xs.at(-1),g.road[path.start+path.xs.length-1]);
  advance(g,5000);
  assert.equal(move(g,0,{...split,seq:3},5000),false);
  advance(g,19000);
  assert.deepEqual(g.paths,[]);
  assert.ok(move(g,1,cmd(g,'split',1,{points:[[10,-.73]]}),19000));
  advance(g,38000);
  assert.equal(g.paths.length,2);
  assert.deepEqual(g.paths[0],path);
  assert.ok(g.paths[1].start>30);
  assert.ok(move(g,1,cmd(g,'launch',1),42800));
  advance(g,43000);
  assert.equal(g.players[1].launch,'perfect');
});

test('Collapse switches to Ghost Architect, limits ink and shares all five stroke types ahead',()=>{
  const g=sprint(3,0,1,pilots);
  advance(g,2900);
  const paint=(kind,n=1,points=[[29,.45]])=>cmd(g,'ghost',n,{kind,points});
  assert.equal(move(g,0,paint('boost'),2900),false);
  g.players[1].progress=20;
  advance(g,2950);
  const p=g.players[0];
  assert.ok(p.ghost);
  assert.equal(move(g,0,cmd(g,'drive',1,{x:0}),2950),false);
  for(const bad of [paint('fault'),paint('gravity',1,[[0,100]]),paint('boost',1,[[12,NaN]])]){
    assert.equal(move(g,0,bad,2950),false);
  }
  assert.equal(p.ink,3);
  for(const kind of types){
    const copy=structuredClone(g);
    assert.ok(move(copy,0,paint(kind),2950));
    const path=view(copy,1).paths.at(-1);
    assert.equal(path.kind,kind);
    assert.ok(path.start>=Math.ceil(copy.players[1].progress)+4);
    assert.equal(laneAt(copy,path.start+5,path.xs[5]).kind,kind);
    assert.equal(copy.players[0].ink,2);
    assert.equal(move(copy,0,paint(kind),2950),false);
    assert.ok(move(copy,0,paint('boost',2),2950));
    assert.ok(move(copy,0,paint('bridge',3),2950));
    assert.equal(move(copy,0,paint('gravity',4),2950),false);
  }
  const remaining=g.players[1];
  remaining.progress=4;remaining.route='bridge';remaining.off=false;
  surge(g,3000);assert.equal(remaining.ghost,false);
  remaining.route='main';surge(g,3050);assert.equal(remaining.ghost,true);
});

test('Photo finish records a real crossing, isolates replay data and skips distant finishes',()=>{
  const g=start(pilots,2,0);
  advance(g,43000);
  g.players[1].progress=.3;
  advance(g,50000);
  assert.equal(view(g,0).photo,undefined);
  advance(g,120000);
  const s=view(g,0);
  assert.equal(s.ranking[0],1);
  assert.ok(s.photo.length>=20&&s.photo.length<50);
  assert.ok(s.photo.at(-1).cars.every(([z])=>z===s.built));
  s.photo.at(-1).cars[0][0]=-1;
  assert.equal(g.photo.at(-1).cars[0][0],g.built);
  const far=start(pilots,2,0);
  advance(far,43000);far.players[0].progress=8;advance(far,120000);
  assert.equal(far.photo,undefined);
});
