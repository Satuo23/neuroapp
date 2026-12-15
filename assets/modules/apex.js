import { pilots, weather, order, finishPrix, standings, guardians, relics, holdPlan, encounter, verdict, clearGuardian } from "./competition.js";
import { history,settings } from "./data.js";
import { planets } from "./frontier-state.js";
import { fleet,loadout,vessel,ships,insignia } from "./fleet.js";
import { career } from "./career.js";
import { accent,unlock,stopAudio,tone,score } from "./sound.js";
import { icon } from "./icons.js";

const serial=n=>String(n+1).padStart(2,"0");
const btn=(id,label,current=false,locked=false)=>`<button data-op="${id}" aria-pressed="${current}" ${locked?"disabled":""}>${label}</button>`;
const ms=n=>n.toLocaleString("en-US")+" ms";
const name=id=>id?pilots[id-1][0]:"You";
const color=id=>id?pilots[id-1][1]:"#94ffcf";
const season=n=>new Date(Date.UTC(Math.floor(n/12),n%12,1)).toLocaleString("en-GB",{timeZone:"UTC",month:"long",year:"numeric"});
const pilotList=rows=>`<ol class="ap-table">${rows.map(({id,points,ms:time},i)=>`<li class="${id?"":"ap-you"}" style="--pilot:${color(id)}"><b>P${i+1}</b>${id?insignia(id-1):icon("user",22)}<strong>${name(id)}</strong><span>${time?ms(time):"—"}</span>${points!=null?`<b>${points} pts</b>`:""}</li>`).join("")}</ol>`;
function timeline(panel,interrupt){
  let frame,timer;
  function cancel(){cancelAnimationFrame(frame);clearTimeout(timer);}
  panel.addEventListener("abort",cancel,{once:true});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)interrupt();},{signal:panel});
  return (delay,fn)=>{
    cancel();
    timer=setTimeout(()=>{frame=requestAnimationFrame(()=>{if(!panel.aborted)fn();});},delay);
  };
}
function input(el,signal,fn){
  el.addEventListener("pointerdown",e=>{if(e.isPrimary&&e.button===0){e.preventDefault();fn();}},{signal});
  el.addEventListener("click",e=>{if(!e.detail)fn();},{signal});
}
function keyboard(signal,keys,fn){
  document.addEventListener("keydown",e=>{
    if(!keys.includes(e.code)||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.("a,[data-op]"))return;
    e.preventDefault();
    if(!e.repeat)fn(keys.indexOf(e.code));
  },{signal});
}
function canopy(){
  return `<svg class="ap-canopy" viewBox="0 0 640 480" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="ap-steel"><stop stop-color="#8c99ac"/><stop offset=".12" stop-color="#344364"/><stop offset=".5" stop-color="#071226"/><stop offset="1" stop-color="#000715"/></linearGradient></defs>
    ${[0,1].map(n=>`<g transform="${n?"translate(640 0) scale(-1 1)":""}">
      <path d="M0 0H152Q38 50 11 276L68 370 199 424 270 480H0Z" fill="url(#ap-steel)" stroke="#8695aa" stroke-width="5"/>
      <path d="M0 329L147 412 254 430 305 480H0Z" fill="#071329" stroke="#526682" stroke-width="7"/>
      <path d="M0 357L144 427 239 442M24 322L49 360" fill="none" stroke="#8df9ff" stroke-width="5"/>
      <path d="M18 412L95 447M9 428L81 461" stroke="#ffbc75" stroke-width="8" stroke-dasharray="4 7"/>
    </g>`).join("")}</svg>`;
}
const track=n=>`style="--road:url(./frontier/${n}.webp);--accent:${color(n+1)}"`;
const shipRow=(ship,engine)=>Array.from({length:6},(_,i)=>
  `<span data-pilot="${i}" style="--pilot:${color(i)}">${vessel(i?(ship+i)%ships.length:ship,i?i%4:engine)}
   <small>${name(i)}</small></span>`).join("");

