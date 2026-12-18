import {starter,match,ready,command} from "./rules.js";
import {nouns} from "./art.js";

// Use the normal locks and input path. Give each of the first three
// single-lock targets a predictable position in this practice room only.
export function lesson(now){
  const s=match();
  ready(s,0,now,{kit:starter});ready(s,1,now,{kit:starter});
  s.t=s.last=0;
  for(const [n,art] of [[4,10],[2,11],[6,4]]){
    const old=s.cases.find(c=>c.art===art);
    if(old)old.art=s.cases[n].art;
    s.cases[n]={tier:1,owner:-1,art,value:200,kinds:["sigil"]};
    for(const p of s.players)p.puzzles[n]=[{kind:"sigil",index:0,pattern:[0,4,1,2],grid:[2,6,3,0,8,4,5,1,7]}];
  }
  s.players[0].marks=[4,0,8];
  return s;
}
export function lessonRival(s){
  if(s.phase!=="play")return;
  const a=s.players[0],b=s.players[1];
  const act=(op,n)=>command(s,1,{op,n,seq:b.ack+1,epoch:b.epoch});
  if(!a.exit)s.until=s.t+180000;
  if(a.loot.length===2&&!b.score){act("go",6);act("power",1);}
  if(a.exit&&!b.exit)act("exit",0);
}
export function guide(s){
  if(s.run)return null;
  if(!s.players[0].score){
    if(s.target<0)return [1,"Go for gold","Tap the starred red brooch in the centre. Its price includes a private 150-credit bonus.","go-4"];
    const value=s.puzzle.pattern[s.puzzle.index];
    return [2,"Crack the lock","Follow the symbols from left to right. Tap the "+nouns[value]+" next. A miss restarts the lock.","key-"+s.puzzle.grid.indexOf(value)];
  }
  if(s.cases[2].owner<0){
    if(s.target<0)return [3,"One more prize","350 credits in hand. Tap the blue falcon at the top right. You’ll use a tool this time.","go-2"];
    return [4,"Use your Master Key","Tap Master Key below to skip one ordinary lock. Both of your tools are single use.","power-1"];
  }
  return [5,"Time to escape","Three thefts unlock the 1,200-credit Diamond. Tap Escape now to bank your 550 credits.","escape"];
}
export function coach(el,s){
  const step=guide(s);
  if(!step||el.step===step[3])return;
  el.step=step[3];
  el.querySelector(".mh-lesson").innerHTML=`<small>Practice ${step[0]} / 5 &nbsp; · &nbsp; ${step[1]}</small><p>${step[2]}</p>`;
  el.querySelector(".mh-guided")?.classList.remove("mh-guided");
  el.querySelector(`[data-mh="${step[3]}"]`)?.classList.add("mh-guided");
}
