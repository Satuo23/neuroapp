import {icon} from "../modules/icons.js";
import {worlds} from "../modules/universe.js";
import {checkpoint,commit,stops,symbols,scan} from "../other/signal.js";
import {contact} from "./beacon.js";

// Read the four stars in order from the large (gold) origin. The numbers
// refer to a three by three grid. Shapes stay legible without any colour.
const glyphs=[[6,0,4,2],[0,8,6,2],[2,1,7,6],[6,4,0,2],[2,8,4,7],[0,2,6,7]];
const compass=["top left","top","top right","left","centre","right","bottom left","bottom","bottom right"];
const label=ids=>ids.map(i=>compass[i]).join(", ");
const instructions=["Match this shape.","Turn this shape 180°.","Flip this shape left to right."];
export function pattern(id,turn=0){
  return glyphs[id].map(i=>turn===1?8-i:turn===2?i+2-2*(i%3):i);
}
function stars(ids){
  const points=ids.map(i=>[8+16*(i%3),8+16*Math.floor(i/3)]);
  return `<svg class="echo-stars" viewBox="0 0 48 48" fill="none" role="img" aria-label="${label(ids)}">
    <polyline points="${points.join(" ")}" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8"/>
    ${points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i?3.1:5.2}" fill="${i?"#f9feff":"#ffcf78"}" stroke="#101939" stroke-width="1"/>`).join("")}</svg>`;
}
const portrait='<img width="48" height="48" class="echo-orb" src="./assets/other/portrait.webp" alt="">';
export function connectChart(map,search,toast){
  let quest=checkpoint();
  const find=selector=>map.querySelector(selector);
  const frame=find(".sky-frame"),buttons=[...map.querySelectorAll("[data-orbit]")];
  frame.inert=false;
  const route=stops(quest),ids=symbols(quest);
  const final=buttons[route[2]];
  if(!search||quest.step<2||quest.step>5){
    frame.insertAdjacentHTML("beforebegin",contact(quest));
    if(quest.home===2){
      final.querySelector(".sky-model").insertAdjacentHTML("beforeend",portrait);
      final.setAttribute("aria-label",final.getAttribute("aria-label")+", your double");
      const meet=()=>{
        if(final.getAttribute("aria-pressed")==="true"&&!find(".echo-meet")){
          find(".sky-panel").insertAdjacentHTML("afterbegin",'<a class="echo-meet" href="#/other/signal">'+icon("user",16)+' Meet your double</a>');
        }
      };
      meet();
      // Normal mission controls rebuild the details on each selection.
      map.addEventListener("click",meet);
    }
    return;
  }
  map.classList.add("sky-search");
  find(".sky-caption").textContent="Lost Signal · 02 / 03";
  find("h1").textContent="Star map";
  find(".sky-library").outerHTML='<a class="sky-library" href="#/universe/map">Leave search</a>';
  find(".sky-foot").textContent="Start with the large gold star. Each signal leads to a different world.";
  const detail=find(".sky-detail");
  const live=find(".sky-status");
  live.setAttribute("role","status");
  for(const [i,btn] of buttons.entries()){
    btn.classList.remove("illuminated");
    btn.removeAttribute("aria-pressed");
    btn.querySelector(".sky-name").textContent=worlds[i][0];
    btn.querySelector(".sky-model").insertAdjacentHTML("beforeend",stars(pattern(ids[i])));
    btn.setAttribute("aria-label",worlds[i][0]+" · "+label(pattern(ids[i])));
  }
  function refresh(message){
    const n=quest.step-2;
    for(const [i,btn] of buttons.entries()){
      btn.disabled=route.slice(0,n).includes(i)||n===3;
      btn.classList.toggle("echo-found",route.slice(0,n).includes(i));
    }
    live.textContent=message;
    if(n===3){
      final.querySelector(".echo-stars").outerHTML=portrait;
      detail.innerHTML=`<section class="echo-readout">
        <strong>Signal restored</strong><span>“I’m at ${worlds[route[2]][0]}. One last test.”</span>
        <a class="sky-go" href="#/other/signal">Face your double ${icon("arrow")}</a></section>`;
      detail.querySelector("a").focus();
      return;
    }
    const target=pattern(ids[route[n]],n);
    detail.innerHTML=`<section class="echo-readout">
      ${stars(target)}<div><small>Signal ${n+1} / 3</small><strong>${instructions[n]}</strong>
      <span>Choose the matching world.</span></div>
      <button type="button" data-sky-hint>Hint</button></section>`;
  }
  // In search mode, selecting a world decodes a signal only. It cannot
  // equip a trail, start an exercise, or open the paid circuit.
  map.onclick=e=>{
    if(quest.step>=5)return;
    const target=route[quest.step-2];
    if(e.target.closest("[data-sky-hint]")){
      live.textContent="Try "+worlds[target][0]+".";
      return;
    }
    const b=e.target.closest("[data-orbit]");
    if(!b||b.disabled)return;
    const i=Number(b.dataset.orbit);
    const next=scan(quest,i);
    if(next===quest){
      live.textContent="No match. Check the gold star.";
      return;
    }
    quest=next;
    if(!commit(quest))toast("Storage unavailable. Continue in this tab.");
    refresh(worlds[i][0]+" · Signal found");
    if(quest.step<5)buttons.find(x=>!x.disabled)?.focus({preventScroll:true});
  };
  refresh(quest.step===5?"Three signals found":"Start at the gold star.");
}
