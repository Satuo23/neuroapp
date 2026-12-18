// Deal negotiation has its own clock. It never writes a player's secret pick.
export const DEAL=5500;
export const dealRounds=[2,4,7];
export function splitFor(values){
  return [0,1,2].sort((a,b)=>values[b]-values[a]).slice(0,2);
}
export function promiseFor(pair,i){
  return pair.from===i?pair.mine:pair.theirs;
}
export function audit(h,i){
  const pair=h.deals?.find(d=>d.from===i||d.to===i);
  if(!pair)return null;
  const prize=promiseFor(pair,i);
  return {peer:pair.from===i?pair.to:pair.from,prize,
    result:h.picks[i]===-1?"missed":h.picks[i]===prize?"kept":"broken"};
}
export function reputation(history,i){
  const tally={kept:0,broken:0};
  for(const h of history){
    const a=audit(h,i);
    if(a&&a.result!=="missed")tally[a.result]++;
  }
  return tally;
}
export function startDeals(s){
  s.phase="deal";
  s.offers=s.players.map(()=>null);
  s.deadline+=DEAL;
  s.inviteAt=s.deadline-DEAL+1800;
  s.choices.fill(-1);
}
const validPrize=n=>Number.isInteger(n)&&n>=0&&n<3;
function offer(s,i,j,mine,theirs,now){
  if(!Number.isInteger(j)||!s.players[j]||j===i||s.offers[j]||s.offers[i]||
    !validPrize(mine)||!validPrize(theirs)||mine===theirs)return false;
  s.offers[i]=s.offers[j]={from:i,to:j,mine,theirs,status:"pending",answerAt:now+480+Math.random()*420};
  return true;
}
export function negotiate(s,i,d,now){
  const pair=s.offers[i];
  if(!pair){
    if(d.op==="pass"){s.offers[i]={status:"pass"};return true;}
    if(d.op==="offer")return offer(s,i,d.peer,d.mine,d.theirs,now);
  }else if(pair.status==="pending"&&pair.to===i&&d.peer===pair.from&&["accept","decline"].includes(d.op)){
    pair.status=d.op==="accept"?"sealed":"declined";
    return true;
  }
  return false;
}
// The public room never gets the list of offers, partner IDs or rejected bids.
export function privateDeal(s,i){
  const d=s.offers?.[i];
  if(!d||!(s.phase==="deal"||s.phase==="pick"&&d.status==="sealed"))return null;
  if(d.status==="pass")return {status:"pass"};
  const {status,from,to,mine,theirs}=d;
  return {status,from,to,mine,theirs};
}
export function sealedDeals(s){
  return (s.offers||[]).flatMap((d,i)=>d?.status==="sealed"&&d.from===i?
    [{from:i,to:d.to,mine:d.mine,theirs:d.theirs}]:[]);
}
export function dealTick(s,now){
  let changed=false;
  const humans=s.players.map((p,i)=>p.bot?-1:i).filter(i=>i>=0);
  // Leave the choice of partner to human friends. A solo thief gets an invitation.
  if(humans.length===1&&now>=s.inviteAt&&now<s.deadline-1200&&!s.offers[humans[0]]){
    const j=humans[0],bots=s.players.map((p,i)=>p.bot&&!s.offers[i]?i:-1).filter(i=>i>=0);
    const i=bots[(s.round+s.match)%bots.length];
    const [high,second]=splitFor(s.values);
    changed=offer(s,i,j,second,high,now);
    s.inviteAt=Infinity;
  }
  for(const [i,d] of s.offers.entries()){
    if(d?.status!=="pending"||d.to!==i||!s.players[i].bot||now<d.answerAt)continue;
    const trust=s.players[d.from].trust;
    const chance=.64+.24*s.values[d.theirs]/Math.max(...s.values)-.15*trust.broken;
    d.status=Math.random()<chance?"sealed":"declined";
    changed=true;
  }
  // Move on quickly once everyone has answered, including a solo pass.
  if(now+950<s.deadline&&humans.length&&humans.every(i=>s.offers[i]&&s.offers[i].status!=="pending")){
    s.deadline=now+950;changed=true;
  }
  return changed;
}
export function botPledge(s,i,random=Math.random){
  const d=s.offers?.[i];
  if(d?.status!=="sealed")return null;
  const own=promiseFor(d,i),other=d.from===i?d.to:d.from;
  const trust=s.players[other].trust;
  const honesty=[.7,.48,.88,.38,.94,.61][s.players[i].hero];
  if(random()<honesty+.04*trust.kept-.14*trust.broken)return own;
  return random()<.7?promiseFor(d,other):3-d.mine-d.theirs;
}
