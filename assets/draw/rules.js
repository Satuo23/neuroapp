// Fixed-step simulation shared by private rooms, quick races and offline play.
// One knot represents half a second on a live section. The server owns time,
// position limits, generated roads, boost rewards and the finish line.
import {controlCar,initCar,ramps,stepCar} from "./dynamics.js";
import {worldId,laneAt,validInk,branch,autoBranch,ribbon,paintGhost,surge,capture} from "./circuit.js";

export const count=30, half=.32, reach=.155, readyTime=4000, buildTime=15000;
const palette=[
  ["Blaze","#ff663b"],["Volt","#48e3ff"],["Nova","#bb94ff"],
  ["Halo","#ffe066"],["Jade","#58ffc1"],["Roxy","#ff80c9"]
];
export const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const round=v=>Math.round(v*1000)/1000;
export const player=i=>({name:palette[i][0],color:palette[i][1],bot:false});
// Ease into small corrections, with full travel for decisive lane changes.
export function steering(x,target,seconds){
  const delta=target-x;
  if(seconds<=0)return x;
  if(Math.abs(delta)<.003)return target;
  return x+clamp(delta*(1-Math.exp(-24*seconds)),-2.08*seconds,2.08*seconds);
}
export function center(road,progress){
  const n=clamp(progress,0,road.length-1),i=Math.floor(n);
  return road[i]+((road[i+1]??road[i])-road[i])*(n-i);
}
export const firstFree=(phase,progress)=>phase==="ready"?1:Math.min(count+1,Math.ceil(progress)+3);

