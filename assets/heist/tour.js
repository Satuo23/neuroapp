import {heistMilestones} from "../modules/frontier-state.js";
import {shuffle} from "./locks.js";

export const places=[
  ["Meridian Museum","Private commission","Three starred prizes are worth an extra 150 credits each.","hall","#eab66b"],
  ["Orient Express","Express delivery","The carriage marked with a clock pays 120 extra. It moves every 18 seconds.","express","#f3ba75"],
  ["Venetian Masquerade","Perfect pairs","Win two consecutive ordinary prizes with the same lock count for 140 extra.","venice","#f6a8b1"],
  ["Atlantis","Perfect dive","Earn 80 extra for each ordinary prize you take without a wrong answer.","atlantis","#80f5e2"],
  ["Celestial Vault","Grand orbit","Take one prize of each lock count to complete an orbit worth 240 extra.","orbit","#bbaaff"],
  ["Pharaoh’s Secret","Royal tribute","Take the royal mask or ankh for 100 extra. Collect both for another 120.","egypt","#ffce82"]
];
export const artifacts=["Solstice Brooch","Sapphire Falcon","Gilded Express","Imperial Trunk","Carnival Mask","Murano Swan","Moon Pearl","Coral Seahorse","Amethyst Orbit","Celestial Sphere","Royal Mask","Ankh of Ra"];
export const routes=[
  ["Rooftop","Reflex","Tap the glowing rooftop before the light moves.","roof"],
  ["Underground","Memory","Memorise four steps, then retrace them in order.","canal"],
  ["Masquerade","Perception","Find the mask that matches the invitation.","ball"]
];
export const ranks=["Pickpocket","Con Artist","Professional","Master Thief","Phantom","Legend"];
export const milestones=heistMilestones;
export const levelOf=xp=>milestones.filter(n=>xp>=n).length-1;
export const validSite=id=>Number.isInteger(id)&&id>=0&&id<places.length;
export const expressIndex=t=>Math.floor(Math.max(0,t)/18000)%9;
export const prizeArt=site=>[10+2*site,11+2*site];

// Site rules use only the claimant's own earlier catches. The actual award
// is stored at claim time so changing trains can't leak a counterfeit.
export function localBonus(s,p,n){
  if(n===9)return 0;
  const c=s.cases[n],heldCases=p.loot.filter(k=>k!==9),last=heldCases.at(-1);
  switch(s.site){
    case 1:return expressIndex(s.t)===n?120:0;
    case 2:return last!==undefined&&s.cases[last].tier===c.tier?140:0;
    case 3:return p.misses[n]?0:80;
    case 4:{
      const held=new Set(heldCases.map(k=>s.cases[k].tier));
      return held.size===2&&!held.has(c.tier)?240:0;
    }
    case 5:return prizeArt(5).includes(c.art)?(p.loot.some(k=>prizeArt(5).includes(s.cases[k].art))?220:100):0;
    default:return 0;
  }
}
export const RUN_REWARD=40;
export const RUN_TIME=10000;
export function newRun(route,now,until){
  const path=shuffle([0,1,2,3,4,5,6,7,8]).slice(0,4);
  const faces=path.map(n=>{
    const group=shuffle([0,1,2,3,4,5,6,7,8]).filter(k=>k!==n).slice(0,5);
    return shuffle([n,...group]);
  });
  const lanes=[Math.floor(Math.random()*3)];
  for(let k=1;k<4;k++)lanes.push((lanes.at(-1)+1+Math.floor(Math.random()*2))%3);
  return {route,path,lanes,faces,start:now,deadline:Math.min(until,now+RUN_TIME),next:now+(route===1?2300:route===0?450:0),
    step:0,hits:0,done:false,last:null};
}
function advanceStep(r,now,hit){
  r.last=hit;
  if(hit)r.hits++;
  r.step++;
  r.done=r.step===4;
  r.next=now+(r.route===0?340:0);
}
export function tickRun(r,t){
  if(!r||r.done)return;
  // A missed roof is passed over, never replayed by a delayed client.
  if(r.route===0)while(!r.done&&t>=r.next+1800&&r.next+1800<=r.deadline)advanceStep(r,r.next+1800,false);
  if(t>=r.deadline)r.done=true;
}
export function playRun(r,t,n,step){
  if(!r||r.done||r.step!==step||t<r.next||t>=r.deadline||!Number.isInteger(n)||n<0||n>=[3,9,6][r.route])return false;
  const k=r.step;
  const hit=r.route===0?r.lanes[k]===n:r.route===1?r.path[k]===n:r.faces[k][n]===r.path[k];
  advanceStep(r,t,hit);
  return true;
}
export function runView(r,t){
  if(!r)return null;
  const {route,start,step,hits,deadline,next,done,last}=r;
  const out={route,start,step,hits,deadline,next,done,last};
  if(!done){
    if(route===0&&t>=next)out.cue=r.lanes[step];
    if(route===1&&t<next)out.memory=r.path.slice();
    if(route===2){out.cue=r.path[step];out.faces=r.faces[step].slice();}
  }
  return out;
}

export function recordTour(save,s,i){
  if(s.phase!=="end"||!s.receipt||save.recent.includes(s.receipt))return;
  const me=s.players[i],won=me.secured>s.players[1-i].secured;
  const loot=me.exit?s.cases.filter(c=>c.owner===i).map(c=>c.art):[];
  const fresh=loot.filter(id=>!(save.collection&(1<<id)));
  const xp=loot.length*20+fresh.length*15+(won?50:0)+(me.hits||0)*10+(loot.includes(9)?60:0);
  const next={...save,at:Date.now(),runs:save.runs+1,wins:save.wins+Number(won),
    best:Math.max(save.best,me.secured),xp:save.xp+xp,recent:[s.receipt,...save.recent].slice(0,32),
    collection:fresh.reduce((mask,id)=>mask|(1<<id),save.collection)};
  return {next,xp,fresh,ranked:levelOf(next.xp)>levelOf(save.xp)};
}
export function displayCase(save){
  return {collection:save.collection,rank:levelOf(save.xp),style:save.style};
}
export function validDisplay(g){
  return !!g&&Number.isInteger(g.collection)&&g.collection>=0&&g.collection<2**22&&validSite(g.rank)&&validSite(g.style)&&g.style<=g.rank;
}
