import {icon} from "../modules/icons.js";
import {worlds,worldId} from "./circuit.js";
import {count} from "./rules.js";

export const button=(key,html,cls="",label="")=>
  `<button type="button" data-dd="${key}" class="${cls}" ${label?`aria-label="${label}"`:""}>${html}</button>`;
const next=icon("arrow",18);
const seats=(n,min=2)=>`<label class="dd-seats">Grid size<select aria-label="Grid size" name="seats">
  ${[2,3,4,5,6].filter(v=>v>=min).map(v=>`<option value="${v}" ${v===n?"selected":""}>${v} racers</option>`).join("")}
</select></label>`;
export const modeText=fast=>fast?"Race now. Take the green shortcuts and outrun the collapse.":"Draw a road and a shortcut. Race your own turns in the final.";
// Miniatures echo the colour and silhouettes of the four playable skies.
function destination(id,active){
  const [a,b,c]={
    tokyo:["#221557","#f93da2","#53faff"],solar:["#4b0722","#ff632c","#fff383"],
    europa:["#111565","#24c9eb","#ccffff"],void:["#100b30","#8c4eff","#ffdda5"]
  }[id];
  const stars=Array.from({length:26},(_,i)=>`<circle cx="${i*37%100}" cy="${(i*71)%51}" r="${i%5===0?.76:.4}" fill="white" opacity=".74"/>`).join("");
  const motif={
    tokyo:`<circle cx="55" cy="25" r="17" fill="#ffb9ad"/>
      <path d="M0 25h20v-9h9v14h10v-6h4l2-14 1-9 2 11 4 12v8h9v-9h3v-8h7v16h10v-9h12v-6h9v35H0" fill="#1e1451"/>
      <path d="M6 27v11M23 18v16M45 13v7M68 17v14M84 29h7" stroke="${c}" stroke-width="2"/>
      <path d="M30 33h5M46 23v9M74 33h4" stroke="#ff58af" stroke-width="2"/>`,
    solar:`<g transform="rotate(-24 50 25)">
      <circle cx="58" cy="30" r="19" fill="#ffe384" stroke="#fff2bf" stroke-width="2"/>
      <ellipse cx="58" cy="30" rx="27" ry="22" stroke="#ffb343" fill="none" stroke-width="2"/>
      <path d="M0 22q70 31 100-1Q52 66 0 22" fill="#ff8635"/>
      <circle cx="36" cy="29" r="7" fill="#510f23" stroke="#ffd685"/></g>`,
    europa:`<path d="M10 28Q51 -4 82 14L95 2Q48 -3 10 28" fill="#69ffe1" opacity=".85"/>
      <path d="M0 39 23 11 32 28 43 16 55 26 67 8 80 28 87 21 100 32V54H0" fill="#beffff"/>
      <path d="M0 43 23 11 18 30 32 28 43 16 37 34 55 26 67 8 60 33 80 28 87 21 84 34 100 32V54H0" fill="#2b54ac"/>
      <path d="M0 30 13 35 25 24 41 38 74 28 89 37 100 19V54H0" fill="#143775"/>`,
    void:`<g transform="rotate(-17 50 24)"><circle cx="50" cy="24" r="15" stroke="#ff996e" fill="#05031a" stroke-width="3"/>
      <ellipse cx="50" cy="25" rx="43" ry="5" fill="none" stroke="#ff9b74" stroke-width="2"/>
      <path d="M0 23Q52 27 100 23Q50 34 0 23" fill="#ffedcb"/>
      <path d="M36 22a14 14 0 0 1 28 0" stroke="#fff8d5" stroke-width="1.6" fill="none"/></g>`
  }[id];
  return `<button type="button" data-dd="world" data-world="${id}" aria-pressed="${id===active}" aria-label="${worlds[id]}">
    <svg viewBox="0 0 100 52" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs><radialGradient id="dd-${id}" r="65%"><stop stop-color="${b}"/><stop offset="100%" stop-color="${a}"/></radialGradient></defs>
      <rect width="100" height="52" fill="url(#dd-${id})"/>${stars}${motif}</svg>
    <span>${worlds[id].replace("The ","")}</span></button>`;
}
export const menu=(n,fast=false,world="tokyo")=>`<section class="dd-menu">
  <div class="dd-art"></div>
  <div class="dd-title">
    <small><i></i> Stage 3 &nbsp; / &nbsp; Chaos Circuit</small>
    <h1>DRAW<br><em>OR DIE!</em></h1>
  </div>
  <div class="dd-choices">
    <div class="dd-destinations" role="group" aria-label="Choose a world">
      ${Object.keys(worlds).map(id=>destination(id,world)).join("")}
    </div>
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
    <small>${worlds[worldId(room.world)]} &nbsp; / &nbsp; Chaos Circuit</small>
    ${quick?"<p>Racing starts when a second player joins.</p>":`<div class="dd-code"><strong>${code}</strong>${button("copy","Copy link")}</div>`}
    <div class="dd-names">${names(s,side)}</div>
    ${quick?"":host===side?`<p>${canStart?"Bots fill any spare seats when you start.":"Share the code or link. You need one more player."}</p>
      ${seats(size,s.players.length)}${button("start","Start race "+next,"dd-go")}`:
      "<p>The host starts the race when everyone is here.</p>"}
    ${button("menu",quick?"Cancel search":"Leave room","dd-quiet")}
  </section>`;
}
export const guide=`<p><b>Chaos Circuit.</b> Pick a world and mode. In Quick match, the first player sets the world. Europa has less grip and longer jumps.</p>
  <p><b>Launch.</b> Tap Launch or press Space once when the countdown turns green. The last 0.4 seconds earn a starting boost.</p>
  <p><b>Drift.</b> Hold Drift or Shift as you steer through a bend. A controlled slide earns nitro. Follow a rival closely for a slipstream, then pass just beside them for a near-miss bonus.</p>
  <p><b>Jump.</b> Ramps launch you automatically. Tap Roll or press R in the air. Land on the road to earn a boost and a charge.</p>
  <p><b>Split roads.</b> Tap Split and sketch a second line on the drawing pad. One fork per turn. Adjust it before it locks. Green lanes are faster and narrower.</p>
  <p><b>Ghost Architect.</b> Stay ahead of the red wave. If it catches you, spend up to three strokes drawing shortcuts, boosts, alternate lanes, gravity jumps or emergency bridges ahead of the pack. Everyone can use them. Bridges protect drivers from collapse while on them.</p>
  <p><b>Photo finish.</b> Finish within 0.4 seconds of the winner in second place for a slow-motion replay.</p>
  <p><b>Sprint.</b> Pick Sprint before inviting friends, finding a quick match or racing bots. Everyone starts with full nitro. Drag left or right to steer. You can also use the arrows or A and D.</p>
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
    ${(s.paths||[]).map(a=>`<polyline style="stroke-width:3" stroke="#63ffad" points="${a.xs.map((v,j)=>[(a.start+j)*582/s.built+9,54-v*55].join(",")).join(" ")}"/>`).join("")}
    <circle cx="591" cy="${54-s.road.at(-1)*55}" r="6" fill="white"/></svg>`;
}
export function preview(s,side){
  return `<section class="dd-panel dd-preview"><small>${worlds[worldId(s.world)]} &nbsp; / &nbsp; ${s.players.length} drivers</small>
    <h2>${s.sprint?"Sprint":"Revenge round"}</h2>${ribbon(s)}<div class="dd-names">${names(s,side)}</div>
    <p>Drag or use arrows to steer. Tap Launch when the bar turns green.</p>
    <div class="dd-timing"><i></i></div>
    <button type="button" class="dd-launch" data-dd="launch"><span>Launch</span><strong class="dd-clock"></strong></button></section>`;
}
export function results(s,side){
  const first=s.players[s.order[0]],winner=s.players[s.ranking[0]];
  const tie=s.players[s.order[1]].score===first.score;
  return `<section class="dd-panel dd-results">
    <small>${worlds[worldId(s.world)]} &nbsp; / &nbsp; ${s.players.length} drivers</small>
    <h2>${tie?"Shared victory":s.order[0]===side?"You win!":first.name+" wins!"}</h2>
    <p>${s.sprint?"Sprint":"Revenge"} &nbsp; · &nbsp; ${winner.name} &nbsp; ${(winner.finish/1000).toFixed(2)} s</p>
    ${ribbon(s)}
    <p class="dd-stats">Your best streak <b>×${s.players[side].bestChain||0}</b> &nbsp; · &nbsp; Centre hits <b>${s.players[side].bullseyes||0}</b><br>Clean rolls <b>${s.players[side].tricks||0}</b> &nbsp; · &nbsp; Near misses <b>${s.players[side].passes||0}</b></p>
    ${s.sprint?`<table><thead><tr><th>Driver</th><th>Rings</th><th>Time</th></tr></thead><tbody>${s.ranking.map(id=>{
      const p=s.players[id];return `<tr style="--paint:${p.color}"><th>${p.name}${id===side?" · You":""}</th><td>${p.raceGates}</td><td>${p.finish?(p.finish/1000).toFixed(3)+" s":p.ghost?"Ghost":"DNF"}</td></tr>`;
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
  <div class="dd-strip"><span></span><em hidden></em><i></i><b></b></div>
  ${button("right",icon("arrow",26),"","Steer right")}</div>`;

export function arena(s,side){
  const draw=s.architect===side,race=s.phase==="race",p=s.players[side];
  return `<div class="dd-play ${draw?"dd-drawing":"dd-driving"}" style="--paint:${p.color}">
    <div class="dd-hud">
      <div><small>${race?worlds[worldId(s.world)]:`Turn ${s.round+1} / ${s.players.length}`}</small><strong>${draw?"Architect":race?(s.sprint?"Sprint":"Final race"):"Driver"}</strong></div>
      <div class="dd-clock"></div>
      <div><small>${p.name} · You</small><strong class="dd-points"></strong></div>
    </div>
    <div class="dd-scene">
      <canvas class="${draw?"dd-pad":"dd-race"}" aria-label="${draw?"Draw a road":"Drag to steer"}"></canvas>
      ${race?`<div class="dd-wave"></div>`:""}
      <div class="dd-flash"></div>
      <div class="dd-hint"></div>
      ${draw?"":`<div class="dd-telemetry"><div class="dd-dial"><small>KM/H</small><strong>000</strong><em></em></div>
        ${race?`<div class="dd-stunts"><button type="button" data-dd="drift" aria-pressed="false">Drift</button>
        <button type="button" data-dd="roll" hidden>Roll</button></div>`:""}
        <button type="button" class="dd-nitro" data-dd="nitro" aria-label="Nitro boost" disabled>
        <span>${icon("bolt",16)} NITRO</span><i><b></b><b></b><b></b></i></button></div>`}
    </div>
    ${draw?`<div class="dd-tools">${button("curve","S-bend") }<button type="button" data-dd="split" aria-pressed="false">Split</button>${button("line","Straight")}</div>`:steer}
    <div class="dd-meter"><i></i>${race?"<em></em>":""}${race?s.players.map((v,i)=>`<b style="--car:${v.color}" class="${i===side?"dd-self":""}"></b>`).join(""):""}</div>
  </div>`;
}
