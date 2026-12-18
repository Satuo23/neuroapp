import {artifacts,prizeArt,validSite,validDisplay,localBonus,newRun,tickRun,playRun,runView,RUN_REWARD,routes} from "./tour.js";
import {midnightKinds,specialStep,specialLock,shuffle} from "./locks.js";
export const powers=["phantom","counterfeit","monocle","blackout","inside","master"];
export const starter=["phantom","master"];
export const VAULT=9;
export const VALUE=1200;
// One clock and one ruleset for private rooms, matchmaking and solo play.
// Times stored in the match are elapsed milliseconds, including all animations.
export const DURATION=180000;
export const EXIT=15000;
export const BONUS=150;
export const BEAT=550;
export const pieces=["Crimson Star","Bastet","Midnight Egg","Jade Dragon","Royal Amethyst","Eclipse Watch","Sun Scarab","Apollo","Glass Rose","Black Diamond",...artifacts];
export const cells=Array.from({length:9},(_,i)=>i);
const pick=a=>a[Math.floor(Math.random()*a.length)];
// Track ends are bit masks in clockwise order N E S W. Never rely on a
// particular solution: any complete route from the inlet to outlet counts.
export const turn=m=>(m<<1&15)|(m>>3);
const directions=[-3,1,3,-1];
function nextTile(n,d){
  if((d===1&&n%3===2)||(d===3&&n%3===0))return -1;
  return n+directions[d];
}
export function flow(grid){
  const lit=[];
  let n=0,entry=8;
  while(n>=0&&n<9&&!lit.includes(n)){
    if(!(grid[n]&entry))break;
    lit.push(n);
    const d=Math.log2(grid[n]^entry);
    if(n===8&&d===1)return {lit,open:true};
    n=nextTile(n,d);
    entry=1<<((d+2)%4);
  }
  return {lit,open:false};
}
function track(tier){
  const routes=[[0,1,2,5,8],[0,3,4,7,8],[0,1,4,5,8],[0,3,4,1,2,5,8],[0,1,2,5,4,7,8],[0,3,6,7,4,1,2,5,8]];
  const path=pick(routes.slice((tier-1)*2,(tier-1)*2+3));
  const plan=cells.map(()=>pick([3,6,9,12,5,10]));
  path.forEach((n,i)=>{
    const into=i===0?8:1<<directions.indexOf(path[i-1]-n);
    const out=i===path.length-1?2:1<<directions.indexOf(path[i+1]-n);
    plan[n]=into|out;
  });
  const grid=plan.slice();
  for(const n of shuffle(path).slice(0,tier*2+1)){
    grid[n]=pick([turn(plan[n]),turn(turn(turn(plan[n])))]);
  }
  if(flow(grid).open)grid[0]=turn(grid[0]);
  return {kind:"track",grid};
}
function lockOf(kind,tier){
  if(midnightKinds.includes(kind))return specialLock(kind,tier);
  if(kind==="track")return track(tier);
  const pattern=shuffle(cells).slice(0,tier+(kind==="echo"?2:3));
  return {kind,pattern,grid:shuffle(cells),index:0};
}
export function solveStep(lock,n){
  if(midnightKinds.includes(lock.kind))return specialStep(lock,n);
  if(lock.kind==="track"){
    lock.grid[n]=turn(lock.grid[n]);
    return flow(lock.grid).open?"open":"hit";
  }
  const value=lock.kind==="echo"?n:lock.grid[n];
  if(lock.pattern[lock.index]!==value){lock.index=0;return "miss";}
  return ++lock.index===lock.pattern.length?"open":"hit";
}

