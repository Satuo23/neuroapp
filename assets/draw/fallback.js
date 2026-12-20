// Software perspective renderer. Uses the same half-second knots and world
// coordinates as the simulation. The skyline lives on the canvas backdrop.
import {center,clamp,reach} from './rules.js';
import {background,tint} from './skyline.js';

const colors={split:'#39ff98',shortcut:'#39ff98',alternative:'#ff47af',boost:'#ffad29',gravity:'#b880ff',bridge:'#49eeff'};

function gradient(c,y,h,...stops){
  const g=c.createLinearGradient(0,y,0,y+h);
  stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));
  return g;
}

function poly(c,fill,...points){
  c.fillStyle=fill;
  c.beginPath();
  c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.fill();
}

// Paint the bodywork once per livery. Tail flames and wheel slip are animated
// separately so the software renderer only scales one sprite per vehicle.
function body(color){
  const img=document.createElement('canvas');
  img.width=600;img.height=360;
  const c=img.getContext('2d');
  c.translate(300,335);c.scale(2.6,2.6);
  const enamel=gradient(c,-112,109,'#ffeabf',color,color,'#411437');
  const canopy=gradient(c,-105,47,'#ff9d70','#77407c','#0c2043','#020821');
  const carbon=gradient(c,-97,95,'#060923','#243452','#030510');
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    const p=(...a)=>poly(c,...a);
    // Slicks, wheel arches, mirrors, smoked canopy and racing stripes.
    p('#050617',54,-49,99,-49,98,-5,94,0,67,0,57,-7);
    p('#263149',95,-49,100,-47,98,-6,93,-5);
    p(enamel,-1,-110,39,-108,76,-77,93,-72,102,-50,93,-20,60,-11,-1,-10);
    p('#ffefda',-1,-110,38,-108,58,-92,35,-105,-1,-107);
    p(canopy,-1,-104,36,-102,61,-70,-1,-68);
    p('#e3aefd88',10,-103,30,-102,50,-78,44,-83);
    p('#181a34',60,-77,83,-86,84,-79,65,-73);
    p(enamel,73,-85,88,-88,89,-82,76,-81);
    p('#080a20',-1,-70,52,-70,61,-51,-1,-49);
    for(let j=-66;j<-50;j+=5)p('#566284',0,j,48,j,52,j+2,0,j+1);
    p('#161827',-1,-109,7,-109,9,-46,-1,-46);
    p('#fff4d5',7,-109,10,-109,13,-46,9,-46);
    p('#ffffff88',55,-63,80,-75,91,-72,77,-71);
    p('#16082555',60,-55,96,-69,101,-48);
    // Rear fascia and carbon diffuser.
    p(carbon,-1,-47,98,-55,88,-21,69,-11,-1,-9);
    p('#070919',-1,-31,78,-36,67,-13,-1,-12);
    p('#10152a',-1,-18,58,-20,89,-26,79,-10,64,-5,-1,-5);
    for(let j=5;j<79;j+=11)p('#384461',j,-19,j+3,-16,j+6,-5,j+2,-5);
    p('#951348',-1,-46,97,-55,86,-37,64,-35,50,-40,-1,-37);
    c.shadowColor='#ff0b44';c.shadowBlur=16;
    p('#ff1749',-1,-45,95,-54,86,-40,62,-38,55,-41,-1,-39);
    p('#fffacc',-1,-44,92,-52,85,-42,68,-40,84,-44,88,-49,-1,-42);
    c.shadowBlur=0;
    // Floating wing on twin pylons, twin boost exhausts.
    p('#07071a',46,-53,54,-53,69,-83,58,-83);
    p('#625475',46,-53,58,-83,61,-83);
    p(carbon,-1,-85,101,-93,98,-80,-1,-76);
    p(color,-1,-86,101,-94,98,-91,-1,-84);
    p('#ffc29e',-1,-85,90,-94,99,-93,-1,-84);
    p('#0e1222',92,-94,103,-97,98,-74,90,-79);
    p(color,98,-94,103,-97,98,-74);
    for(const [r,ink] of [[13,'#323f5d'],[11,'#000417'],[8,'#29d4ff'],[6,'#faffff']]){
      c.fillStyle=ink;c.beginPath();c.arc(34,-19,r,0,Math.PI*2);c.fill();
    }
    c.restore();
  }
  return img;
}

