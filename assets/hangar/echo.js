import { esc, settings } from "../modules/data.js";
import { icon } from "../modules/icons.js";
import { raceOptions, raceSummary } from "../modules/races.js";
import { raceButton, runTitle } from "../modules/race-view.js";

// A pilot is a pointer to a real raceable flight, never a synthetic score.
// Compare ordinary training only; a rematch follows another pilot's levels.
const pilots = [
  {name:"Origin", color:"#85e4ff", type:"First flight", info:"Revisit your first recorded run in this mode."},
  {name:"Recent", color:"#7cffe1", type:"Last flight", info:"Face your most recent run and try a new approach."},
  {name:"Prime", color:"#ffbf69", type:"Top score", info:"Most correct answers. A faster median breaks a tie when both runs have times."},
  {name:"Shadow", color:"#cca1ff", type:"Most misses", info:"Retry the run with the most mistakes."},
];

function beats(a,b) {
  if (a.hits !== b.hits) return a.hits > b.hits;
  return a.median !== null && b.median !== null && a.median < b.median;
}

// entries are deduplicated and ordered by career(). Keep at most four
// recordings per mode, regardless of the size of the account history.
export function echoCourses(entries, colours = settings.colours) {
  const courses = new Map();
  for (const {run} of entries) {
    if (!run || run.ghostId || run.tutorial || !raceOptions(run,colours)) continue;
    const key = JSON.stringify([run.game,run.mode,run.variant || ""]);
    const flight = {run,...raceSummary(run.trials)};
    const course = courses.get(key) || {count:0, slots:[flight,flight,flight,null]};
    const slots = course.slots;
    slots[1] = flight;
    if (beats(flight,slots[2])) slots[2] = flight;
    if (flight.hits < run.trials.length && (!slots[3] || flight.hits <= slots[3].hits)) slots[3] = flight;
    course.count++;
    courses.set(key,course);
  }
  return [...courses.values()].sort((a,b)=>Date.parse(b.slots[1].run.date) - Date.parse(a.slots[1].run.date));
}

