import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { once } from 'node:events';
import { createSqliteRooms } from '../sqlite-rooms.mjs';
import { createArena } from '../rift.mjs';
import { createMine } from '../mine.mjs';
import { findPath } from '../assets/skyspell/rules.js';

function setup(t) {
  const root = mkdtempSync(join(tmpdir(), 'cereora-rooms-'));
  const file = join(root, 'rooms.sqlite');
  let now = Date.now();
  const open = new Set();
  function connect() {
    const db = new DatabaseSync(file);
    open.add(db);
    return createSqliteRooms(db, {clock:() => now, pollMs:4});
  }
  function close() {
    for (const db of open) db.close();
    open.clear();
  }
  t.after(() => { close(); rmSync(root, {recursive:true, force:true}); });
  return {a:connect(), b:connect(), step:ms => { now += ms; }, close, connect, file};
}
const auth = (seat, action, extra = {}) => ({code:seat.code, secret:seat.secret, action, ...extra});
const sync = seat => auth(seat, 'watch', {version:-1});
const watch = seat => auth(seat, 'watch', {version:seat.version});
const status = n => e => e.status === n;

for (const game of ['rift','mine','sunfall','heist','skyspell']) {
  test(game + ' supports private rooms, cross-worker watches and restarts', async t => {
    const {a,b,close,connect,step} = setup(t);
    const host = a.get(game), guest = b.get(game);
    const seat = await host.handle({action:'create'}, 'host');
    const socket = new EventEmitter();
    const waiting = host.handle(watch(seat), 'host', socket);
    const other = await guest.handle({action:'join',code:seat.code}, 'guest');
    assert.equal(other.side,1);
    const seen = await waiting;
    assert.equal(seen.version, other.version);
    assert.equal(seen.side,0);
    assert.equal(socket.listenerCount('close'), 0);
    assert(!JSON.stringify(seen).includes(other.secret));
    await assert.rejects(guest.handle({...sync(seat),secret:'wrong'}, 'guest'),status(403));
    close();
    const app = connect().get(game);
    assert.equal((await app.handle(sync(other), 'guest')).side,1);
    step(35001);
    await assert.rejects(app.handle(auth(seat,'resume'), 'host'),status(410));
    await assert.rejects(app.handle({action:'join',code:seat.code}, 'guest'),status(404));
  });

  test(game + ' Quick Match pairs one fresh public seat, never a private or expired seat', async t => {
    const {a,b,step} = setup(t);
    const x = a.get(game), y = b.get(game);
    const hidden = await x.handle({action:'create'}, 'a');
    const stale = await x.handle({action:'quick'}, 'b');
    assert.notEqual(stale.code,hidden.code);
    await assert.rejects(y.handle({action:'join',code:stale.code},'c'),status(404));
    step(8000);
    const first = await y.handle({action:'quick'}, 'c');
    const second = await x.handle({action:'quick'}, 'd');
    assert.notEqual(first.code,stale.code);
    assert.equal(first.code,second.code);
    assert.equal(second.public,true);
    assert.equal(second.side,1);
    assert.notEqual((await y.handle({action:'quick'}, 'e')).code,first.code);
  });
}

test('concurrent independent workers admit exactly one last seat', async t => {
  const {a,file} = setup(t);
  const room = await a.get('rift').handle({action:'create'},'host');
  const module = new URL('../sqlite-rooms.mjs',import.meta.url).href;
  const code = `
    const {parentPort,workerData} = require('node:worker_threads');
    const {DatabaseSync} = require('node:sqlite');
    (async()=>{
      const {createSqliteRooms} = await import(workerData.module);
      const db = new DatabaseSync(workerData.file);
      const api = createSqliteRooms(db).get('rift');
      parentPort.postMessage('ready');
      parentPort.once('message', async () => {
        try {
          const seat = await api.handle({action:'join', code:workerData.code}, 'guest');
          parentPort.postMessage(seat.side);
        } catch (err) { parentPort.postMessage(err.status); }
        finally { db.close(); }
      });
    })();`;
  const workers = [0,1].map(() => new Worker(code,{eval:true, workerData:{file,module,code:room.code}}));
  t.after(async () => Promise.all(workers.map(w => w.terminate())));
  await Promise.all(workers.map(w => once(w,'message')));
  const results = workers.map(w => once(w,'message'));
  for (const w of workers) w.postMessage('join');
  assert.deepEqual((await Promise.all(results)).flat().sort(),[1,409]);
});

test('supersession, abort, four-second heartbeat and closure need no global timer', async t => {
  const {a,b,step} = setup(t);
  for (const game of ['rift','mine']) {
    const x = a.get(game), y = b.get(game);
    const seat = await x.handle({action:'create'}, 'a');
    const previous = x.handle(watch(seat),'a');
    const socket = new EventEmitter();
    const active = y.handle(watch(seat),'a',socket);
    assert.equal((await previous).superseded,true);
    socket.emit('close');
    assert.equal(await active,null);
    assert.equal(socket.listenerCount('close'),0);
    const heartbeat = x.handle(watch(seat),'a');
    step(4000);
    assert.equal((await heartbeat).version,seat.version);
    const last = x.handle(watch(seat),'a');
    await y.handle(auth(seat,'leave'),'a');
    assert.deepEqual(await last,{closed:true});
  }
});