// Sort by distance so a stroke works in either direction. Smooth both joins
// and preserve future strokes where they can still be reached from the edit.
export function editRoad(road,points,lock,built){
  if(!Array.isArray(points)||!points.length||points.length>24||lock>count)return built;
  const changes=new Map();
  for(const pair of points){
    if(!Array.isArray(pair)||pair.length!==2)return built;
    const [k,x]=pair;
    if(!Number.isInteger(k)||k<1||k>count||!Number.isFinite(x)||Math.abs(x)>1)return built;
    if(k>=lock)changes.set(k,clamp(x,-.78,.78));
  }
  if(!changes.size)return built;
  const keys=[...changes.keys()].sort((a,b)=>a-b);
  const previous=built;
  let j=keys[0]<=built+1?keys[0]-1:Math.max(lock-1,built);
  for(const k of keys){
    const origin=road[j],distance=k-j;
    for(let m=j+1;m<=k;m++)road[m]=origin+(changes.get(k)-origin)*(m-j)/distance;
    j=k;
  }
  built=Math.max(j,previous);
  for(let k=lock;k<=count;k++){
    const value=k>built?road[k-1]:road[k];
    road[k]=round(clamp(value,road[k-1]-.235,road[k-1]+.235));
  }
  return built;
}
export const gates=[4,9,14,19,24,29];
function resetDrivers(g){
  for(const p of g.players)Object.assign(p,{x:g.road[0],target:g.road[0],off:false,progress:0,speed:0,boost:0,finish:0,chain:0,perfect:0,nitro:0});
}
function grid(g){
  resetDrivers(g);
  for(const p of g.players){
    initCar(p);p.ghost=false;p.ink=0;p.route="main";
  }
  g.collapse=-11.5;g.tape=[];
}
function section(g,now){
  g.paths=[];g.fork=null;
  g.phase="ready";g.architect=g.round;g.since=now;g.deadline=now+readyTime;
  g.wake=g.deadline;g.last=now;g.built=0;g.lock=1;g.progress=0;
  g.road=Array(count+1).fill(g.track.at(-1)??0);g.gates=gates.slice();
  g.seq.fill(0);g.edited=Array(count+1).fill(false);resetDrivers(g);
  if(g.players[g.architect].bot){
    botRoad(g);
    g.paths=[autoBranch(g.road,0)];
  }
}
function botRoad(g){
  // Continue beyond both the driver's safety buffer and the last human edit.
  const from=Math.max(g.lock,g.built+1);
  if(from>count)return;
  const plan=[];
  for(let i=from;i<=count;i++){
    const v=.53*Math.sin(i*.34+g.round*1.6+g.match)+.19*Math.cos(i*.59-g.round);
    plan.push([i,v]);
  }
  for(let i=0;i<plan.length;i+=15)g.built=editRoad(g.road,plan.slice(i,i+15),from,g.built);
  // Only dedicated bots earn design credit for generated bends. Returning
  // Architects keep their own work and can redraw any unlocked portion.
  if(g.architect>=g.humanSeats)g.edited.fill(true,from);
}
export function takeOver(g,i,now){
  if(g.players[i].bot)return;
  advance(g,now); // Update the lock before touching any road, even after a delayed poll.
  g.players[i].bot=true;
  if(g.architect===i)botRoad(g);
}
export function start(humans,size,now,match=1,world="tokyo"){
  const n=clamp(Math.max(humans.length,Number.isInteger(size)?size:2),2,6);
  const players=Array.from({length:n},(_,i)=>({...player(i),bot:humans[i]?.bot??true,
    score:0,drive:0,design:0,bonus:0,gates:0,raceGates:0,clean:0,charge:0,bestChain:0,bullseyes:0}));
  const game={match,players,world:worldId(world),savedPaths:[],humanSeats:humans.length,round:0,seq:Array(n).fill(0),votes:[],track:[0],sections:[],order:[]};
  section(game,now);return game;
}
function designStats(g){
  const values=g.players.filter((_,i)=>i!==g.architect);
  const passed=Math.floor(g.progress);
  const success=passed?values.reduce((s,p)=>s+p.clean,0)/(values.length*passed):1;
  let bend=0,drawn=0;
  for(let k=1;k<=count;k++)if(g.edited[k]){
    drawn++;bend+=Math.abs(g.road[k]-g.road[k-1]);
  }
  // Both route variety and successful driving matter. Empty fallback road
  // remains passable but cannot score for a non-participating architect.
  const design=Math.round((drawn+Math.min(36,bend*14))*success);
  return {id:g.architect,design,drawn,clean:Math.round(100*success),bend:round(bend)};
}
function closeSection(g,now){
  const architect=g.players[g.architect],stats=designStats(g);
  architect.design+=stats.design;architect.score+=stats.design;
  g.sections.push(stats);
  for(const a of g.paths||[])(g.savedPaths??=[]).push({...a,id:"lane"+g.round,start:a.start+g.round*count});
  g.track.push(...g.road.slice(1));
  g.round++;
  if(g.round<g.players.length){section(g,now);return}
  g.phase="preview";g.since=now;g.wake=g.deadline=now+5000;
  g.road=g.track;g.architect=-1;g.progress=0;g.lock=count+1;g.built=g.track.length-1;
  g.gates=g.sections.flatMap(({id})=>gates.map(x=>x+id*count));g.seq.fill(0);
  g.paths=g.savedPaths||[];
  grid(g);
}
function fire(p){
  if(p.charge!==3||p.nitro>0||p.off||p.finish)return false;
  p.charge=0;p.nitro=1.4;return true;
}
function moveCar(g,p,i,t,field){
  if(p.finish||p.ghost||i===g.architect)return;
  const race=g.phase==="race",prev=p.progress;
  if(p.bot){
    const lead=race?.42:.28;
    const jitter=.137*Math.sin(prev*1.24+i)+.099*Math.sin(i+prev*.58+g.match);
    p.target=clamp(center(g.road,prev+lead)+jitter,-1,1);
  }
  if(race&&p.bot&&p.charge===3&&Math.abs(center(g.road,prev+2)-p.x)<.21)fire(p);
  const priorX=p.x;
  if(!race)p.x=steering(p.x,p.target,.05);
  p.perfect=Math.max(0,(p.perfect||0)-.075);
  p.boost=Math.max(0,p.boost-.05);
  const speed=race?stepCar(g,p,i,t,laneAt(g,prev,p.x),field):2;
  p.nitro=Math.max(0,round((p.nitro||0)-.05));
  p.speed=speed;
  p.progress=race?Math.min(g.built,prev+speed*.05):g.progress;
  const route=laneAt(g,p.progress,p.x);
  p.off=Math.abs(p.x-route.x)>route.half;
  p.route=route.kind;
  const knot=Math.floor(p.progress);
  if(knot>Math.floor(prev)){
    if(!race&&!p.off){p.drive++;p.score++;p.clean++}
    if(g.gates.includes(knot)){
      // The crossing can happen between physics ticks, especially on nitro.
      const crossing=priorX+(p.x-priorX)*(knot-prev)/(p.progress-prev);
      const error=Math.abs(crossing-g.road[knot]);
      if(error<=reach){
        const perfect=error<=.055;
        p.chain=(p.chain||0)+1;
        p.bestChain=Math.max(p.bestChain||0,p.chain);
        if(perfect){p.perfect=1;p.bullseyes=(p.bullseyes||0)+1}
        p.charge=Math.min(3,(p.charge||0)+(perfect||p.chain>=3?2:1));
        p.boost=1.05;
        if(race)p.raceGates++;
        else {p.gates++;p.drive+=6;p.score+=6}
      }else p.chain=0;
    }
  }
  if(p.off){p.chain=0;p.nitro=0}
  if(race&&p.progress>=g.built){
    p.finish=Math.round(t-(prev+speed*.05-g.built)*1000/speed-g.since);p.speed=0;
    g.deadline=Math.min(g.deadline,t+6000);
  }
}
export function raceOrder(players){
  return players.map((_,i)=>i).sort((a,b)=>{
    const x=players[a],y=players[b];
    return (x.finish||Infinity)-(y.finish||Infinity)||y.progress-x.progress||y.raceGates-x.raceGates||a-b;
  });
}
function finish(g,t){
  g.phase="end";g.wake=g.deadline=t;
  const rank=raceOrder(g.players);
  g.ranking=rank;
  const first=g.players[rank[0]],second=g.players[rank[1]];
  if(first.finish&&second.finish&&second.finish-first.finish<=400)g.photo=g.tape;
  delete g.tape;
  rank.forEach((id,place)=>{
    const p=g.players[id],before=g.players[rank[place-1]];
    const tie=before&&p.finish===before.finish&&p.progress===before.progress&&p.raceGates===before.raceGates;
    p.bonus=tie?before.bonus:Math.round((120-place*90/(rank.length-1))*p.progress/g.built);
    p.score+=p.bonus;
  });
  g.order=rank.slice().sort((a,b)=>g.players[b].score-g.players[a].score);
}
function simulate(g,t){
  if(g.phase==="build"){
    g.progress=Math.min(count,(t-g.since)/500);
    g.lock=firstFree(g.phase,g.progress);
  }
  const race=g.phase==="race";
  const field=race?g.players.map(({x,progress,air,off,finish,ghost})=>({x,progress,air,off,finish,ghost})):null;
  g.players.forEach((p,i)=>moveCar(g,p,i,t,field));
  if(race){
    g.paths??=[];
    surge(g,t);capture(g,t);
    if(g.players.every(p=>p.finish||p.ghost))g.deadline=t;
  }
}
export function advance(g,now){
  if(!Number.isFinite(now)||now<g.last||g.phase==="end")return false;
  let changed=false;
  while(g.phase!=="end"){
    if(g.phase==="build"||g.phase==="race"){
      while(g.last+50<=Math.min(now,g.deadline)){
        g.last+=50;simulate(g,g.last);changed=true;
      }
      if(now>=g.wake)g.wake=Math.min(g.deadline,g.last+100);
    }
    if(now<g.deadline)break;
    changed=true;
    const at=g.deadline;g.last=at;
    if(g.phase==="ready"){
      g.phase="build";g.since=at;g.deadline=at+buildTime;g.wake=at+100;
      g.lock=3;
      for(const p of g.players){p.clean=0;p.speed=2}
    }else if(g.phase==="build")closeSection(g,at);
    else if(g.phase==="preview"){
      g.phase="race";g.since=at;g.wake=at+100;
      g.deadline=at+Math.ceil(g.built/1.85)*1000+1000;
      for(const p of g.players)p.speed=3.35;
    }else finish(g,at);
  }
  return changed;
}
export function move(g,i,d,now){
  if(!g.players[i]||g.players[i].bot||!d||d.match!==g.match||d.round!==g.round||
    !Number.isSafeInteger(d.seq)||d.seq<=g.seq[i]||d.seq>2147483647||now>=g.deadline)return false;
  if(g.phase!=="ready"&&g.phase!=="build"&&g.phase!=="race"&&g.phase!=="preview")return false;
  if(g.last+50<=now)advance(g,now);
  if(d.round!==g.round||g.players[i].finish||g.phase==="end")return false;
  const p=g.players[i];
  if(p.ghost){
    if(d.op!=="ghost"||!paintGhost(g,i,d.kind,d.points))return false;
  }else if(d.op==="roll"||d.op==="drift"||d.op==="launch"){
    if(!controlCar(g,p,d,now))return false;
    if(d.op!=="launch"&&Number.isFinite(d.x)&&Math.abs(d.x)<=1)p.target=round(d.x);
  }else if(g.phase==="preview")return false;
  else if(d.op==="split"&&g.architect===i){
    if(!validInk(d.points,count)||g.fork?.start<g.lock)return false;
    const live=d.points.filter(([k])=>k>=g.lock);
    if(!live.length)return false;
    const path=branch(g.road,live,g.lock,"lane"+g.round);
    if(!path)return false;
    g.paths=[path];g.fork={start:path.start,points:live};
  }else if(d.op==="nitro"){
    if(g.phase!=="race"||!fire(g.players[i]))return false;
    // Keep the current steering target even if the prior packet arrives late.
    if(Number.isFinite(d.x)&&Math.abs(d.x)<=1)g.players[i].target=round(d.x);
  }else if(d.op==="draw"&&g.architect===i){
    if(!Array.isArray(d.points)||d.points.length<1||d.points.length>24||
      !d.points.every(p=>Array.isArray(p)&&p.length===2&&Number.isInteger(p[0])&&p[0]>=1&&p[0]<=count&&Number.isFinite(p[1])&&Math.abs(p[1])<=1))return false;
    const live=d.points.filter(p=>p[0]>=g.lock);
    if(!live.length)return false;
    const from=Math.max(g.lock,Math.min(g.built+1,...live.map(p=>p[0])));
    g.built=editRoad(g.road,live,g.lock,g.built);
    for(let k=from;k<=Math.max(...live.map(p=>p[0]));k++)g.edited[k]=true;
    // The fork follows edits to its exit. Keep locked samples identical.
    if(g.fork&&g.paths?.length){
      const path=g.paths[0],last=path.start+path.xs.length-1;
      if(last>=g.lock){
        const first=Math.max(path.start,g.lock-1);
        const road=g.road.slice();
        if(first>path.start)road[first]=path.xs[first-path.start];
        const part=ribbon(road,first,last,g.fork.points.filter(q=>q[0]>first),path.kind,path.id);
        path.xs.splice(first-path.start,part.xs.length,...part.xs);
      }
    }
  }else if(d.op==="drive"&&i!==g.architect&&Number.isFinite(d.x)&&Math.abs(d.x)<=1){
    g.players[i].target=round(d.x);
    if(g.phase==="race"&&d.nitro===true)fire(p);
    if(g.phase==="race"&&typeof d.drift==="boolean")p.drift=d.drift;
  }else return false;
  g.seq[i]=d.seq;
  return true;
}
export function view(g,i){
  const {phase,match,round,architect,players,deadline,wake,since,progress,road,built,lock,gates:targets,sections,votes,order,ranking}=g;
  return {phase,match,round,architect,world:worldId(g.world),collapse:g.collapse??-11.5,
    paths:(g.paths||[]).map(a=>({...a,xs:a.xs.slice()})),
    ramps:phase==="race"?ramps(g):[],photo:g.photo?structuredClone(g.photo):undefined,sprint:!!g.sprint,players:players.map(p=>({...p,x:round3(p.x),progress:round3(p.progress),boost:round3(p.boost)})),
    deadline,since,progress,road:road.slice(),built,lock,gates:targets.slice(),sections:sections.map(s=>({...s})),
    estimate:i===architect?designStats(g):undefined,
    votes:votes.slice(),order:order.slice(),ranking:ranking?.slice(),ack:g.seq[i],at:g.last};
}
const round3=round;

