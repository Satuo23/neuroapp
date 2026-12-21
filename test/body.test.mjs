import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createBody} from '../body.mjs';
import {createSqliteRooms} from '../sqlite-rooms.mjs';
import {start, advance, move} from '../assets/body/rules.js';

const tap = (g, side, choice) => move(g, side, {match:g.match, beat:g.beat, choice}, g.since);

test('ONE BODY: solo practice can clear all 24 beats in any role, with the same tempo and objective', () => {
  for (let role = 0; role < 4; role++) {
    const g = start(0, 1, 1, role);
    assert.equal(tap(g, 0, 0), false);
    assert.equal(advance(g, 2999), false);
    advance(g, 3000);
    let hits = 0;
    for (let beat = 0; beat < 24; beat++) {
      assert.equal(g.phase, 'play');
      assert.equal(g.beat, beat);
      assert.equal(g.sector, Math.floor(beat / 8));
      assert.equal(g.deadline - g.since, [2100,1850,1600][g.sector]);
      assert.equal(g.cue[1 - beat % 2], null);
      assert.ok(g.cue[beat % 2] !== null);
      assert.ok(g.cue[2] !== null || g.cue[3] !== null);
      if (g.cue[role] !== null) hits++;
      assert.ok(tap(g, 0, g.cue[role] ?? 2));
      assert.ok(advance(g, g.deadline));
      assert.equal(g.last.beat, beat);
      assert.equal(g.last.saves, 0);
      assert.equal(g.stability, 100);
    }
    assert.equal(g.since, 47400);
    assert.equal(g.phase, 'end');
    assert.equal(g.won, true);
    assert.equal(g.players[0].hits, hits);
    assert.equal(g.best, 24);
    assert.equal(g.combo, 24);
    assert.equal(advance(g, 100000), false);
  }
});

test('ONE BODY: only idle pilots can brace. Spare braces never stack, each save protects a different miss', () => {
  for (const misses of [0, 1, 2]) {
    const g = start(0, 1, 4);
    advance(g, 3000);
    assert.deepEqual(g.cue, [0,null,0,null]);
    assert.equal(tap(g, 0, 2), false);
    assert.equal(tap(g, 1, 1), false);
    assert.ok(tap(g, 1, 2));
    assert.equal(tap(g, 1, 2), false);
    assert.ok(tap(g, 3, 2));
    if (misses < 2) assert.ok(tap(g, 2, 0));
    assert.ok(tap(g, 0, misses ? 1 : 0));
    assert.equal(tap(g, 0, 0), false);
    advance(g, g.deadline);
    assert.equal(g.last.saves, misses);
    assert.equal(g.players[1].saves + g.players[3].saves, misses);
    assert.equal(g.last.damage, 6 * misses);
    assert.equal(g.stability, 100 - 6 * misses);
    assert.equal(g.combo, misses ? 0 : 1);
  }
});

test('ONE BODY: invalid choices, stale commands and late input cannot replace an action or override a bot', () => {
  const g = start(0);
  advance(g, 3000);
  for (const value of [-1, 2, 99, null, {}, true, '0']) assert.equal(tap(g, 0, value), false);
  assert.equal(tap(g, 2, 0), false);
  assert.equal(move(g, 0, {match:1, beat:0, choice:0}, g.deadline), false);
  assert.ok(tap(g, 0, 1));
  advance(g, g.deadline);
  assert.equal(g.last.damage, 12);
  assert.equal(g.stability, 88);
  assert.equal(move(g, 0, {match:1, beat:0, choice:2}, g.since), false);
  assert.equal(move(g, 0, {match:0, beat:1, choice:2}, g.since), false);
  advance(g, g.deadline);
  assert.equal(g.stability, 92);
  advance(g, 50000);
  assert.equal(g.phase, 'end');
  assert.equal(g.won, false);
  assert.equal(g.stability, 0);
});

function backend(t, shared) {
  let time = 1700000000000;
  const clock = () => time;
  const local = shared ? null : createBody({clock});
  const directory = shared ? mkdtempSync(join(tmpdir(), 'body-rooms-')) : null;
  const handles = [];
  function worker() {
    if (local) return local;
    const db = new DatabaseSync(join(directory, 'rooms.sqlite'));
    handles.push(db);
    return createSqliteRooms(db, {clock, pollMs:4}).get('body');
  }
  t.after(() => {
    for (const db of handles) db.close();
    if (directory) rmSync(directory, {recursive:true, force:true});
  });
  return {a:worker(), b:worker(), step(ms) {time += ms; local?.tick()}};
}
async function request(worker, action, seat, values = {}) {
  return worker.handle({action, code:seat?.code, secret:action === 'join' ? undefined : seat?.secret, ...values}, 'test');
}

