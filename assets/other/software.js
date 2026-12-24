// Portrait renderer. An analytic depth field gives the synthetic face its
// cheekbones, orbital sockets and lip contours. Cache the lit surface and
// project moving filaments and stars around it at display time.
const {PI,cos,sin,abs,max,min,exp,sqrt,pow,floor}=Math,T=PI*2;
const ice="#69ebff",violet="#a385ff",gold="#ffca73",white="#eafeff";
const bound=(x,l=0,h=1)=>max(l,min(x,h));
function dice(state){
  return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
}
function radius(y){
  const f=(y-58)/77;
  const jaw=1-.119*exp(-(((y-93)/52)**2));
  const crown=(y+28)/146;
  return 105*jaw*sqrt(max(0,1-(y< -28?crown*crown:y>58?f*f:0)));
}
function depth(u,y){
  const x=abs(u),r=radius(y),v=x/max(1,r);
  const bump=(dx,dy,rx,ry)=>{const d=((x-dx)/rx)**2+((y-dy)/ry)**2;return d>10?0:exp(-d)};
  const arch=(x-42)/32;
  return r*sqrt(max(0,1-v*v))*.72+24*(1-v*v)
    +12*bump(0,7,85,143)+9*bump(49,-15+9*arch*arch,34,8)
    -13*bump(43,4,33,18)+12*bump(64,30,30,21)
    -6*bump(70,65,20,22)+19*bump(0,23,11,40)
    +21*bump(0,48,14,11)+10*bump(14,49,8,7)
    -6*bump(10,54,6,3)-3*bump(0,64,4,10)
    +10*bump(0,82,44,25)+6*bump(8,76,18,5)
    +7*bump(0,85,22,6)-3*bump(0,81,26,2)
    +11*bump(0,112,34,16);
}
function sculpt(canvas){
  const density=2,width=canvas.width=220*density,height=canvas.height=320*density;
  const c=canvas.getContext("2d"),data=c.createImageData(width,height),pixels=data.data;
  const z=new Float32Array(width*height),rnd=dice(3913);
  for(let j=0;j<height;j++){
    const y=j/density-180,r=radius(y);
    for(let i=0;i<width;i++){
      const x=i/density-110;
      if(abs(x)<r)z[j*width+i]=depth(x,y);
    }
  }
  for(let j=1;j<height-1;j++){
    const y=j/density-180,r=radius(y);
    for(let i=1;i<width-1;i++){
      const p=j*width+i;
      if(!z[p])continue;
      const x=i/density-110,u=abs(x);
      const dx=z[p-1]-z[p+1],dy=z[p-width]-z[p+width],nz=1/sqrt(1+dx*dx+dy*dy);
      const nx=dx*nz,ny=dy*nz,rim=(1-nz)**2;
      const cold=max(0,nx*.70-ny*.45+nz*.38);
      const hot=max(0,-nx*.61-ny*.65+nz*.25);
      const sparkle=80*max(0,nx*.42-ny*.43+nz*.80)**22;
      const bounce=106*rim+9*rnd()+6*max(0,ny);
      const key=exp(-(((u-46)/28)**2+((y-4)/13)**2));
      const k=1-.76*key,fade=bound((y+80)/55,.17,1);
      const tint=exp(-(((x+36)/60)**2+((y-19)/50)**2));
      const mesh=.47+.53*cos(z[p]*.12+x*.12);
      const light=bounce+sparkle;
      pixels[p*4]=(11+68*hot+8*cold+light*.8+tint*18+7*mesh)*k;
      pixels[p*4+1]=(15+124*cold+40*hot+light+10*mesh)*k;
      pixels[p*4+2]=(43+128*cold+121*hot+light+tint*28)*k;
      pixels[p*4+3]=255*fade*bound(r-u);
    }
  }
  c.putImageData(data,0,0);
}
// Clockwise around the skull, then the centre, as in the WebGL view.
const cortex=[[0,-139],[49,-121],[60,-78],[0,-69],[-60,-78],[-49,-121],[0,-103]];
const links=[[0,1],[1,2],[2,3],[3,4],[4,5],[5,0],[0,6],[1,6],[2,6],[3,6],[4,6],[5,6]];
function network(){
  const rnd=dice(9411);
  return cortex.map(([cx,cy],id)=>{
    const points=[],threads=[];
    for(let j=0;j<9;j++){
      const strand=[];
      for(let i=0;i<49;i++){
        const a=T*i/48,r=8+2.6*j+2*sin(a*6+j*.41)+2*cos(3*a+id)+rnd()*1.4;
        const x=cx+r*sin(a),y=cy+r*cos(a)*.79;
        const z=18*cos(.61*j+id)+6*sin(5*a)+sqrt(max(0,9400-x*x))*.5;
        const p=[x,y,z,rnd()*T];strand.push(p);
        if(i%2===0)points.push(p);
      }
      threads.push(strand);
    }
    return {threads,points};
  });
}

