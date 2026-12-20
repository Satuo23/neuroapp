// Software hologram. The folds, synapses and tendrils are sampled in 3D.
// A small number of depth buckets keeps the number of strokes independent
// of how many vertices are in a hemisphere.
const {PI,cos,sin,sqrt,min,max,abs}=Math, tau=PI*2;
const palettes=[
  ["#40efff","#9965ff","#ffca74"],["#3dffb3","#22c8ff","#ffec9d"],
  ["#ff54be","#7961ff","#72ebff"],["#ff624c","#ffd450","#8afaff"],
  ["#ddeaff","#a764ff","#6affa5"]
];
const clamp=(a,lo=0,hi=1)=>max(lo,min(hi,a));
const point=()=>({x:0,y:0,z:0,u:0,v:0,d:0});
function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function cortex(level){
  const folds=[],nets=[],roots=[],points=[];
  const rnd=random(43+level);
  const rings=23,dots=74;
  for(const side of [-1,1]){
    let prior;
    for(let j=0;j<rings;j++){
      const row=[],v=((j+.5)/rings-.5)*PI;
      for(let i=0;i<dots;i++){
        const a=i*tau/dots;
        let x=cos(v)*cos(a),y=sin(v),z=cos(v)*sin(a);
        // Compose three smooth twists to form flowing gyri on the shell.
        let angle=.164*sin(7.6*x+1.8*level)+.088*cos(13*x+4*y);
        [y,z]=[y*cos(angle)-z*sin(angle),y*sin(angle)+z*cos(angle)];
        angle=.14*sin(8*y-2.3*z)+.072*sin(x*16+y*11+side);
        [x,z]=[x*cos(angle)-z*sin(angle),x*sin(angle)+z*cos(angle)];
        angle=.16*sin(7.5*z+level*.44)+.08*cos(11*z-6*y)+.07*sin(8*x+3*y);
        [x,y]=[x*cos(angle)-y*sin(angle),x*sin(angle)+y*cos(angle)];
        const swell=1+.056*sin(8*x-4*y+level)*sin(7*z+3*y)+.028*sin(11*y-7*z);
        const p=point();
        const crown=y<0?1+y*.105:1-y*.26;
        const ridge=level===2?1+.12*sin(8*y):level===3?1-.19*y:level===4?1+.105*sin(9*z+2*y):level===5?1+.087*cos(9*y)*cos(8*z):1;
        p.x=side*max(.012,(.407+.398*Math.sign(x)*Math.pow(abs(x),.78)*swell)*(.96-.083*y)*ridge*crown);
        p.y=-.11+.55*Math.sign(y)*Math.pow(abs(y),.84)*swell+.015*x-.055*z+level*.012*sin(z*6+x*4);
        p.z=.52*z*swell;
        p.phase=rnd()*tau;p.star=rnd();
        p.sector=(side>0?3:0)+clamp(Math.floor((y+1)*1.5),0,2);
        p.tint=(j+level+(side<0?1:0))%5===0?1:0;
        row.push(p);
        points.push(p);
        if(prior&&rnd()<.39)nets.push([p,prior[(i+(rnd()<.5?1:dots-1))%dots]]);
        if(z>.42&&j>3&&j<21&&i%3===0&&rnd()<.095)roots.push(p);
      }
      for(let i=0;i<dots;i++)folds.push([row[i],row[(i+1)%dots]]);
      prior=row;
    }
  }
  return {folds,nets,roots,points};
}
function printShape(weights){
  // Each sixth of a whorl has its own ridge spacing and displacement.
  const folds=[],points=[],roots=[],nets=[];
  const rnd=random(500);
  let prior;
  for(let j=0;j<34;j++){
    const row=[];
    for(let i=0;i<=116;i++){
      if(j%6===0&&i>69&&i<74)continue;
      const t=i/116,a=t*tau+.43*j/34;
      const sector=Math.floor(t*6)%6,u=t*6%1,blend=u*u*(3-2*u);
      const weight=weights[sector]*(1-blend)+weights[(sector+1)%6]*blend;
      const r=(j+.67)/35;
      const size=r*(.91+weight*.145+.021*sin(a*3));
      const x=size*cos(a),y=size*sin(a);
      const p=point();
      p.x=.58*x+.054*sin(y*5+x*.88)+.118*y;
      p.y=.719*y-.028+.024*sin(4*x+y*5);
      p.z=.47*sqrt(1-r*r)+.12*weight+.03*sin(4*x-y*9);
      p.sector=sector;p.phase=rnd()*tau;p.star=rnd()*.996;p.tint=j%8===0?1:0;
      if(i&&row[i-1])folds.push([row[i-1],p]);
      if(i&&prior?.[i]&&rnd()<.032)nets.push([prior[i],p]);
      if(i===0||(i>0&&i%19===0&&j%6===0))roots.push(p);
      row[i]=p;points.push(p);
    }
    prior=row;
  }
  return {folds,nets,roots,points};
}

