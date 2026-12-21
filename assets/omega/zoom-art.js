// The lens travels through five related scales. All artwork is generated
// locally. Diffuse clouds and spheres are baked once, then the brighter
// particles, orbit paths, skyline and neural tissue are projected in 3D.
const {sin,cos,min,max,sqrt,exp,abs,PI,pow,floor}=Math;
const tau=2*PI, clamp=v=>max(0,min(1,v));
const rand=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const make=(w,h)=>{
  const tmp=document.createElement("canvas");
  tmp.width=w;tmp.height=h;
  return tmp;
};
function noiseField(){
  const rnd=rand(131),table=Float32Array.from({length:65536},()=>rnd());
  const at=(x,y)=>table[(y&255)*256+(x&255)];
  return function(x,y){
    const i=floor(x),j=floor(y);x-=i;y-=j;
    const u=x*x*(3-2*x),v=y*y*(3-2*y);
    return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
  };
}
function halo(c,x,y,r,col,a=1){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,col);g.addColorStop(.25,col+"85");g.addColorStop(.64,col+"24");g.addColorStop(1,col+"00");
  c.globalAlpha=clamp(a);c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function orb(c,x,y,r,col,a=1){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=col;c.globalAlpha=clamp(a);c.fill();
}
function line(c,col,width=1,a=1){
  c.lineWidth=width;c.strokeStyle=col;c.globalAlpha=clamp(a);c.stroke();
}
function light(c,x,y,r,col,a=1){
  halo(c,x,y,r,col,a*.76);halo(c,x,y,r*.33,col,a);
  orb(c,x,y,max(.8,r*.084),"#fcfff9",a);
}
function flare(c,x,y,r,col,a){
  c.save();c.translate(x,y);
  c.scale(1,.047);halo(c,0,0,r,col,a);c.restore();
  light(c,x,y,r*.28,col,a);
}

// The spiral is generated face-on. Its three winding ridges have different
// dust density and knot structure. The renderer later tilts the entire disc.
function makeSpiral(noise){
  const n=610,tmp=make(n,n),c=tmp.getContext("2d"),img=c.createImageData(n,n),data=img.data;
  const rnd=rand(9934);
  for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k+=4){
    const u=x*2/n-1,v=y*2/n-1,r=sqrt(u*u+v*v);
    if(r>=1)continue;
    const grain=.35*noise(11*u,11*v)+.25*noise(u*26,v*26)+.19*noise(u*68,v*68)+.13*noise(u*152,v*152)+.08*rnd();
    const a=3*(Math.atan2(v,u)-8.1*pow(r,.69))+5*grain;
    const ridge=pow((1+cos(a))*.5,4),arm=pow((1+cos(a+1))*.5,3);
    const field=(.09+ridge*.9+arm*.45)*pow(grain*1.82,3.6)*clamp((1-r)*1.37);
    const core=exp(-r*8.5)*1.95,glint=exp(-r*r*135)*1.2;
    const star=pow(rnd(),46)*2.2*field,dark=pow(max(0,1-grain*2),2);
    data[k]=(54+144*arm+44*grain)*field+210*star+250*core+255*glint;
    data[k+1]=(82+76*ridge)*field+260*star+148*core+245*glint;
    data[k+2]=(138+110*ridge)*field+300*star+101*core+211*glint;
    data[k+3]=255*clamp((1-r)*5)*(1-dark);
  }
  c.putImageData(img,0,0);
  return tmp;
}

function makePlanet(noise){
  const n=400,rnd=rand(833),tmp=make(n,n),c=tmp.getContext("2d"),img=c.createImageData(n,n),d=img.data;
  for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++,k+=4){
    const u=x*2/n-1,v=y*2/n-1,r=u*u+v*v;
    if(r>=1)continue;
    const z=sqrt(1-r),sun=clamp(-.82*u-.52*v+.11*z);
    const rim=pow(1-z,2.8)*(.21+sun);
    const a=(Math.atan2(u,z)+v*.4)*3,b=9*Math.asin(v);
    const warp=noise(a*4,b*1.2);
    const f=.42*noise(a,b*.25)+.32*noise(3*a,1.7*b)+.18*noise(11*a,5*b)+.08*noise(31*a,15*b);
    const cloud=.38*noise(a*4+warp*2,b*2+warp)+.28*noise(a*9,b*4)+.23*noise(a*15,b*8)+.11*noise(a*42,b*28);
    const cloudlight=clamp((cloud-.48)*4)*sun;
    const land=clamp((f-.50)*15);
    const city=abs(f-.525)<.027&&rnd()<.19?pow(1-sun,3)*rnd():0;
    d[k]=4+11*sun+18*land*sun+170*cloudlight+114*rim+260*city;
    d[k+1]=14+70*sun+75*land*sun+110*cloudlight+228*rim+170*city;
    d[k+2]=34+140*sun-52*land*sun+83*cloudlight+250*rim+78*city;
    d[k+3]=255;
  }
  c.putImageData(img,0,0);
  return tmp;
}

