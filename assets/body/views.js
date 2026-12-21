import {icon} from "../modules/icons.js";
import {roles,actions} from "./rules.js";

export const button = (key,html,css="",label="") =>
  `<button type="button" data-ob="${key}" class="${css}" ${label?`aria-label="${label}"`:""}>${html}</button>`;
const arrow = icon("arrow",20);
const symbols = [
  '<path d="M6 3h8v7l6 5v4H4v-6l2-3zM4 16h16M6 8h8"/>',
  '<path d="M18 3h-8v7l-6 5v4h16v-6l-2-3zM20 16H4M18 8h-8"/>',
  '<path d="m5 12-2-2V5h4v4-6h4v5-6h4v7-5h4v8l-4 5v4H7v-6l-4-4m16-2h-6l-3 4"/>',
  '<path d="m3 9 3-4h12l3 4v7l-4 3H7l-4-3zM6 10h12v3H6z"/>'
];
export const mark = r => `<svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">${symbols[r]}</svg>`;
export const hazards = [["Clear road","Low barrier"],["Clear road","Low barrier"],["Missile","Steel wall"],["Thick fog","Drone"]];
export const sectors = ["Skyway","Stormfront","Final span"];
const eyebrow = text => `<div class="ob-tag"><i></i>${text}</div>`;
const panel = html => `<section class="ob-home"><div class="ob-panel">${html}</div></section>`;
export function menu(){
  return panel(`${eyebrow("Co-op &nbsp;/&nbsp; 2–4 players")}
    <h1>ONE <span>BODY</span></h1>
    <p>Four pilots. One giant robot. Cross the collapsing bridge together, one beat at a time.</p>
    <div class="ob-options">
      ${button("create",icon("players",22)+"Invite friends"+arrow,"ob-primary")}
      ${button("quick",icon("bolt",19)+"Quick match")}
      ${button("code",icon("ticket",19)+"Join with code")}
      ${button("two",icon("players",17)+"Two on one screen","ob-link")}
      ${button("practice",icon("gamepad",18)+"Practise solo","ob-link")}
    </div>`);
}
export function joinForm(code=""){
  return panel(`${eyebrow("Private crew")}<h2>Join a crew</h2>
    <form class="ob-stack"><label for="ob-code">Room code or invite link</label>
    <input id="ob-code" autocomplete="off" autocapitalize="characters" spellcheck="false" required value="${code}" placeholder="ABC234" aria-describedby="ob-error">
    <span id="ob-error" role="alert"></span>
    <button type="submit" class="ob-primary" data-ob="join">Join crew ${arrow}</button>
    ${button("menu","Cancel","ob-link")}</form>`);
}
export const connecting = () => panel(`${eyebrow("Crew link")}<h2>Connecting…</h2>${button("menu","Cancel")}`);
const controlText = r => actions[r].map((label,i)=>`${hazards[r][i]} → ${label}`).join(" · ");
export function practice(){
  return `<p>Choose your part. Three bots will cover the rest.</p>
    <div class="ob-stack">${roles.map((role,r)=>button("solo"+r,mark(r)+`<span>${role}<small>${controlText(r)}</small></span>`+arrow,"ob-role")).join("")}</div>`;
}
export function guide(online,shared){
  return `<p>Survive 24 beats together. Each pilot controls one part of the robot. On every beat, match the hazard to your move before the timer empties.</p>
   <div class="ob-legend">${[0,2,3].map(r=>`<div>${mark(r)}<span><b>${r===0?"Legs take turns":roles[r]}</b><small>${controlText(r)}</small></span></div>`).join("")}</div>
   <p>Each miss costs 12 stability. When your part is resting, tap <b>Brace</b> to halve one teammate’s penalty. A perfect beat restores 4 stability.</p>
   <p>${shared?"Player 1 uses A / D and braces with S. Player 2 uses J / L and braces with K.":"Use <b>1</b> or <b>2</b> to act and <b>Space</b> to brace."} The first choice locks. In rematches everyone moves to the next part.</p>
   ${online?"<p>Online play continues while this guide is open.</p>":""}
   ${button("close","Got it","ob-primary")}`;
}
export function lobby({state,public:quick,host,side,code}){
  const count=state.players.filter(p=>!p.bot).length;
  if(quick)return panel(`${eyebrow("Quick match")}<h2>Finding a pilot…</h2>
    <p>You’ll launch as soon as a partner joins. Bots will take the other two parts.</p>
    ${button("menu","Cancel search")}${button("practice","Practise with bots","ob-link")}`);
  return panel(`${eyebrow("Private crew &nbsp;/&nbsp; "+count+" of 4")}
    <div class="ob-room"><h2>${code}</h2>${button("copy",icon("layers",17)+"Copy link")}</div>
    <p>Share the link or code. You need two pilots to launch. Bots fill empty seats.</p>
    <div class="ob-list">${state.players.map(({role,bot},i)=>`<div data-self="${side===i}">${mark(role)}${roles[role]}<span>${bot?"Open":(i===side?"You":"Pilot "+(i+1))+(host===i?" · Host":"")}</span></div>`).join("")}</div>
    ${host===side?`<button data-ob="start" class="ob-primary" ${count<2?"disabled":""}>${count<2?"Waiting for a pilot…":"Start crossing "+arrow}</button>`:"<p>Waiting for the host to launch…</p>"}
    ${button("menu","Leave crew","ob-link")}`);
}
function controls(player,shared){
  const keys=shared?(player===0?["A","D","S"]:["J","L","K"]):["1","2","Space"];
  return `<div class="ob-controls">
    <div class="ob-order" role="status"><small></small><strong></strong></div>
    <div class="ob-keys">${keys.map((key,i)=>`<button type="button" data-ob="pick" data-player="${player}" data-choice="${i}"><kbd>${key}</kbd><span></span></button>`).join("")}</div>
  </div>`;
}
export function play(shared){
  return `<section class="ob-match">
    <div class="ob-stats">
      <div class="ob-health"><div>Stability <b></b></div><div class="ob-track"><i></i></div></div>
      <div class="ob-sector"><b></b><small></small></div>
      <div class="ob-score"><b></b><small></small></div>
    </div>
    <div class="ob-view">
      <canvas aria-hidden="true"></canvas>
      <div class="ob-count"><small></small><b></b><span></span></div>
      <div class="ob-impact"></div>
    </div>
    <div class="ob-pad">
      <div class="ob-crew">${roles.map((role,i)=>`<div>${mark(i)}<span>${role}<small></small></span></div>`).join("")}</div>
      <div class="ob-timer ob-track"><i></i></div>
      <div class="ob-deck" data-shared="${shared}">${controls(0,shared)}${shared?controls(1,true):""}</div>
    </div>
  </section>`;
}
export function result(state,side,local,shared){
  const {won,beat,total,best,players,score,votes}=state;
  const ready=votes.includes(side);
  return panel(`${eyebrow((local&&!shared?"Practice":"Crew report")+" &nbsp;/&nbsp; "+(beat+1)+" of "+total+" beats")}
    <h2>${won?"Bridge crossed":"Mech down"}</h2>
    <p>${score.toLocaleString("en-AU")} points &nbsp; · &nbsp; Best streak of ${best}</p>
    <div class="ob-list">${players.map((p,i)=>`<div data-self="${i===side}">${mark(p.role)}${roles[p.role]}${shared&&i<2?" · P"+(i+1):side===i?" · You":p.bot?" · Bot":""}
      <span>${p.hits}/${p.hits+p.misses} hits · ${p.saves} saved</span></div>`).join("")}</div>
    <button data-ob="again" class="ob-primary" ${ready?"disabled":""}>${ready?"Waiting for crew…":shared?"Rotate roles and play again":local?"Try again":`Rematch as ${roles[(players[side].role+1)%4].toLowerCase()}`} ${ready?"":icon("repeat")}</button>
    ${button("menu","Back to menu","ob-link")}`);
}
