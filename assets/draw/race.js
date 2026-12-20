import * as T from "../hangar/three.js";
import {makeCar} from "./car.js";
import {asphalt,axis,hill,bank,lift,clamp,stride,scale,reflections} from "./race-track.js";
import {worlds} from "./worlds.js";
import {ribbons,skidSmoke} from "./race-fx.js";

function clear(root){
  const materials=new Set(),geometry=new Set();
  root.traverse(item=>{
    if(item.geometry)geometry.add(item.geometry);
    if(item.material)for(const m of [].concat(item.material))materials.add(m);
  });
  for(const m of materials)m.dispose();
  for(const g of geometry)g.dispose();
  root.removeFromParent();
}

function wake(){
  const plane=new T.PlaneGeometry(3.4,5.4);
  plane.rotateX(-Math.PI/2);plane.translate(0,.16,4.23);
  const material=new T.ShaderMaterial({
    uniforms:{heat:{value:0},gold:{value:0}},transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec2 v;
    void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform float heat,gold;
    void main(){
      float x=abs(v.x-.5),y=1.-v.y;
      float r=abs(x-.161-.019*y);
      float s=.43*exp(-r*16.)+.64*exp(-r*64.);
      vec3 flame=mix(vec3(.04,.71,1.),vec3(1.,.43,.045),gold);
      gl_FragColor=vec4(mix(flame,vec3(.95,1.,1.),exp(-r*90.)),heat*s*(1.-smoothstep(.04,1.,y)));
    }`
  });
  const mesh=new T.Mesh(plane,material);mesh.renderOrder=5;
  return mesh;
}
// A holographic recovery pad follows the pilot beyond the roadway. Its
// chevrons point back to the course even when the nearest bend is offscreen.
function recovery(scene){
  const geometry=new T.PlaneGeometry(7.2,6.6);
  geometry.rotateX(-Math.PI/2);
  const dir={value:1},clock={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{dir,clock},transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 v;
      void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float dir,clock;
      varying vec2 v;
      void main(){
        float radius=length(v*vec2(.59,.36));
        vec2 q=abs(fract(v*2.5)-.5);
        float grid=smoothstep(.425,.49,max(q.x,q.y));
        float a=(1.-smoothstep(.88,1.1,radius))*(.29+.28*grid);
        a+=.84*exp(-abs(radius-.92)*67.);
        vec3 color=vec3(1.,.095,.04);
        float x=v.x*dir;
        if(x>1.69&&x<3.1&&abs(v.y)<.71){
          float r=x+abs(v.y)*.69;
          float arrow=smoothstep(.23,.34,fract(r*2.65))*(1.-smoothstep(.7,.79,fract(r*2.65)));
          a+=arrow*(1.-smoothstep(3.,3.08,r))*(.77+.22*sin(x*4.-clock*8.));
          color+=vec3(.0,.39,.1);
        }
        gl_FragColor=vec4(color,min(a,1.));
      }`
  });
  const plane=new T.Mesh(geometry,material);
  plane.renderOrder=1;scene.add(plane);
  return (f,car,target,still)=>{
    plane.visible=f.off;
    if(!f.off)return;
    plane.position.copy(car.position);plane.position.y-=.08;
    dir.value=target>car.position.x?1:-1;
    clock.value=still?0:f.time;
  };
}
function particles(scene){
  const position=[],seed=[];
  let state=45;
  const rand=()=>((state=(state*1664525+1013904223)>>>0)/4294967296);
  for(let i=0;i<242;i++){
    const p=[rand(),rand(),rand(),i<50?0:i<118?1:i<194?2:3];
    for(let j=0;j<2;j++){position.push(j,0,0);seed.push(...p)}
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(position,3));
  geo.setAttribute("seed",new T.Float32BufferAttribute(seed,4));
  const uniforms={seconds:{value:0},power:{value:0},off:{value:0},gold:{value:0},tail:{value:new T.Vector3()},front:{value:new T.Vector3()}};
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
    vertexShader:`
      attribute vec4 seed;
      uniform vec3 front,tail;
      uniform float seconds,power,off,gold;
      varying vec4 tint;
      void main(){
        float s=position.x;
        float a=fract(seconds*(1.4+.7*seed.x)+seed.y);
        float side=step(.5,seed.z)*2.-1.;
        vec3 loc;
        if(seed.w<.5){
          loc=tail+vec3((.86+a*1.05*seed.y+.36*s)*side,.04+a*seed.x*1.4-a*a*.92,1.+a*2.3+s*.45);
          tint=vec4(1.,.29+.45*seed.x,.035,off*(1.-s*.74)*(1.-a));
        }else if(seed.w<1.5){
          float angle=6.283*seed.z;
          vec3 ray=vec3(cos(angle)*7.,sin(angle)*5.,-55.+64.*a);
          loc=tail+ray;loc.z-=s*(5.+seed.x*6.);
          tint=vec4(.54,.86,1.,(.03+power*.55)*(1.-s)*smoothstep(-51.,-3.,ray.z));
        }else if(seed.w<2.5){
          loc=front+vec3((seed.x-.5)*8.,.15+a*seed.z*3.2,.56+.51*seed.x+a*seed.y*4.+.65*s);
          tint=vec4(.31,1.,.97,(1.-s*.82)*(1.-a));
        }else{
          // Screen-edge streamers preserve the sightline through the next ring.
          float burst=fract(seed.x+seconds*1.85);
          float edge=.48+.73*burst-s*(.12+seed.y*.22);
          vec2 clip=vec2(edge*side,(seed.y-.48)*1.95*edge+.17);
          tint=vec4(1.,.54+.4*seed.z,.18,gold*(1.-s)*smoothstep(.48,.74,edge));
          gl_Position=vec4(clip,0.,1.);
          return;
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(loc,1.);
      }`,
    fragmentShader:`varying vec4 tint;void main(){gl_FragColor=tint;}`
  });
  const sparks=new T.LineSegments(geo,mat);
  sparks.frustumCulled=false;sparks.renderOrder=6;scene.add(sparks);
  return function update(f,tail,end){
    uniforms.tail.value.copy(tail);
    uniforms.seconds.value=f.time;
    uniforms.front.value.set(axis(f,end),hill(end,false),(f.progress-end)*stride);
    const car=f.players[f.side];
    uniforms.power.value=Math.max(f.boost||0,(car.draft||0)*.72);
    uniforms.off.value=f.off?1:Math.max(Math.abs(car.slide||0),car.landed>.71?.92:0);
    uniforms.gold.value=Math.max(f.gold,car.near||0);
  };
}
function vehicle(scene,color){
  const root=makeCar(T,color);
  // Opponents share the live course. A contact patch makes their distance
  // legible without a shadow map, including when several are side by side.
  const patch=new T.PlaneGeometry(3.6,6.8);patch.rotateX(-Math.PI/2);
  const opacity={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{opacity,paint:{value:new T.Color(color).convertLinearToSRGB()}},depthWrite:false,transparent:true,
    vertexShader:`varying vec2 v;
      void main(){v=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      uniform float opacity;
      uniform vec3 paint;
      varying vec2 v;
      void main(){
        vec2 q=max(abs(v)-vec2(.79,1.64),0.);
        float red=exp(-abs(abs(v.x)-.61)*6.-abs(v.y-1.95)*2.3);
        float ground=exp(-length(q)*4.3);
        float rim=exp(-abs(length(q)-.29)*6.)*.44;
        gl_FragColor=vec4(vec3(.98,.04,.14)*red+paint*rim,opacity*min(.94,ground+red+rim));
      }`
  });
  const shadow=new T.Mesh(patch,mat);
  shadow.position.y=.007;root.add(shadow);
  scene.add(root);
  return {root,color,steer:0,priorX:null,shadow,opacity,slide:0,air:0,roll:0,spring:0,speed:0};
}
function place(car,f,driver,p,x,boost,off,still,dt,alpha=1){
  const root=car.root;
  const relax=(from,to,hz)=>from+(to-from)*(1-Math.exp(-dt*hz));
  const steer=car.priorX==null||still?0:clamp((x-car.priorX)/(dt*1.94),-1,1);
  car.steer=relax(car.steer,steer,9);
  car.slide=relax(car.slide,still?0:driver.slide||0,17);
  const angle=car.steer*-.27-car.slide*.4;
  const speed=driver.speed||0;
  const acceleration=car.priorX===null||still?0:clamp(speed-car.speed,-1,1);
  car.speed=car.priorX===null?speed:relax(car.speed,speed,9);
  car.priorX=x;
  const height=lift(f,p,x*scale,still);
  const bounce=off&&!still?.14+.05*Math.sin(f.time*15):0;
  const airborne=driver.air||0;
  const oldAir=car.air;
  car.air=relax(car.air,airborne,23);
  // Interpolate the short way around zero across the landing packet.
  const turn=still?0:-(driver.roll||0);
  const remaining=turn-car.roll;
  car.roll=relax(car.roll,car.roll+remaining-Math.round(remaining),32);
  car.roll-=Math.round(car.roll);
  const barrel=car.roll*Math.PI*2;
  const rise=still?0:clamp((car.air-oldAir)/dt,-9,9)*.016;
  if(!still&&oldAir>.13&&car.air<=.13)car.spring=-.066;
  const heave=still?0:Math.sin(p*3.4)*.01+Math.sin(p*12.56)*.005;
  car.spring=relax(car.spring,heave,13);
  const ahead=(f.ramps||[]).find(k=>k>=p&&k-p<1);
  const wedge=ahead==null||off?0:p-ahead+1;
  // The root is between the contact patches. Offset it by the rotated
  // centre of mass so the chassis spins about its cabin, not the tyres.
  const mid=.51*Math.sin(barrel);
  root.position.set(x*scale+mid*Math.cos(angle),height+.05+bounce+car.air+
    .51*(1-Math.cos(barrel))+.29*wedge*wedge,(f.progress-p)*stride-mid*Math.sin(angle));
  const pitch=(hill(p+.24,still)-hill(p-.24,still))/(.48*stride);
  root.rotation.set(pitch+rise+.043*wedge,angle,bank(f,p,still)+barrel+bounce*.43,"YXZ");
  root.userData.update(still?0:f.time,boost,car.steer-car.slide,alpha,still?0:p*stride,
    car.spring,car.steer*.033+car.slide*.032,-acceleration*.022,reflections[f.world]);
  return angle;
}

