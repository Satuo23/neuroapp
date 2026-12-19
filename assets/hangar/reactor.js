import { esc, games, historyLabel, settings } from "../modules/data.js";
import { canPlay } from "../modules/membership.js";
import { icon } from "../modules/icons.js";

const TAU = Math.PI * 2;
const windowSize = 30;
const pauseIcon = '<svg aria-hidden="true" width="17" height="17" viewBox="0 0 16 16" fill="currentColor"><rect x="3" y="2" width="3" height="12" rx="1"/><rect x="10" y="2" width="3" height="12" rx="1"/></svg>';
const nLinks = n => n.toLocaleString() + (n === 1 ? " link" : " links");
const period = new Intl.DateTimeFormat("en-AU", {day:"numeric",month:"short",year:"numeric"});
const reduced = () => settings.motion || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function reactorView({systems, entries}) {
  return `<div class="hnr-wrap"><section class="hnr-reactor" aria-label="Neural Reactor">
    <div class="hnr-space">
      <canvas aria-label="Training connections. Arrow keys rotate the model. Use the session controls to explore each link." role="img" tabindex="0"></canvas>
      <div class="hnr-badge">${icon("network",16)} <span data-hnr-label></span></div>
      <button type="button" data-hnr-motion></button>
      <div class="hnr-help"></div>
    </div>
    <div class="hnr-instruments">
      <div>
        <div class="hnr-cap">Training history · ${nLinks(entries.length)}</div>
        <h1>Neural Reactor</h1>
        <p>Each completed training run adds a link. Select a ship system to trace its history.</p>
      </div>
      <div class="hnr-grid" role="group" aria-label="Filter by ship system">
        ${systems.map((s,i)=>`<button type="button" style="--beam:${s.color}" data-hnr-system="${i}" aria-pressed="false" aria-label="${esc(s.name)}, ${nLinks(s.count)}">
          <i></i>${esc(s.name)}<b>${s.count.toLocaleString()}</b></button>`).join("")}
      </div>
      <div class="hnr-readout">
        <div class="hnr-controls">
          <button type="button" data-hnr-all>All systems</button>
          <span data-hnr-index></span>
          <button type="button" data-hnr-step="-1" aria-label="Previous session">${icon("chev",17)}</button>
          <button type="button" data-hnr-step="1" aria-label="Next session">${icon("chev",17)}</button>
        </div>
        <input type="range" min="1" aria-label="Select a training session" step="1">
        <div class="hnr-details" role="status" aria-atomic="true"></div>
        <a class="hnr-start"></a>
      </div>
    </div>
  </section></div>`;
}

function showEntry(entry, system, hasHistory) {
  if (!entry) return `<div class="hnr-cap">${esc(system.name)} · Level ${system.level}</div>
    <h2>${hasHistory ? "No links yet" : "Light your first link"}</h2>
    <p>Finish a training run to connect this system. Practice and assessments stay separate.</p>`;
  const {run} = entry;
  const score = globalThis.NeuroforgeProgress.grade(run);
  const day = new Date(globalThis.NeuroforgeProgress.sessionDay(run) + "T12:00:00");
  const date = period.format(Number.isNaN(day.getTime()) ? new Date(run.date) : day);
  return `<div class="hnr-cap">${esc(system.name)} · ${date}</div>
    <h2>${esc(historyLabel(run))}</h2>
    <p>${score == null ? "Completed" : Math.round(score) + "% mastery score"}${run.ghostId ? " · Ghost race" : ""} · ${nLinks(system.count)} in ${esc(system.name)}</p>`;
}

// A steady, seeded particle field keeps the same filaments between visits.
function randomSeeded(seed) {
  return () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
}
function glow(color) {
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = 96;
  const ctx = sheet.getContext("2d");
  const gradient = ctx.createRadialGradient(48,48,0,48,48,48);
  for (const [stop,alpha] of [[0,"ff"],[.08,"bb"],[.19,"6b"],[.42,"29"],[.7,"0c"],[1,"00"]])
    gradient.addColorStop(stop, color+alpha);
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,96,96);
  return sheet;
}

function interpolate(a,b,t) {
  return a.map((v,i) => v + (b[i] - v)*t);
}
function direction(i, radius, angle, depth) {
  const az = i * TAU/6 - .26 + angle;
  const r = radius * Math.cos(depth);
  return [Math.cos(az)*r, Math.sin(az)*r, Math.sin(depth)*radius];
}

