import {audit} from "./deals.js";
import {icon} from "../modules/icons.js";
import {names,prizes,quips,unlockAt,ROUNDS} from "./rules.js";

export const money=n=>n.toLocaleString("en-US");
const count=(n,label)=>n+" "+label+(n===1?"":"s");
export const src=name=>"./assets/mine/"+name+".webp";
export const imageOf=p=>src((p.gold?"gold":"")+p.hero);
export const thief=p=>`<img class="mn-animal" src="${imageOf(p)}" draggable="false" alt="">`;
export const loot=i=>`<img src="${src("loot"+i)}" draggable="false" alt="${prizes[i]}">`;
export const button=(key,html,style="",aria="")=>`<button type="button" data-mn="${key}" class="${style}" ${aria?`aria-label="${aria}"`:""}>${html}</button>`;
export const keyArt=`<svg class="mn-key-art" viewBox="0 0 32 32" fill="none" aria-hidden="true">
  <path fill="currentColor" fill-rule="evenodd" d="M29 10a9 9 0 0 1-11 9L8 29l-6 1 1-7 3-3 4 1-1-4 4-4A9 9 0 1 1 29 10Zm-5-2a3.2 3.2 0 1 0-4.5 4.5A3.2 3.2 0 0 0 24 8Z"/>
  <path d="m5 26 11-11m1-9 2-1" stroke="#fff9" stroke-width="1.5" stroke-linecap="round"/></svg>`;
