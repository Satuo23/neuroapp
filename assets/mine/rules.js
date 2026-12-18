import {stock,bidLimit,keyWinners,keyReturns,planJump} from "./keys.js";
import {dealRounds,startDeals,negotiate,privateDeal,sealedDeals,dealTick,botPledge,reputation} from "./deals.js";
// MINE! The clock and scoring are shared by local crews and the room server.
export const names=["Rocco","Scarlett","Don Frost","Midnight","Big Bao","Dash"];
export const prizes=["Diamond","Crown","Gold"];
export const quips=["Ha ha!","Trust me","Oh no!","Easy!","Hmm…"];
export const base=[1000,600,300];
export const PICK=5000,SHOW=4400,INTRO=2600,ROUNDS=7;
export const unlockAt=5;
const valid=(n,size)=>Number.isInteger(n)&&n>=0&&n<size;
const rand=n=>Math.floor(Math.random()*n);
export function character(want,others){
  const free=names.map((_,i)=>i).filter(i=>!others.some(p=>p?.hero===i));
  return free.includes(want)?want:free[rand(free.length)];
}
export function player(hero,gold=false,bot=false){
  return {hero,gold:gold===true,bot,score:0,keys:stock,grabs:0,trust:{kept:0,broken:0},signal:-1,quip:-1,said:0};
}
export function start(people,size,now,match=1){
  const players=people.map(p=>player(p.hero,p.gold,p.bot));
  while(players.length<Math.min(6,size))players.push(player(character(-1,players),false,true));
  const receipt=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
  return {phase:"intro",deadline:now+INTRO,players,match,receipt,round:1,history:[],values:base.slice(),
    choices:players.map(()=>-1),bids:players.map(()=>0),seq:players.map(()=>0),social:players.map(()=>({point:0,quip:0})),votes:[]};
}
export function evaluate(values,picks,bids=picks.map(()=>0)){
  const counts=values.map((_,n)=>picks.filter(x=>x===n).length);
  const winners=keyWinners(picks,bids);
  const earnings=picks.map((n,i)=>winners[n]===i?values[n]:0);
  const next=values.map((v,n)=>winners[n]>=0?base[n]:v+base[n]/2);
  return {counts,earnings,next};
}
// Four personalities reason about public signals and earlier reveals only.
// Keep a random component so that even a familiar rival can surprise you.
export function decide(style,i,values,signals,history,random=Math.random){
  const high=Math.max(...values);
  const scores=values.map((v,n)=>{
    const crowd=signals.filter((z,j)=>j!==i&&z===n).length;
    let demand=0;
    for(const [age,h] of history.slice(-4).reverse().entries()){
      for(let j=0;j<h.picks.length;j++){
        if(j===i)continue;
        if(h.picks[j]===n)demand+=.42/(1+age);
        if(h.signals[j]===signals[j]&&signals[j]>=0&&h.picks[j]===n)demand+=.29;
      }
    }
    const weight=v/high;
    return [weight*3-.35*crowd,1.3-weight-.55*crowd-.21*demand,
      weight*1.3-.65*demand-.48*crowd,0][style]+random()*(style===0?.85:1.15);
  });
  return scores.indexOf(Math.max(...scores));
}
function beginPick(s){
  if(s.phase!=="deal")s.offers=null;
  s.deadline+=PICK;s.phase="pick";
  s.choices.fill(-1);s.bids.fill(0);s.seq.fill(0);s.social=s.players.map(()=>({point:0,quip:0}));
  s.plans=s.players.map(p=>{
    p.signal=p.quip=-1;p.said=0;
    return {at:s.deadline-4550+rand(2000),commit:s.deadline-1700+rand(1350),
      bluff:Math.random()<.68,quip:Math.random()<.33?rand(quips.length):-1};
  });
}
function automate(s,now){
  let changed=false;
  for(const [i,p] of s.players.entries()){
    if(!p.bot)continue;
    const plan=s.plans[i],style=[2,2,0,1,0,3][p.hero];
    if(now>=plan.at){
      plan.at=Infinity;
      if(plan.bluff){
        p.signal=rand(3);
        changed=true;
      }
      if(plan.quip!==-1){p.quip=plan.quip;p.said=now;changed=true;}
    }
    if(now>=plan.commit&&s.choices[i]===-1){
      const instinct=decide(style,i,s.values,s.players.map(x=>x.signal),s.history);
      const {players,history,values,round}=s;
      const play=planJump({players,history,values,round,rounds:ROUNDS},i,instinct,botPledge(s,i));
      s.choices[i]=play.choice;s.bids[i]=play.bid;
    }
  }
  return changed;
}
function reveal(s){
  const picks=s.choices.slice();
  const bids=picks.map((n,i)=>n<0?0:s.bids[i]);
  const {counts,earnings,next}=evaluate(s.values,picks,bids);
  const h={picks,bids,counts,earnings,deals:sealedDeals(s),signals:s.players.map(p=>p.signal),values:s.values.slice()};
  h.refunds=keyReturns(h,s.players.map(p=>p.keys),s.round===ROUNDS);
  s.history.push(h);
  s.players.forEach((p,i)=>{
    p.keys+=h.refunds[i]-bids[i];
    p.trust=reputation(s.history,i);
    p.score+=earnings[i];
    if(earnings[i])p.grabs++;
    p.signal=p.quip=-1;
  });
  s.next=next;s.phase="reveal";s.deadline+=SHOW;
}
function upcoming(s){
  return s.next.map(v=>s.round+1===ROUNDS?v*2:v);
}
export function advance(s,now){
  let changed=false;
  while(s.phase!=="end"){
    if(s.phase==="deal"&&dealTick(s,now))changed=true;
    if(s.phase==="pick"&&automate(s,now))changed=true;
    if(now<s.deadline)break;
    changed=true;
    if(s.phase==="intro"||s.phase==="deal")beginPick(s);
    else if(s.phase==="pick")reveal(s);
    else if(s.round===ROUNDS)s.phase="end";
    else{
      s.values=upcoming(s);
      s.round++;
      if(dealRounds.includes(s.round))startDeals(s);else beginPick(s);
    }
  }
  return changed;
}
export function move(s,i,d,now){
  if(s.round!==d.round||s.match!==d.match||now>=s.deadline)return false;
  const p=s.players[i];
  if(!p||p.bot)return false;
  if(s.phase==="deal")return negotiate(s,i,d,now);
  if(s.phase!=="pick")return false;
  // Public signals can arrive before an earlier private tap. Each action
  // has its own sequence so a bluff never undoes or acknowledges a pick.
  if(!Number.isSafeInteger(d.seq)||!["pick","point","quip"].includes(d.op))return false;
  if(d.seq<=(d.op==="pick"?s.seq[i]:s.social[i][d.op]))return false;
  if(d.op==="pick"&&valid(d.n,3)){
    const bid=d.bid===undefined?0:d.bid;
    if(!valid(bid,bidLimit+1)||bid>p.keys)return false;
    s.choices[i]=d.n;s.bids[i]=bid;
  }
  else if(d.op==="point"&&valid(d.n,3))p.signal=d.n;
  else if(d.op==="quip"&&valid(d.n,quips.length)&&(!p.said||now-p.said>=650)){
    p.quip=d.n;p.said=now;
  }else return false;
  if(d.op==="pick")s.seq[i]=d.seq;else s.social[i][d.op]=d.seq;
  return true;
}
export function view(s,i){
  const {phase,round,deadline,match,players,values,votes}=s;
  return {phase,round,deadline,match,players:players.map(p=>({...p,trust:{...p.trust}})),values:values.slice(),votes:votes.slice(),
    preview:phase==="reveal"&&round<ROUNDS?upcoming(s):null,
    trail:s.history.slice(-2).map(h=>h.picks.slice()),
    bid:phase==="pick"?s.bids[i]:0,deal:privateDeal(s,i),choice:s.choices[i],ack:s.seq[i],revision:Math.max(s.seq[i],s.social[i].point,s.social[i].quip),last:phase==="reveal"||phase==="end"?s.history.at(-1):null,
    ...(phase==="end"?{receipt:s.receipt,history:s.history}:{} )};
}
export function record(profile,s,i){
  if(s.phase!=="end"||!s.receipt||profile.recent.includes(s.receipt))return;
  const me=s.players[i],totals=profile.totals.slice();
  const won=me.score>0&&s.players.every((p,j)=>i===j||p.score<me.score);
  totals[me.hero]+=me.grabs;
  const {kept,broken}=reputation(s.history,i);
  return {...profile,kept:(profile.kept||0)+kept,broken:(profile.broken||0)+broken,at:Date.now(),games:profile.games+1,wins:profile.wins+Number(won),
    best:Math.max(me.score,profile.best),totals,recent:[s.receipt,...profile.recent].slice(0,32)};
}
