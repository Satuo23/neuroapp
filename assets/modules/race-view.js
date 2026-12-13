import { esc,games,settings } from "./data.js";
import { icon } from "./icons.js";
import { highlightRound, raceOptions, raceSummary } from "./races.js";

function ship(ghost) {
  return `<svg class="pace-ship" viewBox="0 0 100 48" fill="currentColor" aria-hidden="true">
    <path opacity=".4" d="M0 24 40 18v12Z"/><path fill="#fff" d="m12 24 27-3v6Z"/>
    <path stroke="currentColor" stroke-width="1.8" fill="${ghost?"#291e50":"#102d43"}" d="m25 4 34 7 36 13-36 13-34 7 12-13-8-7 8-7Z"/>
    <path opacity=".75" d="M26 5 88 24 38 16ZM26 43 88 24 38 32Z"/>
    <path d="m34 24 12-7 44 7-44 7Z"/><path fill="#fff" d="M44 17 91 24 48 22Z"/>
    <path fill="#10243b" d="m50 24 8-3 15 3-15 3Z"/><path fill="#fff" d="m37 18 4 4-3 2 3 2-4 4-6-6Z"/>
  </svg>`;
}

const ms=t=>t==null?"—":t+" ms";
const raceDate=s=>new Date(s.date).toLocaleDateString("en-US",{month:"short",day:"numeric"});
export function raceButton(s,label="Race your ghost") {
  return `<button type="button" class="pace-button" data-race="${esc(s.id)}">${ship(true)}${label}</button>`;
}
function lane(ghost,score,total) {
  return `<div class="pace-lane ${ghost?"pace-ghost":"pace-you"}">
    <b>${ghost?"Ghost":"You"}</b>
    <div class="pace-track" aria-hidden="true"><div style="width:${100*score/total}%">${ship(ghost)}</div></div>
    <strong>${score}/${total}</strong>
  </div>`;
}
function split(t) {
  if(!t) return "Ready";
  if(!t.correct) return "Miss";
  return t.rt==null ? "Held" : ms(t.rt);
}
const hits=trials=>trials.reduce((total,t)=>total+Number(t.correct),0);

// Only already-settled rounds are visible. No future cues or moving targets in play.
export function ghostHud({trials,opt,level,total}) {
  const n=trials.length, past=opt.ghost.trials.slice(0,n);
  return `<div class="pace-hud"><div class="pace-split">
    <b>Ghost race</b><span>Level ${level}</span>
    <small>${n?"Last · "+split(trials.at(-1))+" / "+split(past.at(-1)):"Most correct wins"}</small>
    </div><div>${lane(false,hits(trials),total)}${lane(true,hits(past),total)}</div></div>`;
}

export function challenge(s) {
  const summary=raceSummary(s.trials);
  return `<div class="pace-callout">
    <div><b>Beat your ghost</b><p>${esc(s.mode)} · ${summary.hits}/${s.trials.length} correct${summary.median==null?"":" · "+ms(summary.median)+" median"}</p>
    <small>Same levels. Most correct wins. Faster median breaks a tie.</small></div>
    ${raceButton(s)}</div>`;
}

export function raceChoices(runs) {
  const byMode=new Map();
  for (const run of runs) {
    if (raceOptions(run,settings.colours)) byMode.set(JSON.stringify([run.game,run.mode,run.variant]),run);
  }
  return [...byMode.values()].sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
}

export function runTitle(s) {
  const variant=s.game===22 && typeof s.variant==="string" ? " · "+s.variant.split("/").map((x,i)=>i===0?({1:"Foundation",3:"Intermediate",6:"Advanced"})[x]:x==="0"?"Untimed":x+"s").join(" · ") : s.game===33 && s.variant?" · "+s.variant:"";
  return games[s.game-1].name+" · "+s.mode+variant;
}

export function raceDock(runs) {
  const options=raceChoices(runs);
  return `<section class="pilot-panel pace-dock">
    <div class="pilot-kicker">${icon("bolt",14)} Time trials</div><h2>Beat your ghost</h2>
    ${options.length?
    `<label>Previous run<select data-pace-select>${options.map((s,i)=>{
      return `<option value="${i}">${esc(runTitle(s))}</option>`;
    }).join("")}</select></label><div data-pace-target>${dockTarget(options[0])}</div>`:
    `<p>Set your first time in Lightspeed. Finish ten launches to unlock your own opponent.</p>
      <a href="#/exercise/16" class="pace-button">${ship(false)} Play Lightspeed</a>`}
    <small>Replay the same difficulty sequence. Get more correct, or match your score with a faster median.</small></section>`;
}

function dockTarget(s) {
  const summary=raceSummary(s.trials);
  return `<p>${raceDate(s)} · ${summary.hits}/${s.trials.length} correct${summary.median!==null?" · "+ms(summary.median)+" median":""}</p>${raceButton(s)}`;
}

export function connectDock(root,runs) {
  const select=root.querySelector("[data-pace-select]");
  if(!select)return;
  const choices=raceChoices(runs);
  select.onchange=()=>{root.querySelector("[data-pace-target]").innerHTML=dockTarget(choices[+select.value]);};
}

