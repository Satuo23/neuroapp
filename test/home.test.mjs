import test from "node:test";
import assert from "node:assert/strict";
import "../assets/progress.js";
import "../assets/workspace.js";
import {icon} from "../assets/modules/icons.js";

globalThis.NeuroforgeAccounts = { user: null };
globalThis.matchMedia = () => ({ matches: false });
const {games, esc} = await import("../assets/modules/data.js");
const progress = globalThis.NeuroforgeProgress;
const programme = (runs, plan = [16, 1, 6]) => progress.programme(runs, plan, games, icon, true);
const run = game => ({
  id: String(game), game, date: new Date().toISOString(), completed: true,
  mode: "Standard", trials: [{correct: true, rt: 290}],
});

test("home programme counts unique games, ignores unfinished or assessment runs and resumes in order", () => {
  const view = programme([
    run(6), run(6), {...run(16), assessment:true}, {...run(1), completed:false},
    {...run(16), localDay:"2001-05-01"}
  ]);
  assert.match(view, /1 of 3 complete/);
  assert.match(view, /class="arc-play" href="#\/exercise\/16">Continue/);
  assert.equal((view.match(/<small>Done<\/small>/g) || []).length, 1);
  assert.match(programme([run(16)]), /class="arc-play" href="#\/exercise\/1"/);
});

test("home programme links to setup for an empty plan and performance after completion", () => {
  assert.match(programme([], []), /href="#\/programme">Choose games/);
  assert.match(programme([]), /href="#\/exercise\/16">Start training/);
  const complete = programme([run(1), run(6), run(16)]);
  assert.match(complete, /3 of 3 complete/);
  assert.match(complete, /Programme complete/);
  assert.match(complete, /href="#\/analytics">Performance/);
});

test("the library opens first and preserves access to featured games, saved games and events", () => {
  const html = globalThis.NeuroforgeWorkspace.render({
    games, esc, progress, icon, plan:[16], all:[], pilotLink:"", finish:"classic", resume:"", extra:"",
    events:{count:1,html:'<a href="#/circuit">Planetary Cups</a>'}
  });
  assert.equal(html.match(/data-feature=/g).length, 3);
  assert.match(html, /data-shelf="games" aria-pressed="true" aria-controls="shelf-games"/);
  assert.match(html, /data-filter-lab="5"[^>]*>.*Saved/);
  assert.match(html, /id="shelf-events" hidden><a href="#\/circuit"/);
});