// Shared flying start. Use the same race, movement and finish rules as a room.
export function sprint(size,now,match=1,pilots=[player(0)],world="tokyo"){
  const g=start(pilots,size,now,match,world);
  const length=count*g.players.length;
  g.sprint=true;g.phase="preview";g.round=g.players.length;g.architect=-1;
  g.deadline=g.wake=now+2900;g.lock=count+1;g.built=length;
  // Long gliding bends on ice, a fast double slalom by the star and
  // sweeping, tightening turns around the black hole. Same start runway.
  const course={
    tokyo:k=>.48*Math.sin(k*.215)+.15*Math.sin(k*.47),
    europa:k=>.59*Math.sin(k*.176)+.095*Math.sin(k*.37),
    solar:k=>.39*Math.sin(k*.305)+.15*Math.sin(k*.63),
    void:k=>.56*Math.sin(k*.22+.88*Math.cos(k*.14))+.08*Math.sin(k*.31)
  }[g.world];
  g.road=Array.from({length:length+1},(_,i)=>round(course(i)*clamp((i-4)/7,0,1)));
  g.sections=g.players.map((_,id)=>({id}));
  g.gates=g.sections.flatMap(({id})=>gates.map(k=>id*count+k));
  g.track=g.road;
  g.paths=g.sections.map(({id})=>autoBranch(g.road,id));
  grid(g);
  for(const p of g.players)p.charge=3;
  return g;
}
