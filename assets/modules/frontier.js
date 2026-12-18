import { adventure,planets,phases,chapters,endings } from "./frontier-state.js";
import { read,settings,games,esc } from "./data.js";
import { loadout,ships,sprite,journey } from "./fleet.js";
import { stamp } from "./pilot.js";
import { icon } from "./icons.js";
import { nextGames } from "./victory.js";
import { stageStyle } from "./stages.js";
import { canPlay } from "./membership.js";

const paths={
  prix:["Grand Prix","Lightspeed",16],
  gauntlet:["Boss Universe","Impulse Firewall",4],
  circuit:["Planetary Cups","Lightspeed",16],
  revenge:["Sovereign’s Revenge","Impulse Firewall",4],
  transmission:["The Last Transmission","The Infinite Archive",32]
};
export function mobileNav(active){
  const current=active;
  return `<nav class="ft-nav" aria-label="Quick links">${[["home","Home","gamepad"],["universe","Universe","atom"],["hangar","Hangar","layers"],["profile","Profile","star"]].map(([path,title,glyph])=>
    `<a href="#/${path}" ${path===current?'aria-current="page"':""}>${icon(glyph,19)}${title}</a>`).join("")}</nav>`;
}
export function bookList(){
  const race=adventure(read,"circuit"),boss=adventure(read,"revenge"),file=adventure(read,"transmission");
  const prix=adventure(read,"prix"),gauntlet=adventure(read,"gauntlet"),stage=prix.scores.filter(Boolean).length;
  return [
    ["prix",prix,stage,5,planets[Math.min(stage,4)][0]+" Grand Prix","Race five pilots. Bank your best time on every planet to win this month’s trophy."],
    ["gauntlet",gauntlet,gauntlet.cleared,6,["Phantom","Hydra","Chronos","Mirage Prime","Eclipse","The Architect"][gauntlet.cleared],"Read the lanes, outsmart six guardians and unlock Endless Survival."],
    ["circuit",race,race.cups,5,planets[Math.min(race.cups,4)][0]+" Cup","Beat a rival in two sectors to take the planet. Win new ships for your Hangar."],
    ["revenge",boss,boss.phase,3,phases[boss.phase],"Face Sovereign in a three-phase duel. Read the packets and protect the relay."],
    ["transmission",file,file.step,5,chapters[file.step],"Follow a missing reporter through five language games. Your leads change the ending."]
  ].map(([key,state,i,total,title,story])=>({key,state,i,total,title,story,at:state.at,
    done:i===total||key==="revenge"&&state.wins&&i===0,
    name:paths[key][0],origin:paths[key][1],game:paths[key][2]}));
}
export function eventRow(filter="",heading=true){
  const events=bookList().filter(item=>!filter||filter.split(" ").includes(item.key));
  return `<section class="ft-events">${heading?'<h2>Special events</h2>':""}<div class="ft-posters">${events.map(({key,origin,name,done,state,i,total,title})=>{
    const status=done?(key==="gauntlet"?"Endless Survival":key==="prix"?"Season standings":key==="circuit"?"Champion · 5 cups":key==="transmission"?endings[state.ending-1]+" · Reopen case":"Crown won · Rematch"):
      state.at?i+"/"+total+" · "+title:origin;
    return `<a href="#/${key}" class="ft-poster ft-${key}">
      <span><small>${esc(status)}</small><strong>${name}</strong></span>${icon("arrow",16)}</a>`;
  }).join("")}</div></section>`;
}
export function resumePoint(player,collection){
  const options=bookList().filter(b=>b.at&&!b.done);
  if(collection.stage){
    const {id,name,story}=journey[collection.stage];
    const run=player.runs.findLast(s=>collection.events.get(s.id)?.chapter===collection.stage-1);
    options.push({key:"exercise/"+id,game:id,at:Date.parse(run.date),i:collection.stage,total:4,
      name:"Escape from Velocity City",title:name,story,action:"Continue with "+games[id-1].name});
  }
  return options.sort((a,b)=>b.at-a.at)[0];
}
export function homeExtras(context,player,f){
  const last=player.runs.at(-1),award=last&&player.awards.get(last.id);
  const resume=resumePoint(player,f);
  const {ship}=loadout(f,settings);
  const latest=bookList().filter(b=>b.at).sort((a,b)=>b.at-a.at)[0];
  const recent=latest&&(!last||latest.at>Date.parse(last.date))&&
    (latest.key==="prix"?latest.i+" / 5 Grands Prix":latest.key==="gauntlet"?latest.i+" / 6 bosses defeated":latest.key==="circuit"?latest.state.cups+" / 5 cups won":latest.key==="revenge"?
      (latest.state.wins?"Eclipse crest":"Phase "+(latest.i+1)):(latest.state.archive&6?"Archive detective":"Case · "+latest.i+"/5"));
  const badge=recent||award?.unlocks.at(-1)?.name||player.earned.size+" badges";
  const pick=last?nextGames(last,player,context.plan)?.picks.find(p=>p.id!==resume?.game):latest&&{
    id:latest.game,tag:"Training session",reason:"Set a personal best in "+games[latest.game-1].name+"."};
  context.resume=resume?`<a href="#/${resume.key}" class="ft-resume" style="${resume.key==="gauntlet"?"--panorama:url(./apex/boss-"+resume.i+".webp)":["circuit","prix"].includes(resume.key)?"--panorama:url(./frontier/"+Math.min(resume.i,4)+".webp)":resume.key==="revenge"?"--panorama:url(./frontier/5.webp)":stageStyle(resume.game,true)}">
    <span class="ft-topline">Adventure · ${resume.i}/${resume.total} complete</span>
    <div class="ft-copy"><small>${resume.name}</small><h2>${resume.title}</h2>
    <p>${resume.story}</p><div class="ft-line">${Array.from({length:resume.total},(_,i)=>`<i class="${i<resume.i?"on":""}"></i>`).join("")}</div>
    <strong class="ft-go">${resume.action||"Continue adventure"} ${icon("arrow",18)}</strong></div></a>`:"";
  const personal=last||latest?`<div class="ft-personal">
    <a class="ft-ride" href="#/hangar/ships">${sprite(ship+4)}<span><small>Equipped · ${ships[ship].name}</small><strong>${esc(badge)}</strong></span></a>
    ${pick&&canPlay(pick.id)?`<a class="ft-recommend" href="#/exercise/${pick.id}"><img src="./assets/sleeves/${pick.id}.webp" alt="">
      <span><small>${pick.tag}</small><strong>${games[pick.id-1].name}</strong><p>${esc(pick.reason)}</p></span>${icon("arrow",16)}</a>`:""}</div>`:"";
  context.events={count:Object.keys(paths).length,html:eventRow("",false)};
  context.extra=personal;
  context.duels=`<section class="duel-row" aria-label="Multiplayer games">
    ${[["heist","mh","Mind Heist","Museum rivalry"],["sunfall","sf","Sunfall","Falling gems"],["mine","mn","MINE!","Rooftop bluff"],["skyspell","ss","Skyspell","Word battle"],["rift","rd","Rift Duel","Rune race"]].map(([key,short,title,type])=>
      `<a class="duel-promo ${short}-promo" href="#/${key}">
        <img src="./assets/${key}/card.webp" loading="lazy" decoding="async" alt="">
        <span><small>${type} · ${key==="mine"?"2–6":"2"} players</small><strong>${title}</strong></span>
        ${icon("arrow",19)}
      </a>`).join("")}
    </section>`;
}
export function trophyCount(){
  const [{state:gp},{state:ga},{state:r},{state:b},{state:t}]=bookList();
  return gp.medals.length+ga.cleared+Number(r.cups===5)+Number(b.wins>0)+Number(!!(t.archive&6));
}
export function trophyShelf(){
  const [{state:gp},{state:ga},{state:r},{state:b},{state:t}]=bookList();
  if(!gp.at&&!ga.at&&!gp.medals.length&&!r.races&&!b.at&&!t.at)return "";
  return `<section class="ft-shelf"><h2>Adventure trophies</h2><div>
    <a href="#/prix">${stamp("orbit",gp.medals.length?"#ffbd7a":"#8ebfeb")}${gp.medals.length?"Grand Prix × "+gp.medals.length:"Grand Prix · "+gp.scores.filter(Boolean).length+"/5"}</a>
    <a href="#/gauntlet">${stamp("gem",ga.cleared?"#fc90ba":"#8ebfeb")}Boss crests · ${ga.cleared}/6</a>
    <a href="#/circuit">${stamp("rocket",r.cups?"#ffd57b":"#9eb7ce")}${r.cups===5?"Planetary champion":r.cups+" / 5 cups"}</a>
    <a href="#/revenge">${stamp("crown",b.wins?"#ffd57b":"#9eb7ce")}${b.wins?"Eclipse crest × "+b.wins:"Phase "+(b.phase+1)+" · Sovereign"}</a>
    <a href="#/transmission">${stamp("stars",t.archive&6?"#ffd57b":"#9eb7ce")}${t.archive&6?"Archive detective":"Case · "+t.step+"/5"}</a>
  </div></section>`;
}
export function eventFor(game){
  if([32,29,30,38].includes(game))return "transmission";
  return game===4?"gauntlet revenge":game===16?"prix circuit":"";
}
