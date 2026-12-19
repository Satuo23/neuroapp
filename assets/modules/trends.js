import { esc } from "./data.js";
import { icon } from "./icons.js";
import { raceSummary } from "./races.js";
import { runTitle } from "./race-view.js";

// The input is the deduplicated, chronological list from career(). Compare only
// independent runs with the same setup, never rematches on a fixed staircase.
export function trendGroups(runs) {
  const map=new Map();
  for(const s of runs) {
    if(s.ghostId || !s.trials.some(t=>typeof t.correct==="boolean")) continue;
    const key=JSON.stringify([s.game,s.mode,s.variant||"",globalThis.NeuroforgeProgress.letterCues(s)]);
    const group=map.get(key)||[];
    group.push(s);
    if(group.length>12)group.shift();
    map.set(key,group);
  }
  return [...map.values()].sort((a,b)=>Number(b.length>1)-Number(a.length>1) ||
    Date.parse(b.at(-1).date)-Date.parse(a.at(-1).date));
}

const measures=[
  {key:"accuracy",name:"Accuracy",color:"#8ef2d6",unit:"%",note:"Share of scored answers that were correct."},
  {key:"median",name:"Median time",color:"#94d1ff",unit:" ms",note:"Median time for correct responses. Lower is faster."},
  {key:"spread",name:"Time spread",color:"#e2b5ff",unit:" ms",note:"Standard deviation of three or more correct response times. Lower is steadier."},
];

export function trendPoint(s) {
  const {hits,median,spread}=raceSummary(s.trials);
  const total=s.trials.filter(t=>typeof t.correct==="boolean").length;
  const levels=s.trials.map(t=>t.level).filter(Number.isInteger);
  return {s,accuracy:Math.round(1000*hits/total)/10,median,spread,
    level:levels.length?(levels.reduce((n,l)=>n+l,0)/levels.length).toFixed(1):null};
}

function trendLabel(s) {
  const edition=[30,34].includes(s.game) ? " · "+(s.variant || "Original") : "";
  return esc(runTitle(s)+edition)+(globalThis.NeuroforgeProgress.letterCues(s)?" · Colour cues":"");
}

export function comparisonPanel(groups) {
  if(!groups.length)return "";
  return `<section class="pilot-panel run-trend">
    <div class="trend-header">
      <div><div class="pilot-kicker">${icon("activity",15)} Personal progress</div><h2>Track your training</h2></div>
      <label>Game and mode<select data-trend-mode>${groups.map((runs,i)=>`<option value="${i}">${trendLabel(runs[0])} (${runs.length})</option>`).join("")}</select></label>
    </div>
    <div data-trend-body></div>
    <small>Up to 12 completed training runs with these settings. Difficulty can adapt. Ghost races and assessments are separate.</small>
  </section>`;
}
function delta(first,last,m) {
  if(first===null || last===null)return "No comparison";
  const d=Math.round((last-first)*10)/10;
  if(!d)return "Unchanged";
  return m.key==="accuracy" ? (d>0?"+":"")+d+(Math.abs(d)===1?" point":" points") :
    Math.abs(d)+(m.key==="median"?(d>0?" ms slower":" ms faster"):(d>0?" ms wider":" ms tighter"));
}
const label=(p,m)=>p[m.key]===null?"—":p[m.key]+m.unit;
const date=p=>new Date(p.s.date).toLocaleDateString("en-US",{month:"short",day:"numeric"});

export function connectTrends(root,groups) {
  const panel=root.querySelector(".run-trend");
  if(!panel)return;
  const select=panel.querySelector("select"), body=panel.querySelector("[data-trend-body]");
  function render() {
    const points=groups[Number(select.value)].map(trendPoint);
    const n=points.length,first=points[0],latest=points.at(-1);
    body.innerHTML=`<div class="trend-metrics">${measures.map(({key,name,color},i)=>{
      const m=measures[i], firstValue=first[key], lastValue=latest[key];
      const hasValues=points.some(p=>p[key]!==null);
      return `<button type="button" data-metric="${i}" aria-pressed="false" style="--series:${color}" ${hasValues&&n>1?"":"disabled"}>
        <span>${name}</span><b>${label(latest,m)}</b>
        <small>${!hasValues?"No data":n===1?"Baseline":delta(firstValue,lastValue,m)}</small></button>`;
    }).join("")}</div>`;
    if(n===1) {
      body.insertAdjacentHTML("beforeend",`<p>Your first run sets the baseline. Play again with the same settings to see a trend.</p>`);
      return;
    }
    body.insertAdjacentHTML("beforeend",`<div class="trend-plot"></div>
      <div class="trend-dates"><span>First · ${date(first)}</span><span>Latest · ${date(latest)}</span></div>
      <input type="range" min="1" max="${n}" value="${n}" aria-label="Inspect a training run">
      <div class="trend-readout"></div><p data-trend-note></p>`);
    const plot=body.querySelector(".trend-plot"),slider=body.querySelector("input");
    const buttons=body.querySelectorAll("button");
    function display(index) {
      const m=measures[index];
      body.style.setProperty("--series",m.color);
      buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(index===i)));
      const values=points.map(p=>p[m.key]).filter(Number.isFinite);
      const ceiling=index===0?100:Math.max(1,Math.ceil(Math.max(...values)/10)*10);
      const x=i=>100*i/(n-1),y=v=>100-100*v/ceiling;
      let path="";
      points.forEach((p,i)=>{
        if(p[m.key]===null)return;
        path+=(i && points[i-1][m.key]!==null?"L":"M")+x(i)+","+y(p[m.key]);
      });
      plot.innerHTML=`<div class="trend-graph" aria-hidden="true">
        <small>${ceiling}${m.unit}</small><small>0${m.unit}</small>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="${path}" fill="none" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>
        ${points.map((p,i)=>p[m.key]===null?"":`<i data-dot="${i}" style="left:${x(i)}%;top:${y(p[m.key])}%"></i>`).join("")}
        <div class="trend-cursor"></div></div>`;
      body.querySelector("[data-trend-note]").textContent="Latest vs first run shown. "+m.note;
      function inspect() {
        const i=Number(slider.value)-1,p=points[i];
        plot.querySelector(".trend-cursor").style.left=x(i)+"%";
        plot.querySelectorAll("i").forEach(dot=>dot.classList.toggle("selected",+dot.dataset.dot===i));
        const detail="Run "+(i+1)+" / "+n+" · "+date(p)+" · "+label(p,m)+(p.level?" · Avg level "+p.level:"");
        slider.setAttribute("aria-valuetext",detail);
        body.querySelector(".trend-readout").innerHTML=`<span>${detail}</span><a href="#/result/${esc(p.s.id)}">View run ${icon("arrow",14)}</a>`;
      }
      slider.oninput=inspect;
      plot.onclick=e=>{
        const bounds=plot.querySelector(".trend-graph").getBoundingClientRect();
        slider.value=1+Math.round((e.clientX-bounds.left)*(n-1)/bounds.width);
        inspect();
      };
      inspect();
    }
    buttons.forEach((button,i)=>button.onclick=()=>display(i));
    display(0);
  }
  select.onchange=render;
  render();
}
