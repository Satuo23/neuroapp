import { games,settings,esc,write,read } from "../modules/data.js";
import { ships,engines,loadout } from "../modules/fleet.js";
import { cabinet, adventure } from "../modules/hangar.js";
import { icon } from "../modules/icons.js";
import { tone,unlock } from "../modules/sound.js";
import { deriveHangar } from "./progression.js";

const paths={
  ship:'<path d="M12 2 15 10 22 17v3l-8-3-2 5-2-5-8 3v-3l7-7Z"/><path d="M12 10v4"/>',
  zoom:'<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6m-3-3v6"/>',
  unzoom:'<circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6"/>',
  orbit:'<path d="m5 9 2 4-5-1M6.5 12.5c-2-1-3-2.5-2-4C7 5 17 5 20 9c4 6-7 9-13 7"/><path d="M12 2v20" stroke-dasharray="2 4"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  helm:'<path d="M3 16v-3a9 9 0 1 1 18 0v3M2 19h20M7 16l2-4h6l2 4M6 6l3 3m6 0 3-3"/>',
  shield:'<path d="M12 2 3 6l1 7q1 6 8 9 7-3 8-9l1-7Z"/><path d="m8 12 3 3 5-6"/>',
  chip:'<rect x="5" y="5" width="14" height="14" rx="1"/><path d="M9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M9 9h6v6H9z"/>',
  signal:'<circle cx="12" cy="12" r="1"/><path d="M8 8q-4 4 0 8m8-8q4 4 0 8M5 5Q-2 12 5 19M19 5q7 7 0 14"/>',
  fragment:'<path d="M12 2 3 9l9 13 9-13zM3 9h18M12 2 9 9l3 13 3-13Z"/>',
};
const sym=(k,s=18)=>paths[k]?
  `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths[k]}</svg>`:icon(k,s);