export function match(site=0){
  return {phase:"lobby",site:validSite(site)?site:0,match:0,ready:[false,false],displays:[null,null]};
}
export const createRoom=d=>match(d.site);
export function exhibit(s,i,{gallery}){
  if(s.phase!=="lobby"||gallery!==null&&!validDisplay(gallery))return false;
  s.displays[i]=gallery&&{rank:gallery.rank,style:gallery.style,collection:gallery.collection};
  return true;
}
export function ready(s,i,now,{kit=starter}={}){
  if(!Array.isArray(kit)||kit.length!==2||kit[0]===kit[1]||!kit.every(k=>powers.includes(k)))return false;
  if(s.phase==="play"||s.ready[i])return false;
  (s.kits??=[])[i]=kit.slice();
  s.ready[i]=true;
  if(!s.ready.every(Boolean))return true;
  const order=shuffle(cells),art=shuffle([...shuffle(cells).slice(0,7),...prizeArt(s.site)]);
  const classics=["echo","sigil","track"];
  const first=[...shuffle(classics),...shuffle([...midnightKinds,"sigil"])];
  const cases=order.map((id,n)=>{
    const tier=1+Math.floor(id/3),kind=first[id];
    const next=shuffle([...midnightKinds,...classics].filter(k=>k!==kind));
    return {art:art[n],tier,value:tier*200,owner:-1,kinds:[kind,...next.slice(0,tier-1)]};
  });
  const contracts=[1,2,3].map(tier=>shuffle(cells.filter(n=>cases[n].tier===tier)));
  // Independent copies ensure the same difficulty without shared inputs.
  const layouts=cases.map(c=>c.kinds.map(kind=>lockOf(kind,c.tier)));
  const players=[0,1].map(side=>({
    target:-1,trail:null,exit:false,score:0,secured:0,ack:0,epoch:0,bad:0,
    loot:[],awards:[],misses:cells.map(()=>0),run:null,
    keys:cells.map(()=>0),marks:contracts.map(c=>c[side]),fake:null,
    kit:s.kits[side],used:[],dark:0,armed:false,replica:-1,fooled:false,
    puzzles:structuredClone(layouts)
  }));
  delete s.kits;
  s.displays=[null,null];
  s.receipt=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
  Object.assign(s,{phase:"play",match:s.match+1,ready:[false,false],t:-1800,at:now,
    last:-1800,paused:false,cases,players,until:DURATION,reason:"",midnight:null});
  return true;
}
function openVault(s){
  const kinds=["crystal",pick(["clock","threads","palace"]),"mirror"];
  const locks=kinds.map(k=>lockOf(k,3));
  s.cases.push({art:VAULT,tier:3,value:VALUE,kinds,owner:-1});
  for(const p of s.players){p.keys.push(0);p.puzzles.push(structuredClone(locks));}
  s.midnight=s.t;
}
export function pause(s){s.paused=true;}
export function resume(s,now){s.paused=false;s.at=now;}
function finish(s,reason){
  s.phase="end";s.reason=reason;
  for(const p of s.players){
    if(reason==="empty")p.exit=true;
    p.secured=p.exit?p.score+(p.run?.hits||0)*RUN_REWARD:Math.floor(p.score/2);
    p.fake=null;
  }
}
function settle(s){
  if(s.players.every(p=>p.exit&&(!p.run||p.run.done))){
    finish(s,"escaped");return true;
  }
  return false;
}
export function advance(s,now){
  if(s.phase!=="play"||s.paused)return false;
  s.t=Math.min(s.until,s.t+Math.max(0,now-s.at));
  s.at=now;
  for(const p of s.players)if(p.fake?.until<=s.t)p.fake=null;
  for(const p of s.players)tickRun(p.run,s.t);
  if(settle(s))return true;
  if(s.t>=s.until){finish(s,"timeout");return true;}
  if(s.t-s.last<130)return false;
  s.last=s.t;
  return true;
}
export function position(trail,t){
  if(!trail)return [1,3];
  const a=Math.max(0,Math.min(1,(t-trail.start)/trail.ms));
  const k=a*a*(3-2*a);
  const x=trail.n<0||trail.n===VAULT?1:trail.n%3,y=trail.n<0?3:trail.n===VAULT?-.78:Math.floor(trail.n/3);
  return [trail.x+(x-trail.x)*k,trail.y+(y-trail.y)*k];
}
export function travel(trail,n,t){
  const [x,y]=position(trail,t);
  return {x,y,n,start:t,ms:270+110*Math.hypot(n%3-x,Math.floor(n/3)-y)};
}
function current(p){return p.puzzles[p.target]?.[p.keys[p.target]];}
function setup(s,p){
  p.epoch++;
  const lock=current(p);
  p.show=s.t+450;
  p.wait=s.t;
  if(lock?.kind==="threads")lock.index=-1;
  if(lock?.kind==="palace")p.wait=p.show+(lock.grid.length===4?2400:3200)+450;
  if(lock?.kind==="echo"){
    lock.index=0;
    p.wait=p.show+BEAT*lock.pattern.length;
  }
}
function valid(n){return Number.isInteger(n)&&n>=0&&n<9;}
export function command(s,i,d){
  if(s.phase!=="play"||s.paused||s.t<0)return false;
  if(Array.isArray(d.moves)){
    if(d.moves.length>8)return false;
    let applied=false;
    for(const move of d.moves){
      if(s.phase!=="play"||!move||typeof move!=="object")break;
      if(input(s,i,move))applied=true;
    }
    return applied;
  }
  return input(s,i,d);
}
function input(s,i,d){
  const p=s.players[i],other=s.players[1-i],n=d.n;
  // Acknowledge stale inputs too. Retrying a lost response must never turn
  // a tile twice, or carry a tap from the previous puzzle into the next one.
  if(d.seq!==p.ack+1)return false;
  p.ack=d.seq;
  if(p.exit){
    if(d.op!=="stride"||!playRun(p.run,s.t,n,d.epoch))return false;
    settle(s);return true;
  }
  if((d.op==="exit"||d.op==="escape")&&p.score>0){
    if(d.op==="escape"&&(!Number.isInteger(n)||n<0||n>=routes.length))return false;
    p.exit=true;p.target=-1;p.fake=null;p.trail=travel(p.trail,-1,s.t);
    s.until=Math.min(s.until,s.t+EXIT);
    if(d.op==="escape")p.run=newRun(n,s.t,s.until);
    settle(s);
    return true;
  }
  if(d.op==="back"){
    p.target=-1;p.trail=travel(p.trail,-1,s.t);setup(s,p);return true;
  }
  if(d.op==="power"||d.op==="fake"){
    const id=d.op==="fake"?"phantom":p.kit[n];
    if(!Number.isInteger(n)||!p.kit.includes(id)||p.used.includes(id))return false;
    if(id==="phantom"){
      if(d.op!=="fake"||!available(s,p,other,n)||p.target===n||other.exit||p.dark>s.t)return false;
      p.fake={trail:travel(p.trail,n,s.t),until:s.t+9000};
    }
    if(id==="master"){
      if(!current(p)||p.target===VAULT||p.epoch!==d.epoch)return false;
      openLock(s,i);
    }
    if(id==="blackout"){
      if(p.fake||other.exit)return false;
      p.dark=s.t+8000;
    }
    if(id==="counterfeit"){
      if(other.exit||!s.cases.slice(0,9).some(c=>c.owner<0))return false;
      p.armed=true;
    }
    if(id==="monocle"&&other.replica>=0){
      if(p.target===other.replica){p.target=-1;setup(s,p);}
      other.replica=-1;
    }
    p.used.push(id);return true;
  }
  if(d.op==="go"&&available(s,p,other,n)&&n!==p.target){
    p.trail=travel(p.trail,n,s.t);p.target=n;setup(s,p);
    return true;
  }
  const lock=current(p);
  if(!valid(n)||!lock||d.epoch!==p.epoch||p.wait>s.t)return false;
  if(d.op==="replay"&&lock.kind==="echo"){setup(s,p);return true;}
  if(d.op!=="key")return false;
  const result=solveStep(lock,n);
  if(result==="invalid")return false;
  if(result==="miss"){
    if(lock.kind==="palace")p.puzzles[p.target][p.keys[p.target]]=specialLock("palace",s.cases[p.target].tier);
    p.misses[p.target]++;p.bad++;setup(s,p);p.wait=Math.max(s.t+420,p.wait);
  }
  if(result==="open")openLock(s,i);
  return true;
}
function available(s,p,other,n){
  return Number.isInteger(n)&&n>=0&&n<s.cases.length&&
    (s.cases[n].owner<0||other.replica===n&&!p.used.includes("monocle"));
}
function value(c,p,k){return c.value+(p.marks.includes(k)?BONUS:0);}
function openLock(s,i){
  const p=s.players[i],other=s.players[1-i],k=p.target,c=s.cases[k];
  if(other.replica===k){
    // A copy costs at most one lock. Its real owner was settled earlier.
    other.replica=-1;p.fooled=true;p.target=-1;setup(s,p);return;
  }
  if(++p.keys[k]===c.tier){
    p.awards[k]=value(c,p,k)+localBonus(s,p,k);
    p.loot.push(k);
    c.owner=i;p.score+=p.awards[k];p.target=-1;
    if(p.armed&&k!==VAULT){
      p.armed=false;
      if(!other.used.includes("monocle"))p.replica=k;
    }
    if(other.target===k&&p.replica!==k){other.target=-1;setup(s,other);}
    if(s.midnight===null&&s.cases.filter(a=>a.owner>=0).length===3)openVault(s);
    if(s.cases.every(a=>a.owner>=0))finish(s,"empty");
  }
  setup(s,p);
}

