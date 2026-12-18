import { gameBar } from "../modules/game-frame.js";
import { statStrip } from "../modules/stages.js";
import { icon } from "../modules/icons.js";
import { courses, specimens, sectorIndex } from "../modules/campaign.js";
import { defence, bosses, waveStats } from "../modules/fleet.js";
import { dayKey, esc } from "../modules/data.js";
import { flankerArrows } from "../modules/flanker.js";
import { seal } from "../modules/game-art.js";

const campaigns = {
  2: {rule:"Follow only the centre arrow. Tap, swipe or use the left and right keys.",
    alternate:"Ignore the other arrows. In seven of ten rows, they point in a different direction.",
    compass:"Follow only the centre arrow. Tap a direction, swipe or use any arrow key."},
  5: {labels:["Sea turtle","Humpback","Jellyfish"],
    rule:"Keep your eyes on the cross. Tap the quarter of the sonar where the diamond appears. Three correct scans log a species.",
    alternate:"The arrow hints at the upper or lower half. Tap the quadrant where the diamond appears. Three correct scans log a species."},
  8: {rule:"Choose Odd or Even. When letters interrupt, select them in order, then return to the number."},
  4: {labels:["Phase cloak","Twin shields","Regeneration"],
    rule:"Route diamonds. Let crossed squares reach the gate. Stop each boss with six correct decisions and both locks.",
    alternate:"Route on the high tone. Wait on the low tone. Both packets look identical. Stop each boss with six correct decisions and both locks."},
  6: {labels:specimens,
    rule:"Find the shape on the scanner. Choose Present if it appears, or Absent if it doesn’t. Three correct scans collect a specimen.",
    alternate:"Choose Present only if one contact matches both shape and colour. Otherwise choose Absent. Three correct scans collect a specimen."},
  17: {labels:["01 – 04","05 – 07","08 – 10"],
    rule:"Match the central symbol to a tile. Tap it or press its number. Three matches in each sky light a star."}
};
const pad = n => String(n).padStart(2,"0");
const scene = (art,i) => `url(./${art}-${i}.webp)`;

export function briefing(id){
  const {art,stages,simple}=courses[id];
  const {rule,labels}=campaigns[id];
  return {
    help:`<span id="ex-rule">${rule}</span>`,
    extra:id===2?'<div class="fp-example" data-scene="focus"></div>':"",
    previews:simple?[]:stages.map((title,i)=>({title,detail:labels[i],art:`./expeditions/${art}-${i}.webp`}))
  };
}
export function connectBriefing(root,id){
  const {rule,alternate,compass} = campaigns[id];
  const mode=root.querySelector("#mode");
  if(id===2) mode.value="Compass";
  const explain=()=>{
    const vertical=mode.value==="Compass";
    root.querySelector("#ex-rule").textContent=vertical ? compass : mode.selectedIndex ? alternate : rule;
    if(id===2)root.querySelector(".fp-example").innerHTML=
      flankerArrows(vertical?"RRURR":"RRLRR")+"<span>Choose "+(vertical?"Up":"Left")+"</span>";
  };
  explain();
  mode.addEventListener("change",explain);
}

function choiceFace(id,choice,i) {
  if(id===17)return `<small>${i+1}</small>${seal(choice)}`;
  if(id===2)return `<svg class="fp-arrow" viewBox="0 0 36 36" aria-hidden="true"><path d="M3 15h17V6l14 12-14 12v-9H3Z"/></svg><span>${["Left","Right","Up","Down"][i]}</span>`;
  if(id===5)return `<span class="sn-marker" aria-hidden="true">${[0,1,2,3].map(n=>`<i class="${n===i?"sn-mark":""}"></i>`).join("")}</span>${esc(choice)}<small>${i+1}</small>`;
  if(id===8)return `<span class="rt-arrow" aria-hidden="true">${icon("arrow",20)}</span>${esc(choice)}`;
  return `${icon(id===4?"bolt":i?"close":"focus",23)} ${esc(choice)}`;
}

function controls(id,trial) {
  const choices=trial.choices;
  const hint = trial.compass ? "← ↑ ↓ →" : id===4 ? "Space" : choices.length===2 ? "←  /  →" : "1 – "+choices.length;
  return `<div id="responses"${trial.showControlsBeforeSignal ? "" : " hidden"}>
    <div class="ex-hint"><span id="prompt">${esc(trial.prompt)}</span><kbd>${hint}</kbd>${id===8?'<span class="trialtime"></span>':""}</div>
    <div class="ex-choices" style="--count:${choices.length};--phone:${choices.length<5 ? choices.length : Math.ceil(choices.length/2)}">
      ${choices.map((choice,i)=>`<button type="button" data-choice="${i}">${choiceFace(id,choice,i)}</button>`).join("")}
    </div>
  </div>`;
}

export function expeditionStats({game,practice,trials,opt,level,index,memory}) {
  if(practice) return '<div class="ex-practice">Practice · Unscored</div>';
  const past=opt.ghost?.trials.slice(0,trials.length);
  const correct=ts=>ts.filter(t=>t.correct).length;
  const last=trials.findLast(t=>t.correct && Number.isFinite(t.rt));
  const zone=game.id===4?Math.floor(index/8):sectorIndex(index);
  const hits=correct(trials.filter((_,i)=>sectorIndex(i)===zone));
  const chain=globalThis.NeuroforgeProgress.chain(trials).current;
  const stats=[
    past?["You",pad(correct(trials))]:game.id===4?["Points",memory.firewallScore||0]:["Correct",pad(correct(trials))],
    past?["Ghost",pad(correct(past))]:["Streak",pad(chain)]
  ];
  if(game.id===4){
    const w=waveStats(trials.slice(zone*8),zone);
    stats.push(["Hits",Math.min(w.right,6)+" / 6"],["Locks",w.blocked+" / 2"]);
  }else{
    const {progress,goal,earned}=courses[game.id];
    stats.push([progress,hits>=goal?earned:hits+" / "+goal],["Last correct",last?last.rt+" ms":"—"]);
  }
  stats.push(["Level",pad(level)]);
  return statStrip(stats,"ex-stats");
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
  const {game,trials,opt,index}=session;
  const {id}=game;
  const {art,stages,simple}=courses[id];
  const zone=id===4?Math.floor(index/8):sectorIndex(index);
  const objective=id===4?bossObjective(zone,trials):id===17?trial.choices.length+" tiles":
    id===2?opt.mode:id===8?"Odd or even":campaigns[id].labels[zone];
  const detail=stages[zone]+" · "+objective;
  return `<section class="ex-session" data-scene="${art}" data-zone="${zone}" aria-label="${game.name}"${simple?"":` style="--backdrop:${scene(art,zone)}"`}>
    ${simple?"":'<div class="ex-land" aria-hidden="true"></div>'}
    ${gameBar(session,{detail})}
    <div class="ex-play"><div id="stim">${trial.stim}</div>${controls(id,trial)}</div>
    <div class="round-footer">${stats}</div>
  </section>`;
}

// Leave the choices in position during feedback so a miss can be compared with the target.
export function showOutcome(area,trial,record,markup) {
  const session=area.closest(".ex-session");
  session.dataset.result=record.correct?"correct":"incorrect";
  area.querySelector(".ex-hint").innerHTML=markup;
  area.querySelectorAll("[data-choice]").forEach((button,i)=>{
    button.disabled=true;
    if(i===trial.answer) button.classList.add("ex-right");
    else if(trial.choices[i]===record.choice) button.classList.add("ex-wrong");
  });
}
