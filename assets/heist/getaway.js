import {btn,gem,glyph} from "./art.js";
import {routes,RUN_REWARD} from "./tour.js";
import {vehicle,mask,describe,sceneImg} from "./salon.js";

export function chooseRoute(s,side,practice,online){
  return `<p>${online?'<b class="mh-exit-time"></b> left · ':""}Bank <b>${s.players[side].score} credits</b> on departure. Each correct move adds ${RUN_REWARD} more. Misses cost nothing.</p>
    <div class="mh-routes">${routes.map(([name,kind,tip,img],n)=>btn("route-"+n,
      `${sceneImg(img)}<small>${kind}</small><strong>${name}</strong><span>${tip}</span>`,"mh-route")).join("")}</div>
    <p>${practice?"Try any route. Your practice haul doesn’t affect your career.":s.players[1-side].exit?"Your rival is out. Hurry, the clock is still running!":"Your rival has up to 15 seconds to leave."}</p>
    ${practice?"":btn("bank","Bank only","mh-glass")}${btn("close","Keep playing","mh-text")}`;
}
function roof(n){
  return `<svg class="mh-tower" viewBox="0 0 110 140" aria-hidden="true">
    <path fill="#070f1e" stroke="#948375" stroke-width="1.5" d="M7 140V68H1L22 30H88L109 68H103V140M19 38V13H32V33"/>
    <path d="M0 68H110M8 74H102M8 114H102M12 120H98" stroke="#b5bddd" stroke-width="1.5"/>
    ${[16,44,72].map(x=>`<path d="M${x} 108v-21q10-12 20 0v21z" fill="currentColor"/><path d="M${x} 94h20m-10-14v28" stroke="#040f1e" stroke-width="3"/>`).join("")}
    <path d="M23 67L55 22 87 67Z" stroke="#cec2a3" fill="#101e2f"/>
    <circle cx="55" cy="51" r="14" fill="currentColor"/>
    <text x="55" y="57" text-anchor="middle" font-size="17" font-weight="700" fill="#0a131e">${n+1}</text>
  </svg>`;
}
const row=(count,inside)=>Array.from({length:count},(_,n)=>btn("stride-"+n,inside(n),"mh-step")).join("");
export function getaway(r,style){
  const [name,kind,,img]=routes[r.route];
  return `${sceneImg(img)}
    <div class="mh-aurora"></div>
    <div class="mh-weather" aria-hidden="true">${Array.from({length:26},(_,k)=>`<i style="left:${k*23%100}%;animation-delay:-${k*.37}s"></i>`).join("")}</div>
    <div class="mh-routehead"><small>The Grand Escape &nbsp; / &nbsp; ${kind}</small><h2>${name}</h2>
      <div><strong class="mh-reward"></strong><span class="mh-seconds"></span></div></div>
    <div class="mh-sweep"><i></i></div>
    <div class="mh-flyway">${vehicle(style)}${Array.from({length:4},()=>"<i></i>").join("")}</div>
    <section class="mh-pursuit">
      <div class="mh-prompt" role="status"></div>
      <div class="mh-pads">${r.route===0?row(3,roof):r.route===1?row(9,n=>`${glyph(n)}<i>${n+1}</i><b></b>`):row(6,n=>`<span></span><i>${n+1}</i>`)}</div>
      <div class="mh-feedback"></div>
    </section>`;
}
export function renderRun(el,r,style){
  if(!el.firstElementChild){
    el.hidden=false;
    el.dataset.route=r.route;
    el.innerHTML=getaway(r,style);
    el.steps=[...el.querySelectorAll(".mh-step")];
    el.timer=el.querySelector(".mh-seconds");
    el.bar=el.querySelector(".mh-sweep i");
    el.craft=el.querySelector(".mh-craft");
  }
  const stamp=[r.step,r.cue,!!r.memory,r.done].join("/");
  if(el.stamp===stamp)return;
  el.stamp=stamp;
  el.querySelector(".mh-reward").textContent="+"+r.hits*RUN_REWARD+" credits";
  el.craft.style.left=(r.done?94:r.step*22)+"%";
  el.querySelectorAll(".mh-flyway i").forEach((dot,j)=>dot.classList.toggle("mh-past",j<r.step));
  if(r.done){
    el.querySelector(".mh-pursuit").innerHTML=`<div class="mh-arrived">${gem}<small>Haul secured</small>
      <h2>${r.hits===4?"Flawless escape":"You’re clear"}</h2><p>${r.hits} / 4 &nbsp; · &nbsp; +${r.hits*RUN_REWARD} credits banked</p>
      <p>Waiting for your rival to finish…</p></div>`;
    return;
  }
  const ready=r.route===0?r.cue!=null:!r.memory;
  el.querySelector(".mh-prompt").innerHTML=r.route===0?(ready?"Tap the lit rooftop":"Watch for the light"):
    r.route===1?(ready?"Retrace the path in order":"Remember steps 1 to 4"):
    `<span>Match this mask</span>${mask(r.cue)}<span class="mh-mask-name">${describe(r.cue)}</span>`;
  el.steps.forEach((b,n)=>{
    b.disabled=!ready;
    b.classList.remove("mh-pending");
    if(r.route===0){
      b.classList.toggle("mh-lit",n===r.cue);
      b.setAttribute("aria-label","Roof "+(n+1)+(n===r.cue?", lit":""));
    }else if(r.route===1){
      const number=(r.memory?.indexOf(n)??-1)+1;
      b.classList.toggle("mh-lit",!!number);
      b.querySelector("b").textContent=number||"";
      b.setAttribute("aria-label","Tile "+(n+1)+(number?", step "+number:""));
    }else{
      b.firstElementChild.innerHTML=mask(r.faces[n]);
      b.setAttribute("aria-label",(n+1)+" "+describe(r.faces[n]));
    }
  });
  const msg=r.last===null?"Haul safe":r.last?"Perfect  +"+RUN_REWARD:"Missed";
  el.querySelector(".mh-feedback").innerHTML=`<b>${msg}</b><span>Move ${r.step+1} of 4</span><span>${r.hits} correct</span>`;
}
export function runFrame(el,r,t){
  const left=Math.max(0,r.deadline-t);
  const label=r.done?"Safe":(Math.ceil(left/100)/10).toFixed(1)+"s";
  if(el.timer.textContent!==label)el.timer.textContent=label;
  if(!r.done)el.bar.style.transform="scaleX("+Math.min(1,left/Math.max(1,r.deadline-r.start))+")";
}
