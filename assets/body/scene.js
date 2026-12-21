import * as T from "../hangar/three.js";
import {pilot,plates} from "./robot.js";

const PI=Math.PI, clamp=x=>Math.max(0,Math.min(1,x));
function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
function paint(w,h,painter){
  const c=document.createElement("canvas");
  c.width=w;c.height=h;
  painter(c.getContext("2d"),w,h);
  const texture=new T.CanvasTexture(c);
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}
function sky(ctx,w,h){
  const rng=random(318), x=w*.46,y=h*.261,r=h*.236;
  const wash=ctx.createLinearGradient(0,0,0,h);
  for(const [at,c] of [[0,'#020925'],[.23,'#042664'],[.47,'#116edd'],[.61,'#80eaff'],[.85,'#072350'],[1,'#01061e']])wash.addColorStop(at,c);
  ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
  function circle(cx,cy,rad,col){
    ctx.fillStyle=col;ctx.beginPath();ctx.arc(cx,cy,rad,0,2*PI);ctx.fill();
  }
  for(let i=0;i<2100;i++){
    const a=rng()*w,b=rng()*.59*h;
    circle(a,b,rng()*rng()*1.5+.29,'rgba(200,239,255,'+(.25+rng()*.7)+')');
    if(i%39===0){
      ctx.fillStyle="#99ddff60";
      ctx.fillRect(a-.65,b-6,1.3,12);ctx.fillRect(a-4,b-.65,8,1.3);
    }
  }
  const halo=ctx.createRadialGradient(x,y,r,x,y,2.2*r);
  halo.addColorStop(0,"#92fdff");halo.addColorStop(.055,"#00bfffaf");halo.addColorStop(.3,"#008cff59");halo.addColorStop(1,"#006fff00");
  circle(x,y,2.2*r,halo);
  const moon=ctx.createRadialGradient(x-.27*r,y-.71*r,0,x,y,1.07*r);
  moon.addColorStop(0,"#f7ffff");moon.addColorStop(.54,"#97d8ff");moon.addColorStop(.93,"#56a9ee");moon.addColorStop(1,"#faffff");
  circle(x,y,r+2,'white');circle(x,y,r,moon);
  ctx.save();ctx.clip();
  for(let i=0;i<144;i++){
    const u=x+r*(rng()*2-1),v=y+r*(rng()*2-1);
    for(let j=0;j<32;j++)circle(u+r*(rng()-.5)*.31,v+r*(rng()-.5)*.27,1+r*rng()**4*.111,i%3===0?"#0658b315":"#ffffff24");
  }
  ctx.restore();
  // The far horizon and stars are a single texture behind the 3D towers.
  for(let layer=0;layer<3;layer++){
    for(let a=0;a<w;){
      const bw=7+rng()*(11+layer*10),top=h*(.62+.047*layer-.13*rng()-.066*rng()**6);
      ctx.fillStyle=['#2982cc','#145393','#0b285f'][layer];
      ctx.fillRect(a,top,bw,h);
      ctx.fillRect(a+bw*.28,top-12,bw*.43,14);
      if(rng()>.63)ctx.fillRect(a+bw*.5,top-45,1,42);
      for(let j=0;j<42;j++){
        ctx.fillStyle=rng()>.92?'#ffe3a7b0':'#98ddff85';
        ctx.fillRect(a+2+Math.floor((bw-4)*rng()/4)*4,top+4+Math.floor(34*rng())*6,2,3);
      }
      a+=bw+2;
    }
  }
}
function metal(){
  // Chromatic rim lighting on bevels, a cool sky and a warm street bounce.
  // The same lighting pass handles hard-surface panels and glow strips.
  return new T.ShaderMaterial({
    uniforms:{hit:{value:0}},
    vertexShader:`
    attribute vec3 tint;
    attribute float lamp;
    varying vec3 rgb;
    uniform float hit;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      vec3 n=normalize(normalMatrix*normal);
      vec3 eye=normalize(-v.xyz);
      float edge=pow(clamp(1.-dot(eye,n),0.,1.),2.);
      float key=max(dot(n,normalize(vec3(-.67,.86,.56))),0.);
      float shine=pow(max(0.,dot(reflect(-eye,n),normalize(vec3(-.56,.57,.67)))),16.);
      vec3 ink=tint*(vec3(.36,.41,.54)+key*vec3(.87,.79,.69)+vec3(.12,.19,.27)*max(n.x,0.));
      ink+=vec3(.35,.63,1.)*pow(max(0.,dot(n,normalize(vec3(.81,.49,-.2)))),4.);
      ink+=vec3(.1,.61,1.)*edge+vec3(.65,.68,.8)*shine;
      ink+=vec3(.71,.24,.04)*pow(max(0.,-n.y),3.)*.72;
      rgb=mix(ink,tint,lamp);
      rgb+=vec3(.85,.12,.025)*hit*(.275+edge);
      rgb=mix(rgb,vec3(.081,.397,.81),smoothstep(16.,54.,-v.z)*.94);
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader:`
    varying vec3 rgb;
    void main(){gl_FragColor=vec4(rgb,1.);}
    `
  });
}

function track(scene,material){
  const city=plates(scene,material), rng=random(785);
  for(const s of [-1,1]){
    for(let i=0;i<42;i++){
      const x=s*(5.4+rng()*14),z=-.84*i,t=rng()**2*7+1.8;
      const w=1.2+rng()*2,d=1.6+rng()*2;
      const c=i%5===2?0xff9a58:i%4===1?0x7292ff:0x2cdfff;
      city.box(x,t-11,z,w,22,d,0x081636,0,undefined,.94);
      city.box(x,t-.17,z,w*.67,.96,d*.71,0x142858,0,undefined,.97);
      city.box(x,t-.09,z,w+.01,.042,d+.01,c,0,undefined,1);
      city.box(x,t+.44,z,.06,1.37,.06,c,0,undefined,1);
      city.box(x-s*w*.5,t-3,z,.025,5.95,.062,c,0,undefined,1);
      for(let j=0;j<30;j++){
        const y=t-.36-((j/3)|0)*.58;
        if(rng()>.48)city.box(x+(j%3-1)*w*.255,y,z+d*.501,.151,.095,.025,c,0,undefined,1);
        if(rng()>.35)city.box(x-s*w*.501,y,z+(j%3-1)*d*.243,.025,.068,.25,c,0,undefined,1);
      }
    }
  }
  city.build();
  const road=plates(scene,material);
  for(let n=-10;n<4;n++){
    const z=n*2.48;
    road.box(0,-.283,z,6.54,.52,2.46,0x0a1833,.084,undefined,.83);
    for(const s of [-1,1]){
      const c=s>0?0x2deeef:0xff9a36;
      road.box(s*1.17,-.052,z,2.2,.08,2.29,0x193056,.035,undefined,.9);
      road.box(s*2.49,-.061,z,.15,.11,2.42,c,0,undefined,.92);
      road.box(s*2.66,-.016,z,.044,.04,2.4,0xc6eeff,0,undefined,1);
      road.box(s*.063,-.017,z,.04,.035,1.22,0x6693c9,0,undefined,.86);
      road.box(s*3.18,.153,z,.36,.5,2.37,0x14294d,.08,undefined,.91);
      road.box(s*3.18,.415,z,.17,.055,2.27,0x51deff,0,undefined,1);
      for(let j=-1;j<2;j++)road.box(s*2.907,.056,z+j*.41,.23,.13,.17,c,0,[0,s*.52,0],1);
    }
  }
  return road.build();
}

// Separate silhouettes keep the three simultaneous hazards readable.
// Position comes from the server beat rather than the client's frame rate.
function threats(scene,material,flare){
  function model(draw){
    const p=plates(scene,material);
    draw(p.box,p.disc);return p.build();
  }
  const drone=model((box,disc)=>{
    box(0,0,0,.74,.48,.5,0x131827,.11);
    disc(0,0,.27,.174,.09,0xff2644,'z',1);
    disc(0,0,.329,.094,.04,0xffabb0,'z',1);
    for(const s of [-1,1]){
      box(s*.39,.1,-.05,.26,.48,.44,0xfa4632,.067,[0,0,-s*.22]);
      box(s*.39,-.2,-.05,.152,.189,.19,0xfc5140,.05,undefined,1);
    }
  });
  flare(drone,0,0,.36,1.4,.74,0xff102d,.93);
  const ray=model((box)=>box(0,0,0,1,.066,.064,0xffce67,0,undefined,1));
  const missile=model((box,disc)=>{
    disc(0,0,0,.158,.87,0x8595b8,'x');
    disc(-.36,0,0,.165,.32,0xff3036,'x');
    disc(.448,0,0,.107,.22,0xffc465,'x',1);
    for(const s of [-1,1])box(.365,.14*s,0,.266,.27,.064,0xf7463b,.034,[0,0,-s*.49]);
  });
  flare(missile,.82,0,0,1.68,.55,0xff6512,1);
  const wall=model(box=>{
    box(0,0,0,.92,1.73,.279,0x43516b,.092);
    box(0,0,.141,.78,1.5,.08,0x0b142b,.045);
    for(let i=-2;i<=2;i++)box(0,.285*i,.198,.67,.13,.026,0xff6239,0,[0,0,.23],1);
    for(const s of [-1,1])box(.445*s,0,.139,.035,1.58,.044,0x99aacc);
  });
  const fog=[-1,1].map(s=>flare(scene,3*s,2.71,2,9,9,0x93e4ff,0));
  const origin=new T.Vector3(), delta=new T.Vector3(), axis=new T.Vector3(1,0,0);
  return (mech,live,cue,f,guard,punch,zap,scan,reduced)=>{
    const t=reduced ? .42:f;
    const hit=clamp((t-.59)*11);
    drone.visible=live&&cue[3]===1;
    drone.position.set(-1.95+.31*t,5.24+.27*Math.sin(PI*t*2),1.01);
    drone.rotation.z=.24*Math.cos(PI*t*2);
    ray.visible=drone.visible&&zap>.12;
    if(ray.visible){
      mech.head.localToWorld(origin.set(0,-.05,.82));
      delta.subVectors(drone.position,origin);
      ray.position.copy(origin).addScaledVector(delta,.5);
      ray.scale.x=delta.length();ray.quaternion.setFromUnitVectors(axis,delta.normalize());
    }
    for(const mist of fog)mist.material.opacity=live&&cue[3]===0 ? .51*(1-scan):0;
    wall.visible=live&&cue[2]===1;
    wall.position.set(-1.84,3.7,2.54-.63*t);
    wall.rotation.y=.28;
    if(punch>0){wall.rotation.z=-hit*1.5;wall.position.x-=hit*3;}
    else wall.rotation.z=0;
    missile.visible=live&&cue[2]===0;
    missile.position.set(2.74-1.71*t,4.24-1.02*t,1.39);
    missile.rotation.z=.54;
    if(guard>0){missile.position.x+=hit*2.8;missile.position.y+=hit*1.45;missile.rotation.z+=hit*PI;}
  };
}

function sparks(scene){
  const rng=random(932),n=40, positions=new T.BufferAttribute(new Float32Array(n*6),3);
  const jets=Array.from({length:n},()=>{
    const a=rng()*2*PI,s=1.3+rng()*2.3;
    return [Math.sin(a)*s,1.74+rng()*3,Math.cos(a)*s];
  });
  const g=new T.BufferGeometry();g.setAttribute("position",positions);
  const lines=new T.LineSegments(g,new T.LineBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  lines.frustumCulled=false;scene.add(lines);
  return (progress,seconds,damaged)=>{
    const i=Math.floor(progress)%2;
    lines.visible=seconds<.47;
    if(!lines.visible)return;
    lines.material.opacity=1-clamp(seconds/.47);
    lines.material.color.setHex(damaged?0xff4d1c:i?0x4afaff:0xffbf70);
    for(let j=0;j<n;j++){
      const [x,y,z]=jets[j];
      for(let k=0;k<2;k++){
        const t=Math.max(0,seconds-k*.049);
        positions.setXYZ(j*2+k,(i ? .56:-.56)+x*t,.034+Math.max(0,y*t-7.52*t*t),1+z*t);
      }
    }
    positions.needsUpdate=true;
  };
}

export function createScene(canvas,{reduced=false}={}){
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:"low-power"});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.15,90);
  const material=metal(), deck=track(scene,material);
  const stars=scene.background=paint(1800,900,sky);
  const glow=paint(128,128,(ctx,w,h)=>{
    const g=ctx.createRadialGradient(64,64,0,64,64,64);
    for(const [p,c] of [[0,"#ffffffff"],[.18,"#ffffff99"],[.53,"#ffffff29"],[1,"#ffffff00"]])g.addColorStop(p,c);
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  });
  function flare(parent,x,y,z,w,h,colour,opacity){
    const sprite=new T.Sprite(new T.SpriteMaterial({map:glow,color:colour,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}));
    sprite.position.set(x,y,z);sprite.scale.set(w,h,1);parent.add(sprite);return sprite;
  }
  const mech=pilot(scene,material,flare);
  const hazards=threats(scene,material,flare),step=sparks(scene);
  const footlights=mech.limbs.map((_,i)=>{
    const plane=new T.Mesh(new T.PlaneGeometry(3.45,3.45),new T.MeshBasicMaterial({map:glow,color:0x010316,depthWrite:false,transparent:true}));
    plane.rotation.x=-PI/2;scene.add(plane);
    const spark=flare(scene,0,0,0,2.48,.68,i?0xff7412:0x20eeff,.87);
    return {plane,spark};
  });
  const beam=flare(mech.head,0,-.08,.91,7,.48,0xff470c,.86);
  const field=new T.Mesh(new T.IcosahedronGeometry(1.13,1),new T.MeshBasicMaterial({
    color:0x5bffff,transparent:true,wireframe:true,depthWrite:false,blending:T.AdditiveBlending
  }));
  scene.add(field);
  const impact=flare(scene,0,0,0,3,3,0xff9015,0);
  const warning=plates(scene,material);
  warning.box(0,0,0,3.78,.065,.073,0xff5725,0,undefined,1);
  for(const s of [-1,1])warning.box(s*1.95,0,0,.14,.52,.26,0xff8723,.05,undefined,1);
  const barrier=warning.build();
  let width=0,height=0;
  function draw(g,now,side){
    if(!canvas.clientWidth||!canvas.clientHeight)return;
    if(width!==canvas.clientWidth||height!==canvas.clientHeight){
      width=canvas.clientWidth;height=canvas.clientHeight;
      const quality=Math.min(1.65,window.devicePixelRatio||1,Math.sqrt(730000/(width*height)));
      renderer.setSize(Math.round(width*quality),Math.round(height*quality),false);
      camera.aspect=width/height;camera.fov=36*Math.max(1,.79/camera.aspect);
      camera.updateProjectionMatrix();
      stars.repeat.set(Math.min(camera.aspect*.5,1),Math.min(1,2/camera.aspect));
      stars.offset.set(.46*(1-stars.repeat.x),.69*(1-stars.repeat.y));
    }
    const live=g?.phase==="play",ended=g?.phase==="end",ts=reduced?0:now/1000;
    const f=live?clamp((now-g.since)/(g.deadline-g.since)):0;
    const age=g?.last?(now-g.last.at)/1000:10;
    const hit=!reduced&&g?.last?.damage?clamp(1-age*1.68):0;
    const progress=live?g.beat+f:ended?g.beat+1:ts*1.18;
    const phase=reduced ? .28*PI:progress*PI;
    const pick=role=>live?g.picks[role]??(g.players.some(p=>p.role===role&&p.bot)?g.cue[role]:null):null;
    const amount=reduced ? .52:Math.sin(PI*clamp((f-.19)/.81));
    const punch=pick(2)===1?amount:0,guard=pick(2)===0?amount:0;
    const zap=pick(3)===1?amount:0,scan=pick(3)===0?amount:0;
    const lift=live&&pick(g.beat%2)===1?1:0;
    const fall=ended&&!g.won?(reduced?1:clamp(age*1.56)):0;
    mech.pose(phase,lift,hit,guard,punch,zap,scan*(reduced?-.54:Math.sin(PI*f*2)*.68),fall);
    if(ended && g.won && !reduced){
      const cheer=clamp(age*2.2);
      for(const {arm,glove} of mech.limbs){
        arm.rotation.x-=2.4*cheer;
        glove.rotation.x-=.46*cheer;
      }
    }
    hazards(mech,live,g?.cue,f,guard,punch,zap,scan,reduced);
    step(progress,reduced?10:live||ended?age:(progress%1)/1.18,hit>0);
    beam.material.opacity=zap*.98+scan*.43;
    beam.material.color.setHex(scan?0x28efff:0xff710c);
    field.visible=guard>0;
    if(field.visible){
      field.material.opacity=.78*guard;
      field.position.set(1.42,3.58,1.56);field.rotation.y=ts*.7;
    }
    impact.material.opacity=punch;
    if(punch)mech.limbs[1].glove.localToWorld(impact.position.set(0,-1.43,0));
    deck.position.z=reduced?0:-1.24*(progress%2);
    barrier.visible=live&&g.cue[g.beat%2]===1;
    barrier.position.set(0,.28,reduced ? 1.24 : 2.2-3.4*f);
    for(let i=0;i<2;i++){
      const {plane,spark}=footlights[i];
      mech.limbs[i].foot.getWorldPosition(plane.position);
      const planted=clamp(1.48-plane.position.y*1.6);
      plane.position.y=.012;plane.material.opacity=planted;
      spark.position.copy(plane.position);spark.position.z+=.96;spark.position.y=.06;
      spark.material.opacity=.93*planted;
    }
    material.uniforms.hit.value=hit;
    const yaw=-.217+.11*Math.sin(.57*ts)+.059*hit*Math.sin(ts*54);
    camera.position.set(11.88*Math.sin(yaw),3.48+.28*Math.sin(ts*.33),11.88*Math.cos(yaw));
    camera.lookAt(0,3.02-.57*fall,0);
    renderer.render(scene,camera);
  }
  function dispose(){
    const geometry=new Set(),materials=new Set();
    scene.traverse(o=>{if(o.geometry)geometry.add(o.geometry);if(o.material)materials.add(o.material);});
    for(const resource of [...geometry,...materials,glow,stars,renderer])resource.dispose();
  }
  return {draw,dispose};
}
