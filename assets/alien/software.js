// Layered portrait for devices without WebGL. The nacre plates are cached at
// display resolution. Eyes, gills and sensory filaments move independently.
const {PI,sin,cos,max,min,abs}=Math,twopi=2*PI;
const gold="#ffcf79",pearl="#edfff6",violet="#b18aff";
const colours=["#61ffca","#64eaff","#cbaaff","#ffba6c","#8bffe8"];

export function create(canvas,{reduced=false}={}){
  const ctx=canvas.getContext("2d"),sheet=document.createElement("canvas");
  let c=ctx,w,h,s,t,glint,tint,last=-10,key="",disposed=false;
  let seed=67129;
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const stars=Array.from({length:300},()=>[rnd(),rnd(),rnd(),rnd()*twopi]);
  function ramp(g,stops){
    stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));
    return g;
  }
  const lit=(x,y,r,...stops)=>ramp(c.createRadialGradient(x,y,0,x,y,r),stops);
  const dye=(x,y,u,v,...stops)=>ramp(c.createLinearGradient(x,y,u,v),stops);
  function shape(d,fill,line,size=1){
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(line){c.strokeStyle=line;c.lineWidth=size;c.stroke(p)}
  }
  function oval(x,y,r,q,paint,stroke,line=1){
    c.beginPath();c.ellipse(x,y,r,q,0,0,twopi);
    if(paint){c.fillStyle=paint;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=line;c.stroke()}
  }
  function gleam(x,y,r,col){
    c.fillStyle=lit(x,y,r,col,col+"52",col+"0f",col+"00");
    c.fillRect(x-r,y-r,2*r,2*r);
  }
  function spark(x,y,r,col){
    gleam(x,y,r*5,col);
    oval(x,y,r,r,pearl);
  }
  function sides(draw){
    for(const side of [-1,1]){
      c.save();c.scale(side,1);draw(side);c.restore();
    }
  }
  function shell(id){
    const p=max(1,min(3,s*1.12));
    sheet.width=Math.ceil(380*p);sheet.height=Math.ceil(400*p);
    c=sheet.getContext("2d");c.scale(sheet.width/380,sheet.height/400);c.translate(190,210);
    // High dome and a pair of interlocking mandibles.
    shape("M0 -146 C98 -146 144 -81 109 16 C104 52 70 61 49 99 Q0 165 -49 99 C-70 61 -104 52 -109 16 C-144 -81 -98 -146 0 -146Z",
      lit(-20,-56,175,"#85f4e4","#248c9a","#123264","#091229","#217570"),tint,1.8);
    const plate=lit(82,-104,96,"#a4ffeb","#277478","#253766","#091329","#2a6b68");
    const nacre=dye(24,-6,95,74,"#193c5d","#247582","#112c4e","#291f52","#0c132f");
    sides(()=>{
      // The swept-back crests are threaded with fine fibre optics.
      shape("M63 -98 Q133 -142 158 -194 C155 -106 139 -45 94 -9Z",
        dye(107,-133,135,-78,"#103344","#359c98","#162858","#0a1435"),tint+"ab");
      for(let i=0;i<13;i++){
        const x=157-i*3.7;
        shape(`M${x} ${-190+i*5.4} Q${x-4} -109 ${90-i*1.2} -36`,null,
          i%4===0?gold+"ae":tint+"64",i%4===0?1:.5);
      }
      shape("M11 -28 Q37 -127 140 -146 Q95 -108 116 -43 Q79 -42 11 -28Z",plate,tint+"95");
      shape("M38 -67 Q88 -122 135 -143 Q90 -110 85 -69Z",dye(89,-120,96,-76,"#8bfff6","#214e6b","#120e2d"));
      for(let i=0;i<8;i++)
        shape(`M${19+i*3} ${-26-i*2} Q${53+i*4} -92 ${110+i*3} ${-125-i*2.5}`,null,
        i===3?gold:tint+"5e",i===3?1.3:.65);
      // Dark orbital cavity under overlapping brow ridges.
      shape("M4 14 C17 -19 71 -75 130 -58 Q108 -34 111 -6 C94 81 15 56 4 14Z",
        lit(65,0,78,"#05131b","#02051a","#15233a","#0d2030"),"#152736",2);
      shape("M-0.4 -12 C43 -42 90 -34 148 -110 C135 -58 109 -40 79 -35 C41 -29 22 -8 4 11Z",
        dye(52,-64,74,-22,"#10163e","#2f887b","#82ffdb","#071531"),tint,.7);
      shape("M9 3 Q37 -34 75 -34 Q112 -35 134 -76",null,pearl+"cf",1.5);
      // Cheek shields with raised metallic edges.
      shape("M10 43 Q87 55 126 -18 C117 36 98 66 50 99 L15 121Z",nacre,tint+"9f",1.25);
      shape("M19 51 Q89 48 121 1 Q103 46 47 71Z",
        dye(84,26,94,56,"#06122e","#24777b","#0f3057","#08182b"),tint+"96",.65);
      for(let k=0;k<6;k++){
        const offset=k*4;
        shape(`M${22+k} ${59+offset} Q91 ${49+offset} 112 ${18+offset}`,null,k===3?gold+"ae":"#9ffde261",.92);
      }
      for(let k=0;k<13;k++){
        const a=(k/12)*1.2;
        oval(33+76*sin(a),-8+52*cos(a),1.1+cos(a)*.55,1.12,k%4===0?gold:tint);
      }
      // Pearl markings running from the forehead to the orbital ridge.
      for(let k=0;k<35;k++){
        const a=(k/35)*1.46;
        const x=14+83*sin(a),y=1-27*sin(2.3*a)-a*22;
        if(k%7===0)spark(x,y,1.45,gold);
        else oval(x,y,.6,.7,tint);
      }
      shape("M-0.5 18 Q12 56 32 66 L18 105 Q13 115 -0.5 121",lit(1,56,78,"#4f9b96","#265e73","#0b1830","#0a0e23"));
      shape("M8 26 Q13 64 36 69 L17 94 Q26 72 8 26",null,tint+"91",.9);
      shape("M0 18 C5 -49 37 -88 38 -126 Q38 -146 22 -164 Q93 -134 63 -98 C43 -74 18 -46 0 18",
        lit(46,-130,119,"#aaffdf","#288e90","#123b63","#0d2639","#267c72"),"#88f4d77a",1);
      shape("M4 3 C12 -57 81 -113 34 -153",null,gold,1.4);
      for(let i=0;i<16;i++){
        const y=-126+i*5;
        oval(61-i*2+.6*sin(i),y,1.25,1.05,i%3===0?gold:tint);
      }
      shape("M2 65 Q7 70 13 65 Q9 74 2 65","#06172f");
      shape("M0 91 Q9 91 22 87",null,"#041128",3);
      shape("M0 93 Q9 93 22 89",null,tint+"b9",1);
      for(let i=0;i<4;i++)oval(3+i*2,101+i*2,.9,.9,gold);
    });
    shape("M0 -188 C-57 -111 -25 -104 0 -38 C25 -104 57 -111 0 -188Z",
      lit(-4,-142,103,"#a8fdeb","#167986","#132e49","#081733"),tint,1);
    shape("M0 -144 C-33 -103 -10 -92 0 -60 C10 -92 33 -103 0 -144Z",
      lit(-3,-114,43,"#75ffec","#208697","#0d253d","#101b31"),gold,1);
    for(let i=0;i<id;i++){
      const x=(i-(id-1)/2)*9;
      spark(x,-29+abs(x)*.3,1.55,gold);
    }
    spark(0,-100,4,tint);
    spark(0,-54,1.7,gold);
    shape("M0 -15 Q-6 20 0 50 Q6 20 0 -15",lit(0,21,26,"#8cffe6","#50cdc3","#235876"));
    // Thin-film iridescence and mineral flecks embedded in the glaze.
    c.save();c.globalCompositeOperation="source-atop";
    for(let i=0;i<2500;i++){
      const x=180*sin(i*128.1928)*cos(i*.1718),y=-12+179*cos(6.765*i);
      c.fillStyle=i%3?tint+"32":"#ffffff49";
      const r=i%53===0?.95:.39;
      c.fillRect(x,y,r,r);
    }
    c.globalCompositeOperation="lighter";
    c.globalAlpha=.20;
    sides(()=>{
      gleam(74,-103,68,"#46e8ef");
      gleam(68,62,37,"#5af9be");
      gleam(96,-51,31,"#acfbc3");
      gleam(19,90,51,"#5d59ef");
    });
    gleam(0,58,20,tint);
    c.restore();
    c=ctx;
  }
  function eye(side,dx,dy,blink){
    c.save();c.translate(58,5);c.rotate(-.34);
    const socket=new Path2D("M-43 3 Q-12 -35 40 -22 C40 18 -9 39 -43 3Z");
    c.scale(1,blink);
    c.fillStyle=lit(0,-6,44,"#7bffe7","#36ac9f","#145769","#061623");
    c.fill(socket);c.strokeStyle=glint;c.lineWidth=1.6;c.stroke(socket);c.clip(socket);
    c.translate(dx*side,dy);
    oval(0,0,21,21,lit(0,0,21,"#000714","#000915",gold,glint,"#074c58"),glint);
    c.beginPath();
    for(let j=0;j<94;j++){
      const a=j/94*twopi,r=17+2*sin(71*a);
      c.moveTo(10*sin(a),10*cos(a));c.lineTo(r*sin(a),r*cos(a));
    }
    c.lineWidth=.55;c.strokeStyle=pearl+"d8";c.stroke();
    oval(0,0,9,17,"#020819",glint,1.5);
    oval(-7*side,-7,5,4,pearl);
    oval(-11*side,-1,1.4,1.4,pearl);
    oval(6*side,9,1.9,1.9,glint);
    c.restore();
  }
  // Each frond follows a helical arc in 3-D. Project its depth into screen
  // space, then taper the membrane to a narrow distal filament.
  function fins(side,yaw,id){
    for(let k=0;k<10+id;k++){
      const f=k/(9+id),a=-1.08+f*2.35,phase=t*.85+k*.38;
      const end=210+28*cos(11*f)+17*sin(27*f);
      const points=[];
      for(let j=0;j<=20;j++){
        const u=j/20;
        const b=a+.21*sin(phase-3*u)*u-.18*sin(5*f+2*u);
        const z=-50+66*u*cos(phase+4*u);
        const d=980/(980-z),r=80+u*(end-80);
        const x=(cos(b)*r+42*u+z*yaw*side)*d;
        const y=sin(b)*r*d;
        points.push([x,y,17*sin(PI*u)*(1-u*.35)*d]);
      }
      const [x0,y0]=points[0],[x1,y1]=points[20];
      c.beginPath();
      for(const [x,y] of points)c.lineTo(x,y);
      for(let j=20;j>=0;j--){
        const [x,y,r]=points[j];c.lineTo(x+r*sin(a),y-r*cos(a));
      }
      c.fillStyle=dye(x0,y0,x1,y1,"#0a1f3c","#2f5678b2",k%2?glint+"43":violet+"70","#84ffe608");c.fill();
      c.strokeStyle=k%2?tint+"99":violet+"9a";c.lineWidth=1;c.stroke();
      c.beginPath();
      for(const [x,y,r] of points)c.lineTo(x+.33*r*sin(a),y-.33*r*cos(a));
      c.strokeStyle=k%3===0?gold+"77":pearl+"52";c.lineWidth=.52;c.stroke();
      const i=Math.floor(((t*.29+k*.33)%1)*19),[u,v]=points[i];
      oval(u,v,1.1,1.1,pearl);
      if(k%3===0)spark(x1,y1,1.3,k%2?gold:tint);
    }
    for(let k=0;k<6;k++){
      const r=70+12*k;
      c.beginPath();c.moveTo(r,20);
      c.bezierCurveTo(r+35,96,r-23,107,r+36+sin(t+k)*39,209+22*sin(t*.6+k));
      c.strokeStyle=dye(0,50,0,217,"#8bf1dd",k%2?gold:violet,tint+"00");
      c.lineWidth=k%3===0?1.65:.75;c.stroke();
    }
  }
  function render({time=0,level=1,pulse=0,progress=0,x=0,y=0,asking=false}){
    if(disposed)return;
    const box=canvas.getBoundingClientRect();
    if(!box.width||!box.height)return;
    const ratio=min(2,window.devicePixelRatio||1,Math.sqrt(1200000/(box.width*box.height)));
    w=max(1,Math.round(box.width*ratio));h=max(1,Math.round(box.height*ratio));
    const update=canvas.width!==w||canvas.height!==h||key!==level+"-"+w+"-"+h;
    if(!update&&time>last&&time-last<.039)return;
    if(update){canvas.width=w;canvas.height=h}
    last=time;t=reduced?0:time;
    s=min(w/505,h/438);
    tint=colours[level-1]||colours[0];glint=abs(pulse)>.18?(pulse<0?"#ff717b":"#58ffb5"):asking?gold:tint;
    if(update){key=level+"-"+w+"-"+h;shell(level)}
    c.clearRect(0,0,w,h);
    c.save();c.translate(w*.5,h*.5);c.scale(s,s);
    const yaw=reduced?0:.13*x+.055*sin(.61*t),lift=reduced?0:4*sin(t*.95)+3*y;
    c.globalAlpha=.32;gleam(25,-12,305,tint);gleam(-122,-55,187,"#6643cf");c.globalAlpha=1;
    for(const [u,v,r,f] of stars){
      c.globalAlpha=.48+.37*sin(f+t+r);
      c.fillStyle=r>.8?gold:pearl;
      const d=.6+1.5*r*r;
      c.fillRect((u-.5)*w/s+4*yaw*r,(v-.5)*h/s+1.5*sin(t*.7+f),d,d);
    }
    c.globalAlpha=1;
    c.save();c.rotate(.037*t);
    for(const r of [170,177,191])oval(0,0,r,r,null,tint+"44",.72);
    for(let j=0;j<100;j++){
      c.fillStyle=j<progress*100?gold:tint+"5e";
      c.fillRect(-.62,-191,1.24,j%5?2:7);
      if(j%20===0)spark(0,-191,1.55,glint);
      c.rotate(twopi/100);
    }
    c.restore();
    c.translate(yaw*18,lift+3);
    sides(side=>fins(side,yaw,level));
    const inhale=1+.009*cos(t*1.42)+(reduced?0:abs(pulse)*.036);
    c.scale(inhale,inhale);
    c.translate(yaw*32,0);
    c.rotate(.045*sin(t*.5)+.15*yaw);
    c.drawImage(sheet,-190,-210,380,400);
    const blink=reduced?1:1-.97*Math.pow(max(0,sin(t*1.42-1.5)),240);
    sides(side=>{
      eye(side,reduced?0:6*x+sin(t*.9)*1.7,reduced?0:4*y+cos(t*.73),blink);
      c.globalCompositeOperation="lighter";c.globalAlpha=.22+.13*abs(pulse);
      gleam(58,5,55,glint);
    });
    c.globalCompositeOperation="lighter";
    c.globalAlpha=.43+abs(pulse)*.45+.12*sin(t*2.3);
    gleam(0,-100,asking?69:44,glint);
    if(abs(pulse)>.02){
      c.globalAlpha=.48*abs(pulse);gleam(0,0,180,glint);
      if(!reduced)oval(0,0,149+121*(1-abs(pulse)),149+121*(1-abs(pulse)),null,glint,1.6);
    }
    c.restore();
  }
  return {render,dispose(){disposed=true;sheet.width=sheet.height=0}};
}
