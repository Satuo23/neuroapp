// Two counter-rotating universes. Rings orbit in three dimensions. The
// sections behind the central sphere bend up and over its dark silhouette.
const {sin,cos,sqrt,exp,min,max,abs,PI}=Math,tau=PI*2;
const ice=["#82f7ff","#1e96ff","#6146f4","#eaffff"];
const fire=["#ffe195","#ff743c","#cf267d","#fff5e2"];
const cap=n=>max(0,min(1,n));
function sequence(n){
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}
function layer(w,h){
  const surface=document.createElement("canvas");
  surface.width=Math.ceil(w);surface.height=Math.ceil(h);
  return surface;
}
function grad(g,stops){
  for(const [stop,colour] of stops)g.addColorStop(stop,colour);
  return g;
}
function ray(c,x,y,u,v,paint,weight,alpha){
  c.globalAlpha=cap(alpha);
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);
  c.strokeStyle=paint;c.lineWidth=weight;c.stroke();
}
function disk(c,x,y,r,paint,alpha=1){
  c.globalAlpha=cap(alpha);c.fillStyle=paint;
  c.beginPath();c.arc(x,y,r,0,tau);c.fill();
}
function ring(c,x,y,r,paint,weight,alpha=1){
  c.globalAlpha=cap(alpha);c.beginPath();c.arc(x,y,r,0,tau);
  c.strokeStyle=paint;c.lineWidth=weight;c.stroke();
}
function light(c,x,y,r,col,power=1){
  const g=grad(c.createRadialGradient(x,y,0,x,y,r),[
    [0,col],[.18,col+"79"],[.46,col+"29"],[1,col+"00"]
  ]);
  c.globalAlpha=cap(power);c.fillStyle=g;
  c.fillRect(x-r,y-r,r*2,r*2);
}
function star(c,x,y,r,paint,a){
  light(c,x,y,11*r,paint,a*.7);
  ray(c,x-5*r,y,x+5*r,y,paint,r*.32,a*.58);
  ray(c,x,y-3.3*r,x,y+3.3*r,paint,r*.36,a*.62);
  disk(c,x,y,r,"#ffffff",a);
}

function sky(w,h){
  const picture=layer(w,h),c=picture.getContext("2d");
  const rnd=sequence(7331),n=()=>rnd()+rnd()+rnd()-1.5,k=min(w,h);
  c.fillStyle="#040915";c.fillRect(0,0,w,h);
  c.globalCompositeOperation="lighter";
  // Dust in a folded sheet through the binary, densest near each pole.
  for(let i=0;i<52;i++){
    const f=i/51,u=w*f,v=h*(.31+.34*f-.14*sin(f*tau)+.15*n());
    light(c,u,v,k*(.15+.4*rnd()),f<.45?"#1b4fbe":f<.64?"#7434c4":"#a92c60",.15);
    light(c,u,v,k*(.04+.14*rnd()),f<.45?"#407ee7":"#9c426f",.15);
  }
  for(let i=0;i<4400;i++){
    const f=rnd(),u=f*w,y=h*(.3+.32*f-.16*sin(f*tau)+n()*.24),s=.5+k*.0015*rnd();
    c.fillStyle=f<.55?"#6d9dff":"#ffaa9e";c.globalAlpha=rnd()*.23;
    c.fillRect(u,y,s,s);
  }
  for(let i=0;i<1450;i++){
    const x=rnd()*w,y=rnd()*h,r=(.29+rnd()**5*1.06)*max(.74,k/880);
    const col=rnd()<.2?"#ffe9c5":"#dff5ff";
    if(i%35===0)star(c,x,y,1.49*r,col,.94);
    else disk(c,x,y,r,col,.15+rnd()*.7);
  }
  return picture;
}

