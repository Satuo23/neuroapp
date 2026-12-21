// ONE BODY • practice and online rooms use the same clock-driven rules.
// A seat (side) stays with its pilot. Rematches rotate the four robot parts.
// Cue and pick indexes are always PARTS, even after the pilots rotate.
export const roles = ['Left leg', 'Right leg', 'Arms', 'Visor'];
export const actions = [['Step', 'High step'], ['Step', 'High step'], ['Shield', 'Punch'], ['Scan', 'Zap']];
const tempo = [2100, 1850, 1600];
// A = arms, V = visor, B = both. Every beat also requires one foot.
const hazards = ['AVVAAVVB', 'ABVBAAVB', 'BAVBBVBB'];
const blank = () => [null, null, null, null];

export function lobby(humans) {
  return {
    phase:'lobby', match:0, beat:0, total:24, sector:0, since:0, deadline:0,
    players:roles.map((_, side) => ({role:side, bot:side >= humans, hits:0, misses:0, saves:0})),
    cue:blank(), picks:blank(), stability:100, combo:0, best:0, score:0,
    won:false, votes:[], last:null,
  };
}

export function start(now, match = 1, humans = 1, firstRole = 0) {
  const g = lobby(humans);
  for (const player of g.players) player.role = (player.role + firstRole) % 4;
  return {...g, phase:'countdown', match, since:now, deadline:now + 3000};
}

function openBeat(g, at) {
  g.phase = 'play';
  g.sector = Math.floor(g.beat / 8);
  g.since = at;
  g.deadline = at + tempo[g.sector];
  g.picks = blank();
  g.cue = blank();
  // Introduce each control with its simpler move before mixing the two.
  const choice = () => g.beat < 2 ? 0 : Math.floor(Math.random() * 2);
  const hazard = hazards[g.sector][g.beat % 8];
  g.cue[g.beat % 2] = choice();
  if (hazard !== 'V') g.cue[2] = choice();
  if (hazard !== 'A') g.cue[3] = choice();
}

export function move(g, side, {match, beat, choice}, now) {
  if (g.phase !== 'play' || g.match !== match || g.beat !== beat ||
      now < g.since || now >= g.deadline || !Number.isInteger(side)) return false;
  const pilot = g.players[side];
  if (!pilot || pilot.bot || g.picks[pilot.role] !== null) return false;
  const role = pilot.role;
  if (g.cue[role] === null ? choice !== 2 : choice !== 0 && choice !== 1) return false;
  g.picks[role] = choice;
  return true;
}

function settle(g, at) {
  let hits = 0, misses = 0;
  const guards = [];
  for (const pilot of g.players) {
    const role = pilot.role;
    if (g.cue[role] === null) {
      if (g.picks[role] === 2) guards.push(pilot);
      continue;
    }
    // A bot covers an absent pilot, but cannot undo an already locked choice.
    if (pilot.bot && g.picks[role] === null) g.picks[role] = g.cue[role];
    if (g.picks[role] === g.cue[role]) {
      pilot.hits++;
      hits++;
    } else {
      pilot.misses++;
      misses++;
    }
  }
  // A brace protects one miss. Rotate credit for spare braces so it never
  // depends on which player's connection reached the server first.
  const saves = Math.min(misses, guards.length);
  for (let i = 0; i < saves; i++) guards[(g.beat + i) % guards.length].saves++;
  const damage = 12 * misses - 6 * saves;
  const perfect = misses === 0;
  g.stability = Math.max(0, Math.min(100, g.stability + (perfect ? 4 : -damage)));
  g.combo = perfect ? g.combo + 1 : 0;
  g.best = Math.max(g.best, g.combo);
  g.score += 100 * hits + 25 * g.combo + 10 * guards.length;
  g.last = {beat:g.beat, cue:g.cue, picks:g.picks, perfect, at, damage, saves};
  if (!g.stability || g.beat === g.total - 1) {
    g.phase = 'end';
    g.won = g.stability > 0;
    g.since = at;
    return;
  }
  g.beat++;
  openBeat(g, at);
}

// Deadlines are absolute. A delayed poll cannot stretch one side's turn.
export function advance(g, now) {
  let changed = false;
  while ((g.phase === 'countdown' || g.phase === 'play') && now >= g.deadline) {
    if (g.phase === 'countdown') openBeat(g, g.deadline);
    else settle(g, g.deadline);
    changed = true;
  }
  return changed;
}
