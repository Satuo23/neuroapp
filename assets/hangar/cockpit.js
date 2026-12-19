// A practice flight has its own clock and no link to saved sessions.
import { ships, engines } from "../modules/fleet.js";
import { settings } from "../modules/data.js";
import { accent, unlock } from "../modules/sound.js";

const TAU=Math.PI*2, clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
const gateCount=12, interval=3;
const point=(i,phase)=>[.229*Math.sin(phase+i*1.94), .151*Math.sin(phase*.6+i*2.47)];
function gradient(g,colors) {
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function flare(c,x,y,r,color) {
  c.fillStyle=gradient(c.createRadialGradient(x,y,0,x,y,r),[color,color.slice(0,7)+"27",color.slice(0,7)+"00"]);
  c.fillRect(x-r,y-r,2*r,2*r);
}
function arc(c,x,y,r,line,color,a=0,b=TAU) {
  c.strokeStyle=color;c.lineWidth=line;
  c.beginPath();c.arc(x,y,r,a,b);c.stroke();
}
function polygon(c,coords,fill) {
  c.beginPath();
  for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
  c.closePath();c.fillStyle=fill;c.fill();
}
function random(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function layer(w,h,scale) {
  const canvas=document.createElement("canvas");
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  const c=canvas.getContext("2d");
  c.scale(scale,scale);return c;
}
// The sky and cockpit use cached depth layers. Live objects between them are
// projected each frame, so the cost of the clouds and instruments is fixed.
function makeSky(w,h,dpr,omega) {
  const c=layer(w,h,dpr), rand=random(9123), r=Math.min(w*.73,h*.66);
  c.fillStyle=gradient(c.createLinearGradient(0,0,w*.7,h),["#030819","#142658","#020918","#251941"]);c.fillRect(0,0,w,h);
  c.save();c.globalCompositeOperation="lighter";
  for(let i=0;i<290;i++){
    const x=rand()*w, y=h*(.9-x/w*.76+(rand()-.5)*.32);
    c.globalAlpha=.04+rand()*.13;
    flare(c,x,y,r*(rand()*.23+.02),i%5?"#506aea":"#ff6499");
  }
  c.restore();
  for(let i=0;i<1150;i++){
    const x=rand()*w,y=rand()*h,s=rand()**5*1.35+.23;
    c.fillStyle=i%3?"#d0edffbd":"#89a7ddad";c.fillRect(x,y,s,s);
    if(i%21===0)flare(c,x,y,s*9,"#99dfff9c");
  }
  if(omega){
    const a=Math.min(w,h)*.215;
    c.translate(w*.635,h*.37);c.rotate(-.31);
    flare(c,0,0,a*3.8,"#bd60ff");
    // Fine bands of luminous dust, bent up behind the dark limb.
    c.globalCompositeOperation="lighter";
    for(let i=0;i<130;i++){
      const v=i/130, size=a*(1+v*.52);
      c.lineWidth=.5+rand()*1.3;c.globalAlpha=(1-v)**2*(.05+rand()*.3);
      c.strokeStyle=i%4?"#ff9758":"#b897ff";
      c.beginPath();c.moveTo(-w,0);
      c.bezierCurveTo(-a*.7,0,-size*1.45,-size,0,-size);
      c.bezierCurveTo(size*1.45,-size,a*.7,0,w,0);c.stroke();
    }
    c.globalCompositeOperation="source-over";c.globalAlpha=1;
    c.fillStyle="#020312";c.beginPath();c.arc(0,0,a,0,TAU);c.fill();
    c.shadowBlur=15;c.shadowColor="#ff8752";arc(c,0,0,a,2,"#ffefc7");c.shadowBlur=0;
    c.globalCompositeOperation="lighter";
    c.scale(1,.115);
    for(let i=0;i<170;i++){
      c.globalAlpha=(1-i/170)*(.15+rand()*.7);
      arc(c,0,0,a*(1.18+i*.015),1.9,i%6?"#e9754e":"#b16dff",0,Math.PI);
    }
    c.globalAlpha=1;
    flare(c,-a*1.04,0,a*2.4,"#ffc986");
    return c.canvas;
  }
  // The ringed planet is illuminated on the upper left, with a night side
  // and a narrow scattering band around the limb.
  c.save();c.translate(w*.88,h*.83);c.rotate(-.33);
  flare(c,0,0,r*1.65,"#509bff");
  function rings(a,b) {
    c.save();c.scale(1,.21);
    for(let i=0;i<80;i++) {
      if(i>51&&i<59)continue;
      c.globalAlpha=.16+rand()*.39;
      arc(c,0,0,r*(1.12+i*.009),r*.009,i%3?"#847bb3":"#d6b0af",a,b);
    }
    c.restore();
  }
  rings(Math.PI,TAU);
  c.shadowColor="#55d2ff";c.shadowBlur=22;
  arc(c,0,0,r,3,"#a9f4ff");c.shadowBlur=0;
  c.save();c.beginPath();c.arc(0,0,r,0,TAU);c.clip();
  c.fillStyle=gradient(c.createLinearGradient(0,-r,0,r),["#f5cc98","#b07497","#424298","#172957"]);c.fillRect(-r,-r,2*r,2*r);
  c.scale(1,.22);
  for(let i=0;i<580;i++){
    const y=rand()*r*9-4.5*r;
    c.globalAlpha=rand()*.32;c.fillStyle=["#0d1a45","#514686","#e6c8ef","#cf6939","#f69782"][i%5];
    c.beginPath();c.ellipse(0,y,r*1.7,rand()*r*.21,.005,Math.PI,TAU);c.fill();
  }
  c.globalAlpha=1;c.scale(1,1/.22);
  c.fillStyle=gradient(c.createRadialGradient(-r*.86,-r*.65,0,-r*.86,-r*.65,r*1.58),["#fffada8d","#eab1cf08","#0e2355c9","#020920f9","#000416"]);
  c.fillRect(-r,-r,2*r,2*r);
  c.fillStyle=gradient(c.createRadialGradient(0,0,.86*r,0,0,r),["#60ccff00","#5f99ec22","#adffff9c"]);
  c.fillRect(-r,-r,2*r,2*r);
  c.restore();rings(0,Math.PI);c.restore();
  const sun=[w*.215,h*.29];
  c.globalCompositeOperation="lighter";
  flare(c,...sun,r*.46,"#fc894b9a");flare(c,...sun,r*.114,"#ffcb66");
  c.translate(...sun);c.scale(1,.019);flare(c,0,0,r*.52,"#ffca8de2");
  return c.canvas;
}
function makeConsole(w,h,dpr,color,levels) {
  const c=layer(w,h,dpr),rand=random(667);
  c.fillStyle=gradient(c.createRadialGradient(w/2,h*.46,0,w/2,h*.46,Math.max(w,h)*.6),["#03071600","#03071600","#020615b2"]);
  c.fillRect(0,0,w,h);
  c.fillStyle=gradient(c.createLinearGradient(0,0,0,h*.23),["#040813","#02060f68","#02060f00"]);c.fillRect(0,0,w,h*.23);
  for(const hand of [-1,1]) {
    c.save();c.translate(hand===1?0:w,0);c.scale(hand,1);
    const frame=gradient(c.createLinearGradient(0,0,w*.14,0),["#050911","#293449","#0a1523","#192a40","#050c17"]);
    polygon(c,[0,0,w*.255,0,w*.191,h*.067,w*.142,h*.075,0,h*.535],frame);
    polygon(c,[0,h*.41,w*.109,h*.092,w*.09,h*.102,0,h*.309],"#030916");
    polygon(c,[0,h*.461,w*.122,h*.087,w*.124,h*.094,0,h*.474],"#85e4ff91");
    for(let i=0;i<7;i++) {
      const x=w*(.083-i*.011),y=h*(.117+i*.035);
      c.fillStyle=i>2?color:"#8ce6ff";c.fillRect(x,y,3,5);
      flare(c,x,y,12,color+"72");
    }
    const dash=gradient(c.createLinearGradient(0,h*.63,0,h),["#8390a4","#203451","#061322","#030815","#010611"]);
    polygon(c,[0,h*.62,w*.115,h*.764,w*.264,h*.814,w*.35,h*.811,w*.405,h*.766,w*.502,h*.766,w*.502,h,0,h],dash);
    polygon(c,[0,h*.66,w*.129,h*.795,w*.269,h*.827,w*.329,h*.827,w*.385,h*.798,w*.394,h*.811,w*.33,h*.865,w*.127,h*.875,0,h*.742],"#050b18");
    polygon(c,[0,h*.68,w*.128,h*.797,w*.276,h*.838,w*.127,h*.807],color);
    polygon(c,[0,h*.755,w*.107,h*.865,w*.139,h,w*.125,h,0,h*.831],"#1b273a");
    c.fillStyle="#000a14";c.fillRect(w*.397,h*.795,w*.105,h*.07);
    const colors=["#ffb562","#6ef4cf","#66ccff","#bf9aff","#ff8186","#f5e477"];
    for(let i=0;i<3;i++){
      const n=hand===1?i:5-i;
      for(let j=0;j<3;j++){
        c.fillStyle=levels[n]>j?colors[n]:"#284159";
        c.fillRect(w*(.406+i*.032),h*(.842-.015*j),w*.024,h*.009);
      }
    }
    if(w>=790) {
      c.save();c.translate(w*.137,h*.856);c.transform(1,.09,.37,1,0,0);
      c.fillStyle="#001121";c.fillRect(0,0,w*.125,h*.107);
      for(let i=1;i<30;i++) {
        const t=(.01+.043*rand()+Math.sin(i*.3)*.017)*h;
        c.fillStyle=i%6===0?"#ffb16f":color;c.fillRect(w*.004*i,.084*h-t,w*.0025,t);
      }
      c.restore();
    }
    c.restore();
  }
  c.fillStyle=gradient(c.createLinearGradient(0,h*.844,0,h),["#02071200","#020712f0"]);
  c.fillRect(0,h*.844,w,h*.156);
  return c.canvas;
}
function portal(c,x,y,r,phase,lit,primary){
  c.save();c.translate(x,y);c.rotate(phase);c.scale(r,r);
  const tint=lit?"#78ffbe":"#67e9ff";
  c.globalAlpha=primary?1:.47;
  if(primary){
    c.shadowBlur=19;c.shadowColor=tint;arc(c,0,0,1,.06,tint);c.shadowBlur=0;
    arc(c,0,0,1,.16,"#0d1e36");
    c.fillStyle=gradient(c.createRadialGradient(0,0,.33,0,0,1),["#0020481c",tint+"15",tint+"5b"]);
    c.beginPath();c.arc(0,0,1,0,TAU);c.fill();
  }
  arc(c,0,0,1,.045,tint);arc(c,0,0,.91,.018,"#ffffff");
  for(let i=0;i<12;i++){
    c.rotate(TAU/12);
    arc(c,0,0,1.08,.11,"#13253b",0,.48);
    arc(c,0,0,1.096,.036,i%3?tint:"#ffc069",.04,.45);
    if(i%3===0){
      polygon(c,[1,-.068,1.19,-.1,1.26,0,1.19,.1,1,.068],"#463744");
      polygon(c,[.75,0,1.048,-.066,1.048,.066],"#ffe3a2");
      flare(c,1.15,0,.22,"#ffb743");
    }
  }
  c.restore();
}

export function openCockpit({ship=0,engine=0,levels=[],unlocked=false,reduced=false,onClose}={}) {
  const omega=ship===6&&unlocked;
  const shipName=omega?"Omega":(ships[ship]||ships[0]).name;
  const color=omega?"#d3a1ff":(engines[engine]||engines[0]).color;
  const reduce=!!reduced||window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const drift=omega&&!reduce;
  const dialog=document.createElement("dialog");
  dialog.className="hflight";
  dialog.setAttribute("aria-label",shipName+" test flight");
  dialog.innerHTML=`
    <canvas tabindex="0" aria-label="Steering. Tap a bright gate or use arrow keys to guide the white reticle. Press P to pause."></canvas>
    <div class="hf-nav">
      <div><small class="hf-label">Test flight</small><strong>${shipName}</strong></div>
      <div class="hf-controls"><button type="button" class="hf-pause" hidden>Pause</button>
      <button type="button" class="hf-close" aria-label="Exit cockpit">×</button></div>
    </div>
    <div class="hf-call" hidden></div>
    <div class="hf-stats" hidden>
      <span>Gate<b></b></span><span>Cleared<b></b></span><span>Time left<b></b></span>
    </div>
    <div class="hf-overlay">
      <section class="hf-brief" aria-live="polite">
        <span class="hf-label">12 gates · 36 seconds · Practice</span>
        <h2>${omega?"Eclipse Run":"Orbital slalom"}</h2>
        <p>Tap each bright gate or steer with the arrow keys. ${drift?"From gate 5, follow the drifting ring until it settles.":"Stay inside until the outer ring runs out."}</p>
        <div class="hf-controls"><button type="button" class="hf-primary" autofocus>Launch flight</button>
        <button type="button" class="hf-back">Back to Hangar</button></div>
      </section>
    </div>`;
  const origin=document.activeElement;
  document.body.append(dialog);
  const $=selector=>dialog.querySelector(selector);
  const canvas=$("canvas"), c=canvas.getContext("2d"),hud=$(".hf-stats"),message=$(".hf-call"),
    prompt=$(".hf-overlay"),action=$(".hf-primary"),pause=$(".hf-pause");
  const stats=hud.querySelectorAll("b"), held=new Set();
  const controller=new AbortController();
  const listen=(element,type,fn)=>element.addEventListener(type,fn,{signal:controller.signal});
  let running=false,disposed=false,ended=false,raf=0,last=0;
  let sky,dash,w,h,dpr,span=0,t=0,passed=0,score=0,streak=0,best=0,lastClear=false;
  let x=0,y=0,goalX=0,goalY=0,phase=-.72,drag=null;
  const rand=random(672);
  const stars=Array.from({length:415},()=>[rand()*2-1,rand()*2-1,rand(),rand()]);
  function dispose(){
    if(disposed)return;
    disposed=true;running=false;
    cancelAnimationFrame(raf);controller.abort();observer?.disconnect();
    if(dialog.open)dialog.close();
    dialog.remove();sky=dash=null;canvas.width=canvas.height=1;
    if(origin?.isConnected)origin.focus({preventScroll:true});
    onClose?.();
  }
  function size(){
    if(disposed||!c)return;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const scale=Math.min(2,devicePixelRatio||1,Math.sqrt(2300000/(width*height)));
    if(w===width&&h===height&&dpr===scale)return;
    w=width;h=height;dpr=scale;
    span=Math.min(w,h);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    sky=makeSky(w,h,dpr,omega);dash=makeConsole(w,h,dpr,color,levels);
    c.setTransform(dpr,0,0,dpr,0,0);draw();
  }
  function target(){
    const [u,v]=point(passed,phase);
    if(!drift||passed<4)return [u,v];
    // A stable final 0.75 seconds makes the same target fair for tap and keyboard.
    const k=Math.sin(Math.PI*clamp((t/interval-passed)/.75,0,1));
    return [u-.12*Math.sign(u)*k,v-.075*Math.sign(v)*k];
  }
  function distance(){
    const [u,v]=target();
    return Math.hypot((x-u)*w,(y-v)*h);
  }
  const radius=()=>Math.max(24,.092*span);
  function draw(){
    if(!span)return;
    const cx=w/2,cy=.45*h,now=reduce?0:t, progress=clamp(t/interval-passed,0,1);
    const sx=reduce?0:x,sy=reduce?0:y;
    c.drawImage(sky,-w*(.04+sx*.1),-h*(.04+sy*.1),w*1.08,h*1.08);
    c.lineWidth=1;
    // Project a volume of dust into the canopy. Distant points drift slowly,
    // while close ones turn into streaks and return to the far plane.
    for(const [u,v,d,k] of stars){
      const depth=1-(d+now*.23)%1+.035;
      const dx=(u*.57-sx*.095)*w/depth,dy=(v*.57-sy*.095)*h/depth;
      if(Math.abs(dx)>w*.53||Math.abs(dy)>h*.6)continue;
      c.beginPath();c.moveTo(cx+dx,cy+dy);
      c.lineTo(cx+dx*(1+.015/depth),cy+dy*(1+.015/depth));
      c.strokeStyle=k>.84?"#fff3c8ae":"#b3eeff98";c.stroke();
    }
    const [u,v]=target(), gx=cx+w*u,gy=cy+h*v;
    const aligned=distance()<=radius();
    // Each solid ring arrives at the beacon after three seconds.
    if(!reduce){
      for(let ahead=3;ahead>0;ahead--){
        if(passed+ahead>=gateCount)continue;
        const [fx,fy]=point(passed+ahead,phase),z=1+(ahead-progress)*1.55;
        portal(c,cx+w*fx/z,cy+h*fy/z,radius()*.54/z,-now*.4,false,false);
      }
      if(passed&&progress<.24){
        const [px,py]=point(passed-1,phase),z=1-progress/.24;
        c.save();c.globalAlpha=z;
        arc(c,cx+w*px/z,cy+h*py/z,radius()/z,.016*span/z,lastClear?"#86ffe4":"#ffbf72");
        c.restore();
      }
      c.save();c.setLineDash([4,5]);arc(c,gx,gy,radius(),1,"#ffffffa0");c.restore();
    }
    const R=radius();
    portal(c,gx,gy,reduce?R:R/(1+(1-progress)*.85),now*.57,aligned,true);
    arc(c,gx,gy,R+13,3,"#142236b3");
    arc(c,gx,gy,R+13,3,aligned?"#72ffb7":"#ffcb73",-TAU*.25,TAU*(.75-progress));
    const px=cx+w*x,py=cy+h*y;
    if(!aligned){
      c.save();c.setLineDash([2,7]);c.beginPath();c.moveTo(px,py);c.lineTo(gx,gy);
      c.lineWidth=2;c.strokeStyle="#d8f7ffaa";c.stroke();c.restore();
    }
    c.save();c.translate(px,py);c.shadowColor="#061127";c.shadowBlur=5;
    arc(c,0,0,10,2.6,"#fff");
    for(let i=0;i<4;i++){c.rotate(TAU/4);c.fillStyle="white";c.fillRect(-1.3,8,2.6,11);}
    c.fillRect(-2,-2,4,4);c.restore();
    c.drawImage(dash,0,0,w,h);
    const flash=passed>0&&progress<.24;
    const label=flash?(lastClear?"GATE CLEARED":"MISSED GATE"):aligned?"ALIGNED":"STEER INTO GATE";
    if(message.textContent!==label){
      message.textContent=label;message.toggleAttribute("data-miss",flash&&!lastClear);
      message.toggleAttribute("data-lock",flash?lastClear:aligned);
    }
    const values=[Math.min(gateCount,passed+1)+"/"+gateCount,String(score),Math.ceil(gateCount*interval-t)+"s"];
    stats.forEach((node,i)=>{if(node.textContent!==values[i])node.textContent=values[i];});
  }
  function stop(finished){
    running=false;ended=finished;held.clear();drag=null;cancelAnimationFrame(raf);
    pause.hidden=hud.hidden=message.hidden=true;prompt.hidden=false;
    $(".hf-brief .hf-label").textContent=finished?(omega?"Eclipse Run complete":"Docking complete"):"Test flight · Paused";
    $(".hf-brief h2").textContent=finished?score+" of 12 gates cleared":"Holding position";
    $(".hf-brief p").textContent=finished?
      "Best streak · "+best+(best===1?" gate. ":" gates. ")+"This practice flight leaves your training records unchanged.":
      "Gate "+(passed+1)+" of 12 · "+score+" cleared. Tap the gate or steer with the arrow keys.";
    action.textContent=finished?"Fly again":"Resume";action.focus();
  }
  function frame(time){
    if(!running||disposed)return;
    const dt=Math.min(.1,Math.max(0,(time-last)/1000));last=time;
    const dx=Number(held.has("ArrowRight"))-Number(held.has("ArrowLeft"));
    const dy=Number(held.has("ArrowDown"))-Number(held.has("ArrowUp"));
    if(dx)goalX=clamp(goalX+dx*dt*.56,-.31,.31);
    if(dy)goalY=clamp(goalY+dy*dt*.41,-.21,.21);
    const steer=reduce?1:1-Math.exp(-dt*23);
    x+=(goalX-x)*steer;y+=(goalY-y)*steer;
    t+=dt;
    if(t>=(passed+1)*interval){
      lastClear=distance()<=radius();
      if(lastClear){score++;streak++;best=Math.max(best,streak);}else streak=0;
      passed++;
      if(settings.effects)accent(passed===gateCount?"finish":lastClear?"hit":"miss",x);
      if(passed===gateCount){stop(true);return;}
    }
    draw();raf=requestAnimationFrame(frame);
  }
  function launch(){
    if(running||disposed||!c)return;
    if(ended){
      t=passed=score=streak=best=x=y=goalX=goalY=0;
      phase=Math.random()*TAU;ended=false;
    }
    if(settings.effects&&settings.volume)void unlock();
    prompt.hidden=true;pause.hidden=hud.hidden=message.hidden=false;
    canvas.focus({preventScroll:true});running=true;
    last=performance.now();raf=requestAnimationFrame(frame);
  }
  function steer(e){
    if(!running||drag!==e.pointerId||!span)return;
    const rect=canvas.getBoundingClientRect();
    goalX=clamp((e.clientX-rect.left)/w-.5,-.31,.31);
    goalY=clamp((e.clientY-rect.top)/h-.45,-.21,.21);
  }
  listen(canvas,"pointerdown",e=>{
    if(!running||drag!==null||e.button!==0)return;
    drag=e.pointerId;canvas.setPointerCapture(drag);steer(e);
  });
  listen(canvas,"pointermove",steer);
  for(const type of ["pointerup","pointercancel","lostpointercapture"]){
    listen(canvas,type,e=>{if(e.pointerId===drag)drag=null;});
  }
  listen(dialog,"keydown",e=>{
    if(e.key==="Escape"){e.preventDefault();e.stopPropagation();dispose();return;}
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key.toLowerCase()==="p"&&!e.repeat){
      if(running)stop(false);else if(!ended&&c)launch();return;
    }
    if(!running||!e.key.startsWith("Arrow"))return;
    e.preventDefault();held.add(e.key);
    if(!e.repeat){
      goalX=clamp(goalX+.028*((e.key==="ArrowRight")-(e.key==="ArrowLeft")),-.31,.31);
      goalY=clamp(goalY+.023*((e.key==="ArrowDown")-(e.key==="ArrowUp")),-.21,.21);
    }
  });
  listen(dialog,"keyup",e=>held.delete(e.key));
  listen(dialog,"cancel",e=>{e.preventDefault();dispose();});
  listen(dialog,"close",dispose);
  listen(action,"click",launch);listen(pause,"click",()=>stop(false));
  listen($(".hf-back"),"click",dispose);listen($(".hf-close"),"click",dispose);
  listen(document,"visibilitychange",()=>{if(document.hidden&&running)stop(false);});
  listen(window,"blur",()=>{if(running)stop(false);});
  listen(window,"hashchange",dispose);listen(window,"pagehide",dispose);
  const observer=typeof ResizeObserver==="function"?new ResizeObserver(size):null;
  dialog.showModal();
  if(c){
    size();if(observer)observer.observe(canvas);else listen(window,"resize",size);
  }else{
    action.hidden=true;$(".hf-brief p").textContent="This flight needs a browser with canvas support.";
    $(".hf-back").focus();
  }
  return dispose;
}
