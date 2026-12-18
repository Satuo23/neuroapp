import { planets, sectorIndex } from "../modules/campaign.js";
import { engines, ships } from "../modules/fleet.js";
import { icon } from "../modules/icons.js";

const pad = number => String(number).padStart(2, "0");
const stripes = '<i class="ls-stripes" aria-hidden="true"></i>';
const sectors = ["cloud", "canyon", "orbit"];

export function briefing() {
  return `<a class="backlink" href="#/lab/speed">${icon("back",15)} Processing Speed</a>
    <header class="ls-poster">
      <div class="ls-copy">
        <div class="ls-eyebrow">${stripes} Reaction time</div>
        <h1>Light<span>speed</span></h1>
        <p id="ls-help"></p>
        <label class="ls-switch"><span>Signal</span>
          <select id="mode" aria-label="Signal mode"><option>Visual</option><option>Auditory</option></select>
        </label>
        <div class="entry-play">
          <button class="btn primary" data-quick data-start="16">${icon("play",18)} Play</button>
          <button class="btn secondary" data-start="16">Tutorial &amp; practice</button>
        </div>
      </div>
      <div class="ls-route" aria-label="Flight path">
        ${planets.map((name,i)=>`<div style="--sector:url(./sector-${i}.webp)">
          <b>${name}</b><small>Gates ${["01–04","05–07","08–10"][i]}</small>
        </div>`).join("")}
      </div>
    </header>`;
}

const shipArt = model => `./assets/raceway/racer-${model}.webp`;
export function connectBriefing(root, ship) {
  // The course thumbnails already warm the backgrounds. Fetch just the equipped racer.
  const racerImage = new Image();
  racerImage.src = shipArt(ship);
  const mode = root.querySelector("#mode");
  const update = () => {
    root.querySelector("#ls-help").textContent = mode.value === "Auditory"
      ? "Wait for the tone, then tap or press Space. Two clean launches earn a seal on each planet."
      : "When HOLD changes to LAUNCH, tap or press Space. Two clean launches earn a seal on each planet.";
  };
  mode.addEventListener("change", update);
  update();
}

// The two thrusters are aligned with the sockets on each ship's rear view.
const sockets = [[69,13.4],[69,13.5],[67.5,13.4],[66,12.6],[66,13.3],[65.5,13]];
function racer(ship, engine, role) {
  const model = Number.isInteger(ship) && ships[ship] ? ship : 0;
  const [height, offset] = sockets[model];
  const colour = (Number.isInteger(engine) && engines[engine] || engines[0]).color;
  return `<span class="ls-racer ${role}" data-ship="${model}" aria-hidden="true"
    style="--jet:${colour};--socket:${height}%;--offset:${offset}%">
    <img alt="" width="627" height="418" src="${shipArt(model)}">
    <i class="ls-jet"></i><i class="ls-jet"></i>
  </span>`;
}

// Keep the HUD independent of the moving gate. Its text never travels with the scenery.
const gate = `<svg class="ls-hoop" viewBox="-200 -200 400 400" aria-hidden="true">
  <defs>
    <linearGradient id="ls-alloy" x1="0" y1="0" x2=".3" y2="1">
      <stop stop-color="#f8fcff"/><stop offset=".13" stop-color="#698499"/>
      <stop offset=".32" stop-color="#263b54"/><stop offset=".55" stop-color="#9eb5c8"/>
      <stop offset=".65" stop-color="#19283e"/><stop offset=".9" stop-color="#334962"/><stop offset="1" stop-color="#d6e0ef"/>
    </linearGradient>
    <g id="ls-segment">
      <path d="M-63-178L-54-182Q0-198 54-182L63-178L57-165Q0-183-57-165Z"
        fill="url(#ls-alloy)" stroke="#0a1525" stroke-width="2"/>
      <path d="M-49-179Q0-192 49-179L44-174Q0-184-44-174Z" fill="#0a1728"/>
      <path d="M-40-179Q0-188 40-179" stroke="currentColor" stroke-width="3" fill="none"/>
      <path d="M-9-193H9L12-184L7-175H-7L-12-184Z" stroke="#9fadb7" fill="#152338"/>
      <path d="M-3-190H3V-179H-3Z" fill="currentColor"/>
    </g>
  </defs>
  <g fill="none">
    <circle r="166" stroke="#08111c" stroke-width="25"/>
    <circle r="176" stroke="url(#ls-alloy)" stroke-width="4"/>
    <circle r="169" stroke="#91a5b3" stroke-width="6" stroke-dasharray="1 5" pathLength="1080"/>
    <circle r="162" stroke="currentColor" stroke-width="5" pathLength="360" stroke-dasharray="27 3"/>
    <circle r="158" stroke="#e7faff" stroke-width="1.3"/>
    <circle r="153" stroke="url(#ls-alloy)" stroke-width="5"/>
    <circle r="149" stroke="currentColor" stroke-width="2"/>
    <circle r="138" stroke="currentColor" stroke-width="7" pathLength="360" stroke-dasharray=".55 2.45" opacity=".87"/>
    <circle r="130" stroke="currentColor" pathLength="360" stroke-dasharray="40 5" opacity=".6"/>
  </g>
  ${Array.from({length:8},(_,i)=>`<use href="#ls-segment" transform="rotate(${i*45})"/>`).join("")}
</svg>`;