export function makeRace(canvas,{reduced=false}={}){
  const c=canvas.getContext('2d',{alpha:true}),cars=new Map();
  const sky=background();
  let disposed=false,lastX,lastTime,steer=0;
  function render(f){
    if(disposed)return;
    const {x,road,half,progress:p,players,side,architect,off}=f;
    const time=reduced?0:f.time,boost=clamp(f.boost||0,0,1);
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(2,window.devicePixelRatio||1,Math.sqrt(1536000/(w*h)));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height;
    }
    c.setTransform(width/w,0,0,height/h,0,0);
    const me=players[side],palette=tint[f.world]||tint.tokyo;
    // Pull back when recovering from a crash. The platform and driver should
    // stay simultaneously visible even at opposite extrema on a phone.
    const offset=x-(f.laneX??center(road,p));
    const horizon=h*.411,range=h*.411;
    const span=Math.min(w*.415,h*.67,w*.58*half/Math.max(.1,Math.abs(offset)));
    const cam=x-offset*.39+(reduced?0:(me.slide||0)*.029);
    sky(c,w,h,f,cam,reduced);
    const goal=road.length-1;
    const finish=f.phase==='race'||f.phase==='end';
    const end=Math.min(p+18,goal+(finish?6:0),Math.max(p+4,f.built+(finish?6:0)));
    function laneAt(z){
      // Soften the corners between knots while preserving all gate centres.
      const n=Math.floor(z),k=z-n;
      if(!k||n<0||n>=goal)return center(road,z);
      const l=road[n-1]??road[n],a=road[n],b=road[n+1],r=road[n+2]??b;
      return a+k*(b-a)+.325*k*(1-k)*((2*a-l-b)*(1-k)-(r-2*b+a)*k);
    }
    function project(z,lane=laneAt(z)){
      const depth=1/(1+(z-p)*.96),r=depth*span;
      return {x:w*.5+(lane-cam)*r/half,y:horizon+range*depth,r};
    }
    // All lane boundaries, rails and decals share the same cross sections.
    const cut=f.collapse??-100;
    const start=Math.max(p-.345,Math.min(cut,p)),rows=[project(start)];
    for(let z=Math.ceil(start*4)/4;z<end;z+=.25)rows.push(project(z));
    rows.push(project(end));
    function ribbon(a,b,ink){
      c.fillStyle=ink;c.beginPath();
      for(const t of rows)c.lineTo(t.x+t.r*a,t.y);
      for(let i=rows.length-1;i>=0;i--){
        const t=rows[i];c.lineTo(t.x+t.r*b,t.y);
      }
      c.fill();
    }
    function stripe(a,b,from,to,ink){
      poly(c,ink,a.x+from*a.r,a.y,a.x+to*a.r,a.y,b.x+to*b.r,b.y,b.x+from*b.r,b.y);
    }
    ribbon(-1.045,1.045,gradient(c,horizon,range,palette[2],palette[3],palette[4]));
    ribbon(-.99,.99,gradient(c,horizon,range,palette[2],palette[3],palette[4]));
    for(const s of [-1,1]){
      const neon=off?'#ff4433':palette[s<0?0:1];
      for(const [a,b,col] of [[.82,1.08,neon+'35'],[.91,1.04,neon+'72'],[.964,1.01,neon],[.982,1,'#fffdff'],[.86,.871,neon],[.8,.805,neon+'a2'],[.68,.692,'#09052866'],[.016,.28,'#f4ad9f08']]){
        ribbon(a*s,b*s,col);
      }
      for(let i=Math.ceil(start*4);i/4<end;i++){
        const a=project(i/4),b=project(Math.min(end,i/4+.15));
        if(i%2===0)stripe(a,b,.335*s,.357*s,'#e1ecff9e');
        stripe(a,b,.89*s,.964*s,neon);
        const ripple=.04*Math.sin(i*4.1);
        stripe(a,b,(.76+ripple)*s,(.58-ripple)*s,neon+'1c');
        if(s<0)stripe(a,project(i/4+.008),-.85,.85,'#01031d47');
      }
      for(let i=Math.floor(end);i>=start;i--){
        const a=project(i),u=a.x+s*a.r*1.025,d=s*a.r*.053,v=a.y-a.r*.18;
        poly(c,'#131328',u,a.y,u+d,a.y,u+d*1.4,v,u+d*.3,v);
        poly(c,neon,u,a.y,u+d*.37,a.y,u+d*.77,v,u+d*.3,v);
        poly(c,'#fff6fd',u+d*.3,v,u+d*1.4,v,u+d*1.4,v+a.r*.036,u+d*.3,v+a.r*.036);
      }
    }
    // Trace the same centreline as the scoring model. Gold leads into a ring.
    const target=f.gates.find(z=>z>p);
    ribbon(-.046,.046,'#5aeaff19');
    for(let i=Math.ceil((p+.44)*3);i/3<end-.1;i++){
      const z=i/3,a=project(z,center(road,z)),b=project(z-.075,center(road,z-.075));
      const ink=target&&target-z>0&&target-z<1.75?'#ffca64':'#8ffbff';
      for(const d of [-1,1])poly(c,ink,a.x,a.y,b.x+b.r*.11*d,b.y,b.x+b.r*.06*d,b.y,a.x,a.y+a.r*.028);
    }
    if(finish&&p<goal+.3&&goal<end){
      for(let row=0;row<3;row++){
        const a=project(goal-.055*row),b=project(goal-.055*(row+1));
        for(let i=-6;i<6;i++)stripe(a,b,i/6,(i+1)/6,(row+i)%2?'#13142a':'#fff7ce');
      }
    }
    // Azure construction beam at the live end of a hand-drawn section.
    if(!finish&&end<goal){
      const tip=project(end);
      c.fillStyle=gradient(c,tip.y-tip.r*.45,tip.r*.45,'#00edff00','#69ffffc7');
      c.fillRect(tip.x-tip.r,tip.y-tip.r*.45,tip.r*2,tip.r*.45);
      stripe(tip,project(end-.12),-1,1,'#eeffff');
      if(!reduced){
        for(let j=0;j<23;j++){
          const age=(time*1.55+j*.73)%1;
          const u=tip.x+tip.r*Math.sin(j*31.76),v=tip.y-tip.r*.74*age;
          c.fillStyle=j%3?'#c7ffff':'#47faff';
          c.globalAlpha=1-age;
          c.fillRect(u,v,1+tip.r*.025,1+tip.r*.08*age);
        }
        c.globalAlpha=1;
      }
    }
    const objects=[];
    // Alternate surfaces use the exact linear interpolation of the room
    // rules. Each ribbon carries its own width, including the narrow splits.
    function surface(from,to,at,size,ink,ramp=false,tunnel=false){
      const lo=Math.max(from,start),hi=Math.min(to,end);
      if(hi<=lo)return;
      function sample(z){
        const out=project(z,at(z));
        out.r*=size/half;
        return out;
      }
      let a=sample(lo);
      for(let k=Math.floor(lo*4)+1;k<=Math.ceil(hi*4);k++){
        const z=Math.min(k/4,hi),b=sample(z);
        stripe(a,b,-1,1,'#071936');stripe(a,b,-1,1,ink+'42');
        for(const s of [-1,1]){
          stripe(a,b,.74*s,s,ink+'44');
          stripe(a,b,.9*s,.99*s,ink);
          stripe(a,b,.946*s,.98*s,'#eeffff');
          if(k%2===0)stripe(a,b,.76*s,.84*s,ink);
        }
        a=b;
      }
      const spacing=ramp?.21:.42;
      for(let z=to;z>=lo+.18;z-=spacing){
        if(z>hi)continue;
        const a=sample(z),b=sample(z-.11),d=sample(z-.17),m=sample(z-.06);
        for(const s of [-.63,.63])poly(c,ramp?'#eeffff':ink,a.x,a.y,b.x+s*b.r,b.y,d.x+s*d.r,d.y,m.x,m.y);
      }
      if(tunnel)for(let z=from;z<=hi;z+=2){
        if(z<lo)continue;
        const t=sample(z);
        objects.push({z,draw(){
          c.save();c.strokeStyle=ink;c.lineWidth=t.r*.09;
          c.beginPath();c.arc(t.x,t.y,t.r*1.21,Math.PI,2*Math.PI);c.stroke();
          c.strokeStyle='#fff4ff';c.lineWidth=t.r*.027;c.stroke();c.restore();
        }});
      }
    }
    for(const path of f.paths||[]){
      const {kind,start:k,xs}=path;
      surface(k,k+xs.length-1,z=>center(xs,z-k),path.half||.17,colors[kind]||colors.split,false,kind==='gravity');
    }
    for(const z of f.ramps||[])surface(z-.93,z,laneAt,half,'#34edff',true);
    if(cut>=0&&p-cut<3){
      const amount=clamp(1-(p-cut)/3,0,1);
      c.save();c.globalAlpha=amount;
      c.fillStyle=gradient(c,h*.78,h*.22,'#ff394000','#ff273abb');
      c.fillRect(0,h*.78,w,h*.22);
      const edge=rows[0];
      for(let j=-14;j<14;j++){
        const u=edge.x+j/14*edge.r,v=edge.y;
        const drop=(.5+.5*Math.sin(time*11+j*32))*.11;
        const d=edge.r/14;
        poly(c,'#ff602c',u,v,u+d,v,u+d,v+edge.r*drop,u,v+d);
        poly(c,'#ffdeb4',u,v,u+d,v,u,v-d*.7);
      }
      c.restore();
    }
    for(const z of f.gates){
      if(z<p-.16||z>end)continue;
      const {x:cx,y,r}=project(z),radius=reach*r/half;
      // Chevron pads extend backwards from the exact scoring plane.
      for(let d=.08;d<.64;d+=.185){
        if(z-d-.18<start)continue;
        const a=project(z-d),b=project(z-d-.1),v=project(z-d-.16);
        for(const s of [-.46,.46])poly(c,'#ffa131ca',a.x,a.y,b.x+s*b.r,b.y,v.x+s*v.r,v.y,b.x,b.y);
      }
      objects.push({z,draw(){
        c.save();
        c.globalAlpha=clamp((z-p+.16)*6,0,1);
        c.translate(cx,y-radius*.83);
        c.rotate(time*.64);
        for(const [size,weight,ink] of [[1,.38,'#ff9d262b'],[1,.17,'#633248'],[1,.125,'#ff9321'],[1,.047,'#fff8bf'],[1.145,.028,'#ffdb74']]){
          if(size>1)c.setLineDash([radius*.32,radius*.28]);
          c.strokeStyle=ink;c.lineWidth=radius*weight;
          c.beginPath();c.arc(0,0,radius*size,0,Math.PI*2);c.stroke();
        }
        c.restore();
      }});
    }
    const dt=time-lastTime;
    if(dt>0&&dt<.25)steer+=(clamp((x-lastX)/dt,-1,1)-steer)*(1-Math.exp(-dt*11));
    else steer=0;
    lastTime=time;lastX=x;
    function car(i,z){
      const a=players[i],own=i===side;
      if(a.ghost)return;
      const t=project(z,own?x:a.x);
      const size=t.r*.545;
      if(t.x<-size||t.x>w+size)return;
      const danger=own?off:a.off;
      const thrust=own?boost:a.nitro>0?1:a.boost||0;
      if(!cars.has(a.color))cars.set(a.color,body(a.color));
      c.save();
      if(!own)c.globalAlpha=.78*clamp((z-p+.34)/.25,0,1)*clamp(Math.abs(a.x-x)*5+Math.abs(z-p)*2,.14,1);
      c.translate(t.x,t.y);
      c.scale(size,size);
      const rise=Math.min((a.air||0)*.32,h*.27/size),slide=a.slide||0;
      c.fillStyle=rise>0?'#02001255':'#02001299';
      c.beginPath();c.ellipse(0,-.045,.5+rise*.08,.104,0,0,Math.PI*2);c.fill();
      if(a.draft>.05){
        c.save();c.globalAlpha*=a.draft;
        for(const s of [-1,1])for(let j=0;j<4;j++){
          const d=(time*1.8+j*.25)%1;
          poly(c,'#8afaffcb',s*(.47+d*.45),d*1.6-1.16,s*(.41+d*.45),d*1.6-1.21,s*(.55+d*.45),d*1.6-.91);
        }
        c.restore();
      }
      if(!rise&&!reduced&&(Math.abs(slide)>.13||a.landed>.4||danger)){
        c.save();
        const heat=Math.max(Math.abs(slide),danger?.94:0,a.landed||0);
        const opacity=c.globalAlpha;
        for(let j=0;j<(own?24:8);j++){
          const d=(j*.677+time*1.8)%1,sign=j%2?1:-1;
          const u=sign*(.4+.35*d)-slide*d*.72,v=d*(.46+.26*Math.sin(j*7));
          c.globalAlpha=opacity*heat*(1-d);
          c.fillStyle='#caf1ff44';c.beginPath();c.arc(u,v-.1,d*.23+.03,0,Math.PI*2);c.fill();
          poly(c,j%3?'#ff9f28':'#fff8b7',u,v,u+.09*sign,v-.06,u+.02*sign,v+.016);
        }
        c.restore();
      }
      const glow=gradient(c,-.11,.45,'#ff173691','#ff304600');
      for(const s of [-1,1])poly(c,glow,.26*s,-.12,.42*s,-.12,.54*s,.35,.31*s,.35);
      c.translate(0,-rise*(reduced?.42:1));
      if(!reduced){
        if(a.roll){
          c.translate(0,-.245);c.rotate(a.roll*Math.PI*2);c.translate(0,.245);
        }
        const yaw=(own?steer*.18:0)+slide*.43;
        c.transform(1,yaw*.19,-yaw,1,0,0);
        if(a.landed>.65)c.scale(1,1-(a.landed-.65)*.34);
      }
      if(danger&&!reduced)c.rotate(.08*Math.sin(14*time+i));
      c.drawImage(cars.get(a.color),-.575,-.642,1.15,.69);
      const length=(.23+.72*thrust)*(1+.12*Math.sin(42*time));
      for(const s of [-1,1]){
        c.save();c.scale(s,1);
        const jet=gradient(c,-.1,length,danger?'#ffeb86':'#c9ffff',danger?'#f72719ac':'#06baffb3','#008dff00');
        poly(c,jet,.105,-.097,.221,-.097,.35,length,.158,length);
        poly(c,'#edffffe0',.12,-.095,.21,-.095,.2,length*.4);
        c.restore();
      }
      c.restore();
    }
    let ghost=0;
    players.forEach((a,i)=>{
      if(i===architect||i===side)return;
      // Live stages are pace-locked. Stagger ghosts just as the GPU view
      // does so the driver can still see which line the others are taking.
      const z=finish?a.progress:p+.55+.43*ghost++;
      if(z>=start&&z<=end)objects.push({z,draw:()=>car(i,z)});
    });
    objects.sort((a,b)=>b.z-a.z);
    for(const obj of objects)obj.draw();
    if(side!==architect&&players[side])car(side,p);
    if(boost&&!reduced){
      c.globalAlpha=boost*.57;
      for(let i=0;i<36;i++){
        const angle=2.4*i,d=.34+(i*.72+time*1.7)%.44;
        const u=Math.cos(angle)*w,v=Math.sin(angle)*h;
        poly(c,i%3?(f.perfect?'#ffb830':'#71f6ff'):'#fff7d9',w*.5+d*u,horizon+d*v,
          w*.5+(d+.14)*u,horizon+(d+.14)*v,
          w*.5+(d+.14)*u-v*.003,horizon+(d+.14)*v+u*.003);
      }
      c.globalAlpha=1;
    }
    if(off){
      c.fillStyle=gradient(c,h*.7,h*.3,'#ff200000','#ff143668');c.fillRect(0,h*.7,w,h*.3);
    }
  }
  return {render,dispose(){disposed=true;cars.clear();c.clearRect(0,0,canvas.width,canvas.height)}};
}
