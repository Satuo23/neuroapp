import {games} from "./data.js";

export const atlas = {
  30:["The star whale","Stargazer","#afdbff"],
  31:["Midnight radio","Broadcaster","#f4c489"],
  33:["The sky library","Archivist","#f5d49c"],
  34:["City of bridges","Bridge builder","#ebceaa"],
  35:["Istanbul Express","Conductor","#ffd099"],
  36:["Northern signal","Radio operator","#99dacf"],
  37:["Paper flight","Paper artist","#cce1b2"],
  38:["The knight’s gambit","Strategist","#ecd0aa"],
  39:["The glasshouse","Botanist","#aad8ff"],
};
export function seal(s) {
  if(!atlas[s.game] || !s.completed || s.assessment || !s.trials.length) return false;
  if(s.game===31) return s.trials[0].wordCount>=5;
  const graded=s.trials.filter(t=>typeof t.correct==="boolean");
  if(!graded.length) return [35,37,39].includes(s.game) && s.trials.every(t=>typeof t.response==="string"&&t.response.trim());
  return graded.filter(t=>t.correct).length >= Math.ceil(graded.length*(s.game===38 ? .6 : .8));
}
const goal=id=>id===31?"Validate five different words":id===38?"Win six moves": [35,37,39].includes(id)?"Reach 80% or finish a written run":"Reach 80% accuracy";
export function collection(runs) {
  const owned=new Set(runs.filter(seal).map(s=>s.game));
  return `<section class="atlas-collection" aria-label="Language atlas">
    <div><h2>Language atlas</h2><span>${owned.size} / 9 seals</span></div>
    <p>Earn a seal at 80% accuracy or by finishing a written run. Aim for five words on air and six wins in the gambit.</p>
    <div class="atlas-stamps">${Object.entries(atlas).map(([id,[name,title]])=>`<a href="#/exercise/${id}" class="${owned.has(+id)?"won":""}" title="${games[id-1].name} · ${goal(+id)}">
      <img src="./assets/language/${id}.webp" alt=""><span>${owned.has(+id)?"✓ "+title:name}</span></a>`).join("")}</div></section>`;
}
export function atlasReward(s,all) {
  if(!atlas[s.game] || !s.completed || s.assessment)return "";
  const won=seal(s), count=new Set(all.filter(seal).map(x=>x.game)).size;
  const previous=all.some(x=>x.id!==s.id && x.game===s.game && Date.parse(x.date)<Date.parse(s.date) && seal(x));
  const label=won?atlas[s.game][1]+(previous?" · Seal held":" · Seal earned"):goal(s.game)+" to earn this seal";
  return `<a class="atlas-reward" href="#/lab/language"><img alt="" src="./assets/language/${s.game}.webp"><span><small>Language atlas · ${count}/9</small><strong>${label}</strong></span><b aria-hidden="true">→</b></a>`;
}
