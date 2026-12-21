// Rounds are reproducible until answered, including an interrupted audio track.
export const threshold=total=>Math.round(total*.7);
export const hits=rows=>rows.filter(r=>r.correct).length;
export const roundSeed=run=>(run.seed+Math.imul(run.log.length,0x9e3779b1))>>>0;
export function sequence(seed){
  return ()=>{
    let z=seed+=0x6D2B79F5;
    z=Math.imul(z^z>>>15,z|1);
    z^=z+Math.imul(z^z>>>7,z|61);
    return ((z^z>>>14)>>>0)/4294967296;
  };
}
export function start(save,level,seed,id){
  if(!Number.isInteger(level)||level<1||level>Math.min(5,save.cleared+1))return save;
  return {...save,run:{level,id,seed,log:[],ms:0}};
}
const text=(value,limit)=>String(value??"").replaceAll("<","‹").replaceAll(">","›").slice(0,limit);
export function settle(save,token,total,input,elapsed){
  const r=save.run;
  if(!r||token!==roundSeed(r)||r.log.length>=total||typeof input?.correct!=="boolean")return null;
  const row={correct:input.correct,tag:text(input.tag,64),detail:text(input.detail,400),choice:text(input.choice,100),
    rt:Number.isFinite(input.rt)?Math.round(Math.min(3600000,Math.max(input.rt,0))):null};
  const log=[...r.log,row],ms=Math.min(86400000,r.ms+Math.round(Math.max(0,elapsed)));
  const score=hits(log),done=log.length===total,won=done&&score>=threshold(total);
  const next={...save,run:done?null:{...r,log,ms}};
  if(won){
    next.cleared=Math.max(save.cleared,r.level);
    next.best=save.best.slice();
    next.best[r.level-1]=Math.max(score,next.best[r.level-1]);
  }
  return {log,row,ms,score,done,won,next};
}
export function session(id,mission,run,result,stamp,localDay){
  if(!result.done)return null;
  return {id:run.id,game:id,date:stamp.toISOString(),localDay,level:run.level,
    mode:mission.title,variant:mission.levels[run.level-1].name,completed:true,seconds:Math.round(result.ms/100)/10,
    trials:result.log.map(t=>({level:run.level,correct:t.correct,rt:t.rt,choice:t.choice,condition:t.tag,note:t.detail}))};
}
export function echo(sessions,id,mission,level){
  const stage=mission.levels[level-1];
  return sessions.filter(s=>s.game===id&&s.mode===mission.title&&s.variant===stage.name&&s.completed&&
    s.level===level&&s.trials.length===stage.rounds&&s.trials.every(t=>typeof t.correct==="boolean"))
    .sort((a,b)=>hits(b.trials)-hits(a.trials))[0]?.trials.map(t=>({correct:t.correct}))||[];
}
