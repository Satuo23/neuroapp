import { esc } from "./data.js";
import { icon } from "./icons.js";
import { bosses, waveStats,stageIndex } from "./fleet.js";
export { waveStats,stageIndex as sectorIndex };
export const threats=bosses.slice(0,3).map(x=>x.name);
export const biomes=["Spore forest","Glass marsh","Eclipse reef"];
export const planets=["Aster","Caldera","Halo"];
export const cores=["Seed","Nova","Quasar","Supernova"];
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
      const {right,blocked,clear,elite}=waveStats(ts.slice(i*8,i*8+8),i);
      return {name,win:clear,score:right+"/8 · "+blocked+" locks"+(elite?" · Elite":"")};
    });
    note="Stop each boss with six correct decisions and both locks blocked.";
  }else if(id===16||id===6||id===2){
    const names=id===16?planets:id===6?biomes:["Departure","Ascent","Approach"];
    title=id===16?"Planetary flight log":id===6?"Field journal":"Navigation log";
    const goal=id===6?3:2;
    note=id===16?"Earn a flight seal with two clean launches per planet.":id===6?"Earn a specimen with three correct scans per biome.":"Lock each waypoint with two correct bearings.";
    events=names.map((name,i)=>{
      const stage=ts.filter((t,n)=>stageIndex(n)===i);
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
