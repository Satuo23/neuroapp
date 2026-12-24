import {esc,settings,games} from "../modules/data.js";
import {ships,loadout} from "../modules/fleet.js";
import {icon} from "../modules/icons.js";
import {worlds,currentTrail} from "../modules/universe.js";
import {deriveHangar} from "../hangar/progression.js";
import {planetModel} from "./model.js";
import {scene} from "./scene.js";
import {checkpoint,commit,scan} from "../other/signal.js";
import {searchPanel,direction,contact} from "./beacon.js";
import {score} from "../modules/sound.js";

const symbols={
  globe:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  map:'<circle cx="6" cy="17" r="3"/><circle cx="10" cy="5" r="2"/><circle cx="19" cy="12" r="2.5"/><path d="m6 14 3-7m3-1 5 5M9 16l7.5-3"/>',
  tour:'<path d="m12 3 9 17-9-4-9 4Z" transform="rotate(35 12 12)"/>',
  pause:'<path d="M9 5v14M15 5v14" stroke-width="2.8"/>',
  in:'<path d="M4 12h16M12 4v16"/>',
  out:'<path d="M4 12h16"/>',
  home:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  ship:'<path d="m12 2 3 8 7 7v3l-8-3-2 5-2-5-8 3v-3l7-7Z"/>'
};
const ico=(name,size=18)=>symbols[name]?`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${symbols[name]}</svg>`:icon(name,size);
function tool(key,label,inner=ico(key)){
  return `<button type="button" data-action-np="${key}" aria-label="${label}" title="${label}">${inner}</button>`;
}
const sessionText=n=>n+" session"+(n===1?"":"s");
function panel(zone,archived){
  const {level,name,skill,count,buildings,next,pick}=zone;
  const intro=level>0?buildings[level-1]:"No buildings yet";
  const brief=level===4?"All four structures built":count===0?"Complete one session to build the "+buildings[0]:
    (next-count)+" more session"+(next-count===1?"":"s")+" to build the "+buildings[level];
  return `<div class="np-ruling">${ico(zone.glyph,17)} ${skill==="Observer"?"Steady Observer":skill} <i></i> Level ${level} / 4</div>
    <h2>${name}</h2>
    <div class="np-stages" aria-hidden="true">${buildings.map((b,j)=>`<i class="${j<level?"lit":""}"></i>`).join("")}</div>
    <p>${brief}.</p>
    <div class="np-actions">
      ${archived?`<button type="button" data-action-np="now">${ico("history",17)} Back to present</button>`:
        pick?`<a href="#/exercise/${pick}">${ico("play",16)}<span>Play ${esc(games[pick-1].name)}</span></a>`:'<a href="#/membership">View access</a>'}
      ${tool("focus","Fly to "+name,ico("focus",19))}
    </div>
    <small>${sessionText(count)} · <span>${intro}</span></small>`;
}
function markup(model,state,ship,search,trail){
  const {zones}=state;
  const count=model.visits.length;
  return `<div class="np-world${search?" np-search":""}">
    <header class="np-header"><h1>Universe</h1>
      ${search?`<a class="np-map" href="#/universe">${ico("back",17)} Leave search</a>`:`<a href="#/universe/map" class="np-map">${ico("map",18)} Star map ${ico("arrow",16)}</a>`}
    </header>
    ${search?"":contact(trail)}
    <div class="np-stage">
      <div class="np-view">
        <div class="np-loading" role="status">Entering orbit…</div>
        <div tabindex="0" role="group" class="np-drag" aria-label="Rotate the planet by dragging or using arrow keys. Use plus and minus to zoom, Home to reset and Space to pause."></div>
        ${zones.map((z,i)=>`<button type="button" class="np-pin" data-pin="${i}" hidden style="--inkpin:${z.color}" aria-label="Fly to ${z.name}, ${z.skill}"><i></i><span>${z.name}</span></button>`).join("")}
        <span class="np-signal" hidden></span>
      </div>
      <div class="np-title">
        <div>${ico("globe",16)} Living neural planet</div>
        <strong>Aurelia</strong>
        <p data-summary></p>
      </div>
      <div class="np-tools">
        ${tool("tour","Tour the planet",ico("tour",17)+"<span>Tour</span>")}
        ${tool("light","Change lighting",ico("sun",17)+"<span>Cycle</span>")}
        ${tool("out","Zoom out to the star map")}
        ${tool("in","Zoom in")}
        ${tool("home","Reset view")}
        ${tool("pause","Pause motion",ico("pause")+ico("play"))}
      </div>
      <div class="np-detail" aria-live="polite"></div>
      <div class="np-story" hidden><span></span><button type="button" data-action-np="stop" aria-label="Pause replay">${ico("pause")}</button></div>
      <div class="np-reading sr-only" role="status"></div>
    </div>
    <div class="np-regions" role="group" aria-label="Planet regions">
      ${zones.map(z=>`<button type="button" data-region="${z.i}" style="--tone:${z.color}">
        ${ico(z.glyph,21)}<span>${z.skill}</span><b></b>
      </button>`).join("")}
    </div>
    <section class="np-evolution">
      <div class="np-timehead"><h2>Planet history</h2><button type="button" data-present>Present day</button></div>
      <p data-caption></p>
      <div class="np-time">
        ${tool("replay","Replay planet history",ico("play")+ico("pause"))}
        <input data-timeline type="range" min="0" max="${count||1}" step="1" value="${count}" aria-label="Training sessions on timeline" ${count?"":"disabled"}>
        <output>${count} / ${count}</output>
      </div>
    </section>
    <div class="np-orbit">
      <a href="#/other" style="grid-column:1/-1">${ico("network",28)}<span><small>The Omega Paradox · Echo chamber</small>The Other You</span>${ico("chev",16)}</a>
      <a href="#/hangar/ships"><img src="./assets/hangar/hull-${ship}.webp" alt=""><span><small>In orbit</small>${ships[ship].name}</span>${ico("chev",16)}</a>
      <a href="#/universe/map">${ico("map",28)}<span><small>Star map missions</small>${model.satellites.length} / 6 satellites</span>${ico("chev",16)}</a>
    </div>
    <details class="np-about"><summary>How does my planet grow?</summary>
      <p>Each completed training session powers one region. Buildings appear at 1, 3, 7 and 15 sessions. The planet reflects your play history. Building levels do not measure cognitive ability.</p>
      <p>Select a region to centre it, then tap its beacon to fly closer. Drag to rotate, pinch to zoom or use the controls. Select a region during the tour to stop there. Each completed star map mission puts a satellite into orbit.</p>
      ${zones.map(z=>`<p><b style="color:${z.color}">${z.name} · ${z.skill}</b><br>${z.games.map(id=>`<a href="#/exercise/${id}">${esc(games[id-1].name)}</a>`).join(" · ")}</p>`).join("")}
    </details>
  </div>`;
}
export function openPlanet({root,signal,player,f,arrival,part,toast,render}){
  let quest=checkpoint(),feedback="";
  const search=part==="search"&&(quest.step===1||quest.step===2);
  const visiting=part==="visit"&&quest.home===1;
  const found=()=>search&&quest.step===2;
  const model=planetModel(player), n=model.visits.length;
  const gear=loadout(f,settings),trail=currentTrail(player);
  const reduced=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  let state=model.snapshot();
  const arriving=visiting||found()||/^[0-5]$/.test(arrival)&&state.zones[+arrival].count>0;
  let selected=visiting||found()?quest.city:arriving?+arrival:model.latest,tourTimer,replayTimer,viewer;
  render(markup(model,state,gear.ship,search,quest));
  const view=root.querySelector(".np-world"),$=q=>view.querySelector(q);
  const button=k=>$('[data-action-np="'+k+'"]');
  const slider=$("[data-timeline]"),present=$("[data-present]");
  const announce=s=>$(".np-reading").textContent=s;
  const tabs=[...view.querySelectorAll("[data-region]")];
  const pins=[...view.querySelectorAll("[data-pin]")];
  if(!search)score(selected);
  const date=new Intl.DateTimeFormat("en-AU",{dateStyle:"medium",timeZone:"UTC"});
  function refresh(){
    const zone=state.zones[selected];
    view.style.setProperty("--tint",zone.color);
    const here=state.step===n&&quest.home===1&&quest.city===selected;
    $(".np-detail").innerHTML=search?searchPanel(quest,zone,feedback):panel(zone,state.step<n)+
      (here?'<a href="#/other/signal" class="np-meet">'+ico("user",16)+' Meet your double</a>':"");
    $("[data-summary]").textContent=search?(found()?"Signal found":"Find your double"):state.lit+" of 6 regions lit · "+sessionText(state.step);
    for(const r of state.zones){
      const tab=tabs[r.i],pin=pins[r.i];
      tab.setAttribute("aria-pressed",String(r.i===selected));
      const home=(found()||quest.home===1)&&quest.city===r.i&&state.step===n;
      const lit=!!(quest.marks&(1<<r.i))&&state.step===n;
      const mark=home?", your double":lit?", beacon lit":"";
      tab.classList.toggle("np-marked",lit||home);
      pin.classList.toggle("np-resident",home);
      pin.classList.toggle("np-collected",lit);
      pin.setAttribute("aria-label","Fly to "+r.name+", "+r.skill+mark);
      tab.setAttribute("aria-label",r.name+", "+r.skill+", level "+r.level+mark);
      tab.querySelector("b").textContent=search?r.name:r.level+"/4";
      pin.classList.toggle("np-lit",r.count>0);
      pin.setAttribute("aria-pressed",String(r.i===selected));
    }
    slider.value=state.step;
    slider.setAttribute("aria-valuetext",sessionText(state.step));
    $("output").textContent=state.step+" / "+n;
    const current=state.visit;
    let caption="Complete your first session to bring a region to life.";
    if(current){
      const {i,run}=current,z=state.zones[i];
      const when=globalThis.NeuroforgeProgress.sessionDay(run);
      const day=Date.parse(when);
      caption=(Number.isFinite(day)?date.format(day):date.format(Date.parse(run.date)))+" · "+games[run.game-1].name+" powered "+z.name;
    }else if(n)caption="Before your first session";
    $("[data-caption]").textContent=caption;
    $(".np-story span").textContent=caption;
    present.disabled=state.step===n;
    button("replay").disabled=!n;
  }
  refresh();
  function choose(i,close=false,pulse=false){
    if(i!==selected)feedback="";
    selected=i;refresh();
    viewer.centre(i,close,pulse);
  }
  viewer=scene(view,{signal,reduced,regions:state.zones,loadout:gear,levels:deriveHangar(player).levels,
    satellites:model.satellites,trail:worlds[trail]?.[4],selected,arriving,choose,
    onMap:()=>location.hash=found()?"/universe/signal":"/universe/map",announce});
  function stopTour(){
    clearInterval(tourTimer);tourTimer=null;
    button("tour").setAttribute("aria-pressed","false");
    button("tour").querySelector("span").textContent="Tour";
    button("tour").setAttribute("aria-label","Tour the planet");
  }
  function stopReplay(){
    clearInterval(replayTimer);replayTimer=null;
    $(".np-story").hidden=true;
    button("replay").setAttribute("aria-pressed","false");
    button("replay").setAttribute("aria-label","Replay planet history");
  }
  function step(to){
    state=model.snapshot(to);viewer.setRegions(state.zones);
    choose(state.visit?.i??0,false,!!state.visit);
    if(to===n)stopReplay();
  }
  function travel(){
    if(tourTimer){stopTour();return}
    stopReplay();
    const next=()=>choose((selected+1)%6,true);
    next();
    button("tour").setAttribute("aria-pressed","true");
    button("tour").setAttribute("aria-label","End tour");
    button("tour").querySelector("span").textContent="Stop";
    tourTimer=setInterval(next,5200);
  }
  function replay(){
    if(replayTimer){stopReplay();return}
    if(state.step===n)step(0);
    $(".np-story").hidden=false;
    $(".np-stage").scrollIntoView({block:"start",behavior:reduced?"instant":"smooth"});
    button("replay").setAttribute("aria-pressed","true");
    button("replay").setAttribute("aria-label","Pause planet history");
    replayTimer=setInterval(()=>step(Math.min(n,state.step+Math.ceil(n/32))),n<14?1450:800);
  }
  slider.addEventListener("input",()=>{stopTour();stopReplay();step(+slider.value)},{signal});
  const halt=()=>{stopTour();stopReplay()};
  signal.addEventListener("abort",halt,{once:true});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)halt()},{signal});
  for(const k of ["pointerdown","wheel","keydown"])$(".np-drag").addEventListener(k,halt,{signal});
  view.addEventListener("click",e=>{
    const el=e.target.closest("button");
    if(!el)return;
    const {actionNp:action,region,pin}=el.dataset;
    if(action==="tour")return travel();
    stopTour();
    if(action==="replay")return replay();
    stopReplay();
    if(search&&(action==="scan"||action==="hint")&&quest.step===1){
      const dest=state.zones[quest.city];
      if(action==="hint")feedback="Look for "+dest.skill+" in "+dest.name+".";
      else{
        quest=scan(quest,selected);
        if(found()){
          if(!commit(quest))toast("Storage unavailable. Continue in this tab.");
          feedback=dest.skill+" · Signal traced to the star map";
        }else feedback=direction(state.zones[selected],dest);
        viewer.centre(selected,found(),found());
      }
      refresh();
      $(".np-actions :first-child").focus({preventScroll:true});
      return;
    }
    if(region!==undefined||pin!==undefined){
      choose(+(region??pin),pin!==undefined||+region===selected);
      if(!search&&region!==undefined&&$(".np-stage").getBoundingClientRect().top<-64)
        $(".np-stage").scrollIntoView({behavior:reduced?"instant":"smooth",block:"start"});
    }else if(action==="focus")viewer.centre(selected,true);
    else if(action==="now"||el===present)step(n);
    else if(action==="stop")button("replay").focus({preventScroll:true});
    else viewer.action(action);
  },{signal});
}
