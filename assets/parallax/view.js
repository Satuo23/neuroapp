import {camera} from "./camera.js";
import {glyph, platform, colours, suits} from "./art.js";
import {names, symbols, parallaxTrial} from "./rules.js";
import {gameBar} from "../modules/game-frame.js";
import {icon} from "../modules/icons.js";
import {settings,esc} from "../modules/data.js";
import {tone} from "../modules/sound.js";

const reducedMotion=()=>settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
const scenes=["First light","Eclipse","Twin orbit","Event horizon"];
const pad=n=>String(n).padStart(2,"0");
const badge=(text,c)=>`<strong style="color:${c}">${esc(text)}</strong>`;
const spin=`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10a9 9 0 1 1 1 7M3 4v7l7-1"/></svg>`;
const chevron=`<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round"><path d="M15 5L8 12L15 19"/></svg>`;
const glowing=(s)=>esc(s).replace(/Lux|Pip/g,n=>badge(n,suits[names.indexOf(n)]));
const hintSound=(f)=>{if(settings.effects)tone(f,.19,0,"sine",0,.15*settings.effects/100,f*1.2);};

export function briefing(){
  return {
    help:"Two scouts. One moving spark. Drag the board to see what Lux and Pip can see. Tap a gate to make your call.",
    extra:`<div class="px-intro"><div class="px-poster" aria-hidden="true"></div>
      <div class="px-list">${["Trace a clear path","Find the scout’s left","Remember the last sighting"].map((v,i)=>`<div style="--gem:${colours[i]}">${glyph(i)}${v}</div>`).join("")}</div></div>`
  };
}
export function preview(root){
  const launch=root.querySelector("[data-launch='28']");
  const text=launch.querySelector(".game-meta");
  text.insertAdjacentHTML("beforeend","<span>·</span>12 puzzles");
  launch.querySelector("h1").innerHTML='<small>Parallax</small>Perspective Engine';
  const {board}=parallaxTrial({index:6,memory:{}},()=>.61);
  board.walls=[];
  board.angle=65;
  const poster=launch.querySelector(".px-poster");
  poster.innerHTML=platform(board);
  camera(poster,board);
}

export function stats(s){
  if(s.practice)return '<span>Practice · No score saved</span>';
  const hits=s.trials.filter(r=>r.correct).length;
  let chain=0;
  for(const r of s.trials)chain=r.correct?chain+1:0;
  return `<span>${icon("check",15)} <b>${hits}</b> correct</span>
    <span>${icon("bolt",15)} <b>${chain}</b> in a row</span>
    <span>Level <b>${s.level}</b></span>`;
}
export function screen(s,t){
  const b=t.board;
  const options=t.choices.map((n,i)=>`<button type="button" data-choice="${i}" style="--gem:${colours[i]}" aria-keyshortcuts="${i+1}">
    ${glyph(i)}<span>${n}</span><kbd>${i+1}</kbd></button>`).join("");
  const memory=b.kind===2;
  return gameBar(s,{detail:t.condition})+`
  <section class="px-play${reducedMotion()?' px-static':''}" data-game="28" data-kind="${b.kind}">
    <header class="px-ask">
      <div>${s.practice?"Training flight":"Orbit "+pad(b.wave+1)+" · "+scenes[b.wave]}</div>
      <h2 id="prompt">${glowing(t.prompt)}</h2><p>${t.hint}</p>
    </header>
    <div class="px-orbit" id="stim">
      ${platform(b)}
      <span class="px-sr" data-map-desc></span>
    </div>
    <div class="px-console">
      <div class="px-tool">${memory?`
        <div data-landing aria-live="polite" aria-atomic="true"></div>
        <button type="button" data-replay disabled>${spin} Replay</button>`:`
        <button type="button" aria-label="Rotate left" data-turn="-1">${chevron}</button>
        <button type="button" data-reset title="Return to the starting angle">${spin} Reset view</button>
        <button type="button" aria-label="Rotate right" data-turn="1">${chevron}</button>`}
      </div>
      <div class="px-slot">
        <div id="responses" ${memory?"hidden":""}>${options}</div>
        ${memory?'<div class="px-track"><div class="px-dots"></div><span>Watch the spark</span></div><button class="px-next" type="button" data-watch>Watch the spark '+icon("play",17)+'</button>':""}
      </div>
      <div class="trialmessage" role="status"></div>
    </div>
    <div class="round-footer">${stats(s)}</div>
  </section>`;
}

