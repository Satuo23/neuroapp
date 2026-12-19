import { games } from "./data.js";
import { metrics } from "./metrics.js";

export const topics = [
  "Neuroscience",
  "Psychology",
  "Philosophy",
  "Economics",
  "Financial markets",
  "Systems thinking",
  "Technology",
  "History",
  "Consciousness studies",
  "Science",
];

export function variantFor(id,opt) {
  const variants = {
    4: "Packet waves", 22: [opt.numberLevel,opt.deadline].join("/"),
    29: "Fusion chamber", 31: "On Air", 32: "Night Edition", 33: opt.topic,
    30: "Star Atlas", 34: "Skyline Studio"
  };
  return variants[id] || "";
}

export const totalFor = (id, mode) =>
  id === 30 ? ([20, 50, 100, 120].includes(parseInt(mode, 10)) ? parseInt(mode, 10) : 20) : ({
    3: 30,
    4: 24,
    7: 5,
    9: 99999,
    11: mode === "Aurora Sound" ? 12 : 3,
    21: 16,
    23: 5,
    25: 16,
    26: mode === "Sky Ferry" ? 16 : 12,
    27: 12,
    28: 12,
    31: 1,
    33: 5,
    35: 8,
    37: 3,
    38: 10,
    39: mode === "Lantern Archive" ? 15 : 5,
    40: mode === 'The Return' ? 16 : 3,
  })[id] || 10;

// Only fixed-length, scored exercises have a comparable finish line.
// Rule Architect changes the rule in response to the player, even at the same level.
export const supportsRace = id => Number.isInteger(id) && !!games[id-1] && ![9,11,25,28,31,35,37,39,40].includes(id);
const usesColour = (id,mode) => id===6 || (id===1 && mode!=="Auditory Stroop") ||
  (id===24 && ["Letter and colour","Shape and colour"].includes(mode));

export function raceOptions(source, colours) {
  if (!source || !supportsRace(source.game) || source.completed !== true || source.assessment || source.practice || !Number.isFinite(Date.parse(source.date)) ||
      !/^[\w-]{1,80}$/.test(source.id) || typeof source.id !== "string") return null;
  const {game,mode,variant="",trials} = source;
  if (!games[game-1].modes.includes(mode) || !Array.isArray(trials) || trials.length !== totalFor(game,mode)) return null;
  if (usesColour(game,mode) && colours !== undefined && !!source.colourCues !== colours) return null;
  if (!trials.every(t => t && Number.isInteger(t.level) && t.level>=1 && t.level<=7 &&
      typeof t.correct==="boolean" && (t.rt==null || (Number.isFinite(t.rt) && t.rt>=0)) &&
      (t.windowSeconds==null || (Number.isInteger(t.windowSeconds) && t.windowSeconds>0 && t.windowSeconds<=300)))) return null;
  const opt = {mode,variant,numberLevel:1,deadline:0,quick:true,ghost:source};
  if (game===22) {
    if (!/^[136]\/[048]$/.test(variant)) return null;
    if (mode==="Mixed" && !trials.every(t=>games[21].modes.slice(1).includes(t.condition))) return null;
    [opt.numberLevel,opt.deadline] = variant.split("/").map(Number);
  }
  if (game===33) {
    if (!topics.includes(variant)) return null;
    opt.topic = variant;
  }
  if (variant !== variantFor(game,opt)) return null;
  return opt;
}

export function raceSummary(trials) {
  const {median,sd} = metrics(trials);
  const correct = trials.filter(t=>t.correct);
  const timed = correct.filter(t=>Number.isFinite(t.rt));
  return {hits:correct.length,median,spread:timed.length>=3 ? sd : null};
}

export function compareRace(run, source) {
  if (!run?.ghostId || !source || run.ghostId!==source.id || run.id===source.id ||
      Date.parse(source.date)>Date.parse(run.date) || run.game!==source.game ||
      run.mode!==source.mode || (run.variant||"")!==(source.variant||"") ||
      !raceOptions(source,!!run.colourCues) || !raceOptions(run) ||
      !run.trials.every((t,i)=>t.level===source.trials[i].level)) return null;
  const player = raceSummary(run.trials), ghost = raceSummary(source.trials);
  const gap = player.hits - ghost.hits;
  const time = player.median===null || ghost.median===null ? null : ghost.median - player.median;
  const outcome = Math.sign(gap || time || 0);
  return {player,ghost,gap,time,outcome,source};
}

// Preserve the number of signals without exposing the old answer sequence.
export function signalSchedule(source, shuffle) {
  const flags = source.trials.map(t=>t.target);
  if (!flags.every(f=>typeof f==="boolean")) return;
  if (source.game===6) return shuffle(flags);
  if (source.game===3) {
    const extra = shuffle(flags.filter((_,i)=>i%5!==1));
    return flags.map((_,i)=>i%5===1 || extra.pop());
  }
}

// Locate the decisive lead change. On a tie, surface a concrete timed split
// without attributing the median result to any one response.
export function highlightRound(a,b) {
  let lead=0, turningPoint, previous, delta=0, quickest;
  for(let i=0;i<a.length;i++) {
    const x=a[i], y=b[i];
    const swing=Number(x.correct)-Number(y.correct);
    lead+=swing;
    if(swing && Math.sign(lead)===swing && Math.abs(lead)===1)
      turningPoint={round:i+1,label:lead>0?"You took the lead":"Ghost took the lead"};
    if(swing && !lead) previous={round:i+1,label:swing>0?"You drew level":"Ghost drew level"};
    if(x.correct && y.correct && Number.isFinite(x.rt) && Number.isFinite(y.rt) && y.rt-x.rt>delta) {
      delta=y.rt-x.rt;
      quickest={round:i+1,label:"Biggest time gain · "+delta+" ms"};
    }
  }
  return lead?turningPoint:previous||quickest;
}
