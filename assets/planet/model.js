// Region development is a view of completed training. It never writes XP,
// changes a mission, or infers cognitive ability from a score.
import { activeGames } from "../modules/data.js";
import { canPlay } from "../modules/membership.js";
import { sector, worlds } from "../modules/universe.js";

const atlas = [
  ["Helios","Attention","focus","#6df4eb",-35,18,[2,1,4,5,6,3,8,9,10,11,12,13,14,15],
    ["signal beacon","power grid","solar towers","fusion spire"]],
  ["Meridian","Speed","bolt","#ffc36e",14,-9,[16,17,19,20,22],
    ["runway","launch towers","skyway","orbital port"]],
  ["Lyra","Language","network","#cea5ff",46,26,[29,30,31,32,33,34,36,38,39,23,35,37],
    ["transmitter","relay network","broadcast towers","resonance spire"]],
  ["Atlas","Memory","book","#75baff",-9,-39,[18,7,21],
    ["data vault","memory banks","library towers","grand archive"]],
  ["Prism","Flexibility","cube","#ff94b4",-146,20,[28,24,25,26,27,41,42],
    ["prism","crystal bridges","mirror district","crystal citadel"]],
  ["Haven","Observer","waves","#9cec86",136,-26,[40],
    ["garden","water terraces","moon grove","sky sanctuary"]],
];
export const stages=[1,3,7,15];
const byGame=new Map(atlas.flatMap((row,i)=>row[6].map(id=>[id,i])));
const active=new Set(activeGames.map(g=>g.id));
export function regionOf(run){
  return run && !run.tutorial && !run.assessment && !run.practice && run.completed!==false &&
    run.trials?.length ? byGame.get(run.game) : undefined;
}
// Number of regional visits in the first n training sessions, even for large histories.
function through(indices,n){
  let lo=0,hi=indices.length;
  while(lo<hi){
    const mid=(lo+hi)>>>1;
    if(indices[mid]<=n)lo=mid+1;else hi=mid;
  }
  return lo;
}
export function planetModel(player){
  const regions=atlas.map(([name,skill,glyph,color,lon,lat,ids,buildings],i)=>({
    i,name,skill,glyph,color,lon,lat,buildings,indices:[],
    games:ids.filter(id=>active.has(id))
  }));
  const visits=[], seen=new Map();
  for(const run of player.runs){
    const i=regionOf(run);
    if(i===undefined)continue;
    const region=regions[i];
    region.indices.push(visits.push({run,i}));
    seen.set(run.game,(seen.get(run.game)||0)+1);
  }
  for(const r of regions){
    const available=r.games.filter(canPlay);
    r.pick=available.sort((a,b)=>(seen.get(a)||0)-(seen.get(b)||0))[0];
  }
  const satellites=worlds.map((_,i)=>sector(player,i)).filter(w=>w.complete);
  const latest=visits.at(-1)?.i??0;
  function snapshot(n=visits.length){
    const step=Math.max(0,Math.min(visits.length,Math.floor(n)));
    const zones=regions.map(r=>{
      const count=through(r.indices,step);
      const level=stages.filter(x=>x<=count).length;
      return {...r,count,level,next:stages[level]??null};
    });
    return {step,zones,lit:zones.filter(z=>z.count).length,visit:visits[step-1]};
  }
  return {visits,latest,satellites,snapshot};
}
export function arrivalDetails(run,player){
  const i=regionOf(run);
  if(i===undefined||!player.awards.has(run.id))return;
  let count=0;
  for(const saved of player.runs){
    if(regionOf(saved)===i)count++;
    if(saved.id===run.id)break;
  }
  const [name,skill,,color,,,,buildings]=atlas[i];
  return {i,name,skill,color,building:buildings[stages.indexOf(count)],count};
}