function animate(signal,duration,paint){
  if(!duration||reducedMotion()){paint(1);return ()=>{};}
  const start=performance.now();
  let frame;
  function tick(now){
    if(signal.aborted)return;
    const t=Math.max(0,Math.min((now-start)/duration,1));
    paint(t*t*(3-2*t));
    if(t<1)frame=requestAnimationFrame(tick);
  }
  tick(start);
  return ()=>cancelAnimationFrame(frame);
}
export function connect(v,t){
  const {area,signal}=v, b=t.board;
  const cam=camera(area,b);
  const response=area.querySelector("#responses"), desc=area.querySelector("[data-map-desc]");
  const map=area.querySelector(".px-map");
  let animation=()=>{},pointer,drag=false,goal;
  const updateDesc=()=>{desc.textContent=cam.alt();};
  updateDesc();
  const turn=(dest,duration=355)=>{
    animation();
    goal=dest;
    const from=cam.angle(), delta=(dest-from)%360;
    const distance=delta>180?delta-360:delta< -180?delta+360:delta;
    animation=animate(signal,duration,f=>{
      cam.draw(from+distance*f);
      if(f===1){goal=undefined;updateDesc();}
    });
  };
  t.finishView=index=>{
    animation();
    cam.solve(index);
    if(b.kind!==2)turn(b.who?180:0,570);
  };
  const listen=(node,event,fn)=>node.addEventListener(event,fn,{signal});
  listen(map,"click",event=>{
    const pin=event.target.closest("[data-gate]");
    if(pin&&!drag&&v.alive()&&!t.replaying)v.choose(+pin.dataset.gate);
  });
  if(b.kind!==2){
    function rotate(n){
      if(!v.alive()||pointer)return;
      // Count each tap from the intended bearing, even mid-animation.
      turn((goal??cam.angle())+n*45);
      hintSound(295);
    }
    for(const el of area.querySelectorAll("[data-turn]"))el.onclick=()=>rotate(+el.dataset.turn);
    area.querySelector("[data-reset]").onclick=()=>{if(v.alive())turn(b.angle);};
    listen(document,"keydown",e=>{
      if(!v.alive()||e.altKey||e.ctrlKey||e.metaKey)return;
      if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
        e.preventDefault();
        if(!e.repeat||goal===undefined)rotate(e.key==="ArrowLeft"?-1:1);
      }
    });
    listen(map,"pointerdown",e=>{
      if(!v.alive()||!e.isPrimary||e.button!==0)return;
      animation();
      goal=undefined;
      drag=false;
      pointer={id:e.pointerId,start:e.clientX,angle:cam.angle()};
    });
    listen(map,"pointermove",e=>{
      if(!v.alive()||pointer?.id!==e.pointerId)return;
      const dx=e.clientX-pointer.start;
      if(!drag&&Math.abs(dx)<8)return;
      drag=true;
      if(!map.hasPointerCapture(e.pointerId))map.setPointerCapture(e.pointerId);
      cam.draw(pointer.angle+dx*300/map.getBoundingClientRect().width);
    });
    const up=e=>{if(pointer?.id===e.pointerId){pointer=null;updateDesc();}};
    listen(document,"pointerup",up);
    listen(document,"pointercancel",up);
    v.ready();
    return;
  }
  const timeline=area.querySelector(".px-dots");
  const replay=area.querySelector("[data-replay]");
  const caption=area.querySelector("[data-landing]");
  const watch=area.querySelector("[data-watch]");
  const rhythm=b.events.length<4?1550:1350;
  function play(){
    if(t.replaying||!v.alive())return;
    watch.remove();
    replay.hidden=false;
    t.replaying=true;
    response.hidden=true;
    replay.disabled=true;
    area.classList.add("px-watching");
    const frame=k=>{
      if(!v.alive())return;
      const e=b.events[k];
      if(!e){
        t.replaying=false;
        area.classList.remove("px-watching");
        replay.disabled=false;
        caption.innerHTML="Where will "+glowing(names[b.who])+" look?";
        response.hidden=false;
        v.ready();
        return;
      }
      const move=cam.landing(k);
      animation=animate(signal,k?370:0,move);
      const text=names.map((n,i)=>i===b.who||b.pair?`<span>${badge(n,suits[i])} ${e.awake[i]?"watching":"asleep"}</span>`:"").join("");
      caption.innerHTML=`<span class="px-sr">Landing ${k+1} on ${symbols[e.gate]}.</span>${text}`;
      timeline.innerHTML=b.events.map((_,i)=>`<i class="${i<=k?"lit":""}"></i>`).join("");
      timeline.nextElementSibling.textContent="Landing "+(k+1)+" of "+b.events.length;
      hintSound([490,580,680][e.gate]);
      v.later(rhythm,()=>frame(k+1));
    };
    frame(0);
  }
  replay.onclick=play;
  if(b.wave===0){
    caption.innerHTML="Keep your eye on "+glowing(names[b.who]);
    replay.hidden=true;
    watch.onclick=play;
    watch.focus({preventScroll:true});
  }else play();
}

export function reveal(area,t,rec,s,next){
  const b=t.board, chosen=t.choices.indexOf(rec.choice);
  t.finishView(chosen);
  area.classList.add("px-solved");
  const outcome=rec.correct?"Correct · "+symbols[b.answer]:"You chose "+rec.choice+" · Answer "+symbols[b.answer];
  const heading=area.querySelector(".px-ask");
  heading.querySelector("h2").innerHTML=badge(outcome,rec.correct?"#8effd6":"#ffbda9");
  heading.querySelector("p").textContent=t.explanation;
  heading.setAttribute("role","status");
  const last=s.index===s.total-1;
  const detail=area.querySelector(".px-tool");
  if(b.kind===2){
    detail.innerHTML=b.events.map((e,i)=>`<span class="px-footstep${e.awake[b.who]?"":" px-missed"}"
      aria-label="${i+1}. ${symbols[e.gate]}, ${e.awake[b.who]?"seen":"missed"}" style="--gem:${colours[e.gate]}">${glyph(e.gate)}</span>`).join("")+
      "<small>"+names[b.who]+"’s sightings</small>";
  }else detail.innerHTML=`<span class="px-caption">${glowing(names[b.who])}’s view · ${b.kind===0?"Follow the beams":"Left to right"}</span>`;
  const slot=area.querySelector(".px-slot");
  slot.innerHTML=`<button class="px-next" type="button" data-next>${last?s.practice?"Finish practice":"See results":"Next puzzle"} ${icon("arrow",17)}</button>`;
  const button=slot.querySelector("button");
  button.onclick=()=>{button.disabled=true;next();};
  button.focus({preventScroll:true});
}
