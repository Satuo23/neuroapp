import { gameBar } from "../modules/game-frame.js";
import { icon } from "../modules/icons.js";
import { settings } from "../modules/data.js";
import { tone } from "../modules/sound.js";
import { koi, koiMotion } from "./koi.js";
import { pose, targetFish, tasks } from "./rules.js";

const seasons=["Moonrise","Reed garden","Mirror lake","First light"];
const gold='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 1Q18 14 31 16Q18 18 16 31Q14 18 1 16Q14 14 16 1Z" fill="currentColor" stroke="currentColor" stroke-width="2"/></svg>';
const diamond='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2L29 16 16 30 3 16Z" stroke="currentColor" stroke-width="4" fill="none"/><path d="M16 11L21 16 16 21 11 16Z" fill="currentColor"/></svg>';
const ripple='<svg viewBox="0 0 32 32" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="16" cy="16" r="13"/><circle cx="16" cy="16" r="7"/></g><circle cx="16" cy="16" r="2.5" fill="currentColor"/></svg>';
const returnGlyph='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M5 11A13 13 0 1 1 5 22M4 3V12H13" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M17 9L19 14 24 16 19 18 17 23 15 18 10 16 15 14Z" fill="currentColor"/></svg>';
const glyphs=[gold,ripple,diamond,returnGlyph];
const marks={star:gold,diamond,ripple};
const high=()=>settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
const guidedHelp="Take a quiet walk by the lake. Follow three timed cues and add an observation if you like. There is no score.";
const scoredHelp="A gold star marks a koi. Keep it in sight as the school turns. Sometimes you’ll need to change targets. Sometimes the second mark is a distraction.";
const poseFish=(n)=>'<div class="so-artfish so-pos'+n+'">'+koi()+'</div>';
const fx=(hz,pan=0)=>{
  if(!settings.effects)return;
  tone(hz,.16,pan,"sine",0,.16*settings.effects/100,hz*1.05);
  tone(hz*1.5,.25,pan,"sine",.085,.075*settings.effects/100);
};
function pollen(count){
  return '<div class="so-fireflies" aria-hidden="true">'+Array.from({length:count},(_,i)=>
    '<i style="left:'+(i*51.64%100)+'%;top:'+(i*19.67%98)+'%;animation-delay:-'+(i*1.13%7)+'s"></i>').join("")+'</div>';
}
export function briefing(){
  return {help:scoredHelp,extra:'<div class="so-sample" aria-hidden="true">'+pollen(22)+
    '<div class="so-moonring">'+poseFish(1)+poseFish(2)+'<i>'+gold+'</i></div></div>'+
    '<div class="so-skills">'+tasks.map(([name],i)=>'<span>'+glyphs[i]+name+'</span>').join("")+'</div>'};
}
export function preview(root){
  if(!document.getElementById("so-motion")){
    const styles=document.createElement("style");
    styles.id="so-motion";
    styles.textContent=koiMotion;
    document.head.append(styles);
  }
  const card=root.querySelector('[data-launch="40"]');
  card.classList.toggle("so-calm",high());
  const mode=card.querySelector("#mode");
  const meta=card.querySelector(".game-meta");
  const original=meta.innerHTML;
  const btn=card.querySelector("[data-quick]");
  const walk=document.createElement("optgroup");
  walk.label="Guided walks · unscored";
  for(const option of Array.from(mode.options).slice(1))walk.append(option);
  mode.append(walk);
  mode.options[0].value="The Return";
  mode.options[0].textContent="The Return · Scored";
  const update=()=>{
    const scored=mode.value==="The Return";
    card.classList.toggle("so-walk",!scored);
    meta.innerHTML=original+'<span>·</span>'+(scored?"16 rounds":"Guided walk");
    card.querySelector("h1").innerHTML='<small>'+(scored?"The Return":"Still waters")+'</small>Steady Observer';
    card.querySelector(".game-help").textContent=scored?scoredHelp:guidedHelp;
    btn.innerHTML=icon("play",17)+(scored?" Play":" Begin walk");
  };
  mode.addEventListener("change",update);
  update();
}