function verdict(race) {
  return race.outcome>0?"You beat your ghost":race.outcome<0?"Ghost wins":"Dead heat";
}
function difference(race) {
  const {gap,time}=race;
  if(gap) return Math.abs(gap)+" "+(gap>0?"more":"fewer")+" correct than your ghost";
  if(time) return "Same score · "+ms(Math.abs(time))+(time>0?" faster":" slower")+" on median";
  return time===null?"Equal scores · no comparable times":"Identical scores and median times";
}

export function raceReport(s,race) {
  if(!race)return '<p class="note">The original ghost is unavailable. Your results are saved below.</p>';
  const {source,player,ghost}=race;
  const total=s.trials.length;
  const moment=highlightRound(s.trials,source.trials);
  const fastest = player.median!==null && ghost.median!==null && player.median<ghost.median;
  const compare=(title,a,b,better)=>`<div><span>${title}</span><b class="${better?"pace-good":""}">${a}</b><span>${b}</span></div>`;
  return `<section class="pilot-panel pace-report">
    <div class="pilot-kicker">Ghost race · ${esc(s.mode)} · vs ${raceDate(source)}</div>
    <h2>${verdict(race)}</h2><p>${difference(race)}</p>
    <div class="pace-playback">
      ${lane(false,player.hits,total)}${lane(true,ghost.hits,total)}
      <div class="pace-step"><strong data-step>Finish</strong><span data-split></span></div>
      <div class="pace-scrub"><button type="button" data-replay>Replay</button>
      <input type="range" min="0" max="${total}" value="${total}" aria-label="Review race by round"></div>
    </div>
    ${moment?`<button type="button" class="pace-highlight" data-moment="${moment.round}">${icon("bolt",14)} ${moment.label}<b>Round ${moment.round} ${icon("chev",14)}</b></button>`:""}
    <div class="pace-table">
      ${compare("Results","You","Ghost")}
      ${compare("Correct",player.hits+"/"+total,ghost.hits+"/"+total,race.gap>0)}
      ${compare("Median time",ms(player.median),ms(ghost.median),fastest)}
      ${compare("Time spread",ms(player.spread),ms(ghost.spread),player.spread!==null&&ghost.spread!==null&&player.spread<ghost.spread)}
    </div>
    <small>Times use correct responses. A lower spread means steadier timing. It shows standard deviation for at least three timed hits.</small>
    <div class="pace-repeat">${raceButton(source,"Rematch")}${raceButton(s,"Race this run")}</div>
  </section>`;
}

export function connectReplay(root,s,race) {
  const scene=root.querySelector(".pace-playback");
  if(!scene || !race)return;
  const slider=scene.querySelector("input"), play=scene.querySelector("button");
  const total=s.trials.length, runs=[s.trials,race.source.trials];
  const lanes=scene.querySelectorAll(".pace-lane");
  let timer;
  function seek(n) {
    slider.value=n;
    lanes.forEach((item,i)=>{
      const score=hits(runs[i].slice(0,n));
      item.querySelector("strong").textContent=score+"/"+total;
      item.querySelector(".pace-track div").style.width=(100*score/total)+"%";
    });
    scene.querySelector("[data-step]").textContent=n?"Round "+n+" / "+total:"Start";
    const detail=n?"You · "+split(runs[0][n-1])+"   Ghost · "+split(runs[1][n-1]):"Race ready";
    scene.querySelector("[data-split]").textContent=detail;
    slider.setAttribute("aria-valuetext",n+" of "+total+". "+detail);
  }
  function stop() {
    clearInterval(timer);timer=null;
    play.textContent=+slider.value===total?"Replay":"Play";
  }
  const jump=root.querySelector("[data-moment]");
  if(jump)jump.onclick=()=>{
    seek(+jump.dataset.moment);
    stop();
    slider.focus({preventScroll:true});
    scene.scrollIntoView({block:"nearest"});
  };
  slider.oninput=()=>{seek(+slider.value);stop();};
  play.onclick=()=>{
    if(timer)return stop();
    if(+slider.value===total)seek(0);
    play.textContent="Pause";
    timer=setInterval(()=>{
      if(!scene.isConnected || document.hidden)return stop();
      seek(+slider.value+1);
      if(+slider.value===total)stop();
    }, total>30?400:760);
  };
  seek(total);
}

export function raceHistory(records) {
  if(!records.length)return "";
  const recent=records.slice(-5).reverse();
  const wins=records.filter(x=>x.race.outcome===1).length;
  return `<section class="pilot-panel pace-history"><div class="pilot-kicker">Ghost racing</div>
    <h2>${wins} ${wins===1?"win":"wins"} in ${records.length} ${records.length===1?"race":"races"}</h2>
    ${recent.map(({run,race})=>`<a href="#/result/${esc(run.id)}"><span><b>${esc(games[run.game-1].name)}</b><small>${raceDate(run)} · ${esc(run.mode)}</small></span><span><b>${verdict(race)}</b><small>${difference(race)}</small></span>${icon("chev",15)}</a>`).join("")}</section>`;
}