// Reuse a single sculpted helmet shell. The four silhouettes use different
// crests, optics and faceplates, with a separate moving telemetry ring.
const mirror = shapes => shapes + '<g transform="translate(240 0) scale(-1 1)">' + shapes + '</g>';
const crests = [
  '<path d="M77 49Q120 17 163 49L144 36Q120 21 96 36Z"/><path fill="#060f1f" d="m113 26 7 17 7-17Z"/>',
  '<path d="M44 91 31 48 50 62 73 85ZM196 91l13-43-19 14-23 23Z"/><path d="M91 26 120 59 149 26 120 36Z"/>',
  '<path d="M65 52 54 13 92 40 120 8 148 40 186 13 175 52 120 66Z"/><path fill="#2e211b" d="M79 44 98 51 120 23 142 51 161 44 120 61Z"/>',
  '<path d="M44 70 60 28 89 5 80 49 120 65 160 49 151 5 180 28 196 70 157 66 120 84 83 66Z"/><path fill="#0a0920" d="m75 31 4 23 15 8-27-4Zm90 0-4 23-15 8 27-4Z"/>',
];
const visors = [
  "M64 89Q120 66 176 89L164 112 120 130 76 112Z",
  "M58 82 120 99 182 82 158 114 120 124 82 114Z",
  "M60 85 97 79 120 90 143 79 180 85 161 109 133 113 120 130 107 113 79 109Z",
  "M60 78 120 111 180 78 153 119 132 124 120 154 108 124 87 119Z",
];
const shellHalf = `
  <path fill="#060f1b" d="M120 22Q66 20 51 73L47 120 73 168 120 190Z"/>
  <path fill="url(#hec-metal)" d="M120 24Q68 21 53 73L57 96 66 68 107 60 120 77Z"/>
  <path fill="#18233a" d="M57 71 70 50 106 35 85 59 66 63Z"/>
  <path fill="currentColor" d="M58 70 71 48 101 33Q76 38 58 70Z"/>
  <path fill="url(#hec-metal)" d="M50 73 35 84 41 131 58 140 61 117 49 103Z"/>
  <path fill="#051121" d="M48 83 40 89 45 126 53 130Z"/>
  <path fill="currentColor" d="M44 89 46 108 48 105 47 88Z"/>
  <path fill="url(#hec-metal)" d="M59 103 78 123 113 139 120 161 119 187 90 172 61 141Z"/>
  <path fill="#09111f" d="M64 115 79 130 94 137 84 144 67 133Z"/>
  <path fill="currentColor" d="M68 123 85 136 83 139 69 131Z"/>
  <path fill="#0c1627" d="M86 151 99 138 112 147 120 158 120 178 100 168Z"/>
  <path fill="none" stroke="currentColor" opacity=".8" stroke-width="2" d="M95 150 110 161M100 146 114 157M97 157 108 165"/>
  <path fill="#72889a" d="M53 132 67 146 89 175 75 172Z"/>
  <path fill="currentColor" d="M58 135 69 154 92 177 72 152Z"/>
  <path fill="#1e3247" d="M70 171 49 160 14 184 1 225 120 236 120 199 103 190Z"/>
  <path fill="url(#hec-metal)" d="M58 166 35 169 14 184 2 221 38 203 72 200 102 210Z"/>
  <path fill="#050e1c" d="M22 184 49 172 97 208 40 195 13 209Z"/>
  <path fill="currentColor" d="M32 182 45 177 61 190 52 189Z"/>
  <path fill="#050f1d" d="M26 220 53 200 114 215 120 240 36 239Z"/>
  <path stroke="currentColor" fill="none" opacity=".72" d="M69 170 102 196 120 201M78 182 103 200 120 205M52 206 102 219 112 233"/>
`;
function portraits() {
  return `<svg aria-hidden="true" class="hec-defs" width="0" height="0"><defs>
    <linearGradient id="hec-metal" x1="0" y1="0" x2=".75" y2="1">
      <stop stop-color="#ecffff"/><stop offset=".18" stop-color="#748ba7"/><stop offset=".37" stop-color="#17253a"/>
      <stop offset=".4" stop-color="#8cabc5"/><stop offset=".63" stop-color="#263c56"/><stop offset="1" stop-color="#081022"/>
    </linearGradient>
    <linearGradient id="hec-obsidian" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#6c92b5"/><stop offset=".22" stop-color="#0c1930"/><stop offset=".65" stop-color="#010411"/><stop offset="1" stop-color="#233c59"/>
    </linearGradient>
    <g id="hec-shell">${mirror(shellHalf)}<path fill="url(#hec-obsidian)" d="M55 82Q120 45 185 82L176 105 159 122 120 140 81 122 64 105Z"/></g>
    ${pilots.map(({color},i)=>`<g id="hec-pilot-${i}" color="${color}" fill="currentColor">
      <use href="#hec-shell"/>${crests[i]}
      <path d="${visors[i]}" opacity=".3" stroke="currentColor" stroke-width="3"/>
      <path d="${visors[i]}" fill="none" stroke="currentColor" stroke-width="1.4"/>
      <path d="${visors[i]}" fill="none" stroke="currentColor" stroke-width="9" opacity=".14"/>
      ${i === 0 ? '<path d="M70 92Q120 72 170 92L160 97Q120 85 80 97Z" fill="#efffff"/>' :
        mirror(`<path d="M70 ${i===3?89:90} 111 ${i===3?112:103} 101 ${i===3?114:107} 80 102Z" fill="#fff"/>`)}
      <path fill="#fff" opacity=".7" d="M63 80 87 70 76 83Z"/>
      <path fill="#08101c" stroke="currentColor" d="M109 222 120 213 131 222 120 235Z"/>
    </g>`).join("")}
  </defs></svg>`;
}
const portrait = i => `<svg class="hec-face" aria-hidden="true" viewBox="0 0 240 240"><use href="#hec-pilot-${i}"/></svg>`;
function chamber(i) {
  return `<div class="hec-chamber" aria-hidden="true">
    <div class="hec-projection">
      <svg class="hec-rings" viewBox="0 0 320 320" fill="none" stroke="currentColor">
        <circle cx="160" cy="160" r="151" stroke-dasharray="1 7.18" stroke-width="6"/>
        <circle cx="160" cy="160" r="144" stroke-dasharray="31 12 59 80 100 20"/>
        <circle cx="160" cy="160" r="139" opacity=".35"/>
        <circle cx="160" cy="160" r="131" stroke-width="3" stroke-dasharray="10 55 22 100 37 50"/>
      </svg>
      ${portrait(i)}
    </div>
  </div>`;
}

