// Coordinates are feet on a 1000 × 800 floor. The same fixed-step simulation
// drives a private room on the server and a solo performance in the browser.
export const names = [
  "Viola","Leone","Bianca","Nico","Celeste","Dante","Rosa","Luca",
  "Allegra","Marco","Ginevra","Felix","Beatrice","Ezio","Livia","Renzo",
  "Lucia","Cosimo","Silvia","Arturo","Elena","Matteo","Stella","Bruno"
];
export const places = [
  // name, errand, walking destination, brass marker
  ["Clock","Wind the clock",169,260,87,192],
  ["Balcony","Signal a gondola",500,224,500,125],
  ["Portrait","Study the portrait",830,257,914,191],
  ["Letters","Steal a letter",892,448,953,397],
  ["Invitation","Forge a signature",798,653,900,657],
  ["Piano","Request a waltz",143,595,61,557],
  ["Gate","Escape the palace",500,727,500,756]
];
export const unlockAt = [0,21,43];
export const acts = [
  [0,"The opening waltz","The first secret is yours to steal."],
  [23,"Lights out","The candles have gone out. Watch the silhouettes."],
  [33,"Fireworks","Look for movement away from the balcony."],
  [62,"Midnight","The ball is thinning. Your rival will stay."]
];
export const actAt = t=>acts.findLastIndex(([start])=>t>=start);
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const radius=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const range=(s,a,b)=>a+(b-a)*s.random();
const pick=(s,list)=>list[Math.floor(s.random()*list.length)];
const shuffled=(s,list)=>{
  const a=list.slice();
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(s.random()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
};
const at=i=>({x:places[i][2],y:places[i][3]});
const dt=.05;
export function match({random=Math.random,solo=false}={}){
  const s={random,solo,match:1,phase:"lobby",t:-3,ready:[false,solo],clues:[[],[]],
    paths:[],close:false,passes:0,nearest:Infinity,counts:[0,0],progress:[0,0],
    lastSent:-4,act:0,botNext:range({random},4,9),suspects:new Map()};
  const ids=shuffled(s,names.map((_,i)=>i));
  s.players=ids.slice(0,2);
  s.exits=ids.slice(2,12);
  s.jobs=s.players.map(()=>shuffled(s,[0,1,2,3,4,5]).slice(0,3));
  const spots=shuffled(s,names.map((_,i)=>i));
  s.people=names.map((_,id)=>{
    const spot=spots[id], row=Math.floor(spot/6);
    // Pace, sociability, patience and favourite haunts belong to the mask.
    return {id,x:151+spot%6*139+range(s,-39,39),y:259+row*136+range(s,-31,31),
      speed:range(s,97,118),patience:range(s,.7,1.42),social:range(s,.1,.64),
      heading:range(s,-2,2),vx:0,vy:0,pose:0,away:false,partner:-1,
      haunt:pick(s,[0,1,2,3,4,5]),friend:ids[(ids.indexOf(id)+1)%24],
      next:range(s,.15,4.4),look:range(s,.5,4),goal:null,last:-1};
  });
  return s;
}
export function ready(s,i,now){
  if(!["lobby","end"].includes(s.phase)||s.ready[i])return false;
  s.ready[i]=true;
  if(s.ready.every(Boolean)){
    if(s.phase==="end"){
      delete s.result;
      Object.assign(s,match(s),{match:s.match+1,ready:[true,true]});
    }
    s.phase="play";
    s.stamp=now;
  }
  return true;
}
export function pause(s){s.paused=true;}
export function resume(s,now){s.paused=false;s.stamp=now;}
function unpair(s,a){
  if(a.partner<0)return;
  const b=s.people[a.partner];
  for(const p of [a,b]){
    p.partner=-1;p.pose=0;p.goal=null;p.next=s.t+range(s,1,3);
  }
}
function walk(s,a,x,y,place=-1){
  a.stay=null;a.gaze=null;
  unpair(s,a);
  a.goal={x:clamp(x,101,899),y:clamp(y,215,735),place};
  a.pose=0;
}
function visit(s,a,i){
  const {x,y}=at(i);
  walk(s,a,x+range(s,-28,28),y+range(s,-18,18),i);
}
function partner(s,a,b){
  // Conversations and dances are mutual. Players are never pulled off a route.
  if(!b||b===a||b.away||b.partner>=0||b.leaving||s.players.includes(b.id))return false;
  unpair(s,a);
  const dance=s.act!==1&&s.random()<.62;
  const x=clamp((a.x+b.x)/2,152,848),y=clamp((a.y+b.y)/2,259,685);
  const pair={until:s.t+range(s,5,10)+radius(a,b)/190,x,y,dance,
    angle:Math.atan2(a.y-b.y,a.x-b.x),lead:a.id};
  a.partner=b.id;b.partner=a.id;
  a.stay=b.stay=null;
  a.pair=b.pair=pair;
  return true;
}
function mingle(s,a){
  const friend=s.people[a.friend];
  const company=radius(a,friend)<208?[friend]:s.people.filter(b=>b!==a&&radius(a,b)<186);
  if(company.length&&partner(s,a,pick(s,company)))return;
  visit(s,a,a.haunt);
}
function plan(s,a){
  if(s.random()<a.social)return mingle(s,a);
  if(s.random()<.73){
    const targets=[0,1,2,3,4,5,a.haunt,a.haunt].filter(i=>i!==a.last);
    return visit(s,a,pick(s,targets));
  }
  walk(s,a,range(s,165,835),range(s,255,679));
}
function react(s,a){
  unpair(s,a);
  if(s.act===1){
    a.stay=null;a.goal=null;a.pose=3;a.next=s.t+range(s,1,4.5);
  }else if(s.act===2){
    walk(s,a,range(s,272,728),range(s,220,312),1);
  }else if(s.act===3){
    visit(s,a,6);a.leaving=true;
  }
}
function changeAct(s,k){
  s.act=k;
  for(const a of s.people){
    // An idle player's cover can react too. Never interrupt a deliberate
    // movement, an active order or an escape.
    if(s.players.includes(a.id)&&(a.goal||a.stay||a.partner>=0||a.coverAt))continue;
    if(k===3){
      if(s.exits.includes(a.id))a.react=s.t+range(s,.1,17);
    }else if(s.random()<(k===1?.73:.55))a.react=s.t+range(s,.25,3.9);
  }
}
function turn(a,angle){
  const diff=angle-a.heading;
  a.heading+=Math.atan2(Math.sin(diff),Math.cos(diff))*.24;
}
function steer(s,a){
  const npc=!s.players.includes(a.id);
  if(a.coverAt<=s.t){
    a.coverAt=undefined;
    if(!a.goal)plan(s,a);
  }
  if(a.react<=s.t){a.react=undefined;react(s,a);}
  if(a.partner>=0){
    const pair=a.pair;
    if(pair.until<s.t)unpair(s,a);
    else{
      const lead=pair.lead===a.id;
      if(pair.dance&&lead)pair.angle+=dt*1.1;
      const k=lead?1:-1;
      a.goal={x:pair.x+31*k*Math.cos(pair.angle),y:pair.y+21*k*Math.sin(pair.angle)};
      a.pose=pair.dance?2:1;
    }
  }
  if(!a.goal&&a.partner<0){
    if(npc&&s.t>=a.next)plan(s,a);
    // While the player studies faces their mask still behaves like a guest.
    // Allow enough time to finish a seal before taking another stroll.
    else if(!npc&&s.t>a.next+4&&!a.coverAt)plan(s,a);
    // Keep a reservation at the edge of a crowded table. Someone else
    // brushing past should never sweep a stationary guest across the room.
    else if(a.stay&&radius(a,a.stay)>31)a.goal=a.stay;
  }
  let dx=0,dy=0;
  const goal=a.goal;
  if(goal){
    const d=radius(a,goal);
    const v=Math.min(a.speed,d*5)/Math.max(d,.01);
    dx=(goal.x-a.x)*v;dy=(goal.y-a.y)*v;
    if(a.partner>=0){
      const b=s.people[a.partner];
      turn(a,Math.atan2(b.y-a.y,b.x-a.x));
    }else if(d<14||(d<43&&Math.hypot(a.vx,a.vy)<9)){
      a.goal=null;a.stay=goal;a.last=goal.place;
      a.next=s.t+range(s,1.9,5.8)*a.patience;
      a.pose=goal.place>=0?1:0;
      a.look=s.t+range(s,1.7,3.4);
      if(goal.place>=0)a.gaze=Math.atan2(places[a.last][5]-a.y,places[a.last][4]-a.x);
      if(a.leaving)a.away=true;
    }else turn(a,Math.atan2(dy,dx));
  }else if(s.t>a.look){
    // A pause still has a gaze. Notice passers-by, then look around again.
    const b=s.people.find(b=>b!==a&&!b.away&&radius(a,b)<105);
    a.gaze=b?Math.atan2(b.y-a.y,b.x-a.x):a.heading+range(s,-1.3,1.3);
    a.look=s.t+range(s,1.1,3.6);
    a.pose=b||s.random()<.27?1:0;
  }else if(a.gaze!=null)turn(a,a.gaze);
  // Elliptical personal space in perspective. Pick a passing side on
  // approach, then let the shared acceleration limit smooth the sidestep.
  for(const b of s.people){
    if(b===a||b.away||a.partner===b.id)continue;
    const x=a.x-b.x,y=(a.y-b.y)*1.36;
    const d2=x*x+y*y;
    if(d2>65*65)continue;
    const d=Math.sqrt(d2)||.01;
    const f=Math.max(0,49-d)*3.1/d;
    if(goal&&radius(a,goal)>55&&x*dx+y*dy<0&&d>24){
      const side=dx*y-dy*x>=0?1:-1;
      dx-=side*y*.78;dy+=side*x*.78;
    }
    const resistance=goal?1:.29;
    dx+=x*f*resistance;dy+=y*f*resistance;
  }
  const cap=Math.min(1,a.speed/(Math.hypot(dx,dy)||1));
  a.vx+=(dx*cap-a.vx)*.34;a.vy+=(dy*cap-a.vy)*.34;
  a.x=clamp(a.x+a.vx*dt,101,899);a.y=clamp(a.y+a.vy*dt,212,740);
}
function sample(s){
  const [a,b]=s.players.map(id=>s.people[id]);
  s.paths.push([Math.round(a.x),Math.round(a.y),Math.round(b.x),Math.round(b.y)]);
}
function finish(s,winner,reason,accuser=-1,target=-1){
  sample(s);
  s.phase="end";s.ready=[false,s.solo];
  s.result={winner,reason,accuser,target,players:s.players,counts:s.counts,paths:s.paths,
    passes:s.passes,nearest:Math.round(s.nearest)};
}
export function command(s,i,d){
  if(s.paused||s.phase!=="play"||s.t<0||(i!==0&&i!==1))return false;
  const a=s.people[s.players[i]];
  if(d.kind==="expose"){
    if(!Number.isInteger(d.id)||!s.people[d.id]||d.id===a.id||s.people[d.id].away)return false;
    finish(s,d.id===s.players[1-i]?i:1-i,"expose",i,d.id);
  }else if(d.kind==="visit"&&Number.isInteger(d.id)&&places[d.id]){
    visit(s,a,d.id);
  }else if(d.kind==="walk"&&Number.isFinite(d.x)&&Number.isFinite(d.y)){
    walk(s,a,d.x,d.y);
  }else if(d.kind==="mingle"){
    unpair(s,a);mingle(s,a);
  }else return false;
  a.coverAt=undefined;a.react=undefined;
  return true;
}

// The solo detective only consults its own orders and the crowd near
// a clue when it is announced. It cannot query the other mask's identity.
function detective(s){
  const a=s.people[s.players[1]], n=s.counts[1];
  const clues=s.clues[1].filter(c=>c.time<=s.t);
  for(const c of clues){
    if(c.seen)continue;
    c.seen=true;
    for(const id of c.masks)s.suspects.set(id,(s.suspects.get(id)||0)+1);
  }
  if(s.t<s.botNext)return;
  const likely=[...s.suspects].filter(([id,hits])=>!s.people[id].away&&hits>=2);
  if(likely.length&&s.t>50&&s.random()<.13){
    command(s,1,{kind:"expose",id:pick(s,likely)[0]});return;
  }
  if((n===3&&s.t>=66)||(n<3&&s.t>=unlockAt[n]+5)){
    visit(s,a,n===3?6:s.jobs[1][n]);s.botNext=s.t+10;
  }else{
    plan(s,a);s.botNext=s.t+range(s,4,8);
  }
}
function mission(s,i){
  const n=s.counts[i],id=n===3?6:s.jobs[i][n],a=s.people[s.players[i]];
  const distance=radius(a,at(id));
  const arriving=a.goal?.place===id&&distance<60;
  const displaced=!a.goal&&a.stay?.place===id&&distance>75&&distance<92;
  if((arriving||displaced)&&s.t>=(unlockAt[n]||0)){
    const station=at(id);
    a.stay={x:a.x*.65+station.x*.35,y:a.y*.65+station.y*.35,place:id};
    a.goal=null;a.pose=1;
    a.last=id;a.gaze=Math.atan2(places[id][5]-a.y,places[id][4]-a.x);a.look=s.t+2.7;
    a.next=s.t+4;a.vx*=.35;a.vy*=.35;
  }
  if(s.t<unlockAt[n]||distance>85||Math.hypot(a.vx,a.vy)>44){
    s.progress[i]=0;return;
  }
  s.progress[i]+=dt;
  if(s.progress[i]+1e-8<(n===3?.8:2.25))return;
  if(n===3)return finish(s,i,"escape");
  s.counts[i]++;
  s.progress[i]=0;
  // A witness recalls the five nearest masks, in no particular order.
  // The thief is always in the group, even if the crowd was tightly packed.
  const bystanders=s.people.filter(b=>!b.away&&!s.players.includes(b.id))
    .sort((b,c)=>radius(b,at(id))-radius(c,at(id))).slice(0,4);
  const masks=shuffled(s,[a,...bystanders].map(b=>b.id));
  s.clues[1-i].push({id,time:s.t+3,masks});
  a.stay=null;
  // Leave naturally after collecting a secret. A fresh command overrides it.
  a.coverAt=s.t+range(s,.7,2.9);
  if(s.solo&&i===1)s.botNext=s.t+range(s,5,9);
}
function step(s){
  s.t=Math.round((s.t+dt)*100)/100;
  if(s.t<0)return;
  const act=actAt(s.t);
  if(act!==s.act)changeAct(s,act);
  if(s.solo)detective(s);
  if(s.phase==="end")return;
  for(const a of s.people)if(!a.away)steer(s,a);
  const d=radius(...s.players.map(id=>s.people[id]));
  s.nearest=Math.min(d,s.nearest);
  if(!s.close&&d<90){s.close=true;s.passes++;}
  if(d>135)s.close=false;
  if(Number.isInteger(s.t*2))sample(s);
  for(let i=0;i<2;i++){
    mission(s,i);
    if(s.phase==="end")return;
  }
  if(s.t>=90){
    const [a,b]=s.counts;
    finish(s,a===b?-1:a>b?0:1,"time");
  }
}
export function advance(s,now){
  if(s.phase!=="play"||s.paused)return false;
  while(now-s.stamp>=50&&s.phase==="play"){
    s.stamp+=50;step(s);
  }
  if(s.phase==="end"||s.t-s.lastSent>=.149){
    s.lastSent=s.t;return true;
  }
  return false;
}
// Never serialise simulation internals, opposing errands or planned paths.
// Everybody, including humans, is reduced to the same visible pose.
export function view(s,i){
  const base={phase:s.phase,match:s.match,ready:s.ready.slice()};
  if(s.phase==="lobby")return base;
  const n=s.counts[i];
  return {...base,t:s.t,me:s.players[i],jobs:s.jobs[i].slice(),count:n,
    progress:Math.min(1,s.progress[i]/(n===3?.8:2.25)),
    clues:s.clues[i].filter(c=>c.time<=s.t).map(({id,time,masks})=>({id,time,masks:masks.slice()})),
    crowd:s.people.map(a=>a.away?null:[Math.round(a.x),Math.round(a.y),
      Math.round(a.heading*10),Math.round(Math.hypot(a.vx,a.vy)),a.pose]),
    ...(s.phase==="end"?{result:s.result}:{})};
}
