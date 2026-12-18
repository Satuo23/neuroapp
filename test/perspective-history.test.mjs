import test from "node:test";
import assert from "node:assert/strict";
import "../assets/progress.js";

globalThis.matchMedia = () => ({matches: false});
globalThis.NeuroforgeAccounts = {user: null};
const {games} = await import("../assets/modules/data.js");
const {totalFor, raceOptions} = await import("../assets/modules/races.js");
const {metrics} = await import("../assets/modules/metrics.js");
const {extraReport} = await import("../assets/modules/reports.js");
const {career} = await import("../assets/modules/career.js");
const {trendGroups} = await import("../assets/modules/trends.js");
const progress = globalThis.NeuroforgeProgress;
const game = games[27];

const session = (id, day, trials, mode = "Parallax") => ({
  game: 28, id, date: `2026-10-${day}T10:00:00Z`, seconds: 45, completed: true, mode, trials,
});
const reflection = session("reflection", 12, [
  {condition: "Perspective reflection", response: "Another explanation", rt: null, correct: null},
], "Standard");
const run = session("scored", 11, Array.from({length: 12}, (_, i) => ({
  level: 1, condition: ["Sightlines", "Orientation", "Last seen"][i % 3],
  correct: i % 3 !== 2, rt: i % 3 === 2 ? 100 : 1800,
})));

test("a recently synced reflection stays in history and leaves Parallax records intact", () => {
  const partial = {...run, id:"partial", completed:false, trials:run.trials.slice(0,2)};
  const assessment = {...run, id:"test", assessment:"a", trials:run.trials.slice(0,2)};
  const all = [reflection, run, partial, assessment];
  const original = structuredClone(all);
  const player = career(all);
  assert.equal(totalFor(28, "Parallax"), 12);
  assert.equal(raceOptions(run), null);
  assert.deepEqual(player.runs.map(s => s.id), ["scored", "reflection"]);
  assert.deepEqual(trendGroups(player.runs), [[run]]);
  assert.equal(progress.grade(reflection), null);
  assert.equal(progress.recordStatus(reflection, all), null);
  assert.equal(progress.recordStatus(partial, all), null);
  assert.equal(progress.recordStatus(run, all).previous, null);
  assert.equal(progress.personalRecord(run, all), "67% accuracy · 1800 ms");
  assert.equal(progress.card(game, [reflection]), "");
  assert.match(progress.card(game, all), /Best 67% accuracy · 1800 ms/);
  assert.match(extraReport(game, reflection), /saved reflection/);
  assert.deepEqual(all, original);
});

test("only answered tasks appear in a Parallax breakdown and times use correct answers", () => {
  assert.deepEqual(metrics(run.trials), {n:12, accuracy:67, median:1800, sd:0});
  const report = extraReport(game, run);
  assert.match(report, /Sightlines · 4\/4/);
  assert.match(report, /Orientation · 4\/4/);
  assert.match(report, /Last seen · 0\/4/);
  assert.match(report, /moves they missed/);
  const one = extraReport(game, {...run, trials:run.trials.slice(0,1)});
  assert.match(one, /Sightlines · 1\/1/);
  assert.doesNotMatch(one, /Orientation|Last seen|NaN|reflection/);
});
