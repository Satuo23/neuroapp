import {pathColor as hues,ribbon} from "./circuit.js";
// A Ghost Architect draws relative to the front of the pack. Resolve the
// stroke against the current lock on release, even during a long drag.
const tools=[
  ["shortcut","Shortcut",hues.shortcut,"M4 20 20 4M9 4h11v11"],
  ["boost","Boost",hues.boost,"m4 19 8-7 8 7M4 11l8-7 8 7"],
  ["alternative","Alt lane",hues.alternative,"M12 21V4m-5 5 5-5 5 5M12 19q9 0 9-10"],
  ["gravity","Gravity",hues.gravity,"M12 4a8 8 0 1 1-8 8 6 6 0 0 1 12 0 4 4 0 0 1-8 0 2 2 0 0 1 4 0"],
  ["bridge","Bridge",hues.bridge,"M3 20V7m18 0v13M3 9q9-12 18 0M3 16h18M8 6v10m8-10v10"]
];
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
export function ghostPanel(s,side){
  return `<section class="dd-play dd-ghost" aria-label="Ghost Architect">
    <style>
      .dd .dd-ghost{background:radial-gradient(ellipse at 50% 50%,#182956,#060b1d 76%);--glow:#57ffb3}
      .dd-ghost header,.dd-ghost .dg-field,.dd-ghost .dg-palette,.dd-ghost .dg-note{width:min(100%,740px);margin-inline:auto}
      .dd-ghost header{display:flex;justify-content:space-between;align-items:center;padding:11px 16px;line-height:1.2}
      .dd-ghost h2{font-size:clamp(18px,4vmin,28px);letter-spacing:-.04em;font-weight:900;transform:skew(-8deg)}
      .dd-ghost small{color:#c8a2ff;letter-spacing:.12em;font-size:10px}
      .dd-ghost .dg-ink{display:flex;align-items:center;gap:4px;font-weight:800;font-size:12px;text-transform:uppercase}
      .dd-ghost .dg-ink b{height:17px;width:10px;transform:skewX(-12deg);border:1px solid #8a74a6}
      .dd-ghost .dg-ink b.on{background:#d3afff;box-shadow:0 0 12px #ac62ff9c;border-color:#eedfff}
      .dd-ghost .dd-scene{max-width:740px;min-height:88px;overflow:hidden;border-block:1px solid #57759975}
      .dd-ghost canvas{cursor:crosshair}
      .dd-ghost .dg-field{display:flex;position:relative;height:4px;background:#354469}
      .dg-field i{background:#ff4e78}
      .dg-field b{position:absolute;top:-3px;width:10px;height:10px;border:1px solid #09132a;border-radius:50%;transform:translateX(-50%)}
      .dd .dd-ghost .dg-note{text-align:center;color:#e6f5ff;padding:8px 3px;font-size:clamp(12px,2.5vmin,15px)}
      .dd-ghost .dg-palette{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;padding:0 8px max(9px,env(safe-area-inset-bottom))}
      .dd .dd-ghost [data-ink]{display:flex;flex-direction:column;font-size:clamp(11px,2.5vmin,15px);padding:9px 0;gap:4px;background:#122039}
      .dd .dd-ghost [data-ink][aria-pressed=true]{border-color:var(--glow);box-shadow:inset 0 0 19px color-mix(in srgb,var(--glow) 25%,transparent)}
      @media(max-height:470px){
        .dd-ghost header{padding-block:5px}.dd-ghost header small{display:none}
        .dd .dd-ghost [data-ink]{flex-direction:row;min-height:39px;padding:3px 0}
        .dd .dd-ghost .dg-note{padding:4px}.dd .dd-ghost .dg-palette{padding-bottom:5px}
      }
    </style>
    <header><div><small>Road collapsed · You’re back</small><h2>Ghost Architect</h2></div>
      <div class="dg-ink"><span>${s.players[side].ink} ink</span><b></b><b></b><b></b></div></header>
    <div class="dg-field" aria-hidden="true"><i></i>${s.players.map(p=>`<b style="background:${p.color}"></b>`).join("")}</div>
    <div class="dd-scene"><canvas tabindex="0" aria-label="Draw ahead of the leader. Drag or tap, or use arrows and press Enter."></canvas></div>
    <p class="dg-note" role="status"></p>
    <div class="dg-palette" role="group" aria-label="Drawing tools">${tools.map(([kind,label,color,shape],i)=>`
      <button type="button" data-ink="${kind}" style="--glow:${color}" aria-pressed="${i===0}">
        <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
          <path d="${shape}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>${label}
      </button>`).join("")}</div>
  </section>`;
}

