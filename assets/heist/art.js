import {places} from "./tour.js";
import {instrument,instrumentName} from "./instruments.js";
import {stone,gate,powerButtons} from "./midnight.js";
import {icon} from "../modules/icons.js";
import {cells,pieces,BONUS} from "./rules.js";

const svg=(drawing,cls="")=>`<svg class="${cls}" viewBox="0 0 36 36" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${drawing}</svg>`;
const glyphs=[
  "M3 13 10 5H26L33 13 18 31ZM3 13H33M18 5 11 13 18 31 25 13Z",
  "M18 2 22 14 34 18 22 22 18 34 14 22 2 18 14 14Z",
  "M30 20A13 13 0 1 1 16 5 11 11 0 0 0 30 20ZM26 4V14M21 9H31",
  "M2 18Q18 -3 34 18 18 39 2 18ZM24 18A6 6 0 1 1 12 18 6 6 0 1 1 24 18M18 17V19",
  "M4 9 12 17 18 5 24 17 32 9 29 26H7ZM8 30H28",
  "M6 4H30L6 32H30ZM8 10H28M10 28H26",
  "M4 5 18 11 32 5V17Q30 26 18 32 6 26 4 17ZM11 16 18 23 25 16",
  "M18 3 33 30H3ZM18 13 25 25H11ZM3 5H9M27 5H33",
  "M4 18C4 4 18 4 18 18S32 32 32 18 18 4 18 18 4 32 4 18ZM18 3V6M18 30V33"
];
export const nouns=["diamond","star","moon","eye","crown","hourglass","shield","triangle","twin loops"];
export const glyph=n=>svg(`<path d="${glyphs[n]}"/>`,"mh-glyph");
export const gem=glyph(0);
export const portrait=(rival=false)=>`<svg viewBox="0 0 48 48" class="mh-face" aria-hidden="true">
  <circle cx="24" cy="24" r="23" fill="#061418" stroke="currentColor"/>
  <path fill="${rival?"#e7e0d1":"#1c383f"}" d="M5 36 12 16Q24 -7 36 16L43 36 32 32 36 41Q24 51 12 41L16 32Z"/>
  <path fill="#020b11" d="M10 29Q24 1 38 29L29 32 24 41 18 32Z"/>
  <path fill="currentColor" d="M13 24 23 27Q21 32 13 24M35 24 25 27Q27 32 35 24"/>
  <path stroke="currentColor" fill="none" d="M7 32Q24 -15 41 32M13 40 8 37M35 40 40 37"/>
</svg>`;
export const art=n=>n===9?stone:`<img src="./assets/heist/${n}.webp" alt="" draggable="false">`;
export const btn=(name,label,cls="",aria="")=>`<button type="button" data-mh="${name}" class="${cls}" ${aria?'aria-label="'+aria+'"':""}>${label}</button>`;
const types={track:"network",echo:"waves",sigil:"focus"};
const labels={track:"circuit",echo:"memory",sigil:"symbols"};
export function safe(c,n,star){
  const value=c.value+(star?BONUS:0);
  return btn("go-"+n,`<span class="mh-cone"></span><span class="mh-base"></span>
    <span class="mh-relic">${art(c.art)}</span>
    <span class="mh-tag">${star?"<b>★</b>":""}<strong>${value}</strong><span>${c.kinds.map(k=>icon("lock",11)).join("")}</span></span>
    <span class="mh-index">${n+1}</span>`,"mh-case"+(star?" mh-wanted":""),`${n+1} · ${pieces[c.art]}, ${value} credits${star?", private bonus included":""}, ${c.kinds.map(k=>labels[k]||instrumentName(k)).join(", ")}`);
}
export function floor(s,name){
  return `<div class="mh-match" data-site="${s.site}" style="--tint:${places[s.site][4]}">
    <div class="mh-lesson" role="status" hidden></div>
    <div class="mh-scores">
      ${["You",name].map((a,i)=>`<div class="mh-seat">${portrait(i)}<div><small>${a}</small><strong>0</strong></div><span></span></div>`).join("")}
      <div class="mh-clock"><strong>3:00</strong><small>Time left</small></div>
    </div>
    <div class="mh-escape" hidden></div>
    <div class="mh-scene">
      <div class="mh-weather" aria-hidden="true">${Array.from({length:17},(_,i)=>`<i style="left:${(i*17)%99}%;animation-delay:-${i*.83}s"></i>`).join("")}</div>
      ${gate()}
      <div class="mh-cases">${s.cases.slice(0,9).map((c,n)=>safe(c,n,s.marks.includes(n))).join("")}</div>
      <div class="mh-actor">${portrait()}<small>You</small></div><div class="mh-actor">${portrait(true)}<small>${name}</small></div>
      <div class="mh-actor mh-ghost" hidden>${portrait()}<small>Decoy</small></div>
      <div class="mh-event" role="status" hidden></div>
    </div>
    <section class="mh-console">
      <div class="mh-content"></div>
      <div class="mh-tools">
        ${powerButtons(s.kit)}
        ${btn("escape",icon("up")+"Escape","mh-gold")}
      </div>
    </section>
  </div>`;
}
export function dossier(s,side){
  const escaped=s.players[side].exit,away=s.players[1-side].exit;
  const stolen=s.cases.filter(c=>c.owner===side);
  const display=escaped?stolen:s.marks.map(n=>s.cases[n]);
  return `<div class="mh-brief">
    <small>${escaped?"Exit secured":places[s.site][0]}</small>
    <div class="mh-contract">${display.map(c=>`<span class="${!escaped&&c.owner>=0?"mh-gone":""}">${art(c.art)}${!escaped&&c.owner>=0?icon(c.owner===side?"check":"close",18):""}</span>`).join("")}</div>
    <h2>${escaped?"You’re out.":away?"Last chance":stolen.length?"Pick your next prize":"Choose a treasure"}</h2>
    <p>${escaped?"Your haul is safe. Your rival is still inside.":away?"Leave before the clock hits zero or lose half your haul.":"Tap a treasure and solve its locks first. Starred prices include your private <b>+"+BONUS+"</b> bonus."}</p>
    ${escaped?"":`<div class="mh-perk"><b>${places[s.site][1]}</b> · ${s.site?places[s.site][2]:"Escape in time to keep it all."}</div><div class="mh-kbd">1–9 Select · 0 Vault · Q / W Abilities · E Exit</div>`}
  </div>`;
}
export function lockPanel(s){
  const n=s.target,c=s.cases[n],lock=s.puzzle;
  return `<div class="mh-lock" data-kind="${lock.kind}">
    <div class="mh-lock-name">${art(c.art)}<div><small>${instrumentName(lock.kind)?"Lock "+(s.keys[n]+1)+" / "+c.tier+" · "+pieces[c.art]:"Lock "+(s.keys[n]+1)+" / "+c.tier+" · "+labels[lock.kind]}</small><h2>${instrumentName(lock.kind)||pieces[c.art]}</h2></div>${btn("back",icon("close"),"mh-round","Back to gallery")}</div>
    ${instrumentName(lock.kind)?instrument(lock):`
    <p class="mh-task" aria-live="polite"></p>
    <div class="mh-cue"></div>
    <div class="mh-grid">
      ${cells.map(k=>btn("key-"+k,`<span></span><i>${k+1}</i>`,"mh-tile","Tile "+(k+1))).join("")}
    </div>
    <div class="mh-replay">${lock.kind==="echo"?btn("replay",icon("repeat",15)+" Replay","mh-text"):`<span>${icon(types[lock.kind],16)} ${lock.kind==="track"?"Each tap turns a tile 90°":"Follow the symbols from left to right"}</span>`}</div>`}
  </div>`;
}
export function trace(mask){
  const ends=[[18,0],[36,18],[18,36],[0,18]].filter((a,i)=>mask&(1<<i));
  return svg(`<path d="M${ends[0]} L18 18 L${ends[1]}" stroke-width="5"/><circle cx="18" cy="18" r="4" fill="#071920"/>`);
}
