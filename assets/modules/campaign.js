import { esc } from "./data.js";
import { icon } from "./icons.js";
export const threats=["Wisp","Mirage","Overlord"];
export const biomes=["Spore forest","Glass marsh","Eclipse reef"];
export const planets=["Aster","Caldera","Halo"];
export const cores=["Seed","Nova","Quasar","Supernova"];
export const sectorIndex=n=>n<4?0:n<7?1:2;
export function waveStats(trials){
  const blocked=trials.filter(t=>t.target===false&&t.correct).length;
  const right=trials.filter(t=>t.correct).length;
  return {blocked,right,clear:blocked>=2 && right>=6};
}
export function nextCore(bank,phase,correct) {
  const state=bank||{rank:0,mask:0};
  if(!correct)return state;
  const mask=state.mask|(1<<phase);
  return mask===7?{rank:Math.min(3,state.rank+1),mask:0}:{...state,mask};
}
export function banner(values){
  return values.map(({name,score,win})=>`<div class="${win?"obtained":""}">${icon(win?"star":"target",17)}<strong>${name}</strong><span>${score}</span></div>`).join("");
}
export function campaignResult(s,all){
  if(s.assessment||!s.completed)return "";
  const id=s.game,ts=s.trials;
  let title,events=[],note="",detail="";
  if(id===4){
    title="City defence";
    events=threats.map((name,i)=>{
      const {right,blocked,clear}=waveStats(ts.slice(i*8,i*8+8));
      return {name,win:clear,score:right+"/8 · "+blocked+" locks"};
    });
    note="Stop each boss with six correct decisions and both locks blocked.";
  }else if(id===16||id===6||id===2){
    const names=id===16?planets:id===6?biomes:["Departure","Ascent","Approach"];
    title=id===16?"Planetary flight log":id===6?"Field journal":"Navigation log";
    const goal=id===6?3:2;
    note=id===16?"Earn a flight seal with two clean launches per planet.":id===6?"Earn a specimen with three correct scans per biome.":"Lock each waypoint with two correct bearings.";
    events=names.map((name,i)=>{
      const stage=ts.filter((t,n)=>sectorIndex(n)===i);
      const score=stage.filter(t=>t.correct).length;
      return {name,win:score>=goal,score:score+"/"+stage.length+" correct"};
    });
  }else if(id===29){
    const old=new Set(all.filter(r=>r.game===29 && r.completed && !r.assessment && r.id!==s.id && Date.parse(r.date)<Date.parse(s.date)).flatMap(r=>r.trials.filter(t=>t.correct).map(t=>t.target)));
    const found=[...new Set(ts.filter(t=>t.correct && t.target && !old.has(t.target)).map(t=>t.target))];
    const core=ts.reduce((a,t,i)=>nextCore(a,i%3,t.correct),null);
    title=cores[core.rank]+" core";
    note=found.length+" new discoveries · "+new Set([...old,...found]).size+" words discovered.";
    events=["Fuse","Invert","Decode"].map((name,k)=>{
      const group=ts.filter((_,i)=>i%3===k);
      const score=group.filter(t=>t.correct).length;
      return {name,score:score+"/"+group.length+" correct",win:score===group.length};
    });
    detail='<details><summary>Word collection</summary><p>'+ts.filter(t=>t.correct).map(t=>esc(t.target)+" → "+esc(t.choice)).join(" · ")+'</p><p>'+[...new Set([...old,...found])].sort().map(esc).join(" · ")+'</p></details>';
  }else return "";
  return `<section class="pilot-panel nf-log"><div class="pilot-kicker">${icon("star",14)} Mission report</div><h2>${title}</h2>
    <div class="nf-trophies">${banner(events)}</div><p>${note}</p>${detail}</section>`;
}
export function commandShip(i){
  const hull=["M7 21 29 18 45 6 55 6 71 18 93 21 72 31 50 42 28 31Z","M5 7 31 21 50 10 69 21 95 7 83 33 65 36 50 45 35 36 17 33Z","M3 28 14 5 27 19 40 13 50 1 60 13 73 19 86 5 97 28 73 39 61 37 50 48 39 37 27 39Z"][i];
  return `<svg viewBox="0 0 100 50" aria-hidden="true" class="nf-drone"><path fill="#161832" stroke="currentColor" d="${hull}"/><path fill="currentColor" d="M15 22 42 27 31 30ZM85 22 58 27 69 30ZM31 20 50 13 69 20 50 31Z"/><circle cx="50" cy="22" r="5" fill="#191930"/><circle cx="50" cy="22" r="2" fill="white"/></svg>`;
}
export function bossBoard(index,log) {
  const {right,blocked}=waveStats(log);
  return `<div class="nf-boss wave-${index}">${commandShip(index)}<div><small>Boss 0${index+1}</small><strong>${threats[index]}</strong></div>
     <div><small>Hits ${Math.min(6,right)}/6 · Locks ${blocked}/2</small><div class="nf-armor">${Array.from({length:6},(_,i)=>'<i class="'+(i<right?"lit":"")+'"></i>').join("")}</div></div></div>`;
}
export function shipMarkup(className) {
  return `<svg class="${className}" viewBox="0 0 130 96" fill="none" aria-hidden="true">
    <path fill="currentColor" d="M40 52 65 2 90 52 127 73 117 81 83 78 65 86 47 78 13 81 3 73Z"/>
    <path fill="#263350" d="M65 8 65 82 50 66 55 35ZM42 54 23 74 7 74ZM88 54 107 74 123 74Z"/>
    <path fill="#fb9044" d="M53 46 44 77 18 78ZM77 46 86 77 112 78Z"/>
    <path fill="#111a30" d="M65 17 56 47 65 55 74 47Z"/>
    <path fill="#6ee9ff" d="M65 24 59 44 65 47 71 44Z"/>
    <path fill="#283049" d="M38 65H58V83H38ZM72 65H92V83H72Z"/>
    <path stroke="#6cdbff" stroke-width="5" d="M40 79H56M74 79H90"/>
    <path stroke="white" stroke-width="2" d="M40 79H56M74 79H90"/>
    <path class="nf-jet" fill="#a1faff" d="M41 82H55L48 96ZM75 82H89L82 96Z"/>
  </svg>`;
}
