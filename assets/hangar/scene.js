import * as T from "./three.js";
import {buildShip} from "./ship.js";

// Radiance from the bay windows, ceiling strips, amber sun and dark floor.
// A small, locally generated environment lights the canopy as the ship turns.
function reflections() {
  const c=document.createElement("canvas");
  c.width=512;c.height=256;
  const d=c.getContext("2d");
  const sky=d.createLinearGradient(0,0,0,256);
  for(const [at,col] of [[0,"#779dcb"],[.33,"#435775"],[.45,"#97ceff"],[.5,"#13293c"],[.6,"#030918"],[1,"#172238"]])sky.addColorStop(at,col);
  d.fillStyle=sky;d.fillRect(0,0,512,256);
  for(let i=0;i<9;i++){
    d.fillStyle="#0e1525";d.fillRect(i*60,13,9,126);
    d.fillStyle=i===6?"#ffe1ab":"#d4efff";d.fillRect(i*60+11,57,44,8);
    d.fillStyle="#ffffff";d.fillRect(i*60+12,68,43,3);
    d.fillStyle="#78d0fe";d.fillRect(i*60+13,149,38,4);
  }
  d.fillStyle="#fff";d.fillRect(259,74,90,28);d.fillRect(20,12,312,20);
  const texture=new T.CanvasTexture(c);
  texture.mapping=T.EquirectangularReflectionMapping;
  texture.colorSpace=T.SRGBColorSpace;
  return texture;
}

