import test from "node:test";
import assert from "node:assert/strict";
import "../assets/progress.js";

globalThis.NeuroforgeAccounts = {user: null};
globalThis.matchMedia = () => ({matches: false});
const {activeGames, games} = await import("../assets/modules/data.js");
const {career} = await import("../assets/modules/career.js");
const {deriveHangar} = await import("../assets/hangar/progression.js");

function run(game, index = 0, extra = {}) {
  return {
    id: "session-" + game + "-" + index, game, mode: games[game - 1].modes[0],
    date: new Date(Date.UTC(2026, 11, 1, 10, index)).toISOString(),
    completed: true, trials: [{level: 1, correct: true, rt: 278}], ...extra,
  };
}

test("hangar offers one fragment per active game and no inaccessible routes", () => {
  const h = deriveHangar(career([]));
  assert.equal(h.total, 40);
  assert.equal(h.found, 0);
  assert.equal(h.unlocked, false);
  assert.deepEqual(h.entries, []);
  assert.deepEqual(h.levels, [0, 0, 0, 0, 0, 0]);
  const ids = activeGames.map(g => g.id);
  assert.deepEqual(h.parts.map(p => p.game), ids);
  assert.deepEqual(h.systems.flatMap(s => s.games).sort((a, b) => a - b), ids);
  assert.deepEqual(h.systems.map(s => s.game), [16, 40, 28, 7, 4, 29]);
  for (const system of h.systems) {
    assert.match(system.color, /^#[0-9a-f]{6}$/i);
    assert.equal(system.next, 1);
  }
  for (const part of h.parts) {
    assert.equal(part.found, false);
    assert.ok(h.systems[part.system].games.includes(part.game));
    if (games[part.game - 1].lab === 2) assert.equal(part.system, 5);
  }
});

test("ship evolution recommends playable games and keeps every fragment across plan changes", t => {
  const account = globalThis.NeuroforgeAccounts;
  t.after(() => { delete account.membership; });
  const suggested = h => h.systems.map(s => s.game);
  const fresh = career([]);
  const returning = career([run(6), run(18), run(7)]);
  account.membership = {mode: "preview", full: true};
  assert.deepEqual(suggested(deriveHangar(fresh)), [16, 40, 28, 7, 4, 29]);
  const preview = deriveHangar(returning);
  account.membership = {mode: "test", full: false};
  assert.deepEqual(suggested(deriveHangar(fresh)), [16, 40, 6, 18, 4, 29]);
  const free = deriveHangar(returning);
  // Navigation still has an unplayed game, while Memory can replay its only Free game.
  assert.deepEqual(suggested(free), [16, 40, 42, 18, 4, 29]);
  assert.deepEqual(free.parts, preview.parts);
  assert.deepEqual(free.levels, preview.levels);
  assert.equal(free.found, 3);
  account.membership = {mode: "test", full: true};
  assert.deepEqual(deriveHangar(returning), preview);
});

test("hangar derives a stable timeline, preserving older runs and excluding unfinished sessions", () => {
  const legacy = run(40, 1, {completed: undefined, trials: [{correct: null}]});
  const flight = run(16, 2);
  const echo = run(16, 3, {ghostId: flight.id});
  const pilot = career([
    echo, flight, legacy, flight, run(2, 0, {assessment: "baseline"}),
    run(4, 0, {practice: true}), run(6, 0, {tutorial: true}),
    run(7, 0, {trials: []}), run(31, 0, {completed: false}),
  ]);
  const before = structuredClone(pilot);
  const h = deriveHangar(pilot);
  assert.deepEqual(h.entries.map(e => e.run), [legacy, flight, echo]);
  assert.deepEqual(h.entries.map(e => e.system), [1, 0, 0]);
  assert.equal(h.found, 2);
  assert.equal(h.systems[0].count, 2);
  assert.equal(h.systems[0].game, 17);
  assert.deepEqual(deriveHangar(pilot), h);
  assert.deepEqual(pilot, before);
});

test("each system evolves independently at 1, 5 and 15 runs without granting extra fragments", () => {
  const sessions = Array.from({length: 18}, (_, i) => run(28, i));
  for (const [count, level, next] of [
    [0, 0, 1], [1, 1, 5], [4, 1, 5], [5, 2, 15],
    [14, 2, 15], [15, 3, null], [18, 3, null],
  ]) {
    const h = deriveHangar(career(sessions.slice(0, count)));
    assert.deepEqual(h.levels, [0, 0, level, 0, 0, 0]);
    assert.equal(h.systems[2].next, next);
    assert.equal(h.systems[2].count, count);
    assert.equal(h.found, count ? 1 : 0);
  }
});

test("Omega requires all 40 playable titles, even for returning pilots with retired game records", () => {
  const older = [run(35), run(37)];
  const all = activeGames.map(g => run(g.id));
  const pending = deriveHangar(career([...older, ...all.slice(0, -1)]));
  assert.equal(pending.entries.length, 41);
  assert.equal(pending.found, 39);
  assert.equal(pending.unlocked, false);
  assert.deepEqual(pending.parts.filter(p => !p.found).map(p => p.game), [42]);
  assert.equal(pending.systems[2].game, 42);
  for (const history of [all, [...all, ...older]]) {
    const h = deriveHangar(career(history));
    assert.equal(h.found, 40);
    assert.ok(h.unlocked);
    assert.ok(h.systems.every(s => s.games.includes(s.game)));
  }
});
