import { icon } from "../modules/icons.js";
import { courses, specimens, sectorIndex } from "../modules/campaign.js";
import { defence, bosses, waveStats } from "../modules/fleet.js";
import { dayKey, esc } from "../modules/data.js";
import { seal } from "../modules/game-art.js";

const campaigns = {
  4: {mark:"bolt", labels:["Phase cloak","Twin shields","Regeneration"],
    rule:"Route diamonds. Let crossed squares reach the gate. Stop each boss with six correct decisions and both locks.",
    alternate:"Route on the high tone. Wait on the low tone. Both packets look identical. Stop each boss with six correct decisions and both locks."},
  6: {mark:"focus", labels:specimens,
    rule:"Find the shape on the scanner. Choose Present if it appears, or Absent if it doesn’t. Three correct scans collect a specimen.",
    alternate:"Choose Present only if one contact matches both shape and colour. Otherwise choose Absent. Three correct scans collect a specimen."},
  17: {mark:"layers", labels:["01 – 04","05 – 07","08 – 10"],
    rule:"Match the central symbol to a tile. Tap it or press its number. Three matches in each sky light a star."}
};
const pad = n => String(n).padStart(2,"0");
const scene = (art,i) => `url(./${art}-${i}.webp)`;

export function briefing(game,lab,options) {
  const {id,name,ability} = game;
  const {art,stages} = courses[id];
  const {labels,rule,mark} = campaigns[id];
  return `<a class="backlink" href="#/lab/${lab.id}">${icon("back",15)} ${lab.name}</a>
    <header class="ex-brief" data-scene="${art}" style="--backdrop:${scene(art,0)}">
      <div class="ex-summary">
        <span class="ex-type">${icon(mark,18)} ${ability}</span>
        <h1>${name}</h1>
        <p id="ex-rule">${rule}</p>
        ${options}
        <div class="entry-play">
          <button class="btn primary" data-quick data-start="${id}">${icon("play",18)} Play</button>
          <button class="btn secondary" data-start="${id}">Tutorial &amp; practice</button>
        </div>
      </div>
      <div class="ex-destinations" role="group" aria-label="Preview stages">
        ${stages.map((stage,i)=>`<button type="button" data-preview="${i}" aria-pressed="${i===0}" style="--art:${scene(art,i)}">
          <strong>${stage}</strong><small>${labels[i]}</small></button>`).join("")}
      </div>
    </header>`;
}
export function connectBriefing(root,id){
  const {art} = courses[id];
  const {rule,alternate} = campaigns[id];
  const mode=root.querySelector("#mode");
  mode.addEventListener("change",()=>{
    root.querySelector("#ex-rule").textContent=mode.selectedIndex ? alternate : rule;
  });
  const buttons=root.querySelectorAll("[data-preview]");
  for(const button of buttons) button.onclick=()=>{
    for(const item of buttons) item.setAttribute("aria-pressed",String(item===button));
    root.querySelector(".ex-brief").style.setProperty("--backdrop",scene(art,button.dataset.preview));
  };
}

function controls(id,trial) {
  const choices=trial.choices;
  const hint = id===4 ? "Space" : choices.length===2 ? "←  /  →" : "1 – "+choices.length;
  return `<div id="responses"${trial.showControlsBeforeSignal ? "" : " hidden"}>
    <div class="ex-hint"><span id="prompt">${esc(trial.prompt)}</span><kbd>${hint}</kbd></div>
    <div class="ex-choices" style="--count:${choices.length};--phone:${choices.length<5 ? choices.length : Math.ceil(choices.length/2)}">
      ${choices.map((choice,i)=>`<button type="button" data-choice="${i}">
        ${id===17 ? `<small>${i+1}</small>${seal(choice)}` :
          `${icon(id===4?"bolt":i?"close":"focus",23)} ${esc(choice)}`}
      </button>`).join("")}
    </div>
  </div>`;
}

