import test from 'node:test';
import assert from 'node:assert/strict';
import {advance, center, editRoad, move, player, start, view} from '../assets/draw/rules.js';

const duel=()=>start([player(0),player(1)],2,0);
const draw=(points,seq=1,round=0)=>({op:'draw',points,seq,round,match:1});
const drive=(x,seq=1,round=0)=>({op:'drive',x,seq,round,match:1});

function checkRoad(road){
  for(const [i,x] of road.entries()){
    assert.ok(Math.abs(x)<=.78);
    if(i)assert.ok(Math.abs(x-road[i-1])<=.2350001);
  }
}

test('Strokes work in either direction and smooth both joins without moving the locked road',()=>{
  const road=Array(31).fill(0),reverse=road.slice();
  const points=[[1,.8],[5,1],[12,-1],[15,.9],[30,-.6]];
  assert.equal(editRoad(road,points,1,0),30);
  editRoad(reverse,points.toReversed(),1,0);
  assert.deepEqual(road,reverse);
  checkRoad(road);
  assert.equal(center(road,1.5),(road[1]+road[2])/2);
  assert.equal(center(road,-1),road[0]);
  assert.equal(center(road,40),road[30]);
  assert.equal(editRoad(road,[[2,-1],[8,-.76],[9,.76]],8,30),30);
  assert.deepEqual(road.slice(0,8),reverse.slice(0,8));
  assert.notEqual(road[8],reverse[8]);
  assert.equal(road[30],reverse[30]);
  checkRoad(road);
});

test('Invalid commands, duplicate sequences and wrong roles cannot change the road or steal an acknowledgement',()=>{
  const g=start([player(0),player(1)],3,0);
  const stroke=draw([[4,.5]],2);
  assert.ok(move(g,0,stroke,0));
  const saved=structuredClone(g);
  for(const points of [null,[],[null],[[5]],[[3,.2],[4,Infinity]],[[0,0]],[[31,0]],
    [[1.5,0]],[[3,-1.1]],[[2,'0']],Array(25).fill([4,.2])]){
    assert.equal(move(g,0,draw(points,3),0),false);
  }
  for(const d of [stroke,drive(1,3),draw([[1,.3]],1),draw([[2,.1]],3,1),
    {...stroke,seq:3,match:2},{...stroke,seq:3.5},{...stroke,seq:2**31}]){
    assert.equal(move(g,0,d,0),false);
  }
  for(const d of [stroke,drive(NaN),drive(-1.1),drive('1')])assert.equal(move(g,1,d,0),false);
  assert.equal(move(g,2,drive(1),0),false);
  assert.equal(move(g,3,drive(1),0),false);
  const own=view(g,0),other=view(g,1);
  assert.equal(own.ack,2);
  assert.equal(other.ack,0);
  assert.equal(other.seq,undefined);
  other.road[4]=-1;
  other.players[0].score=999;
  assert.deepEqual(g,saved);
});

test('Countdown opens a 15-second live section with a moving lock and bounded steering',()=>{
  const g=duel();
  assert.equal(advance(g,3999),false);
  assert.equal(g.phase,'ready');
  assert.ok(move(g,0,draw([[1,.1],[5,-.5]]),3999));
  assert.ok(move(g,1,drive(1),3999));
  advance(g,4000);
  assert.equal(g.phase,'build');
  assert.equal(g.lock,3);
  assert.equal(g.deadline,19000);
  assert.equal(advance(g,4049),false);
  assert.equal(g.players[1].x,0);
  advance(g,4050);
  assert.ok(Math.abs(g.players[1].x-.104)<1e-9);
  assert.equal(g.players[0].progress,0);
  advance(g,5000);
  assert.equal(g.players[1].x,1);
  assert.equal(g.progress,2);
  assert.equal(g.lock,5);
  const fixed=g.road.slice(0,g.lock);
  assert.equal(move(g,0,draw([[4,.5]],2),5000),false);
  assert.ok(move(g,0,draw([[4,.4],[5,.3]],2),5000));
  assert.deepEqual(g.road.slice(0,g.lock),fixed);
  assert.equal(move(g,0,draw([[30,.5]],3),19000),false);
  assert.equal(advance(g,4500),false);
  advance(g,19000);
  assert.equal(g.architect,1);
  assert.equal(g.phase,'ready');
  assert.equal(g.lock,1);
  assert.deepEqual(g.seq,[0,0]);
});

test('An Architect can see the provisional design score without crediting it before the turn ends',()=>{
  const g=duel();
  assert.ok(move(g,0,draw([[30,0]]),0));
  assert.equal(view(g,0).estimate.design,30);
  assert.equal(view(g,1).estimate,undefined);
  assert.ok(move(g,1,drive(1),0));
  advance(g,9500);
  assert.equal(view(g,0).estimate.clean,0);
  assert.equal(g.players[0].score,0);
  assert.ok(move(g,1,drive(0,2),9500));
  advance(g,18950);
  assert.ok(view(g,0).estimate.design>0);
  assert.equal(g.players[0].score,0);
  advance(g,19000);
  assert.equal(g.players[0].score,g.sections[0].design);
  assert.equal(view(g,0).estimate,undefined);
});

