import { tone } from "../modules/sound.js";
import { settings } from "../modules/data.js";

const directions = ["West", "East"];
const freight = ["Sun", "Moon"];
const bit = rng => Number(rng() >= .5);
const route = (sunPort, load) => sunPort ^ load;

// A route lasts two to five flights. Each change gets a fresh probe. Clouds
// are only possible on stable legs, and the latest proven route is available.
function itinerary(count, practice, rng) {
  let sunPort = bit(rng);
  let turn = practice ? 2 : 2 + Math.floor(4 * rng());
  let previous, lastCloud = -1;
  const legs = [];
  for (let i = 0; i < count; i++) {
    const flipped = i === turn;
    if (flipped) {
      sunPort ^= 1;
      turn += 2 + Math.floor(4 * rng());
    }
    const load = bit(rng);
    const testLoad = !i ? load : i === 1 ? load ^ 1 : bit(rng);
    const docked = i < 2 || (practice ? i !== 2 : bit(rng) === 1);
    const testPort = route(sunPort, testLoad) ^ Number(!docked);
    const cloud = !practice && !flipped && i >= 3 &&
      !previous.cloud && (i - lastCloud >= 5 || rng() < .23);
    if (cloud) lastCloud = i;
    const leg = {load, testPort, testLoad, docked, flipped, cloud, sunPort};
    legs.push(leg);
    previous = leg;
  }
  return legs;
}

export function trial(c, rng = Math.random) {
  const legs = c.memory.ferryPlan ??= itinerary(c.total || (c.practice ? 3 : 16), c.practice, rng);
  const leg = legs[c.index], {load, testLoad, testPort, docked, flipped, cloud, sunPort} = leg;
  const answer = route(sunPort, load);
  const useful = cloud ? legs[c.index - 1].load : testLoad;
  const proven = directions[route(sunPort, useful)];
  const evidence = cloud ? 'Routes held through the clouds. ' :
    docked ? '' : freight[testLoad] + ' was turned away from ' + directions[testPort] + '. ';
  const explanation = (flipped ? 'Routes swapped. ' : '') + evidence +
    freight[useful] + ' docks at ' + proven + '. ' +
    freight[useful ^ 1] + ' docks at ' + directions[route(sunPort, useful ^ 1)] + '.';
  const test = cloud ? 'Cloud crossing · routes unchanged' :
    freight[testLoad] + ' at ' + directions[testPort] + ' · ' + (docked ? 'docked' : 'turned away');
  const question = test + '. Where does ' + freight[load] + ' dock?';
  return {
    prompt: 'Deliver the ' + freight[load] + ' cargo',
    hint: cloud ? 'The routes are unchanged. Recall the previous delivery or open the log.' :
      'Sun and Moon dock on opposite sides. If a test fails, its cargo must go to the other side.',
    condition: !c.index ? 'Launch' : flipped ? 'Reversal' : 'Hold',
    target: freight[load], ruleType: cloud ? 'Recall' : docked ? 'Docked' : 'Turned away',
    question, recap: question + ' ' + explanation,
    answer, explanation, choices: directions.map(d => d + ' harbour'),
    manualContinue: true, leg, previous: legs[c.index - 1]
  };
}

const crest = cargo => '<svg aria-hidden="true" viewBox="0 0 40 40" class="sf-glyph">' +
  (cargo ? '<path fill="#d9f4ff" d="M26 3A18 18 0 1 0 37 26Q26 32 18 22T26 3Z"/><path fill="#f8db88" d="M31 6l2 6 5 2-5 2-2 6-2-6-5-2 5-2Z"/>' :
    '<g stroke="#ffcf62" stroke-width="3" stroke-linecap="round"><path d="M20 2v5m0 26v5M2 20h5m26 0h5M7 7l4 4m18 18 4 4M7 33l4-4m18-18 4-4"/><circle cx="20" cy="20" r="8" fill="#ffdf7d"/></g>') + '</svg>';
