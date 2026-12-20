import {icon} from "../modules/icons.js";
import {count} from "./rules.js";

export const button=(key,html,cls="",label="")=>
  `<button type="button" data-dd="${key}" class="${cls}" ${label?`aria-label="${label}"`:""}>${html}</button>`;
const next=icon("arrow",18);
const seats=(n,min=2)=>`<label class="dd-seats">Grid size<select aria-label="Grid size" name="seats">
  ${[2,3,4,5,6].filter(v=>v>=min).map(v=>`<option value="${v}" ${v===n?"selected":""}>${v} racers</option>`).join("")}
</select></label>`;
export const modeText=fast=>fast?"Start with full nitro. Thread gold rings to refill, then boost past your rivals.":"Draw the road as your friends race. Then face your own turns in the revenge round.";
export const menu=(n,fast=false)=>`<section class="dd-menu">
  <div class="dd-art"></div>
  <div class="dd-title">
    <small><i></i> Stage 2 &nbsp; / &nbsp; 2–6 players</small>
    <h1>DRAW<br><em>OR DIE!</em></h1>
  </div>
  <div class="dd-choices">
    <div class="dd-modes" role="group" aria-label="Race mode">
      <button type="button" data-dd="classic" aria-pressed="${!fast}">Draw &amp; race</button>
      <button type="button" data-dd="sprint" aria-pressed="${fast}">${icon("bolt",16)} Sprint</button>
    </div>
    <p class="dd-description">${modeText(fast)}</p>
    <div class="dd-actions">
      ${button("create",icon("players",21)+"Invite friends"+next,"dd-go")}
      ${button("quick",icon("gamepad",20)+"Quick match")}
      ${button("join",icon("ticket",20)+"Join by code")}
    </div>
    <div class="dd-practice">${seats(n)}${button("solo","Race bots "+next)}</div>
  </div>
</section>`;

const names=(s,side)=>s.players.map((p,i)=>`<span style="--paint:${p.color}">${p.name}${side===i?" · You":p.bot?" · Bot":""}</span>`).join("");
export function lobby(room,size){
  const {public:quick,side,state:s,host,code}=room;
  const canStart=host===side&&s.players.length>=2;
  return `<section class="dd-panel">
    <small>${room.sprint?"Sprint":"Draw &amp; race"} &nbsp; / &nbsp; ${quick?"Quick match":`Private grid &nbsp; / &nbsp; ${s.players.length} of 6`}</small>
    <h2>${quick?"Finding a rival…":"Invite your crew"}</h2>
    ${quick?"<p>Racing starts when a second player joins.</p>":`<div class="dd-code"><strong>${code}</strong>${button("copy","Copy link")}</div>`}
    <div class="dd-names">${names(s,side)}</div>
    ${quick?"":host===side?`<p>${canStart?"Bots fill any spare seats when you start.":"Share the code or link. You need one more player."}</p>
      ${seats(size,s.players.length)}${button("start","Start race "+next,"dd-go")}`:
      "<p>The host starts the race when everyone is here.</p>"}
    ${button("menu",quick?"Cancel search":"Leave room","dd-quiet")}
  </section>`;
}
export const guide=`<p><b>Sprint.</b> Pick Sprint before inviting friends, finding a quick match or racing bots. Everyone starts with full nitro. Drag left or right to steer. You can also use the arrows or A and D.</p>
  <p><b>Nitro.</b> Tap NITRO or press Space on a straight. A full tank gives you 1.4 seconds of extra speed. Going off the road cuts it short.</p>
  <p><b>Charge.</b> Hit rings to fill three bars. A centre hit or a streak of three or more earns two bars. A miss or leaving the road breaks your streak. Charge carries into the final race.</p><p><b>01 &nbsp; Draw.</b> Each player takes a 15-second turn as Architect. Drag across the blueprint to bend the road. Start during the countdown. The section near the cars is locked.</p>
  <p><b>02 &nbsp; Drive.</b> Drag left or right, tap the steering strip, or hold the arrows. Keep your marker in the blue lane. Hit gold rings for +6 points. Each safe stretch earns +1.</p>
  <p><b>03 &nbsp; Design for speed.</b> Draw all the way to the finish. Curves earn more, but your points depend on how often the drivers stay on the road. Up to 66 per design.</p>
  <p><b>04 &nbsp; Revenge.</b> Everyone races all the roads together. Rings boost speed. Going wide slows you down. First across gets 120 points. The race closes six seconds later. Highest total wins.</p>`;
export const joinForm=`<form><label>Room code or invite link<input name="invite" autocomplete="off" placeholder="Enter six characters" spellcheck="false" required autocapitalize="characters"></label>
  <p role="alert"></p><button type="submit" class="dd-go">Join room ${next}</button></form>`;