const date = run => new Date(run.date).toLocaleDateString("en-AU",{month:"short",day:"numeric",year:"numeric"});
const colour = i => 'style="--hec-ink:'+pilots[i].color+'"';
function pilotCard(i,flight,active) {
  const pilot = pilots[i];
  return `<button class="hec-card" type="button" data-hec-pilot="${i}" ${colour(i)} aria-pressed="${i===active}">
    ${portrait(i)}
    <span><b>${pilot.name}</b><small>${pilot.type}</small></span>
    ${flight ? `<span class="hec-score">${flight.hits}/${flight.run.trials.length}</span>` : ""}
  </button>`;
}

function shadowReport({run,hits}) {
  const misses = run.trials.length - hits;
  let streak = 0, longest = 0;
  for (const t of run.trials) {
    streak = t.correct ? 0 : streak + 1;
    longest = Math.max(longest,streak);
  }
  if (misses===1) return "Only one miss in this run. Try for a clean flight.";
  if (misses===longest) return `All ${misses} misses came in a row. See if you can break the sequence.`;
  if (longest===1) return `You missed ${misses} rounds, with no two misses in a row.`;
  return `You missed ${misses} rounds. Your longest stretch was ${longest} misses in a row.`;
}

function detail(course,i) {
  const pilot = pilots[i], flight = course?.slots[i];
  let body;
  if (!flight) {
    const clean = !!course;
    body = `<div class="hec-label">${clean?"Clear record":"Pilot preview"}</div>
      <h2>${pilot.name}</h2>
      <p>${clean?"Every eligible run in this mode is perfect. Shadow appears only when there’s a mistake to revisit.":pilot.info}</p>
      <p>${clean?"Take on Prime to defend your top score.":"Finish ten launches in Lightspeed to record your first ghost."}</p>
      ${clean?raceButton(course.slots[2].run,"Race Prime"):`<a class="hec-launch" href="#/exercise/16">${icon("play")} Play Lightspeed</a>`}`;
  } else {
    const {run,hits,median} = flight;
    const levels = run.trials.map(t=>t.level), low = Math.min(...levels), high = Math.max(...levels);
    body = `<div class="hec-label">${pilot.type} · ${date(run)}</div>
      <h2>${pilot.name}</h2>
      <p>${i===3 ? shadowReport(flight) : pilot.info}</p>
      <div class="hec-stats">
        <div><b>${hits}/${run.trials.length}</b><small>Correct</small></div>
        <div><b>${median==null?"—":median+" ms"}</b><small>Median hit</small></div>
        <div><b>${low===high?low:low+"–"+high}</b><small>${low===high?"Level":"Levels"}</small></div>
      </div>
      <div class="hec-actions">${raceButton(run,"Race "+pilot.name)}<a href="#/result/${esc(run.id)}">View run ${icon("up",16)}</a></div>`;
  }
  return `<div class="hec-hero" ${colour(i)}>${chamber(i)}<div class="hec-bio">${body}</div></div>`;
}