// Each colour grows in a distinct sector. The six branching clouds curve
// around the nucleus before splitting into synapses at the outer shell.
function makeField() {
  const rand = randomSeeded(8158);
  const points = [], paths = [], stars = [];
  function point(p, size) {
    const item = {p,size,x:0,y:0,z:0};
    points.push(item);
    return item;
  }
  function connect(a,b,system,weight) {
    const path = [a];
    const twist = [rand()-.5,rand()-.5,rand()-.5];
    const span = Math.hypot(...a.p.map((v,i)=>v-b.p[i]));
    for (let n=1;n<5;n++) {
      const p = interpolate(a.p,b.p,n/5);
      path.push(point(p.map((v,i)=>v+span*(twist[i]*.51 + (rand()-.5)*.13)*Math.sin(Math.PI*n/5)),0));
    }
    path.push(b);
    paths.push({path,system,weight,phase:rand()});
  }
  for (let i=0; i<6; i++) {
    let previous;
    for (let arm=0;arm<9;arm++) {
      const depth = (arm/8-.5)*2.65;
      const angle = rand()*.65-.4;
      const root = point(direction(i,.14,angle-.95,depth),0);
      const stem = point(direction(i,.46+rand()*.16,angle-.34,depth+.16),1.4);
      connect(root,stem,i,1.2);
      for (let branch=0;branch<3;branch++) {
        const shift = angle+(branch-1)*.25;
        const dip = depth+(rand()-.5)*.45;
        const tip=point(direction(i,.73+rand()*.24,shift,dip),1.05+rand()*.8);
        connect(stem,tip,i,.88);
        if (previous) connect(previous,tip,i,.44);
        previous=tip;
        for (let j=0;j<2;j++) {
          const end=point(direction(i, .89+rand()*.1,shift+rand()*.29,dip+(rand()-.5)*.52),.5+rand());
          connect(tip,end,i,.48);
        }
      }
    }
  }
  for (let j=0;j<700;j++) {
    const p=direction(j%6,.23+Math.pow(rand(),.38)*.85,rand(),Math.asin(rand()*2-1));
    point(p,.22+rand()*.75);
  }
  for (let j=0;j<620;j++) stars.push([rand(),rand(),rand()**3]);
  return {points,paths,stars};
}

// Static turbulent plasma texture. Draw it in two counter-rotating layers.
function plasma() {
  const tex = document.createElement("canvas");
  const N = tex.width = tex.height = 288;
  const ctx = tex.getContext("2d");
  const pix = ctx.createImageData(N,N);
  const {sin,cos,hypot,exp,atan2} = Math;
  for(let y=0;y<N;y++) for(let x=0;x<N;x++) {
    const u=x*2/N-1, v=y*2/N-1, r=hypot(u,v);
    if(r>.99) continue;
    const a=atan2(v,u);
    const phase=a*6 - r*20 + sin(a*4+r*12)*.8+cos(a*7-r*9)*.9;
    const edge = r+.019*sin(phase)+.014*sin(a*12+.3)+.008*cos(a*34+phase);
    const fire = .73*exp(-Math.abs(edge-.50)*27) + .32*exp(-Math.abs(edge-.65)*27) + .4*exp(-Math.abs(edge-.405)*19);
    const light = (1-r)*.18 + .5*exp(-r*r*33) + fire + (.5+.5*sin(phase*3))**3*exp(-((r-.5)**2)*26)*.32;
    const idx=(y*N+x)*4;
    pix.data[idx]=55+180*light;
    pix.data[idx+1]=154+152*light;
    pix.data[idx+2]=255;
    pix.data[idx+3]=255*light;
  }
  ctx.putImageData(pix,0,0);
  return tex;
}

