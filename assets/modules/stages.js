import { esc } from "./data.js";
import { icon } from "./icons.js";

const scenes = [
  { art:"worlds/aurora", tint:"#88e2d5", games:[1,5,9,10] },
  { art:"worlds/studio", tint:"#ffc98a", games:[11,12,13,14,15,26,27,36] },
  { art:"worlds/gate", tint:"#ffc28c", games:[21,22] },
  { art:"worlds/prism", tint:"#8de8f1", games:[24,25,28,41] },
  { art:"worlds/archive", tint:"#ddc2ff", games:[23,31,33,34,35,37,38,39] },
  { art:"worlds/lake", tint:"#ffc7cb", games:[40] },
  { art:"worlds/station", tint:"#accfff", games:[7,30,42] },
  { art:"worlds/relay", tint:"#ffaed4", games:[4,8,20] },
  { art:"flanker/observatory", tint:"#ffc193", games:[2] },
  { art:"night-watch", tint:"#efce91", games:[3] },
  { art:"field-art/station", tint:"#8fe6db", games:[6] },
  { art:"raceway/poster", tint:"#ffbe96", games:[16] },
  { art:"field-art/optics", tint:"#dcb9ff", games:[17] },
  { art:"field-art/vault", tint:"#ffdc96", games:[18] },
  { art:"cargo-dock", tint:"#9cdef9", games:[19] },
  { art:"reactor-chamber", tint:"#ffc68b", games:[29] },
  { art:"night-newsroom", tint:"#f6ce93", games:[32] },
];

export function stageStyle(id,cover=false) {
  // URLs in CSS custom properties resolve relative to stages.css.
  const original=scenes.find(s=>s.games.includes(id))||scenes[0];
  const k=[4,16,2,6,29,32].indexOf(id);
  const art=(cover&&id===16)||k===-1?original.art:"universe/scenario-"+k,tint=original.tint;
  return `--panorama:url(./${art}.webp);--tint:${tint}`;
}

export function roundStats(session, measured) {
  const {trials,practice,level,streak,opt,game} = session;
  if (practice || opt.assessment || !measured) return "";
  const {current} = globalThis.NeuroforgeProgress.chain(trials);
  const correct = trials.filter(t => t.correct).length;
  const latest = trials.findLast(t => t.correct && Number.isFinite(t.rt));
  const charge = level === 7 ? 3 : streak;
  const pips = [0,1,2].map(i=>`<i class="${i<charge ? "charged" : ""}"></i>`).join("");
  const levelName = level === 7 ? "Max level" : "Level " + level;
  return `<div class="round-stats">
    <span>${icon("check",15)}<b>${correct}</b> correct</span>
    ${[2,19].includes(game.id) ? "" : `<span>${icon("bolt",15)}<b>${current}</b> in a row</span>`}
    <span class="last-time">${icon("clock",15)}Last correct <b>${latest ? latest.rt+" ms" : "—"}</b></span>
    <span class="round-charge" title="Three consecutive correct answers raise the level">
      <b>${levelName}</b><span class="charge-pips" aria-label="${level===7 ? 'Maximum level' : streak+' of 3 towards next level'}">${pips}</span>
    </span></div>`;
}

export function resultBanner(game, session) {
  const status = session.assessment ? "Assessment" : session.completed === false ? "Partial session" : "Session complete";
  const total = session.trials.filter(t => typeof t.correct === "boolean").length;
  const hits = session.trials.filter(t => t.correct).length;
  const time = Math.round(session.seconds);
  const length = time >= 60 ? Math.floor(time/60) + " min " + time%60 + " s" : time + " s";
  return `<header class="stage-banner stage-result" style="${stageStyle(game.id)}">
    <div class="eyebrow">${icon("check",15)}${status}</div>
    <h1>${esc(game.name)}</h1>
    <p>${total ? hits+" of "+total+" correct · " : ""}${esc(session.mode)} · ${length}</p></header>`;
}