const tabs=[
  ["ships","Flight deck","ship"],["reactor","Neural Reactor","atom"],["echo","Echo Fleet","players"],
  ["omega","Bay 07","fragment"],["bosses","Bosses","shield"],["escape","Adventure","up"]
];
export function deckNav(page){
  return `<nav class="hd-nav" aria-label="Hangar"><strong>${sym("ship",24)}Hangar</strong>
    ${tabs.map(([path,label,key])=>`<a href="#/hangar/${path}" ${page===path?'aria-current="page"':""}>${sym(key,17)}${label}</a>`).join("")}</nav>`;
}
const goals=f=>[
  ["Standard issue","exercise/16"],
  ["Earn all three seals in one Lightspeed run. Make two clean launches on each planet.","exercise/16"],
  [`Earn three seals in each of three runs across two days. ${Math.min(f.seals,3)}/3 runs · ${Math.min(f.days.size,2)}/2 days.`,"exercise/16"],
  ["Finish the four chapters of Escape from Velocity City.","hangar/escape"],
  ["Win three Planetary Cups.","circuit"],["Win all five Planetary Cups.","circuit"]
];
const looks=[
  ["rotate","orbit","Auto-rotate"],["out","unzoom","Zoom out"],["in","zoom","Zoom in"],
  ["home","focus","Reset view"],["pause","pause","Pause motion"]
];
const flightButton=label=>`<button class="hd-btn" data-flight>${sym("helm",21)} ${label}</button>`;
// Opening the hangar and earning permission to fly are separate achievements.
const revealed=m=>m.decoded===5;
function doors(){
  return `<div class="hd-doors" aria-hidden="true">
    <i></i><i></i><b>Ω</b><span>07 &nbsp; / &nbsp; Mirror accepted</span>
  </div>`;
}
function hero(f,m,ship,engine,omega){
  const {found,total,unlocked}=m;
  if(omega)return `<span class="hd-call">${sym(unlocked||revealed(m)?"check":"lock",15)} Bay 07 &nbsp; / &nbsp; ${unlocked?"Cleared":revealed(m)?"Open":"Sealed"}</span>
    <h1>Project Ω</h1>
    <p class="hd-line">Omega · ${found} / ${total} fragments</p>
    <div class="hd-track" aria-hidden="true"><i style="width:${100*found/total}%"></i></div>
    <p class="hd-goal">${unlocked?"Your flight key is complete. Pilot the seventh ship from this bay.":revealed(m)?"The Mirror opened the bay. Collect all "+total+" fragments to fly Omega.":"Finish a session in each game to assemble the flight key."}</p>
    ${unlocked?flightButton("Fly Omega"):revealed(m)?`<a class="hd-btn" href="#/hangar/reactor">${sym("atom")} Neural Reactor</a>`:`<button class="hd-btn" data-scan aria-pressed="false">${sym("focus")} Scan silhouette</button>`}`;
  const craft=ships[ship],owned=f.ships[ship], [goal,path]=goals(f)[ship];
  return `<span class="hd-call"><i></i> Bay 0${ship+1} &nbsp; / &nbsp; ${owned?"Equipped":"Locked preview"}</span>
    <h1>${craft.name}</h1>
    <p class="hd-line">${craft.title} · ${engines[engine].name} trail</p>
    ${owned?`<div class="hd-actions">${flightButton("Enter cockpit")}<a href="#/exercise/16">Fly Lightspeed ${sym("arrow",16)}</a></div>`:
      `<p class="hd-goal">${goal}</p><a class="hd-btn" href="#/${path}">Start challenge ${sym("arrow",18)}</a>`}
  `;
}
function stage(f,m,ship,engine,omega){
  const locked=omega&&!m.unlocked&&!revealed(m);
  return `<section class="hd-stage${omega?" hd-omega":""}${locked?" hd-sealed":""}" aria-label="Spacecraft viewer">
    <div class="hd-sky"></div>
    <div class="hd-window">
      <div class="hd-pad" aria-hidden="true"><div><i></i></div></div>
      <img class="hd-poster" alt="" src="./assets/hangar/hull-${ship}.webp">
      <div class="hd-object"></div>
      <div class="hd-reticle" hidden aria-hidden="true"></div>
      ${omega&&!revealed(m)?"":'<button class="hd-inspect" data-inspect aria-pressed="false">'+sym("sliders",16)+' Inspect systems</button>'}
      <div class="hd-input" role="group" tabindex="0" aria-label="Rotate spacecraft with a drag or arrow keys. Use plus or minus to zoom and Home to reset."></div>
      <div class="hd-viewtools">
        <small>${sym("orbit",20)} Drag to rotate</small>
        <div>${looks.map(([key,glyph,name])=>`<button data-look="${key}" title="${name}" aria-label="${name}">${sym(glyph,19)}${key==="pause"?sym("play",18):""}</button>`).join("")}</div>
      </div>
      <div class="hd-net" role="status">Still preview</div>
    </div>
    <div class="hd-spec" aria-live="polite">${hero(f,m,ship,engine,omega)}</div>
    ${omega&&revealed(m)?doors():""}
  </section>`;
}
function collection(f,m,ship,engine){
  const trails=["Standard","10 clean launches","Defeat two different bosses","Win a weekly crown"];
  return `<section class="hd-collection">
    <header class="hd-label"><h2>Spacecraft</h2><span>${f.ships.filter(Boolean).length+Number(m.unlocked)} / 7 unlocked</span></header>
    <div class="hd-fleet">
    ${ships.map((s,i)=>`<button data-craft="${i}" aria-label="${f.ships[i]?"Equip":"Preview locked"} ${s.name}" aria-pressed="${ship===i}" style="--paint:${s.color}">
      <span>0${i+1}</span>${sym(f.ships[i]?"check":"lock",14)}
      <img src="./assets/hangar/hull-${i}.webp" alt=""><b>${s.name}</b>
    </button>`).join("")}
    <a href="#/hangar/omega" aria-label="Bay 07 · ${m.found} of ${m.total} Omega fragments" style="--paint:#c39afc">
      <span>07</span>${sym(m.unlocked?"check":revealed(m)?"orbit":"lock",14)}
      <i>Ω</i><b>${m.unlocked?"Omega":revealed(m)?"Bay open":m.found+" / "+m.total}</b>
    </a></div>
    <header class="hd-label"><h2>Engine trails</h2><span>${f.engines.filter(Boolean).length} / 4 unlocked</span></header>
    <div class="hd-trails">${engines.map((e,i)=>`<button style="--paint:${e.color}" data-trail="${i}" ${f.engines[i]?"":"disabled"} aria-pressed="${i===engine}">
      <i></i><b>${e.name}</b>${sym(f.engines[i]?"check":"lock",14)}
      <small>${f.engines[i]?(engine===i?"Equipped":"Equip trail"):trails[i]}</small>
    </button>`).join("")}</div></section>`;
}
const enhancements=["Vector rings","Reactor coils","Sensor fins","Memory banks","Armour plates","Signal antennae"];
function systems(m){
  return `<section class="hd-evolution"><header class="hd-label"><h2>Ship evolution</h2><span>${m.levels.reduce((a,b)=>a+b,0)} / 18 upgrades</span></header>
    <p>Complete 1, 5 and 15 sessions per system to upgrade your ships. Choose a system to start a recommended game. Upgrades don’t change scores.</p>
    <div class="hd-systems">${m.systems.map((s,i)=>`<a style="--paint:${s.color}" href="#/exercise/${s.game}">
      <div>${sym(["bolt","atom","focus","chip","shield","signal"][i],21)} <b>${s.name}</b><span>${s.level}/3</span></div>
      <div class="hd-steps">${[1,2,3].map(j=>`<i class="${j<=s.level?"lit":""}"></i>`).join("")}</div>
      <small>${enhancements[i]} · ${s.next===null?"Max level":s.count+" / "+s.next+" runs"}</small>
      <strong>${esc(games[s.game-1].name)} ${sym("arrow",16)}</strong>
    </a>`).join("")}</div></section>`;
}
const messages=[
  "A second heartbeat. Something in the dark is answering our scans.",
  "We found the first nine flight logs. Each was signed by a different pilot. They all have your name.",
  "The oldest log is dated tomorrow. It contains a map back to this station.",
  "The bay is empty on every camera except yours. The ship is waiting for a memory.",
  "Signal decoded. The seventh ship has been mapping your flight path since your first launch. Welcome back, pilot."
];
function fragments(m){
  const log=revealed(m)?`<section class="hd-log hd-message">
    <div><span>${sym("signal",17)} The Mimic &nbsp; / &nbsp; Final transmission</span>
      <p>“That heartbeat you followed through the dark was yours. I saved a seat for you.”</p></div>
    <button type="button" data-reveal>${sym("play",15)} Replay opening</button>
    <a href="#/mimic/archive">View specimens ${sym("arrow",15)}</a>
    </section>`:`<section class="hd-log"><span>${sym("signal",17)} Transmission 0${1+Math.floor(m.found/10)}</span><p>${messages[Math.floor(m.found/10)]}</p></section>`;
  return `${log}
    <section class="hd-log hd-message"><div><span>${sym("signal",16)} Flight recorder</span>
      <p>Seven memories survived the jump. Recover them to meet the pilot on the other side.</p></div>
      <a href="#/omega">The Omega Paradox ${sym("arrow",15)}</a>
      <a href="#/other">The Other You ${sym("arrow",15)}</a></section>
    <section><header class="hd-label"><h2>Flight key</h2>${m.unlocked?'<span>All fragments recovered</span>':'<button data-filter-parts aria-pressed="false">Show missing</button>'}</header>
    <p class="hd-sub">Each game holds one fragment. Finish a full training session to recover it. Replays keep building your ship systems.</p>
    <div class="hd-parts">${m.parts.map((p,i)=>`<a href="#/exercise/${p.game}" data-found="${p.found}" style="--paint:${m.systems[p.system].color}">
      <small>${String(i+1).padStart(2,"0")}</small><span>${esc(p.name)}</span>${sym(p.found?"check":"arrow",16)}
      <em class="sr-only">${p.found?"Recovered":"Missing"}</em>
    </a>`).join("")}</div></section>`;
}
export function fleetView(f,model,omega=false){
  const {ship,engine}=loadout(f,settings);
  return stage(f,model,omega?6:ship,engine,omega)+(omega?fragments(model):collection(f,model,ship,engine)+systems(model));
}

