import {art,btn} from "./art.js";
import {pieces} from "./rules.js";
import {places,ranks,prizeArt,milestones,levelOf,displayCase} from "./tour.js";

const colours=["#79eddb","#fa9085","#8bcaff","#e7a8ff","#d9e0ef","#ffcf65"];
const finishes=["Malachite","Vermilion","Sapphire","Amethyst","Moonstone","Imperial"];
const craft=["Kestrel","Viper","Swift","Falcon","Spectre","Monarch"];
const maskColours=["#47dbcf","#df3652","#8584ff"];
const crests=[
  "M26 18 18 3 37 14 44 1 51 14 70 3 62 18 44 24Z",
  "M19 17 Q4 13 8 1Q32 2 44 16Q56 2 80 1Q84 13 69 17L44 28Z",
  "M30 19Q31 5 44 1Q57 5 58 19L44 27Z"
];
export const describe=n=>["Jade","Scarlet","Violet"][n%3]+" "+["crown","wing","plume"][Math.floor(n/3)];
function enamel(n,fill){
  const crest=Math.floor(n/3);
  return `<g stroke="#ffde98" stroke-width="1.6" stroke-linejoin="round">
    <path fill="${fill}" d="${crests[crest]}"/>
    <path fill="${fill}" d="M2 13Q25 9 44 23Q63 9 86 13L80 30Q69 50 52 42L44 53 36 42Q19 50 8 30Z"/>
    <path fill="#070f1b" d="M12 19Q27 17 38 31Q20 38 12 19M76 19Q61 17 50 31Q68 38 76 19"/>
    <path fill="none" d="M7 25Q21 45 36 37L44 46 52 37Q67 45 81 25M44 31V45"/>
    <path fill="#fff6ce" d="M44 15L49 24 44 32 39 24Z"/>
    ${[0,1,2].slice(0,n%3+1).map(k=>`<circle fill="white" cx="${44+(k-n%3/2)*7}" cy="12" r="2"/>`).join("")}
  </g>`;
}
export const mask=n=>`<svg aria-hidden="true" viewBox="0 0 88 54" class="mh-venetian">${enamel(n,maskColours[n%3])}</svg>`;
export function suit(n){
  const color=colours[n];
  return `<svg class="mh-face" aria-hidden="true" viewBox="0 0 64 64" style="color:${color}">
    <circle cx="32" cy="32" r="31" fill="#05171d" stroke="currentColor"/>
    <path fill="currentColor" d="M9 51L21 40H43L55 51Q32 73 9 51Z"/>
    <path fill="#071825" d="M13 54L22 42H42L51 54 34 62 44 43 32 54 20 43 29 62Z"/>
    <path fill="#05111a" stroke="currentColor" stroke-width="1.6" d="M13 38Q15 -16 45 16L51 38 32 53Z"/>
    <g transform="translate(10 13) scale(.5)">${enamel([0,4,8,2,7,3][n],color)}</g>
    </svg>`;
}
// Each air taxi has a different silhouette. The last three have swept wings.
export function vehicle(n){
  const bodies=[
    "M12 22 34 13 55 18 64 9 69 20 95 24 82 30 34 31Z",
    "M7 7 40 20 57 12 98 26 60 30 9 25 23 20Z",
    "M10 18 18 4 39 16 74 16 95 26 77 29 36 34 16 27Z",
    "M4 4 47 18 61 12 96 22 82 29 15 37 32 23Z",
    "M3 21 48 4 97 21 72 29 7 36 26 25Z",
    "M4 3 27 15 21 4 55 16 76 11 97 23 73 28 31 40 38 27 10 29Z"
  ];
  return `<svg class="mh-craft" aria-hidden="true" viewBox="0 0 100 43" stroke-linejoin="round">
    <path d="M29 18H1L24 23 0 27H30Z" fill="#9ffbff"/>
    <path fill="#0a1a24" stroke="${colours[n]}" stroke-width="2" d="${bodies[n]}"/>
    <path fill="${colours[n]}" d="M31 23 64 18 83 23Z M38 26 29 34 66 26Z"/>
    <path d="M58 17Q66 6 79 20Z" fill="#96fffc" stroke="#ffe7af"/></svg>`;
}
export const countLoot=g=>pieces.filter((_,id)=>g.collection&(1<<id)).length;
const label=n=>String(n+1).padStart(2,"0");
export const sceneImg=id=>`<img class="mh-pan" src="./assets/heist/${id}.webp" alt="">`;
export function siteButton(save){
  const [title,,,image]=places[save.site];
  return btn("sites",`${sceneImg(image)}<span><small>Destination &nbsp; / &nbsp; ${label(save.site)}</small><strong>${title}</strong></span><b>Change &nbsp; ›</b>`,"mh-destination");
}
export function selection(save){
  return `<section class="mh-salon"><small>The Grand Tour &nbsp; / &nbsp; 01 — 06</small>
    <h2>Choose your heist</h2><p>Set the destination for solo play and private invitations. The host picks the location in open matches.</p>
    <div class="mh-itinerary">${places.map(([title,rule,copy,image,tint],n)=>btn("site-"+n,
      `${sceneImg(image)}<small>${label(n)} &nbsp; / &nbsp; ${n===save.site?"Selected":rule}</small>
      <div class="mh-pair">${prizeArt(n).map(art).join("")}</div><strong>${title}</strong><span>${copy}</span>`,
      "mh-place"+(n===save.site?" mh-chosen":"")).replace('class="mh-place',`style="--tint:${tint}" class="mh-place`)).join("")}</div>
    ${btn("menu","Back to Mind Heist","mh-glass")}</section>`;
}
function calling(g){
  return `<div class="mh-calling" style="--tint:${colours[g.style]}">${suit(g.style)}<div><small>${finishes[g.style]} &nbsp; / &nbsp; ${craft[g.style]}</small><strong>${ranks[g.rank]}</strong></div>${vehicle(g.style)}</div>`;
}
function shelves(g,visit){
  const groups=[...places.map((p,k)=>[p[0],prizeArt(k)]),["The originals",[0,1,2,3,4,5,6,7,8]],["Midnight collection",[9]]];
  return `<div class="mh-collection">${groups.map(([name,ids])=>`<section><small>${name} &nbsp; ${ids.every(id=>g.collection&(1<<id))?"✓":""}</small><div>
    ${ids.map(id=>{
      const owned=!!(g.collection&(1<<id));
      const content=`${art(id)}<span>${pieces[id]}</span>`;
      return visit?`<div class="mh-plinth ${owned?"":"mh-missing"}">${content}</div>`:
        btn("relic-"+id,content,"mh-plinth"+(owned?"":" mh-missing"),pieces[id]+(owned?" collected":" missing"));
    }).join("")}</div></section>`).join("")}</div>`;
}
export function visit(g){
  return `${calling(g)}<p>${countLoot(g)} / 22 treasures on display</p>${shelves(g,true)}`;
}
export function progress(save){
  const rank=levelOf(save.xp),goal=milestones[rank+1],base=milestones[rank];
  return `<div class="mh-career"><span>${save.xp.toLocaleString("en-US")} XP</span><span>${goal?goal-save.xp+" XP to "+ranks[rank+1]:"Legend · All styles unlocked"}</span>
    <i><i style="width:${goal?100*(save.xp-base)/(goal-base):100}%"></i></i></div>`;
}
export function gallery(save){
  const g=displayCase(save);
  return `<section class="mh-salon mh-gallery"><small>Private collection &nbsp; / &nbsp; ${countLoot(g)} of 22</small><h2>My gallery</h2>
    ${calling(g)}${progress(save)}<p>${save.runs} heists &nbsp; · &nbsp; ${save.wins} wins &nbsp; · &nbsp; Best haul ${save.best}</p>
    <div class="mh-wardrobe">${ranks.map((rank,i)=>btn("style-"+i,
      `${suit(i)}<strong>${finishes[i]}</strong><span>${save.style===i?"Equipped":g.rank>=i?"Equip":milestones[i]+" XP"}</span>`,
      save.style===i?"mh-chosen":"",rank+", "+finishes[i]+" suit and "+craft[i]).replace("<button",i>g.rank?"<button disabled":"<button")).join("")}</div>
    <p>Each rank unlocks a mask, suit, calling card and aircraft. Escape with a treasure to put it on display.</p>
    ${shelves(g,false)}${btn("menu","Back to Mind Heist","mh-gold")}</section>`;
}
export function inspect(save,id){
  const owned=save.collection&(1<<id),site=id>=10?Math.floor((id-10)/2):save.site;
  return `<div class="mh-inspect ${owned?"":"mh-missing"}">${sceneImg(places[site][3])}${art(id)}</div>
    <p>${owned?"In your collection. ": "Escape with this piece to keep it. "}${id===9?"The vault opens after three thefts.":id<9?"Appears across the Grand Tour.":"Exclusive to "+places[site][0]+"."}</p>`;
}
