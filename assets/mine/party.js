import {audit,promiseFor} from "./deals.js";
import {names,prizes} from "./rules.js";
import {money,loot,thief,button} from "./views.js";

const label=(s,i)=>names[s.players[i].hero];
const svg=path=>`<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const swap=svg('<path d="M3 8h17l-5-5M21 16H4l5 5"/>');
const loop=svg('<path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>');
export function standing(t){
  if(!t||!t.kept&&!t.broken)return "New face";
  return !t.broken?"True blue":!t.kept?"Double dealer":"Wild card";
}
export function dealDesk(s,i,split){
  const d=s.deal,free=!d,passed=d?.status==="pass",incoming=d?.status==="pending"&&d.to===i;
  const j=d&&!passed?(d.from===i?d.to:d.from):-1;
  const rival=j<0?"Partner":label(s,j);
  const heading=free?"Make a deal":passed?"Going solo":d.status==="sealed"?"Deal sealed!":
    d.status==="declined"?"No deal":incoming?rival+" wants a deal":"Offer sent";
  const sub=free?"Tap a thief to offer this split.":passed?"Make your secret pick when the timer resets.":
    d.status==="sealed"?(s.round===7?"Pick as promised or double-cross "+rival+".":"Both keep your word to recover one key each."):
    d.status==="declined"?"You’re both free to choose.":incoming?(s.round===7?"Only you two can see this offer.":"Both keep your word to recover one key each."):"Waiting for "+rival+"…";
  function item(side,owner){
    const n=free?split[side]:promiseFor(d,owner);
    const html=`<small>${side?rival:"You"}</small>${loot(n)}<b>${prizes[n]}</b><span>${money(s.values[n])}</span>${free?loop:""}`;
    return free?button("item-"+side,html,"mn-share","Change "+(side?"their":"your")+" prize, currently "+prizes[n]):
      `<div class="mn-share">${html}</div>`;
  }
  return `<div class="mn-offer-head"><small>Private offer &nbsp; / &nbsp; ${s.round===7?"Final round":"Deal bonus +1 key"}</small>
    <h2>${heading}</h2><p>${sub}</p></div>
    ${passed?`<div class="mn-single">${thief(s.players[i])}</div>`:`<div class="mn-contract">
    ${item(0,i)}${free?button("swap",swap,"mn-switch","Swap treasures"):'<span class="mn-seal">'+(d.status==="sealed"?"✓":"&")+'</span>'}${item(1,j)}</div>`}
    <div class="mn-partners">${free?`<div class="mn-choices">${s.players.map((p,k)=>k===i?"":button("send-"+k,
      thief(p)+`<b>${names[p.hero]}</b><span>${standing(p.trust)}</span>`,"mn-dealer","Offer a deal to "+names[p.hero]+", "+standing(p.trust))).join("")}</div>
      <div class="mn-pass"><span>Tap loot to change it</span>${button("pass","Go solo","mn-glass")}</div>`:
      passed?"":`<div class="mn-dossier">${thief(s.players[j])}<div><b>${rival} · ${standing(s.players[j].trust)}</b>
      <span>Promises this match &nbsp; ${s.players[j].trust.kept} kept · ${s.players[j].trust.broken} broken</span></div></div>
      ${incoming?`<div class="mn-response">${button("decline","Decline","mn-glass") + button("accept","Accept deal","mn-gold")}</div>`:""}`}</div>`;
}
export function receipt(s,side){
  const h=s.last;
  if(!h.deals.length)return "";
  const own=h.deals.find(d=>d.from===side||d.to===side);
  const entries=(own?[own]:h.deals).flatMap(d=>[d.from,d.to]);
  const broken=entries.filter(i=>audit(h,i).result==="broken");
  const missed=entries.some(i=>audit(h,i).result==="missed");
  const focus=broken.includes(side)?side:broken[0];
  const i=focus??(entries.includes(side)?side:entries[0]);
  const {peer,prize}=audit(h,i);
  const summary=broken.length?`${label(s,i)} promised ${prizes[prize]}, took aim at ${prizes[h.picks[i]]}.`:
    missed?"Someone missed the pick. No betrayal counted.":`${label(s,i)} and ${label(s,peer)} kept their word.`;
  return `<div class="mn-strip ${broken.length?"mn-torn":""}">${thief(s.players[i])}<div><b>${broken.length?"Double cross!":missed?"Deal expired":h.refunds[side]?"Deal kept! +1 key":"Deal kept!"}</b><span>${summary}</span></div>${thief(s.players[peer])}</div>`;
}
export function flashback(s,scene){
  const {index,crowd,liars,biggest,solo,locksmith}=scene,h=s.history[index];
  const headline=liars.length?"Double cross!":locksmith!=null?"Keys to the vault!":crowd.length>2?crowd.length+"-way pileup!":crowd.length?"Head-on collision":biggest?"Clean getaway":"Nobody jumped";
  const who=i=>label(s,i),first=liars[0];
  const copy=liars.length?`${who(first)} promised ${who(audit(h,first).peer)} they’d pick ${prizes[audit(h,first).prize]}. They went for ${prizes[h.picks[first]]} instead.`:
    locksmith!=null?`${who(locksmith)} outbid ${crowd.length-1} ${crowd.length===2?"rival":"rivals"} with ${h.bids[locksmith]===1?"one key":"two keys"} and took ${money(h.earnings[locksmith])}.`:
    crowd.length?`${crowd.length===2?crowd.map(who).join(" and "):crowd.length+" thieves"} went for ${prizes[h.picks[crowd[0]]]} and missed out on ${money(h.values[h.picks[crowd[0]]])}.`:
    solo.length?`${who(h.earnings.indexOf(biggest))} got away with ${money(biggest)}. No witnesses, surely?`:"Even the gold was left behind.";
  return `<section class="mn-cinema"><div class="mn-cut"><small>Rooftop replay &nbsp; / &nbsp; Round ${index+1}</small>
    ${button("replay",loop+" Replay","mn-rewind")}</div>
    <div class="mn-screen" aria-hidden="true">
      <div class="mn-cast">${h.values.map((value,k)=>`<div class="mn-object">${loot(k)}<b>${money(value)}</b></div>`).join("")}</div>
      <div class="mn-recast">${s.players.map((p,i)=>`<div class="mn-seat"><div class="mn-runner">${thief(p)}</div>
        <span>${h.picks[i]<0?"–":loot(h.picks[i])}${h.earnings[i]?"+"+money(h.earnings[i]):h.picks[i]<0?"":h.earnings.some((v,k)=>v&&h.picks[k]===h.picks[i])?"Outbid":"Crash"}</span></div>`).join("")}</div>
      <div class="mn-fx"></div>
    </div><div class="mn-caption"><h2>${headline}</h2><p>${copy}</p></div></section>`;
}
const medals={
  lock:'<circle cx="16" cy="8" r="6"/><path d="m12 12-10 10m3-3 3 3m0-6 2 2"/>',
  grab:'<path d="M3 5l5 5 4-7 4 7 5-5-2 12H5Z M6 21h12"/>',
  lie:'<path d="M15 6q-2-5-8-2t1 8l7 2q6 2 2 6H5 M13 5l3-2 4 4-2 3-5-3Z"/>',
  crash:'<path d="M9 1l5 7 7-4-3 9 5 5-9-1-5 6-1-8-7-2 6-4Z"/>',
  rivals:'<path d="M3 3l15 15M21 3L6 18M5 15l4 4m6 0 4-4M3 21l4-4m14 4-4-4"/>',
  lucky:'<path d="M2 9l5-6h10l5 6-10 12Z M2 9h20M9 4l-2 5 5 12 5-12-2-5"/>',
  bluff:'<path d="M2 6q10 4 20 0 0 17-10 9Q2 23 2 6Z M6 11l3 1m9-1-3 1"/>'
};
export function trophies(s,list,side){
  if(!list.length)return "<p>No steals or collisions this time.</p>";
  return `<div class="mn-honors">${list.map(({kind,title,value:v,ids,count,missed})=>{
    const stat=(word)=>v+" "+word+(v===1?"":"s");
    const line={lock:stat("winning bid"),grab:stat("steal"),lie:stat("broken promise"),crash:v+" "+(v===1?"crash":"crashes"),
      lucky:money(v||0)+" in one jump",bluff:stat("bluff")+" with a clean steal",
      rivals:`${count} shared ${count===1?"crash":"crashes"} · ${money(missed||0)} left behind`}[kind];
    return `<article data-award="${kind}" class="${ids.includes(side)?"mn-earned":""}"><div>${ids.map(i=>thief(s.players[i])).join("")}</div>
      <strong>${svg(medals[kind])}${title}</strong><b>${ids.map(i=>side===i?"You":label(s,i)).join(" &amp; ")}</b>
      <span>${line}</span>${kind==="rivals"?"<em>Maybe you two should talk.</em>":""}</article>`;
  }).join("")}</div>`;
}
