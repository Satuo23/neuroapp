import { activeGames } from "../modules/data.js";
import { canPlay } from "../modules/membership.js";

// The ship model and the reactor share this order. Within each system the
// first playable unfinished game is the suggested way to recover a fragment.
const systems = [
  ["Thrusters",  "#ffb562", [16, 17, 19, 21, 24, 26]],
  ["Core",       "#6ef4cf", [40, 11, 3, 8, 9, 10, 22]],
  ["Navigation", "#66ccff", [28, 5, 6, 13, 42]],
  ["Memory",     "#bf9aff", [7, 18, 20, 23, 25, 14, 41]],
  ["Shields",    "#ff8186", [4, 1, 2, 12, 15, 27]],
  ["Comms",      "#f5e477", [29, 30, 31, 32, 33, 34, 36, 38, 39, 35, 37]],
];
const milestones = [1, 5, 15];
const systemOf = new Map(systems.flatMap(([, , ids], i) => ids.map(id => [id, i])));
const active = new Set(activeGames.map(g => g.id));

// career(history()) already deduplicates, orders and filters the saved runs.
// Retired exercises can still light the reactor. Only playable games have
// Omega fragments, so a new pilot can collect the entire set.
export function deriveHangar(player) {
  const counts = systems.map(() => 0);
  const played = new Set();
  const entries = [];
  for (const run of player?.runs ?? []) {
    const game = run.game;
    const system = systemOf.get(game);
    if (system === undefined || run.tutorial || run.assessment || run.practice ||
        run.completed === false || !run.trials?.length) continue;
    counts[system]++;
    played.add(game);
    entries.push({run, game, system});
  }
  const upgrades = systems.map(([name, color, ids], index) => {
    const games = ids.filter(id => active.has(id));
    // Access affects recommendations only. Keep the full history and fragment map.
    const playable = games.filter(canPlay);
    const count = counts[index];
    const level = milestones.filter(goal => count >= goal).length;
    return {
      name, color, games, count, level, next: milestones[level] ?? null,
      game: playable.find(id => !played.has(id)) ?? playable[0],
    };
  });
  const parts = activeGames.map(({id, name}) => ({
    game: id, name, system: systemOf.get(id), found: played.has(id),
  }));
  const found = parts.filter(part => part.found).length;
  const total = parts.length;
  return {
    systems: upgrades, levels: upgrades.map(s => s.level), entries,
    found, total, unlocked: found === total, parts,
  };
}
