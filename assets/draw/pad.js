// Architect table. Positions are in the same 31-knot coordinate system used
// on the server, and the preview runs through the same steering limits.
import {branch} from "./circuit.js";
import {editRoad,half as halfWidth,gates as gateList,reach as gateReach} from "./rules.js";

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const fog="#8bd8ff",blue="#27e9ff",gold="#ffbf59",pink="#ff588a";
const circle=Math.PI*2;
function line(c,x,y,x2,y2,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
}
function fill(c,x,y,w,h,color){
  c.fillStyle=color;c.fillRect(x,y,w,h);
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+"00");
  fill(c,x-r,y-r,2*r,2*r,g);
}
function polygon(c,color,...coords){
  c.fillStyle=color;c.beginPath();
  for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();c.fill();
}
function dot(c,x,y,r,color){
  c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,circle);c.fill();
}
function text(c,s,x,y,color,size=11,align="center"){
  c.font='600 '+size+'px Geist, system-ui, sans-serif';
  c.textAlign=align;c.textBaseline="middle";c.fillStyle=color;c.fillText(s,x,y);
}

// The city is drawn once per size. Its elevated roofs share a vanishing point.
function skyline(w,h,ratio){
  const city=document.createElement("canvas"),c=city.getContext("2d");
  city.width=Math.round(w*ratio);city.height=Math.round(1.3*h*ratio);
  c.scale(ratio,ratio);
  let seed=95112;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const s=clamp(w/360,.86,1.42),H=1.3*h;
  fill(c,0,0,w,H,"#0c1631");
  glow(c,w*.76,H*.52,w*.84,"#29367d");
  for(let i=0;i<340;i++){
    const x=rnd()*w,y=rnd()*H;
    fill(c,x,y,(6+rnd()*25)*s,(6+rnd()*38)*s,"#141e40");
    fill(c,x,y,s,s,rnd()<.5?"#f0a1ac":"#71bedb");
  }
  // Illuminated transit links in the lower levels of the city.
  for(let i=0;i<9;i++){
    const ax=rnd()*w,ex=ax+(rnd()-.5)*w;
    line(c,ax,0,ex,H,"#091832",7);
    line(c,ax,0,ex,H,i%2?"#3fdfff8f":"#ffab5e91",1);
  }
  for(let i=0;i<170;i++){
    const x=rnd()*w,y=rnd()*H;
    const a=s*(8+rnd()*32),b=s*(6+rnd()*36);
    const z=.017+rnd()*.14;
    const u=x+(x-w/2)*z,v=y+(y-H/2)*z;
    const sign=x>w*.5?0:a;
    const hue=[blue,"#9684ff",pink,"#69bbff","#ffa85c"][i%5];
    polygon(c,"#0a132f",x+sign,y,x+sign,y+b,u+sign,v+b,u+sign,v);
    const row=y>H*.5?0:b;
    polygon(c,"#111b3e",x,y+row,x+a,y+row,u+a,v+row,u,v+row);
    for(let j=0;j<10;j++){
      const dx=x+(u-x)*j/10,dy=y+(v-y)*j/10;
      if(rnd()>.5)fill(c,dx+sign,dy+2,.8,b*(.24+rnd()*.62),hue+"94");
      if(rnd()>.5)fill(c,dx+3,dy+row,a*.6,.8,"#87f5ff91");
    }
    fill(c,u,v,a,b,"#0e1835");fill(c,u+2,v+2,a-4,b-4,"#232d56");
    fill(c,u+4,v+4,a*.47,b*.51,"#0d1b3d");
    fill(c,u,v,a,1.3,hue+"93");fill(c,u,v,1.3,b,hue+"68");
    if(i%4===0){
      glow(c,u,v,13,hue+"bf");dot(c,u,v,1.4,"#fff");
    }
  }
  fill(c,0,0,w,H,"#020c21a8");
  glow(c,w*.51,H*.5,w*.53,"#071630ff");
  return city;
}

