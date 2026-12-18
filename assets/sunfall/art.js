import {W,H,cellsOf,forecast,collapse,lead,GOAL,beat} from "./rules.js";
const tau=2*Math.PI,clamp=v=>Math.max(0,Math.min(1,v));
const colors=[
  [],
  ["#0162be","#13cfed","#b5ffff","#062752"],
  ["#cc3143","#ff8137","#ffedaf","#591429"],
  ["#7824b2","#ce80ff","#ffe0ff","#3b1565"],
  ["#007969","#3de996","#edff9a","#044044"]
];
const paths=[
  [],
  [[-.6,-.92],[.6,-.92],[.92,-.6],[.92,.6],[.6,.92],[-.6,.92],[-.92,.6],[-.92,-.6]],
  Array.from({length:8},(_,i)=>[Math.cos(i*tau/8)*.99,Math.sin(i*tau/8)*.99]),
  [[0,-1],[.96,0],[0,1],[-.96,0]],
  [[0,-1],[.9,-.34],[.74,.76],[0,.97],[-.74,.76],[-.9,-.34]]
];
function poly(c,points,fill,stroke,w=1){
  c.beginPath();
  for(const [x,y] of points)c.lineTo(x,y);
  c.closePath();
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke();}
}
function glow(c,x,y,r,col,alpha=1){
  c.save();c.globalAlpha*=alpha;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,col);g.addColorStop(1,col+"00");
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore();
}
function line(c,x,y,u,v,color,w=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
  c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
function ring(c,x,y,r,color,w=1,a=0,b=tau){
  c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function star(c,x,y,size,color){
  poly(c,[[x,y-size],[x+size*.2,y-size*.2],[x+size*.83,y],[x+size*.2,y+size*.2],[x,y+size],[x-size*.2,y+size*.2],[x-size*.83,y],[x-size*.2,y-size*.2]],color);
}
// Bevels are pre-rendered once. Shape, glyph and value all distinguish
// the four stones, including when only a small opponent board is visible.
const textures=new Map();
function texture(k){
  if(textures.has(k))return textures.get(k);
  const buf=document.createElement("canvas");
  buf.width=buf.height=152;
  const c=buf.getContext("2d");
  c.translate(76,76);c.scale(68,68);c.lineJoin="round";
  const [low,mid,hi,dark]=colors[k],a=paths[k];
  const inner=a.map(([x,y])=>[x*.69,y*.69-.06]);
  poly(c,a.map(([x,y])=>[x,y+.055]),dark,"#07111d",.08);
  poly(c,a,mid);
  for(let i=0;i<a.length;i++){
    const j=(i+1)%a.length;
    const shade=a[i][1]+a[j][1];
    poly(c,[a[i],a[j],inner[j]],shade<-.35?hi:shade>.65?low:mid);
    poly(c,[a[i],inner[i],inner[j]],shade<0?"#ffffff8c":"#1a092a66");
  }
  const g=c.createLinearGradient(-.55,-.8,.3,.76);
  g.addColorStop(0,hi);g.addColorStop(.3,mid);g.addColorStop(.79,low);g.addColorStop(1,mid);
  poly(c,inner,g,hi,.027);
  poly(c,a,null,hi,.035);
  c.save();c.clip();
  poly(c,[[-1,-1],[1,-1],[1,-.53],[-1,.22]],"#ffffff2e");c.restore();
  c.save();c.translate(0,-.04);
  if(k===1)poly(c,[[0,-.38],[.36,0],[0,.38],[-.36,0]],dark,hi,.06);
  if(k===2){ring(c,0,0,.27,dark,.17);ring(c,0,0,.18,hi,.055);}
  if(k===3)star(c,0,0,.44,dark);
  if(k===4)poly(c,[[0,-.38],[.37,.3],[-.37,.3]],dark,hi,.055);
  c.restore();
  star(c,-.36,-.5,.127,"#ffffff");
  textures.set(k,buf);
  return buf;
}
function gem(c,x,y,k,r=.5,alpha=1){
  c.save();c.globalAlpha*=alpha;
  c.drawImage(texture(k),x-r,y-r,2*r,2*r);c.restore();
}
export function pairArt(canvas,values){
  if(canvas.dataset.key===values.join(""))return;
  canvas.dataset.key=values.join("");
  canvas.width=192;canvas.height=98;
  const c=canvas.getContext("2d");
  c.scale(96,96);
  values.forEach((k,i)=>gem(c,i+.5,.5,k,.55));
}
function drawGrid(c,grid){
  for(let i=0;i<grid.length;i++)if(grid[i])gem(c,i%W+.5,Math.floor(i/W)+.5,grid[i]);
}
function dust(c,i,k,t){
  const x=i%W+.5,y=Math.floor(i/W)+.5;
  glow(c,x,y,1.45,colors[k][2],(1-t)*.86);
  ring(c,x,y,.25+.65*t,colors[k][2],.04*(1-t));
  for(let j=0;j<9;j++){
    const a=j*tau/9+i,r=.25+t*(.8+j%3*.49);
    star(c,x+Math.cos(a)*r,y+Math.sin(a)*r+t*t*.65,(1-t)*.175,j%2?colors[k][1]:"#fffada");
  }
}
function sequence(c,last,elapsed){
  // No timers own the board. A new hard drop can supersede this trail
  // at any point, even during a long chain.
  const {before,start,end,waves}=last;
  if(elapsed<115){
    drawGrid(c,before);
    const t=clamp(elapsed/115);
    for(const [i,[x,y,k]] of end.entries()){
      const py=start[i][1]+.5,cy=py+(y+.5-py)*t*t;
      const g=c.createLinearGradient(x,py-1,x,cy);
      g.addColorStop(0,colors[k][1]+"00");g.addColorStop(1,colors[k][1]+"9a");
      c.fillStyle=g;c.fillRect(x+.19,py-1,.62,cy-py+1);
      gem(c,x+.5,cy,k);
    }
    return true;
  }
  let grid=before.slice();
  for(const [x,y,k] of end)grid[y*W+x]=k;
  let age=elapsed-115;
  if(!waves.length&&age<140){
    drawGrid(c,grid);
    for(const [x,y,k] of end)glow(c,x+.5,y+.5,.85,colors[k][2],.49*(1-age/140));
    return true;
  }
  for(const group of waves){
    const next=collapse(grid,group);
    if(age<272){
      const t=age/272,fall=clamp((t-.32)*1.6);
      for(const [from,to,k] of next.moves){
        gem(c,from%W+.5,Math.floor(from/W)+.5+(to-from)/W*fall*fall,k);
      }
      for(const i of group){
        if(t<.4)gem(c,i%W+.5,Math.floor(i/W)+.5,grid[i],.51+t*.3,1-t*2);
        dust(c,i,grid[i],t);
      }
      return true;
    }
    age-=272;grid=next.grid;
  }
  drawGrid(c,grid);return false;
}
function ghost(c,p,preview,t){
  c.save();
  for(const [x,y,k] of preview.end){
    c.save();c.translate(x+.5,y+.5);c.scale(.39,.39);
    poly(c,paths[k],colors[k][1]+"30",colors[k][2],.084);
    c.restore();
    gem(c,x+.5,y+.5,k,.33,.66);
  }
  if(preview.waves.length){
    for(const i of preview.waves[0]){
      const x=i%W,y=Math.floor(i/W);
      if(!p.grid[i])continue;
      ring(c,x+.5,y+.5,.45,"#fff4ce",.033+.012*Math.sin(t/166));
    }
  }
  c.restore();
}
function fitCanvas(el,w,h){
  const size=Math.min(3,Math.max(2,window.devicePixelRatio));
  const width=Math.max(1,Math.round(el.clientWidth*size)),height=Math.round(width*h/w);
  if(width!==el.width||el.height!==height){el.width=width;el.height=height;}
  const c=el.getContext("2d");c.setTransform(width/w,0,0,height/h,0,0);c.clearRect(0,0,w,h);
  return c;
}
export function well(canvas,reduced){
  let n=-1,lastAt=0,then=0,px,py,a,preview,key;
  return (p,now,showGhost=true,t=0,elapsed=0)=>{
    const c=fitCanvas(canvas,W,H);
    const dt=Math.max(1,now-then);then=now;
    const angle=p.r*tau/4;
    if(p.n!==n){
      lastAt=n===-1?-5000:now;n=p.n;px=p.x;py=p.y;a=angle;
    }
    const id=[p.n,p.x,p.r,p.swapped,p.y].join("/");
    if(id!==key){key=id;preview=forecast(p);}
    const v=reduced?1:1-Math.exp(-dt/28);
    px+=(p.x-px)*v;
    const active=cellsOf(p);
    const free=preview.end.every((g,i)=>g[1]>active[i][1]);
    const smoothFall=!reduced&&free&&p.lock===0?clamp((p.fall+elapsed)/beat(t)):0;
    py+=(p.y+smoothFall-py)*v;
    a+=Math.atan2(Math.sin(angle-a),Math.cos(angle-a))*v;
    c.save();
    for(let i=0;i<2;i++){
      const [x,y,k]=active[i],dest=preview.end[i][1];
      const g=c.createLinearGradient(0,y,0,dest+1);
      g.addColorStop(0,colors[k][1]+"18");g.addColorStop(1,colors[k][1]+"06");
      c.fillStyle=g;c.fillRect(x,y,1,dest+1-y);
    }
    const age=now-lastAt;
    if(!reduced&&p.last&&age<120+p.last.waves.length*272+140)sequence(c,p.last,age);
    else drawGrid(c,p.grid);
    if(showGhost)ghost(c,p,preview,reduced?0:now);
    const x=px+.5,y=py+.5,u=x+Math.cos(a),z=y+Math.sin(a);
    line(c,x,y,u,z,"#fff3bd",.15);
    for(const [i,[cx,cy]] of [[x,y],[u,z]].entries()){
      glow(c,cx,cy,1.09,colors[p.gems[i]][1],.44);
      gem(c,cx,cy,p.gems[i],.54);
    }
    if(p.lock>0)ring(c,x,y,.485,"#ffebba",.05,-tau/4,-tau/4+tau*p.lock/440);
    c.restore();
    if(p.last&&age<860&&!reduced&&(p.last.points||p.last.spill)){
      const f=clamp(age/860);
      const label=p.last.spill?"OVERFLOW":(p.last.waves.length>1?p.last.waves.length+"× CHAIN  ":"")+"+"+p.last.points;
      c.globalAlpha=clamp((1-f)*4);c.fillStyle="#fff4cc";c.textAlign="center";
      c.shadowColor="#000b1f";c.shadowBlur=8;c.font="750 .51px Geist, sans-serif";
      c.fillText(label,W/2,H*.57-f*.84);
    }
    c.globalAlpha=1;c.shadowBlur=0;
    return preview;
  };
}
export function review(canvas,last,elapsed){
  const c=fitCanvas(canvas,W,H);
  sequence(c,last,elapsed);
}
// A brass orrery with a revolving corona. The hand follows the signed lead.
export function dial(canvas,reduced){
  let amount=0,time=0;
  return (s,side,now)=>{
    const c=fitCanvas(canvas,300,300);
    const t=reduced?0:now/1000;
    const net=lead(s,side);
    amount+=(Math.max(-1,Math.min(1,net/GOAL))-amount)*(reduced?1:1-Math.exp(-(now-time)/120));
    time=now;
    c.translate(150,150);
    glow(c,0,0,148,"#06172c",.88);
    ring(c,0,0,129,"#c89a5d",1.3);
    ring(c,0,0,115,"#deb77699");
    for(let i=0;i<120;i++){
      const a=i*tau/120;
      line(c,Math.cos(a)*118,Math.sin(a)*118,Math.cos(a)*(i%5?121:126),Math.sin(a)*(i%5?121:126),"#e6c47ecc",i%5?1:2);
    }
    for(let i=0;i<8;i++){
      const a=i*tau/8-t*.09;
      star(c,Math.cos(a)*108,Math.sin(a)*108,4,"#f3ce92");
    }
    const sun=-tau/4-amount*1.48;
    for(const [a,b,col] of [[-3.05,-tau/4,"#81efff"],[-tau/4,-.09,"#ff9366"]]){
      ring(c,0,0,136,col+"80",3,a,b);
    }
    const x=Math.cos(sun)*136,y=Math.sin(sun)*136;
    glow(c,x,y,24,"#ffcc67");star(c,x,y,14,"#fff7cc");
    const color=amount>.02?"#53eaff":amount<-.02?"#ff7951":"#ffb64c";
    glow(c,0,0,119,color,.78);
    for(let i=0;i<136;i++){
      const a=i*tau/136+t*.06;
      const r=75+10*Math.sin(13*a+t*1.3)+7*Math.cos(a*31+t*1.79)+8*(i%3);
      line(c,Math.cos(a)*60,Math.sin(a)*60,Math.cos(a)*r,Math.sin(a)*r,color+"55",1.7);
    }
    const halo=c.createRadialGradient(0,0,61,0,0,100);
    halo.addColorStop(0,"#ffffd6");halo.addColorStop(.14,color+"ad");halo.addColorStop(1,color+"00");
    c.fillStyle=halo;c.fillRect(-100,-100,200,200);
    c.beginPath();c.arc(0,0,63,0,tau);c.fillStyle="#070f20";c.fill();
    ring(c,0,0,63,"#fff5c7",2.4);
    const edge=t*.47-1;
    glow(c,Math.cos(edge)*63,Math.sin(edge)*63,22,"#fffcca");
    star(c,Math.cos(edge)*63,Math.sin(edge)*63,12,"#fff");
    c.textAlign="center";c.fillStyle="#fff5db";c.font="500 47px 'Instrument Serif',serif";
    c.fillText(net>0?"+"+net:String(net),0,7);
    c.fillStyle="#f7d597";c.font="600 12px Geist,sans-serif";c.fillText(net===0?"EVEN":net>0?"AHEAD":"BEHIND",0,31);
  };
}
