import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createDraw} from '../draw.mjs';
import {createSqliteRooms} from '../sqlite-rooms.mjs';

function backend(t,shared){
  let time=1700000000000;
  const clock=()=>time;
  const local=shared?null:createDraw({clock});
  const directory=shared?mkdtempSync(join(tmpdir(),'draw-rooms-')):null;
  const handles=[];
  function worker(){
    if(local)return local;
    const db=new DatabaseSync(join(directory,'rooms.sqlite'));
    handles.push(db);
    return createSqliteRooms(db,{clock,pollMs:4}).get('draw');
  }
  function close(){for(const db of handles.splice(0))db.close()}
  t.after(()=>{
    close();
    if(directory)rmSync(directory,{recursive:true,force:true});
  });
  return {a:worker(),b:worker(),clock,step(ms){time+=ms;local?.tick()},restart(){close();return worker()}};
}
function request(worker,action,seat,values={},socket){
  return Promise.resolve().then(()=>worker.handle({action,code:seat?.code,
    secret:action==='join'?undefined:seat?.secret,...values},'test',socket));
}
const status=n=>e=>e.status===n;

for(const shared of [false,true]){
  const mode=shared?'SQLite':'memory';
  test('DRAW OR DIE '+mode+': six private players, host authority and lobby handover',async t=>{
    const {a,b}=backend(t,shared);
    const host=await request(a,'create');
    assert.match(host.code,/^[A-HJ-NP-Z2-9]{6}$/);
    assert.equal((await request(a,'start',host,{size:6})).state.phase,'lobby');
    const event=new EventEmitter();
    const waiting=request(a,'watch',host,{version:host.version},event);
    const guest=await request(b,'join',host);
    const joined=await waiting;
    assert.equal(event.listenerCount('close'),0);
    assert.equal(joined.version,guest.version);
    assert.equal(guest.side,1);
    assert.equal(joined.secret,undefined);
    assert.ok(!JSON.stringify(joined).includes(guest.secret));
    assert.equal((await request(b,'start',guest,{size:6})).state.phase,'lobby');
    const other=await request(a,'join',host);
    await request(a,'leave',host);
    const promoted=await request(b,'resume',guest);
    assert.equal(promoted.host,0);
    assert.equal(promoted.side,0);
    assert.equal((await request(b,'resume',other)).side,1);
    await assert.rejects(request(b,'resume',host),status(403));
    const crew=[guest,other];
    while(crew.length<6)crew.push(await request(b,'join',guest));
    assert.equal(new Set(crew.map(p=>p.secret)).size,6);
    await assert.rejects(request(a,'join',guest),status(409));
    const start=await request(a,'start',guest,{size:2});
    assert.equal(start.state.phase,'ready');
    assert.equal(start.state.players.length,6);
    assert.ok(start.state.players.every(p=>!p.bot));
    await assert.rejects(request(b,'join',guest),status(409));
    for(const [i,p] of crew.entries()){
      const current=await request(b,'resume',p);
      assert.equal(current.side,i);
      assert.equal(current.version,start.version);
      assert.ok(!JSON.stringify(start).includes(p.secret));
    }
  });

  test('DRAW OR DIE '+mode+': Quick match pairs only players in the same mode',async t=>{
    const {a,b}=backend(t,shared);
    const classic=await request(a,'quick');
    const fast=await request(b,'quick',null,{sprint:true});
    assert.notEqual(classic.code,fast.code);
    const rival=await request(a,'quick',null,{sprint:true});
    assert.equal(rival.code,fast.code);
    assert.equal(rival.state.sprint,true);
    assert.equal(rival.state.phase,'preview');
    const architect=await request(b,'quick');
    assert.equal(architect.code,classic.code);
    assert.equal(architect.state.phase,'ready');
  });

  test('DRAW OR DIE '+mode+': private Sprint shares nitro, scores and rematch across workers',async t=>{
    const {a,b,step}=backend(t,shared);
    const host=await request(a,'create'),guest=await request(b,'join',host);
    const {state:start}=await request(a,'start',host,{size:3,sprint:true});
    assert.equal(start.sprint,true);
    assert.equal(start.phase,'preview');
    assert.deepEqual(start.players.map(p=>p.bot),[false,false,true]);
    assert.deepEqual(start.players.map(p=>p.charge),[3,3,3]);
    const fire={op:'nitro',match:start.match,round:3,seq:1};
    step(2900);
    const {state:fired}=await request(a,'move',host,fire);
    assert.equal(fired.phase,'race');
    assert.equal(fired.ack,1);
    assert.ok(fired.players[0].nitro>0);
    assert.deepEqual(fired.players.slice(0,2).map(p=>p.charge),[0,3]);
    assert.deepEqual((await request(b,'resume',guest)).state.players,fired.players);
    step(850);
    const {state:recharged}=await request(b,'resume',guest);
    assert.deepEqual(recharged.players.slice(0,2).map(p=>p.charge),[2,3]);
    assert.deepEqual((await request(a,'move',host,fire)).state.players,recharged.players);
    let result=recharged;
    for(let n=0;n<12&&result.phase!=='end';n++){
      step(5000);
      result=(await request(a,'resume',host)).state;
      assert.deepEqual((await request(b,'resume',guest)).state.players,result.players);
    }
    assert.equal(result.phase,'end');
    await request(a,'again',host,{match:start.match});
    const {state:next}=await request(b,'again',guest,{match:start.match});
    assert.equal(next.match,start.match+1);
    assert.equal(next.sprint,true);
    assert.equal(next.phase,'preview');
    assert.deepEqual(next.players.map(p=>p.charge),[3,3,3]);
  });

  test('DRAW OR DIE '+mode+': shared world, launch, elimination, ghost ink and replay-safe commands',async t=>{
    const {a,b,step}=backend(t,shared);
    const host=await request(a,'create',null,{world:'solar',sprint:true});
    const guest=await request(b,'join',host,{world:'void'});
    assert.equal(guest.world,'solar');
    const race=await request(a,'start',host,{size:3});
    assert.equal(race.state.world,'solar');
    step(2650);
    const command={round:3,match:1,seq:1};
    const launch=await request(a,'move',host,{...command,op:'launch'});
    assert.equal(launch.state.players[0].launch,'perfect');
    step(250);
    await request(b,'move',guest,{...command,op:'drive',x:1});
    let frame;
    for(let n=0;n<22;n++){
      step(500);
      frame=(await request(b,'resume',guest)).state;
      await request(a,'resume',host);
      if(frame.players[1].ghost)break;
    }
    assert.equal(frame.players[1].ghost,true);
    const points=[[Math.ceil(Math.max(...frame.players.map(p=>p.progress)))+9,.2]];
    const ink={...command,op:'ghost',seq:2,kind:'gravity',points};
    const painted=await request(b,'move',guest,ink);
    assert.equal(painted.state.players[1].ink,2);
    step(100);
    const seen=(await request(a,'resume',host)).state;
    assert.equal(seen.paths.at(-1).kind,'gravity');
    assert.deepEqual(seen.paths.at(-1),painted.state.paths.at(-1));
    assert.equal((await request(b,'move',guest,ink)).state.players[1].ink,2);
  });

  test('DRAW OR DIE '+mode+': bot fill, driver recovery and expiry keep seat positions stable',async t=>{
    const {a,b,step}=backend(t,shared);
    const host=await request(a,'create'),guest=await request(b,'join',host);
    const start=await request(a,'start',host,{size:6});
    assert.equal(start.state.players.length,6);
    assert.deepEqual(start.state.players.map(p=>!!p.bot),[false,false,true,true,true,true]);
    step(12001);
    const missing=await request(b,'resume',guest);
    assert.ok(missing.state.players[0].bot);
    assert.equal(missing.host,1);
    const resumed=await request(b,'resume',host);
    assert.equal(resumed.side,0);
    assert.ok(!resumed.state.players[0].bot);
    step(20000);
    await request(b,'resume',guest);
    step(15001);
    const expired=await request(a,'resume',guest);
    assert.equal(expired.side,1);
    assert.ok(expired.state.players[0].bot);
    await assert.rejects(request(b,'resume',host),status(403));
    await request(a,'leave',guest);
    assert.deepEqual(await request(b,'watch',guest),{closed:true});
  });

  test('DRAW OR DIE '+mode+': leaving mid-turn adds bends after the last human stroke',async t=>{
    const {a,b,step}=backend(t,shared);
    const u=await request(a,'quick'),v=await request(b,'quick');
    const {state:before}=await request(a,'move',u,{match:1,round:0,seq:1,op:'draw',points:[[10,.4]]});
    step(5500);
    await request(a,'leave',u);
    const {state:after}=await request(b,'resume',v);
    assert.equal(after.phase,'build');
    assert.equal(after.built,30);
    assert.deepEqual(after.road.slice(0,11),before.road.slice(0,11));
    assert.ok(new Set(after.road.slice(11)).size>3);
    for(let k=11;k<=30;k++)assert.ok(Math.abs(after.road[k]-after.road[k-1])<=.235001);
    step(9000);
    await request(b,'resume',v);
    step(4500);
    assert.equal((await request(b,'resume',v)).state.sections[0].drawn,10);
  });

  test('DRAW OR DIE '+mode+': delayed bot takeover respects the lock and a returning Architect can edit',async t=>{
    const {a,b,step}=backend(t,shared);
    const u=await request(a,'quick'),v=await request(b,'quick');
    step(8000);
    await request(b,'resume',v);
    step(4001);
    const {state:after}=await request(b,'resume',v);
    assert.equal(after.players[0].bot,true);
    assert.equal(after.lock,19);
    assert.deepEqual(after.road.slice(0,19),Array(19).fill(0));
    assert.ok(new Set(after.road.slice(19)).size>3);
    const {state:back}=await request(a,'resume',u);
    assert.equal(back.players[0].bot,false);
    assert.equal(back.estimate.drawn,0);
    assert.equal(back.estimate.design,0);
    const {state:edited}=await request(a,'move',u,{match:1,round:0,seq:1,op:'draw',points:[[19,.1],[20,.2]]});
    assert.equal(edited.estimate.drawn,2);
    assert.equal(edited.road[19],.1);
    assert.equal(edited.road[20],.2);
    step(6999);
    assert.equal((await request(b,'resume',v)).state.sections[0].drawn,2);
  });

  test('DRAW OR DIE '+mode+': live strokes, steering, rotation and acknowledgements',async t=>{
    const {a,b,step}=backend(t,shared);
    const u=await request(a,'quick'),v=await request(b,'quick');
    const draw={match:v.state.match,round:0,seq:1,op:'draw',
      points:Array.from({length:24},(_,i)=>[i+1,Math.sin((i+1)/5)*.6])};
    const drive={match:v.state.match,round:0,seq:2,op:'drive',x:-.72};
    const waiting=request(b,'watch',v,{version:v.version});
    assert.equal((await request(a,'move',v,draw)).state.ack,0);
    assert.equal((await request(b,'move',u,drive)).state.ack,0);
    const sent=await request(b,'move',u,draw);
    assert.equal(sent.state.ack,1);
    assert.equal(sent.state.built,24);
    assert.equal(sent.version,v.version);
    const last=await request(a,'move',u,{...draw,seq:2,points:[[24,.1]]});
    assert.equal(last.state.ack,2);
    assert.equal(last.version,v.version);
    step(100);
    const seen=await waiting;
    assert.equal(seen.version,v.version+1);
    assert.deepEqual(seen.state.road,last.state.road);
    assert.equal(seen.state.ack,0);
    const poll=request(a,'watch',u,{version:seen.version});
    await Promise.resolve();
    step(3900);
    const live=await poll;
    assert.equal(live.state.phase,'build');
    assert.equal(live.state.architect,u.side);
    assert.equal(live.state.ack,2);
    const accepted=await request(a,'move',v,drive);
    assert.equal(accepted.state.ack,2);
    for(const seq of [1,2]){
      const stale=await request(b,'move',v,{...drive,seq,x:.5});
      assert.equal(stale.state.players[v.side].target,drive.x);
    }
    const edit=await request(a,'move',u,{...draw,seq:3,points:[[1,-.2],[30,.5]]});
    assert.equal(edit.state.built,30);
    assert.equal(edit.state.road[1],live.state.road[1]);
    step(100);
    const raced=await request(b,'resume',u);
    assert.ok(raced.state.players[v.side].x<0);
    assert.equal(raced.state.ack,3);
    assert.equal(raced.version,live.version+1);
    step(8000);
    await request(a,'resume',u);
    await request(b,'resume',v);
    step(6900);
    const next=await request(b,'resume',v);
    assert.equal(next.state.round,1);
    assert.equal(next.state.architect,v.side);
    const old=await request(a,'move',v,{...draw,seq:4});
    assert.equal(old.state.ack,0);
    assert.equal(old.state.built,0);
    const fresh=await request(a,'move',v,{...draw,round:1});
    assert.equal(fresh.state.ack,1);
    assert.equal(fresh.state.built,24);
  });

  test('DRAW OR DIE '+mode+': a quick race only pairs fresh public seats',async t=>{
    const {a,b,step}=backend(t,shared);
    const privateSeat=await request(a,'create');
    const stale=await request(b,'quick');
    assert.notEqual(privateSeat.code,stale.code);
    step(8000);
    const u=await request(a,'quick');
    assert.notEqual(u.code,stale.code);
    await assert.rejects(request(b,'join',u),status(404));
    const v=await request(b,'quick');
    assert.equal(v.code,u.code);
    assert.equal(v.public,true);
    assert.equal(v.side,1);
    assert.equal(v.state.phase,'ready');
    assert.equal(v.state.players.length,2);
    await assert.rejects(request(a,'resume',{code:v.code,secret:privateSeat.secret}),status(403));
    step(35001);
    await assert.rejects(request(a,'resume',u),status(410));
  });
}

