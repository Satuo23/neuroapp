import {score} from "./sound.js";
import { activeGames, games,labs,settings,write,esc } from "./data.js";
import { icon } from "./icons.js";
import { access,canPlay } from "./membership.js";

export const worlds=[
  ["The Observatory","Polar relay","Align the telescope, find an alien signal and defend the relay.",[2,6,4],"#85f4ea","Aurora"],
  ["Velocity City","Orbital courier","Launch from the skyway, identify a cipher and clear the cargo dock.",[16,18,19],"#ffc480","Solar wind"],
  ["The Infinite Archive","Lost manuscript","Ignite the reactor, solve a mystery and connect the missing concepts.",[29,32,30],"#dbc0ff","Stardust"],
  ["Quantum District","Crystal lattice","Switch dimensions, reverse a rule and balance the crystal array.",[24,26,42],"#7ef1bd","Prism"],
  ["Sanctuary","Still waters","Visit the garden on three different days to light its lanterns.",[40,40,40],"#ffaabe","Moon blossom"],
  ["Celestial Vault","The golden circuit","Earn Gold in all three disciplines to awaken the gate.",[2,16,29],"#ffe292","Eclipse"]
];
const serial=n=>String(n+1).padStart(2,"0");
const colour=w=>worlds[w][4];
export function sector(player,i) {
  const [name,mission,blurb,path,tint,finish]=worlds[i];
  const members=i===5?path:activeGames.filter(g=>g.lab===i).map(g=>g.id);
  const done=path.map((id,n)=>{
    const r=player.gamesPlayed.get(id);
    return i===4 ? (r?.days.size||0)>n : i===5 ? (r?.tier||0)>=3 : !!r;
  });
  const count=done.filter(Boolean).length;
  const discovered=members.filter(id=>player.gamesPlayed.has(id)).length;
  return {name,mission,blurb,path,tint,finish,members,discovered,done,count,complete:count===3,
    next:path[done.indexOf(false)]};
}
export function currentTrail(c) {
  const n=worlds.findIndex((_,i)=>settings.trail==="sky"+i);
  return n>=0 && sector(c,n).complete && (n!==5||access().full) ? n : -1;
}
export function universeLink(c) {
  const n=currentTrail(c);
  return `<a class="sky-link" style="--sky:${n===-1?"#a7e1ff":colour(n)}" href="#/universe">
    <span class="sky-orb" aria-hidden="true"></span><b>Universe</b><small>${activeGames.filter(g=>c.gamesPlayed.has(g.id)).length} / ${activeGames.length} explored</small>${icon("chev",14)}</a>`;
}
const positions=[[16,25],[50,29],[84,24],[17,67],[51,71],[83,66]];
const mobile=[[24,17],[76,19],[24,47],[76,49],[24,77],[76,79]];
const visitedToday=c=>c.gamesPlayed.get(40)?.days.has(globalThis.NeuroforgeProgress.dayKey(new Date()));
// Prefer an unfinished mission close to completion, then the next playable
// stop in map order. A second garden visit today cannot advance Sanctuary.
function nextStop(c,list,now){
  let best=-1;
  for(let offset=1;offset<list.length;offset++){
    const i=(now+offset)%list.length,w=list[i];
    if(w.complete||!canPlay(w.next)||(i===4&&visitedToday(c))||(i===5&&!access().full))continue;
    if(best<0||w.count>list[best].count)best=i;
  }
  return best;
}
function chart(sectors,now,next,phone) {
  const coords=phone?mobile:positions;
  const paths=phone?[[0,1],[1,2],[2,3],[3,4],[4,5],[0,2],[1,3],[3,5],[2,4]]:[[0,1],[1,2],[0,3],[1,3],[1,4],[2,5],[3,4],[4,5],[2,4]];
  // Bow long hops around the middle island, including the two-column layout.
  function arc(a,b){
    const [x,y]=coords[a],[u,v]=coords[b];
    const dx=phone&&Math.abs(y-v)>45?100-x-u:10;
    const dy=Math.abs(x-u)>60?-36:x===u?0:-14;
    return `M${x} ${y}Q${(x+u)/2+dx} ${(y+v)/2+dy} ${u} ${v}`;
  }
  const lines=paths.map(([a,b])=>{
    if((a===now&&b===next)||(b===now&&a===next))return "";
    const lit=sectors[a].complete||sectors[b].complete;
    return `<path d="${arc(a,b)}" class="${lit?"lit":""} ${a===now||b===now?"current":""}"/>`;
  }).join("");
  const route=next<0?"":`<g class="sky-route"><path d="${arc(now,next)}"/><path d="${arc(now,next)}"/></g>`;
  return `<svg class="sky-traces ${phone?"sky-mobile":"sky-wide"}" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">${lines}${route}</svg>`;
}
function sparks(done) {
  return `<span class="sky-pips" aria-hidden="true">${done.map(d=>`<i class="${d?"lit":""}"></i>`).join("")}</span>`;
}
function info(c,i,w,next) {
  const locked=i===5&&!access().full;
  const ready=w.next && !locked && canPlay(w.next);
  const isToday=i===4&&visitedToday(c);
  const title=w.complete?"Mission complete":isToday?"Return tomorrow":w.mission;
  return `<section class="sky-panel" style="--sky:${w.tint}" data-vista="${[2,1,5,0,3,4][i]}" aria-label="World details">
    <div class="sky-caption">${icon(i===5?"star":labs[i].icon,16)} ${i===5?"Pro circuit":esc(labs[i].name)} · ${serial(i)}</div>
    <h2>${w.name}</h2><p>${w.blurb}</p>
    <div class="sky-objective"><strong>${title}</strong><b>${w.count} / 3</b></div>
    <ol>${w.path.map((id,k)=>`<li><a ${!locked&&!isToday&&k===w.done.indexOf(false)?'aria-current="step"':""} href="#/${locked||!canPlay(id)?"membership":"exercise/"+id}">
      <span class="${w.done[k]?"lit":""}${w.done[k]?' role="img" aria-label="Complete"':""}>${w.done[k]?icon("check",14):serial(k)}</span>
      ${i===4?"Garden visit · Day "+(k+1):esc(games[id-1].name)} ${icon(locked?"lock":"chev",14)}</a></li>`).join("")}</ol>
    ${locked?'<a class="sky-go" href="#/membership">Explore Pro</a>':w.complete?
      `<button class="sky-go" type="button" data-trail="${i}" aria-pressed="${currentTrail(c)===i}">${currentTrail(c)===i?"✓ "+w.finish+" equipped":"Equip "+w.finish+" trail"}</button>`:
      `<a class="sky-go" href="#/${ready?"exercise/"+w.next:"membership"}">${ready?icon("play",16)+" "+(isToday?"Practise again":games[w.next-1].name):"View Pro access"}</a>`}
    <small>${w.complete?"Unlocked · "+w.finish+" map trail":icon("star",14)+" Reward · "+w.finish+" map trail"}</small>
    ${i===5?"":`<a class="sky-more" href="#/lab/${labs[i].id}">All games · ${w.discovered} / ${w.members.length} explored ${icon("arrow",14)}</a>`}
    ${next<0?"":`<button type="button" class="sky-course" data-sky-stop="${next}">${icon("network",18)}<span>Next stop<b>${worlds[next][0]}</b></span>${icon("arrow",17)}</button>`}
  </section>`;
}
export function universeView(c,id) {
  const sectors=worlds.map((_,i)=>sector(c,i));
  const recent=c.runs.at(-1)?.game;
  const selected=id!==undefined && /^[0-5]$/.test(id)?Number(id):games[recent-1]?.lab||0;
  const trail=currentTrail(c),next=nextStop(c,sectors,selected);
  return `<div class="sky-wrap" style="--trail:${trail<0?"#99e9ff":colour(trail)}">
   <header><div><div class="sky-caption">${icon("atom",18)} Cereora / Star map</div><h1>Universe</h1></div>
   <a class="sky-library" href="#/home">${icon("gamepad",16)} Arcade</a></header>
   <div class="sky-frame"><div class="sky-canvas">
    <div class="sky-status"><b>${activeGames.filter(g=>c.gamesPlayed.has(g.id)).length} / ${activeGames.length} games</b> <span>${sectors.filter(w=>w.complete).length} / 6 missions</span></div>
    ${chart(sectors,selected,next,false)}${chart(sectors,selected,next,true)}
    ${sectors.map((w,i)=>`<button type="button" data-orbit="${i}" aria-label="${w.name}${i===5?", Pro":""}, ${w.count} of 3 objectives" aria-pressed="${i===selected}" class="sky-world ${w.discovered?"awake":""} ${w.complete?"illuminated":""}" style="--x:${positions[i][0]}%;--y:${positions[i][1]}%;--mx:${mobile[i][0]}%;--my:${mobile[i][1]}%;--sky:${w.tint};--delay:-${i*1.6}s">
      <span class="sky-model"><i style="background-position:${i%3*50}% ${i<3?0:100}%"></i></span>
      <span class="sky-name">${i===5?"<em>PRO</em> ":""}${w.name}${sparks(w.done)}</span></button>`).join("")}
   </div><div class="sky-detail" aria-live="polite">${info(c,selected,sectors[selected],next)}</div></div>
   <p class="sky-foot">Select a world to see its objectives. Each completed mission unlocks a map trail. ${trail>=0?worlds[trail][5]+" trail equipped.":""}</p>
   </div>`;
}
export function connectUniverse(root,c,toast) {
  const view=root.querySelector(".sky-wrap");
  const detail=view.querySelector(".sky-detail");
  const list=worlds.map((_,i)=>sector(c,i));
  const buttons=[...view.querySelectorAll("[data-orbit]")];
  view.onkeydown=e=>{
    const i=buttons.indexOf(e.target);
    if(i<0||e.altKey||e.metaKey||e.ctrlKey)return;
    const cols=innerWidth<=700?2:3;
    const delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[e.key];
    if(Number.isFinite(delta)){
      e.preventDefault();
      for(let n=1;n<=buttons.length;n++){
        const next=buttons[(i+n*delta+buttons.length*cols)%buttons.length];
        if(!next.disabled){next.focus();break}
      }
    }
  };
  view.onclick=e=>{
    const course=e.target.closest("[data-sky-stop]");
    if(course){
      const world=buttons[+course.dataset.skyStop];
      world.focus({preventScroll:true});world.click();return;
    }
    const target=e.target.closest("[data-orbit],[data-trail]");
    if(!target)return;
    const i=Number(target.dataset.orbit??target.dataset.trail);
    if(!list[i])return;
    const equip=target.hasAttribute("data-trail"),next=nextStop(c,list,i);
    if(equip){
      if(!list[i].complete || (i===5&&!access().full))return;
      const clear=currentTrail(c)===i;
      const trail=clear?"":"sky"+i;
      if(!write("settings",{...settings,trail}) && !globalThis.NeuroforgeAccounts.user)return toast("Check browser storage.");
      settings.trail=trail;
      view.style.setProperty("--trail",clear?"#99e9ff":colour(i));
      view.querySelector(".sky-foot").textContent=clear?"Original trail equipped.":list[i].finish+" trail equipped.";
      toast(view.querySelector(".sky-foot").textContent);
    }else{
      for(const b of buttons) b.setAttribute("aria-pressed",String(b===target));
      score(i);
      window.history.replaceState(null,"","#/universe/"+i);
      const graphs=view.querySelectorAll(".sky-traces");
      graphs[0].outerHTML=chart(list,i,next,false);
      graphs[1].outerHTML=chart(list,i,next,true);
    }
    detail.innerHTML=info(c,i,list[i],next);
    if(equip)detail.querySelector("[data-trail]").focus({preventScroll:true});
    else if(innerWidth<1080)detail.scrollIntoView({block:"nearest",behavior:settings.motion||matchMedia("(prefers-reduced-motion:reduce)").matches?"instant":"smooth"});
  };
}
export function expeditionReport(s,c) {
  if(!c.awards.has(s.id))return "";
  const lab=games[s.game-1].lab;
  const goals=[lab,...([2,16,29].includes(s.game)&&access().full?[5]:[])];
  return goals.map(i=>{
    const w=sector(c,i);
    if(!w.path.includes(s.game))return "";
    const progress=w.complete?w.finish+" trail unlocked":w.count+"/3 objectives";
    return `<a class="sky-earned" style="--sky:${w.tint}" href="#/universe/${i}">${icon("atom",18)}<b>${w.name}</b> <span>${progress}</span>${icon("chev",14)}</a>`;
  }).join("");
}