export function makeRace(canvas,{reduced=false}={}){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"high-performance"});
  renderer.setClearColor(0x0,0);
  renderer.debug.onShaderError=()=>{throw Error("Racing effects unavailable")};
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(61,1,.09,286);
  const environment=worlds(T,scene),drawRoutes=ribbons(scene);
  const smoke=reduced?null:skidSmoke(scene);
  const updateDeck=asphalt(scene),updateFlares=reduced?null:particles(scene),recover=recovery(scene);
  const jet=wake(),cars=[];
  let width=0,height=0,previous=0,lastProgress=-1,disposed=false;
  let aheadX=0,afterburn=0,swerve=0,followX=0,airFollow=0;
  function render(frame){
    if(disposed)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(2,devicePixelRatio||1,Math.sqrt(1340000/(w*h)));
    const rw=Math.round(w*ratio),rh=Math.round(h*ratio);
    if(rw!==width||rh!==height){
      renderer.setSize(width=rw,height=rh,false);camera.aspect=w/h;
    }
    // Keep a short neutral runway under the driver when an architect is idle.
    const f={...frame,built:Math.min(frame.road.length-1,Math.max(Math.floor(frame.progress)+3,frame.built))};
    f.front=Math.max(f.progress+3.4,frame.built+.4);
    const p=f.progress,time=f.time,dt=clamp(time-previous,.001,.12);
    const wide=w/h,reset=lastProgress<0||lastProgress>p+1||Math.abs(p-lastProgress)>7;
    previous=time;lastProgress=p;
    const x=f.x*scale;
    const driver=f.side;
    for(let i=0;i<f.players.length;i++){
      if(cars[i]?.color===f.players[i].color)continue;
      if(cars[i]){jet.removeFromParent();clear(cars[i].root)}
      cars[i]=vehicle(scene,f.players[i].color);
    }
    for(let i=f.players.length;i<cars.length;i++)cars[i].root.visible=false;
    const me=cars[driver];me.root.visible=true;me.root.scale.setScalar(1);me.shadow.visible=false;
    if(reset)for(const car of cars){car.priorX=null;car.steer=car.slide=car.air=car.roll=car.spring=0}
    if(jet.parent!==me.root)me.root.add(jet);
    f.gold=reduced||f.off?0:clamp(f.perfect||0,0,1);
    jet.visible=!reduced&&!f.off&&(f.boost>0||f.gold>0);
    jet.material.uniforms.heat.value=Math.max(f.boost||0,f.gold);
    jet.material.uniforms.gold.value=f.gold;
    const pilot=f.players[driver];
    const angle=place(me,f,pilot,p,f.x,f.boost,f.off,reduced,dt);
    f.air=me.air;
    const local=Number.isFinite(f.laneX)?f.laneX*scale:axis(f,p);
    const next=axis(f,p+1.25),far=axis(f,p+2.8);
    recover(f,me.root,local,reduced);
    let ghost=0;
    for(let i=0;i<f.players.length;i++){
      if(i===driver)continue;
      const car=cars[i],v=f.players[i],r=car.root;
      if(i===f.architect||v.ghost){r.visible=false;continue}
      // Live sections run every driver at precisely the same distance.
      // Stagger the ghost cars a little for visibility until the actual race.
      const k=f.phase==="race"?v.progress:p+.55+.43*ghost++;
      const lane=f.phase==="race"?v.x:v.x+(axis(f,k)-local)/scale;
      const coverage=clamp((Math.hypot((k-p)*stride*.48,(lane-f.x)*scale)-1.45)/.96,0,1);
      r.visible=coverage>.07&&k>=p-.16&&k<=f.built+.01&&k-p<14;
      if(!r.visible)continue;
      r.scale.setScalar(.89);
      car.shadow.visible=!v.off&&!v.air&&car.air<.04;car.opacity.value=coverage;
      place(car,f,v,k,lane,v.nitro>0?1.05:v.boost||0,v.off,reduced,dt,coverage);
    }
    updateDeck(f,angle,reduced);
    environment(f,reduced);
    drawRoutes(f,reduced);
    smoke?.(f,me,angle,height);
    updateFlares?.(f,me.root.position,f.front);
    // Damp the camera separately from the car. Its horizontal placement keeps
    // the road in sight when a phone player has strayed well off an edge.
    const portrait=clamp((1.1-wide)*1.6,0,1);
    const distance=6.85+clamp((1.04-wide)*5.1,0,4.1)+clamp(Math.abs(x-local)-3.75,0,16)*.58;
    const correction=clamp((x-local)*.26,-distance*.24*wide,distance*.24*wide);
    // Sample two distances to anticipate an S-bend without swinging the
    // horizon around when a driver corrects their line.
    const aim=clamp((next-local)*.17+(far-local)*.075+(local-x)*.12,-1,1);
    const curve=clamp((far-next-(next-local)*1.24)*.22,-1,1);
    const impact=reduced?0:(f.off?.022*Math.sin(time*37):0)+Math.min(me.spring,0)*1.7;
    const energy=reduced||f.off?0:Math.min(1.24,(f.boost||0)+f.gold*.22+(pilot.draft||0)*.38);
    const damp=(from,to,rate)=>reset?to:from+(to-from)*(1-Math.exp(-dt*rate));
    aheadX=damp(aheadX,aim,6.3);
    swerve=damp(swerve,curve,5.5);
    afterburn=damp(afterburn,energy,7.5);
    followX=reduced?x:damp(followX,x,14);
    airFollow=damp(airFollow,me.air,13);
    const lag=clamp(followX-x,-.46,.46)*(1-.36*portrait);
    const tilt=reduced?0:clamp((hill(p+1.3,false)-hill(p,false))*.031,-.031,.031);
    const look=reduced?0:aheadX;
    const roll=reduced?0:angle*.043-swerve*.026-me.slide*.032;
    camera.fov=60+afterburn*6+portrait*2;
    const anchorY=lift(f,p,x,reduced)+airFollow*.71;
    camera.position.set(x-correction+lag,anchorY+.49+distance*.414+impact+portrait*.31,distance+airFollow*.25);
    camera.rotation.set(-.154+tilt-portrait*.028,-look*(.057+.027*portrait)+lag*.045,roll,"YXZ");
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }
  return {render,dispose(){
    if(disposed)return;
    disposed=true;clear(scene);renderer.dispose();renderer.forceContextLoss?.();
  }};
}
