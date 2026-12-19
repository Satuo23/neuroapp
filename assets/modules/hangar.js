import { games, settings, write, esc } from "./data.js";
import { icon } from "./icons.js";
import { bosses,ships,engines,journey,loadout,sprite,vessel } from "./fleet.js";
import { stageStyle } from "./stages.js";
const panels=[["ships","Hangar"],["bosses","Bosses"],["escape","Adventure"]];
const link=(game,text)=>`<a class="fx-play" href="#/exercise/${game}">${icon("play",15)} ${esc(text)}</a>`;
const heading=(small,title)=>`<div class="fx-kicker">${small}</div><h1>${title}</h1>`;
const count=(n,goal)=>Math.min(n,goal)+"/"+goal;
function shipPanel(f,previewOnly=false){
  const {ship,engine}=loadout(f,settings),craft=ships[ship],trail=engines[engine];
  const shipGoals=["Standard issue","Earn all three flight seals in one Lightspeed run.",
    `All three seals in ${count(f.seals,3)} runs on ${count(f.days.size,2)} days.`,"Finish Escape from Velocity City.","Win three planetary cups.","Win all five planetary cups."];
  const engineGoals=["Standard issue",count(f.clean,10)+" clean launches",count(f.trophies.filter(Boolean).length,2)+" bosses defeated","Defeat Sovereign"];
  const header=`<section class="fx-hero fx-ship" style="--hue:${craft.color}">
    <div>${heading("Lightspeed · "+craft.title,craft.name)}
    <p>${trail.name} engines · ${f.clean} clean launches</p>${link(16,"Fly "+craft.name)}</div>
    <div class="fx-podium">${vessel(ship,engine)}</div>
  </section>`;
  if(previewOnly)return header;
  return header+`<div class="fx-heading"><h2>Spacecraft</h2><small>${f.ships.filter(Boolean).length} / ${ships.length} collected</small></div>
  <div class="fx-grid">${ships.map((x,i)=>`<button type="button" class="fx-item" style="--hue:${x.color}" data-ship-choice="${i}" aria-pressed="${ship===i}" ${f.ships[i]?"":"disabled"}>
    <div class="fx-art">${sprite(i+4)}</div><b>${x.name}</b><small>${f.ships[i]?ship===i?"✓ Equipped":"Equip ship":shipGoals[i]}</small></button>`).join("")}</div>
  <div class="fx-heading"><h2>Engine trails</h2><small>Cosmetic only</small></div>
  <div class="fx-grid fx-engines">${engines.map((x,i)=>`<button type="button" style="--hue:${x.color}" class="fx-item" data-engine-choice="${i}" aria-pressed="${engine===i}" ${f.engines[i]?"":"disabled"}>
    <span class="fx-streak"></span><b>${x.name}</b><small>${f.engines[i]?engine===i?"✓ Equipped":"Equip trail":engineGoals[i]}</small></button>`).join("")}</div>
  <p class="fx-info">Two clean launches on each planet earn all three seals. Ship and engine choices leave the timing, difficulty and score unchanged.</p>`;
}
export function cabinet(f){
  const {week,title,rule}=f.contract;
  const won=f.weeks.has(week);
  return `<section class="fx-hero fx-king" style="--hue:#ffda8a">
    <div>${heading("Weekly boss · "+title,"Sovereign")}
      <p>${won?"Crown secured. Your Solar flare trail is ready in the Hangar.":"Stop all three bosses in one Firewall run. "+rule}</p>
      ${link(4,won?"Defend the crown":"Face the bosses")}
    </div><div class="fx-podium">${sprite(3)}</div>
  </section>
  <div class="fx-heading"><h2>Trophy cabinet</h2><small>${f.trophies.filter(Boolean).length}/3 bosses · ${f.weeks.size} weekly crown${f.weeks.size===1?"":"s"}</small></div>
  <div class="fx-grid">${bosses.map((b,i)=>{
    const earned=i===3?f.weeks.size:f.trophies[i];
    const status=i===3?(won?"Crowned this week":"Weekly challenge"):f.elite[i]?"Elite crest ×"+f.elite[i]:earned?"Trophy earned":"Undefeated";
    return `<article class="fx-item fx-medal" style="--hue:${b.color}" data-earned="${!!earned}">
      <div class="fx-art">${sprite(i)}</div><span>${status}</span><b>${b.name}</b>
      <small>${earned?earned+" "+(earned===1?"victory":"victories")+" · ":""}${b.power}</small>
      <p>${i===3?"Win a crown to unlock Solar flare. A new challenge arrives each Monday.":b.rule}</p>
      <q>${b.quote}</q></article>`;
  }).join("")}</div>
  <p class="fx-info">Six correct decisions and both locks held stop each boss. Break its special defence in the same wave for an elite crest. The weekly fight runs automatically in both Visual and Auditory modes.</p>`;
}
export function adventure(f){
  const current=journey[f.stage];
  return `<section class="fx-hero fx-escape" style="--hue:#a5f6ea">
    <div>${heading(f.laps?"Escape complete · Replay "+f.laps:"Four-game adventure","Escape from Velocity City")}
    <p>${current.story}</p>${link(current.id,(f.stage?"Continue · ":"Launch · ")+games[current.id-1].name)}</div>
    <div class="fx-podium">${vessel(3,3)}</div></section>
    <div class="fx-heading"><h2>Flight path</h2><small>${f.stage}/4 steps · ${f.laps} escape${f.laps===1?"":"s"}</small></div>
    <div class="fx-route">${journey.map((step,i)=>`<a class="fx-step" href="#/exercise/${step.id}" style="${stageStyle(step.id,true)}" ${f.stage===i?'aria-current="step"':""}>
        <div><span>${i<f.stage?"✓ Cleared":i===f.stage?"Next · 0"+(i+1):"0"+(i+1)}</span><b>${step.name}</b><small>${games[step.id-1].name}</small></div>
        ${icon("arrow",18)}</a>`).join("")}</div>
    <a href="#/hangar/ships" class="fx-link">${sprite(7)}<div><b>${f.laps?"Phoenix unlocked":"Reward · Phoenix"}</b>
    <small>${f.laps?"Select your legendary ship in the Hangar.":"Finish the four games in order. Continue across days or play other games between chapters."}</small></div>${icon("chev",18)}</a>
    <p class="fx-info">Completed training and ghost races advance your flight path. Tutorials, partial runs and assessments stay separate. After each escape you can fly the route again.</p>`;
}
export function hangarView(f,part){
  const panel=panels.some(([name])=>part===name)?part:"ships";
  return `<div class="fx-hub"><div class="fx-nav" role="navigation" aria-label="Fleet">
    ${panels.map(([name,title])=>`<a href="#/hangar/${name}" ${name===panel?'aria-current="page"':""}>${title}</a>`).join("")}
    </div>${panel==="bosses"?cabinet(f):panel==="escape"?adventure(f):shipPanel(f)}</div>`;
}
export function connectHangar(root,f,toast){
  const hub=root.querySelector(".fx-hub");
  hub.onclick=e=>{
    const choice=e.target.closest("[data-ship-choice],[data-engine-choice]");
    if(!choice||choice.disabled||choice.getAttribute("aria-pressed")==="true")return;
    const ship=choice.hasAttribute("data-ship-choice");
    const key=ship?"ship":"engine",attr="data-"+key+"-choice",i=Number(choice.getAttribute(attr));
    if(!(ship?f.ships:f.engines)[i])return;
    const saved=write("settings",{...settings,[key]:i});
    if(!saved&&!globalThis.NeuroforgeAccounts.user)return toast("Check browser storage.");
    settings[key]=i;
    hub.querySelector(".fx-hero").outerHTML=shipPanel(f,true);
    for(const b of hub.querySelectorAll("["+attr+"]:not(:disabled)")){
      b.setAttribute("aria-pressed",String(b===choice));
      b.querySelector("small").textContent=b===choice?"✓ Equipped":(ship?"Equip ship":"Equip trail");
    }
    toast((ship?ships:engines)[i].name+" equipped"+(saved?".":" for this visit."));
  };
}
export function shortLink(where,f){
  let art=7,href="escape",title="Escape from Velocity City",note=f.stage+"/4 · Next up · "+games[journey[f.stage].id-1].name;
  if(where===4){
    art=3;href="bosses";title="Weekly boss · Sovereign";
    note=f.weeks.has(f.contract.week)?"Crown earned · See trophy cabinet":"Stop all three in one run. "+f.contract.rule;
  }else if(where===16){
    const {ship,engine}=loadout(f,settings);art=ship+4;href="ships";
    title="Hangar · "+ships[ship].name;note=engines[engine].name+" engines · Change ship or trail";
  }
  return `<a class="fx-link" href="#/hangar/${href}">${sprite(art)}<div><b>${title}</b><small>${note}</small></div>${icon("chev",18)}</a>`;
}