// A seat sees only its active lock and the trail its rival is projecting.
export function view(s,i){
  if(s.phase==="lobby")return {phase:s.phase,match:s.match,ready:s.ready,site:s.site,
    shared:!!s.displays[i],guestGallery:s.displays[1-i]};
  const {phase,match,ready,t,until,cases,reason,midnight}=s;
  const p=s.players[i],lock=current(p),other=s.players[1-i];
  const scanned=p.used.includes("monocle"),done=phase==="end";
  const masked=done||scanned?-1:other.replica;
  const players=s.players.map((a,j)=>{
    const concealed=i!==j&&!done&&a.dark>t&&!a.exit;
    const trail=concealed?null:j===i||scanned||done?a.trail:a.fake?.trail||a.trail;
    const hidden=j!==i&&masked>=0?a.awards[masked]:0;
    const pub={score:a.score-hidden,secured:a.secured,exit:a.exit,hits:a.run?.hits||0,route:a.run?.route,trail,concealed};
    if(done)Object.assign(pub,{marks:a.marks,bad:a.bad,kit:a.kit,used:a.used,fooled:a.fooled});
    return pub;
  });
  let puzzle;
  if(lock){
    puzzle={kind:lock.kind,grid:lock.grid.slice(),index:lock.index};
    if(lock.pattern){
      puzzle.count=lock.pattern.length;
      if(lock.kind!=="echo"||t<p.wait)puzzle.pattern=lock.pattern.slice();
    }
    if(lock.kind==="palace"){
      puzzle.stage=t<p.wait-450?"study":t<p.wait?"veil":"pick";
      if(puzzle.stage==="veil")puzzle.grid.fill(-1);
      if(puzzle.stage==="pick")puzzle.grid[lock.changed]=lock.replacement;
    }
  }
  return {phase,match,ready,t,until,midnight,site:s.site,run:runView(p.run,t),...(done?{receipt:s.receipt}:{}),
    cases:cases.map((c,n)=>n===masked?{...c,owner:-1}:{...c}),
    reason,players,puzzle,target:p.target,marks:p.marks,keys:p.keys.slice(),ack:p.ack,epoch:p.epoch,wait:p.wait,show:p.show,
    bad:p.bad,fake:p.fake,kit:p.kit,used:p.used.slice(),dark:p.dark,armed:p.armed,replica:p.replica,fooled:p.fooled,
    intel:p.used.includes("inside")?other.marks:null,exposed:scanned?other.fake:null};
}