export function studio(omega=false){
  const scene=new T.Scene();
  function light(col,power,x,y,z){
    const l=new T.DirectionalLight(col,power);
    l.position.set(x,y,z);scene.add(l);
  }
  scene.add(new T.HemisphereLight(0xc2dfff,0x536884,1.15));
  light(0xffefd7,2.5,5,9,3);
  light(omega?0xb278ff:0x7bd1ff,3.45,-4,3,-5);
  light(0xffc58c,2.1,3,.65,-4);
  light(0x79baff,.7,-3,1,3);
  return scene;
}
function freeHull(ship){
  ship?.traverse(obj=>{obj.geometry?.dispose();obj.material?.dispose()});
}
export function createBay(frame,initial,{reduced=false,signal}){
  const scene=studio(initial.ship===6), camera=new T.PerspectiveCamera(26,1,.1,80);
  let canvas,renderer,ship,clock=0,frameId=0,last=0,zoom=1,spin=false,paused=reduced,
    yaw=0,pitch=0,drag,visible=true,covered=false,soft=false,gone=false,w=1,h=1;
  const baseAngle=.79;
  let craftId=initial.ship,focus=-1;
  const reticle=frame.querySelector(".hd-reticle");
  const marker=new T.Vector3();
  const inView=()=>visible&&!covered&&!document.hidden&&!gone;
  const view=frame.querySelector(".hd-object");
  const input=frame.querySelector(".hd-input");
  const button=k=>frame.querySelector('[data-look="'+k+'"]');
  const pressed=(k,on)=>button(k).setAttribute("aria-pressed",String(on));
  function paint(){
    if(!renderer||!ship||gone)return;
    const angle=baseAngle+spinAngle-yaw+(paused||drag?0:.055*Math.sin(clock*.46));
    const elevation=.365+pitch;
    // Leave clearance for swept wings on tall phone screens and when viewing
    // the planform from overhead. The zoom control can opt into a closer crop.
    const span=[20.6,22.2,20.4,20.8,20.4,21.6,21.2][craftId];
    const distance=Math.max(12.15+Math.max(0,Math.abs(elevation)-.41)*6.5,span/camera.aspect)/zoom;
    camera.position.set(Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation)).multiplyScalar(distance);
    camera.lookAt(0,.18,0);
    ship.position.y=.025+.068*Math.sin(clock*1.55);
    ship.rotation.z=.012*Math.sin(clock*.73);
    ship.userData.tick(clock);
    renderer.render(scene,camera);
    if(focus>=0){
      marker.fromArray(ship.userData.mounts[focus]).applyMatrix4(ship.matrixWorld).project(camera);
      const x=(marker.x+1)*50, y=(1-marker.y)*50;
      reticle.hidden=x<3||x>97||y<5||y>95;
      reticle.style.left=x+"%";reticle.style.top=y+"%";
    }
    frame.classList.add("hd-ready");
  }
  let spinAngle=0;
  function animate(t){
    frameId=0;
    if(!inView()||!renderer||paused)return;
    const delta=t-last;
    if(delta>=1000/(soft?14:30)-1){
      last=t;
      const dt=Math.min(.1,delta/1000);clock+=dt;
      if(spin&&!drag)spinAngle+=dt*.42;
      paint();
    }
    start();
  }
  function start(){
    if(inView()&&!paused&&renderer&&!frameId)frameId=requestAnimationFrame(animate);
  }
  function fit(){
    w=Math.max(1,view.clientWidth);h=Math.max(1,view.clientHeight);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    const ratio=Math.min(devicePixelRatio||1,soft?1.4:2,Math.sqrt((soft?650000:1500000)/(w*h)));
    renderer?.setSize(Math.round(w*ratio),Math.round(h*ratio),false);
    paint();
  }
  function newCanvas(){
    canvas=document.createElement("canvas");
    canvas.setAttribute("aria-hidden","true");view.replaceChildren(canvas,reticle);
  }
  async function software(){
    if(gone||soft)return;
    soft=true;renderer?.dispose();renderer=null;
    const {createSoftware}=await import("./software.js");
    if(gone)return;
    newCanvas();renderer=createSoftware(T,canvas);
    fit();start();
  }
  function refreshMode(){
    frame.classList.toggle("hd-still",paused);
    pressed("rotate",spin);pressed("pause",paused);
    button("pause").setAttribute("aria-label",paused?"Resume motion":"Pause motion");
    button("pause").title=button("pause").getAttribute("aria-label");
    button("in").disabled=zoom>=1.65;button("out").disabled=zoom<=.74;
    paint();start();
  }
  function update(data){
    freeHull(ship);if(ship)scene.remove(ship);
    craftId=data.ship;
    ship=buildShip(T,data);ship.name="craft";scene.add(ship);
    paint();
  }
  const on=(node,name,fn)=>node.addEventListener(name,fn,{signal});
  function controls(action){
    if(action==="home"){yaw=pitch=spinAngle=0;zoom=1;spin=false}
    if(action==="in")zoom=Math.min(1.65,zoom+.15);
    if(action==="out")zoom=Math.max(.74,zoom-.15);
    if(action==="pause")paused=!paused;
    if(action==="rotate"){spin=!spin;if(spin)paused=false}
    refreshMode();
  }
  function rotate(x,y){
    yaw+=x;pitch=Math.max(-.63,Math.min(1.02,pitch+y));
    spin=false;pressed("rotate",false);paint();
  }
  on(input,"pointerdown",e=>{
    if(!e.isPrimary||e.button!==0)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    input.setPointerCapture(e.pointerId);
  });
  on(input,"pointermove",e=>{
    if(e.pointerId!==drag?.id)return;
    rotate((e.clientX-drag.x)*5/w,(e.clientY-drag.y)*2.6/h);
    drag.x=e.clientX;drag.y=e.clientY;
  });
  on(input,"lostpointercapture",()=>{drag=null});
  on(input,"keydown",e=>{
    const keys={ArrowUp:[0,.1],ArrowDown:[0,-.1],ArrowRight:[.18,0],ArrowLeft:[-.18,0]};
    if(Object.hasOwn(keys,e.key))rotate(...keys[e.key]);
    else if(["+","=","-","Home"].includes(e.key))controls(e.key==="-"?"out":e.key==="Home"?"home":"in");
    else return;
    e.preventDefault();
  });
  on(frame,"click",e=>{
    const action=e.target.closest("[data-look]")?.dataset.look;
    if(action)controls(action);
  });
  on(document,"visibilitychange",start);
  const resize=new ResizeObserver(fit);resize.observe(view);
  const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;start()});
  observer.observe(frame);
  function dispose(){
    gone=true;cancelAnimationFrame(frameId);
    resize.disconnect();observer.disconnect();freeHull(ship);
    scene.environment?.dispose();renderer?.dispose();
    if(!soft)renderer?.forceContextLoss?.();
  }
  signal.addEventListener("abort",dispose,{once:true});
  function fallback(){
    frame.classList.remove("hd-ready");
    software().catch(()=>{if(!gone)frame.classList.add("hd-unavailable")});
  }
  newCanvas();update(initial);
  try {
    const opts={alpha:true,antialias:true,powerPreference:"low-power"};
    const context=canvas.getContext("webgl2",opts);
    if(!context)fallback();
    else{
      renderer=new T.WebGLRenderer({...opts,canvas,context});
      renderer.toneMapping=T.ACESFilmicToneMapping;
      renderer.toneMappingExposure=1.03;
      scene.environment=reflections();
      on(canvas,"webglcontextlost",fallback);
      fit();
    }
  }catch{fallback()}
  refreshMode();
  function inspect(i){
    focus=i;
    reticle.hidden=i<0;
    controls("home");
    if(i>=0){
      const [azimuth,angle]=[[2.65,.47],[2.55,1.02],[.57,.67],[2.94,.96],[.75,-.52],[2.35,.58]][i];
      yaw=baseAngle-azimuth;pitch=angle-.365;zoom=1.06;refreshMode();
    }
  }
  return {update,inspect,cover(value){covered=value;start()}};
}