test('Design rewards drawn bends that drivers can follow, while clean driving and gates score separately',()=>{
  function section(points,x=0){
    const g=duel();
    if(points)assert.ok(move(g,0,draw(points),0));
    assert.ok(move(g,1,drive(x),0));
    advance(g,19000);
    return g;
  }
  const empty=section(),straight=section([[30,0]]);
  assert.equal(empty.players[0].score,0);
  assert.equal(straight.players[0].design,30);
  assert.equal(straight.players[0].drive,0);
  const bends=[[5,.1],[10,-.1],[20,.1],[30,0]];
  const clean=section(bends);
  assert.deepEqual(clean.sections,[{id:0,drawn:30,bend:.6,clean:100,design:38}]);
  assert.equal(clean.players[0].score,38);
  assert.equal(clean.players[1].gates,6);
  assert.equal(clean.players[1].drive,30+6*6);
  assert.equal(clean.players[1].score,clean.players[1].drive);
  const missed=section(bends,1);
  assert.equal(missed.sections[0].clean,0);
  assert.deepEqual(missed.players.map(p=>p.score),[0,0]);
});

test('All six Architects rotate once and every section joins the same revenge race without a seam',()=>{
  const g=start(Array.from({length:6},(_,i)=>player(i)),2,0);
  const course=[0];
  for(let i=0;i<6;i++){
    assert.equal(g.architect,i);
    assert.equal(g.round,i);
    assert.equal(g.road[0],course.at(-1));
    assert.ok(move(g,i,draw([[10,.25],[30,i%2 ? .4 : -.4]],1,i),g.since));
    course.push(...g.road.slice(1));
    advance(g,g.deadline);
    assert.equal(g.phase,'build');
    advance(g,g.deadline);
  }
  assert.equal(g.phase,'preview');
  assert.equal(g.architect,-1);
  assert.deepEqual(g.sections.map(s=>s.id),[0,1,2,3,4,5]);
  assert.equal(g.road.length,181);
  assert.deepEqual(g.road,course);
  checkRoad(g.road);
  assert.equal(g.gates.length,36);
  assert.equal(g.gates.at(-1),179);
  assert.equal(move(g,0,drive(1,1,6),g.since),false);
  advance(g,118999);
  assert.equal(g.phase,'preview');
  advance(g,119000);
  assert.equal(g.phase,'race');
  assert.equal(move(g,0,draw([[2,.4]],1,6),119000),false);
  for(let i=0;i<6;i++)assert.ok(move(g,i,drive(i/6,1,6),119000));
});

test('Revenge gates boost speed, off-road driving costs distance and bonuses pay once',()=>{
  const g=duel();
  advance(g,43000);
  assert.equal(g.phase,'race');
  assert.ok(move(g,1,drive(1,1,2),43000));
  advance(g,44500);
  const [leader,trailer]=g.players;
  assert.equal(leader.raceGates,1);
  assert.ok(leader.boost>0);
  assert.ok(trailer.off);
  assert.ok(leader.speed>trailer.speed);
  assert.ok(leader.progress>trailer.progress);
  advance(g,100000);
  assert.equal(g.phase,'end');
  assert.deepEqual(g.ranking,[0,1]);
  assert.equal(leader.bonus,120);
  assert.ok(leader.finish>0);
  assert.equal(trailer.finish,0);
  assert.equal(trailer.bonus,Math.round(30*trailer.progress/g.built));
  for(const p of g.players)assert.equal(p.score,p.drive+p.design+p.bonus);
  const ended=view(g,0);
  assert.equal(advance(g,150000),false);
  assert.deepEqual(view(g,0),ended);
});

test('Equal race finishes pay the same bonus and design points can settle the overall score',()=>{
  const g=duel();
  advance(g,19000);
  assert.ok(move(g,1,draw([[30,0]],1,1),19000));
  advance(g,100000);
  const [a,b]=g.players;
  assert.ok(a.finish>0);
  assert.equal(a.finish,b.finish);
  assert.equal(a.bonus,120);
  assert.equal(a.bonus,b.bonus);
  assert.deepEqual(g.order,[1,0]);
});

test('Solo bots complete every role with identical results after skipped frames',()=>{
  const run=()=>start([player(0)],6,0);
  const smooth=run(),delayed=run();
  for(let t=50;t<=220000;t+=50)advance(smooth,t);
  advance(delayed,220000);
  assert.equal(delayed.phase,'end');
  assert.deepEqual(view(delayed,0),view(smooth,0));
  assert.ok(delayed.sections.slice(1).every(s=>s.drawn===30&&s.bend>0));
  assert.ok(delayed.players.slice(1).every(p=>p.bot&&p.finish>0));
  assert.equal(new Set(delayed.order).size,6);
});

test('Sprint starts charged, requires a racing driver, consumes nitro once and refills on a centred hit',async()=>{
  const {sprint}=await import('../assets/draw/rules.js');
  const g=sprint(3,0),boost={op:'nitro',seq:1,match:1,round:3};
  assert.equal(move(g,0,boost,100),false);
  advance(g,2900);
  assert.equal(move(g,1,boost,2900),false);
  assert.equal(move(g,0,boost,2900),true);
  assert.equal(move(g,0,{...boost,seq:2},2900),false);
  const p=g.players[0];assert.equal(p.charge,0);
  advance(g,3750);
  assert.equal(p.bullseyes,1);assert.equal(p.charge,2);assert.equal(p.chain,1);
  assert.ok(p.speed>4.35);
  assert.ok(move(g,0,drive(-1,3,3),3750));
  advance(g,4000);
  assert.ok(p.off);assert.equal(p.chain,0);assert.equal(p.nitro,0);
  advance(g,100000);assert.equal(g.phase,'end');
});

test('A full tank carries through the drawing turn, with no boost before revenge',()=>{
  const g=duel();
  advance(g,19000);
  assert.equal(g.players[1].charge,3);
  advance(g,43000);
  assert.equal(g.players[1].charge,3);
  assert.equal(g.players[1].chain,0);
  assert.ok(move(g,1,{op:'nitro',seq:1,match:1,round:2},43000));
});