function skyline(){
  const rnd=rand(512),out=[];
  for(let row=0;row<23;row++)for(let i=-10;i<=10;i++){
    if(i===0)continue;
    const near=1/(1+row*.23);
    const x=(i+(.5-rnd())*.4)*104*near;
    if(abs(x)>850)continue;
    const h=(86+365*pow(rnd(),2)+abs(i)*14)*near;
    out.push({x,y:385*near+4,h,w:(47+rnd()*46)*near,near,spike:rnd()<.38,seed:floor(rnd()*30000)});
  }
  return out.reverse();
}

// Cortex ribbons start on a pair of curved hemispheres. Sinusoidal shear
// folds each ribbon without disconnecting adjacent points.
function cortex(){
  const rows=[],rnd=rand(390);
  for(const dir of [-1,1]){
    for(let j=0;j<30;j++){
      const path=[];
      const lat=PI*((j+.5)/30-.5);
      for(let i=0;i<=90;i++){
        const t=tau*i/90;
        let x=cos(lat)*cos(t),y=sin(lat),z=cos(lat)*sin(t);
        const q=.16*sin(12*y+5*x)+.095*sin(9*z-5*y);
        [x,z]=[x*cos(q)+z*sin(q),-x*sin(q)+z*cos(q)];
        const k=.25*sin(6*x-5*z)+.12*sin(y*6+z*9);
        [y,z]=[y*cos(k)+z*sin(k),-y*sin(k)+z*cos(k)];
        const wave=.07*cos(12*x+4*z)*sin(y*11+2*z)+.045*sin(x*5+y*11+8*z);
        const f=1+wave;
        path.push({
          x:dir*max(4,(170+162*Math.sign(x)*pow(abs(x),.80)*f)*(1-.14*y)),
          y:230*y*f-36+12*z,z:190*z*f,star:rnd(),phi:rnd()*tau,shade:wave
        });
      }
      rows.push({path,dir});
    }
  }
  return rows;
}
function arbour(){
  const rnd=rand(317),branches=[];
  function grow(x,y,z,a,tilt,len,depth,delay){
    const phase=rnd()*tau,points=[];
    for(let j=0;j<=11;j++){
      points.push({x,y,z});
      a+=.17*(rnd()-.5)+.044*sin(phase+.46*j);
      x+=cos(a)*cos(tilt)*len/11;
      y+=sin(a)*cos(tilt)*len/11;
      z+=sin(tilt)*len/11;
    }
    branches.push({points,depth,delay,phase});
    if(depth===0)return;
    for(const d of [-1,1]){
      const angle=a+d*(.22+.57*rnd());
      grow(x,y,z,angle,tilt*.67+(rnd()-.5)*1.3,len*(.50+rnd()*.34),depth-1,delay+len*.002);
    }
  }
  for(let i=0;i<13;i++){
    const a=i*tau/13;
    grow(cos(a)*32,sin(a)*34,-12,a,(rnd()-.5)*.82,125+64*rnd(),4,i*.18);
  }
  return branches;
}
const colour=[["#6fefff","#836cff"],["#64f9ff","#fb6697"],["#fc99df","#7a91ff"],["#44ffdf","#4396ff"],["#ffc577","#6deaff"]];
export function create(canvas,{reduced=false}={}){
  const c=canvas.getContext("2d",{alpha:false}),rnd=rand(70042);
  const stars=Array.from({length:640},()=>({u:(rnd()-.5)*2.6,v:(rnd()-.5)*2.6,z:rnd(),b:rnd()}));
  let spiral,planet,city,folds,tree,last=-1,previous=0,change=-10,snapshot,disposed=false;
  let revealAt=null,width=0,height=0,zoom=1,px=0,py=0,t=0,warp=0,phase=0,mag=1,w,h;
  let accent,secondary;
  function prepare(level){
    if((level===1||level===5)&&!spiral)spiral=makeSpiral(noiseField());
    if((level<=2||level===5)&&!planet)planet=makePlanet(noiseField());
    if(level===2&&!city)city=skyline();
    if(level===3&&!folds)folds=cortex();
    if(level===4&&!tree)tree=arbour();
  }
  function space(){
    c.globalCompositeOperation="source-over";
    c.globalAlpha=1;c.fillStyle="#040915";c.fillRect(-w,-h,2*w,2*h);
    c.globalCompositeOperation="lighter";
    halo(c,90,-15,550,"#172e62",.82);
    halo(c,-240,55,450,secondary,.16);
    halo(c,140,-100,340,accent,.086);
    for(const s of stars){
      const z=1.01-(s.z+phase*.008+warp*.048)%1;
      const k=1/(z+.09);
      const x=(s.u*695-px*13)*k,y=(s.v*425-py*9)*k;
      if(abs(x)>w*.55||abs(y)>h*.55)continue;
      const a=clamp((1.01-z)*7)*(.36+.65*s.b)*(.88+.12*sin(s.b*222+t));
      const r=min(4,.36+.4*k);
      c.fillStyle=s.b>.90?accent:"#c9daff";c.globalAlpha=clamp(a);
      c.fillRect(x,y,r,r);
      if(s.b>.955)halo(c,x,y,7*k,accent,a*.66);
      if(warp>.025){
        c.beginPath();c.moveTo(x,y);c.lineTo(x*(1+warp*.3),y*(1+warp*.3));
        line(c,"#c7edff",1.3,a*.45*warp);
      }
    }
  }
  function project(p,yaw,pitch=0){
    const cx=cos(yaw),sx=sin(yaw),cy=cos(pitch),sy=sin(pitch);
    const dx=p.x*cx-p.z*sx,dz=p.z*cx+p.x*sx;
    const z=dz*cy+p.y*sy,ratio=1/(1-z*.00079);
    return {x:dx*ratio,y:(p.y*cy-dz*sy)*ratio,z};
  }
  function world(x,y,r){
    c.save();c.translate(x,y);c.scale(r/100,r/100);c.rotate(.12);
    halo(c,0,0,151,"#227fea",.35);halo(c,-66,-65,58,"#48c4ff",.77);
    c.globalCompositeOperation="source-over";c.globalAlpha=1;
    c.drawImage(planet,-100,-100,200,200);
    c.globalCompositeOperation="lighter";
    c.beginPath();c.arc(0,0,100,PI*.98,PI*1.60);
    line(c,"#abf9ff",1.75,.9);
    c.rotate(-.12);
    flare(c,-70,-71,73,"#5ae9ff",.99);
    c.restore();
  }
  function disc(cx,cy,r,tilt){
    c.save();c.translate(cx,cy);c.rotate(tilt);
    const squash=.55+py*.1;
    const spin=t*.046+px*.13;
    c.save();c.scale(1,squash);c.rotate(spin);
    c.globalAlpha=1;c.drawImage(spiral,-r,-r,2*r,2*r);c.restore();
    const a=t*.035;
    for(let j=0;j<stars.length;j++){
      const p=stars[j];
      const d=.05+p.z*.88;
      const ang=8.1*pow(d,.69)-.75+(j%3)*tau/3+spin+p.v*.32+a*(1.1-d);
      const z=sin(ang)*d,scale=1/(1-z*.1);
      const x=r*d*cos(ang)*scale;
      const y=r*(squash*z+.023*p.u)*scale;
      const size=.75+p.b*1.25;
      c.globalAlpha=.38+p.b*.57;c.fillStyle=j%3?"#d1f3ff":"#ffc795";
      c.fillRect(x,y,size,size);
      if(p.b>.966)light(c,x,y,10,p.b>.98?"#c1ffff":"#ffa463",.93);
    }
    c.restore();halo(c,cx,cy,r*.28,"#ff9142",.57);flare(c,cx,cy,r*.46,"#ffe1a0",.92);
  }
  function galaxy(){
    disc(-46,-37,500,-.38+.05*px);
    const x=215+18*px,y=119+py*15+sin(t*.31)*7;
    c.save();c.translate(x,y);c.rotate(-.42);
    for(let j=0;j<4;j++){
      c.beginPath();c.ellipse(0,0,175+j*10,44+j*2,0,PI,tau);
      line(c,"#acebff",j===2?2:1,.18);
    }
    c.restore();
    world(x,y,122);
    c.save();c.translate(x,y);c.rotate(-.42);
    for(let j=0;j<4;j++){
      c.beginPath();c.ellipse(0,0,175+j*10,44+j*2,0,0,PI);
      line(c,"#aaeaff",j===2?2.6:1,.23+j*.047);
    }
    const theta=(.35*t+1.1)%tau;
    if(theta<PI||abs(cos(theta))>.69)light(c,195*cos(theta),48*sin(theta),18,"#ffce7a");
    c.restore();
    world(-316+24*px,127+20*py,27);
  }
  function skylineView(){
    // The suspended street runs towards the vanishing point below the moon.
    world(30-px*9,-120,-py*6+130);
    halo(c,0,10,350,"#ef65a6",.33);
    flare(c,0,0,360,"#ff8a64",1);
    c.globalCompositeOperation="source-over";
    const floor=c.createLinearGradient(0,0,0,370);
    floor.addColorStop(0,"#653f78");floor.addColorStop(.28,"#13265a");floor.addColorStop(1,"#030925");
    c.fillStyle=floor;c.globalAlpha=1;c.fillRect(-w,0,w*2,h);
    for(const b of city){
      const {near,w:bw,h:bh,spike,seed}=b;
      const xx=b.x-42*px*near;
      const y=b.y+py*near*18;
      if(abs(xx)>w*.63)continue;
      const rnd=rand(seed);
      const dark=near>.4?"#050f28":"#152053";
      const col=spike?"#65efff":"#ff9bcc";
      const x=xx-bw*.5,top=y-bh,side=xx>0?x:x+bw*.72;
      c.globalAlpha=clamp(.49+near*1.6);
      c.fillStyle=dark;c.fillRect(x,top,bw,bh);
      c.fillStyle=spike?"#194c78":"#4f3564";c.fillRect(side,top,bw*.28,bh);
      c.fillStyle=col;c.fillRect(side,top,bw*.28,2*near);
      if(spike){
        c.fillStyle=dark;c.fillRect(x+bw*.35,top-24*near,bw*.3,24*near);
        c.fillStyle=col;c.fillRect(xx,top-65*near,max(.7,near*1.5),58*near);
        light(c,xx,top-65*near,11*near,col,.54+.37*sin(seed+t*1.7));
      }
      c.fillStyle=col;
      for(let k=7*near;k<bh;k+=13*near){
        if(rnd()>.73)continue;
        c.globalAlpha=clamp(rnd()*.7);
        c.fillRect(x+bw*.12,top+k,bw*(.13+rnd()*.5),2*near);
      }
    }
    c.globalCompositeOperation="lighter";
    for(const d of [-1,1]){
      for(let j=0;j<4;j++){
        const bend=d*(70+j*19)-px*45;
        c.beginPath();c.moveTo(0,0);c.bezierCurveTo(bend,-4,bend*.5,171,bend*3,442);
        line(c,d<0?"#36dfff":"#ff8fb4",j===0?3.5:1.5,.78);
        const u=(t*.12+j*.24)%1;
        light(c,bend*(3*(1-u)**2*u+1.5*(1-u)*u*u+3*u*u*u),-12*(1-u)**2*u+513*(1-u)*u*u+442*u*u*u,7+22*u,d<0?"#64e7ff":"#ff9dbd");
      }
    }
    for(let j=0;j<6;j++){
      const x=(((t*.023+j*.174)%1)-.5)*1240,y=-108-j*19+35*sin(j);
      c.beginPath();c.moveTo(x-76,y);c.lineTo(x,y);
      line(c,"#96cafd",1.2,.48);light(c,x,y,13,"#81f9fa");
    }
  }
  function brain(){
    const angle=sin(t*.22)*.2+px*.26,pitch=-.26+py*.18;
    for(let i=0;i<40;i++){
      const d=i%2?1:-1,base=(i%12)*4;
      c.beginPath();c.moveTo(d*(125+base),-65);
      c.bezierCurveTo(d*205,224,d*base,107,d*(base+10*sin(t*.65+i))*.7,322+38*cos(i));
      line(c,i%3?"#9d90ff":"#f6ccaf",1.8,.26);
    }
    const ribbons=folds.map(({path,dir})=>({path,dir,dots:path.map(p=>project(p,angle,pitch))}));
    for(let layer=0;layer<2;layer++){
      for(let n=0;n<ribbons.length;n++){
        const {dots,path,dir}=ribbons[n];
        const tint=dir===1?"#64c2ff":"#ff84c9";
        c.beginPath();
        for(let j=1;j<dots.length;j++){
          const p=dots[j],before=dots[j-1];
          if(+(p.z>10)!==layer)continue;
          c.moveTo(before.x,before.y);c.lineTo(p.x,p.y);
          if(n%30!==0&&path[j].star>.5){
            const k=ribbons[n-1].dots[j];c.lineTo(k.x,k.y);
          }
        }
        line(c,tint,9,layer?.057:.024);
        line(c,tint,1.25,layer?.56:.11);
        if(layer)for(let j=0;j<dots.length;j++){
          const p=dots[j],a=path[j];
          if(p.z<0)continue;
          const beat=(1+sin(a.y*.021-t*1.2+dir))*.5;
          const lum=clamp(.23+p.z*.002+beat*.32);
          c.globalAlpha=lum;c.fillStyle=a.star>.8?"#ffe4bf":"#d3f6ff";
          c.fillRect(p.x-1,p.y-1,2.5,2.5);
          if(a.star>.985)light(c,p.x,p.y,10+24*beat,a.star>.997?"#ffac43":tint,lum);
        }
      }
    }
    halo(c,0,10,126,"#ffbe6c",.67);
    flare(c,0,18,159,"#ffd872",.95);
  }
  function neuron(){
    const yaw=.15*sin(t*.39)+.25*px,pitch=.28*py;
    for(const b of tree){
      const tint=b.phase<1.7?"#8b91ff":"#4efddd";
      const pts=b.points.map(p=>project(p,yaw,pitch)),alpha=clamp(.56+pts[0].z*.0025);
      c.beginPath();
      for(const p of pts)c.lineTo(p.x,p.y);
      if(b.depth>1)line(c,tint,2+b.depth*3,alpha*.11);
      line(c,tint,.7+b.depth**2*.31,alpha);
      const q=(t*4.8+48-b.delay*4.8)%12;
      if(sin(b.phase+1.55*t)>.58){
        const p=pts[floor(q)],next=pts[min(11,floor(q)+1)],u=q%1;
        light(c,p.x+u*(next.x-p.x),p.y+u*(next.y-p.y),5+b.depth*3.7,"#ffd377",alpha);
      }
      if(!b.depth&&b.phase>3.2){
        const p=pts[11];
        halo(c,p.x,p.y,6+5*sin(b.phase+t),tint,alpha);
      }
    }
    c.globalCompositeOperation="source-over";c.globalAlpha=1;
    const r=84+4*sin(t*1.4),g=c.createRadialGradient(-15,-10,0,0,0,r);
    g.addColorStop(0,"#fffde8");g.addColorStop(.24,"#d3ffef");
    g.addColorStop(.55,"#006777");g.addColorStop(.78,"#073760");g.addColorStop(1,"#29baad");
    c.beginPath();
    for(let j=0;j<=160;j++){
      const a=j*tau/160,m=r*(1+.11*sin(a*7)+.05*sin(13*a+t));
      c.lineTo(m*cos(a),m*sin(a));
    }
    c.closePath();c.fillStyle=g;c.fill();line(c,"#81fff2",2,.76);
    c.globalCompositeOperation="lighter";
    for(let i=0;i<118;i++){
      const a=i*2.4+t*.3,d=24+(i*11%57);
      orb(c,cos(a)*d,sin(a)*d,1.6+sin(i+t),"#6dffdb",.68);
    }
    halo(c,0,0,201,"#29d6ef",.46);
    flare(c,-11,-8,155,"#ffeaa1",.83);
  }
  function atom(){
    const motion=t*.7,tilt=py*.23+.19*sin(t*.19);
    const tracks=[];
    for(let j=0;j<3;j++){
      const roll=j*PI/3-.38+px*.19;
      const trace=t=>{
        const a=295*cos(t),b=295*sin(t)*(.24+tilt*.41),z=236*sin(t),s=1/(1-z*.00057);
        return {x:(a*cos(roll)-b*sin(roll))*s,y:(b*cos(roll)+a*sin(roll))*s,z};
      };
      tracks.push({trace,col:["#65e8ff","#ffbc65","#bd99ff"][j]});
    }
    for(const side of [0,1]){
      for(let i=0;i<tracks.length;i++){
        const {trace,col}=tracks[i],q=motion*(1+i*.11)+i*2.27;
        c.beginPath();
        for(let j=0;j<=85;j++){
          const p=trace(j/85*PI+(side?0:PI));c.lineTo(p.x,p.y);
        }
        line(c,col,10,side?.074:.043);line(c,col,1.8,side?.79:.37);
        for(let j=0;j<26;j++){
          const p=trace(q-j*.022);if(+(p.z>0)!==side)continue;
          if(!j)light(c,p.x,p.y,55,col);
          else orb(c,p.x,p.y,5-j*.155,col,(1-j/26)*.78);
        }
      }
      if(!side){
        const inside=clamp((mag-1)/.42);
        halo(c,0,0,177,"#f67551",.3);
        disc(0,0,114+135*inside,-.38+px*.05);
        for(let i=0;i<67;i++){
          const a=i*2.4+t*.32,k=i/66,b=sqrt(1-(k*2-1)**2),r=74+7*sin(a*4);
          orb(c,b*r*cos(a),r*(k*2-1),1.7,"#ffe5bb",.52);
        }
      }
    }
  }
  function render({time=0,level=1,pulse=0,progress=0,x=0,y=0,playing=false,frame={}}){
    if(disposed||!c)return;
    const box=canvas.getBoundingClientRect();
    if(!box.width||!box.height)return;
    const dpr=min(2,globalThis.devicePixelRatio||1,1260/max(box.width,box.height));
    const W=max(1,Math.round(box.width*dpr)),H=max(1,Math.round(box.height*dpr));
    const resized=W!==width||H!==height;
    if(!resized&&level===previous&&time-last<.033&&time>=last)return;
    const dt=last<0?.035:min(.09,max(.001,time-last));last=time;
    if(!reduced)phase+=dt*(playing?.55:1);
    t=phase;
    if(level!==5||progress<1)revealAt=null;
    else if(frame.reveal&&revealAt===null)revealAt=time;
    const reveal=revealAt!==null;
    const travel=reveal?(reduced?1:clamp((time-revealAt)/1.42)):0;
    const switched=level!==previous;
    if(switched){
      if(previous&&!reduced&&width&&height){
        snapshot=make(width,height);snapshot.getContext("2d").drawImage(canvas,0,0);
      }
      previous=level;change=time;prepare(level);
    }
    if(resized){canvas.width=width=W;canvas.height=height=H}
    const transition=reduced?1:clamp((time-change)/1.08);
    const spring=reduced?1:1-exp(-dt*5);
    px+=((reduced?0:x)-px)*spring;py+=((reduced?0:y)-py)*spring;
    const depth=frame.depth||0;
    const goal=1+progress*.16+(level===5?.16:.064)*depth+(frame.local?.035:0);
    if(switched||reduced)mag=goal;
    const moving=Math.abs(goal-mag);mag+=(goal-mag)*spring;
    warp=reduced?0:clamp(sin(PI*transition)+moving*3+sin(PI*travel));
    zoom=min(width/910,height/690);
    w=width/zoom;h=height/zoom;
    [accent,secondary]=colour[level-1];
    c.save();c.setTransform(zoom,0,0,zoom,width*.5,height*.5);
    space();
    const scale=mag*(1-.28*(1-transition)**2);
    c.scale(scale,scale);c.translate(px*12,py*8);
    if(level===1)galaxy();
    if(level===2)skylineView();
    if(level===3)brain();
    if(level===4)neuron();
    if(level===5){
      if(travel<.62){
        c.save();const jump=1+7*travel*travel;c.scale(jump,jump);atom();c.restore();
      }else galaxy();
      if(travel>0&&travel<1){
        const flash=exp(-((travel-.62)**2)*72);
        c.globalAlpha=flash;c.fillStyle="#dcfaff";c.fillRect(-w,-h,2*w,2*h);
      }
    }
    if(pulse)halo(c,0,0,435,pulse>0?"#64ffdd":"#ff475f",abs(pulse)*.23);
    c.restore();
    if(snapshot&&transition<1){
      const q=1+transition*transition*2;
      c.save();
      c.globalAlpha=(1-transition)**1.45;
      c.drawImage(snapshot,width*(1-q)*.5,height*(1-q)*.5,width*q,height*q);c.restore();
    }else snapshot=null;
    c.save();
    const g=c.createRadialGradient(width*.5,height*.5,0,width*.5,height*.5,max(width,height)*.64);
    g.addColorStop(0,"#04091500");g.addColorStop(.43,"#04091500");g.addColorStop(1,"#040915e0");
    c.fillStyle=g;c.fillRect(0,0,width,height);
    c.restore();
  }
  return {render,dispose(){disposed=true;snapshot=spiral=planet=city=folds=tree=null}};
}