function racer(c,x,y,size,color,out){
  c.save();c.translate(x,y);c.scale(size/20,size/20);
  const ink=out?pink:color;
  const plume=c.createLinearGradient(0,12,0,45);
  plume.addColorStop(0,ink);plume.addColorStop(1,ink+"00");
  for(const k of [-1,1]){
    polygon(c,plume,k*8,13,k*3,13,k*5,44);
    fill(c,k*8-2,-10,4,6,"#00091a");fill(c,k*8-2,7,4,7,"#00091a");
  }
  polygon(c,"#081329",-10,12,-8,-12,-5,-17,5,-17,8,-12,10,12,8,16,-8,16);
  polygon(c,ink,-8,11,-8,-7,-5,-15,5,-15,8,-7,8,11,6,14,-6,14);
  polygon(c,"#132445",-6,-7,6,-7,5,5,0,9,-5,5);
  polygon(c,"#648db9",-5,-6,5,-6,4,-3,-4,-3);
  fill(c,-2,-15,4,7,"#fff9");
  fill(c,-9,10,18,3,"#0a0f27");fill(c,-9,10,18,1,ink);
  fill(c,-7,-13,4,2,"#fff");fill(c,3,-13,4,2,"#fff");
  fill(c,-7,13,4,2,pink);fill(c,3,13,4,2,pink);
  c.restore();
}
export function makePad(canvas,{reduced=false,onDraw,isSplitting=()=>false,onSplit}){
  const c=canvas.getContext("2d"),events=new AbortController();
  const {signal}=events;
  const initialTouch=canvas.style.touchAction;
  const original=Object.fromEntries(["tabindex","aria-label"].map(k=>[k,canvas.getAttribute(k)]));
  canvas.style.touchAction="none";
  canvas.tabIndex=0;
  canvas.setAttribute("aria-label","Draw the road ahead by dragging. Use left and right to bend, up and down to move the pencil, and Space to straighten.");
  let w,h,ratio,back,step,span,base,frame,pointer,cursor,last;
  let forkStroke=null;
  let road=[],built=-1,started=false,sentAt=-Infinity,pending=false,echoUntil=-1,reach=6;
  const px=x=>w*.5+x*span;
  const py=i=>base-(i-frame.progress)*step;
  const editable=()=>frame&&frame.lock<=30&&["ready","build"].includes(frame.phase);
  const on=(type,listener)=>canvas.addEventListener(type,listener,{signal});
  const endIndex=()=>Math.min(30,Math.ceil(frame.progress+base/step));
  function size(){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return false;
    const d=Math.min(2,devicePixelRatio||1,Math.sqrt(1150000/(width*height)));
    if(width===w&&height===h&&d===ratio)return true;
    w=width;h=height;ratio=d;
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    c.setTransform(d,0,0,d,0,0);
    base=h*.834;
    step=base/clamp(9+h/w*1.85,9,13);
    span=w*.393;
    back=skyline(w,h,Math.min(1.5,d));
    return true;
  }
  // The pointer can sample faster than the room can publish. Keep the latest
  // contiguous edit locally and send that stroke in one bounded message.
  const queue=new Map();
  function flush(force=false){
    if(!pending||(!force&&performance.now()-sentAt<92))return;
    pending=false;
    const batch=[...queue].filter(([i])=>i>=frame.lock).sort((a,b)=>a[0]-b[0]);
    queue.clear();
    if(!batch.length||!editable())return;
    sentAt=performance.now();echoUntil=sentAt+460;
    onDraw(batch.slice(0,24));
  }
  function update(index,x,fresh=false){
    if(!editable())return;
    const i=clamp(index,frame.lock,endIndex());
    x=Math.round(clamp(x,-.78,.78)*1000)/1000;
    if(!fresh&&last&&i===last.i&&x===last.x)return;
    const points=[],lock=frame.lock;
    let join=i-1;
    if(!fresh&&last&&i<last.i)points.push([i,x],[last.i,last.x]);
    else if(!fresh&&last&&i>last.i&&last.i>=frame.lock)points.push([last.i,last.x],[i,x]);
    else {
      // Keep the start of this bend fixed while dragging sideways. Recompute
      // the whole approach so the previous pointer sample cannot trap the tip.
      join=Math.max(lock-1,last&&!fresh?last.join:Math.min(built,i-4));
      for(let j=join+1;j<=i;j++)points.push([j,road[join]+(x-road[join])*(j-join)/(i-join)]);
    }
    if(fresh||!last||i===last.i){
      // A low, horizontal drag can still command a full-width bend.
      const extra=Math.min(30,i+Math.ceil(Math.abs(x-(road[i-1]||0))/.235));
      if(extra>i&&i-frame.lock<3)points.push([extra,x]);
    }
    built=editRoad(road,points,lock,built);
    const stop=Math.max(...points.map(([j])=>j));
    for(let j=lock;j<=stop;j++)queue.set(j,road[j]);
    started=pending=true;last={x,i,join};cursor={i,x};
    flush(fresh);
  }
  function trace(fresh=false){
    if(!pointer||!editable())return;
    const i=Math.round(frame.progress+(base-pointer.y)/step);
    if(forkStroke){
      const k=clamp(i,frame.lock,endIndex());
      forkStroke.set(k,Math.round(clamp((pointer.x-w/2)/span,-.94,.94)*1000)/1000);
      cursor={i:k,x:forkStroke.get(k)};
    }else update(i,(pointer.x-w/2)/span,fresh);
  }
  function read(e){
    const r=canvas.getBoundingClientRect();
    pointer={id:e.pointerId,x:(e.clientX-r.left)*w/r.width,y:(e.clientY-r.top)*h/r.height};
  }
  on("pointerdown",e=>{
    if(pointer||e.button!==0||!editable())return;
    canvas.setPointerCapture(e.pointerId);
    if(isSplitting()){
      flush(true);
      forkStroke=new Map();
    }
    read(e);trace(true);paint();
  });
  on("pointermove",e=>{
    if(!pointer||e.pointerId!==pointer.id)return;
    read(e);trace();
  });
  function release(e){
    if(pointer&&pointer.id===e.pointerId){
      const stroke=forkStroke;
      pointer=null;cursor=null;last=null;forkStroke=null;flush(true);
      if(stroke&&e.type==="pointerup"&&stroke.size&&editable()){
        started=true;onSplit([...stroke].slice(-12));
      }
    }
  }
  on("pointerup",e=>{if(pointer?.id===e.pointerId){read(e);trace()}release(e)});
  on("pointercancel",release);on("lostpointercapture",release);
  on("keydown",e=>{
    if(!editable()||e.ctrlKey||e.metaKey||e.altKey||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"," "].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    reach=clamp(reach+(e.key==="ArrowUp"?1:e.key==="ArrowDown"?-1:0),3,Math.floor(base/step));
    const i=clamp(Math.ceil(frame.progress)+reach,frame.lock,30);
    const x=cursor?.x??road[i];
    if(e.key==="ArrowUp"||e.key==="ArrowDown")cursor={i,x:road[i]};
    else if(isSplitting()){
      const offset=e.key==="ArrowLeft"?-.62:e.key==="ArrowRight"?.62:road[i]>0?-.65:.65;
      started=true;onSplit([[i,clamp(road[i]+offset,-.91,.91)]]);
    }else update(i,e.key===" "?0:x+(e.key==="ArrowLeft"?-.16:.16),!e.repeat);
    paint();
  });
  on("blur",()=>{cursor=last=pointer=forkStroke=null;flush(true)});
  function paint(){
    if(!frame||!w||!h||!back)return;
    const {progress,players,side,half=halfWidth,gates=gateList,lock}=frame;
    const pulse=reduced?0:(frame.time||0),unit=clamp(w/390,.83,1.37);
    const width=half*span,from=Math.max(0,Math.floor(progress-(h-base)/step)-1);
    const horizon=Math.min(30,Math.ceil(progress+base/step));
    const barrier=py(lock-.5),draw=editable();
    const at=i=>{
      if(i<=0)return px(road[0]);
      const k=Math.floor(i),a=road[k];
      return px(a+((road[k+1]??a)-a)*(i-k));
    };
    c.drawImage(back,0,-h*.3+(reduced?0:h*.01*progress),w,h*1.3);
    c.lineJoin="round";c.lineCap="round";
    const field=c.createLinearGradient(0,0,0,h);
    field.addColorStop(0,"#0d5f8055");field.addColorStop(.47,"#0d759024");field.addColorStop(1,"#02102422");
    fill(c,0,0,w,h,field);
    for(let j=-5;j<=5;j++)line(c,px(j/5),0,px(j/5),h,j?"#83d5ff20":"#a2dfff40",.85);
    for(let i=from;i<=horizon;i++){
      const y=py(i);
      line(c,0,y,w,y,i%2?"#b4eaff0e":"#b4eaff24",.85);
      if(i%2===0)for(let j=-5;j<=5;j+=2){
        line(c,px(j/5)-2,y,px(j/5)+2,y,"#c1fbff42",1.4);
        line(c,px(j/5),y-2,px(j/5),y+2,"#c1fbff42",1.4);
      }
    }
    // Projected, authored and committed lanes have different finishes.
    const start=from?from:Math.floor(progress-(h-base)/step)-1;
    function band(a,b,offset,color,t,dash){
      if(a>=b)return;
      c.beginPath();c.moveTo(at(a)+offset,py(a));
      for(let i=Math.floor(a)+1;i<b;i++)c.lineTo(at(i)+offset,py(i));
      c.lineTo(at(b)+offset,py(b));c.strokeStyle=color;c.lineWidth=t;
      if(dash)c.setLineDash(dash);c.stroke();if(dash)c.setLineDash([]);
    }
    function roadbed(a,b,tone,rail,ghost){
      if(a>=b)return;
      c.beginPath();c.moveTo(at(a)-width,py(a));
      for(let i=Math.floor(a)+1;i<b;i++)c.lineTo(at(i)-width,py(i));
      c.lineTo(at(b)-width,py(b));c.lineTo(at(b)+width,py(b));
      for(let i=Math.ceil(b)-1;i>a;i--)c.lineTo(at(i)+width,py(i));
      c.lineTo(at(a)+width,py(a));c.closePath();c.fillStyle=tone;c.fill();
      for(const dir of [-1,1]){
        const edge=width*dir;
        band(a,b,edge,rail+"14",13*unit);
        band(a,b,edge,rail+"40",5*unit);
        band(a,b,edge,ghost?rail+"aa":rail,1.6*unit,ghost?[6,7]:null);
        if(!ghost)band(a,b,edge-dir*5,rail+"8e",.9);
        band(a,b,edge*.56,rail+"5e",1.1,[6,10]);
      }
      band(a,b,0,rail+"64",1.2,[3,4]);
    }
    const stop=Math.min(horizon,lock-.5),ink=Math.min(horizon,Math.max(stop,built));
    roadbed(start,stop,"#111932","#76a6c9");
    roadbed(stop,ink,"#0b3c57",blue);
    roadbed(ink,horizon,"#167b9e4f","#83eaff",true);
    const fork=forkStroke?.size?branch(road,[...forkStroke].slice(-12),lock,"draft"):frame.paths?.[0];
    if(fork&&fork.start<=horizon&&fork.start+fork.xs.length>from){
      const stroke=(thick,tint,dash=[])=>{
        c.beginPath();
        fork.xs.forEach((x,j)=>c.lineTo(px(x),py(fork.start+j)));
        c.lineWidth=thick;c.setLineDash(dash);c.strokeStyle=tint;c.stroke();c.setLineDash([]);
      };
      stroke(fork.half*span*2+3,"#63ff9c");
      stroke(fork.half*span*2,"#0d654c");
      stroke(2.4,"#80ffd9",[7,6]);
    }
    for(let j=Math.max(1,lock);j<=horizon;j++){
      const x=at(j),y=py(j);
      line(c,x-width,y,x+width,y,"#5cf7ff2e");
      if(gates.includes(j))continue;
      dot(c,x,y,3.7,"#021735");dot(c,x,y,2.4,j<=built?"#e1ffff":"#78d9e6");
    }
    // A moving ruler marks the projected crossings relative to the drivers.
    const tick=Math.max(1,Math.round(step/9));
    for(let j=1;j<=(30-progress)/2;j++){
      const y=py(progress+j*2);
      if(y<9)break;
      if(Math.abs(y-barrier)<16)continue;
      line(c,0,y,6,y,fog);
      text(c,"+"+j+"s",10,y,"#baddf4",10*unit,"left");
      line(c,w-5,y,w,y,fog);
      for(let n=1;n<tick;n++)line(c,w-3,y+step*2*n/tick,w,y+step*2*n/tick,"#75dfff6a");
    }
    for(const g of gates){
      if(g<progress||g>horizon)continue;
      const x=at(g),y=py(g),r=span*gateReach;
      glow(c,x,y,r*1.45,"#e881225c");
      polygon(c,"#863516e5",x-r,y+6,x,y-6,x+r,y+6,x+r,y+10,x,y-2,x-r,y+10);
      for(const n of [-1,1]){
        line(c,x,y-6,x+n*r,y+6,gold,2.3);
        line(c,x,y,x+n*r,y+12,"#ffb455be",1.4);
        dot(c,x+n*r,y+6,2.7,"#fff4c1");
      }
    }
    if(horizon===30){
      const fy=py(30);
      const s=width/7;
      for(let n=0;n<14;n++)for(let row=0;row<2;row++)
        fill(c,at(30)-width+s*n,fy-(row+1)*s,s+.25,s+.25,(row+n)%2?"#e3fcff":"#060c21");
      if(fy>2*s+21)text(c,"HANDOFF",at(30),fy-2*s-11,"#e9ffff",11);
    }
    const drivers=players.filter((p,i)=>i!==side);
    const size=clamp(width*.40,15,28),placed=[];
    for(const p of drivers){
      const x=px(p.x),y=base;
      let dy=0,dx=0;
      // Separate icons sharing the exact same lane at the starting line.
      for(let n=0;n<=drivers.length;n++){
        dx=n===0?0:(n%2?1:-1)*Math.ceil(n/2)*size*.88;
        if(!placed.some(o=>Math.abs(o-x-dx)<size*.7))break;
      }
      if(x+dx<12||x+dx>w-12){dx=0;dy=size}
      placed.push(x+dx);
      glow(c,x+dx,y+dy,size*1.8,p.off?"#ff366abf":p.color+"77");
      racer(c,x+dx,y+dy,size,p.color,p.off);
    }
    if(draw){
      const y=barrier;
      line(c,0,y,w,y,"#062034b0",4);
      line(c,0,y,w,y,"#82f6feaf",1.4);
      const locked=frame.phase==="build";
      for(const side of [-1,1]){
        const x=side>0?0:w;
        polygon(c,"#6feaf4",x,y-5,x+side*8,y,x,y+5);
      }
      if(locked&&y>=16){
        const x=at(lock-.5)<w*.5?w-77:9;
        fill(c,x,y-10,68,20,"#0b192c");
        c.strokeStyle="#87f4ff8f";c.lineWidth=1;
        c.strokeRect(x+.5,y-9.5,67,19);
        fill(c,x+8,y-1,7,6,fog);
        c.beginPath();c.arc(x+11.5,y-1,2.5,Math.PI,circle);c.stroke();
        text(c,"LOCKED",x+20,y+.45,"#ddf6ff",10,"left");
      }
      if(!started&&!isSplitting()){
        const x=w*.5,hy=Math.max(26,Math.min(h*.31,y*.516));
        const a=clamp(w/385,.9,1.14);
        c.save();c.translate(x,hy);c.scale(a,a);
        const dx=2*Math.sin(pulse*4);
        for(const side of [-1,1]){
          const k=side*(110+dx);
          line(c,k-side*6,0,k+side*7,0,blue,2);
          line(c,k,6,k+side*7,0,blue,2);line(c,k,-6,k+side*7,0,blue,2);
        }
        c.beginPath();c.roundRect(-96,-18,192,36,18);
        c.fillStyle="#04162cf5";c.fill();c.strokeStyle="#78edff";c.lineWidth=1.2;c.stroke();
        polygon(c,blue,-80,6,-79,1,-71,-7,-67,-3,-75,5);
        text(c,"Drag to draw the road",10,0,"#e7fdff",14);c.restore();
      }
      if(cursor&&cursor.i>=lock){
        const x=px(cursor.x),y=py(cursor.i);
        const tx=at(cursor.i);
        line(c,x,y,tx,y,"#e1ffffb8",1);
        glow(c,x,y,26,"#72ffe7ac");
        c.lineWidth=2;c.strokeStyle="#fff";c.beginPath();c.arc(x,y,10,0,circle);c.stroke();
        dot(c,x,y,4,"#fff");
      }
    }
  }
  function render(next){
    if(signal.aborted||!next||!size())return;
    const reset=!frame||frame.side!==next.side||frame.progress>next.progress+1;
    frame=next;
    if(reset){
      road=next.road.slice();built=next.built;
      pending=started=false;pointer=last=cursor=null;
      queue.clear();echoUntil=sentAt=-Infinity;
    }else if(!pending&&performance.now()>echoUntil){
      road=next.road.slice();built=next.built;
    }else{
      for(let i=0;i<next.lock;i++)road[i]=next.road[i];
    }
    trace();flush();paint();
  }
  return {render,dispose(){
    events.abort();queue.clear();back=frame=pointer=null;
    canvas.style.touchAction=initialTouch;
    for(const [name,value] of Object.entries(original)){
      if(value===null)canvas.removeAttribute(name);else canvas.setAttribute(name,value);
    }
  }};
}
