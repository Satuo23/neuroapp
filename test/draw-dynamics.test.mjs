import test from 'node:test';
import assert from 'node:assert/strict';
import {initCar,controlCar,stepCar,ramps} from '../assets/draw/dynamics.js';

const road={x:0,half:.32,kind:'main'};
function grid(world='tokyo'){
  const g={world,phase:'race',since:0,deadline:30000,match:1,built:60,players:[]};
  for(let i=0;i<2;i++){
    const p={x:0,progress:0,charge:0,target:0,speed:3.35,boost:0,off:false};
    initCar(p);g.players.push(p);
  }
  const [a,b]=g.players;
  const tick=(n=1)=>{
    for(let k=0;k<n;k++)a.speed=stepCar(g,a,0,50,road,g.players.map(p=>({...p})));
  };
  return {g,a,b,tick};
}

test('Launch timing is server-owned and one-shot, even after an early start',()=>{
  const {g,a,b}=grid();
  g.phase='preview';
  const press=(p,left)=>controlCar(g,p,{op:'launch',perfect:true},g.deadline-left);
  assert.equal(press(a,401),true);
  assert.equal(a.launch,'early');
  assert.equal(press(a,190),false);
  assert.equal(a.boost,0);
  assert.equal(press(b,0),false);
  assert.equal(press(b,400),true);
  assert.equal(b.launch,'perfect');
  assert.ok(b.boost>0);
  assert.equal(press(b,399),false);
});

test('Drift rewards lateral travel in the lane, never idle or off-road time',()=>{
  const {g,a,tick}=grid();
  const hold=down=>controlCar(g,a,{op:'drift',down},100);
  assert.equal(hold('true'),false);
  assert.equal(hold(true),true);
  tick(30);assert.equal(a.charge,0);
  a.target=.25;tick(3);assert.ok(a.slide>0);
  tick(8);a.target=-.25;tick(10);
  assert.equal(a.charge,1);
  assert.equal(hold(false),true);
  a.target=0;tick(16);
  assert.equal(a.x,0);
  assert.ok(Math.abs(a.slide)<.01);
  a.off=true;hold(true);a.target=1;tick(20);
  assert.equal(a.charge,1);assert.equal(a.speed,1.85);
});

test('Drafting builds speed and close passes pay once, never against ghosts',()=>{
  const {a,b,tick}=grid();
  b.progress=1;
  tick(12);assert.equal(a.draft,1);assert.ok(a.speed>3.8);
  a.x=a.target=.2;a.progress=1.05;
  tick(1);assert.equal(a.passes,1);assert.equal(a.charge,1);
  tick(24);assert.equal(a.draft,0);assert.equal(a.passes,1);
  b.ghost=true;b.progress=2;b.x=.2;tick(14);
  assert.equal(a.draft,0);
  b.x=0;a.progress=2.03;tick();assert.equal(a.passes,1);
});

test('Ramps allow a single roll, clean landing boost and longer Europa airtime',()=>{
  function run(world,miss=false){
    const {g,a,tick}=grid(world);
    assert.deepEqual(ramps(g),[11,26,41]);
    const roll=()=>controlCar(g,a,{op:'roll'},500);
    assert.equal(roll(),false);
    a.progress=11.1;tick();assert.ok(a.air>0);
    assert.equal(roll(),true);assert.equal(roll(),false);
    tick(8);assert.ok(a.roll>0&&a.roll<1);
    if(miss)a.target=1;
    let ticks=9;
    while(a.air&&ticks<60){tick();ticks++}
    assert.equal(a.air,0);assert.equal(a.roll,0);
    assert.equal(a.tricks,miss?0:1);assert.equal(a.charge,a.tricks);
    assert.equal(a.boost>0,!miss);
    tick();assert.equal(a.air,0);
    return ticks;
  }
  assert.ok(run('europa')>run('solar'));
  run('void',true);
});

test('Gravity lanes launch just once, speed modifiers settle without compounding',()=>{
  const {g,a}=grid();
  const lane={...road,kind:'gravity',extra:.5,id:'path1'};
  const update=()=>{a.speed=stepCar(g,a,0,50,lane)};
  update();assert.ok(a.air>0);
  for(let n=0;n<30;n++)update();
  assert.equal(a.air,0);assert.ok(Math.abs(a.speed-3.85)<.01);
  lane.id='path2';update();assert.ok(a.air>0);
  a.progress=11;update();assert.equal(a.flight,28);
  lane.id='path1';
  for(let n=0;n<32;n++)update();
  assert.equal(a.air,0);
});