// Project a particle in an inclined disk. A larger orbit moves more slowly.
// The bell-shaped displacement on the far side creates the second, lensed arc.
function orbit(a,r,elevation=0,tilt=.21){
  const x=r*cos(a),z=r*sin(a);
  const dy=z*sin(tilt)+elevation*cos(tilt),depth=z*cos(tilt)-elevation*sin(tilt);
  const p=1/(1-depth*.085),u=x*p;
  let v=dy*p;
  if(depth<0)v-=exp(-1.03*u*u)*cap(-depth*1.65)*(.77+elevation*.5);
  return [u,v,p];
}
function trace(c,r,elevation,a0,a1,tilt,segments=70){
  c.beginPath();
  for(let k=0;k<=segments;k++){
    const a=a0+(a1-a0)*k/segments;
    const [x,y]=orbit(a,r,elevation,tilt);
    if(!k)c.moveTo(x,y);else c.lineTo(x,y);
  }
}
function band(c,state,far,seed){
  const {paint,angle,tilt}=state,[hot,main,cool,white]=paint;
  const rand=sequence(seed),noise=()=>rand()+rand()-1;
  const from=far?PI:0;
  c.save();c.rotate(angle);c.globalCompositeOperation="lighter";
  const stroke=(hue,width,alpha)=>{
    c.globalAlpha=cap(alpha);c.lineWidth=width;c.strokeStyle=hue;c.stroke();
  };
  for(const [d,offset,colour,size,power] of [
    [1.62,0,cool,.37,.12],[1.5,0,main,.25,.16],[1.31,0,main,.12,.22],[1.17,0,hot,.032,.36]
  ]){
    trace(c,d,offset,from,from+PI,tilt);
    stroke(colour,size,power);
  }
  for(let i=0;i<235;i++){
    const f=rand()**1.75,r=1.06+1.56*f,delta=(1-f)**2;
    const u=rand()*.92,len=min(1-u,.08+rand()*.7);
    const elev=noise()*(.092+.12*f);
    trace(c,r,elev,from+u*PI,from+(u+len)*PI,tilt,26);
    const hue=i%8===0?white:i%3===0?hot:i%2===0?main:cool;
    stroke(hue,.006+rand()*.014,.052+.19*delta);
  }
  // Wisps and small eddies along the primary disk.
  for(let i=0;i<3600;i++){
    const f=rand()**1.23,r=1.02+1.75*f,a=from+rand()*PI;
    const [x,y,p]=orbit(a,r,noise()*(.21+.12*f),tilt);
    const d=(.003+.015*rand()**5)*p;
    c.fillStyle=i%6===0?white:i%2?hot:main;
    c.globalAlpha=(1-.9*f)*(.12+.68*rand());c.fillRect(x,y,d*1.6,d);
    if(i%101===0)light(c,x,y,.22,main,.25);
  }
  for(let j=0;j<5;j++){
    trace(c,1.1+j*.4,.045*sin(j*3),from,from+PI,tilt);
    stroke(j%2?white:hot,.006,.18);
  }
  c.restore();
}
function lens(c,state,merged){
  const [hot,main,cool,white]=state.paint;
  c.save();
  // A diffuse hot rim, a narrow photon ring, then an opaque event horizon.
  const mantle=grad(c.createRadialGradient(0,0,.7,0,0,1.63),[
    [0,white],[.068,hot],[.135,main+"d4"],[.26,main+"60"],[.54,cool+"2a"],[1,cool+"00"]
  ]);
  disk(c,0,0,1.64,mantle,.91);
  const rim=grad(c.createLinearGradient(-.76,-.34,.76,.34),[
    [0,merged?ice[1]:main],[.21,merged?ice[0]:hot],[.42,white],
    [.51,"#ffffff"],[.69,merged?fire[0]:hot],[1,merged?fire[1]:main]
  ]);
  ring(c,0,0,.781,rim,.063);ring(c,0,0,.822,white,.012,.74);
  disk(c,0,0,.765,"#01040d");
  const dark=grad(c.createRadialGradient(.01,.01,0,.01,.01,.76),[
    [0,"#01030b"],[.75,"#020513"],[.91,cool+"25"],[.96,main+"55"],[1,hot+"da"]
  ]);
  disk(c,.01,.01,.76,dark);
  ring(c,0,0,.765,white,.019,.92);
  c.globalCompositeOperation="lighter";
  for(let i=0;i<25;i++){
    const a=.16+i*.25;
    c.beginPath();c.arc(0,0,.9+i*.013,a,a+.41+.29*cos(i));
    c.globalAlpha=.13+.16*(1+sin(i*17))*.5;c.strokeStyle=i%3?hot:white;
    c.lineWidth=.006+(i%4)*.001;c.stroke();
  }
  star(c,-.56,-.53,.043,hot,.98);
  star(c,.56,.532,.067,hot,.91);
  c.restore();
}
function system(id,scale){
  const merged=id===0;
  const planes=merged?
    [{paint:ice,angle:-.58,tilt:.27},{paint:fire,angle:.58,tilt:.26}]:
    [{paint:id<0?ice:fire,angle:id<0?-.34:.36,tilt:.21}];
  const picture=layer(scale*6.6,scale*6.6),c=picture.getContext("2d");
  c.translate(picture.width/2,picture.height/2);c.scale(scale,scale);
  for(const plane of planes){
    light(c,0,0,3.14,plane.paint[2],.4);
    light(c,0,0,1.94,plane.paint[1],.37);
    band(c,plane,true,251+id);
  }
  lens(c,planes[0],merged);
  for(const plane of planes)band(c,plane,false,822+id);
  return {planes,picture};
}

