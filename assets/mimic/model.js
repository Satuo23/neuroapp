// The encounter is reconstructed from a saved seed and the last 96 decisions.
// The answer is fixed before frame one. No tilt, camera or biometric input.
export const stages=[
  {title:"Awakening",name:"Lumen",color:"#63f6ff",line:"A pulse came back from empty space. It knew our call sign.",tip:"Watch the symbols in order. One exact match counts.",boss:"Lumen hides a signal in the last pulse. Watch to the end."},
  {title:"Recognition",name:"Prism",color:"#66ffd0",line:"The second creature bends our signal back on itself.",tip:"Look for reversed shapes and single-symbol mutations.",boss:"Prism flips the outside symbols. A reflection is a decoy."},
  {title:"Deception",name:"Eidolon",color:"#fa99ff",line:"That signal is familiar. It was your target a moment ago.",tip:"Only the current target counts. The pulse speed can change.",boss:"Eidolon echoes earlier targets and changes tempo."},
  {title:"Invasion",name:"Chorus",color:"#ffb879",line:"Two organisms. One heartbeat. They are speaking over each other.",tip:"Check both rows. The full match must be in a single row.",boss:"Chorus splits its signal between two channels. Never join the rows."},
  {title:"The Mirror",name:"The Mirror",color:"#cdc3ff",line:"You thought you were studying me. I was studying you.",tip:"The scanner rebuilds challenges from your own recent decisions.",boss:"Your most difficult signals return. Break the imitation."}
];
export const tactics=["Near match","Mirror image","Old target","Tempo shift","Two channels","Final pulse"];
export const codes=["TOS","TSO","OTS","STO","OST","SOT","TOD","DTO","SDO","DTS","OTD","SOD","DOT","ODS","STD","DOS"];
const scripts=[[0,0,5,5,0,5],[1,0,1,1,5,1],[2,3,2,3,2,3],[4,4,4,4,4,4]];
const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
const median=a=>{
  const b=a.slice().sort((x,y)=>x-y),n=b.length;
  return n?Math.round((b[Math.floor(n/2)]+b[Math.floor((n-1)/2)])/2):null;
};
// A later checkpoint needs its original decision history to reconstruct its next scan.
export function replayState(saved,full){
  const held=!full&&saved.run?.level>1;
  return {
    checkpoint:held?saved.run.level:0,
    initial:held?{...saved,run:null}:saved,
    persist:next=>held?{...saved,best:next.best}:next
  };
}
export function start(save,level,seed,id,full=true){
  if(!Number.isInteger(level)||level<1||level>Math.min(full?5:1,save.cleared+1))return save;
  return {...save,run:{level,id,seed,ms:0,energy:5,events:[],lens:0}};
}
const right=e=>e[3]===e[4];
export function profile(events){
  const answered=events.length,good=events.filter(right),positive=events.filter(e=>e[3]);
  const falseAlarms=events.filter(e=>!e[3]&&e[4]).length;
  const misses=positive.filter(e=>!e[4]).length;
  const bets=events.filter(e=>e[6]);
  const clean=good.filter(e=>!e[7]).map(e=>e[5]);
  const rows=tactics.map((name,i)=>{
    const trials=events.filter(e=>e[0]===i),n=trials.length;
    const correct=trials.filter(right).length;
    // Downweight older play and regularise sparse data. Choice time is
    // only a tie-breaker. Assisted decisions do not count toward speed.
    let total=0,loss=0;
    for(const e of trials){
      total=total*.89+1;
      loss=loss*.89+(right(e)?0:1)+(e[7]?.12:Math.min(e[5]/40000,.09));
    }
    return {name,i,n,correct,risk:n?clamp((loss+.35)/(total+1),.025,1):0};
  });
  const ranked=rows.filter(r=>r.n).sort((a,b)=>b.risk-a.risk||b.n-a.n||a.i-b.i);
  return {answered,correct:good.length,hits:positive.length-misses,misses,falseAlarms,
    absent:answered-positive.length,rt:median(clean),bets:bets.length,betsWon:bets.filter(right).length,
    rows,ranked,weights:rows.map(r=>r.risk)};
}
function random(seed){
  let x=seed>>>0;
  return n=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return Math.floor(x/4294967296*n)};
}
export function challenge(save){
  const {level,seed,events}=save.run,turn=events.length,boss=turn>=3;
  const pick=random(seed+turn*2654435761);
  const model=profile(save.recent),past=save.recent.slice().reverse();
  const strongest=model.ranked[0];
  let family=scripts[level-1]?.[turn]??[0,1,2,4,3,5][turn];
  // The Mirror revisits three weaknesses, then converges on the hardest.
  const eligible=model.ranked.filter(r=>level===5||level===4&&r.i===4||
    level===3&&r.i!==4||level===2&&[0,1,5].includes(r.i)||level===1&&[0,5].includes(r.i));
  const adaptive=eligible.length>0&&(level===5||boss&&turn===4||turn===1&&level>1);
  if(adaptive)family=eligible[level===5?[0,1,2,0,1,0][turn]%Math.min(3,eligible.length):0].i;
  const repeat=adaptive&&past.find(e=>!right(e)&&e[0]===family&&(level!==1||e[1]<6&&e[2]<6));
  const old=past[0]?.[1];
  let target=repeat?repeat[1]:pick(level===1?6:codes.length);
  if(target===old&&!repeat)target=(target+1)%(level===1?6:codes.length);
  if(family===2&&target===old)target=(target+1)%codes.length;
  if(family===1&&codes.indexOf([...codes[target]].reverse().join(""))<0)target=target%6;
  const word=codes[target],patterns=codes.map((_,i)=>i).slice(0,level===1?6:codes.length);
  const differs=i=>[...codes[i]].filter((v,k)=>word[k]!==v).length;
  const sorted=patterns.filter(i=>i!==target).sort((a,b)=>differs(a)-differs(b));
  const reversed=codes.indexOf([...word].reverse().join(""));
  const exactMirror=()=>reversed>=0?reversed:sorted[0];
  let foil=family===1?exactMirror():family===2&&old!=null?old:family===0&&level===1?
    codes.indexOf(word[1]+word[0]+word[2]):sorted[pick(Math.min(2,sorted.length))];
  if(repeat&&family!==2&&repeat[2]!==target)foil=repeat[2];
  if(foil===target)foil=sorted[0];
  const dual=family===4||level===4;
  const length=(dual?4:level===1?4:5)+(boss?1:0);
  const present=!!pick(2);
  const answer=present?(family===5?length-1:pick(length)):-1;
  const channel=dual?pick(2):0;
  const decoy=family===5&&!present?length-1:(answer+1+pick(length-1))%length;
  const base=[850,740,705,870,dual?800:660][level-1]-(boss?55:0);
  const frames=Array.from({length},(_,j)=>{
    const previous=sorted[pick(sorted.length)];
    const candidates=sorted.filter(q=>q!==previous);
    const rows=dual?[previous,candidates[pick(candidates.length)]]:[previous];
    if(j===decoy)rows[dual?1-channel:0]=foil;
    if(j===answer)rows[channel]=target;
    if(dual&&rows[0]===rows[1])rows[channel]=sorted.find(v=>v!==rows[1-channel]);
    const tempo=family===3||level===3||level===5&&boss;
    const ms=tempo?Math.round(base*[1.22,.76,1,.71,1.16,.87][(j+turn)%6]):base;
    return {rows,ms};
  });
  return {level,turn,seed,boss,target,foil,family,frames,answer,channel,dual,present,
    repeated:!!repeat,adaptive,focus:strongest?.i??-1};
}
export function xray(save,index){
  const run=save.run;
  if(!run||run.lens||run.energy<=1||!Number.isInteger(index)||index<0||index>=challenge(save).frames.length)return save;
  return {...save,run:{...run,lens:index+1,energy:run.energy-1}};
}
// Event fields: challenge family, target, lure, expected, response, choice ms,
// overcharge, inspected frame (one-based). Only one result per round.
export function respond(save,scan,choice,rt,wager,at=Date.now()){
  const run=save.run;
  if(!run||run.seed!==scan.seed||run.events.length!==scan.turn||run.level!==scan.level||typeof choice!=="boolean")return null;
  const active=challenge(save);
  if(active.target!==scan.target||active.present!==scan.present||active.family!==scan.family)return null;
  const used=wager&&run.energy>=2?1:0,correct=choice===active.present;
  const elapsed=Number.isFinite(rt)?clamp(Math.round(rt),0,3600000):0;
  const event=[active.family,active.target,active.foil,+active.present,+choice,elapsed,used,run.lens];
  const events=[...run.events,event],energy=clamp(run.energy+(correct?(used?3:1):(used?-2:-1)),0,9);
  const strikes=events.slice(3).filter(right).length;
  const done=!energy||events.length===6,won=done&&energy>0&&strikes>=2;
  const next={...save,at,recent:[...save.recent,event].slice(-96),run:done?null:{...run,events,energy,lens:0}};
  if(won){
    next.cleared=Math.max(next.cleared,run.level);
    next.best=save.best.slice();
    next.best[run.level-1]=Math.max(next.best[run.level-1],events.filter(right).length);
  }
  return {save:next,done,won,energy,correct,strikes,events,delta:energy-run.energy};
}
export function session(result,run,date,localDay,seconds){
  if(!result.done||result.events.length!==6)return null;
  return {id:run.id,date,localDay,seconds,mode:"The Mimic",variant:stages[run.level-1].title,
    game:20,level:run.level,completed:true,trials:result.events.map(([family,target,foil,present,choice,rt,bet,lens],i)=>({
      condition:tactics[family],level:run.level,correct:present===choice,rt:lens?null:rt,
      choice:choice?"Present":"Absent",target:!!present,boss:i>=3,inspected:!!lens,overcharged:!!bet,
      note:codes[target]+(lens?" · X-ray":"")
    }))};
}