export function launchBay({index,total,memory,opt,mode}) {
  const planet = sectorIndex(index);
  const splits = memory.flightSplits || [];
  const track = Array.from({length:total}, (_,i) =>
    `<i class="${i === index ? "current" : splits[i]?.state || "pending"}"></i>`).join("");
  const wait = mode === "Auditory" ? "the tone" : "Launch";
  return `<button type="button" class="race-stage" data-sector="${sectors[planet]}" data-flight="waiting"
      aria-label="Gate ${index+1} on ${planets[planet]}. Wait for ${wait}, then tap.">
    <img class="ls-world" alt="" src="./assets/raceway/sector-${planet}.webp">
    <span class="ls-shade"></span>
    <span class="ls-trails" aria-hidden="true"></span>
    <span class="ls-gate">
      <span class="ls-glass"></span>${gate}
      <span class="flight-readout" aria-live="polite"><i></i><b>Hold</b><i></i></span>
    </span>
    ${racer(opt.ship,opt.engine,"ls-player")}
    ${opt.ghost ? racer(opt.ghost.ship,opt.ghost.engine,"ls-ghost") : ""}
    <span class="ls-progress">
      <span>${planets[planet]} <small>Gate ${pad(index+1)} / ${pad(total)}</small></span>
      <span class="race-track" aria-hidden="true">${track}</span>
    </span>
  </button>`;
}

export function flightScreen(session, trial, stats) {
  const {practice,opt} = session;
  const mode = practice ? "Practice" : opt.assessment ? "Assessment" : opt.ghost ? "Ghost race" : opt.mode;
  return `<section class="ls-flight" data-game="16" aria-label="Lightspeed">
    <div class="ls-tools">
      <a href="#/home" data-session-home aria-label="Home">${stripes}<b>Lightspeed</b></a>
      <span>${mode}</span>
      <button data-pause aria-label="Pause"><i></i><span>Pause</span></button>
      <button data-session-exit aria-label="End session">${icon("close",18)}</button>
    </div>
    <div class="ls-play">
      <div id="stim">${trial.stim}</div>
      <div id="responses" hidden>
        <button class="ls-control" data-choice="0">
          <span id="prompt">${trial.prompt}</span><kbd>Space</kbd>
        </button>
      </div>
      <div class="trialtime"></div>
    </div>
    <div class="round-footer">${stats}</div>
  </section>`;
}

export function flightStats({trials,opt,level,practice}) {
  if (practice || opt.assessment) return "";
  const last = trials.findLast(t => t.correct);
  const hits = trials.filter(t => t.correct).length;
  const streak = globalThis.NeuroforgeProgress.chain(trials).current;
  const past = opt.ghost?.trials.slice(0,trials.length);
  const split = t => !t ? "—" : !t.correct ? "Miss" : Number.isFinite(t.rt) ? t.rt : "—";
  const stat = (title,value) => `<span><small>${title}</small><b>${value}</b></span>`;
  return `<div class="ls-stats${past ? " ls-duel" : ""}">
    ${stat(past ? "You" : "Clean", pad(hits))}
    ${past ? stat("Ghost", pad(past.filter(t => t.correct).length)) : stat("Streak",pad(streak))}
    ${past ? stat("Last · ms", `${split(trials.at(-1))} / ${split(past.at(-1))}`)
      : stat("Last clean",last ? last.rt+" ms" : "—")}
    ${stat("Level",pad(level))}
  </div>`;
}

export function signalFlight(stage) {
  stage.dataset.flight = "signal";
  stage.setAttribute("aria-label", "Launch now");
  stage.querySelector(".flight-readout b").textContent = "Launch";
}
export function flightResult(stim,record,memory,ghost) {
  const stage = stim.querySelector(".race-stage");
  const splits = memory.flightSplits || (memory.flightSplits = []);
  const previous = splits.filter(s=>s.state==="clean").at(-1);
  const state = record.correct ? "clean" : record.note === "Missed signal" ? "missed" : "early";
  splits.push({state, rt: record.rt});
  stage.disabled = true;
  stage.dataset.flight = record.correct ? "launched" : state;
  stage.querySelector(".race-track .current").className = state;
  stage.querySelector(".flight-readout b").textContent = record.correct ? record.rt+" ms" : state==="early" ? "Early" : "Missed";
  if(ghost && !record.correct && ghost.correct)stage.dataset.chase="missed";
  if (!record.correct) return state==="early" ? "Early launch · wait for the signal" : "Missed gate · launch before the window closes";
  if(ghost) {
    if(ghost.correct && !Number.isFinite(ghost.rt))return "Clean launch · Ghost time unavailable";
    if(!ghost.correct)return "Clean launch · Ghost missed";
    const gap=ghost.rt-record.rt;
    stage.style.setProperty("--split",Math.min(280,Math.abs(gap))+"ms");
    stage.dataset.chase=gap>0?"ahead":gap===0?"even":"behind";
    return gap===0?"Dead heat":Math.abs(gap)+" ms "+(gap>0?"ahead of":"behind")+" ghost";
  }
  if (!previous) return "Clean launch · "+record.rt+" ms";
  const delta = record.rt-previous.rt;
  return delta===0 ? "Matched your last clean launch" : Math.abs(delta)+" ms "+(delta<0?"faster":"slower")+" than your last clean launch";
}