export function makeSoftware(canvas,{reduced=false}={}){
  const c=canvas.getContext("2d",{alpha:false});
  const rnd=random(924);
  const dust=Array.from({length:490},()=>[rnd(),rnd(),rnd(),rnd()]);
  const scratch=point(),core=point();
  const buckets=Array.from({length:12},()=>[]);
  const pulses=[];
  let shell,identity="",stamp="",last=-Infinity,w,h,r,phase,energy,focus,palette,boss,mirror,xray,disposed=false;
  let yawC,yawS,pitchC,pitchS,cy;
  function project(p,x=p.x,y=p.y,z=p.z){
    const dx=x*yawC+z*yawS,dz=z*yawC-x*yawS;
    p.d=dz*pitchC+y*pitchS;
    const s=r/(1-p.d*.21);
    p.u=w*.5+dx*s;p.v=cy+(y*pitchC-dz*pitchS)*s;
    return p;
  }
  function dot(x,y,size,tint,alpha){
    c.globalAlpha=clamp(alpha);c.fillStyle=tint;c.beginPath();c.arc(x,y,size,0,tau);c.fill();
  }
  function halo(x,y,size,tint,alpha){
    if(size<=0)return;
    const g=c.createRadialGradient(x,y,0,x,y,size);
    g.addColorStop(0,tint);g.addColorStop(.38,tint+"58");g.addColorStop(1,tint+"00");
    c.globalAlpha=clamp(alpha);c.fillStyle=g;c.fillRect(x-size,y-size,size*2,size*2);
  }
  function ink(tint,alpha,width){
    c.strokeStyle=tint;c.globalAlpha=clamp(alpha);c.lineWidth=max(.35,width);c.stroke();
  }
  function sky(){
    c.globalCompositeOperation="source-over";c.globalAlpha=1;c.fillStyle="#04081b";c.fillRect(0,0,w,h);
    halo(w*.52,cy,r*1.46,"#152d66",.87);
    halo(w*.5-r*.34,cy-r*.15,r*.91,palette[0],.17);
    halo(w*.5+r*.44,cy+r*.14,r*.95,palette[1],.24);
    for(const [x,y,z,t] of dust){
      const u=x*w,v=y*h;
      const power=.56+.34*sin(phase*(.45+z)+t*70);
      if(z>.987)halo(u,v,10,palette[1],.44*power);
      c.fillStyle=z<.4?palette[0]:"#cddeff";c.globalAlpha=power*(.22+.78*z);
      c.fillRect(u,v,1.5*z+.55,1.5*z+.55);
    }
  }
  function orbit(front){
    for(let i=0;i<144;i++){
      const a=dust[i][0]*tau+phase*(.11+dust[i][1]*.126);
      const along=sin(a),side=cos(a);
      if((along>0)!==front)continue;
      const size=.826+dust[i][2]*.35;
      const p=project(scratch,side*size,along*.282+.192*side+.082*sin(i*1.8)-.07,along*size);
      const bright=dust[i][3];
      if(i%17===0)halo(p.u,p.v,r*.06,palette[0],.53);
      dot(p.u,p.v,max(.52,r*(.0017+bright*.004)),i%3?palette[0]:palette[2],bright*.86);
    }
  }
  function nerves(level){
    const n=8+level+(boss?6:0);
    for(const side of [-1,1]){
      for(let j=0;j<n;j++){
        const q=(j+.5)/n;
        const a=phase*.72+j*2.49;
        c.beginPath();
        for(let k=0;k<=36;k++){
          const t=k/36;
          const swing=t*(.067+.038*q)*sin(a-t*7+side);
          const x=side*(.115+q*.321+t*(q-.35)*.413+swing+.056*sin(t*8+q*4+phase*.42));
          const y=.062+t*(.5+.33*(1-q)+.072*cos(j*4)+.048*sin(a));
          const z=-.25+.24*sin(a-t*2.1)+t*.21;
          const p=project(scratch,x,y,z);
          if(k)c.lineTo(p.u,p.v);else c.moveTo(p.u,p.v);
          if(k===Math.floor(((phase*.31+q*23)%1)*36))pulses.push(p.u,p.v,j%3);
        }
        const tint=j%4===0?palette[2]:palette[j%2];
        ink(tint,.065,r*.019);ink(tint,.4+.32*q,r*.0037);
      }
    }
  }
  function network(feedback){
    const power=.79+.18*energy;
    for(const p of shell.points)project(p);
    for(const b of buckets)b.length=0;
    for(const edge of shell.folds){
      const a=edge[0],idx=clamp(Math.floor((a.d+.62)*4.45),0,5);
      buckets[idx*2+a.tint].push(edge);
    }
    c.lineCap="round";c.lineJoin="round";
    c.globalCompositeOperation="lighter";
    for(let i=0;i<12;i++){
      const layers=buckets[i];
      if(!layers.length)continue;
      const strength=(.08+.84*(i>>1)/5)*power;
      const tint=palette[i%2];
      c.beginPath();
      let lastPoint;
      for(const [a,b] of layers){
        if(lastPoint!==a)c.moveTo(a.u,a.v);
        c.lineTo(b.u,b.v);
        lastPoint=b;
      }
      if(i>4){
        ink(tint,strength*.075,r*.025);
        ink(tint,strength*.155,r*.01);
      }
      ink(tint,strength*.92,r*(mirror?.004:.0038));
    }
    c.beginPath();
    for(const [a,b] of shell.nets){
      if(a.d<-.16)continue;
      c.moveTo(a.u,a.v);c.lineTo(b.u,b.v);
    }
    ink(palette[1],.53,r*.0027);
    for(const p of shell.points){
      if(p.star<.80||p.d<-.23)continue;
      const hot=focus===p.sector;
      const beat=.56+.42*sin(phase*1.45+p.phase);
      const tint=hot?palette[2]:palette[p.tint];
      const strength=(.47+p.d)*beat;
      if(p.star>.978){
        halo(p.u,p.v,r*(hot?.061:.033),tint,strength*.57);
        dot(p.u,p.v,r*(hot?.009:.0056),"#ffffff",strength);
      }else{
        c.fillStyle=hot?palette[2]:"#dbf9ff";c.globalAlpha=clamp(.9*strength);
        const size=max(.7,r*.0064);
        c.fillRect(p.u-size*.5,p.v-size*.5,size,size);
      }
    }
    const center=project(core,0,-.048,.43);
    if(mirror){
      for(const p of shell.roots){
        const power=.56+.44*sin(phase*3.7-p.phase);
        if(p.star>.65)halo(p.u,p.v,r*.062,palette[1],power);
        dot(p.u,p.v,r*.0056,palette[p.sector===focus?2:0],power);
      }
    }else{
      for(const p of shell.roots){
        const hot=p.sector===focus;
        const tint=hot?palette[2]:palette[p.tint];
        const dx=p.u-center.u,dy=p.v-center.v;
        const bow=sin(p.phase)*.32;
        c.beginPath();
        c.moveTo(center.u,center.v);
        c.quadraticCurveTo(center.u+dx*.5+dy*bow,center.v+dy*.5-dx*bow,p.u,p.v);
        ink(tint,hot?.92:.31,r*(hot?.0049:.0025));
        const t=(phase*(boss?.97:.57)+p.phase)%1,bend=2*t*(1-t)*bow;
        pulses.push(center.u+dx*t+dy*bend,center.v+dy*t-dx*bend,hot?2:p.tint);
      }
    }
    for(let i=0;i<pulses.length;i+=3){
      const x=pulses[i],y=pulses[i+1],tint=palette[pulses[i+2]];
      halo(x,y,r*.031,tint,.46);dot(x,y,max(.73,r*.0054),"#fffbd7",.86);
    }
    if(abs(feedback)>.03)halo(center.u,center.v,r*.72,feedback>0?"#4affe2":"#ff3148",abs(feedback)*.58);
    c.globalCompositeOperation="source-over";
    if(!mirror)iris(center);
  }
  function iris(p){
    const radius=r*(boss?.168:.118)*(1+.038*sin(phase*2.73));
    const gold=palette[2],accent=palette[0];
    halo(p.u,p.v,radius*2,gold,.42);
    c.save();c.translate(p.u,p.v);c.scale(.965,1);
    dot(0,0,radius*1.05,"#071430",.95);
    halo(0,0,radius,accent,.85);
    for(let j=0;j<4;j++){
      const start=j*PI*.5+phase*.47;
      c.beginPath();c.arc(0,0,radius*1.13,start,start+1.33);
      ink(j%2?accent:gold,.92,r*.009);
    }
    c.beginPath();
    for(let j=0;j<90;j++){
      const a=j*tau/90+phase*.21,b=.63+.17*cos(11*a);
      c.moveTo(radius*b*cos(a),radius*b*sin(a));c.lineTo(radius*.95*cos(a),radius*.95*sin(a));
    }
    ink(gold,.77,radius*.025);
    dot(0,0,radius*.51,"#02051c",1);
    ink(gold,1,r*.007);
    halo(0,0,radius*.49,accent,.82);
    dot(0,0,radius*.15,"#efffff",.98);
    dot(-radius*.34,-radius*.39,radius*.079,"#ffffff",.96);
    c.restore();
  }
  function render(f){
    if(disposed)return;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const level=clamp(f.level||1,1,5),time=f.time||0;
    boss=f.mode==="boss";mirror=f.mode==="mirror";xray=f.mode==="xray";
    energy=clamp(f.energy??1);focus=f.focus??-1;
    const weights=Array.from({length:6},(_,i)=>clamp(f.weights?.[i]||0));
    const id=mirror?"m"+weights.join(","):String(level);
    const pulse=clamp(f.pulse||0,-1,1);
    const key=[id,width,height,f.mode,focus,energy,Math.round(pulse*8)].join("/");
    if(key===stamp&&(reduced||time>=last&&time-last<1/25-.0005))return;
    stamp=key;last=time;phase=reduced?0:time;
    if(identity!==id){
      shell=mirror?printShape(weights):cortex(level);
      identity=id;
    }
    palette=palettes[level-1];
    const ratio=min(2,globalThis.devicePixelRatio||1,sqrt(480000/(width*height)));
    w=Math.round(width*ratio);h=Math.round(height*ratio);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const yaw=sin(phase*.39)*.29,pitch=.078*sin(phase*.49)+.08;
    yawC=cos(yaw);yawS=sin(yaw);pitchC=cos(pitch);pitchS=sin(pitch);
    r=min(w*.51,h*.506)*(1+.011*sin(phase*1.35))*(xray?1.47:boss?1.07:1);
    cy=h*.5+r*.018*sin(phase*.74);
    pulses.length=0;
    sky();orbit(false);
    if(!mirror)nerves(level);
    network(pulse);orbit(true);
    c.globalAlpha=1;
  }
  return {render,dispose(){disposed=true;shell=null;pulses.length=0;for(const b of buckets)b.length=0}};
}
