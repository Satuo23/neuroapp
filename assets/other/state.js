export const games=["duel","fusion","trial"];
// Changing membership never overwrites the active opponent or earned endings.
export function editTimeline(s,action,i,full){
  if(!Number.isInteger(i)||i<0)return s;
  if(action==="select"&&i<=(full?3:1))return {...s,path:i};
  if(action!=="train"||!full||i>2||s.steps[i]>=10)return s;
  const steps=s.steps.slice();
  steps[i]++;
  return {...s,steps,path:i+1};
}
export function complete(s,key,result){
  const i=games.indexOf(key);
  if(i<0)return s;
  const wins=s.wins.slice(),best=s.best.slice();
  if(result.won)wins[i]=Math.min(1e6,wins[i]+1);
  best[i]=Math.max(best[i],Math.min(100,Math.round(result.score||0)));
  const rows=key==="duel"?(result.traces||[]).map(({choice,answer,correct,rt})=>({choice,answer,correct,rt:Number.isFinite(rt)?Math.min(36e5,Math.max(0,Math.round(rt))):null})):[];
  return {...s,wins,best,traces:s.traces.concat(rows).slice(-48)};
}
export const ready=(s,count)=>count===7&&s.wins.every(Boolean);
export const trained=(s,idx,at=Date.now())=>Math.min(10,s.steps[idx]+(s.ending===2&&s.path===idx+1?Math.max(0,Math.floor((at-s.since)/86400000)):0));
function snapshot({steps,traces,path,ending,since,generations}){
  return {steps,traces,path,ending,since,gen:generations};
}
export function choose(s,count,n,at=Date.now()){
  if(!ready(s,count)||![1,2,3].includes(n))return s;
  const archive=[snapshot(s),...s.archive].slice(0,6);
  return {...s,ending:n,archive,since:at,path:n===3?0:s.path||3,
    traces:n===3?[]:s.traces,steps:n===3?[0,0,0]:s.steps,
    generations:Math.min(1e6,s.generations+1)};
}
export function restore(s,i){
  const copy=s.archive[i];if(!copy)return s;
  const {gen,...data}=copy;
  return {...s,...data,archive:[snapshot(s),...s.archive.filter((_,j)=>j!==i)],generations:gen};
}
