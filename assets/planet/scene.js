// One view and one input model drive both the GPU and the software globe.
const rad=Math.PI/180, clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
const delta=(a,b)=>((a-b+180)%360+360)%360-180;
const texture=async name=>{
  const img=new Image();
  img.src=new URL(name,import.meta.url).href;
  await img.decode();
  return img;
};
export function project(lon,lat,centre,tilt,distance,radius,cx,cy,altitude=0){
  const a=(lon-centre)*rad,b=lat*rad,t=tilt*rad;
  const x=Math.sin(a)*Math.cos(b),y=Math.sin(b),z=Math.cos(a)*Math.cos(b);
  const depth=z*Math.cos(t)+y*Math.sin(t);
  const factor=radius*Math.sqrt(distance*distance-1)/(distance/(1+altitude)-depth);
  return {x:cx+factor*x,y:cy-factor*(Math.cos(t)*y-Math.sin(t)*z),visible:depth>1/distance+.01};
}
const sunlight=(time,light)=>{
  const angle=1.38+time*.018;
  const [x,y,z]=[ [Math.sin(angle),.46,Math.cos(angle)],[.45,.55,1],[.33,.22,-.87] ][light];
  const norm=Math.hypot(x,y,z);
  return {x:x/norm,y:y/norm,z:z/norm};
};
export function scene(root,options){
  const {signal,reduced,loadout,choose,onMap,announce}=options;
  const frame=root.querySelector(".np-view"),input=frame.querySelector(".np-drag");
  const pins=[...frame.querySelectorAll("[data-pin]")],overlay=frame.querySelector(".np-signal");
  let {regions,selected}=options;
  let paused=reduced,light=0,time=0,lon=0,lat=6,zoom=1.0,target=null,idle=0;
  let w=0,h=0,previous=0,visible=true,handle=0,arrival=-1,focus=false;
  let renderer,canvas,images,soft=false,aborted=false,ready=false;
  const on=(el,name,fn,extra={})=>el.addEventListener(name,fn,{signal,...extra});
  const active=()=>!signal.aborted&&visible&&!document.hidden&&!aborted;
  const start=()=>{if(active()&&!handle&&renderer)handle=requestAnimationFrame(tick)};
  const controls=key=>root.querySelector('[data-action-np="'+key+'"]');
  function size(){
    w=frame.clientWidth;h=frame.clientHeight;start();
  }
  function draw(){
    if(!w||!h)return;
    // Tilt over the horizon on approach. Shift the lens by the projected
    // offset of the target so the same place stays under the controls.
    const approach=clamp((zoom-1.13)/1.6,0,1);
    const near=approach*approach*(3-2*approach);
    const distance=4-2.7*near, pitch=Math.min(lat+89,17.5*near);
    const tilt=lat-pitch, radius=Math.min(w*.394,h*.396)*zoom;
    const offset=radius*Math.sqrt(distance*distance-1)*Math.sin(pitch*rad)/(distance-Math.cos(pitch*rad));
    const cx=w/2,cy=h*(.5+.095*near)+offset;
    frame.classList.toggle("np-near",zoom>1.7);
    // In close view the callout follows the spire rather than obscuring it.
    const markers=regions.map((r,i)=>project(r.lon,r.lat,lon,tilt,distance,radius,cx,cy,
      selected===i?near*(.034+r.level*.010):0));
    const orbitTime=2.39+time*.158;
    const oz=1.26*.898*Math.sin(orbitTime),ox=1.26*Math.cos(orbitTime),oy=-.5544*Math.sin(orbitTime);
    const p=radius*Math.sqrt(distance*distance-1)/(distance-oz);
    const orbiter={x:cx+p*(ox*Math.cos(.28)-oy*Math.sin(.28)),y:cy-p*(ox*Math.sin(.28)+oy*Math.cos(.28)),
      size:p*.36,visible:oz>1/distance||Math.hypot(ox,oy)*p>radius};
    const burst=arrival>=0?clamp((time-arrival)/3,0,1):0;
    if(burst>=1)arrival=-1;
    const state={time,interacting:!!pointers.size,motion:!paused,w,h,cx,cy,radius,lon,lat:tilt,markers,distance,orbitTime,orbiter,
      sun:sunlight(time,light),selected,arrival:burst};
    renderer.render(state);
    const occupied=[];
    for(const i of [selected,...pins.map((_,i)=>i).filter(i=>i!==selected)]){
      const m=markers[i],pin=pins[i];
      const hidden=!m.visible||m.x<21||m.x>w-21||m.y<19||m.y>h-20||
        occupied.some(other=>Math.hypot(m.x-other.x,m.y-other.y)<37);
      if(pin.hidden!==hidden)pin.hidden=hidden;
      pin.classList.toggle("np-under",m.y<65);
      pin.style.setProperty("--shift",(clamp(m.x,48,w-48)-m.x).toFixed(1)+"px");
      if(!hidden){
        occupied.push(m);
        pin.style.transform=`translate3d(${m.x.toFixed(1)}px,${m.y.toFixed(1)}px,0) translate(-50%,-50%)`;
      }
    }
    overlay.hidden=!(burst>0&&burst<.68&&markers[selected].visible);
    if(!overlay.hidden){
      const t=Math.min(1,burst/.68), dest=markers[selected];
      overlay.style.opacity=String(Math.min(1,t*8,(1-t)*8));
      overlay.style.transform=`translate3d(${cx*.12*(1-t)+dest.x*t}px,${cy*.2*(1-t)+t*dest.y-h*.15*Math.sin(Math.PI*t)}px,0)`;
    }
    if(!ready){ready=true;root.classList.add("np-ready")}
  }
  function tick(now){
    handle=0;
    if(!active()||!renderer)return;
    const dt=previous?Math.min(.08,(now-previous)*.001):.016;
    previous=now;
    if(!paused)time+=dt;
    if(target){
      const k=paused?1:1-Math.exp(-dt*6.5);
      lon+=delta(target.lon,lon)*k;lat+=(target.lat-lat)*k;zoom+=(target.zoom-zoom)*k;
      if(Math.abs(delta(target.lon,lon))+Math.abs(target.lat-lat)+Math.abs(target.zoom-zoom)*40<.055){
        ({lon,lat,zoom}=target);target=null;
      }
    }else if(!paused&&!pointers.size&&time>idle&&!focus)lon=(lon+dt*1.45)%360;
    try{draw()}catch{recover();return}
    if(!paused||target)start();
  }
  function centre(i,close=false,celebrate=false){
    selected=i;
    const r=regions[i];
    focus=close;
    target={lon:r.lon,lat:r.lat,zoom:close?2.73:1.10};
    idle=time+12;
    if(celebrate&&!paused)arrival=time;
    start();
  }
  function home(){
    target={lon:0,lat:6,zoom:1};
    focus=false;idle=time+5;start();
  }
  function scale(value,animate=false){
    const z=clamp(value,.72,3.05);
    focus=z>1.18;idle=time+8;
    if(animate)target={lon:target?.lon??lon,lat:target?.lat??lat,zoom:z};
    else {target=null;zoom=z}
    start();
  }
  function move(dx,dy){
    target=null;lon-=dx;lat=clamp(lat+dy,-86,86);
    idle=time+10;start();
  }
  function action(key){
    if(key==="home")home();
    if(key==="in")scale((target?.zoom||zoom)*1.4,true);
    if(key==="out"){
      const z=target?.zoom||zoom;
      if(z<=.73){onMap();return}
      scale(z/1.4,true);
    }
    if(key==="light"){
      light=(light+1)%3;
      const label=["Day and night cycle","Daylight","Night sky"][light];
      controls("light").querySelector("span").textContent=["Cycle","Day","Night"][light];
      controls("light").setAttribute("aria-label",label+". Change lighting");
      announce(label);start();
    }
    if(key==="pause"){
      paused=!paused;syncPause();start();
    }
  }
  function syncPause(){
    root.classList.toggle("np-still",paused);
    controls("pause").setAttribute("aria-pressed",String(paused));
    controls("pause").setAttribute("aria-label",paused?"Resume motion":"Pause motion");
    controls("pause").title=paused?"Resume motion":"Pause motion";
  }
  syncPause();
  const pointers=new Map();
  let pinch=0,initialZoom=1;
  function span(){
    const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);
  }
  on(input,"pointerdown",e=>{
    if(e.button!==0||pointers.size===2)return;
    input.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pointers.size===2){pinch=Math.max(1,span());initialZoom=zoom}
  });
  on(input,"pointermove",e=>{
    const from=pointers.get(e.pointerId);if(!from)return;
    const cur={x:e.clientX,y:e.clientY};pointers.set(e.pointerId,cur);
    if(pointers.size===2){scale(initialZoom*span()/pinch);return}
    const factor=139/Math.max(120,Math.min(w,h)*zoom);
    move((cur.x-from.x)*factor,(cur.y-from.y)*factor);
  });
  for(const k of ["pointerup","pointercancel","lostpointercapture"])on(input,k,e=>{pointers.delete(e.pointerId);start()});
  on(input,"wheel",e=>{
    if(e.ctrlKey||e.shiftKey||e.altKey||Math.abs(e.deltaY)<1)return;
    if(zoom<=.721&&e.deltaY>0||zoom>=3.049&&e.deltaY<0)return;
    e.preventDefault();scale(zoom*Math.exp(-clamp(e.deltaY,-140,140)*.0025));
  },{passive:false});
  on(input,"keydown",e=>{
    const arrows={ArrowLeft:[10,0],ArrowRight:[-10,0],ArrowDown:[0,-10],ArrowUp:[0,10]};
    const key={Home:"home","+":"in","=":"in","-":"out"," ":"pause"}[e.key];
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(arrows[e.key])move(...arrows[e.key]);else if(key)action(key);else return;
    e.preventDefault();
  });
  on(input,"dblclick",()=>{if(zoom>1.4)home();else centre(selected,true)});
  on(document,"visibilitychange",start);
  const resize=new ResizeObserver(size);resize.observe(frame);
  const observer=new IntersectionObserver(([v])=>{visible=v.isIntersecting;start()});observer.observe(frame);
  signal.addEventListener("abort",()=>{
    cancelAnimationFrame(handle);resize.disconnect();observer.disconnect();
    renderer?.dispose();renderer=null;
  },{once:true});
  function replaceCanvas(){
    const node=document.createElement("canvas");
    node.className="np-canvas";node.setAttribute("aria-hidden","true");
    frame.querySelector("canvas")?.remove();frame.prepend(node);canvas=node;
  }
  function failed(){
    if(signal.aborted)return;
    aborted=true;root.classList.add("np-unavailable");
    root.querySelector(".np-loading").textContent="Reconnect to load the planet. Your regions and star map are available below.";
    for(const pin of pins)pin.hidden=true;
    renderer?.dispose();renderer=null;
  }
  async function recover(){
    if(signal.aborted||soft){failed();return}
    soft=true;
    renderer?.dispose();renderer=null;
    try{
      const [{makeSoftware},shipImage]=await Promise.all([import("./software.js"),texture("../hangar/hull-"+loadout.ship+".webp").catch(()=>null)]);
      if(signal.aborted)return;
      replaceCanvas();renderer=makeSoftware(canvas,{...options,...images,regions,shipImage});
      start();
    }catch{failed()}
  }
  async function prepare(){
    try{
      const [terrain,weather,relief]=await Promise.all(["terrain.webp","weather.webp","relief.webp"].map(texture));
      if(signal.aborted)return;
      images={terrain,weather,relief};
    }catch{failed();return}
    try{
      if(!window.WebGLRenderingContext)return recover();
      const {makeSpace}=await import("./space.js");
      if(signal.aborted)return;
      replaceCanvas();
      renderer=makeSpace(canvas,{...options,...images,regions});
      on(canvas,"webglcontextlost",()=>{if(!soft)recover()});
      start();
    }catch{recover()}
  }
  if(selected>=4)lon=regions[selected].lon+14;
  if(options.arriving){
    const r=regions[selected];lon=r.lon-12;lat=r.lat+6;zoom=.79;
    centre(selected,true,true);
  }
  size();prepare();
  return {action,centre,setRegions(next){regions=next;renderer?.setRegions(next);start()}};
}