export function makeGhost(body,{reduced,onDraw}){
  const root=body.querySelector(".dd-ghost"),canvas=root.querySelector("canvas");
  const c=canvas.getContext("2d"),events=new AbortController(),{signal}=events;
  const tools=root.querySelectorAll("[data-ink]"),pens=root.querySelectorAll(".dg-ink b");
  const dots=root.querySelectorAll(".dg-field b"),wall=root.querySelector(".dg-field i");
  const note=root.querySelector(".dg-note"),ink=root.querySelector(".dg-ink span");
  const samples=new Map();
  let frame,w,h,step,base,span,lock,end,lead,canDraw,pointer,key,kind="shortcut";
  const px=x=>w*.5+span*x,py=k=>base-(k-lead.progress)*step;
  const put=(node,text)=>{if(node.textContent!==text)node.textContent=text};
  const reset=()=>{pointer=key=null;samples.clear()};
  const on=(name,fn)=>canvas.addEventListener(name,fn,{signal});
  for(const b of tools)b.addEventListener("click",()=>{
    kind=b.dataset.ink;
    for(const el of tools)el.setAttribute("aria-pressed",String(el===b));
    reset();
  },{signal});
  function read(e){
    const r=canvas.getBoundingClientRect();
    const k=Math.round(lead.progress+(base-(e.clientY-r.top)*h/r.height)/step);
    return {i:clamp(k,lock,end)-lock,x:clamp((e.clientX-r.left-r.width/2)*w/(span*r.width),-1,1)};
  }
  function sample({i,x}){samples.set(i,Math.round(x*1000)/1000)}
  function points(){
    return [...samples].filter(([i])=>i<=end-lock).sort(([a],[b])=>a-b).map(([i,x])=>[i+lock,x]);
  }
  function submit(){
    const path=points();
    reset();
    if(canDraw&&path.length)onDraw(kind,path);
  }
  on("pointerdown",e=>{
    if(!canDraw||e.button!==0||pointer!=null)return;
    reset();canvas.setPointerCapture(pointer=e.pointerId);sample(read(e));
  });
  on("pointermove",e=>{if(e.pointerId===pointer&&canDraw)sample(read(e))});
  on("pointerup",e=>{if(e.pointerId===pointer){sample(read(e));submit()}});
  for(const name of ["pointercancel","lostpointercapture"])on(name,e=>{if(e.pointerId===pointer)reset()});
  on("blur",reset);
  on("keydown",e=>{
    if(!canDraw||e.altKey||e.ctrlKey||e.metaKey||!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Enter"," "].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    if(pointer!=null)return;
    if(!key)key={i:Math.min(3,end-lock),x:0};
    key.i=clamp(key.i+Number(e.key==="ArrowUp")-Number(e.key==="ArrowDown"),0,end-lock);
    key.x=clamp(key.x+(Number(e.key==="ArrowRight")-Number(e.key==="ArrowLeft"))*.1,-1,1);
    samples.clear();sample(key);
    if(!e.repeat&&(e.key==="Enter"||e.key===" "))submit();
  });
  function label(text,x,y,color){
    c.fillStyle="#050c24ef";const a=c.measureText(text).width/2+8;
    x=clamp(x,a+3,w-a-3);y=clamp(y,12,h-12);
    c.fillRect(x-a,y-10,a*2,20);c.fillStyle=color;c.fillText(text,x,y);
  }
  function lane(start,xs,half,hue){
    if(start>lead.progress+base/step||start+xs.length<lead.progress-(h-base)/step)return;
    c.beginPath();
    for(let i=0;i<xs.length;i++)c.lineTo(px(xs[i]),py(start+i));
    c.strokeStyle=hue+"9c";c.lineWidth=half*span*2+3;c.stroke();
    c.strokeStyle=hue==="#69dafa"?"#103050":hue+"61";c.lineWidth=half*span*2;c.stroke();
    c.setLineDash([4,6]);c.strokeStyle=hue;c.lineWidth=1.5;c.stroke();c.setLineDash([]);
  }
  function paint(){
    const f=frame,hue=hues[kind],floor=py(lock-.5),ceiling=py(end+.5);
    c.lineJoin="round";c.lineCap="round";
    c.fillStyle="#091730";c.fillRect(0,0,w,h);
    if(canDraw){c.fillStyle=hue+"12";c.fillRect(0,ceiling,w,floor-ceiling)}
    c.fillStyle="#80c8ff20";
    for(let x=-5;x<=5;x++)c.fillRect(px(x/5),0,1,h);
    for(let k=Math.floor(lead.progress-(h-base)/step);py(k)>0;k++)c.fillRect(0,py(k),w,1);
    lane(0,f.road,.32,"#69dafa");
    for(const p of f.paths||[])lane(p.start,p.xs,p.half,hues[p.kind]||hue);
    c.font="bold "+clamp(w*.03,10,13)+"px system-ui,sans-serif";
    c.textAlign="center";c.textBaseline="middle";
    const finish=py(f.built);
    if(finish>=0){
      c.fillStyle="#071127eb";c.fillRect(0,0,w,finish);
      for(let i=0;i<48;i++){c.fillStyle=i%2?"#eee":"#0a1032";c.fillRect(i*w/48,finish,w/48+1,5)}
      label("FINISH",w/2,finish,"white");
    }
    const edge=py(f.collapse);
    if(edge<h){c.fillStyle="#450926ee";c.fillRect(0,edge,w,h-edge);c.fillStyle="#ff527e";c.fillRect(0,edge,w,3)}
    if(canDraw){
      c.fillStyle=hue;c.fillRect(0,floor,w,1.5);
      label("DRAW ABOVE",w/2,floor,hue);
    }
    for(const p of f.players){
      if(p.ghost||py(p.progress)>h+10)continue;
      const x=px(p.x),y=py(p.progress);
      c.save();c.translate(x,y);
      if(p===lead){
        c.strokeStyle="#f6ffff";c.lineWidth=1.2;c.beginPath();
        c.arc(0,0,15+(reduced?0:Math.sin((f.time||0)*7)*2),0,Math.PI*2);c.stroke();
      }
      c.fillStyle=p.color;c.strokeStyle="#000";c.lineWidth=2;
      c.beginPath();c.moveTo(0,-11);c.lineTo(8,9);c.lineTo(0,6);c.lineTo(-8,9);c.closePath();c.stroke();c.fill();c.restore();
      if(p===lead)label(p.name+" · P1",x,y+25,p.color);
    }
    if(canDraw&&samples.size){
      const path=points();
      if(!path.length)return;
      const start=clamp(path[0][0]-3,lock,f.built-5);
      const preview=ribbon(f.road,start,Math.min(start+10,f.built),path,kind);
      lane(start,preview.xs,preview.half,hue);
      c.beginPath();for(const [k,x] of path)c.lineTo(px(x),py(k));
      c.lineWidth=15;c.strokeStyle=hue+"88";c.stroke();c.lineWidth=3;c.strokeStyle=hue;c.stroke();
      for(const [k,x] of path){
        c.beginPath();c.arc(px(x),py(k),6,0,Math.PI*2);c.fillStyle="#fff";c.fill();c.stroke();
      }
    }
  }
  function render(f){
    if(signal.aborted)return;
    frame=f;w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    const d=Math.min(devicePixelRatio||1,2,Math.sqrt(900000/(w*h)));
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);c.setTransform(d,0,0,d,0,0);
    }
    const racers=f.players.filter(p=>!p.ghost&&!p.finish).sort((a,b)=>b.progress-a.progress);
    lead=racers[0]||f.players.find(p=>p.finish)||f.players[0];
    const n=f.players[f.side].ink||0;
    span=w*.388;base=h*.79;step=base/15;
    lock=Math.ceil(lead.progress)+4;end=Math.min(lock+10,f.built-1);
    canDraw=!!racers.length&&n>0&&f.built-lock>=5;
    if(!canDraw)reset();
    put(ink,n+" ink");
    pens.forEach((el,i)=>el.classList.toggle("on",i<n));
    dots.forEach((el,i)=>{
      const p=f.players[i];el.hidden=!!p.ghost;el.style.left=clamp(100*p.progress/f.built,1,99)+"%";
    });
    wall.style.width=clamp(100*f.collapse/f.built,0,100)+"%";
    put(note,!n?"Out of ink · Watch the finish":!canDraw?"Final stretch · Drawing closed":"Tap or drag ahead of the leader · Anyone can use it");
    for(const el of tools)if(el.disabled===canDraw)el.disabled=!canDraw;
    paint();
  }
  return {render,dispose(){events.abort();reset();frame=null}};
}
