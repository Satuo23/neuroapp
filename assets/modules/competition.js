// Pilot pace is reproducible. The same nine gates cost each rival the same
// number of milliseconds on a retry, regardless of the player's results.
export const pilots=[
  ["Kite","#9ddfff","Catch me in the clouds.","Last time you found a shortcut."],
  ["Yuki","#68ffe0","Ice rewards patience.","I remember your perfect line."],
  ["Ember","#ff9d63","Leave a little in the tank.","You beat me at my own game."],
  ["Nyx","#e2a6ff","Save your best for the last turn.","I’ve been studying your last win."],
  ["Helios","#ffdb71","Nobody owns the rings.","You took my crown once. Try it again."]
];
export const weather=["Solar wind","Snow flurries","Ember storm","Night rain","Ring dust"];
const points=[12,9,7,5,3,1];
const rank=rows=>rows.sort((a,b)=>a.ms-b.ms||a.id-b.id);
export function pilotTime(planet,pilot,gate){
  const base=[432,398,373,344,324][pilot];
  const local=planet===pilot?-37:0;
  const shift=((gate*29+planet*17+pilot*13)%61)-30;
  return base+local+shift+(2-planet)*8;
}
export function order(planet,times){
  return rank([{id:0,ms:times.reduce((a,b)=>a+b,0)},...pilots.map((p,i)=>({
    id:i+1,ms:times.reduce((a,_,g)=>a+pilotTime(planet,i,g),0)
  }))]);
}
export function standings(scores){
  const rows=Array.from({length:6},(_,id)=>({id,ms:0,points:0}));
  scores.forEach((best,index)=>{
    if(!best)return;
    order(index,[best,0,0,0,0,0,0,0,0]).forEach(({id,ms},pos)=>{
      rows[id].points+=points[pos];rows[id].ms+=ms;
    });
  });
  return rows.sort((a,b)=>b.points-a.points||a.ms-b.ms||a.id-b.id);
}
export function finishPrix(save,index,times){
  if(!Number.isInteger(index)||index<0||index>4||(index&&!save.scores[index-1])||
    times.length!==9||!times.every(n=>Number.isInteger(n)&&((n>=100&&n<=1500)||n===1800)))throw Error("Invalid grand prix");
  const finish=order(index,times),pos=finish.findIndex(r=>!r.id);
  const next=structuredClone(save),prior=next.scores[index],ms=finish[pos].ms;
  next.scores[index]=prior?Math.min(prior,ms):ms;
  for(const pilot of finish.slice(pos+1))next.wins[pilot.id-1]++;
  const sectors=[0,1,2].map(i=>{
    const slot=index*3+i,previous=save.splits[slot],sum=times.slice(i*3,i*3+3).reduce((a,b)=>a+b);
    next.splits[slot]=previous?Math.min(previous,sum):sum;
    return {sum,previous};
  });
  const table=standings(next.scores);
  const trophy=next.scores.every(Boolean)&&!table[0].id&&!save.medals.includes(save.season);
  if(trophy)next.medals=[...save.medals,save.season].slice(-120);
  return {finish,pos,ms,prior,next,sectors,table,trophy};
}

// The instructions, cue display and scoring all use this same packet plan.
export const guardians=[
  ["Phantom","Echo ruins","#84f7ef","Take the real signal. Leave my echoes.","Tap OPEN only in the lane with a diamond. Ignore the copies, even when they say OPEN."],
  ["Hydra","Verdant falls","#95fba7","One head watches every gate.","Tap every OPEN lane, in any order. If all three say LOCK, wait."],
  ["Chronos","The clockwork sun","#ffd887","My last second is shorter than my first.","Tap OPEN. Wait on LOCK. Each packet arrives with a shorter time limit."],
  ["Mirage Prime","Mirror palace","#eba1ff","Even your rules have a reflection.","Follow the rule above the lanes. It can flip to LOCK. Tap only the named word."],
  ["Eclipse","The dark corona","#ffa478","When the light dies, trust your ears.","On visual gates tap OPEN. On sound gates tap for a high chime and wait for a low one."],
  ["The Architect","Infinity vault","#a4d9ff","I designed every test you passed.","Follow the changing rule. Watch for marked lanes, double taps on different lanes, reversals and chimes."]
];
export const relics=["Prism veil","Jade fang","Sun dial","Twin mirror","Black halo","Infinity key"];
// Two holds per encounter. Keep the double-lane waves and a mix of chimes.
export function holdPlan(boss,rand=Math.random){
  const pick=pool=>pool[Math.floor(rand()*pool.length)];
  if(boss===4)return [pick([0,2,4]),pick([1,3,5])];
  if(boss===5)return [pick([0,2,4]),pick([3,5])];
  const pool=boss===1?[1,2,4,5]:[0,1,2,3,4,5];
  const first=pick(pool);
  return [first,pick(pool.filter(n=>n!==first))];
}
export function encounter(boss,wave,visual=false,cycle=0,rand=Math.random,holds=holdPlan(boss,rand)){
  const phase=boss===5?[0,1,3,4,2,4][wave]:boss;
  const audio=phase===4&&(boss===5||wave%2===1);
  const flip=phase===3&&(boss===5||wave%3!==0);
  const marked=phase===0,hydra=phase===1;
  const size=marked||hydra||flip?3:1;
  const slot=Math.floor(rand()*size);
  const pick=flip?"LOCK":"OPEN",avoid=flip?"OPEN":"LOCK";
  const lanes=Array(size).fill(avoid);
  if(marked)lanes[(slot+1)%3]=pick;
  if(!holds.includes(wave)){
    lanes[slot]=pick;
    if(hydra&&(wave%3===0||boss===5))lanes[(slot+1)%3]=pick;
  }
  const targets=lanes.flatMap((label,i)=>label===pick&&(!marked||i===slot)?[i]:[]);
  const limit=Math.max(size===3?1100:780,(phase===2?2050-200*wave:hydra?2350:size===3?1850:1550)-cycle*95);
  const rule=audio?(visual?"Tap HIGH · Wait on LOW":"High chime = tap · Low = wait"):
    marked?"◆ only · Tap OPEN":hydra?"Tap all OPEN lanes":flip?"Reversed · Tap LOCK":"Tap OPEN";
  return {lanes,targets,marked:marked?slot:-1,rule,audio,visual,limit};
}
export function verdict(packet,taps,expired=false){
  if(taps.some(i=>!packet.targets.includes(i)))return "wrong";
  if(!packet.targets.length)return expired?"hit":"waiting";
  if(packet.targets.every(i=>taps.includes(i)))return "hit";
  return expired?"miss":"waiting";
}
export function clearGuardian(state,id,hits){
  if(!Number.isInteger(id)||!Number.isInteger(hits)||id>state.cleared||id<0||id>=6||hits<5||hits>6)return state;
  return {...state,cleared:Math.max(id+1,state.cleared),perfect:state.perfect|(hits===6?1<<id:0)};
}