export const logo=`<span class="mn-logo">MINE<i>!</i></span>`;
const small=(key,id,text)=>button(key,icon(id,17)+text,"mn-quiet");
const facePaths=[
  "M5 11Q8 6 10 11M14 11Q17 6 19 11M6 14Q12 24 18 14Z",
  "M5 10Q8 7 10 10M16 9V11M8 15Q13 19 17 13",
  "M6 7L9 6M15 6L18 7M8 10V11M16 10V11M9 17Q12 11 15 17Q12 19 9 17Z",
  "M3 8H21M5 8V12Q9 15 11 9M13 9Q15 15 19 12V8M9 16Q14 19 17 15",
  "M5 7L10 9M14 8L18 6M8 11V12M15 10V11M9 17L15 15"
];
export function face(i){
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle fill="currentColor" cx="12" cy="12" r="11"/>
    <path d="${facePaths[i]}" fill="none" stroke="#131b38" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
export const tutorial=`<div class="mn-example">
    <div>${thief({hero:1})}${thief({hero:5})}<b>Tied bids · 0</b></div>
    <div>${thief({hero:0})}${loot(1)}<b>Solo pick · +600</b></div></div>
    <p>Tap one treasure in five seconds. Change your pick until time runs out. Only you can see it.</p>
    <p><strong>Three keys for seven rounds.</strong> Pick alone and the loot is yours. When rivals pick the same loot, the highest key bid wins. If the highest bids tie, everyone there crashes.</p>
    <p>Choose Save, 1 or 2. Change your bid until time runs out. You spend your final bid even if you lose or jump alone. If time runs out before you pick, you keep your keys.</p>
    <p>Watch the key count and the last two picks under each rival, newest on the right. Only completed picks are shown.</p>
    <p><strong>Bluff</strong> tells everyone what you say you’ll pick. It never sets your real choice.</p>
    <p><strong>Private deals</strong> open before rounds 2, 4 and 7. Tap loot to change the split, then tap a thief to offer it. Accept, decline or go solo.</p>
    <p>Always make your own pick. Break a promise and everyone sees the double cross. In rounds 2 and 4, keep both promises to recover one key each, up to three.</p>
    <p>Unclaimed prizes grow. Round seven pays double. The biggest haul wins.</p>
    <small>1 / 2 / 3 to pick &nbsp; · &nbsp; Q / W / E to bluff &nbsp; · &nbsp; A / S / D to bid 0 / 1 / 2</small>`;
export function title(save){
  return `<section class="mn-cover"><div class="mn-pitch">
    <small class="mn-tag">Rooftop rivals</small>
    <h1>${logo}</h1>
    <h2>Pick your loot.<br>Outbid your rivals.</h2>
    <p>Seven rounds. Three keys. Tied bids crash.</p>
    <div class="mn-cta">${button("play",icon("play",21)+" Play now","mn-gold")}
      ${button("invite",icon("user",19)+" Invite friends","mn-glass")}</div>
    <div class="mn-links">${small("quick","signal","Find rival")}${small("join","grid","Join code")}${small("try","info","Practice")}</div>
    ${button("closet",`${thief(save)}<span><small>Playing as</small><b>${names[save.hero]}</b></span>
      <span><small>Best haul</small><b>${money(save.best)}</b></span>${icon("chev")}`,"mn-identity","Choose your thief and outfit")}
    <small class="mn-note">Play now vs computers &nbsp; · &nbsp; 2–6 with friends</small>
    </div></section>`;
}
export function wardrobe(save){
  return `<p>${count(save.games,"game")} &nbsp; · &nbsp; ${count(save.wins,"win")} &nbsp; · &nbsp; Best ${money(save.best)}</p>
    <p class="mn-trust">My promises &nbsp; ${save.kept||0} kept · ${save.broken||0} broken</p>
    <div class="mn-closet">${names.map((name,i)=>{
      const unlocked=save.totals[i]>=unlockAt;
      return button("hero-"+i,`${thief({hero:i,gold:save.hero===i&&save.gold})}<b>${name}</b>
        <span>${unlocked?"Gold unlocked":save.totals[i]+" / "+unlockAt+" steals"}</span>`,i===save.hero?"mn-selected":"mn-glass");
    }).join("")}</div><p>Steal five treasures with a thief to unlock their gold outfit.</p>
    ${save.totals[save.hero]>=unlockAt?button("gold",save.gold?"Wear classic":"Wear gold","mn-glass"):""}
    `;
}
export function sizePicker(value,min=2){
  return `<div class="mn-size" aria-label="Crew size">${[2,3,4,5,6].map(n=>
    `<button type="button" data-mn="size-${n}" aria-pressed="${value===n}" ${n<min?"disabled":""}>${n}</button>`).join("")}</div>`;
}
export function lobby(d,size){
  const {players}=d.state,host=d.host===d.side;
  return `<section class="mn-panel">
    <small>${d.public?"Head to head":"Private rooftop"}</small>
    <h2>${d.public?"Finding a rival…":"Gather your crew"}</h2>
    ${d.public?'<p>Play starts when another thief joins.</p>':`<strong class="mn-code">${d.code}</strong>
      ${button("copy","Copy invite link","mn-glass")}
      <div class="mn-lineup">${players.map((p,i)=>`<span>${thief(p)}<b>${i===d.side?"You":names[p.hero]}</b></span>`).join("")}</div>
      <p>${players.length} / 6 joined · You’re ${names[players[d.side].hero]}</p>
      ${host?`<small>Total players</small>${sizePicker(size,players.length)}
        <p>${players.length<2?"Invite at least one friend to start.":size>players.length?"Computers will fill "+(size-players.length)+" open seats.":"Everyone plays together."}</p>
        <button class="mn-gold" data-mn="start" ${players.length<2?"disabled":""}>Start game</button>`:
        '<p>Waiting for the host to start…</p>'}`}
    ${button("menu","Leave room","mn-quiet")}</section>`;
}
export function table(s,side,practice){
  return `<section class="mn-table ${practice?"mn-training":""}" style="--crew:${s.players.length}" aria-label="Rooftop">
    <div class="mn-status"><div><small>${practice?"Practice":"Round"}</small><strong class="mn-round"></strong></div>
      <div class="mn-clock"><small></small><strong></strong></div>
      <div><small>Your haul</small><strong class="mn-balance"></strong></div>
      <div class="mn-line"><i></i></div></div>
    <section class="mn-bargain" aria-live="polite" hidden></section>
    <div class="mn-prompt" aria-live="polite"><h2></h2><span></span></div>
    <div class="mn-loot">${prizes.map((name,n)=>`<div class="mn-slot">
      ${button("pick-"+n,`<span class="mn-label"></span>
        <span class="mn-object">${loot(n)}<i></i></span><span class="mn-rim"></span>
        <span class="mn-value"><small>${name}</small><b></b></span><span class="mn-key">${n+1}</span>`,"mn-pick")}
      ${button("point-"+n,icon("signal",15)+" Bluff","mn-bluff","Publicly point to "+name)}
      <strong class="mn-outcome"></strong>
    </div>`).join("")}</div>
    <div class="mn-crew">${s.players.map((p,i)=>`<div class="mn-seat ${i===side?"mn-you":""}">
      <div class="mn-voice"></div>
      <div class="mn-runner">${thief(p)}</div><div class="mn-foot"></div>
      <div class="mn-name"><small>${i===side?"You":names[p.hero]}</small><strong></strong><span class="mn-read"></span></div>
      <div class="mn-result"></div>
    </div>`).join("")}</div>
    <div class="mn-controls">
      <div class="mn-ring" role="group" aria-label="Secret key bid"><small></small>
        ${[0,1,2].map(k=>button("bid-"+k,k?keyArt+k:"Save","mn-bid",["Save keys (A)","Bid one key (S)","Bid two keys (D)"][k])).join("")}
      </div>
      ${practice?button("resolve","Reveal","mn-gold"):`<div class="mn-emotes">${quips.map((q,i)=>button("say-"+i,face(i),"mn-quip",q)).join("")}</div>`}
    </div>
    <div class="mn-receipt" aria-live="polite"></div>
    <div class="mn-fx" aria-hidden="true"></div>
  </section>`;
}
export function ending(s,side,profile,best,unlocked,online,film,medal){
  const order=s.players.map((p,i)=>({...p,i})).sort((a,b)=>b.score-a.score);
  const me=s.players[side],top=order[0],tied=top.score===order[1].score;
  const heading=tied?top.score===0?"All crashed!":"Shared win!":top.i===side?"You win!":names[top.hero]+" wins!";
  return `<section class="mn-finals">${film}<section class="mn-panel mn-finish"><small>Final haul &nbsp; / &nbsp; 7 rounds</small><h2>${heading}</h2>
    <div class="mn-podium">${order.filter(p=>p.score===top.score).map(thief).join("")}</div>
    <div class="mn-scores">${order.map(p=>`<div class="${p.i===side?"mn-me":""}">
      ${thief(p)}<b>${p.i===side?"You · "+names[p.hero]:names[p.hero]+(p.bot?" · AI":"")}</b><span>${count(p.grabs,"steal")}</span><strong>${money(p.score)}</strong></div>`).join("")}</div>
    <p>${best?"New personal best!":"Best haul · "+money(profile.best)}
      ${unlocked?" · Gold outfit unlocked!":profile.totals[me.hero]<unlockAt?" · "+count(unlockAt-profile.totals[me.hero],"steal")+" to gold":""}</p>
    <div class="mn-finish-actions">${button("again",icon("repeat",19)+(online?" Rematch":" Play again"),"mn-gold")}
      ${button("awards",icon("star",18)+(medal?`<span><small>All awards</small>${medal.title}</span>`:" Awards"),"mn-glass")}</div>
    <div>${button("review","Round recap","mn-quiet")}${button("menu","Back to menu","mn-quiet")}</div>
  </section></section>`;
}
export function historyPanel(s,side){
  return `<p>Each number beside a key is the final bid. Tied leaders leave the prize behind.</p><div class="mn-recap">${s.history.map((h,k)=>{
    const n=h.picks[side],bidders=h.picks.flatMap((p,i)=>n>=0&&p===n?[i]:[]);
    return `<div><b>${k+1}</b>${n<0?"":loot(n)}
      <span class="mn-bid-list">${n<0?"No pick":bidders.map(i=>`<span class="${h.earnings[i]?"mn-paid":""}">${i===side?"You":names[s.players[i].hero]} ${keyArt}${h.bids[i]}</span>`).join("")}
        ${h.refunds[side]?"<em>Deal bonus +1 key</em>":""}</span>
      <strong>+${money(h.earnings[side])}</strong></div>
      ${h.deals.map(d=>`<section class="mn-report">${[d.from,d.to].map(i=>{
        const a=audit(h,i);
        return `<span class="mn-${a.result}">${names[s.players[i].hero]} · ${prizes[a.prize]} ${a.result==="kept"?"kept":a.result==="missed"?"missed":"→ "+prizes[h.picks[i]]+" (broken)"}</span>`;
      }).join("")}</section>`).join("")}`;
  }).join("")}</div>${button("close","Done","mn-gold")}`;
}
