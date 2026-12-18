import { esc } from "./data.js";
import { icon } from "./icons.js";

export const voyages = {
  7:["#b5e6ff","Drift belt","Ice canyon","Aster passage","Belt navigator"],
  12:["#75ffe1","Coral shelf","Midnight zone","Hadal trench","Abyss explorer"],
  14:["#ffade8","Sound check","Live set","Encore","Platinum mix"],
  20:["#c6beff","Lunar relay","Ion nebula","Outer rim","Deep space cartographer"],
  22:["#ffc183","Ignition","Fusion","Full power","Chief engineer"],
  40:["#fff0bb","Maple bridge","Misty pond","Lantern dusk","Garden keeper"],
  41:["#90ffdc","Temple steps","Jade vault","Sun chamber","Keeper of the seals"],
  42:["#ffde8f","Moon dock","Orbital forge","Solar crown","Celestial architect"]
};
export function badgeEarned(s){
  return !!(voyages[s.game]&&s.completed&&!s.assessment&&s.trials.length&&
    (s.game===40||s.trials.filter(t=>t.correct).length>=Math.ceil(s.trials.length*.8)));
}
export function voyageShelf(runs){
  const owned=new Set(runs.filter(badgeEarned).map(s=>s.game));
  if(!owned.size)return "";
  return `<details class="od-shelf"><summary>Mission badges · ${owned.size} / 8</summary><div>${Object.entries(voyages).map(([id,v])=>
    `<a href="#/exercise/${id}" style="${stageStyle(+id)}"><b>${v[4]}</b><span>${owned.has(+id)?"✓ Earned":+id===40?"Finish a walk":"Reach 80% accuracy"}</span></a>`).join("")}</div></details>`;
}
export function voyageReward(s){
  const path=voyages[s.game];
  if(!path||!s.completed||s.assessment||!s.trials.length)return "";
  const hits=s.trials.filter(t=>t.correct).length,total=s.trials.length;
  const earned=badgeEarned(s);
  return `<div class="od-award" style="${stageStyle(s.game)}">${icon(earned?"check":"bolt",22)}
    <div><b>${path[4]}</b><br>${s.game===40?"Garden walk complete":earned?"Mission badge earned · "+hits+"/"+total:"Get "+Math.ceil(total*.8)+" of "+total+" right to earn this badge"}</div></div>`;
}

const scenes = [
  ...Object.entries(voyages).map(([id,[tint]])=>({art:"apex/"+id,tint,games:[+id]})),
  { art:"worlds/aurora", tint:"#88e2d5", games:[1,9,10] },
  { art:"worlds/studio", tint:"#ffc98a", games:[11,13,15,26,27,36] },
  { art:"worlds/gate", tint:"#ffc28c", games:[21] },
  { art:"worlds/prism", tint:"#8de8f1", games:[24,25,28] },
  { art:"fluency/studio", tint:"#ffc78c", games:[31] },
  { art:"worlds/archive", tint:"#ddc2ff", games:[23,33,34,35,37,38,39] },
  { art:"worlds/station", tint:"#accfff", games:[30] },
  { art:"expeditions/rail-0", tint:"#ffcf8a", games:[8] },
  { art:"expeditions/flightpath-0", tint:"#acdeff", games:[2] },
  { art:"expeditions/depths-0", tint:"#94ffef", games:[5] },
  { art:"night-watch", tint:"#efce91", games:[3] },
  { art:"expeditions/siege-0", tint:"#87eeff", games:[4] },
  { art:"expeditions/wild-0", tint:"#8fe6db", games:[6] },
  { art:"raceway/horizon", tint:"#ffbe96", games:[16] },
  { art:"expeditions/forge-0", tint:"#dcb9ff", games:[17] },
  { art:"field-art/vault", tint:"#ffdc96", games:[18] },
  { art:"cargo-dock", tint:"#9cdef9", games:[19] },
  { art:"reactor-chamber", tint:"#ffc68b", games:[29] },
  { art:"night-newsroom", tint:"#f6ce93", games:[32] },
];

export function stageStyle(id,cover=false) {
  // URLs in CSS custom properties resolve relative to stages.css.
  const original=scenes.find(s=>s.games.includes(id))||scenes[0];
  const k=[4,16,2,6,29,32].indexOf(id);
  const art=(cover&&[2,4,6,16].includes(id))||k===-1?original.art:"universe/scenario-"+k,tint=original.tint;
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
