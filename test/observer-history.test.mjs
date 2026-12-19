import test from "node:test";
import assert from "node:assert/strict";
import "../assets/progress.js";

globalThis.matchMedia = () => ({matches:false});
globalThis.NeuroforgeAccounts = {user:null};
const {games} = await import("../assets/modules/data.js");
const {metrics} = await import("../assets/modules/metrics.js");
const {extraReport} = await import("../assets/modules/reports.js");
const {career} = await import("../assets/modules/career.js");
const {trendGroups} = await import("../assets/modules/trends.js");
const {badgeEarned, voyageReward, voyageShelf} = await import("../assets/modules/stages.js");
const {victory} = await import("../assets/modules/victory.js");

const progress = globalThis.NeuroforgeProgress;
const game = games[39];
const run = {
  game:40, id:"pond", date:"2026-11-11T10:00:00Z", mode:"The Return", seconds:90, completed:true,
  trials:Array.from({length:16}, (_,i) => ({
    condition:["Hold","Widen","Switch","Return"][Math.floor(i/4)],
    correct:![8,14,15].includes(i),
    rt:i<12 ? 1000 : [400,700,125,100][i-12],
    ...(i>=8 ? {decoy:i===8 || i===14} : {}),
  })),
};
const guided = ["Meta-awareness", "Attentional disengagement", "Detached mindfulness",
  "Cognitive defusion", "Emotional non-reactivity", "Intentional switching"].map((mode,i) => ({
    ...run, id:"walk"+i, mode, date:`2026-11-${12+i}T10:00:00Z`,
    trials:Array.from({length:3}, () => ({condition:mode, response:"Written observation", correct:null, rt:null})),
  }));
const partial = {...run,id:"partial",completed:false,trials:run.trials.slice(0,3)};

test("guided walks keep their notes, minutes and awards without replacing scored results", () => {
  const all = [partial,...guided,run], original = structuredClone(all);
  const player = career(all);
  assert.deepEqual(player.runs,[run,...guided]);
  assert.deepEqual(trendGroups(player.runs),[[run]]);
  for (const walk of guided) {
    assert.equal(progress.grade(walk),null);
    assert.equal(progress.recordStatus(walk,all),null);
    assert.ok(player.awards.has(walk.id));
    assert.ok(badgeEarned(walk));
    assert.match(voyageReward(walk),/Garden walk complete/);
    assert.doesNotMatch(extraReport(game,walk),/Lure errors|correct by task/);
  }
  assert.match(progress.card(game,guided),/Practice minutes trend/);
  assert.match(progress.card(game,all),/Best 81% accuracy · 1000 ms/);
  assert.equal(progress.recordStatus(partial,all),null);
  assert.equal(progress.recordStatus(run,all).previous,null);
  assert.deepEqual(all,original);
});

test("Return timing excludes misses and other tasks, lure counts exclude other wrong choices", () => {
  const html = extraReport(game,run);
  for (const label of ["Hold · 4/4","Widen · 4/4","Switch · 3/4","Return · 2/4"])
    assert.ok(html.includes(label));
  assert.match(html,/Median correct Return selection · 550 ms/);
  assert.match(html,/Lure errors · Switch 1\/4 · Return 1\/4/);
  assert.match(html,/Keep the first koi/);
  const abbreviated = extraReport(game,partial);
  assert.match(abbreviated,/Hold · 3\/3/);
  assert.doesNotMatch(abbreviated,/Widen|Lure errors|selection|NaN/);
  const misses = extraReport(game,{...run,trials:run.trials.slice(-2)});
  assert.match(misses,/No timed correct Return selections/);
  assert.doesNotMatch(misses,/NaN| ms/);
});

test("the scored mission needs 13 of 16 and its result describes what was selected", () => {
  const below = structuredClone(run);
  below.trials[0].correct = false;
  assert.equal(badgeEarned(below),false);
  assert.match(voyageReward(below),/Get 13 of 16/);
  assert.match(voyageReward(run),/Mission badge earned · 13\/16/);
  assert.equal(badgeEarned(run),true);
  assert.match(voyageShelf([...guided,run]),/Mission badges · 1 \/ 8/);
  for (const other of [partial,{...run,assessment:"a"},{...run,practice:true}]) {
    assert.equal(badgeEarned(other),false);
    assert.equal(voyageReward(other),"");
  }
  assert.match(victory(run,career([run]),[],metrics(run.trials),false,false),/original koi in 2 of 4 Return rounds/);
});