export function missionCard(s,f){
  const event=f.events.get(s.id);
  if(!event)return "";
  const {chapter,rewards,crown,contract}=event;
  let block="";
  if(chapter!=null){
    const next=journey[chapter+1];
    const href=next&&f.stage===chapter+1?"exercise/"+next.id:"hangar/"+(next?"escape":"ships");
    block=`<a class="fx-link fx-chapter" href="#/${href}">${sprite(7)}<div>
    <b>${next?"Escape · "+(chapter+1)+"/4 · "+journey[chapter].name:"Escaped from Velocity City"}</b>
    <small>${journey[chapter].win} ${next&&f.stage===chapter+1?"Next · "+games[next.id-1].name:""}</small></div>${icon("chev",18)}</a>`;
  }
  if(contract||rewards.length){
    const where=contract?"bosses":"ships";
    const title=contract?(crown?"Sovereign defeated":"Sovereign holds the crown"):"Hangar unlock";
    const rule=contract?contract.title+" · "+count(event.score,contract.goal)+" "+contract.unit:"";
    block+=`<a class="fx-link fx-reveal" href="#/hangar/${where}">${sprite(event.art??3)}
      <div><b>${title}</b><small>${[rule,...rewards].filter(Boolean).join(" · ")}</small></div>${icon("chev",18)}</a>`;
  }
  return block;
}
export function photoFinish(s,race){
  if(!race || s.game!==16)return "";
  const {outcome,source,player,ghost,gap,time}=race;
  const label=gap?Math.abs(gap)+" clean "+(Math.abs(gap)===1?"launch":"launches"):time?Math.abs(time)+" ms median gap":"Equal score";
  const line=(run,lane,name,n,lead)=>`<div class="fx-lane"><span>${name} · ${lane.hits}/${run.trials.length} <b>${lane.median==null?"—":lane.median+" ms"}</b></span>
    <div class="fx-bike ${lead?"first":""}">${vessel(run.ship,run.engine,n?"fx-ghost":"")}</div></div>`;
  return `<section class="fx-photo"><div class="fx-kicker">Photo finish · ${label}</div>
    <h2>${outcome>0?"You beat your ghost":outcome<0?"Your ghost wins":"Dead heat"}</h2>
    ${line(s,player,"You",0,outcome>=0)}${line(source,ghost,"Ghost",1,outcome<=0)}
    <small>Clean launches first, then median time. Finish positions show rank.</small></section>`;
}