// Merge roles pointing at one recording. The slider replays the cumulative
// number correct in each flight, never the original answers or stimuli.
function replayLanes(course) {
  const lanes = new Map();
  course.slots.forEach((flight,i)=>{
    if (!flight) return;
    const {run} = flight;
    if (lanes.has(run.id)) {
      lanes.get(run.id).roles.push(pilots[i].name);
      return;
    }
    let hits = 0;
    lanes.set(run.id,{i, roles:[pilots[i].name], run,
      steps:run.trials.map(t=>hits+=Number(t.correct))});
  });
  return [...lanes.values()];
}
function roundLanes(lanes,round) {
  return lanes.map(({i,roles,steps,run})=>{
    const trial = run.trials[round-1], count = steps[round-1];
    return `<div class="hec-lane" ${colour(i)}>
      <strong>${roles.join(" · ")}</strong>
      <div class="hec-track"><i style="width:${100*count/steps.length}%"></i></div>
      <b>${count}/${round}</b><span>Lv ${trial.level} · ${trial.correct?"Hit":"Miss"}</span>
    </div>`;
  }).join("");
}
function compare(course) {
  if (!course) return "";
  const lanes = replayLanes(course), total = lanes[0].steps.length;
  const mismatch = lanes.some(l=>l.run.trials.some((t,i)=>t.level!==lanes[0].run.trials[i].level));
  const note = mismatch ? "Levels differ between runs. Compare each flight on its own terms." :
    lanes.length>1 ? "All flights followed the same levels. The bars show correct answers so far." :
    "These roles share a flight. Train again in the same mode to compare runs.";
  return `<section class="hec-replay" aria-label="Flight comparison">
    <div><h2>${lanes.length>1?"Compare flights":"Flight playback"}</h2><output data-hec-count>Round ${total} / ${total}</output></div>
    <p>${note}</p>
    <div data-hec-lanes aria-live="polite">${roundLanes(lanes,total)}</div>
    <input aria-label="Review by round" type="range" min="1" max="${total}" value="${total}" data-hec-scrub>
  </section>`;
}
function lowerDeck(course) {
  return `<div class="hec-cards" role="group" aria-label="Select a pilot">${pilots.map((_,i)=>pilotCard(i,course?.slots[i],0)).join("")}</div>
    ${course?`<p class="hec-note">Most correct wins. A faster median breaks a tie. Each race repeats the selected pilot’s levels.</p>${compare(course)}`:""}`;
}
export function echoView(model) {
  const courses = echoCourses(model.entries);
  return `<section class="hec-wrap" aria-label="Echo Fleet">${portraits()}
    <div class="hec-head">
      <div><h1>Echo Fleet</h1><p>${courses.length?"Race a recording of your own training.":"Select a pilot to see how your flights become ghosts."}</p></div>
      ${courses.length?`<label>Game and mode<select data-hec-course>${courses.map(({slots,count},i)=>`<option value="${i}">${esc(runTitle(slots[0].run))} (${count})</option>`).join("")}</select></label>`:""}
    </div>
    <div data-hec-detail aria-live="polite">${detail(courses[0],0)}</div>
    <div data-hec-deck>${lowerDeck(courses[0])}</div>
  </section>`;
}
export function connectEcho(container,model) {
  const root = container.querySelector(".hec-wrap");
  if (!root) return ()=>{};
  const courses = echoCourses(model.entries);
  let course = courses[0], lanes = course && replayLanes(course);
  const panel = root.querySelector("[data-hec-detail]");
  function choose(event) {
    const item = event.target.closest("[data-hec-pilot]");
    if (!item || item.getAttribute("aria-pressed")==="true") return;
    for (const button of root.querySelectorAll("[data-hec-pilot]")) button.setAttribute("aria-pressed",String(button===item));
    panel.innerHTML = detail(course,Number(item.dataset.hecPilot));
  }
  function change(event) {
    if (!event.target.matches("[data-hec-course]")) return;
    course = courses[Number(event.target.value)];
    lanes = replayLanes(course);
    panel.innerHTML = detail(course,0);
    root.querySelector("[data-hec-deck]").innerHTML = lowerDeck(course);
  }
  function scrub(event) {
    if (!event.target.matches("[data-hec-scrub]")) return;
    const round = Number(event.target.value);
    root.querySelector("[data-hec-count]").textContent = "Round "+round+" / "+event.target.max;
    root.querySelector("[data-hec-lanes]").innerHTML = roundLanes(lanes,round);
  }
  root.addEventListener("click",choose);
  root.addEventListener("change",change);
  root.addEventListener("input",scrub);
  return ()=>{
    root.removeEventListener("click",choose);
    root.removeEventListener("change",change);
    root.removeEventListener("input",scrub);
  };
}