export function create(canvas,{reduced=false,onError}={}){
  const ctx=canvas.getContext("2d"),head=document.createElement("canvas"),base=document.createElement("canvas");
  const lobes=document.createElement("canvas");
  if(!ctx){onError?.();return {render(){},dispose(){}}}
  sculpt(head);
  const rnd=dice(98510),net=network();
  const stars=Array.from({length:340},()=>[rnd(),rnd(),rnd(),rnd()*T]);
  const dust=Array.from({length:1400},(_,i)=>{
    const r=8+114*rnd()**.88;
    return [r,(i%4)*PI/2+r*.056+(rnd()+rnd()-1)*.94,(rnd()+rnd()-1)*19,rnd()];
  });
  let c=ctx,w,h,s,disposed=false,t,colour,tilt,focus,energies,zoom=0,transmit=0,stamp=-1,still="";
  function ramp(g,list){
    list.forEach((v,i)=>g.addColorStop(i/(list.length-1),v));return g;
  }
  const beam=(x,y,u,v,...list)=>ramp(c.createLinearGradient(x,y,u,v),list);
  const sun=(x,y,r,...list)=>ramp(c.createRadialGradient(x,y,0,x,y,r),list);
  function style(fill,stroke,width){
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width||1;c.stroke()}
  }
  function ring(x,y,rx,ry,...st){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,T);style(...st);
  }
  function path(d,fill,ink,width=1){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(ink){c.strokeStyle=ink;c.lineWidth=width;c.stroke(p)}
  }
  function stroke(points,ink,width=1){
    c.beginPath();for(const [x,y] of points)c.lineTo(x,y);style(null,ink,width);
  }
  function glow(x,y,r,hue,alpha=1){
    const old=c.globalAlpha;c.globalAlpha*=alpha;
    c.fillStyle=sun(x,y,r,hue,hue+"44",hue+"0d",hue+"00");c.fillRect(x-r,y-r,r*2,r*2);
    c.globalAlpha=old;
  }
  function spark(x,y,r,hue){
    glow(x,y,r*6,hue);ring(x,y,r,r,white);
  }
  function mirror(draw){
    for(const side of [-1,1]){c.save();c.scale(side,1);draw(side);c.restore()}
  }
  function bust(){
    const scale=1.7;
    base.width=570*scale;base.height=730*scale;
    c=base.getContext("2d");c.scale(scale,scale);c.translate(285,224);
    const rand=dice(1789);
    // Glass neck and a lattice of luminous strands wrapped around the shoulders.
    mirror(side=>{
      const col=side>0?ice:violet;
      path("M-1 42L59 44Q46 154 88 172C120 202 231 183 257 277L280 480H-1Z",
        beam(0,30,158,291,"#09142e","#253b6d","#12205b","#090c24","#10163d"),null);
      path("M59 66Q46 154 88 172C120 202 231 183 257 277L275 414",null,col,2);
      for(let j=0;j<48;j++){
        const q=j/47;
        const pts=[];
        for(let i=0;i<=50;i++){
          const u=i/50;
          const x=53*q+u*u*150+47*u**7+5*sin(u*7)*q;
          const y=76+115*(1-(1-u)**6)+99*(1-q)**1.8*u+91*u**3+13*sin(u*7+q);
          pts.push([x,y]);
          if(rand()<.28)ring(x,y,.35+rand()*.63,.6,col+"aa");
        }
        stroke(pts,j%7===0?col+"ad":col+"36",j%7===0?.85:.45);
      }
      for(let i=0;i<22;i++){
        const f=i/22;
        path(`M0 ${176+f*89} C${47+f*40} ${149+f*102} 135 ${236+f*84} 227 ${217+f*91}`,null,col+"38",.83);
      }
      path("M12 280Q64 222 137 220L174 208L213 223",null,col+"b0",1.4);
      path("M33 298Q91 202 184 249L139 252Q105 253 76 291",null,col+"a3",.9);
      for(const [x,y] of [[174,208],[137,220],[184,249],[139,252],[76,291]])spark(x,y,1.75,col);
      for(let i=0;i<650;i++){
        const x=rand()*246,y=233+191*rand()+28*(x/246)**5;
        ring(x,y,rand()*1.4,.72,rand()>.45?col+"bf":white+"8a");
      }
      glow(135,209,111,col,.16);
    });
    c=ctx;
  }
  function brainCase(){
    lobes.width=head.width;lobes.height=head.height;
    c=lobes.getContext("2d");c.save();c.scale(2,2);c.translate(110,180);
    mirror(side=>{
      const fill=side===1?"#41a4ff":"#9863fa";
      // Separate hemispheres with short diverging grooves. Keep the
      // luminous regions above the surface, behind a glass highlight.
      const lobe=new Path2D("M3 -61 C16 -53 24 -58 35 -58 Q72 -52 83 -61 Q100 -62 91 -88 Q93 -104 80 -109 Q77 -133 63 -132 Q51 -152 35 -148 Q28 -162 13 -152 Q-4 -154 2 -126Z");
      c.save();c.clip(lobe);
      c.fillStyle=sun(44,-99,76,fill+"92",fill+"58","#0a164a");c.fillRect(-4,-165,105,120);
      for(let j=0;j<11;j++){
        const pts=[];
        for(let i=0;i<72;i++){
          const u=i/71,v=4*j+16*u;
          pts.push([96*u+4*sin(v*.77),-153+9*j+17*u*u+3*cos(v)+3*sin(v*1.88)+5*sin(v*.26)]);
        }
        stroke(pts,"#040b3e9a",6.7);
        stroke(pts,fill+"88",1.65);
        for(const p of pts)p[1]-=2;
        stroke(pts,white+"46",.7);
      }
      c.restore();
      c.strokeStyle=fill+"cc";c.lineWidth=1.4;c.stroke(lobe);
      glow(65,-99,44,fill,.28);
      path("M86 -99 Q67 -157 24 -164 Q78 -149 86 -99",fill+"66");
      path("M14 -162 Q54 -150 70 -128",null,white+"84",1.12);
      path("M90 -52 Q83 -63 68 -65 Q52 -72 30 -67",null,white+"4a",.9);
    });
    c.restore();c=ctx;
  }
  bust();
  brainCase();
  function galaxy(pulse){
    c.save();c.translate(0,298);c.rotate(-.28);c.globalCompositeOperation="lighter";
    glow(0,0,157,"#7145ff",.46);glow(0,0,77,"#ffc467",.4);
    for(let i=0;i<4;i++){
      const p=[];
      for(let j=0;j<68;j++){
        const r=7+1.65*j,a=i*PI/2+.056*r+t*.09;
        p.push([r*cos(a),r*.52*sin(a)]);
      }
      stroke(p,i%2?ice+"29":violet+"42",11);
      stroke(p,white+"80",.89);
    }
    for(const [r,a,d,q] of dust){
      const angle=a+t*.09,z=r*sin(angle),k=1/(1-z/710);
      const x=r*cos(angle)*k,y=(.52*z+d)*k;
      c.fillStyle=r<36?gold:q>.72?white:q<.25?ice:violet;
      const width=(.55+1.35*q)*k;
      c.fillRect(x,y,width,width);
      if(q>.989)glow(x,y,6,ice,.74);
    }
    c.globalCompositeOperation="source-over";
    glow(0,0,61+5*sin(t*2.2),"#ff981a");
    ring(0,0,29,29,sun(0,0,29,white,"#fff39d","#ffa735","#ff832000"));
    ring(0,0,21,21,null,gold+"95",.72);
    c.globalCompositeOperation="lighter";
    glow(0,0,20,gold);
    c.rotate(.28);
    ring(0,0,10,10,white);
    ring(0,0,90,1,beam(-90,0,90,0,gold+"00",gold,gold+"00"));
    ring(0,0,1,58,beam(0,-58,0,58,gold+"00",white,gold+"00"));
    if(abs(pulse)>.02)glow(0,0,163,colour,.75*abs(pulse));
    c.restore();
  }
  function mind(){
    c.save();
    c.globalCompositeOperation="lighter";
    const centers=[];
    net.forEach(({threads,points},j)=>{
      const power=energies[j]??.5,selected=focus===j;
      const tint=selected?gold:j%3===1?"#c696ff":j%3?ice:"#709aff";
      const [x,y]=cortex[j];
      const beat=.75+.25*sin(2*t+j);
      const strength=selected?1:1-.47*zoom;
      const project=([u,v,z])=>{
        const k=1/(1-z*.0012);
        return [(u+z*tilt*.8)*k,v+(k-1)*(v+99)+z*.04*sin(.54*t)];
      };
      const center=project([x,y,43]);
      centers.push(center);
      glow(...center,45,tint,strength*(.22+.32*power));
      c.globalAlpha=strength*(.30+.54*power);
      for(const thread of threads)stroke(thread.map(project),tint+"78",.8);
      for(const p of points){
        const [u,v]=project(p),l=.4+.34*sin(p[3]+t*2);
        c.fillStyle=p[3]<.81?white:tint;c.fillRect(u,v,l*1.68,l*1.68);
      }
      c.globalAlpha=strength;
      spark(...center,(selected?4.6:2.2)*beat,tint);
      if(selected){
        ring(...center,11+2*beat,11+2*beat,null,white+"cb",1.2);
        ring(...center,18,18,null,tint+"72",.78);
      }
    });
    for(const [a,b] of links){
      const lit=a===focus||b===focus;
      c.globalAlpha=lit?.96:.41;
      const [x,y]=centers[a],[u,v]=centers[b],f=(t*.42+a*.83+b*.67)%1;
      stroke([centers[a],centers[b]],lit?gold:colour,.85);
      spark(x+(u-x)*f,y+(v-y)*f,1.24,white);
    }
    c.restore();
  }
  function mask(dx,dy,talk,duel,pulse){
    c.save();
    c.globalAlpha=1-zoom;
    if(zoom<.99)c.drawImage(head,-110,-180,220,320);
    c.restore();
    c.drawImage(lobes,-110,-180,220,320);
    mind();
    if(zoom>.99)return;
    c.save();c.globalAlpha=1-zoom;
    mirror(side=>{
      const tint=side<0?violet:ice;
      const edge=beam(0,-180,0,134,tint+"50",white,tint+"6c",tint);
      path("M0 -174 C79 -172 105 -103 105 -28 L102 32 Q99 92 47 116 Q23 137 0 135",null,edge,1.65);
      path("M11 -174 C86 -155 98 -98 97 -45",null,white+"99",.91);
      path("M0 -41 Q42 -64 101 -50",null,edge,1.34);
      path("M10 -29 L29 -38 L81 -41 L97 -30 L105 10",null,tint+"cf",.9);
      path("M0 -28 L9 -23 L6 -13 L0 -6",null,tint,1.12);
      for(const [x,y] of [[29,-38],[81,-41],[9,-23],[96,-31]])spark(x,y,1.3,ice);
      // Frontal cheek planes cut through the soft facial field.
      path("M79 9 L99 2 L99 34 L69 63 L63 93 L40 116 L36 100 L49 56Z",
        beam(43,41,96,51,tint+"00",tint+"38","#0715318a"),tint+"77",.92);
      path("M71 16 L92 10 L92 27 L59 59 L53 88 L34 111",null,tint+"d6",.87);
      path("M15 22 Q24 32 54 28 L80 23 L53 46",null,white+"6e",.79);
      for(let j=0;j<12;j++){
        const a=34+j*3;
        ring(a,35-j*.43,.63,.74,white);
      }
      for(const [x,y] of [[92,27],[59,59],[53,88],[25,29],[98,59],[79,9]])spark(x,y,1.3,tint);
      // Ear receivers and fine eye tracking.
      ring(103,24,11,29,"#0c1a40",tint,1.25);
      ring(104,24,7,20,null,tint,1.18);
      spark(104,24,3,colour);
      const lift=duel?5:talk?-3:0;
      path(`M14 ${-9+lift} Q51 -33 78 -11 Q47 -24 14 ${-3+lift}Z`,"#081736","#93ceff",.9);
      path("M12 10 Q42 -20 79 1 Q58 23 12 10Z","#070819");
      const blink=reduced?1:1-.973*pow(max(0,sin(t*1.47-1.5)),190);
      c.save();c.translate(45,4);c.scale(1,blink*(duel?.83:1));
      const socket=new Path2D("M-28 4 Q-6 -16 27 -3 Q9 13 -28 4Z");
      c.fillStyle=beam(0,-7,0,11,"#07122a","#538fae","#091f49");c.fill(socket);c.clip(socket);
      c.translate(dx*side,dy-2*transmit);
      const iris=duel||transmit>.5?gold:ice;
      ring(0,0,10,10,sun(-2,-2,11,white,iris,"#184061","#040614"),iris,1);
      ring(0,0,4.9,4.9,"#030719",iris,.78);
      ring(-3*side,-2.2,1.8,1.8,white);
      c.restore();
      c.save();c.globalCompositeOperation="lighter";
      glow(43,4,35,iris,.23*blink);
      c.restore();
      path("M5 26 Q4 45 18 48 L13 54",null,tint+"ac",.63);
      path("M4 56 Q8 50 16 53 Q12 53 4 56","#06132b");
    });
    const opening=talk?2+2*sin(t*15):.6,lip=duel?81:77-4*pulse;
    path(`M-30 ${lip} Q-9 71 0 76 Q10 71 30 ${lip} Q0 94 -30 ${lip}`,beam(0,75,0,90,"#16174a","#ba83b9","#a48bee","#192850"));
    path(`M-30 ${lip} Q0 ${80-opening} 30 ${lip} Q0 ${84+opening} -30 ${lip}`,"#080f25");
    path("M-12 87 Q0 89 12 87",null,ice+"85",.84);
    path("M0 -35L7 -23L0 -11L-7 -23Z","#bd761448",gold,1.24);
    spark(0,-23,2.15,gold);
    if(talk)glow(0,82,23,colour,.07*opening);
    c.restore();
  }
  function beacons(marks){
    c.save();
    c.globalCompositeOperation="lighter";c.globalAlpha=transmit;
    ring(0,0,216,216,null,gold+"76",.95);
    for(let i=0;i<6;i++){
      const side=i<3?-1:1,a=.46-(i%3)*.594,lit=marks&(1<<i),hue=lit?gold:ice;
      const x=side*216*cos(a),y=-216*sin(a),midX=x*.5+side*48,midY=(y-23)*.5-110;
      c.beginPath();c.moveTo(0,-23);c.quadraticCurveTo(midX,midY,x,y);
      style(null,hue+"81",.95);
      const k=(t*.34+.19*i)%1,v=1-k;
      spark(2*k*v*midX+k*k*x,-23*v*v+2*k*v*midY+k*k*y,2,hue);
      ring(x,y,11,11,lit?gold+"50":null,hue,1.56);
      if(lit)ring(x,y,14,14,null,gold+"b5",.9);
      spark(x,y,lit?5:2.6,hue);
    }
    c.restore();
  }
  function render({time=0,x=0,y=0,mode="idle",region=0,weights=[],accent=ice,pulse=0,marks=0}={}){
    if(disposed)return;
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return;
    const pixel=min(2,window.devicePixelRatio||1,sqrt(1390000/(rect.width*rect.height)));
    w=max(1,Math.round(rect.width*pixel));h=max(1,Math.round(rect.height*pixel));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    else if(!reduced&&time>stamp&&time-stamp<.032)return;
    if(reduced){
      const key=[w,h,mode,region,marks,accent,...weights].join("/");
      if(still===key)return;
      still=key;
    }
    const dt=bound(time-stamp,0,.18);
    const ease=reduced||stamp<0?1:1-exp(-7*dt);
    stamp=time;t=reduced?0:time;
    const brain=mode==="brain",duel=mode==="duel"||mode==="trial";
    zoom+=(Number(brain)-zoom)*ease;
    transmit+=(Number(mode==="signal")-transmit)*ease;
    if(reduced)pulse=0;
    const compact=bound((w/h-1)*2);
    s=min(w/(453+55*transmit),h/(675-72*compact))*(1-zoom)+min(w/286,h/222)*zoom;
    energies=weights||[];
    focus=brain?region:mode==="ascend"||mode==="fusion"?floor(t*1.7)%7:-1;
    colour=/^#[a-f0-9]{6}$/i.test(accent)?accent:ice;
    tilt=reduced?0:.16*x+.054*sin(.68*t);
    c.fillStyle="#040714";c.fillRect(0,0,w,h);
    c.save();c.translate(w/2,h/2);c.scale(s,s);
    c.save();
    glow(-102,-86,283,"#4728a9",.56);
    glow(130,-90,267,"#1a719f",.62);
    for(const [u,v,q,a] of stars){
      c.globalAlpha=.48+.33*sin(t+a);
      const k=.34+1.5*q;
      c.fillStyle=q>.94?gold:white;c.fillRect((u-.5)*w/s+18*q*tilt,(v-.5)*h/s+4*sin(a+t*.3),k,k);
    }
    c.restore();
    c.translate(0,-123+zoom*225+26*compact*(1-zoom));
    c.save();c.translate(0,-20-82*zoom);c.scale(1-.21*zoom,1-.5*zoom);c.rotate(.045*t);
    c.globalCompositeOperation="lighter";
    for(let i=0;i<4;i++)ring(0,0,145+i*13,145+i*13,null,i===1?gold+"93":i%2?colour+"39":violet+"49");
    for(let i=0;i<7;i++)ring(0,0,158,158,null,gold+"09",2+i*3);
    for(let j=0;j<120;j++){
      c.fillStyle=j%10?colour+"69":gold;
      c.fillRect(-.6,-172,1.2,j%10?3:9);
      if(j%20===0)spark(0,-158,1.85,gold);
      c.rotate(T/120);
    }
    if(duel){
      const hue=mode==="duel"?"#ff709c":colour;
      c.rotate(t*(mode==="duel"?.32:-.17));
      for(let i=0;i<6;i++){
        c.beginPath();c.arc(0,0,184,0,.56);
        style(null,hue+"ab",2.3);
        ring(184,0,3.5,3.5,hue);
        glow(184,0,16,hue,.74);
        c.rotate(PI/3);
      }
    }
    c.restore();
    if(zoom<.99){
      c.drawImage(base,-285,-224,570,730);
      galaxy(pulse);
    }
    c.save();
    c.translate(27*tilt,3*sin(1.12*t)+(reduced?0:3*y));c.rotate(tilt*.22);
    mask(reduced?0:x*5+sin(t),reduced?0:y*2,mode==="talk"&&!reduced,duel,pulse);
    if(transmit>.01)beacons(marks);
    c.restore();
    if(mode==="ascend"||mode==="fusion"){
      c.globalCompositeOperation="lighter";
      glow(0,120,289,mode==="ascend"?gold:colour,.17+.09*sin(2*t));
      for(let i=0;i<42;i++){
        const f=(t*.31+i*.133)%1;
        spark((36+92*f)*sin(i*4+f),287-f*460,1.26,gold);
      }
    }
    c.restore();
    c.fillStyle=beam(0,h*.78,0,h,"#04071400","#0407143b","#040714e9");c.fillRect(0,h*.78,w,h*.22);
  }
  return {render,dispose(){disposed=true;base.width=base.height=head.width=head.height=lobes.width=lobes.height=0}};
}
