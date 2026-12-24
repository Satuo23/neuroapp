// Campaign checkpoints are separate from training history.
export const planets = [
  ["Aster","Cloudline","Kite",520,0],
  ["Borealis","Glacier arch","Yuki",460,1],
  ["Cinder","Caldera","Ember",410,2],
  ["Vesper","Skyline","Nyx",370,3],
  ["Solara","Ring circuit","Helios",335,4]
];
export const phases = ["Solar Awakening","Mirror Storm","Core Collapse"];
export const chapters = ["The black box","Restore the signal","Trace the source","Break the alibi","The last edition"];
export const endings = ["Cold case","Under seal","Front page"];
export const monthKey=(date=new Date())=>date.getUTCFullYear()*12+date.getUTCMonth();
export const heistMilestones=[0,160,480,1050,1900,3000];
import {tapes,memoryKey} from "../omega/catalog.js";
const omegaSave=()=>({at:0,cleared:0,best:[0,0,0,0,0],run:null});
export const newSave = {
  ...Object.fromEntries(tapes.filter(([id])=>id!==25).map(([id])=>[memoryKey(id),omegaSave])),
  signal:()=>({at:0,step:0,seed:0,city:0,marks:0,home:0,best:0}),
  other:()=>({at:0,wins:[0,0,0],best:[0,0,0],traces:[],steps:[0,0,0],path:0,ending:0,generations:0,since:0,archive:[]}),
  alien:()=>({at:0,cleared:0,changes:[0,0,0,0,0],run:null}),
  mimic:()=>({at:0,cleared:0,best:[0,0,0,0,0],recent:[],run:null}),
  mine:()=>({at:0,kept:0,broken:0,hero:0,gold:false,games:0,wins:0,best:0,totals:Array(6).fill(0),recent:[]}),
  heist:()=>({at:0,xp:0,runs:0,wins:0,best:0,collection:0,recent:[],site:0,style:0}),
  prix:()=>({at:0,season:monthKey(),scores:Array(5).fill(0),wins:Array(5).fill(0),medals:[],splits:Array(15).fill(0)}),
  gauntlet:()=>({at:0,cleared:0,perfect:0,survival:0}),
  circuit:()=>({at:0,cups:0,bests:Array(15).fill(0),races:0}),
  revenge:()=>({at:0,phase:0,wins:0,perfect:0}),
  transmission:()=>({at:0,step:0,lead:0,ending:0,archive:0})
};
const bounded=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
export function validAdventure(key,v){
  if(!Object.hasOwn(newSave,key)||!v||typeof v!=="object"||Array.isArray(v))return false;
  // Support pre-deal MINE! saves.
  if(key==="mine"&&!Object.hasOwn(v,"kept")&&!Object.hasOwn(v,"broken"))v={...v,kept:0,broken:0};
  const keys=Object.keys(newSave[key]());
  if(Object.keys(v).length!==keys.length||!keys.every(k=>Object.hasOwn(v,k))||!bounded(v.at,8640000000000000))return false;
  if(newSave[key]===omegaSave){
    if(!bounded(v.cleared,5)||!Array.isArray(v.best)||v.best.length!==5||
       !v.best.every((n,i)=>bounded(n,10)&&(i<v.cleared?n>=1:n===0)))return false;
    const r=v.run,txt=(s,n)=>typeof s==="string"&&s.length<=n&&!/[<>]/.test(s);
    return r===null||!!r&&Object.keys(r).length===5&&bounded(r.level,Math.min(5,v.cleared+1))&&r.level>0&&
      typeof r.id==="string"&&/^omega-[a-z0-9-]{1,60}$/.test(r.id)&&bounded(r.seed,4294967295)&&bounded(r.ms,86400000)&&
      Array.isArray(r.log)&&r.log.length<10&&r.log.every(t=>t&&Object.keys(t).length===5&&typeof t.correct==="boolean"&&
        (t.rt===null||bounded(t.rt,3600000))&&txt(t.tag,64)&&txt(t.choice,100)&&txt(t.detail,400));
  }
  if(key==="signal"){
    return bounded(v.step,7)&&bounded(v.seed,4294967295)&&bounded(v.city,5)&&bounded(v.marks,63)&&
      bounded(v.best,5)&&bounded(v.home,2)&&
      (v.step===7?!!v.home&&!!(v.marks&(1<<v.city)):!v.home)&&
      (v.step<6||v.best>=3);
  }
  if(key==="other"){
    const counts=(a,max)=>Array.isArray(a)&&a.length===3&&a.every(n=>bounded(n,max));
    const log=rows=>Array.isArray(rows)&&rows.length<=48&&rows.every(t=>t&&Object.keys(t).length===4&&
      bounded(t.choice,3)&&bounded(t.answer,3)&&typeof t.correct==="boolean"&&(t.rt===null||bounded(t.rt,3600000)));
    return counts(v.wins,1e6)&&counts(v.best,100)&&log(v.traces)&&counts(v.steps,10)&&bounded(v.path,3)&&
      bounded(v.ending,3)&&bounded(v.generations,1e6)&&bounded(v.since,8640000000000000)&&
      Array.isArray(v.archive)&&v.archive.length<=6&&v.archive.every(a=>a&&Object.keys(a).length===6&&
        bounded(a.path,3)&&counts(a.steps,10)&&log(a.traces)&&bounded(a.ending,3)&&bounded(a.since,8640000000000000)&&bounded(a.gen,1e6));
  }
  if(key==="alien"){
    const r=v.run;
    if(!bounded(v.cleared,5)||!Array.isArray(v.changes)||v.changes.length!==5||!v.changes.every(n=>bounded(n,1e6)))return false;
    const hasFirst=r!=null&&Object.hasOwn(r,"first");
    return r===null||!!r&&Object.keys(r).length===(hasFirst?6:5)&&(!hasFirst||r.level===5&&bounded(r.first,9))&&
      bounded(r.level,Math.min(5,v.cleared+1))&&r.level>0&&
      typeof r.id==="string"&&/^alien-[a-z0-9-]{1,52}$/.test(r.id)&&bounded(r.seed,4294967295)&&
      bounded(r.law,[0,9,89,119,109,109][r.level])&&r.law>=[0,0,10,110,10,0][r.level]&&
      Array.isArray(r.log)&&r.log.length<=120&&r.log.every(e=>Array.isArray(e)&&e.length===3&&
        bounded(e[0],31)&&bounded(e[1],1)&&bounded(e[2],2));
  }
  if(key==="mimic"){
    const event=e=>Array.isArray(e)&&e.length===8&&e.every((n,i)=>bounded(n,[5,15,15,1,1,3600000,1,6][i]))&&e[1]!==e[2];
    if(!bounded(v.cleared,5)||!Array.isArray(v.best)||v.best.length!==5||
      !v.best.every((n,i)=>bounded(n,6)&&(i<v.cleared?n>=2:n===0))||
      !Array.isArray(v.recent)||v.recent.length>96||!v.recent.every(event))return false;
    const r=v.run;
    return r===null||!!r&&typeof r==="object"&&Object.keys(r).length===7&&
      bounded(r.level,Math.min(v.cleared+1,5))&&r.level>0&&typeof r.id==="string"&&/^mimic-[a-z0-9-]{1,52}$/.test(r.id)&&
      bounded(r.ms,86400000)&&bounded(r.seed,4294967295)&&bounded(r.energy,9)&&r.energy>0&&
      bounded(r.lens,6)&&Array.isArray(r.events)&&r.events.length<6&&r.events.every(event);
  }
  if(key==="mine")return bounded(v.kept,3e8)&&bounded(v.broken,3e8)&&v.kept+v.broken<=v.games*3&&
    bounded(v.hero,5)&&typeof v.gold==="boolean"&&bounded(v.games,1e8)&&bounded(v.wins,v.games)&&
    bounded(v.best,1e5)&&Array.isArray(v.totals)&&v.totals.length===6&&v.totals.every(k=>bounded(k,v.games*7))&&
    (!v.gold||v.totals[v.hero]>=5)&&Array.isArray(v.recent)&&v.recent.length<=32&&
    v.recent.every(id=>typeof id==="string"&&/^[a-z0-9-]{1,48}$/i.test(id));
  if(key==="heist")return bounded(v.xp,1e11)&&bounded(v.runs,1e8)&&bounded(v.wins,v.runs)&&bounded(v.best,1e5)&&
    bounded(v.collection,2**22-1)&&bounded(v.site,5)&&bounded(v.style,5)&&v.xp>=heistMilestones[v.style]&&
    Array.isArray(v.recent)&&v.recent.length<=32&&v.recent.every(id=>typeof id==="string"&&/^[a-z0-9-]{1,48}$/i.test(id));
  if(key==="gauntlet")return bounded(v.cleared,6)&&bounded(v.perfect,(1<<v.cleared)-1)&&bounded(v.survival,1e8);
  if(key==="prix"){
    const arr=(a,n,max)=>Array.isArray(a)&&a.length===n&&a.every(x=>bounded(x,max));
    return bounded(v.season,120000)&&arr(v.scores,5,16200)&&arr(v.wins,5,1e8)&&arr(v.splits,15,5400)&&
      v.scores.every((t,i)=>!t||(t>=900&&(i===0||v.scores[i-1]>0)))&&
      v.splits.every(t=>!t||t>=300)&&Array.isArray(v.medals)&&v.medals.length<=120&&
      v.medals.every((n,i)=>bounded(n,v.season)&&(!i||n>v.medals[i-1]));
  }
  if(key==="circuit")return bounded(v.cups,5)&&bounded(v.races,1e8)&&v.races>=v.cups&&Array.isArray(v.bests)&&
    v.bests.length===15&&v.bests.every(t=>bounded(t,1500));
  if(key==="revenge")return bounded(v.phase,2)&&bounded(v.wins,1e8)&&bounded(v.perfect,v.phase);
  return bounded(v.step,5)&&bounded(v.lead,2)&&bounded(v.ending,3)&&bounded(v.archive,7)&&
    !!v.lead===(v.step>0) && !!v.ending===(v.step===5) && (!v.ending||!!(v.archive & (1<<(v.ending-1))));
}
export function adventure(read,key){
  const saved=read(key,null);
  if(!validAdventure(key,saved))return newSave[key]();
  if(key==="prix"&&saved.season<monthKey())return {...newSave.prix(),wins:saved.wins,medals:saved.medals,splits:saved.splits};
  return saved;
}
export function raceScore(state,index,rounds){
  if(!planets[index]||index>state.cups||rounds.length!==9||!rounds.every(t=>t===null||bounded(t,1500)&&t>=100))throw Error("Incomplete race");
  const bests=state.bests.slice(), pace=planets[index][3];
  const splits=[0,1,2].map(i=>{
    const trials=rounds.slice(i*3,i*3+3);
    const time=trials.includes(null)?null:Math.round(trials.reduce((a,b)=>a+b)/3);
    const target=pace+[30,0,-25][i],slot=index*3+i,prior=bests[slot];
    if(time&&(!prior||time<prior))bests[slot]=time;
    return {time,prior,target,won:time!==null&&time<=target};
  });
  const wins=splits.filter(s=>s.won).length;
  return {splits,wins,next:{...state,races:state.races+1,bests,cups:Math.max(state.cups,wins>=2?index+1:0)}};
}
export function packetWave(phase,rand=Math.random){
  const shuffle=list=>{
    for(let i=list.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
    return list;
  };
  return shuffle([true,true,true,true,false,false]).map((pass,i)=>{
    const lane=phase?Math.floor(rand()*3):0;
    const cells=phase?[false,true,rand()<.5]:[pass];
    cells[lane]=pass;
    if(phase)cells[(lane+1+i%2)%3]=!pass;
    return {lane,cells,pass};
  });
}
export function phaseScore(state,decisions){
  if(decisions.length!==6||decisions.filter(d=>!d.pass).length!==2)throw Error("Incomplete wave");
  const hits=decisions.filter(d=>d.right).length;
  const held=decisions.filter(d=>!d.pass&&d.right).length;
  const clear=held===2&&hits>=5,won=clear&&state.phase===2;
  const perfect=state.perfect+Number(hits===6);
  return {hits,held,clear,won,flawless:won&&perfect===3,next:clear?
    {...state,phase:won?0:state.phase+1,perfect:won?0:perfect,wins:state.wins+Number(won)}:state};
}
export function investigate(state,choice=0){
  const {step}=state;
  if(step===5)return {...newSave.transmission(),archive:state.archive};
  if(!step&&![1,2].includes(choice)||step===4&&![1,2,3].includes(choice))throw Error("Choose a lead or a verdict");
  if(!step)return {...state,step:1,lead:choice};
  if(step===4)return {...state,step:5,ending:choice,archive:state.archive|(1<<(choice-1))};
  return {...state,step:step+1};
}