const stamp = success => '<svg aria-hidden="true" class="sf-stamp" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="currentColor"/><path d="' +
  (success ? 'M6 12l4 4 8-8' : 'M8 8l8 8M8 16l8-8') + '" fill="none" stroke="#021426" stroke-width="3" stroke-linecap="round"/></svg>';
const airship = '<span class="sf-ship"></span>';
const hills = '<span class="sf-isle"></span>';

export function hero() {
  return '<div aria-hidden="true" class="sf-hero' + (settings.motion ? ' sf-still' : '') +
    '">' + hills + airship + '</div>';
}
function dispatch(t) {
  const {testLoad, testPort, docked, cloud} = t.leg;
  if (cloud) {
    const {sunPort, load} = t.previous;
    const log = freight[load] + ' → ' + directions[route(sunPort, load)];
    return '<div class="sf-log sf-fog"><span>Routes unchanged</span>' +
      '<button type="button" data-sf-log>Last route</button><span data-sf-entry hidden>' + log + '</span></div>';
  }
  return '<div class="sf-log"><small>Test flight</small><div class="sf-readout">' +
    '<span>' + crest(testLoad) + freight[testLoad] + '</span><b aria-hidden="true">→</b><span>' + directions[testPort] +
    '</span><strong class="' + (docked ? 'sf-ok' : 'sf-no') + '">' + stamp(docked) +
    (docked ? 'Docked' : 'Failed') + '</strong></div></div>';
}
function port(t, side) {
  return '<button type="button" class="sf-port sf-p' + side + '" data-choice="' + side +
    '" aria-label="' + t.choices[side] + '" aria-keyshortcuts="' + (side + 1) + '">' +
    hills + '<span class="sf-tag"><span class="sf-key">' + (side + 1) + '</span>' + directions[side] + '</span></button>';
}
export function board(s, t) {
  const {load, cloud} = t.leg;
  return '<div class="sf-board sf-season-' + Math.floor(s.index / 4) +
    (cloud ? ' sf-cloudy' : '') + (settings.motion ? ' sf-still' : '') + '">' +
    dispatch(t) +
    '<div class="sf-sky"><svg aria-hidden="true" class="sf-lanes" viewBox="0 0 100 100" preserveAspectRatio="none">' +
    '<path d="M50 42 Q35 6 17 53"/><path d="M50 42 Q65 6 83 53"/></svg>' +
    '<div class="sf-ferry">' + airship + '</div>' +
    '<div class="sf-load">' + crest(load) + freight[load] + '</div>' +
    port(t,0) + port(t,1) + '</div></div>';
}
export function setup(v, t, s) {
  if (t.leg.cloud) {
    const log = v.area.querySelector('[data-sf-log]');
    log.onclick = () => {
      if (!v.alive()) return;
      v.area.querySelector('[data-sf-entry]').hidden = false;
      log.hidden = true;
    };
  }
  v.ready();
}
export function feedback(area, t, rec, s) {
  const chosen = t.choices.indexOf(rec.choice);
  const board = area.querySelector('.sf-board');
  board.classList.add('sf-land', 'sf-to' + t.answer);
  const ports = board.querySelectorAll('.sf-port');
  ports.forEach((node,i) => {
    node.disabled = true;
    if (i !== chosen && i !== t.answer) return;
    const tag = node.querySelector('.sf-tag');
    tag.classList.add(i === t.answer ? 'sf-ok' : 'sf-no');
    tag.innerHTML = stamp(i === t.answer) + directions[i];
  });
  const log = board.querySelector('[data-sf-log]');
  if (log) {
    log.hidden = true;
    board.querySelector('[data-sf-entry]').hidden = false;
  }
  if (s.opt?.assessment || !settings.effects) return;
  const pan = (chosen === -1 ? t.answer : chosen) ? .42 : -.42;
  const gain = .17 * settings.effects / 100;
  tone(rec.correct ? 392 : 330, .16, pan, 'sine', 0, gain);
  tone(rec.correct ? 587 : 220, .26, pan, 'sine', .14, gain);
}
