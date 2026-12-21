// The bell is a translucent fluted dome projected into an offscreen plate.
// Tension waves travel down its swimming arms in front of and behind the rim.
const {sin,cos,min,max,abs,pow,sqrt,PI}=Math,T=2*PI;
const white="#eaffff",gold="#ffc26b";
const seas=[
  ["#58fff5","#0e7bbc","#b88cff","#ff9a62"],
  ["#7af8ff","#1645bb","#fa81ff","#ffd668"],
  ["#d8a0ff","#5125a5","#72f8ff","#ff718e"],
  ["#ff9fdc","#652abc","#63ccff","#ffb742"],
  ["#75ffdc","#105c85","#989bff","#cffff4"]
];
function dice(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
export function create(canvas,{reduced=false}={}){
  const ctx=canvas.getContext("2d"),bell=document.createElement("canvas"),sea=document.createElement("canvas");
  const rnd=dice(48131);
  const stars=Array.from({length:270},()=>[rnd(),rnd(),rnd(),rnd()*T]);
  const shoal=Array.from({length:34},()=>[rnd(),rnd(),rnd()]);
  let c=ctx,key="",disposed=false,w,h,s,t,aqua,blue,rose,ember,W,H,last=-1,tilt=0;
  function shade(g,stops){
    stops.forEach((q,i)=>g.addColorStop(i/(stops.length-1),q));
    return g;
  }
  const line=(x,y,u,v,...stops)=>shade(c.createLinearGradient(x,y,u,v),stops);
  const halo=(x,y,r,...stops)=>shade(c.createRadialGradient(x,y,0,x,y,r),stops);
  function paint(fill,ink,width=1){
    if(fill){c.fillStyle=fill;c.fill()}
    if(ink){c.strokeStyle=ink;c.lineWidth=width;c.stroke()}
  }
  function oval(x,y,rx,ry,...style){
    c.beginPath();c.ellipse(x,y,rx,ry,0,0,T);paint(...style);
  }
  function path(points,fill,ink,width){
    c.beginPath();
    for(const [x,y] of points)c.lineTo(x,y);
    if(fill)c.closePath();
    paint(fill,ink,width);
  }
  function glow(x,y,r,tint,alpha=1){
    const save=c.globalAlpha;
    c.globalAlpha*=alpha;
    c.fillStyle=halo(x,y,r,tint,tint+"55",tint+"10",tint+"00");
    c.fillRect(x-r,y-r,r*2,r*2);
    c.globalAlpha=save;
  }
  function bead(x,y,r,tint){
    glow(x,y,5*r,tint,.8);
    oval(x,y,r,r,white);
  }
  function surface(v,b){
    const edge=pow(v,8),flute=cos(18*b+sin(4*v));
    const r=152*sin(v*1.56)*(1+.019*flute*v+.043*edge*flute);
    const z=r*cos(b),perspective=1/(1-z/1800);
    const x=r*sin(b),y=-154*cos(v*PI*.5)+.155*z+edge*(7*flute+4*sin(7*b));
    return [x*perspective,y*perspective];
  }
  function plate(){
    const r=dice(43453);
    const density=min(3,max(1,s*1.18));
    bell.width=Math.ceil(480*density);bell.height=Math.ceil(380*density);
    c=bell.getContext("2d");c.scale(bell.width/480,bell.height/380);c.translate(240,238);
    // Scattering around the silhouette, then the far surface of the rim.
    glow(0,-52,203,blue,.7);glow(-28,-94,141,aqua,.34);
    const edge=Array.from({length:241},(_,j)=>surface(1,(j/240-.5)*PI));
    const far=Array.from({length:241},(_,j)=>surface(1,(j/240+.5)*PI));
    path([...edge,...far],line(0,-32,0,24,blue+"99","#142555c0",rose+"69"),aqua+"aa",1.6);
    for(let i=0;i<52;i++)bead(...far[Math.floor(240*r())],r()*1.5+.42,aqua);
    // Warm luminous organs inside the bell.
    glow(0,-27,90,ember,.48);
    for(let i=0;i<8;i++){
      const b=T*i/8;
      const x=48*sin(b),y=-28+15*cos(b);
      c.save();c.translate(x,y);c.rotate(.75*sin(b));
      oval(0,0,18,40,halo(-3,-6,35,white,ember,ember+"27",rose+"12"),gold+"ad",1);
      c.restore();
    }
    const sides=Array.from({length:81},(_,j)=>surface(abs(j-40)/40,j<40?-PI*.5:PI*.5));
    path([...sides,...edge.slice().reverse()],halo(-65,-133,258,aqua+"b9",blue+"a9","#14296552",rose+"65","#081b33bb"),aqua,1.1);
    // Bands refract a cold key light from the surface.
    for(let k=0;k<29;k++){
      const b=(k/29-.5)*PI;
      const strand=(a)=>Array.from({length:40},(_,i)=>surface(i/39,a+sin(i/20)*.036));
      const left=strand(b),right=strand(b+PI/29);
      const [x,y]=left[28],[u,v]=right[28];
      path([...left,...right.reverse()],line(x,y,u,v,aqua+"4a",aqua+"17","#03103616","#04072133",rose+"3d"),null);
    }
    c.globalCompositeOperation="lighter";
    for(let k=-6;k<=6;k++){
      const a=k*PI/12;
      const meridian=(offset,j)=>surface(j/56,a+offset+sin(j/15+k*.65)*.035);
      const ribbon=Array.from({length:57},(_,j)=>meridian(0,j));
      path(ribbon,null,line(0,-154,0,30,white+"b9",aqua+"5a",rose+"56",aqua+"ff"),1.48);
      path(Array.from({length:57},(_,j)=>meridian(.024,j)),null,white+"5e",.6);
      for(let j=11;j<54;j+=3){
        const [x,y]=meridian(-.042,j);
        oval(x,y,1.24,.94,j%2?white+"bf":gold+"d4");
        const f=Array.from({length:8},(_,i)=>surface((j+i*.48)/56,a+.018*i+.028*sin(i*.86+j)));
        path(f,null,white+"55",.54);
      }
      bead(...meridian(0,48),1.6+r(),aqua);
    }
    for(let j=0;j<16;j++){
      const p=Array.from({length:121},(_,i)=>surface(.817+j*.012+sin(i*.46+j*.35)*.01,(i/120-.5)*PI));
      path(p,null,j%5?rose+"47":aqua+"86",.7);
    }
    for(let j=0;j<1100;j++){
      const v=sqrt(r()),b=(r()-.5)*PI;
      const [x,y]=surface(v,b),z=.18+r()*(.48+.31*v);
      oval(x,y,z,z,j%5?white+"86":gold+"e8");
      if(j%21===0)bead(x,y,z*1.85,j%4?rose:gold);
    }
    path(edge,null,aqua+"5c",8);
    path(edge,null,aqua,2.5);
    path(edge,null,white,1.05);
    path(sides,null,aqua,1.5);
    for(let j=1;j<edge.length;j+=3){
      const [x,y]=edge[j];
      bead(x,y-4-r()*5,.86+r()*1.2,j%4?rose:gold);
      if(j%5===0)glow(x,y+6,14,aqua,.62);
    }
    glow(-56,-130,63,aqua,.7);
    glow(103,-88,61,rose,.48);
    glow(12,-13,55,ember,.9);
    for(let i=0;i<9;i++){
      const arc=Array.from({length:40},(_,j)=>surface(.43+.017*i+.045*sin(.08*j),-1.48+j*.032));
      path(arc,null,white+"4e",i===0?1.7:.5);
    }
    c=ctx;
  }
  function backdrop(level){
    const r=dice(7841);
    sea.width=w;sea.height=h;
    c=sea.getContext("2d");c.translate(w*.5,h*.5);c.scale(s,s);
    c.fillStyle=line(0,-H*.5,0,H*.5,"#07192c","#07182f","#040915");
    c.fillRect(-W*.5,-H*.5,W,H);
    const light=.86-level*.135;
    glow(-W*.14,-H*.5-min(W,H)*.08,min(W,H)*1.04,level>2?blue:"#05ade5",light);
    glow(W*.14,-55,310,blue,.33);
    // Shafts refracted by ripples in the ocean's ceiling.
    for(let i=0;i<36;i++){
      const x=(r()-.52)*W*1.2,d=H*(.44+r()*.55),u=x-d*(.12+r()*.14),b=3+r()*29;
      c.globalAlpha=light*(r()*.19+.034);
      path([[x,-H*.51],[x+b,-H*.51],[u+b*2,-H*.5+d],[u-b,-H*.5+d]],line(0,-H*.5,0,-H*.5+d,aqua,aqua+"42",aqua+"00"));
    }
    c.globalAlpha=1;
    for(let i=0;i<138;i++){
      const x=(r()-.5)*W,d=r()**2*H*.19,y=-H*.5+d,b=4+r()*43;
      c.globalAlpha=light*(1-d/H*5)*.42;
      oval(x,y,b,.6+r(),aqua);
    }
    c.globalAlpha=1;
    // Coral terraces fade successively into the scattering volume.
    for(let layer=0;layer<3;layer++){
      const fill=["#0c2d47","#081936","#040b1a"][layer];
      const land=x=>H*(.38+.1*layer-.54*pow(abs(x/W*2),3))+
        sin(x*.031+layer*13)*15+sin(x*.066+.8*layer)*6;
      const points=[[W*.51,H*.51],[-W*.51,H*.51]];
      for(let i=0;i<=220;i++){
        const x=(i/220-.5)*W,y=land(x);
        points.push([x,y-r()*11]);
        if(i%4)continue;
        for(let k=0;k<5;k++){
          const height=7+32*r(),dx=r()*17-8;
          c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+dx*1.5,y-height*.7,x+dx,y-height);
          c.strokeStyle=fill;c.lineWidth=1+r()*2.1;c.stroke();
          if(r()<.16)bead(x+dx,y-height,.64+r()*.44,k%3?aqua:rose);
        }
      }
      path(points,fill);
    }
    c=ctx;
  }
  function smallJelly(x,y,size,opacity,b){
    c.save();c.globalAlpha=opacity;c.translate(x,y);c.rotate(b);c.scale(size,size);
    c.drawImage(bell,-240,-238,480,380);
    const strand=line(0,0,0,232,aqua,rose+"cd",blue+"00");
    for(let k=-4;k<=4;k++){
      const a=sin(t+k)*20;
      c.beginPath();c.moveTo(k*23,3);c.bezierCurveTo(k*12+a,75,k*30-a,107,k*12+a*3,228);
      c.strokeStyle=strand;c.lineWidth=k%2?3:8;c.stroke();
    }
    c.restore();
  }
  function animals(){
    smallJelly(-W*.35,-H*.12+sin(t*.51)*7,.25,.57,.28);
    smallJelly(W*.37,-H*.24+sin(t*.63)*9,.19,.68,-.42);
    smallJelly(W*.31,-H*.32+cos(t*.51)*5,.093,.42,-.24);
    smallJelly(W*.36,H*.28+cos(t*.54)*8,.32,.43,-.25);
    c.save();
    for(const [u,v,r] of shoal){
      const x=(u-.5)*W*.36+W*.27+12*sin(t*.29),y=(-.012+u*.072+v*.15)*H+5*sin(t*.72+v*6);
      const q=(.46+r*.7)*(1-.17*u);
      c.globalAlpha=.44+r*.45;
      oval(x,y,7*q,2.2*q,"#081327");
      const fin=q*(.6+.35*sin(t*4+u*33));
      path([[x+4*q,y],[x+10*q,y+4*fin],[x+10*q,y-4*fin]],"#081327");
      oval(x-4*q,y-.5,.68,.63,aqua);
    }
    c.restore();
  }
  function sub(){
    c.save();
    c.translate(-min(W*.335,270),H*.255+sin(.77*t)*5);
    c.rotate(-.23+.024*sin(t));
    c.scale(.82,.82);
    const beam=line(42,0,258,0,white+"ae",aqua+"3c",aqua+"00");
    path([[40,-6],[259,-71],[259,57],[41,1]],beam);
    path([[-65,-26],[-49,-22],[-25,4],[-55,19],[-61,13]],"#14375b",aqua+"8b");
    oval(-52,0,9,17,"#04132b","#1b6781",3);
    oval(-37,0,22,12,halo(-39,-7,16,"#45769a","#0b3345","#081023"));
    oval(-5,0,42,19,line(0,-18,0,20,"#afffff","#3a9da7","#185679","#0c2344","#060c22"),aqua,1.2);
    oval(26,1,23,21,halo(20,-9,34,white,"#b17c32","#193454","#091022"),gold,1.3);
    oval(31,1,17,17,halo(27,-7,23,white,"#6beaf6","#23869f","#0e3456"),"#031433",2);
    oval(33,3,8,10,"#061731");
    oval(27,-8,7,3,white+"b9");
    for(let k=0;k<5;k++)oval(k*6-30,-4,1.45,2.6,gold);
    path([[-20,-15],[-10,-26],[2,-24],[8,-14]],"#10415b",aqua,1);
    path([[-6,-24],[-6,-35],[3,-35]],null,aqua,2);
    bead(3,-35,2.3,gold);
    bead(48,-2,5,white);
    bead(-58,2,2.4,aqua);
    c.restore();
  }
  // Spiral streamers have an axial current, a phase lag along each arm and
  // a camera-space depth. Their widths and the amplitude of each flutter
  // vary with depth instead of stretching a flat texture.
  function arms(front){
    c.save();
    c.globalCompositeOperation="lighter";
    const cool=line(0,-8,0,286,aqua+"c9",blue+"ba",rose+"8d",aqua+"00");
    const warm=line(0,0,0,277,white+"da",ember+"c2",rose+"ab",gold+"00");
    for(let k=front?0:15;k<(front?15:30);k++){
      const a=T*(k+.5)/30,ax=cos(a),z=sin(a);
      const plume=k%4===2;
      const len=195+61*cos(k*2.24)+(plume?36:0);
      const pathL=[],pathR=[],stitch=[],steps=plume?84:45;
      for(let i=0;i<=steps;i++){
        const u=i/steps,phase=t*1.44-8*u+.5*ax+k*.44;
        const curl=phase-8*u+cos(phase)*.83;
        const radius=(plume?88:145)*(1-.52*u)+sin(phase)*26*u;
        const x=radius*ax+13*sin(curl)*u+19*sin(.47*t+u*6)*u+69*u*u;
        const depth=radius*z+34*sin(phase)*u,zoom=1/(1-depth/1410);
        const y=.15*depth+len*u+7*cos(phase)+7*sin(u*7-t)*u;
        if(plume){
          const d=(.87-u*.7)*(10+6*cos(curl*2.2)+2*sin(curl*5))*zoom;
          pathL.push([(x-d)*zoom,y*zoom]);pathR.push([(x+d)*zoom,(y+4*cos(curl))*zoom]);
        }
        stitch.push([x*zoom,y*zoom]);
      }
      const col=k%3?cool:warm;
      c.globalAlpha=front?.49:.28;
      if(plume){
        path([...pathL,...pathR.slice().reverse()],col,col,.63);
        c.beginPath();
        for(let j=0;j<pathL.length-4;j++){c.moveTo(...pathL[j]);c.lineTo(...pathR[j+4])}
        c.strokeStyle=col;c.lineWidth=.54;c.stroke();
      }
      path(stitch,null,col,plume?2.8:1.12);
      c.globalAlpha=front?.84:.41;
      path(plume?pathR:stitch,null,col,plume?.94:.54);
      const n=Math.floor(((t*.22+k*.16)%1)*(steps-1))+1;
      if(k%2===0)bead(...stitch[n],plume?1.75:.95,k%3?aqua:gold);
    }
    c.restore();
  }
  function sonars(level,hearing){
    c.save();
    c.globalAlpha=hearing?.56:.16;
    for(let i=0;i<3;i++){
      const f=(t*.32+i/3)%1;
      oval(0,-25,20+f*310,20+f*310,null,aqua+["bc","95","55","20"][Math.floor(f*4)],hearing?1.8:.75);
    }
    if(level===5)bead(0,-25,4,aqua);
    c.restore();
  }
  function render({time=0,level=1,pulse=0,x=0,y=0,playing=false,frame={}}){
    if(disposed)return;
    const dark=level===5&&playing&&frame.dark;
    const box=canvas.getBoundingClientRect();
    if(!box.width||!box.height)return;
    const ratio=min(2,window.devicePixelRatio||1,sqrt(1350000/(box.width*box.height)));
    w=max(1,Math.round(box.width*ratio));h=max(1,Math.round(box.height*ratio));
    const next=w+"x"+h+"-"+level;
    if(next===key&&time>last&&time-last<.032&&!dark)return;
    t=reduced?0:time;last=time;
    if(key!==next){
      key=next;
      [aqua,blue,rose,ember]=seas[level-1]||seas[0];
      canvas.width=w;canvas.height=h;
      s=min(w/449,h/474);W=w/s;H=h/s;
      plate();backdrop(level);
    }
    c.clearRect(0,0,w,h);
    if(dark){c.fillStyle="#010307";c.fillRect(0,0,w,h);return}
    c.drawImage(sea,0,0);
    c.save();c.translate(w*.5,h*.5);c.scale(s,s);
    if(reduced)x=y=0;
    c.translate(x*4,y*4);
    animals();
    sub();
    if(frame.listening||level===5)sonars(level,frame.listening);
    c.save();
    const swim=sin(t*1.42);
    c.translate(9+9*x+8*cos(t*.57),-16+12*swim+7*y);
    tilt=-.18+.095*cos(t*.65)+x*.05;
    c.rotate(tilt);
    c.scale(1+.025*swim,1-.02*swim);
    arms(false);
    glow(0,-15,154,aqua,.29);
    c.drawImage(bell,-240,-238,480,380);
    arms(true);
    c.globalCompositeOperation="lighter";
    glow(0,-27,83,ember,(.36+.19*swim));
    if(abs(pulse)>.01)glow(0,-25,190,pulse<0?"#ff676c":aqua,.52*abs(pulse));
    c.restore();
    c.globalCompositeOperation="lighter";
    for(const [u,v,d,phase] of stars){
      const depth=d*d,px=(u-.5)*W+sin(phase+t*.39)*7+x*depth*15;
      const py=((v+2-(t*(5+17*depth)/H)%1)%1-.5)*H;
      const radius=.34+depth*1.3;
      c.globalAlpha=.38+.22*sin(phase+t);
      if(depth>.86){
        oval(px,py,radius*1.58,radius*1.7,null,aqua,.68);
        oval(px-radius*.6,py-radius*.8,.88,.81,white);
      }else oval(px,py,radius,radius,d>.38?aqua:white);
    }
    c.restore();
    const fade=c.createLinearGradient(0,0,w,0);
    fade.addColorStop(0,"#040915ba");fade.addColorStop(.155,"#04091500");
    fade.addColorStop(.83,"#04091500");fade.addColorStop(1,"#040915c7");
    c.fillStyle=fade;c.fillRect(0,0,w,h);
  }
  return {render,dispose(){disposed=true;bell.width=bell.height=sea.width=sea.height=0}};
}