export function grandPrix({root,state,show,save,next,meter}){
  let index=Math.min(4,state.scores.filter(Boolean).length);
  const {ship,engine}=loadout(fleet(career(history())),settings);
  function garage(message=""){
    const [planet,trackName,local]=planets[index],rival=pilots[index];
    const best=state.scores[index],n=state.scores.filter(Boolean).length;
    show(`<section class="ap-scene ap-garage" ${track(index)}>
      <small>Round ${serial(index)} / 05 · ${weather[index]}</small>
      <div class="ap-greet">${insignia(index)}<div><b>${local} · Home pilot</b><p>“${rival[state.wins[index]?3:2]}”</p></div></div>
      <h1>${planet} Grand Prix</h1><p>${trackName} · ${ships[ship].name} · ${best?"Best "+ms(best):"9 launches"}</p>
      </section><div class="ft-planets">${planets.map(([p],i)=>btn(i,`<span>${state.scores[i]?"✓":i>n?icon("lock",14):serial(i)}</span>${p}`,i===index,i>n)).join("")}</div>
      <section class="ft-brief">${message?`<strong>${message}</strong>`:""}<small>${season(state.season)} · 5 rivals</small>
      <h2>Take the racing line</h2>
      <p>Wait for LAUNCH. Tap the cockpit or press Space. Your nine reaction times add up. Early or missed gates cost 1,800 ms. Lowest total wins.</p>
      ${next("Start the race")}<button class="ft-quiet" data-op="table">Season standings · ${n}/5 tracks →</button></section>
      <a href="#/hangar/ships" class="ap-link">Change ship in the Hangar ${icon("arrow",16)}</a>`,op=>{
        if(op==="play")race();
        else if(op==="table")board();
        else{index=Number(op);garage();}
      });
  }
  function board(){
    const table=standings(state.scores);
    show(`<section class="ft-brief"><small>${season(state.season)} · UTC</small><h1>Season standings</h1>
      <p>Best result on each track earns 12, 9, 7, 5, 3 or 1 point by position. Lower total time breaks a points tie. Lead after five planets to earn the monthly trophy.</p>
      ${meter(5,state.scores.filter(Boolean).length)}${pilotList(table)}
      <h2>Season trophies · ${state.medals.length}</h2>
      ${state.medals.map(m=>`<div class="ap-champ">${insignia(7)}${season(m)}</div>`).join("")||"<p>Improve your times until the end of the month.</p>"}
      ${next("Choose planet")}</section>`,()=>garage());
  }
  function race(){
    save({});
    const times=[],[planet]=planets[index];
    const leave=()=>garage("Race stopped. Start again when ready.");
    const panel=show(`<div class="ft-hud"><b>${planet}</b><span data-gates></span></div>
      <button class="ft-pad ap-race ap-scene" ${track(index)} type="button">
      <span class="ap-clouds ap-air-${index}"></span><span class="ap-lights"></span>
      <span class="ap-sign" role="status"></span>
      <span class="ap-grid">${shipRow(ship,engine)}</span>${canopy()}
      <span class="ap-dash"><b data-rank>GRID</b><span data-split>First gate</span></span>
      </button><div class="ap-poles"></div><div class="ft-foot"><span>Tap on LAUNCH / Space</span><button data-op="exit">Retire</button></div>`,leave,true);
    const $=s=>root.querySelector(s);
    const pad=$(".ap-race"),sign=$(".ap-sign");
    const later=timeline(panel,leave);
    if(settings.volume)void unlock();
    let start;
    function place(rows){
      const first=rows[0].ms,last=rows.at(-1).ms;
      for(const {id,ms:t} of rows){
        const slot=$("[data-pilot='"+id+"']");
        slot.style.setProperty("--gap",last===first ? .52 : ((t-first)/(last-first)).toFixed(3));
      }
      $(".ap-poles").innerHTML=rows.map(({id},k)=>`<span class="${id?"":"ap-you"}"><b>P${k+1}</b>${name(id)}</span>`).join("");
    }
    place(order(index,[]));
    function wait(){
      const gate=times.length;
      $("[data-gates]").textContent="Sector "+(Math.floor(gate/3)+1)+" · Gate "+(gate+1)+"/9";
      sign.textContent="HOLD";
      pad.dataset.phase="hold";
      later(1050+Math.random()*1750,()=>{
        sign.textContent="LAUNCH";
        pad.dataset.phase="go";
        start=performance.now();
        later(1500,()=>settle(null));
      });
    }
    function react(){
      if(pad.dataset.phase==="hold")return settle(null,true);
      if(pad.dataset.phase!=="go")return;
      const t=Math.round(performance.now()-start);
      settle(t>=100&&t<=1500?t:null,t<100);
    }
    function settle(time,early=false){
      const prev=times.length?order(index,times).findIndex(r=>!r.id):null;
      times.push(time??1800);
      const rows=order(index,times),pos=rows.findIndex(r=>!r.id);
      pad.dataset.phase="result";
      sign.textContent=time?ms(time):early?"EARLY":"MISSED";
      $("[data-rank]").textContent="P"+(pos+1);
      const gap=pos?rows[pos].ms-rows[pos-1].ms:rows[1].ms-rows[0].ms;
      const moved=prev!=null&&pos<prev;
      $("[data-split]").textContent=!time?"+1,800 ms":moved?"Passed "+name(rows[pos+1].id):ms(gap)+(pos?" behind":" ahead");
      place(rows);
      accent(time?"boost":"miss",moved ? .65 : -.35,1);
      later(times.length===9?1250:900,times.length===9?()=>finish(times):wait);
    }
    input(pad,panel,react);keyboard(panel,["Space"],react);
    pad.focus({preventScroll:true});wait();
  }
  function finish(times){
    const result=finishPrix(state,index,times);
    const {finish,pos,ms:time,prior,sectors,trophy}=result;
    save(result.next);
    const rival=finish[pos?pos-1:1];
    const gap=Math.abs(time-rival.ms),again=index===4;
    const shot=pos?finish.slice(pos-1,pos+1):finish.slice(0,2);
    show(`<section class="ap-scene ap-photo" ${track(index)}>
      <small>${planets[index][0]} · Photo finish</small><h1>${trophy?"Season champion":pos?"P"+(pos+1)+" finish":"Victory"}</h1>
      <div class="ap-stripe">${shot.map(({id,ms:t})=>`<div style="--finish:${t===shot[0].ms?75:Math.max(25,75-gap/9)}%"><b>${name(id)}</b>${vessel(id?(ship+id)%6:ship,id?id%4:engine)}</div>`).join("")}</div>
      <p>${ms(time)} · ${gap?ms(gap)+(pos?" behind ":" ahead of ")+name(rival.id):"Level with "+name(rival.id)}</p></section>
      <section class="ft-brief">${trophy?`<div class="ap-champ">${insignia(7)}${season(state.season)} trophy earned</div>`:""}
      <small>${prior?time<prior?"Personal best · "+ms(prior-time)+" faster":"Best · "+ms(state.scores[index]):"First track record"}</small>
      ${sectors.map(({sum,previous},i)=>`<div class="ft-split"><b>Sector ${i+1}</b><span>${ms(sum)}</span><strong>${previous?(sum<previous?"Best −"+ms(previous-sum):sum===previous?"Matched best":"+"+ms(sum-previous)):"First split"}</strong></div>`).join("")}
      ${next(again?"Season standings":"Next · "+planets[index+1][0])}
      <button class="ft-quiet" data-op="retry">Race again</button><details class="ft-notes"><summary>Full race results</summary>${pilotList(finish)}</details></section>`,op=>{
        if(op==="retry")race();
        else if(again)board();
        else{index++;garage();}
      });
    accent(trophy||!pos?"unlock":"finish",0,1);
  }
  garage();
}