function renderer(canvas,systems) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const {points,paths,stars}=makeField();
  const kernel=plasma();
  const beams=systems.map(s=>glow(s.color));
  const blue=glow("#3489ff"),white=glow("#c9ffff");
  const nodes=[];
  let w,h,r,dpr;
  function resize() {
    w=canvas.clientWidth;
    h=canvas.clientHeight;
    r=Math.max(1,Math.min(w*.405,(h-88)*.43));
    dpr=Math.min(2,globalThis.devicePixelRatio || 1);
    canvas.width=Math.round(w*dpr);
    canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,canvas.width/2,canvas.height/2);
  }
  function ring(size,opacity,col,width,from=0,to=TAU) {
    ctx.beginPath();
    ctx.arc(0,0,size,from,to);
    ctx.lineWidth=width;
    ctx.globalAlpha=opacity;
    ctx.strokeStyle=col;
    ctx.stroke();
  }
  function sprite(texture,x,y,size,alpha) {
    ctx.globalAlpha=alpha;
    ctx.drawImage(texture,x-size,y-size,size*2,size*2);
  }
  function draw(time,yaw,pitch,filter,current) {
    if (!w || !h) return;
    ctx.clearRect(-w/2,-h/2,w,h);
    ctx.globalCompositeOperation="lighter";
    const ca=Math.cos(yaw), sa=Math.sin(yaw), cb=Math.cos(pitch), sb=Math.sin(pitch);
    function project(p) {
      const [x,y,z]=p.p;
      const v=z*ca-x*sa;
      const depth=p.z=v*cb+y*sb;
      const scale=r*4.3/(4.3-depth);
      p.x=(x*ca+z*sa)*scale;
      p.y=(y*cb-v*sb)*scale;
    }
    const cold="#60beff";
    ctx.fillStyle="#bbddff";
    for(const [x,y,size] of stars) {
      ctx.globalAlpha=.12+size*.66;
      ctx.fillRect((x-.5)*w,(y-.5)*h,.45+size,.45+size);
    }
    // Fine engraved orbital shell, like the calibration rings on the hull.
    ring(r*1.08,.28,cold,.8);
    ring(r*1.19,.14,cold,.7);
    ctx.save();
    ctx.rotate(time*.025);
    ctx.setLineDash([1, r*1.16*TAU/180-1].map(n=>Math.max(n,.1)));
    ring(r*1.16,.32,cold,3);
    ctx.setLineDash([]);
    for(let j=0;j<6;j++){
      const a=j*TAU/6;
      ring(r*1.1,.32,systems[j].color,1.5,a,a+.39);
      ring(r*1.19,.69,"#cffaff",2.1,a+.2,a+.24);
    }
    ctx.restore();
    sprite(blue,0,0,r*1.8,.7);
    for(const pt of points) project(pt);
    // Split into rear and front layers so the nucleus occludes the far side.
    for(let layer=0;layer<2;layer++){
      if(layer) {
        ctx.save();
        ctx.globalCompositeOperation="source-over";
        ctx.fillStyle="#001a3a";
        ctx.globalAlpha=.78;
        ctx.beginPath();ctx.arc(0,0,r*.18,0,TAU);ctx.fill();
        ctx.globalCompositeOperation="lighter";
        const pulse=1+Math.sin(time*1.6)*.035;
        ctx.rotate(time*.19);
        sprite(kernel,0,0,r*.37*pulse,.84);
        ctx.rotate(-time*.42);
        sprite(kernel,0,0,r*.44,.51);
        sprite(white,0,0,r*.28,.74);
        sprite(blue,0,0,r*.85,.45);
        ctx.restore();
      }
      for (const edge of paths) {
        const {path,system,weight,phase} = edge;
        const end=path[5];
        if ((end.z>0)!==!!layer) continue;
        const lit=filter===system;
        const colorIndex=filter>=0 ? filter : system;
        const color=systems[colorIndex].color;
        const energy=filter>=0 ? lit ? .91 : .43 : systems[system].count ? .76 : .54;
        const bright=(.68+.31*end.z)*energy;
        ctx.globalAlpha=bright*.93;
        ctx.strokeStyle=color;
        ctx.lineWidth=weight*(lit?1.5:1);
        ctx.beginPath();
        ctx.moveTo(path[0].x,path[0].y);
        for (let n=1;n<6;n++) ctx.lineTo(path[n].x,path[n].y);
        ctx.stroke();
        if (weight>.75 || phase<.1) {
          sprite(beams[colorIndex],end.x,end.y,r*.135,bright*.47);
          if(phase<.5) {
            const pos = (time*(.35+phase*.4)+phase*10)%1*5, n=Math.floor(pos), t=pos-n;
            const x=path[n].x*(1-t)+path[n+1].x*t, y=path[n].y*(1-t)+path[n+1].y*t;
            sprite(beams[colorIndex],x,y,8,bright);
            ctx.fillStyle="#bfedff";ctx.fillRect(x-.75,y-.75,1.5,1.5);
          }
        }
      }
      ctx.fillStyle="#beeaff";
      for(const pt of points) {
        if(!pt.size || (pt.z>0)!==!!layer) continue;
        ctx.globalAlpha=(.55+pt.z*.32)*(filter<0?1:.68);
        const size=pt.size*(1+pt.z*.34);
        ctx.fillRect(pt.x-size/2,pt.y-size/2,size,size);
      }
    }
    // Only these bright, ringed stars are actual saved sessions.
    for (const node of nodes) project(node);
    nodes.sort((a,b)=>a.z-b.z || a.index-b.index);
    function drawNode(n,selected) {
      const {x,y,system,z}=n;
      const beam=systems[system].color;
      const radius=selected?7:4.6+z*1.2;
      ctx.save();ctx.translate(x,y);
      const brightness=selected?1:.76+.2*z;
      ctx.strokeStyle=beam;
      ctx.lineWidth=selected?1.4:.8;
      ctx.globalAlpha=selected ? .85 : .24;
      ctx.beginPath();
      ctx.moveTo(x*-.84,y*-.84);
      ctx.quadraticCurveTo(-x*.39-y*.2,-y*.39+x*.2,0,0);
      ctx.stroke();
      sprite(beams[system],0,0,radius*6,brightness);
      ctx.globalCompositeOperation="source-over";
      ctx.fillStyle="#040f22";
      ctx.globalAlpha=1;
      ctx.beginPath();ctx.arc(0,0,radius,0,TAU);ctx.fill();
      ring(radius,1,beam,1.8);
      ctx.fillStyle="#ffffff";
      ctx.beginPath();ctx.arc(0,0,radius*.56,0,TAU);ctx.fill();
      if(selected){
        ctx.rotate(time*.48);
        for(let j=0;j<4;j++) ring(13,1,"#fff",1.8,j*TAU/4,j*TAU/4+.93);
        ring(16.5,.56,beam,1);
      }
      ctx.restore();
    }
    const focus=nodes.find(n=>n.index===current);
    for(const n of nodes) if(n!==focus)drawNode(n,false);
    if(focus) drawNode(focus,true);
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation="source-over";
  }
  function load(entries,index) {
    nodes.length=0;
    const end=entries.length-Math.floor((entries.length-1-index)/windowSize)*windowSize;
    const start=Math.max(0,end-windowSize);
    // Reserve a spoke for each system. If most sessions are from the same
    // game, spill into the least populated spokes to keep them selectable.
    const tally=systems.map(()=>0);
    for(let i=end-1;i>=start;i--) {
      const system=entries[i].system;
      let spoke=system;
      for(let j=1;j<6;j++) {
        const other=(system+j*5)%6;
        if(tally[spoke]>tally[other]+1) spoke=other;
      }
      const k=tally[spoke]++;
      const angle = ((k*.618)%1-.5)*.8+.19;
      const depth = Math.sin(k*3.75)*1.06;
      nodes.push({index:i,system,p:direction(spoke,.90-.15*((k*.313)%1),angle,depth)});
    }
    return [start+1,end];
  }
  function hit(x,y) {
    let best=21, closest;
    for(const n of nodes){
      const dist=Math.hypot(n.x-x+w/2,n.y-y+h/2);
      if(dist<best){best=dist;closest=n.index;}
    }
    return closest;
  }
  return {draw,hit,load,resize};
}

