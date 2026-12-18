import { esc } from "./data.js";
import { metrics } from "./metrics.js";
import { flankerArrows, directionNames } from "./flanker.js";

const number = value => String(value).padStart(2, "0");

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
  const heading = `<header class="echo-result"><small class="echo-kicker">Flight log · ${title}</small><h1>Neural Flanker</h1>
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
  return {heading, detail:`<section class="echo-review" data-scene="flightpath"><h2>Signal review</h2><div class="echo-breakdown">${breakdown}</div>${replay}</section>`};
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