test('Rift and Skyspell countdown, input retries and pause recover on the other worker',async t => {
  const {a,b,step} = setup(t);
  for (const game of ['rift','skyspell']) {
    const x = a.get(game), y = b.get(game);
    const first = await x.handle({action:'quick'}, 'a');
    const second = await y.handle({action:'quick'}, 'b');
    await y.handle(auth(first,'ready',{match:0}),'a');
    const countdown = await x.handle(auth(second,'ready',{match:0}),'b');
    const event = y.handle(watch({...second,version:countdown.version}), 'b');
    step(3000);
    const live = await event;
    assert.equal(live.state.phase,'live');
    step(180);
    const input = game === 'rift'
      ? auth(first,'keys',{turn:live.state.turn,keys:String(live.state.tiles[0])})
      : auth(first,'word',{turn:live.state.turn,path:findPath(live.state.letters,live.state.targets[0])});
    const accepted = await x.handle(input,'a');
    assert.equal(accepted.version,live.version + 1);
    assert.equal((await y.handle(input,'a')).version,accepted.version);
    step(6000);
    await x.handle(sync(first),'a');
    step(6100);
    assert.equal((await y.handle(sync(first),'a')).away,1);
    assert.equal((await x.handle(sync(second),'b')).away,-1);
  }
});

test('Sunfall and Heist preserve command acknowledgements and private views',async t => {
  const {a,b,step} = setup(t);
  for (const game of ['sunfall','heist']) {
    const x = a.get(game), y = b.get(game);
    const u = await x.handle({action:'create'},'a');
    const v = await y.handle({action:'join',code:u.code},'b');
    await x.handle(auth(u,'ready',{match:u.state.match}),'a');
    const started = await y.handle(auth(v,'ready',{match:v.state.match}),'b');
    step(3000);
    const match = started.state.match;
    const input = auth(u,'move',game==='sunfall'
      ? {match, keys:[[1,0,'left']]}
      : {match,seq:1,op:'go',n:0});
    const state = (await y.handle(input,'a')).state;
    const retried = (await x.handle(input,'a')).state;
    assert.equal(game==='sunfall' ? state.players[0].ack : state.ack,1);
    assert.deepEqual(retried,state);
    if (game==='heist') {
      const rival = (await y.handle(sync(v),'b')).state;
      assert.equal(state.target,0);
      assert.equal(rival.target,-1);
      assert(!rival.puzzle);
      assert(!Object.hasOwn(rival.players[0],'puzzles'));
    }
  }
});

test('MINE! keeps picks confidential, reindexes lobby seats and preserves shared offer identity', async t => {
  const {a,b,step} = setup(t);
  const x = a.get('mine'), y = b.get('mine');
  const u = await x.handle({action:'create'},'a');
  const join = {action:'join',code:u.code};
  const removed = await y.handle(join,'b');
  const v = await x.handle(join,'c');
  await y.handle(auth(removed,'leave'),'b');
  assert.equal((await y.handle(sync(v),'c')).side,1);
  const started = await x.handle(auth(u,'start',{size:2}),'a');
  step(2600);
  const pick = await y.handle(auth(u,'move',{match:1,round:1,op:'pick',seq:1,n:1,bid:1}),'a');
  assert.equal(pick.state.choice,1);
  const other = await x.handle(sync(v),'c');
  assert.equal(other.state.choice,-1);
  assert.equal(other.state.bid,0);
  assert.equal(other.version,started.version+1);
  step(5000);
  assert.equal((await y.handle(sync(v),'c')).state.last.picks[0],1);
  step(4400);
  const offered = await x.handle(auth(u,'move',{match:1,round:2,op:'offer',peer:1,mine:0,theirs:1}),'a');
  assert.equal(offered.state.deal.status,'pending');
  await y.handle(auth(v,'move',{match:1,round:2,op:'accept',peer:0}),'c');
  assert.equal((await y.handle(sync(u),'a')).state.deal.status,'sealed');
});

test('room admission credits survive failed joins on different workers, then expire',async t => {
  const {a,b,step} = setup(t);
  for (const game of ['mine','rift']) {
    for(let i=0;i<90;i++) await assert.rejects((i%2?a:b).get(game).handle({action:'join',code:'AAAAAA'},'same-ip'),status(404));
    await assert.rejects(a.get(game).handle({action:'create'},'same-ip'),status(429));
    step(60000);
    assert.equal((await b.get(game).handle({action:'create'},'same-ip')).side,0);
  }
});

test('in-memory games retain their original interface and long-poll behaviour', async () => {
  for (const game of [createArena(),createMine()]) {
    const u = await game.handle({action:'create'},'a');
    const result = game.handle(watch(u),'a',new EventEmitter());
    const v = await game.handle({action:'join',code:u.code},'b');
    game.tick();
    assert.equal((await result).version,v.version);
  }
});
