import { esc } from "./data.js";
import { icon } from "./icons.js";
import { bosses, waveStats,stageIndex } from "./fleet.js";
export { waveStats,stageIndex as sectorIndex };
export const threats=bosses.slice(0,3).map(x=>x.name);
export const biomes=["Spore forest","Glass marsh","Eclipse reef"];
export const specimens=["Skywing","Crystal stag","Sun manta"];
export const orbits=["Azure dawn","Violet rift","Solar crown"];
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
export const courses={
  2:{art:"focus",attention:true,simple:true,stages:["Set 1","Set 2","Set 3"],goal:2,progress:"Set goal",earned:"Met"},
  5:{art:"depths",attention:true,stages:["Sunken Court","Ice Cathedral","Ember Deep"],goal:3,progress:"Species",earned:"Logged"},
  8:{art:"reset",attention:true,simple:true,stages:["Set 1","Set 2","Set 3"],goal:3,progress:"Set goal",earned:"Met"},
  4:{art:"siege",stages:threats},
  6:{art:"wild",stages:biomes,goal:3,progress:"Specimen",earned:"Collected"},
  17:{art:"forge",stages:orbits,goal:3,progress:"Star",earned:"Star lit"}
};
export function stageResults(id,trials){
  return courses[id].stages.map((name,i)=>{
    if(id===4){
      const w=waveStats(trials.slice(i*8,i*8+8),i);
      return {name,win:w.clear,score:w.right+"/8 · "+w.blocked+" locks"+(w.elite?" · Elite":""),
        label:w.elite?"Elite crest":w.clear?"Stopped":"Escaped"};
    }
    const stage=trials.filter((_,n)=>stageIndex(n)===i);
    const hits=stage.filter(t=>t.correct).length;
    const {goal,earned}=courses[id];
    return {name,win:hits>=goal,score:hits+"/"+stage.length+" correct",label:hits>=goal?earned:hits+"/"+goal+" toward goal"};
  });
}
export function stageRecap(s){
  const course=courses[s.game];
  if(!course||!s.completed||s.assessment)return "";
  const cards=stageResults(s.game,s.trials).map(({name,win,label,score},i)=>{
    const art=course.simple?"":` style="--scene:url(./expeditions/${course.art}-${i}.webp)"`;
    const marks=course.simple ? s.trials.filter((_,n)=>stageIndex(n)===i)
      .map(t=>`<i class="${t.correct?"hit":"miss"}"></i>`).join("") : "";
    return `<div class="${win?"earned":""}"${art}>
      <strong>${s.game===6?specimens[i]:name}</strong>
      ${marks?`<div class="game-track" aria-hidden="true">${marks}</div>`:""}
      <span>${icon(win?"star":"target",14)}${course.simple?score:label}</span></div>`;
  });
  return `<div class="vx-stages" data-course="${course.art}">${cards.join("")}</div>`;
}

export function campaignResult(s,all){
  if(s.assessment||!s.completed)return "";
  const id=s.game,ts=s.trials;
  let title,events=[],note="",detail="";
  if(courses[id]){
    events=stageResults(id,ts);
    title={2:"Centre arrows",4:"City defence",5:"Dive log",6:"Field journal",8:"Number decisions",17:"Star chart"}[id];
    note={2:"Aim for two correct arrows in each set.",
      5:"Log a species with three correct scans at its dive site.",
      8:"Aim for three correct answers in each set.",
      4:"Stop each boss with six correct decisions and both locks blocked.",
      6:"Earn a specimen with three correct scans per biome.",
      17:"Three matches in one sky light its star."}[id];
    if(id===8){
      const recovered=ts.filter(t=>t.condition==="Resumption");
      if(recovered.length)note+=" After interruptions, you got "+recovered.filter(t=>t.correct).length+" of "+recovered.length+" numbers right.";
    }
  }else if(id===16){
    const names=planets;
    title="Planetary flight log";
    const goal=2;
    note="Earn a flight seal with two clean launches per planet.";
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
