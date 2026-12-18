import {figure,color} from "./figures.js";
import {actAt} from "./rules.js";

const gold="#ffe6a2",ice="#85fffa",rose="#ff9b9c";
const TAU=2*Math.PI;
function ring(c,x,y,r,h,color,width=2){
  c.beginPath();c.ellipse(x,y,r,h,0,0,TAU);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function star(c,x,y,r,color){
  c.beginPath();c.moveTo(x,y-r*1.5);c.lineTo(x+r*.27,y-r*.23);
  c.lineTo(x+r,y);c.lineTo(x+r*.27,y+r*.23);c.lineTo(x,y+r*1.5);
  c.lineTo(x-r*.27,y+r*.23);c.lineTo(x-r,y);c.lineTo(x-r*.27,y-r*.23);
  c.closePath();c.fillStyle=color;c.fill();
}
function bloom(c,x,y,r,tint,strength){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,tint);g.addColorStop(1,tint+"00");
  c.save();c.globalAlpha=strength;c.globalCompositeOperation="screen";
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
}
function firework(c,x,y,t,color){
  const flash=Math.max(0,1-t*.72);
  bloom(c,x,y,93,color,flash*.38);
  bloom(c,x,245,218,color,flash*.14);
  const radius=63*(1-Math.exp(-t*2.6));
  c.save();c.globalAlpha=Math.max(0,1-t*.5);c.strokeStyle=color;c.lineWidth=2.2;
  c.beginPath();
  for(let i=0;i<32;i++){
    const a=TAU*i/32,dx=Math.cos(a)*radius*(i%2?.68:1),dy=Math.sin(a)*radius;
    c.moveTo(x+dx,y+dy+14*t*t);
    c.lineTo(x+dx*.72,y+dy*.72+10*t*t);
  }
  c.stroke();c.restore();
}
function atmosphere(c,act,t,reduced){
  if(act===1){
    const glow=c.createRadialGradient(500,143,32,500,512,680);
    glow.addColorStop(0,"#3ca4e557");glow.addColorStop(.43,"#05153266");glow.addColorStop(1,"#020616ee");
    c.fillStyle=glow;c.fillRect(0,0,1000,800);
    if(!reduced){
      c.fillStyle="rgba(173,222,255,"+Math.pow(Math.max(0,Math.cos(t*1.28)),16)*.14+")";
      c.fillRect(0,0,1000,800);
    }
  }
  if(act!==1){
    for(const x of [58,942])bloom(c,x,65,170,"#ffae50",reduced?.22:.2+Math.sin(t*4+x)*.045);
    bloom(c,500,69,145,"#a5eaff",.15);
  }
  if(act===2)for(let i=0;i<3;i++)firework(c,439+48*i,50+i%2*16,reduced?.55:(t+i*.67)%2,[gold,rose,ice][i]);
  if(act===3){
    const g=c.createLinearGradient(0,0,0,800);g.addColorStop(0,"#6e244336");g.addColorStop(1,"#350a3366");
    c.fillStyle=g;c.fillRect(0,0,1000,800);
  }
  if(reduced)return;
  c.save();
  for(let i=0;i<65;i++){
    const y=(i*143+8000-(t*9)%800)%800;
    c.globalAlpha=.32+.3*Math.sin(t*2+i*4);
    const x=(i*293)%1000+Math.sin(t*.6+i)*7;
    if(act===3&&i%2===0){
      c.fillStyle="#ff8e96";c.beginPath();c.ellipse(x,800-y,5,2,Math.sin(t+i),0,TAU);c.fill();
    }else star(c,x,y,i%6===0?3.2:1.5,gold);
  }
  c.restore();
}
function mark(c,x,y,size,color,t,me){
  c.save();c.translate(x,y);
  c.shadowBlur=10;c.shadowColor=color;
  ring(c,0,0,size,size*.38,"#061224",8);
  ring(c,0,0,size,size*.38,color,4);
  c.translate(0,-size*2.6+Math.sin(t*3)*4);
  c.fillStyle=color;c.strokeStyle="#08111c";c.lineWidth=3;
  c.beginPath();c.moveTo(0,0);c.lineTo(-15,-17);
  if(me){c.lineTo(-5,-13);c.lineTo(0,-25);c.lineTo(5,-13);}
  c.lineTo(15,-17);c.closePath();c.fill();c.stroke();c.restore();
}
export function roomScene(canvas,reduced){
  const c=canvas.getContext("2d");
  let last=0,current=[],state,waypoint,until=0;
  function ingest(s){
    state=s;
    current=s.crowd.map((p,i)=>p?(current[i]||p.slice()):null);
  }
  function draw(now,selected){
    const t=reduced?0:now/1000;
    const width=Math.round(Math.min(2000,canvas.clientWidth*Math.max(1.5,devicePixelRatio)));
    if(width<10||!state)return;
    if(canvas.width!==width){
      canvas.width=width;canvas.height=Math.round(width*.8);c.setTransform(width/1000,0,0,width/1000,0,0);
    }
    c.clearRect(0,0,1000,800);
    const amount=1-Math.exp(-Math.min(400,now-last)/87);
    last=now;
    const act=actAt(Math.max(0,state.t));
    atmosphere(c,act,t,reduced);
    if(waypoint&&now<until){
      ring(c,...waypoint,27,13,gold,3);star(c,...waypoint,8,gold);
    }
    const order=[];
    for(let i=0;i<current.length;i++){
      const p=current[i];
      if(!p)continue;
      const target=state.crowd[i];
      for(let k=0;k<4;k++)p[k]+=(target[k]-p[k])*amount;
      p[4]=target[4];
      order.push(i);
      const [x,y]=p;
      // Fragmented reflections in polished marble under each silk gown.
      c.save();c.fillStyle=color(i);
      for(let j=0;j<5;j++){
        c.globalAlpha=.095-j*.016;
        c.beginPath();c.ellipse(x+Math.cos(j)*2,y+7+j*9,19-j*2,5,0,0,TAU);c.fill();
      }
      c.restore();
      c.fillStyle="#00051180";c.beginPath();c.ellipse(x,y,30,10,0,0,TAU);c.fill();
    }
    order.sort((a,b)=>current[a][1]-current[b][1]);
    for(const i of order){
      const [x,y,angle,speed,pose]=current[i];
      const size=(.75+y*.00038)*(canvas.clientWidth<530?1.19:1);
      c.save();c.translate(x,y);c.scale(size,size);
      if(act===1)c.globalAlpha=.84;
      figure(c,i,angle/10,Math.min(1,speed/100),pose,t);c.restore();
    }
    // Keep the crown visible when other guests walk in front.
    for(const i of [selected,state.me]){
      if(!current[i])continue;
      const [x,y]=current[i],size=(.75+y*.00038)*(canvas.clientWidth<530?1.19:1);
      mark(c,x,y,40*size,i===state.me?ice:rose,t,i===state.me);
    }
  }
  function pick(x,y){
    return current.map((p,i)=>[i,p?Math.hypot(p[0]-x,(p[1]-y-42)*.68):Infinity])
      .filter(([i,d])=>i!==state.me&&d<(canvas.clientWidth<550?49:34))
      .sort((a,b)=>a[1]-b[1]).map(([i])=>i);
  }
  function point(x,y){waypoint=[x,y];until=performance.now()+980;}
  return {ingest,draw,pick,point};
}
export function trace(canvas,result,side,fraction){
  const c=canvas.getContext("2d");
  c.clearRect(0,0,1000,800);c.lineCap="round";c.lineJoin="round";
  const n=Math.max(0,Math.floor(fraction*(result.paths.length-1)));
  for(const j of [1-side,side]){
    const k=j*2;
    c.strokeStyle=j===side?ice:rose;c.lineWidth=5;
    c.beginPath();
    for(let i=0;i<=n;i++)c.lineTo(result.paths[i][k],result.paths[i][k+1]);
    c.stroke();
    const x=result.paths[n][k],y=result.paths[n][k+1];
    ring(c,x,y,36,13,c.strokeStyle,5);
    c.save();c.translate(x,y);c.scale(1.32,1.32);
    figure(c,result.players[j],1.6,0,0,0);c.restore();
  }
}