export function connectReactor(container,{systems,entries}) {
  const root = container.querySelector(".hnr-reactor");
  const find = selector => root.querySelector(selector);
  const motion = find("[data-hnr-motion]");
  const range = find("input");
  const all = find("[data-hnr-all]");
  const canvas = find("canvas");
  const view = renderer(canvas,systems);
  const listeners = new AbortController();
  const listen = (el,type,fn) => el.addEventListener(type,fn,{signal:listeners.signal});
  let time=0, yaw=.06, pitch=-.21, drag=null;
  let running=!reduced(), frame=0, last=0, visible=true;
  let index=entries.length-1, filter=-1, runs=entries;
  function paint() {
    view?.draw(time,yaw,pitch,filter,index);
  }
  function tick(now) {
    if(!last) last=now;
    if(now-last>=31) {
      const dt=Math.min(64,now-last)*.001;
      last=now;
      time+=dt;
      if(!drag) yaw+=dt*.082;
      paint();
    }
    frame=requestAnimationFrame(tick);
  }
  function play() {
    if(frame) cancelAnimationFrame(frame);
    last=0;
    frame=0;
    motion.hidden=!view;
    if(!view) canvas.hidden=true;
    motion.innerHTML=running ? pauseIcon : icon("play",17);
    motion.title = running ? "Pause animation" : "Play animation";
    motion.setAttribute("aria-label",motion.title);
    if(view && running && visible && !document.hidden) frame=requestAnimationFrame(tick);
  }
  function select(i) {
    index=Math.min(runs.length-1,Math.max(i,0));
    const entry = runs[index];
    const sys = entry?.system ?? Math.max(filter,0);
    const system = systems[sys];
    const game = entry && canPlay(entry.game) ? entry.game : canPlay(system.game) ? system.game : system.games.find(canPlay);
    let badge="Preview";
    if(entry && view) {
      const [start,end]=view.load(runs,index);
      badge = runs.length>windowSize ? `Links ${start}–${end} of ${runs.length}` : nLinks(runs.length);
    } else if (!view) badge="Session log";
    else view.load([], -1);
    find("[data-hnr-label]").textContent = badge;
    find(".hnr-help").textContent = view ? (entry ? "Drag to rotate · Tap a ring to inspect" : "Drag to rotate · No saved links here yet") : "3D view unavailable · Browse sessions below";
    find(".hnr-details").innerHTML = showEntry(entry,system,entries.length);
    find(".hnr-readout").style.setProperty("--beam",system.color);
    const link=find(".hnr-start");
    link.href = game ? "#/exercise/"+game : "#/membership";
    link.innerHTML = (game ? "Play "+esc(games[game-1].name) : "View available plans") + icon("arrow",16);
    all.disabled=filter<0;
    find("[data-hnr-index]").textContent=entry ? `${index+1} / ${runs.length}` : "No links";
    for (const button of root.querySelectorAll("[data-hnr-step]")) {
      const next=index + Number(button.dataset.hnrStep);
      button.disabled=next<0 || next>=runs.length;
    }
    range.hidden = runs.length<2;
    range.max=String(Math.max(runs.length,1));
    range.value=String(index+1);
    paint();
  }
  function choose(i) {
    filter=i;
    for(const button of root.querySelectorAll("[data-hnr-system]")) {
      button.setAttribute("aria-pressed", String(Number(button.dataset.hnrSystem) === i));
    }
    runs = i<0 ? entries : entries.filter(e=>e.system===i);
    select(runs.length-1);
  }
  listen(root,"click",e=>{
    const button=e.target.closest("button");
    if(!button || button.disabled) return;
    if(button===motion){running=!running; play();}
    if(button===all) choose(-1);
    if(button.dataset.hnrSystem!==undefined) {
      const i=Number(button.dataset.hnrSystem);
      choose(filter===i ? -1 : i);
    }
    if(button.dataset.hnrStep) select(index+Number(button.dataset.hnrStep));
  });
  listen(range,"input",()=>select(Number(range.value)-1));
  if(view) {
    listen(canvas,"keydown",e=>{
      if(e.altKey || e.ctrlKey || e.metaKey) return;
      switch(e.key) {
        case "ArrowLeft": yaw-=.22; break;
        case "ArrowRight": yaw+=.22; break;
        case "ArrowUp": pitch=Math.min(1.5,pitch+.22); break;
        case "ArrowDown": pitch=Math.max(-1.5,pitch-.22); break;
        default: return;
      }
      e.preventDefault();
      paint();
    });
    listen(canvas,"pointerdown",e=>{
      if(!e.isPrimary || e.button!==0) return;
      drag={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId,moved:false};
      canvas.setPointerCapture(e.pointerId);
    });
    listen(canvas,"pointermove",e=>{
      if(!drag || drag.id!==e.pointerId) return;
      const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
      if(Math.hypot(dx,dy)<5 && !drag.moved) return;
      drag.moved=true;
      yaw=drag.yaw+dx*.011;
      pitch=Math.max(-1.5,Math.min(1.5,drag.pitch-dy*.009));
      paint();
    });
    listen(canvas,"pointerup",e=>{
      if(!drag || drag.id!==e.pointerId) return;
      if(!drag.moved){
        const rect=canvas.getBoundingClientRect();
        const picked=view.hit(e.clientX-rect.left,e.clientY-rect.top);
        if(picked!=null) select(picked);
      }
      drag=null;
    });
    listen(canvas,"lostpointercapture",()=>{drag=null;});
    listen(canvas,"pointercancel",()=>{drag=null;});
  }
  const resize = ()=>{view?.resize();paint();};
  const sizeObserver=globalThis.ResizeObserver && new ResizeObserver(resize);
  if(sizeObserver)sizeObserver.observe(canvas);
  else listen(window,"resize",resize);
  const observer=globalThis.IntersectionObserver && new IntersectionObserver(([item])=>{
    if(listeners.signal.aborted) return;
    visible=item.isIntersecting;
    play();
  });
  observer?.observe(canvas);
  listen(document,"visibilitychange",play);
  const preference=matchMedia("(prefers-reduced-motion: reduce)");
  if(preference.addEventListener) listen(preference,"change",()=>{
    if(preference.matches){ running=false; play(); }
  });
  view?.resize();
  select(index);
  play();
  return ()=>{
    listeners.abort();
    sizeObserver?.disconnect();
    observer?.disconnect();
    if(frame)cancelAnimationFrame(frame);
  };
}