for (const shared of [false, true]) {
  const mode = shared ? 'SQLite' : 'memory';
  test('ONE BODY ' + mode + ': private lobbies enforce capacity, host transfer, seat privacy and authority', async t => {
    const {a,b} = backend(t, shared);
    const host = await request(a, 'create');
    assert.match(host.code, /^[A-HJ-NP-Z2-9]{6}$/);
    assert.equal((await request(a, 'start', host)).state.phase, 'lobby');
    const waiting = request(a, 'watch', host, {version:host.version});
    const guest = await request(b, 'join', host);
    const snapshot = await waiting;
    assert.equal(snapshot.version, guest.version);
    assert.ok(!JSON.stringify(snapshot).includes(host.secret));
    assert.ok(!JSON.stringify(snapshot).includes(guest.secret));
    assert.equal((await request(b, 'start', guest)).state.phase, 'lobby');
    await request(a, 'leave', host);
    const promoted = await request(b, 'resume', guest);
    assert.equal(promoted.side, 0);
    assert.equal(promoted.host, 0);
    await assert.rejects(request(a, 'resume', host), {status:403});
    for (let i = 1; i < 4; i++) assert.equal((await request(a, 'join', guest)).side, i);
    await assert.rejects(request(a, 'join', guest), {status:409});
    const game = await request(a, 'start', guest);
    assert.ok(game.state.players.every(p => !p.bot));
    await assert.rejects(request(a, 'join', guest), {status:409});
  });

  test('ONE BODY ' + mode + ': paired devices see the same choices, saves, outcome and rotated rematch', async t => {
    const {a,b,step} = backend(t, shared);
    const host = await request(a, 'quick');
    await assert.rejects(request(b, 'join', host), {status:404});
    const guest = await request(b, 'quick');
    assert.equal(guest.code, host.code);
    assert.deepEqual(guest.state.players.map(p => p.bot), [false,false,true,true]);
    const waiting = request(a, 'watch', host, {version:guest.version});
    step(3000);
    let g = (await waiting).state;
    for (let beat = 0; beat < 24; beat++) {
      assert.equal(g.beat, beat);
      const pick = {match:1, beat, choice:beat === 0 ? 1 : g.cue[0] ?? 2};
      const h = await request(a, 'move', host, {...pick, side:1, role:1, score:1e8});
      assert.deepEqual(h.state.picks, [pick.choice,null,null,null]);
      const retry = await request(b, 'move', host, {...pick, choice:0});
      assert.equal(retry.version, h.version);
      const v = await request(b, 'move', guest, {match:1, beat, choice:g.cue[1] ?? 2});
      assert.equal(v.state.picks[0], pick.choice);
      assert.equal(v.state.picks[1], g.cue[1] ?? 2);
      step(g.deadline - g.since);
      g = (await request(a, 'resume', host)).state;
      if (beat === 0) {
        assert.equal(g.stability, 94);
        assert.equal(g.players[1].saves, 1);
        assert.equal(g.last.saves, 1);
      }
    }
    assert.deepEqual((await request(b, 'resume', guest)).state, g);
    assert.equal(g.won, true);
    assert.equal(g.best, 23);
    assert.equal(g.score, 56 * 100 + 25 * (23 * 24 / 2) + 24 * 10);
    const voted = await request(a, 'again', host, {match:1});
    assert.deepEqual(voted.state.votes, [0]);
    assert.equal((await request(a, 'again', host, {match:1})).version, voted.version);
    const next = await request(b, 'again', guest, {match:1});
    assert.equal(next.state.match, 2);
    assert.deepEqual(next.state.players.map(p => p.role), [1,2,3,0]);
    assert.deepEqual(next.state.votes, []);
    step(3000);
    const stale = await request(a, 'move', host, {match:1, beat:0, choice:2});
    assert.deepEqual(stale.state.picks, [null,null,null,null]);
    const valid = await request(a, 'move', host, {match:2, beat:0, choice:2});
    assert.deepEqual(valid.state.picks, [null,2,null,null]);
  });

  test('ONE BODY ' + mode + ': a disconnected pilot can rejoin for 35s, with no change to seat numbers', async t => {
    const {a,b,step} = backend(t, shared);
    const host = await request(a, 'create');
    const guest = await request(b, 'join', host);
    await request(a, 'start', host);
    step(8000);
    await request(b, 'resume', guest);
    step(4001);
    const away = await request(b, 'resume', guest);
    assert.equal(away.state.players[0].bot, true);
    assert.equal(away.host, 1);
    const back = await request(b, 'resume', host);
    assert.equal(back.state.players[0].bot, false);
    assert.equal(back.side, 0);
    step(20000);
    await request(b, 'resume', guest);
    step(15001);
    const expired = await request(a, 'resume', guest);
    assert.equal(expired.side, 1);
    assert.equal(expired.state.players[0].bot, true);
    await assert.rejects(request(b, 'resume', host), {status:403});
    await request(a, 'leave', guest);
    assert.deepEqual(await request(b, 'watch', guest), {closed:true});
  });
}

test('ONE BODY: a shared device accepts two separate inputs per beat and rotates the pair', async () => {
  const {play, result} = await import('../assets/body/views.js');
  const shared = play(true);
  assert.equal((shared.match(/data-ob="pick"/g) ?? []).length, 6);
  assert.equal((play(false).match(/data-ob="pick"/g) ?? []).length, 3);
  for (const key of 'ADSJLK') assert.ok(shared.includes('<kbd>'+key+'</kbd>'));
  for (let role=0; role<4; role++){
    const g=start(0, 1, 2, role);
    advance(g, 3000);
    while (g.phase==='play') {
      for(const side of [0,1]){
        const p=g.players[side];
        assert.equal(p.role,(role+side)%4);
        assert.ok(tap(g,side,g.cue[p.role] ?? 2));
      }
      advance(g,g.deadline);
    }
    assert.ok(g.won);
    assert.equal(g.best,24);
    assert.match(result(g,0,true,true),/Rotate roles/);
  }
});
