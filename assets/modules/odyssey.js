import {settings} from "./data.js";
import {tone,stopAudio} from "./sound.js";

// Spin one faceted rock in 3D. All targets and distractors use the same mesh.
const ring=(phase,y,r)=>Array.from({length:6},(_,i)=>{
  const t=i*Math.PI/3+phase, d=r*(i%2?.87:1);
  return [d*Math.cos(t),y,d*Math.sin(t)];
});
const mesh=[[0,-.91,.11],...ring(0,-.36,.91),...ring(.52,.32,.95),[.05,.95,0]];
const facets=Array.from({length:6},(_,i)=>{
  const j=(i+1)%6;
  return [[0,i+1,j+1],[i+1,i+7,j+1],[j+1,i+7,j+7],[13,j+7,i+7]];
}).flat();
function renderRock(ctx,t){
  const sin=Math.sin(t),cos=Math.cos(t);
  const points=mesh.map(([x,y,z])=>{
    const u=x*cos+z*sin,w=z*cos-x*sin;
    const depth=w*.87+y*.49,k=40/(1-.19*depth);
    return [48+u*k,48+(y*.87-w*.49)*k,depth];
  });
  ctx.clearRect(0,0,96,96);
  const faces=facets.map(face=>face.map(i=>points[i]));
  const depth=face=>face.reduce((a,p)=>a+p[2],0);
  faces.sort((a,b)=>depth(a)-depth(b));
  for(const [a,b,c] of faces){
    const light=63+9*(a[2]+b[2]+c[2])-(a[0]+b[0]+c[0]-144)*.13-(a[1]+b[1]+c[1]-144)*.27;
    ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.lineTo(c[0],c[1]);ctx.closePath();
    ctx.fillStyle=`hsl(207 38% ${Math.max(21,Math.min(96,light))}%)`;
    ctx.fill();ctx.strokeStyle="#344d71";ctx.lineWidth=.85;ctx.stroke();
  }
}
export function asteroidField(nodes,level){
  const sheet=nodes[0].parentElement;
  const still=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  const rocks=nodes.map((node,i)=>{
    const canvas=node.appendChild(document.createElement("canvas"));
    canvas.width=canvas.height=96;
    const a=i*2.4+Math.random();
    return {node,x:(i%4+.5)/4,y:(Math.floor(i/4)+.5)/Math.ceil(nodes.length/4),
      vx:Math.sin(a),vy:Math.cos(a),seed:a,ctx:canvas.getContext("2d")};
  });
  let previous=0,drawn=-100;
  return ms=>{
    const width=sheet.clientWidth,height=sheet.clientHeight;
    if(!width||!height)return;
    const dt=Math.min(50,ms-previous)*(.00024+level*.00005);
    previous=ms;
    const redraw=(ms-drawn>48&&!still)||!ms;
    if(redraw)drawn=ms;
    rocks.forEach(r=>{
      const z=Math.sin(r.seed+ms*.0016),projection=1/(1-z*.18);
      r.scale=projection;
      r.x+=dt*r.vx*projection;r.y+=dt*r.vy*projection;
    });
    // Keep projected hit areas separate, including at the moment motion stops.
    for(let pass=0;pass<6;pass++){
      rocks.forEach((r,i)=>{
        for(let j=0;j<i;j++){
          const b=rocks[j],x=(r.x-b.x)*width,y=(r.y-b.y)*height;
          const d=Math.hypot(x,y)||.01;
          if(d>=52)continue;
          const dx=x/d,dy=y/d;
          r.x+=dx*(52-d)/width/2;b.x-=dx*(52-d)/width/2;
          r.y+=dy*(52-d)/height/2;b.y-=dy*(52-d)/height/2;
          const v=(r.vx-b.vx)*dx+(r.vy-b.vy)*dy;
          if(v<0){r.vx-=v*dx;r.vy-=v*dy;b.vx+=v*dx;b.vy+=v*dy;}
        }
        if(r.x<26/width){r.x=26/width;r.vx=Math.abs(r.vx);}
        if(r.x>1-26/width){r.x=1-26/width;r.vx=-Math.abs(r.vx);}
        if(r.y<26/height){r.y=26/height;r.vy=Math.abs(r.vy);}
        if(r.y>1-26/height){r.y=1-26/height;r.vy=-Math.abs(r.vy);}
      });
    }
    rocks.forEach(({node,x,y,ctx,seed,scale})=>{
      if(redraw)renderRock(ctx,seed+ms*.001);
      node.style.transform=`translate3d(${x*width-23}px,${y*height-23}px,0)`;
      node.style.setProperty("--depth",scale);
    });
  };
}