function connectDeck(container,m,omega,{f,signal,loadGameStyle,toast}){
  const $=q=>container.querySelector(q),frame=$(".hd-stage");
  const current=loadout(f,settings);
  let ship=omega?6:current.ship,engine=current.engine,viewer,closeFlight;
  const reduced=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  let inspecting=-1,preview=false;
  const options=()=>({ship,engine,levels:m.levels.map((l,i)=>preview&&i===inspecting?(l===3?0:l+1):l)});
  function inspection(){
    const s=m.systems[inspecting];
    const target=preview?(s.level===3?0:s.level+1):s.level;
    return `<span class="hd-call">${omega?"Omega":ships[ship].name} / ${preview?"Preview":"Installed"}</span>
      <h1>${s.name}</h1>
      <p class="hd-line">${enhancements[inspecting]} · Level ${target}</p>
      <div class="hd-select">${m.systems.map((obj,i)=>`<button type="button" data-system="${i}" aria-label="Inspect ${obj.name}" title="${obj.name}" aria-pressed="${i===inspecting}" style="--paint:${obj.color}">${sym(["bolt","atom","focus","chip","shield","signal"][i],18)}</button>`).join("")}</div>
      <p class="hd-goal">${s.next?s.count+" of "+s.next+" runs toward level "+(s.level+1)+".":"All three upgrades installed."}</p>
      <button data-next-level class="hd-btn" aria-pressed="${preview}">${preview?"Restore current level":s.level===3?"View original":"Preview next level"}</button>`;
  }
  function syncInspection(moveCamera=true){
    const panel=$(".hd-spec"),active=inspecting>=0;
    frame.classList.toggle("hd-inspecting",active);
    if(active)frame.style.setProperty("--accent",m.systems[inspecting].color);
    else frame.style.removeProperty("--accent");
    const trigger=$("[data-inspect]");
    trigger.setAttribute("aria-pressed",String(active));
    trigger.innerHTML=active?sym("close",17)+" End inspection":sym("sliders",16)+" Inspect systems";
    panel.innerHTML=active?inspection():hero(f,m,ship,engine,omega);
    viewer?.update(options());
    if(moveCamera)viewer?.inspect(inspecting);
  }
  frame.classList.toggle("hd-still",reduced);
  const gate=$(".hd-doors");
  if(gate){
    gate.hidden=reduced;
    const dismiss=()=>{gate.hidden=true};
    gate.addEventListener("animationend",event=>{
      if(event.target===gate)dismiss();
    },{signal});
    frame.addEventListener("pointerdown",dismiss,{signal});
    frame.addEventListener("focusin",dismiss,{signal});
  }
  import("./scene.js").then(({createBay})=>{
    if(!signal.aborted){
      viewer=createBay(frame,options(),{signal,reduced});
      if(inspecting>=0)viewer.inspect(inspecting);
      viewer.cover(!!closeFlight);
    }
  }).catch(()=>{frame.classList.add("hd-unavailable")});
  function sound(freq){
    if(settings.volume&&settings.effects)unlock().then(ok=>{
      if(ok&&!signal.aborted)tone(freq,.16,0,"sine",0,.13*settings.effects/100,freq*1.5);
    });
  }
  function equip(key,i){
    const saved=write("settings",{...settings,[key]:i});
    if(!saved&&!globalThis.NeuroforgeAccounts?.user){toast("Unable to save. Check browser storage.");return false}
    settings[key]=i;
    if(!saved)toast("Equipped for this visit.");
    return true;
  }
  signal.addEventListener("abort",()=>closeFlight?.(),{once:true});
  async function fly(btn){
    if(omega?!m.unlocked:!f.ships[ship])return;
    btn.disabled=true;
    try{
      const [{openCockpit}]=await Promise.all([import("./cockpit.js"),loadGameStyle("hangar/cockpit.css")]);
      if(signal.aborted||!btn.isConnected)return;
      viewer?.cover(true);
      closeFlight=openCockpit({...options(),reduced,unlocked:m.unlocked,onClose(){
        closeFlight=null;viewer?.cover(false);
        if(!signal.aborted)btn.focus({preventScroll:true});
      }});
    }catch{
      viewer?.cover(false);
      if(!signal.aborted)toast("Cockpit unavailable. Reconnect and try again.");
    }finally{btn.disabled=false}
  }
  container.addEventListener("click",e=>{
    const b=e.target.closest("button");if(!b||b.disabled)return;
    if(b.hasAttribute("data-reveal")&&gate){
      if(inspecting>=0){inspecting=-1;preview=false;syncInspection()}
      frame.scrollIntoView({block:"nearest",behavior:"instant"});
      gate.hidden=true;
      void gate.offsetWidth;
      gate.hidden=false;sound(164);return;
    }
    if(b.hasAttribute("data-inspect")){
      inspecting=inspecting<0?0:-1;preview=false;syncInspection();sound(292);return;
    }
    if(b.hasAttribute("data-system")){
      inspecting=+b.dataset.system;preview=false;syncInspection();sound(370);
      $('[data-system="'+inspecting+'"]').focus({preventScroll:true});return;
    }
    if(b.hasAttribute("data-next-level")){
      preview=!preview;syncInspection(false);sound(preview?523:292);
      $("[data-next-level]").focus({preventScroll:true});return;
    }
    if(b.hasAttribute("data-flight"))return void fly(b);
    if(b.hasAttribute("data-scan")){
      const on=frame.classList.toggle("hd-scanning");
      b.setAttribute("aria-pressed",String(on));
      b.innerHTML=sym("focus")+" "+(on?"End scan":"Scan silhouette");
      sound(on?230:130);return;
    }
    if(b.hasAttribute("data-filter-parts")){
      const on=$(".hd-parts").classList.toggle("missing");
      b.setAttribute("aria-pressed",String(on));
      b.textContent=on?"Show all":"Show missing";return;
    }
    if(b.hasAttribute("data-craft")){
      const i=Number(b.dataset.craft);
      if(!ships[i]||(f.ships[i]&&!equip("ship",i)))return;
      ship=i;
      for(const el of container.querySelectorAll("[data-craft]"))el.setAttribute("aria-pressed",String(+el.dataset.craft===i));
      $(".hd-poster").src="./assets/hangar/hull-"+i+".webp";
      sound(f.ships[i]?330:145);
    }else if(b.hasAttribute("data-trail")){
      const i=+b.dataset.trail;
      if(!f.engines[i]||!equip("engine",i))return;
      engine=i;sound(460);
      for(const el of container.querySelectorAll("[data-trail]:not(:disabled)")){
        const selected=+el.dataset.trail===engine;
        el.setAttribute("aria-pressed",String(selected));
        el.querySelector("small").textContent=selected?"Equipped":"Equip trail";
      }
    }else return;
    preview=false;
    if(inspecting>=0){inspecting=-1;syncInspection()}
    else{
      $(".hd-spec").innerHTML=hero(f,m,ship,engine,omega);
      viewer?.update(options());
    }
    if(frame.getBoundingClientRect().top<0)frame.scrollIntoView({block:"start",behavior:reduced?"instant":"smooth"});
  },{signal});
}
const cultures=[
  ["Lumen","#76ebff","#9e80ff",6],
  ["Prism","#83ffd4","#32ccef",3],
  ["Eidolon","#ff8bfb","#7662ff",11],
  ["Chorus","#ff997d","#ffe596",7],
  ["The Mirror","#f1eeff","#b674ff",5]
];
function spore(i){
  const n=cultures[i][3];
  const shell=[
    "M0 0Q-18-20 0-38Q18-20 0 0Z",
    "M0 0L-23-18 0-41 23-18Z",
    "M0 0Q24-17 0-39Q-10-17 0 0Z",
    "M0 0C-8-18-22-38 0-33Q14-15 0 0Z",
    "M0 0C-35-8-11-45 0-35C22-23 18-10 0 0Z"
  ][i];
  return `<svg aria-hidden="true" viewBox="-50 -50 100 100" fill="none">
    <circle r="45" stroke="currentColor" stroke-dasharray="1 5" opacity=".6"/>
    <g class="hd-fronds">${Array.from({length:n},(_,j)=>`<g transform="rotate(${360*j/n})">
      <path d="${shell}" fill="var(--inner)" fill-opacity=".21" stroke="currentColor"/>
      <path d="${shell}" transform="scale(.7)" stroke="var(--inner)" stroke-width="2"/>
      <circle cy="-35" r="1.65" fill="#fff"/></g>`).join("")}</g>
    <g class="hd-heart"><circle r="13" fill="var(--inner)" stroke="currentColor" stroke-width="2"/>
    <circle r="8" fill="#060d25"/><circle r="4" fill="white"/></g></svg>`;
}
export function specimenRack(decoded){
  if(!Number.isInteger(decoded)||decoded<1||decoded>5)return "";
  return `<section class="hd-colony${settings.motion?" hd-still":""}" aria-label="Decoded organisms">
    <header class="hd-label"><h2>The Mimic</h2><span>${decoded} / 5 linked</span></header>
    <p class="hd-sub">These organisms now draw power from your reactor. Select one to inspect it.</p>
    <div class="hd-specimens">${cultures.map(([name,a,b],i)=>i>=decoded?
      `<div aria-label="Level ${i+1} waiting for signal">${sym("lock",19)}<small>0${i+1}</small></div>`:
      `<a href="#/mimic/archive/${i+1}" style="--paint:${a};--inner:${b};--period:${29-i*3}s">${spore(i)}<b>${name}</b></a>`
    ).join("")}</div>
    <footer><a href="#/mimic">Neural Scanner ${sym("arrow",15)}</a>
      ${decoded===5?`<a href="#/hangar/omega">${sym("fragment",16)} Bay 07 open</a>`:'<a href="#/mimic/archive">Specimen archive</a>'}
    </footer>
  </section>`;
}
export async function showBay(context){
  const {root,f,part,player,renderBay,loadGameStyle,signal}=context;
  const page=tabs.some(t=>t[0]===part)?part:"ships";
  const model=deriveHangar(player);
  const decoded=read("mimic",null)?.cleared;
  model.decoded=Number.isInteger(decoded)&&decoded>0&&decoded<=5?decoded:0;
  let markup,connect;
  if(page==="reactor"){
    const [{reactorView,connectReactor}]=await Promise.all([import("./reactor.js"),loadGameStyle("hangar/reactor.css")]);
    markup=reactorView(model)+specimenRack(model.decoded);connect=connectReactor;
  }else if(page==="echo"){
    const [{echoView,connectEcho}]=await Promise.all([import("./echo.js"),loadGameStyle("hangar/echo.css")]);
    markup=echoView(model);connect=connectEcho;
  }else if(page==="bosses"||page==="escape"){
    markup='<div class="fx-hub">'+(page==="bosses"?cabinet(f):adventure(f))+'</div>';
  }else markup=fleetView(f,model,page==="omega");
  if(signal.aborted)return;
  renderBay('<div class="hd-bay">'+deckNav(page)+'<div class="hd-panel">'+markup+'</div></div>');
  const container=root.querySelector(".hd-panel");
  if(connect){
    const stop=connect(container,model);
    if(typeof stop==="function")signal.addEventListener("abort",stop,{once:true});
  }else if(page==="omega"||page==="ships")connectDeck(container,model,page==="omega",context);
}
