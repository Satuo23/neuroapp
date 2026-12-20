// Distance is measured in knots (12 m), lateral coordinates span -1…1.
// All timers advance on the same 50 ms tick as the room, never a client frame.
const dt=.05,firstRamp=11,spacing=15,runout=8;
const clip=(x,a,b)=>Math.min(b,Math.max(a,x));
const rounded=v=>Math.round(v*1000)/1000;
const decay=v=>Math.max(0,rounded(v-dt));
const addBar=p=>{p.charge=Math.min(3,p.charge+1)};

export function ramps(g){
  const result=[];
  for(let k=firstRamp;k<=g.built-runout;k+=spacing)result.push(k);
  return result;
}
export function initCar(p){
  Object.assign(p,{launch:"",vx:0,drift:false,slide:0,skid:0,drifted:0,
    draft:0,chase:0,near:0,passes:0,nextRamp:firstRamp,air:0,hang:0,
    gravity:"",flight:0,roll:0,turn:0,canRoll:false,tricks:0,landed:0});
}
function roll(p){
  p.turn=(p.target<p.x||p.vx<-.1?-1:1)*p.flight;
  p.canRoll=false;
}
function launch(p,perfect){
  p.launch=perfect?"perfect":"early";
  if(perfect)p.boost=Math.max(p.boost,1.1);
}
export function controlCar(g,p,d,now){
  if(p.finish||p.ghost||p.bot||!Number.isFinite(now)||now<g.since||now>=g.deadline)return false;
  if(p.vx===undefined)initCar(p); // Rooms that were already open during an upgrade.
  if(g.phase==="preview"&&d.op==="launch"&&!p.launch){
    launch(p,g.deadline-now<=400);
    return true;
  }
  if(g.phase!=="race")return false;
  if(d.op==="drift"&&typeof d.down==="boolean"){
    p.drift=d.down;
    return true;
  }
  if(d.op==="roll"&&p.canRoll){
    roll(p);
    return true;
  }
  return false;
}

function jump(g,p,i,route){
  const gravity=!p.off&&route.kind==="gravity";
  const key=gravity?"|"+route.id+"|":"";
  const lift=gravity&&!p.gravity.includes(key);
  if(lift)p.gravity+=key;
  const ramp=p.progress>=p.nextRamp&&p.nextRamp<=g.built-runout;
  const launchPad=ramp&&!gravity&&p.progress-p.nextRamp<.5;
  if(ramp)p.nextRamp+=spacing;
  if(!p.flight&&!p.off&&(lift||launchPad)){
    p.hang=p.flight=g.world==="europa"||gravity?30:23;
    p.turn=0;
  }
  if(!p.flight)return;
  p.flight--;
  // Same take-off velocity in both gravities. The parabola meets the road
  // again at the end of its flight, even if the driver uses nitro in mid-air.
  const u=1-p.flight/p.hang;
  p.air=rounded(.48*p.hang*u*(1-u));
  p.canRoll=!p.turn&&p.flight>=8;
  if(p.bot&&p.canRoll&&u>.19&&(i+g.match+Math.floor(p.nextRamp/spacing))%3)roll(p);
  if(!p.turn)return;
  const phase=1-p.flight/Math.abs(p.turn);
  p.roll=rounded(Math.sign(p.turn)*phase*phase*(3-2*phase));
  if(p.flight)return;
  p.roll=p.turn=0;
  if(!p.off&&Math.abs(p.x-route.x)<=route.half*.86){
    p.tricks++;
    p.landed=.9;
    addBar(p);
    p.boost=Math.max(.95,p.boost);
  }
}

function steer(g,p,route){
  const delta=p.target-p.x;
  const slide=p.drift&&!p.air&&!p.off;
  const grip=slide?.45:p.air?.53:g.world==="europa"?.63:.73;
  const limit=slide?2.38:2.08;
  const wish=clip(delta*(slide?13:15),-limit,limit);
  p.vx=rounded(p.vx+(wish-p.vx)*grip);
  const x=p.x+p.vx*dt;
  // Ordinary taps settle precisely. Let the rear axle carry past the target
  // under handbrake, so countersteering and releasing early make a difference.
  if(!slide&&((p.target-x)*delta<=0||Math.abs(delta)<.002)){
    p.x=p.target;p.vx=0;
  }else{
    p.x=clip(x,-1,1);
    if(Math.abs(p.x)===1)p.vx=0;
  }
  const yaw=slide?clip(p.vx/1.24,-1,1):0;
  p.slide=rounded(p.slide+(yaw-p.slide)*.46);
  if(Math.abs(p.slide)<.003)p.slide=0;
  if(p.off)p.skid=0;
  if(slide&&Math.abs(p.vx)>.22&&Math.abs(p.x-route.x)<=route.half){
    // Pay for controlled lateral distance, not time holding the button.
    p.skid=rounded(p.skid+Math.abs(p.vx)*dt);
    if(p.skid>=.55){
      p.skid=rounded(p.skid-.55);
      if(p.charge<3){addBar(p);p.drifted=.65}
    }
  }
}

function traffic(p,i,field){
  // Read the grid before the tick so two identical drivers stay tied even
  // if one of them is updated first. A bit per rival survives room snapshots.
  const me=field[i];
  let wake=0,chase=0;
  if(!me.off&&!me.air)for(let j=0;j<field.length;j++){
    const other=field[j];
    if(i===j||other.off||other.ghost||other.finish||other.air)continue;
    const gap=other.progress-me.progress,dx=Math.abs(other.x-me.x),bit=1<<j;
    if(gap>.34&&gap<2.75&&dx<.19)wake=Math.max(wake,1-.65*dx/.19);
    if(gap>0&&gap<2.75&&(gap>.18||p.chase&bit))chase|=bit;
    if((p.chase&bit)&&gap<=0&&gap>-.35&&dx>=.16&&dx<=.29&&p.near===0){
      p.near=1;
      p.passes++;
      addBar(p);
    }
  }
  p.chase=chase;
  p.draft=rounded(p.draft+clip(wake-p.draft,-.083,.105));
}

export function stepCar(g,p,i,t,route,field=g.players){
  if(p.vx===undefined)initCar(p);
  p.near=decay(p.near);p.landed=decay(p.landed);p.drifted=decay(p.drifted);
  if(p.bot){
    if(!p.launch&&t-g.since<=50)launch(p,(g.match*5+i*3)%7<2);
    p.drift=Math.abs(p.target-p.x)>.12&&Math.abs(p.x-route.x)<route.half*.68;
  }
  traffic(p,i,field);
  jump(g,p,i,route);
  steer(g,p,route);
  if(p.off)return 1.85;
  const target=3.35+(route.extra||0)+(p.boost>0?1:0)+(p.nitro>0?1.65:0)+p.draft*.62-Math.abs(p.slide)*.14;
  // Keep impulse response fast without a full instantaneous speed change.
  const speed=p.speed||3.35;
  return rounded(speed+(target-speed)*(target>speed?.49:.35));
}