export function expeditionStats({game,practice,trials,opt,level,index,memory}) {
  if(practice) return '<div class="ex-practice">Practice · Unscored</div>';
  const past=opt.ghost?.trials.slice(0,trials.length);
  const correct=ts=>ts.filter(t=>t.correct).length;
  const last=trials.findLast(t=>t.correct && Number.isFinite(t.rt));
  const stat=(label,value)=>`<span><small>${label}</small><b>${value}</b></span>`;
  const zone=game.id===4?Math.floor(index/8):sectorIndex(index);
  const hits=correct(trials.filter((_,i)=>sectorIndex(i)===zone));
  const chain=globalThis.NeuroforgeProgress.chain(trials).current;
  let progress;
  if(game.id===4) {
    const w=waveStats(trials.slice(zone*8),zone);
    progress=stat("Hits",Math.min(w.right,6)+" / 6")+stat("Locks",w.blocked+" / 2");
  }else{
    const label=game.id===6?"Specimen":"Star";
    progress=stat(label,hits>=3?"Secured":hits+" / 3")+stat("Last clean",last ? last.rt+" ms":"—");
  }
  return `<div class="ex-stats">
    ${past?stat("You",pad(correct(trials)))+stat("Ghost",pad(correct(past))):
      stat(game.id===4?"Points":"Correct",game.id===4?(memory.firewallScore||0):pad(correct(trials)))+stat("Streak",pad(chain))}
    ${progress}${stat("Level",pad(level))}
  </div>`;
}

function bossObjective(zone,trials){
  const wave=waveStats(trials.slice(zone*8),zone);
  const boss=bosses[zone];
  const bonus=["Chain 4","Win 3 pairs","Break armour"][zone];
  let text=wave.broken?"Defence broken":bonus+" · "+wave.hits+"/"+boss.goal;
  if(zone===2) {
    const {waves,contract,score}=defence(trials,dayKey());
    if(waves[0].clear&&waves[1].clear) text="Sovereign · "+Math.min(score,contract.goal)+"/"+contract.goal+" "+contract.unit;
  }
  return text;
}

export function expeditionScreen(session,trial,stats){
  const {game,practice,trials,opt,index,total}=session;
  const {id}=game;
  const {mark}=campaigns[id];
  const {art,stages}=courses[id];
  const zone=id===4?Math.floor(index/8):sectorIndex(index);
  const stage=stages[zone];
  const mode=practice?"Practice":opt.ghost?"Ghost race":game.name;
  const objective=practice?"Practice":id===4?bossObjective(zone,trials):
    id===6?campaigns[id].labels[zone]:trial.choices.length+" tiles";
  const path=Array.from({length:total},(_,i)=>`<i class="${i===index?"now":trials[i]?(trials[i].correct?"lit":"lost"):""}"></i>`).join("");
  return `<section class="ex-session" data-scene="${art}" data-zone="${zone}" aria-label="${game.name}" style="--backdrop:${scene(art,zone)}">
    <div class="ex-land" aria-hidden="true"></div>
    <div class="ex-toolbar">
      <a href="#/home" data-session-home aria-label="Home">${icon(mark,22)}<b>${mode}</b></a>
      <div class="ex-stage"><div><b>${stage}</b><span>${objective}</span><small>${pad(index+1)} / ${pad(total)}</small></div>
        <div class="ex-path" aria-hidden="true">${path}</div>
      </div>
      <button data-pause aria-label="Pause"><i></i></button>
      <button data-session-exit aria-label="End session">${icon("close",18)}</button>
    </div>
    <div class="ex-play"><div id="stim">${trial.stim}</div>${controls(id,trial)}</div>
    <div class="round-footer">${stats}</div>
  </section>`;
}

// Leave the choices in position during feedback so a miss can be compared with the target.
export function showOutcome(area,trial,record,markup) {
  const session=area.closest(".ex-session");
  session.dataset.result=record.correct?"correct":"incorrect";
  session.querySelector(".ex-path .now").className=record.correct?"lit":"lost";
  area.querySelector(".ex-hint").innerHTML=markup;
  area.querySelectorAll("[data-choice]").forEach((button,i)=>{
    button.disabled=true;
    if(i===trial.answer) button.classList.add("ex-right");
    else if(trial.choices[i]===record.choice) button.classList.add("ex-wrong");
  });
}
