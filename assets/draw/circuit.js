// Shared by the race server, offline physics, drawing surface and steering HUD.
export const worlds={
  tokyo:"Neon Tokyo",solar:"Solar Storm",europa:"Frozen Europa",void:"The Singularity"
};
export const worldId=id=>typeof id==="string"&&Object.hasOwn(worlds,id)?id:"tokyo";
export const pathColor={split:"#62ff9b",shortcut:"#62ff9b",boost:"#ffb133",gravity:"#b897ff",bridge:"#54edff",alternative:"#ff6ed9"};
export const types=["shortcut","boost","alternative","gravity","bridge"];
const widths={split:.19,shortcut:.16,alternative:.26,boost:.21,gravity:.23,bridge:.36};
const speeds={split:1.44,shortcut:1.82,alternative:.52,boost:1.65,gravity:.62,bridge:.3};
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const round=x=>Math.round(x*1000)/1000;
function sample(a,k){
  const t=clamp(k,0,a.length-1),i=Math.floor(t);
  return a[i]+((a[i+1]??a[i])-a[i])*(t-i);
}
export function laneAt(g,k,x){
  const base=sample(g.road,k);
  let best={x:base,half:.32,kind:"main",extra:0},distance=Math.abs(base-x),chosen=Infinity;
  for(const path of g.paths||[]){
    const z=k-path.start;
    if(z<0||z>path.xs.length-1)continue;
    const mid=sample(path.xs,z),d=Math.abs(mid-x);
    // A strip can be painted on the main lane. A fork pays only away
    // from the join so the faster line requires a deliberate decision.
    const fork=path.kind==="split"||path.kind==="shortcut"||path.kind==="alternative";
    const inside=d<=path.half,score=d/path.half;
    if(inside?score>=chosen||fork&&distance<d:chosen!==Infinity||d-path.half>=distance-best.half)continue;
    if(inside)chosen=score;
    distance=d;
    const extra=fork?speeds[path.kind]*clamp((Math.abs(mid-base)-.15)*4,0,1):speeds[path.kind];
    best={x:mid,half:path.half,kind:path.kind,id:path.id,extra:inside?extra:0};
  }
  return best;
}
export function validInk(points,finish){
  return Array.isArray(points)&&points.length>0&&points.length<=12&&points.every(pair=>
    Array.isArray(pair)&&pair.length===2&&Number.isInteger(pair[0])&&pair[0]>=1&&pair[0]<=finish&&Number.isFinite(pair[1])&&Math.abs(pair[1])<=1);
}
// Interpolate the hand-drawn control points into a bounded, continuous
// ribbon. Clamp both directions so changing the main line never opens a gap.
export function ribbon(road,start,end,points,kind,id){
  const last=end-start,anchors=new Map();
  for(const [k,x] of points)anchors.set(clamp(k-start,1,last-1),clamp(x,-.92,.92));
  const xs=[road[start]];
  if(anchors.size===1){
    const x=[...anchors.values()][0];
    anchors.clear();anchors.set(Math.floor(last/2),x);
  }
  anchors.set(last,road[end]);
  let a=0;
  for(const b of [...anchors.keys()].sort((a,b)=>a-b)){
    for(let j=a+1;j<=b;j++)xs.push(xs[a]+(anchors.get(b)-xs[a])*(j-a)/(b-a));
    a=b;
  }
  xs[last]=road[end];
  for(let i=1;i<last;i++){
    const limit=(last-i)*.26,e=xs[last];
    xs[i]=round(clamp(xs[i],Math.max(xs[i-1]-.26,e-limit),Math.min(xs[i-1]+.26,e+limit)));
  }
  return {kind,start,half:widths[kind],xs,id};
}
export function branch(road,points,lock,id){
  const knots=points.map(q=>q[0]);
  const start=clamp(Math.min(...knots)-3,lock,road.length-1);
  const end=Math.min(road.length-1,start+10,Math.max(start+8,Math.max(...knots)+3));
  if(end-start<5)return null;
  return ribbon(road,start,end,points,"split",id);
}
export function autoBranch(road,idx){
  const peak=idx*30+18;
  const x=road[peak]>0?-.72:.72;
  return ribbon(road,peak-5,peak+5,[[peak,x]],"split","lane"+idx);
}
function front(g){
  return Math.max(0,...g.players.map(p=>p.finish||p.ghost?0:p.progress));
}
export function paintGhost(g,i,kind,points){
  const p=g.players[i];
  if(g.phase!=="race"||!p.ghost||!p.ink||!types.includes(kind)||!validInk(points,g.built))return false;
  const lock=Math.ceil(front(g))+4;
  if(g.built-lock<5)return false;
  const start=clamp(Math.min(...points.map(q=>q[0]))-3,lock,Math.min(lock+12,g.built-5));
  const end=Math.min(g.built,start+10);
  const path=ribbon(g.road,start,end,points,kind,"g"+i+"-"+p.ink);
  g.paths.push(path);
  p.ink--;
  return true;
}
// The surge follows the leader with a runway for recovery. The last
// remaining car cannot knock itself out, even during a long skid.
export function surge(g,t){
  const leader=Math.max(...g.players.map(p=>p.progress));
  g.collapse=round(Math.max(g.collapse??-14,leader-11.5-leader*.035));
  for(const p of g.players){
    if(p.ghost||p.finish||p.progress>g.collapse)continue;
    if(p.route==="bridge"&&!p.off)continue;
    p.ghost=true;p.ink=3;p.speed=0;p.nitro=p.boost=p.air=p.roll=0;
    p.outAt=t-g.since;
  }
  // Retire temporary ink behind the wave. A bridge can shelter a trailer.
  g.paths=g.paths.filter(a=>a.kind==="split"||a.start+a.xs.length>g.collapse||
    g.players.some(p=>!p.ghost&&!p.finish&&p.progress<a.start+a.xs.length));
  for(let i=0;i<g.players.length;i++){
    const p=g.players[i];
    if(!p.ghost||!p.ink||!p.bot||t-g.since-p.outAt<500+2250*(3-p.ink))continue;
    const k=Math.ceil(front(g))+8;
    if(k>=g.built){p.ink=0;continue}
    const kind=["boost","gravity","bridge"][(i+p.ink+g.match)%3];
    paintGhost(g,i,kind,[[k,g.road[k]]]);
  }
}
// Record only a small window around the line. It stays private until the
// result is known and only travels to clients for a genuinely close finish.
export function capture(g,t){
  const ms=t-g.since;
  if(!g.players.some(p=>p.progress>=g.built-13))return;
  const tape=g.tape??=[];
  const first=Math.min(...g.players.map(p=>p.finish||Infinity));
  if(ms>first+650)return;
  tape.push({ms:Math.round(ms),cars:g.players.map(p=>[round(p.progress),round(p.x)])});
  const floor=Math.min(ms,first)-1550;
  while(tape[0]?.ms<floor)tape.shift();
}