// Before the response both displays are strictly independent of the trial values.
export function monitor(studio){
  const disc=studio?`<div class="od-disc"><i></i></div><div class="od-faders">
    ${Array.from({length:11},(_,n)=>`<i style="--delay:-${(n*13)%17/11}s"></i>`).join("")}</div>`:
    `<div class="od-dial"><i></i><b></b></div>`;
  return `<div class="audio-meter listening od-meter ${studio?"od-studio":"od-sonar"}"><div aria-hidden="true">${disc}</div><span>Listening</span></div>`;
}
function replay(el,fn){
  el.querySelectorAll("[data-replay]").forEach((b,i)=>{
    b.onclick=()=>{stopAudio();fn(i);};
  });
}
export function soundLog(values,studio,practice){
  return (el,rec)=>{
    const [a,b]=values;
    const diff=studio?b.findIndex((n,i)=>Math.abs(n-a[i])>.001):-1;
    const gap=n=>Math.round(n*1000);
    el.innerHTML=`<div class="od-logs"><strong>${studio?"Track comparison":"Sonar returns"}</strong>${values.map((v,i)=>
      `<div>${practice?`<button type="button" data-replay aria-label="Replay ${i?"B":"A"}">▶ ${i?"B":"A"}</button>`:i?"B":"A"}
       ${studio?`<div class="od-roll">${v.map((t,j)=>`<i style="left:${t/Math.max(a.at(-1),b.at(-1))*96}%" class="${j===diff?"changed":""}"></i>`).join("")}</div>`:
         `<i class="od-hz" style="width:${v/8}%"></i>${Math.round(v)} Hz`}</div>`).join("")}</div>`;
    if(practice)replay(el,i=>studio?values[i].forEach(t=>tone(380,.09,0,"triangle",t)):tone(values[i],.28));
    const message=studio?diff<0?"Identical tracks":`Beat ${diff+1} · gap ${gap(a[diff]-a[diff-1])} → ${gap(b[diff]-b[diff-1])} ms`:
      a===b?"Same pitch":"Probe +"+Math.round(b-a)+" Hz";
    return (rec.correct?"Correct":"Review")+" · "+message;
  };
}

export function garden(area,phase,cue){
  const weather=["maple","rain","dusk"][phase];
  area.stim(`<div class="od-garden ${weather}">
    <div class="od-season" aria-hidden="true">${Array.from({length:24},(_,n)=>
      `<i style="left:${n*37%99}%;animation-delay:-${n*53%79/10}s;opacity:${.35+n%5*.14}"></i>`).join("")}
    </div><div class="od-poem">${cue}</div><div class="countread"></div>
    <svg viewBox="0 0 72 35" class="od-koi" aria-hidden="true">
      <path d="M12 17Q27 -1 37 3L35 12Q54 6 65 17Q54 27 35 22L37 32Q25 36 12 17" fill="#ffe5bf"/>
      <path d="M18 17Q45 1 61 14L61 20Q45 32 18 17" fill="#f76827"/>
      <path d="M11 17Q31 11 41 7L39 27Q25 24 11 17" fill="#ffefdc"/>
      <path d="M17 17L0 8L4 17L0 27Z" fill="#ff9f64"/><circle cx="56" cy="14" r="1.5"/>
    </svg></div>`);
  const pond=area.area.querySelector(".od-garden");
  pond.onpointerdown=e=>{
    if(settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    const r=pond.getBoundingClientRect();
    const ring=pond.appendChild(document.createElement("i"));
    ring.className="od-ripple";ring.style.left=e.clientX-r.left+"px";ring.style.top=e.clientY-r.top+"px";
    ring.onanimationend=()=>ring.remove();
  };
}
