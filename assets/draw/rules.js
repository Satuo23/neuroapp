// Fixed-step simulation shared by private rooms, quick races and offline play.
// One knot represents half a second on a live section. The server owns time,
// position limits, generated roads, boost rewards and the finish line.
export const count=30, half=.32, reach=.155, readyTime=4000, buildTime=15000;
const palette=[
  ["Blaze","#ff663b"],["Volt","#48e3ff"],["Nova","#bb94ff"],
  ["Halo","#ffe066"],["Jade","#58ffc1"],["Roxy","#ff80c9"]
];
export const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const round=v=>Math.round(v*1000)/1000;
export const player=i=>({name:palette[i][0],color:palette[i][1],bot:false});
export const steering=(x,target,seconds)=>x+clamp(target-x,-2.08*seconds,2.08*seconds);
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
  for(const p of g.players)Object.assign(p,{x:g.road[0],target:g.road[0],off:false,progress:0,speed:0,boost:0,finish:0});
}
function section(g,now){
  g.phase="ready";g.architect=g.round;g.since=now;g.deadline=now+readyTime;
  g.wake=g.deadline;g.last=now;g.built=0;g.lock=1;g.progress=0;
  g.road=Array(count+1).fill(g.track.at(-1)??0);g.gates=gates.slice();
  g.seq.fill(0);g.edited=Array(count+1).fill(false);resetDrivers(g);
  if(g.players[g.architect].bot)botRoad(g);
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
export function start(humans,size,now,match=1){
  const n=clamp(Math.max(humans.length,Number.isInteger(size)?size:2),2,6);
  const players=Array.from({length:n},(_,i)=>({...player(i),bot:humans[i]?.bot??true,
    score:0,drive:0,design:0,bonus:0,gates:0,raceGates:0,clean:0}));
  const game={match,players,humanSeats:humans.length,round:0,seq:Array(n).fill(0),votes:[],track:[0],sections:[],order:[]};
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
  g.track.push(...g.road.slice(1));
  g.round++;
  if(g.round<g.players.length){section(g,now);return}
  g.phase="preview";g.since=now;g.wake=g.deadline=now+5000;
  g.road=g.track;g.architect=-1;g.progress=0;g.lock=count+1;g.built=g.track.length-1;
  g.gates=g.sections.flatMap(({id})=>gates.map(x=>x+id*count));g.seq.fill(0);
  resetDrivers(g);
}
function moveCar(g,p,i,t){
  if(p.finish||i===g.architect)return;
  const race=g.phase==="race",prev=p.progress;
  if(p.bot){
    const lead=race?.42:.28;
    const jitter=.137*Math.sin(prev*1.24+i)+.099*Math.sin(i+prev*.58+g.match);
    p.target=clamp(center(g.road,prev+lead)+jitter,-1,1);
  }
  p.x=steering(p.x,p.target,.05);
  p.boost=Math.max(0,p.boost-.05);
  const speed=race?(p.off?1.85:p.boost>0?4.35:3.35):2;
  p.speed=speed;
  p.progress=race?Math.min(g.built,prev+speed*.05):g.progress;
  p.off=Math.abs(p.x-center(g.road,p.progress))>half;
  const knot=Math.floor(p.progress);
  if(knot>Math.floor(prev)){
    if(!race&&!p.off){p.drive++;p.score++;p.clean++}
    if(g.gates.includes(knot)&&Math.abs(p.x-g.road[knot])<=reach){
      p.boost=1.05;
      if(race)p.raceGates++;
      else {p.gates++;p.drive+=6;p.score+=6}
    }
  }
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
  g.players.forEach((p,i)=>moveCar(g,p,i,t));
  if(g.phase==="race"&&g.players.every(p=>p.finish))g.deadline=t;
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
  if(g.phase!=="ready"&&g.phase!=="build"&&g.phase!=="race")return false;
  if(g.last+50<=now)advance(g,now);
  if(d.round!==g.round||g.players[i].finish||g.phase==="end")return false;
  if(d.op==="draw"&&g.architect===i){
    if(!Array.isArray(d.points)||d.points.length<1||d.points.length>24||
      !d.points.every(p=>Array.isArray(p)&&p.length===2&&Number.isInteger(p[0])&&p[0]>=1&&p[0]<=count&&Number.isFinite(p[1])&&Math.abs(p[1])<=1))return false;
    const live=d.points.filter(p=>p[0]>=g.lock);
    if(!live.length)return false;
    const from=Math.max(g.lock,Math.min(g.built+1,...live.map(p=>p[0])));
    g.built=editRoad(g.road,live,g.lock,g.built);
    for(let k=from;k<=Math.max(...live.map(p=>p[0]));k++)g.edited[k]=true;
  }else if(d.op==="drive"&&i!==g.architect&&Number.isFinite(d.x)&&Math.abs(d.x)<=1){
    g.players[i].target=round(d.x);
  }else return false;
  g.seq[i]=d.seq;
  return true;
}
export function view(g,i){
  const {phase,match,round,architect,players,deadline,wake,since,progress,road,built,lock,gates:targets,sections,votes,order,ranking}=g;
  return {phase,match,round,architect,players:players.map(p=>({...p,x:round3(p.x),progress:round3(p.progress),boost:round3(p.boost)})),
    deadline,since,progress,road:road.slice(),built,lock,gates:targets.slice(),sections:sections.map(s=>({...s})),
    estimate:i===architect?designStats(g):undefined,
    votes:votes.slice(),order:order.slice(),ranking:ranking?.slice(),ack:g.seq[i],at:g.last};
}
const round3=round;
