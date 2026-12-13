import { esc } from "./data.js";
import { metrics } from "./metrics.js";
import { flankerArrows, directionNames } from "./flanker.js";

const number = value => String(value).padStart(2, "0");

export function flankerBriefing(g, backIcon, playIcon) {
  return `<div class="echo-brief"><a class="backlink" href="#/lab/attention">${backIcon} Attention Mastery</a>
    <header class="echo-hero"><div class="echo-hero-copy"><small class="echo-kicker">Echo Array Observatory</small>
    <h1>Neural<br><em>Flanker</em></h1><p>Read the centre arrow before the signal fades. The formation changes as you level up. Read two signals correctly at each waypoint to lock your course.</p></div></header>
    <section class="echo-launch" aria-label="Launch settings"><div class="echo-mode"><label for="mode">Training mode</label>
    <select id="mode">${g.modes.map(mode=>`<option${mode === "Compass" ? " selected" : ""}>${esc(mode)}</option>`).join("")}</select>
    <p data-echo-mode>Four directions. Press an arrow key, tap a direction, or swipe across the scope.</p></div>
    <div class="entry-play"><button class="btn primary" data-quick data-start="2">${playIcon} Play</button>
    <button class="btn secondary" data-start="2">Tutorial &amp; practice</button></div></section>
    <section class="echo-guide"><div><small class="echo-kicker">How to read a signal</small>
    <h2>Follow the centre.</h2><p data-direction-example>The middle arrow points up. Press ↑, tap Up, or swipe up.</p></div>
    <div class="echo-example">${flankerArrows("RRURR")}</div></section></div>`;
}

export function connectBriefing(root) {
  const mode = root.querySelector("#mode");
  mode.addEventListener("change", () => {
    const compass = mode.value === "Compass";
    root.querySelector(".echo-example").innerHTML = flankerArrows(compass ? "RRURR" : "RRLRR");
    root.querySelector("[data-direction-example]").textContent = compass
      ? "The middle arrow points up. Press ↑, tap Up, or swipe up."
      : "The middle arrow points left. Press ←, tap Left, or swipe left.";
    root.querySelector("[data-echo-mode]").textContent = mode.value === "Compass" ? "Four directions. Press an arrow key, tap a direction, or swipe across the scope." : mode.value === "Interference"
      ? "Seven of ten signals have neighbours pointing against the centre."
      : "Ten signals with a mix of aligned and opposing arrows.";
  });
}

function validRow(row) {
  return typeof row === "string" && /^(?:[LRUD]{3}|[LRUD]{5}|[LRUD]{7}|[LRUD]{9})$/.test(row);
}

function reading(trial) {
  const row = trial.flankerRow;
  const layout=["wedge","split","echelon"].includes(trial.formation)?trial.formation:"line";
  const direction = directionNames[row[(row.length-1)/2]].toLowerCase();
  return `<div class="echo-review-glass">${flankerArrows(row,layout)}</div><p><strong>${trial.correct ? "Signal read" : "Missed signal"}</strong>
    · Centre ${direction} · You chose ${esc(trial.choice || "—")}${Number.isFinite(trial.rt) ? " · " + Math.round(trial.rt) + " ms" : ""}</p>`;
}

export function flankerResult(session) {
  const trials = session.trials;
  const title = session.assessment ? "Assessment result" : session.completed === false ? "Partial run" : "Run complete";
  const heading = `<header class="echo-result"><small class="echo-kicker">Echo Array · ${title}</small><h1>Neural Flanker</h1>
    <p>${trials.filter(t=>t.correct).length} of ${trials.length} signals read · ${esc(session.mode)}</p></header>`;
  const groups = [["Congruent","Aligned neighbours"],["Incongruent","Opposing neighbours"]];
  const breakdown = groups.map(([key,label]) => {
    const rows = trials.filter(t=>t.condition === key && typeof t.correct === "boolean");
    const correct = rows.filter(t=>t.correct).length;
    const median = metrics(rows).median;
    return `<div><span>${label}</span><b>${correct} / ${rows.length}</b><small>${median === null ? "No correct time" : median+" ms median"}</small></div>`;
  }).join("");
  const rows = trials.flatMap((t,i) => validRow(t.flankerRow) ? [i] : []);
  const first = rows.find(i=>trials[i].correct === false) ?? rows[0];
  const replay = first === undefined ? "" : `<div class="echo-replay"><h3>Replay a signal</h3><div class="echo-picks">
    ${rows.map(i=>`<button type="button" data-echo-pick="${i}" class="${trials[i].correct ? "hit" : "miss"}" aria-label="Signal ${i+1}, ${trials[i].correct ? "correct" : "missed"}" aria-pressed="${i===first}">${number(i+1)} <span aria-hidden="true">${trials[i].correct ? "✓" : "×"}</span></button>`).join("")}</div>
    <div data-echo-reading aria-live="polite">${reading(trials[first])}</div></div>`;
  return {heading, detail:`<section class="echo-review"><h2>Signal review</h2><div class="echo-breakdown">${breakdown}</div>${replay}</section>`};
}

export function connectReplay(root, session) {
  const picks = root.querySelector(".echo-picks");
  if (!picks) return;
  picks.addEventListener("click", event => {
    const button = event.target.closest("[data-echo-pick]");
    if (!button) return;
    for (const item of picks.children) item.setAttribute("aria-pressed", String(item === button));
    root.querySelector("[data-echo-reading]").innerHTML = reading(session.trials[Number(button.dataset.echoPick)]);
  });
}
