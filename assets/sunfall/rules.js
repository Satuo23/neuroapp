// Sunfall runs in fixed 20 ms steps. The server owns the clock, gravity,
// scores and finish. Input prediction uses the same movement functions.
export const W=7,H=12,GOAL=48,DURATION=90000,STEP=20;
export const directions=[[1,0],[0,1],[-1,0],[0,-1]];
export const modes=["Breeze","Surge","Tempest"];
const allowed=new Set(["left","right","spin","reverse","swap","down","drop"]);
const inside=(x,y)=>x>=0&&x<W&&y>=0&&y<H;
const empty=(cells,x,y)=>inside(x,y)&&!cells[y*W+x];

function shuffle(seed,values){
  const a=values.slice();
  for(let i=a.length-1;i>0;i--){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const j=Math.floor((seed/4294967296)*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
// Both sides draw the same sequence, even at very different playing speeds.
// Each bag contains four of every gem to prevent long colour droughts.
export function pair(seed,n){
  if(n===0){
    const palette=shuffle(seed,[1,2,3,4]);
    return [palette[0],palette[2]];
  }
  const index=(n-1)%8;
  const bag=shuffle(seed^Math.imul(Math.floor((n-1)/8)+1,0x9e3779b9),
    [1,2,3,4,1,2,3,4,1,2,3,4,1,2,3,4]);
  return bag.slice(index*2,index*2+2);
}
function field(seed){
  const colors=shuffle(seed,[1,2,3,4]);
  // A first clear straight ahead. One step left also bridges the bottom
  // row after the first group dissolves, introducing the split and cascade.
  const base=[0,0,0,0,0,4,0, 4,2,1,1,4,4,2, 2,2,3,1,3,3,2];
  return Array(W*(H-3)).fill(0).concat(base.map(k=>k?colors[k-1]:0));
}
export function cellsOf(p,x=p.x,y=p.y,r=p.r){
  const [dx,dy]=directions[r];
  return [[x,y,p.gems[0]],[x+dx,y+dy,p.gems[1]]];
}
function fits(p,x,y,r){
  const [dx,dy]=directions[r];
  return empty(p.grid,x,y)&&empty(p.grid,x+dx,y+dy);
}
export function grounded(p){
  return !fits(p,p.x,p.y+1,p.r);
}
export function landing(p){
  const gems=cellsOf(p);
  // Resolve the lower gem first. The two halves fall independently
  // after contact, including when the pivot is above its partner.
  const order=gems[0][1]>=gems[1][1]?[0,1]:[1,0];
  let occupied=-1;
  for(const i of order){
    const g=gems[i];
    while(empty(p.grid,g[0],g[1]+1)&&(g[1]+1)*W+g[0]!==occupied)g[1]++;
    occupied=g[1]*W+g[0];
  }
  return gems;
}
export function clusters(grid){
  const marked=new Set(),groups=[];
  for(let start=0;start<grid.length;start++){
    if(!grid[start]||marked.has(start))continue;
    const group=[start];
    marked.add(start);
    for(const i of group){
      const x=i%W,y=Math.floor(i/W);
      for(const [dx,dy] of directions){
        const j=(y+dy)*W+x+dx;
        if(inside(x+dx,y+dy)&&!marked.has(j)&&grid[i]===grid[j]){
          marked.add(j);group.push(j);
        }
      }
    }
    groups.push(group);
  }
  return groups;
}
export function collapse(grid,cleared){
  const next=Array(W*H).fill(0),moves=[];
  const gone=new Set(cleared);
  for(let x=0;x<W;x++){
    let dest=(H-1)*W+x;
    for(let j=dest;j>=0;j-=W){
      if(!grid[j]||gone.has(j))continue;
      next[dest]=grid[j];
      moves.push([j,dest,grid[j]]);
      dest-=W;
    }
  }
  return {grid:next,moves};
}
export function forecast(p){
  const end=landing(p);
  let grid=p.grid.slice();
  for(const [x,y,k] of end)grid[y*W+x]=k;
  let power=0,removed=0;
  const waves=[];
  while(true){
    const clear=clusters(grid).filter(g=>g.length>=4).flat();
    if(!clear.length)break;
    waves.push(clear);
    removed+=clear.length;
    power+=clear.length*waves.length;
    grid=collapse(grid,clear).grid;
  }
  return {grid,end,waves,power,removed};
}
function spawn(p){
  p.x=3;p.y=0;p.r=0;p.fall=0;p.lock=0;p.resets=0;p.swapped=false;
}
function player(seed){
  const p={grid:field(seed),gems:pair(seed,0),next:pair(seed,1),n:0,
    score:0,cleared:0,best:0,chain:0,spills:0,ack:0,last:null,highlight:null};
  spawn(p);
  return p;
}
export function match({seed=Math.floor(Math.random()*4294967296),solo=false,level=1}={}){
  return {phase:"lobby",ready:[false,solo],solo,level,seed,match:1,t:-2600,
    sent:-3000,players:[player(seed),player(seed)],winner:-1,reason:"",paused:false};
}
export function ready(s,i,now){
  if(!["lobby","end"].includes(s.phase)||s.ready[i])return false;
  s.ready[i]=true;
  if(s.ready.every(Boolean)){
    if(s.phase==="end"){
      const {solo,level}=s;
      Object.assign(s,match({solo,level}),{match:s.match+1,ready:[true,true]});
    }
    s.phase="play";s.stamp=now;s.ai=null;
  }
  return true;
}
export function pause(s){s.paused=true;}
export function resume(s,now){s.paused=false;s.stamp=now;}
export const beat=t=>Math.max(270,700-Math.max(0,t)*.0048);
export const bonus=t=>t>=DURATION-15000?2:1;
export function lead(s,i=0){
  const a=s.players[i],b=s.players[1-i];
  return a.score-b.score+(b.spills-a.spills)*12;
}
function decide(s){
  const net=lead(s);
  if(Math.abs(net)<GOAL&&s.t<DURATION)return;
  s.phase="end";s.winner=net===0?-1:net>0?0:1;
  s.reason=Math.abs(net)>=GOAL?"capture":"time";
  s.ready=[false,s.solo];
}
function lock(s,p){
  const {grid,end,waves,power,removed}=forecast(p);
  const points=power*bonus(s.t);
  p.last={n:p.n,before:p.grid,start:cellsOf(p),end,waves,points,at:s.t};
  if(points>p.best){p.best=points;p.highlight=p.last;}
  p.cleared+=removed;p.score+=points;p.chain=Math.max(p.chain,waves.length);
  p.grid=grid;
  p.gems=p.next;p.next=pair(s.seed,++p.n+1);
  spawn(p);
  if(!fits(p,p.x,p.y,p.r)){
    // A full well costs 12 pull. Re-enter immediately with a clear field.
    p.spills++;p.last.spill=true;p.grid=Array(W*H).fill(0);
  }
}
function adjust(p,key){
  const turn=key==="spin"||key==="reverse";
  const r=turn?(p.r+(key==="spin"?1:3))%4:p.r;
  const dx=key==="left"?-1:key==="right"?1:0;
  const dy=key==="down"?1:0;
  const offsets=turn?[[0,0],[1,0],[-1,0],[0,-1],[0,1]]:[[dx,dy]];
  const touching=grounded(p);
  for(const [sx,sy] of offsets){
    if(!fits(p,p.x+sx,p.y+sy,r))continue;
    p.x+=sx;p.y+=sy;p.r=r;
    if(touching&&p.resets<8){p.lock=0;p.resets++;}
    if(dy)p.fall=0;
    return true;
  }
  return false;
}
function action(s,i,key){
  const p=s.players[i];
  if(key==="drop"){lock(s,p);decide(s);return true;}
  if(key==="swap"){
    if(p.swapped)return false;
    [p.gems,p.next]=[p.next,p.gems];p.swapped=true;return true;
  }
  return allowed.has(key)&&adjust(p,key);
}
export function apply(s,i,key,n){
  if(s.phase!=="play"||s.t<0||s.paused||s.players[i]?.n!==n)return false;
  return action(s,i,key);
}
// Inputs are idempotent and bound to a single piece. Retrying a lost
// response must never drop a second pair or shift a newly spawned one.
export function command(s,i,d){
  if(s.phase!=="play"||s.paused||!Array.isArray(d.keys)||d.keys.length>16)return false;
  const p=s.players[i];
  let synced=false;
  for(const item of d.keys){
    if(!Array.isArray(item)||item.length!==3||item[0]!==p.ack+1||!allowed.has(item[2]))break;
    p.ack++;synced=true;
    apply(s,i,item[2],item[1]);
    if(s.phase==="end")break;
  }
  return synced;
}
function gravity(s,p){
  if(grounded(p)){
    p.lock+=STEP;
    if(p.lock>=440)lock(s,p);
  }else{
    p.fall+=STEP;
    if(p.fall>=beat(s.t)){p.fall-=beat(s.t);p.y++;}
  }
}
// Explore only placements reachable by real turns and slides, including
// wall kicks. The rival then performs the chosen inputs at a human pace.
export function plan(p,level=1,random=Math.random){
  const queue=[{...p,path:[]}],seen=new Set(),choices=[];
  if(level>0&&!p.swapped)queue.push({...p,gems:p.next,next:p.gems,swapped:true,path:["swap"]});
  for(const q of queue){
    const key=[q.x,q.r,q.swapped].join("/");
    if(seen.has(key))continue;
    seen.add(key);
    const f=forecast(q);
    const groups=clusters(f.grid);
    const shape=groups.reduce((v,g)=>v+(g.length-1)**2,0);
    let peak=0,rough=0,last=0;
    for(let x=0;x<W;x++){
      let height=0;
      while(height<H&&f.grid[(H-height-1)*W+x])height++;
      peak=Math.max(peak,height);
      if(x)rough+=Math.abs(last-height);
      last=height;
    }
    const merit=f.power*3+shape*(.35+.24*level)-peak*.85-rough*.31
      -q.path.length*.17+random()*[16,7,1.8][level];
    choices.push({merit,path:q.path});
    for(const k of ["left","right","spin","reverse"]){
      const next={...q,path:q.path.concat(k)};
      if(adjust(next,k))queue.push(next);
    }
  }
  choices.sort((a,b)=>b.merit-a.merit);
  const rank=level===0&&random()<.45?Math.min(choices.length-1,4):0;
  return [...choices[rank].path,"drop"];
}
function bot(s){
  const p=s.players[1],level=s.level;
  if(!s.ai||s.ai.n!==p.n){
    s.ai={n:p.n,at:s.t+[1730,1100,570][level]+Math.random()*470,keys:plan(p,level)};
  }
  if(s.t<s.ai.at)return;
  const key=s.ai.keys.shift();
  action(s,1,key);
  s.ai.at=s.t+[205,143,92][level]+Math.random()*50;
}
export function advance(s,now){
  if(s.paused||s.phase!=="play")return false;
  while(now-s.stamp>=STEP&&s.phase==="play"){
    s.stamp+=STEP;s.t+=STEP;
    if(s.t<0)continue;
    for(const p of s.players)gravity(s,p);
    decide(s);
    if(s.solo&&s.phase==="play")bot(s);
  }
  if(s.phase==="end"||s.t-s.sent>=120){
    s.sent=s.t;return true;
  }
  return false;
}
export function view(s){
  const {phase,match,t,seed,ready,players,reason,winner}=s;
  if(phase==="lobby")return {phase,match,ready};
  return {phase,match,t,seed,ready,reason,winner,
    players:players.map(({highlight,...p})=>phase==="end"?{...p,highlight}:p)};
}