function ribbon(s){
  return `<svg viewBox="0 0 600 108" class="dd-map" role="img" aria-label="Joined road in Architect order">
    ${s.sections.map(({id})=>{
      const points=s.road.slice(id*count,id*count+count+1).map((x,i)=>[(id*count+i)*582/s.built+9,54-x*55]);
      return `<polyline points="${points.map(p=>p.join(",")).join(" ")}" stroke="${s.players[id].color}" />
        <circle cx="${points[0][0]}" cy="${points[0][1]}" r="6" fill="#fff"/>`;
    }).join("")}
    <circle cx="591" cy="${54-s.road.at(-1)*55}" r="6" fill="white"/></svg>`;
}
export function preview(s,side){
  return `<section class="dd-panel dd-preview"><small>${s.players.length} roads &nbsp; / &nbsp; One circuit</small>
    <h2>${s.sprint?"Sprint":"Revenge round"}</h2>${ribbon(s)}<div class="dd-names">${names(s,side)}</div>
    <p>${s.sprint?"Drag or use arrows to steer. Tap Nitro or press Space to boost.":"Race every road, including yours. Tap Nitro or press Space when all three bars light up."}</p>
    <strong class="dd-clock"></strong></section>`;
}
export function results(s,side){
  const first=s.players[s.order[0]],winner=s.players[s.ranking[0]];
  const tie=s.players[s.order[1]].score===first.score;
  return `<section class="dd-panel dd-results">
    <small>Final standings &nbsp; / &nbsp; ${s.players.length} drivers</small>
    <h2>${tie?"Shared victory":s.order[0]===side?"You win!":first.name+" wins!"}</h2>
    <p>${s.sprint?"Sprint":"Revenge"} &nbsp; · &nbsp; ${winner.name} &nbsp; ${(winner.finish/1000).toFixed(2)} s</p>
    ${ribbon(s)}
    <p class="dd-stats">Your best streak <b>×${s.players[side].bestChain||0}</b> &nbsp; · &nbsp; Centre hits <b>${s.players[side].bullseyes||0}</b></p>
    ${s.sprint?`<table><thead><tr><th>Driver</th><th>Rings</th><th>Time</th></tr></thead><tbody>${s.ranking.map(id=>{
      const p=s.players[id];return `<tr style="--paint:${p.color}"><th>${p.name}${id===side?" · You":""}</th><td>${p.raceGates}</td><td>${p.finish?(p.finish/1000).toFixed(2)+" s":"DNF"}</td></tr>`;
    }).join("")}</tbody></table>`:`
    <table><thead><tr><th>Driver</th><th>Draw</th><th>Drive</th><th>Race</th><th>Total</th></tr></thead>
    <tbody>${s.order.map(id=>{
      const p=s.players[id];
      return `<tr style="--paint:${p.color}"><th>${p.name}${id===side?" · You":p.bot?" · Bot":""}</th><td>${p.design}</td><td>${p.drive}</td><td>+${p.bonus}</td><td>${p.score}</td></tr>`;
    }).join("")}</tbody></table>`}
    ${button("again","Rematch "+next,"dd-go")}${button("menu","Main menu","dd-quiet")}
  </section>`;
}
const steer=`<div class="dd-steer">
  ${button("left",icon("back",26),"","Steer left")}
  <div class="dd-strip"><span></span><i></i><b></b></div>
  ${button("right",icon("arrow",26),"","Steer right")}</div>`;

export function arena(s,side){
  const draw=s.architect===side,race=s.phase==="race",p=s.players[side];
  return `<div class="dd-play ${draw?"dd-drawing":"dd-driving"}" style="--paint:${p.color}">
    <div class="dd-hud">
      <div><small>${race?(s.sprint?"Sprint":"Revenge"):`Turn ${s.round+1} / ${s.players.length}`}</small><strong>${draw?"Architect":race?(s.sprint?"Driver":"Final race"):"Driver"}</strong></div>
      <div class="dd-clock"></div>
      <div><small>${p.name} · You</small><strong class="dd-points"></strong></div>
    </div>
    <div class="dd-scene">
      <canvas class="${draw?"dd-pad":"dd-race"}" aria-label="${draw?"Draw a road":"Drag to steer"}"></canvas>
      <div class="dd-flash"></div>
      <div class="dd-hint"></div>
      ${draw?"":`<div class="dd-telemetry"><div class="dd-dial"><small>KM/H</small><strong>000</strong><em></em></div>
        <button type="button" class="dd-nitro" data-dd="nitro" aria-label="Nitro boost" disabled>
        <span>${icon("bolt",16)} NITRO</span><i><b></b><b></b><b></b></i></button></div>`}
    </div>
    ${draw?`<div class="dd-tools">${button("curve","S-bend") }<span>Drag to draw</span>${button("line","Straight")}</div>`:steer}
    <div class="dd-meter"><i></i>${race?s.players.map((v,i)=>`<b style="--car:${v.color}" class="${i===side?"dd-self":""}"></b>`).join(""):""}</div>
  </div>`;
}