test('DRAW OR DIE SQLite: long polls handle supersession, cancellation and late requests',async t=>{
  const {a,b,step,restart}=backend(t,true);
  const seat=await request(a,'create');
  const watch={version:seat.version};
  const first=request(a,'watch',seat,watch);
  const socket=new EventEmitter();
  const second=request(b,'watch',seat,watch,socket);
  assert.equal((await first).superseded,true);
  socket.emit('close');
  assert.equal(await second,null);
  assert.equal(socket.listenerCount('close'),0);
  const heart=request(a,'watch',seat,watch);
  await Promise.resolve();
  step(4000);
  assert.equal((await heart).version,seat.version);
  const fresh=restart();
  assert.equal((await request(fresh,'resume',seat)).side,0);
  step(25001);
  await assert.rejects(request(fresh,'join',seat),status(404));
  assert.deepEqual(await request(fresh,'watch',seat),{closed:true});
});

test('DRAW OR DIE SQLite: a stale action cannot affect a rematch',async t=>{
  const {a,b,step}=backend(t,true);
  const u=await request(a,'quick'),v=await request(b,'quick');
  const initial=v.state.match;
  let next=v;
  const phases=new Set();
  for(let count=0;count<250 && next.state.phase!=='end';count++){
    phases.add(next.state.phase);
    step(1000);
    next=await request(b,'resume',v);
    const seen=await request(a,'resume',u);
    assert.equal(seen.state.phase,next.state.phase);
    assert.equal(seen.version,next.version);
  }
  assert.ok(phases.has('build')&&phases.has('race')&&phases.has('preview'));
  assert.equal(next.state.phase,'end');
  assert.equal((await request(a,'again',u,{match:initial})).state.phase,'end');
  const rematch=await request(b,'again',v,{match:initial});
  assert.equal(rematch.state.match,initial+1);
  assert.equal(rematch.state.phase,'ready');
  const stale=await request(a,'move',u,{match:initial,round:0,seq:1,op:'draw',points:[[4,-.8]]});
  assert.equal(stale.version,rematch.version);
  assert.equal(stale.state.match,initial+1);
  assert.deepEqual(stale.state.votes,[]);
});