export function create(canvas,{reduced=false}={}){
  const ctx=canvas.getContext("2d",{alpha:false});
  let disposed=false,lastTime=-Infinity,key="",stars,systems=[],w,h,unit,ratio,lastView;
  const rnd=sequence(34021);
  const flecks=Array.from({length:150},()=>[rnd(),rnd(),rnd(),rnd()*tau]);
  const shards=Array.from({length:119},(_,i)=>{
    const distance=1.12+rnd()*1.64;
    return {a:rnd()*tau,r:distance,height:(rnd()-.5)*.26,speed:1.17/distance**1.5,size:.005+rnd()**4*.018,hue:i%4};
  });
  function map(wide,high,merged){
    const dpr=max(1,min(2,window.devicePixelRatio||1,1350/max(wide,high)));
    const next=Math.round(wide*dpr)+"-"+Math.round(high*dpr)+"-"+merged;
    if(key===next)return;
    key=next;w=canvas.width=Math.round(wide*dpr);h=canvas.height=Math.round(high*dpr);
    stars=sky(w,h);ratio=cap((w/h-.82)/1.05);
    unit=merged?min(w/6.06,h/4.91):min(w/(8.52+ratio*1.22),h/5.12);
    systems=(merged?[0]:[-1,1]).map(i=>system(i,max(62,min(240,unit*1.2))));
  }
  function stardust(t,dx,dy){
    ctx.drawImage(stars,0,0);
    ctx.save();ctx.globalCompositeOperation="lighter";
    for(let i=0;i<flecks.length;i++){
      const [a,b,z,phase]=flecks[i];
      const x=(a*w+unit*dx*z+w)%w,y=(b*h+unit*dy*z+h)%h;
      const r=(1.22+z*1.7)*unit*.0037+.42;
      if(i%12===0)star(ctx,x,y,r,"#b0f8ff",.65+.25*sin(phase+t));
      else disk(ctx,x,y,r,"#deecff",.55+.37*sin(phase+t));
    }
    ctx.restore();
  }
  function streaks(plane,t,direction){
    const c=ctx;
    c.save();c.rotate(plane.angle);c.globalCompositeOperation="lighter";
    for(const item of shards){
      const a=item.a+t*direction*item.speed;
      const [x,y,p]=orbit(a,item.r,item.height,plane.tilt);
      if(sin(a)<0&&x*x+y*y<.63)continue;
      const size=item.size*p,colour=plane.paint[item.hue];
      if(item.size>.018){
        const [u,v]=orbit(a-direction*.064,item.r,item.height,plane.tilt);
        ray(c,u,v,x,y,colour,.008,.74);
        light(c,x,y,size*7.5,colour,.66);
      }
      disk(c,x,y,size,colour,.83);
    }
    c.restore();
  }
  function world(id,x,y,s,angle,t,lightUp,framePulse){
    const c=ctx,world=systems[id],tint=world.planes[0].paint;
    c.save();c.translate(x,y);c.rotate(angle);c.scale(s,s);
    if(lightUp>0)light(c,0,0,3.5,tint[0],.44*lightUp);
    if(framePulse){
      const hue=framePulse<0?"#ff5f8b":"#66ffda";
      light(c,0,0,3.1,hue,.44*abs(framePulse));
      ring(c,0,0,2.6-1.62*abs(framePulse),hue,.014,.34*abs(framePulse));
    }
    c.drawImage(world.picture,-3.3,-3.3,6.6,6.6);
    for(const plane of world.planes)streaks(plane,t,plane.paint===ice?1:-1);
    // A pair of orbiting moons pass in front of, and behind, the disk.
    for(let k=0;k<2;k++){
      const a=t*(k?.24:.31)+(id?2.4:.41)+k*3;
      const [u,v,p]=orbit(a,2.48-.63*k,0,.72);
      const f=(k?-1:1)*(.96+.08*cos(t*.16));
      const mx=u*cos(f)-v*sin(f),my=v*cos(f)+u*sin(f);
      const r=p*(k?.071:.117);
      if(!(sin(a)<0&&mx*mx+my*my<1.57)){
        const colour=world.planes[k]?.paint[0]||tint[0];
        c.save();c.translate(mx,my);c.rotate(Math.atan2(-my,-mx));
        const paint=grad(c.createRadialGradient(r*.58,-r*.23,0,0,0,r),[
          [0,"#fffadb"],[.31,colour],[.64,tint[1]],[.79,"#141133"],[1,"#05091a"]
        ]);
        light(c,0,0,r*3,colour,.21);
        disk(c,0,0,r,paint);ring(c,0,0,r,colour,.006,.62);
        c.restore();
      }
    }
    c.restore();
  }
  function bridge(x,y,t,progress){
    const c=ctx;
    c.save();c.translate(w/2,h/2);c.rotate(Math.atan2(y,x));
    c.scale(unit,unit);c.globalCompositeOperation="lighter";
    const d=Math.hypot(x,y)/unit;
    const shade=grad(c.createLinearGradient(-d,0,d,0),[
      [0,ice[2]+"00"],[.33,ice[0]],[.5,"#eac2ff"],[.67,fire[0]],[1,fire[2]+"00"]
    ]);
    for(let i=0;i<23;i++){
      const f=i/22,amp=(.18+.52*f)*(.58+.28*progress);
      const wave=u=>amp*sin(u*2.5*PI+f*6+t*1.18)*sin(u*PI);
      c.beginPath();
      for(let j=0;j<=70;j++){
        const u=j/70;
        c.lineTo((2*u-1)*d,wave(u));
      }
      c.strokeStyle=shade;c.lineWidth=.0045+(i%4)*.0015;
      c.globalAlpha=.12+.08*cos(t+i*.27);c.stroke();
      if(i%3===0){
        const u=(i*.37+t*.155)%1;
        star(c,(2*u-1)*d,wave(u),.016,i%2?ice[0]:fire[0],.9);
      }
    }
    light(c,0,0,.77,"#be9afe",.21+progress*.19);
    c.restore();
  }
  function render({time=0,level=1,progress=0,pulse=0,x=0,y=0,frame={}}){
    if(disposed||time>=lastTime&&time-lastTime<.032)return;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(width<=0||height<=0)return;
    lastTime=time;
    const merged=level===5;
    const view=[width,height,level,progress,frame?.shape,frame?.sound,Math.round(pulse*7)].join("/");
    if(reduced&&view===lastView)return;
    lastView=view;
    map(width,height,merged);
    const t=reduced?0:time;
    const dx=reduced?0:(x*.13+.11*sin(t*.36)),dy=reduced?0:(y*.1+.082*cos(t*.29));
    const aspect=1-ratio;
    const separation=2.19-aspect*.49-.083*(level-1)-.13*progress;
    const xx=unit*(separation+dx*.22);
    const yy=unit*(.24+aspect*1.06+dy*.42);
    const midX=w*.5+unit*dx*.39,midY=h*.5+unit*dy*.61;
    stardust(t,dx,dy);
    if(!merged)bridge(xx,yy,t,progress);
    for(const [i,side] of (merged?[0]:[-1,1]).entries()){
      const highlight=side<0?frame?.shape:side>0?frame?.sound:frame?.shape||frame?.sound;
      const spin=.038*sin(.27*t+i*3)+dx*.065;
      const scale=unit*(1+.013*cos(.58*t+i)+.036*abs(pulse));
      world(i,midX+side*xx,midY+side*yy,scale,spin,t,highlight?1:.12,pulse);
    }
    ctx.save();
    const r=max(w,h);
    ctx.fillStyle=grad(ctx.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,r*.73),[
      [0,"#04091500"],[.46,"#04091500"],[.83,"#04091595"],[1,"#040915dd"]
    ]);
    ctx.fillRect(0,0,w,h);
    ctx.restore();
  }
  return {render,dispose(){disposed=true;stars=null;systems=[]}};
}