export function stats(s){
  if(s.practice)return "<span>Practice · No score saved</span>";
  const hits=s.trials.filter(t=>t.correct).length;
  let chain=0;
  for(const t of s.trials)chain=t.correct?chain+1:0;
  return '<span>'+gold+' <b>'+hits+'</b> correct</span><span>'+icon("bolt",16)+' <b>'+chain+'</b> streak</span><span>Level <b>'+s.level+'</b></span>';
}
function lanterns(s){
  if(s.practice)return "";
  return '<div class="so-lanterns" aria-hidden="true">'+Array.from({length:4},(_,i)=>{
    const hits=s.trials.slice(i*4,i*4+4).filter(t=>t.correct).length;
    return '<span style="--light:'+(hits/4)+'" class="'+(hits===4?"full":"")+'"><i></i></span>';
  }).join("")+'</div>';
}
export function screen(s,t){
  const b=t.board;
  const school=b.slots.map((slot,i)=>`
    <button type="button" class="so-swimmer" disabled data-choice="${slot}" aria-label="Koi ${slot+1}" aria-keyshortcuts="${slot+1}">
      <span class="so-wash"></span><span class="so-fish">${koi()}</span>
      <span class="so-halo" aria-hidden="true"></span><span class="so-emblem"></span>
      <span class="so-number">${slot+1}</span>
    </button>`).join("");
  return gameBar(s,{detail:t.condition})+`
    <section class="so-play ${high()?"so-calm":""}" data-season="${b.wave}" data-state="intro" data-kind="${b.kind}">
      <div class="so-scene" aria-hidden="true"></div>${pollen(28)}${lanterns(s)}
      <header class="so-heading">
        <div class="so-title">${glyphs[b.kind]} ${t.condition} <span>·</span> ${s.practice?"Practice":seasons[b.wave]}</div>
        <h2 id="prompt" aria-live="polite">${t.prompt}</h2>
        <p data-hint>${t.hint}</p>
      </header>
      <div class="so-water" id="responses" role="group" aria-label="Koi pond">${school}</div>
      <footer class="so-console">
        <div class="so-controls"><button type="button" class="so-primary" data-swim>${icon("play",16)} Start swim</button></div>
        <div class="round-footer">${stats(s)}</div>
      </footer>
    </section>`;
}