const crest=(n,small=false)=>`<span class="ap-crest ${small?"ap-mini":""}" style="--seal:url(./apex/boss-${n}.webp);--rim:${guardians[n][2]}" aria-hidden="true"></span>`;
const arena=id=>`style="--road:url(./apex/boss-${id}.webp);--accent:${guardians[id][2]}"`;
export function gauntlet({root,show,save,next,state}){
  let id=Math.min(5,state.cleared),silent=!settings.volume;
  const soundChoice=()=>`<div class="ap-listen">
    ${btn("audio","High / low audio",!silent)}${btn("text","Visual cues",silent)}</div>
    ${silent?"":`<div class="ap-listen">${btn("high","▶ High · Tap") }${btn("low","▶ Low · Wait")}</div>`}`;
  async function cue(op){
    if(!Number(settings.volume)||!await unlock()){
      if(!root.isConnected)return;
      silent=true;brief("Sound unavailable. Visual cues selected.");return;
    }
    if(root.isConnected&&root.querySelector(".ap-listen")){
      stopAudio();tone(op==="high"?840:245,.24);
    }
  }
  function brief(note=""){
    const [name,place,,quote,rule]=guardians[id];
    const open=state.cleared===6;
    const rules=silent?rule.replace("a high chime","HIGH").replace("a low one","LOW").replace("chimes","HIGH or LOW"):rule;
    const panel=show(`<section class="ap-scene ap-guardian" ${arena(id)}>
      <small>${serial(id)} · ${place}</small><div><h1>${name}</h1><p>“${quote}”</p></div></section>
      <div class="ap-roster">${guardians.map(([label],n)=>btn(n,crest(n,true)+`<span>${n<state.cleared?(state.perfect&(1<<n)?"★":"✓"):n===state.cleared?serial(n):icon("lock",13)}</span><span class="sr-only">${label}</span>`,id===n,n>state.cleared)).join("")}</div>
      <section class="ft-brief">${note?`<strong role="status">${note}</strong>`:""}
      <small>Impulse Firewall · ${state.cleared} / 6 crests</small><h2>${["Find the original","Split the signal","Beat the clock","Watch the rule","Listen in the dark","Master every rule"][id]}</h2>
      <p>${rules}</p><p>Tap lanes or use keys 1–3. Space works for one lane. Get 5 of 6 right to win the ${relics[id]} crest.</p>
      ${id>=4||open?soundChoice():""}${next("Face "+name)}
      ${open?`<button class="ap-endless" data-op="endless">Endless Survival · Best ${state.survival}</button><p>Three lives. Every six packets bring a new boss. Each full circuit gets faster.</p>`:""}
      <a class="ft-quiet" href="#/revenge">Sovereign’s Revenge →</a></section>`,async(op,el)=>{
      if(op==="play"||op==="endless"){
        if(op==="endless"&&!open)return;
        el.disabled=true;
        if(!silent&&(id>=4||op==="endless")&&(!settings.volume||!await unlock())){
          if(panel.aborted)return;
          silent=true;brief("Audio unavailable. Use visual cues or check your volume.");return;
        }
        if(!panel.aborted)battle(op==="endless");
      }else if(op==="audio"||op==="text"){
        silent=op==="text";brief();
      }else if(op==="high"||op==="low")void cue(op);
      else{id=Number(op);brief();}
    });
    score(6+id);
  }
  function battle(endless){
    save({});
    let turn=0,life=3,hits=0,packet,taps=[],ready=false,start,boss,holds;
    const exit=()=>brief("Round stopped. Earned crests are safe.");
    const panel=show(`<div class="ft-hud"><b data-boss></b><span data-life></span></div>
      <section class="ap-scene ap-combat"><div class="ap-shell"></div>
      <div class="ap-shield"></div><div class="ap-rule" role="status"></div>
      <div class="ap-packets">${[1,2,3].map(n=>`<button type="button" data-lane="${n-1}"></button>`).join("")}</div>
      <div class="ap-out" role="status">Ready</div></section>
      <div class="ft-foot"><span>Tap lanes · Keys 1–3</span><button data-op="leave">Leave battle</button></div>`,exit,true);
    const $=s=>root.querySelector(s);
    const field=$(".ap-combat"),rule=$(".ap-rule"),out=$(".ap-out");
    const buttons=[...root.querySelectorAll("[data-lane]")];
    const later=timeline(panel,exit);
    if(settings.volume)void unlock();
    function hud(){
      $("[data-life]").textContent=endless?life+" lives · "+hits+" hits":hits+" hits · "+turn+" / 6";
      $(".ap-shield").innerHTML=Array.from({length:6},(_,n)=>`<i class="${n<(endless?hits%6:hits)?"ap-crack":""}"></i>`).join("");
    }
    function prepare(){
      stopAudio();
      boss=endless?Math.floor(turn/6)%6:id;
      field.style.setProperty("--road","url(./apex/boss-"+boss+".webp)");
      field.style.setProperty("--accent",guardians[boss][2]);
      $("[data-boss]").textContent=guardians[boss][0];hud();
      if(turn%6===0)holds=holdPlan(boss);
      packet=encounter(boss,turn%6,silent,Math.floor(turn/36),Math.random,holds);
      field.dataset.packet="ready";rule.textContent=packet.rule;
      buttons.forEach((b,i)=>{b.hidden=i>=packet.lanes.length;b.textContent="···";b.disabled=true;b.className="";});
      out.textContent=turn%6===0?"Incoming · "+guardians[boss][0]:"Stand by";
      later(turn%6===0?1450:boss===5?1100:700,signal);
    }
    function signal(){
      taps=[];
      field.dataset.packet="active";
      packet.lanes.forEach((label,i)=>{
        const el=buttons[i],value=packet.audio?(silent?(packet.targets.length?"HIGH":"LOW"):"LISTEN"):label;
        el.disabled=false;
        el.classList.toggle("ap-real",packet.marked===i);
        el.innerHTML=`<small>${packet.marked===i?"◆ ":""}${i+1}</small><b>${value}</b>`;
      });
      out.textContent="Window · "+(packet.limit/1000).toFixed(2)+" s";
      if(packet.audio&&!silent)tone(packet.targets.length?840:245,.24);
      start=performance.now();ready=true;
      later(packet.limit,()=>resolve(verdict(packet,taps,true)));
    }
    function tap(n){
      if(!ready||n>=packet.lanes.length||taps.includes(n))return;
      if(performance.now()-start>=packet.limit)return resolve(verdict(packet,taps,true));
      taps.push(n);
      const status=verdict(packet,taps);
      if(status==="waiting")buttons[n].classList.add("ap-tagged");
      else resolve(status);
    }
    function resolve(status){
      if(!ready)return;
      ready=false;turn++;
      const ok=status==="hit";
      if(ok)hits++;else if(endless)life--;
      if(endless&&hits>state.survival)save({survival:hits});
      buttons.forEach((button,i)=>{
        button.disabled=true;
        if(packet.targets.includes(i))button.classList.add("ap-tagged");
      });
      field.dataset.packet=ok?"hit":"miss";
      const needed=packet.targets.map(n=>n+1).join(" + ");
      out.textContent=ok?(taps.length?"Shield fractured":"Decoy avoided"):
        (status==="wrong"?"Wrong lane":"Missed")+" · "+(needed?"Tap "+needed:"Wait");
      hud();accent(ok?"hit":"break",0,boss+6);
      later(ok?620:1100,()=>!life||!endless&&turn===6?complete():prepare());
    }
    buttons.forEach((b,i)=>input(b,panel,()=>tap(i)));
    keyboard(panel,["Digit1","Digit2","Digit3","Space","ArrowLeft","ArrowUp","ArrowRight"],n=>{
      if(n===3&&packet.lanes.length!==1)return;
      tap(n<3?n:n===3?0:n-4);
    });
    if(!silent)window.addEventListener("nf-audio-interrupted",()=>{if(packet?.audio)exit();},{signal:panel});
    function complete(){
      const win=hits>=5;
      if(!endless&&win)save(clearGuardian(state,id,hits));
      if(!endless&&!win)return brief(hits+"/6 · Try again. Five hits break the shield.");
      show(`<section class="ap-scene ap-treasure" ${arena(boss)}><small>${endless?"Endless Survival":hits===6?"Perfect victory":"Shield broken"}</small>
       ${crest(boss)}<h1>${endless?hits+" hits":relics[id]}</h1><p>${endless?turn+" packets · Best "+state.survival:guardians[id][0]+" defeated · "+hits+"/6"}</p></section>
       <section class="ft-brief"><h2>${state.cleared===6?"Endless Survival unlocked":state.cleared+" of 6 crests collected"}</h2>
       ${next(endless?"Play again":id===5?"Enter Endless Survival":"Next · "+guardians[id+1][0])}
       <button class="ft-quiet" data-op="menu">Boss selection</button></section>`,op=>{
        if(op==="menu")brief();
        else if(endless||id===5)battle(true);
        else{id++;brief();}
      });
      accent("unlock",0,5);
    }
    prepare();
  }
  brief();
}
