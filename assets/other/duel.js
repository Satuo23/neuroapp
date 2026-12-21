import {profileFor} from "./model.js";

const rounds=7;
const periods=[["current","Present"],["day","Yesterday"],["week","Week ago"],["month","Month ago"],["best","Best"]];
const names=["Focus","Speed","Memory","Patterns","Rule switch","Visual rhythm","Meaning"];
const arrows=["↑","→","↓","←"],shapes=["▲","●","■","◆"];
const words=[
  ["scarce","rare","plentiful"],["expand","grow","shrink"],["protect","guard","harm"],
  ["bold","brave","timid"],["swift","fast","slow"],["silent","quiet","noisy"],
  ["ancient","old","modern"],["refuse","reject","accept"],["broad","wide","narrow"],
  ["assist","help","hinder"],["fragile","delicate","sturdy"],["distant","far","near"],
  ["hidden","secret","visible"],["weary","tired","rested"],["permit","allow","forbid"]
];
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const int=(rng,n)=>Math.floor(rng()*n);
const shuffle=(a,rng)=>{
  a=[...a];
  for(let i=a.length-1;i>0;i--){const j=int(rng,i+1);[a[i],a[j]]=[a[j],a[i]]}
  return a;
};
const esc=value=>String(value).replace(/[&<>"']/g,a=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[a]));
const at=(p,i)=>p.regions?.[i];
const seconds=n=>(n/1000).toFixed(2)+" s";
const percent=n=>Math.round(n*100)+"%";

// Shrink small samples towards the player's own average. A missing category
// gets an exploratory round, never a label claiming poor performance.
export function focusAreas(p){
  return names.map((name,i)=>{
    const r=at(p,i),n=r?.n||0;
    const loss=n&&r.accuracy!=null?1-r.accuracy:1-p.accuracy;
    const lag=n&&r.rt&&p.rt?clamp((r.rt/p.rt-1)*.08,0,.12):0;
    return {name,i,n,weight:(loss+lag)*n/(n+5)+(1-p.accuracy)*5/(n+5)};
  }).sort((a,b)=>b.weight-a.weight||b.n-a.n||a.i-b.i);
}

export function architect(p,played,rng=Math.random){
  const rank=focusAreas(p);
  const studied=rank.filter(r=>r.n);
  const recent=played.at(-1);
  const unseen=rank.filter(r=>!played.some(t=>t.area===r.i));
  const retry=played.find(t=>!t.correct&&t.area!==recent?.area&&played.filter(q=>q.area===t.area).length===1);
  if(!played.length)return studied[0]?.i??0;
  if(retry&&played.length%2===0)return retry.area;
  if(played.length===1&&studied.length>1)return studied[1].i;
  if(played.length===rounds-1&&studied.length)return studied.find(r=>r.i!==recent?.area)?.i??studied[0].i;
  if(unseen.length)return unseen[int(rng,unseen.length)].i;
  return rank.find(r=>r.i!==recent?.area).i;
}

// All alternatives and the rival's response exist before a player can tap.
// A common incorrect button becomes a lure, without biasing target position.
export function challenge(area,traces=[],rng=Math.random){
  const errors=[0,0,0,0];
  for(const t of traces.slice(-20))if(t.correct===false)errors[t.choice]++;
  const lure=errors.indexOf(Math.max(...errors));
  const answer=int(rng,4);
  const trap=errors[lure]>=2&&answer!==lure;
  const foil=trap?lure:(answer+1+int(rng,3))%4;
  let options=shuffle(arrows,rng),cue,stim,explain,preview="",delay=0;
  if(area===0){
    const outer=options[foil];
    cue="Match the middle arrow";
    stim=outer+outer+options[answer]+outer+outer;
    explain="The third arrow pointed "+options[answer]+".";
  }else if(area===1){
    options=shuffle(["56","65","59","95","69","96","86","68"],rng).slice(0,4);
    cue="Find the exact match";stim=options[answer];
    explain="The number was "+stim+".";
  }else if(area===2){
    options=shuffle(shapes,rng);
    const line=shuffle(options,rng);
    const ordinal=["first","second","third","fourth"][line.indexOf(options[answer])];
    preview=line.join(" ");delay=2300;
    cue="Which mark came "+ordinal+"?";stim="•  •  •  •";
    explain="The order was "+preview+".";
  }else if(area===3){
    const n=1+int(rng,15),inc=2+int(rng,6);
    options=Array(4);options[answer]=String(n+inc*3);options[foil]=String(n+inc*2);
    const extra=shuffle([n+inc*3+1,n+inc*3-1],rng);
    for(let i=0;i<4;i++)if(!options[i])options[i]=String(extra.pop());
    cue="Continue the sequence";stim=[n,n+inc,n+inc*2,"?"].join("  ");
    explain="Each step adds "+inc+".";
  }else if(area===4){
    const turn=1+int(rng,3);
    const initial=arrows[(arrows.indexOf(options[answer])+4-turn)%4];
    const idx=options.indexOf(initial);[options[idx],options[foil]]=[options[foil],options[idx]];
    cue=["","Turn 90° right","Point the opposite way","Turn 90° left"][turn];
    stim=initial;explain=initial+" turns into "+options[answer]+".";
  }else if(area===5){
    // Visual analogue to the timing region, playable with muted sound.
    options=shuffle(["●•••","•●••","••●•","•••●"],rng);
    const idx=options[answer].indexOf("●");
    const beats=Array(4).fill("·");beats[idx]="◆";
    preview=beats.join(" ");delay=1900;
    cue="Where was the diamond?";stim="1  2  3  4";
    explain="Beat "+(idx+1)+" held the diamond.";
  }else{
    const deck=shuffle(words,rng),[word,same,opposite]=deck.pop(),invert=rng()<.5;
    options=Array(4);options[answer]=invert?opposite:same;options[foil]=invert?same:opposite;
    for(let i=0;i<4;i++)if(!options[i])options[i]=deck.pop()[1];
    cue=invert?"Choose the opposite":"Choose the closest meaning";stim=word;
    explain=word+" means "+same+". Its opposite is "+opposite+".";
  }
  return {area,options,cue,stim,answer,foil,trap:trap&&[0,3,4,6].includes(area),preview,delay,explain};
}

export function rivalMove(profile,q,rng=Math.random){
  const r=at(profile,q.area);
  const share=r?.n&&r.accuracy!=null?Math.min(.42,r.n/40):0;
  const hit=profile.accuracy*(1-share)+(r?.accuracy??0)*share;
  const base=clamp(profile.rt||1100,300,3000);
  const multiplier=[1,.84,1.18,1.46,1.16,1.06,1.34][q.area];
  const rt=Math.round(clamp(base*(.83+.4*rng())*multiplier,310,3750));
  const choice=rng()<hit?q.answer:q.foil;
  return {choice,correct:choice===q.answer,rt};
}

export function tally(a,b){
  const score=(x,y)=>x.correct?2+Number(!y.correct||x.rt<y.rt):0;
  return [score(a,b),score(b,a)];
}

const icon=(ghost)=>`<svg class="duel-person" viewBox="0 0 52 52" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6">
  <circle cx="26" cy="26" r="23.5" opacity=".32" stroke-dasharray="${ghost?"3 3":"25 3"}"/>
  <path d="M9 40Q26 23 43 40M17.5 20a8.5 9.5 0 1 0 17 0a8.5 9.5 0 1 0-17 0" fill="currentColor" fill-opacity=".14"/>
  ${ghost?'<path d="M16 15h21M15 20h22M16 25h21M14 37h24M15 41h22" opacity=".7"/>':''}
</svg>`;
const lane=(ghost,label,score,detail)=>`<div class="duel-lane ${ghost?"duel-other":""}">
  <div>${icon(ghost)}<span>${label}</span><b>${score}</b></div>
  <span class="duel-status">${detail}</span>
</div>`;
const board=(title,scores,left,right)=>`<div class="duel-board">${lane(false,"You",scores[0],left)}${lane(true,title,scores[1],right)}</div>`;

export function mount({host,signal,history,profile,save,finish,scene,later}){
  const menu=periods.map(([key,label])=>({
    key,label,p:key==="current"?profile:profileFor(history,key)
  }));
  const areas=focusAreas(profile.original||profile),weak=areas.find(r=>r.n);
  let selected=0,ended=false,stage="pick",traces=[],log=[],scores=[0,0],turn=0;
  function display(html){
    host.innerHTML=html;host.scrollTop=0;
  }
  function screen(){
    const {p,key,label}=menu[selected];
    const name=p.n?esc(p.style):"Demo rival";
    const date=p.asOf&&key!=="current"?new Date(p.asOf).toLocaleDateString("en-AU",{day:"numeric",month:"short",year:"numeric"}):"";
    const sample=p.n?(key==="best"?"Best run":key==="current"?(p.path?esc(p.path)+" path":"Current profile"):"History through "+date)+" · "+p.n+" calls":"Demo until you have scored decisions";
    display(`<div class="oy-tag">Mirror arena</div>
      <h2>Fight your past self</h2>
      <div class="oy-options duel-periods" aria-label="Rival snapshot">${menu.map(({label,p},i)=>`<button data-rival="${i}" aria-pressed="${selected===i}" ${p?"":"disabled"}>${label}</button>`).join("")}</div>
      <div class="duel-profile">${icon(true)}
        <div><strong>${name}</strong><small>${sample}</small></div>
        <div><strong>${percent(p.accuracy)}</strong><small>${p.timed||p.simulated?seconds(p.rt):"Demo pace"}</small></div>
      </div>
      <p>Seven rounds against a simulation. Score 2 for a correct call and 1 extra for being first correct. Win on points.</p>
      <small>${weak?"Your first challenge targets "+weak.name.toLowerCase()+". ":""}${menu.some(m=>!m.p)?"Dimmed snapshots need more history.":""}</small>
      <button class="oy-go" data-duel="start">Race ${p.n?"this double":"demo rival"}</button>`);
  }
  function play(){
    if(ended||signal.aborted)return;
    stage="watch";
    const {p,label}=menu[selected],serial=++turn;
    const area=architect(profile.original||profile,log),q=challenge(area,[...(save.traces||[]),...traces]);
    const bot=rivalMove(p,q);
    let botReady=false,me=null;
    const caption=p.n?label:"Demo";
    const lanes=()=>host.querySelectorAll(".duel-status");
    function settle(){
      if(stage!=="live"||!me||!botReady||serial!==turn)return;
      stage="result";
      const gains=tally(me,bot);
      scores=scores.map((s,i)=>s+gains[i]);
      traces.push(me);log.push({area,correct:me.correct});
      scene({pulse:me.correct?1:-1,accent:me.correct?"#6bffdc":"#ff9b9b"});
      const detail=(m,i)=>`<span class="${m.correct?"duel-hit":"duel-miss"}">${m.correct?"✓":"×"} ${q.options[m.choice]}</span> · ${seconds(m.rt)} · +${gains[i]}`;
      const last=turn===rounds;
      display(`<div class="oy-tag">Round ${turn} / ${rounds} · ${names[area]}</div>
        ${board(caption,scores,detail(me,0),detail(bot,1))}
        <h2>${me.correct?(bot.correct&&me.rt>bot.rt?"Both correct":bot.correct&&me.rt===bot.rt?"Even speed":"First correct"):bot.correct?"Rival scores":"No points"}</h2>
        <p>${q.explain}</p>
        <small>${q.trap?"The architect put a decoy on a button you often missed. ":""}${scores[0]===scores[1]?"Scores level.":(scores[0]>scores[1]?"You lead by ":"Rival leads by ")+Math.abs(scores[0]-scores[1])+"."}</small>
        <button class="oy-go" data-duel="next">${last?"See result":"Next round"}</button>`);
    }
    function live(){
      if(serial!==turn||signal.aborted)return;
      stage="live";
      display(`<div class="oy-tag">${names[area]} · ${turn} / ${rounds} · Simulation</div>
        ${board(caption,scores,"Your call","Thinking…")}
        <div class="duel-stim"><strong>${q.cue}</strong><div>${q.stim}</div></div>
        <div class="duel-options">${q.options.map((o,i)=>`<button type="button" data-move="${i}"><small>${i+1}</small>${o}</button>`).join("")}</div>`);
      const started=performance.now();
      function lock(choice){
        if(stage!=="live"||me||serial!==turn||signal.aborted)return;
        me={choice,answer:q.answer,correct:choice===q.answer,rt:Math.max(1,Math.round(performance.now()-started))};
        lanes()[0].textContent="Locked · "+seconds(me.rt);
        for(const button of host.querySelectorAll("[data-move]")){
          button.disabled=true;
          button.setAttribute("aria-pressed",String(+button.dataset.move===choice));
        }
        settle();
      }
      host.querySelector(".duel-options").addEventListener("click",e=>{
        const b=e.target.closest("[data-move]");if(b)lock(+b.dataset.move);
      },{signal});
      later(()=>{
        if(serial!==turn||stage!=="live"||signal.aborted)return;
        botReady=true;lanes()[1].textContent="Locked · "+seconds(bot.rt);settle();
      },bot.rt);
    }
    display(`<div class="oy-tag">Round ${turn} / ${rounds}</div>
      ${board(caption,scores,"Ready","Simulated")}
      <div class="duel-stim"><strong>${q.preview?(area===5?"Remember the diamond position":"Remember the order"):names[area]}</strong><div>${q.preview||"•••"}</div></div>
      <small>${q.preview?"The pattern will disappear.":"Get ready. Use the buttons or keys 1–4."}</small>`);
    later(live,q.delay||700);
  }
  host.addEventListener("click",e=>{
    const b=e.target.closest("[data-rival],[data-duel]");
    if(!b||b.disabled||ended||signal.aborted)return;
    if(stage==="pick"&&b.hasAttribute("data-rival")){
      selected=+b.dataset.rival;screen();
      host.querySelector('[data-rival="'+selected+'"]').focus({preventScroll:true});
    }else if(stage==="pick"&&b.dataset.duel==="start")play();
    else if(stage==="result"&&b.dataset.duel==="next"){
      if(turn<rounds)return play();
      ended=true;
      const won=scores[0]>scores[1],hits=traces.filter(t=>t.correct).length;
      finish({won,score:Math.round(hits/rounds*100),
        detail:`You ${scores[0]} · Simulation ${scores[1]}. ${hits} of ${rounds} correct. ${won?"You beat the double.":scores[0]===scores[1]?"A draw. Win on points for the seal.":"Try to lock the correct choice earlier."}`,
        traces});
    }
  },{signal});
  window.addEventListener("keydown",e=>{
    if(stage!=="live"||e.repeat||e.ctrlKey||e.altKey||e.metaKey||!/^([1-4])$/.test(e.key)||document.querySelector("dialog[open]"))return;
    host.querySelector('[data-move="'+(+e.key-1)+'"]')?.click();
  },{signal});
  screen();
}