// The clock advances only on rendered frames. An interrupted animation never
// leaps over a cue. One loop owns the swim and the optional teaching replay.
function timeline(board,pace){
  const steps=[];
  for(let j=0;j<board.moves.length;j++){
    for(const cue of board.events.filter(e=>e.at===j)){
      steps.push({cue,j,ms:(cue.mark==="ripple"?board.pulseMs:Math.max(1080,board.pulseMs*1.6))*pace});
    }
    steps.push({j,ms:board.beatMs*pace});
  }
  return steps;
}
function pond(area,b){
  const water=area.querySelector(".so-water");
  const nodes=[...water.querySelectorAll(".so-swimmer")];
  const sprites=nodes.map(node=>node.querySelector(".so-fish"));
  const angles=nodes.map((_,i)=>i%2?155:-25);
  let width,height,dx,dy,tall;
  function size(){
    ({width,height}=water.getBoundingClientRect());
    // A new prompt can change the pond height when answers appear. Scale
    // the school to fit, but keep the same axes for this swim and its replay.
    if(width && height)tall ??= height>width*1.08;
    dx=width/((tall?2:b.n/2)+.45);
    dy=height/((tall?b.n/2:2)+.45);
    const diameter=Math.max(44,Math.min(126,Math.min(dx,dy)*.61));
    water.style.setProperty("--koi",diameter+"px");
  }
  function project([x,y]){
    const [u,v]=tall?[y,x]:[x,y];
    return [(u+.725)*dx,(v+.725)*dy];
  }
  function draw(j,p,delta){
    const coords=pose(b,j,p).map(project);
    const ahead=pose(b,j,Math.min(1,p+.026)).map(project);
    coords.forEach(([x,y],i)=>{
      const [u,v]=ahead[i];
      if(Math.hypot(u-x,v-y)>.01){
        const target=Math.atan2(v-y,u-x)*180/Math.PI;
        const angle=target-angles[i];
        angles[i]+=((angle%360+540)%360-180)*Math.min(1,delta/97);
      }
      sprites[i].style.transform="rotate("+angles[i]+"deg)";
      nodes[i].style.transform="translate3d("+x+"px,"+y+"px,0) translate(-50%,-50%)";
    });
  }
  function reset(){
    for(const el of nodes){
      el.removeAttribute("data-mark");
      el.querySelector(".so-emblem").innerHTML="";
      el.classList.remove("so-target","so-chosen","so-guide");
      el.disabled=true;
    }
  }
  size();
  return {nodes,size,draw,reset};
}
export function connect(v,t){
  const {signal,area}=v,b=t.board;
  const display=pond(area,b);
  const {nodes}=display;
  const title=area.querySelector("#prompt"),hint=area.querySelector("[data-hint]"),bar=area.querySelector(".so-controls");
  const start=bar.querySelector("[data-swim]");
  const calm=area.classList.contains("so-calm");
  let frame=0,position=[0,0],review=false;
  const render=(beat,p,dt=0)=>{
    position=[beat,p];display.draw(beat,p,dt);
  };
  render(0,0,100);
  const resize=()=>{display.size();render(...position);};
  const ro=typeof ResizeObserver!=="undefined"?new ResizeObserver(resize):null;
  ro?.observe(area.querySelector(".so-water"));
  window.addEventListener("resize",resize,{signal});
  signal.addEventListener("abort",()=>{cancelAnimationFrame(frame);ro?.disconnect();},{once:true});
  function showResult(rec){
    cancelAnimationFrame(frame);
    display.reset();
    area.dataset.state="result";
    render(b.moves.length-1,1);
    const right=nodes[targetFish(b)];
    right.classList.add("so-target");
    const picked=b.slots.indexOf(t.choices.indexOf(rec.choice));
    if(!rec.correct&&picked>=0)nodes[picked].classList.add("so-chosen");
    title.textContent=rec.correct?"Correct · "+rec.choice:"You picked "+rec.choice;
    hint.textContent=t.explanation;
    const saved=area.querySelector(".so-lanterns");
    if(saved)saved.outerHTML=lanterns(review.session);
    const last=review.session.index===review.session.total-1;
    const nextLabel=last?(review.session.practice?"Finish practice":"See results"):"Next · "+tasks[(b.kind+1)%4][0];
    bar.innerHTML='<button type="button" data-rewatch>'+icon("repeat",16)+' Replay</button><button type="button" data-next class="so-primary">'+nextLabel+' '+icon("arrow",17)+'</button>';
    const next=bar.querySelector("[data-next]");
    next.onclick=()=>{next.disabled=true;review.next();};
    bar.querySelector("[data-rewatch]").onclick=()=>swim(true);
    next.focus({preventScroll:true});
  }
  function choose(){
    area.dataset.state="choose";
    title.textContent=t.question;
    hint.textContent="Tap a koi or press its number.";
    bar.innerHTML='<div class="so-notice">'+glyphs[b.kind]+' Choose your koi</div>';
    nodes.forEach(el=>{el.disabled=false;});
    fx(523);
    v.ready();
  }
  function swim(replay){
    if(signal.aborted||(!replay&&!v.alive()))return;
    const steps=timeline(b,replay?1.32:calm?1.17:1);
    display.reset();
    render(0,0,110);
    area.dataset.state=replay?"replay":"swim";
    title.textContent=replay?"Follow the mint ring":t.prompt;
    hint.textContent=replay?t.explanation:t.hint;
    bar.innerHTML='<div class="so-tracker"><span></span><div><i></i></div></div>'+
      (replay?'<button data-skip type="button">End replay</button>':"");
    const status=bar.querySelector(".so-tracker span");
    const meter=bar.querySelector(".so-tracker i");
    if(replay){
      nodes[targetFish(b)].classList.add("so-guide");
      const skip=bar.querySelector("[data-skip]");
      skip.onclick=()=>showResult(review.rec);
      skip.focus({preventScroll:true});
    }
    let step=0,elapsed=0,prev;
    const begin=()=>{
      const {cue,j}=steps[step];
      if(cue){
        const node=nodes[cue.fish];
        node.dataset.mark=cue.mark;
        node.querySelector(".so-emblem").innerHTML=marks[cue.mark];
        status.textContent=cue.mark==="ripple"?"Watch for two ripples":cue.mark==="star"?"Remember this koi":b.kind===2?"Switch to this koi":"Keep the first koi";
        fx(cue.mark==="star"?660:cue.mark==="diamond"?880:440);
      }else status.textContent="Follow the swim";
      render(j,0);
    };
    function tick(now){
      if(signal.aborted)return;
      const dt=prev===undefined?0:Math.min(65,now-prev);
      prev=now;
      elapsed+=dt;
      const {cue,j,ms}=steps[step];
      const fraction=Math.min(elapsed/ms,1);
      if(cue && fraction>.76)nodes[cue.fish].removeAttribute("data-mark");
      if(!cue)render(j,fraction,dt);
      meter.style.transform="scaleX("+((step+fraction)/steps.length)+")";
      if(fraction===1){
        elapsed=0;
        if(++step===steps.length){
          if(replay)showResult(review.rec);
          else choose();
          return;
        }
        begin();
      }
      frame=requestAnimationFrame(tick);
    }
    begin();
    frame=requestAnimationFrame(tick);
  }
  t.finishView=(rec,session,next)=>{
    review={rec,session,next};
    showResult(rec);
  };
  start.onclick=()=>swim(false);
  start.focus({preventScroll:true});
}
export function reveal(area,t,rec,s,next){
  t.finishView(rec,s,next);
}
