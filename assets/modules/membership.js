import { activeGames,esc,dayKey,write } from "./data.js";
import { icon } from "./icons.js";
import { inPlan,dailyRaces } from "./entitlements.js";
const accounts=globalThis.NeuroforgeAccounts;
export const access=()=>accounts?.membership||{mode:"preview",full:true};
export const canPlay=id=>inPlan(id,access().full);
// A game's tier stays the same when a player unlocks it.
const proGames=new Set(activeGames.filter(g=>!inPlan(g.id,false)).map(g=>g.id));
const mark='<span class="pro-mark">Pro</span>';
export const gameMark=id=>proGames.has(id)?mark:"";

export function headerTools(home){
  const {mode,full}=access(),user=accounts.user;
  const pro=user && mode==="live" && full===true;
  const name=esc(user?.name||(accounts.available===false?"Account":"Sign in"));
  const account=`<a class="nf-sign" ${user?"data-signed-in ":""}aria-label="${name}${pro?", Pro member":""}" href="#/account">${icon("user",16)}<span>${name}</span></a>`;
  const offer=home&&!pro?`<a class="arc-offer" href="#/membership" aria-label="${mode==="preview"?"Preview":full?"Manage":"Explore"} Cereora Pro">${icon("star",16)}Pro</a>`:"";
  return `${offer}
    <button class="arc-install" data-install aria-label="Install app">${icon("download",16)}<span>Install app</span></button>
    ${pro?`<div class="nf-member">${account}<a class="nf-manage" href="#/membership" aria-label="Manage Cereora Pro" title="Manage membership">${mark}</a></div>`:account}`;
}
export const canRace=(id,sessions)=>canPlay(id)&&(access().full ||
 sessions.filter(s=>s.ghostId && s.completed===true && globalThis.NeuroforgeProgress.sessionDay(s)===dayKey()).length<dailyRaces);

export function tailoredPlan(player,focus="mix",size=3) {
  const priority=[2,16,29,24,40,6,32,19,4,18,30,42];
  const recent=new Set(player.runs.slice(-3).map(s=>s.game));
  const seenToday=new Set(player.runs.filter(s=>globalThis.NeuroforgeProgress.sessionDay(s)===dayKey()).map(s=>s.game));
  const candidates=activeGames.filter(g=>canPlay(g.id) && !g.audio && ![9,11,31,39].includes(g.id)).map(g=>{
    const last=player.runs.findLast(s=>s.game===g.id && !s.ghostId);
    const score=last?globalThis.NeuroforgeProgress.grade(last):null;
    const learn=score===null?25:Math.max(0,100-score);
    const weight=(focus===String(g.lab)?100:0)+learn+(priority.includes(g.id)?14-priority.indexOf(g.id):0)-
      (recent.has(g.id)?15:0)-(seenToday.has(g.id)?160:0);
    const reason=score===null?(last?"A familiar exercise":"Try a new exercise"):score<85?"Build accuracy · "+Math.round(score)+"% last time":"Repeat a strong run · "+Math.round(score)+"%";
    return {g,weight,reason};
  });
  const result=[];
  while(result.length<size && candidates.length) {
    const rank=v=>v.weight-result.filter(r=>r.g.lab===v.g.lab).length*65;
    candidates.sort((a,b)=>rank(b)-rank(a)||a.g.id-b.g.id);
    result.push(candidates.shift());
  }
  return result;
}
export function coachPanel() {
  return `<section class="pilot-panel nf-coach">
    <div class="pilot-kicker">${icon("atom",15)} Personal training · Pro</div><h2>Build a session</h2>
    ${!access().full?'<a href="#/membership" class="pilot-more">Explore personalised plans →</a>':`<p>Use your recent accuracy and training history to mix review with new exercises. Your saved sequence only changes when you apply the plan.</p>
    <div class="nf-picks"><label>Focus<select data-focus>${["Balanced","Attention","Speed","Language","Flexibility","Mindfulness"].map((name,i)=>`<option value="${i?i-1:"mix"}">${name}</option>`).join("")}</select></label>
    <label>Length<select data-count><option value="3">3 games</option><option value="2">2 games</option><option value="5">5 games</option></select></label></div>
    <div data-recommend></div><button type="button" class="btn primary" data-apply>Use this programme</button>`}</section>`;
}
export function connectCoach(root,player,refresh,toast){
  const holder=root.querySelector("[data-recommend]");
  if(!holder)return;
  const focus=root.querySelector("[data-focus]"),count=root.querySelector("[data-count]");
  let plan;
  function suggest(){
    plan=tailoredPlan(player,focus.value,+count.value);
    holder.innerHTML=plan.map(({g,reason})=>`<a href="#/exercise/${g.id}"><b>${esc(g.name)} ${gameMark(g.id)}</b><span>${reason} · ${g.minutes} min</span></a>`).join("");
  }
  focus.onchange=count.onchange=suggest;
  suggest();
  root.querySelector("[data-apply]").onclick=()=>{
    if(!access().full)return;
    if(!write("plan",plan.map(r=>r.g.id))&&!accounts.user)return toast("Could not save your plan.");
    refresh();window.scrollTo(0,0);toast("New daily programme saved.");
  };
}
