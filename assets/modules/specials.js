import {grandPrix,gauntlet} from "./apex.js";
import { adventure,planets,phases,raceScore,phaseScore,packetWave } from "./frontier-state.js";
import { read,write,settings,history } from "./data.js";
import { fleet,loadout,ships,sprite,insignia,vessel } from "./fleet.js";
import { stamp } from "./pilot.js";
import { career } from "./career.js";
import { accent,unlock,stopAudio,score } from "./sound.js";
import { detective } from "./transmission.js";
import { icon } from "./icons.js";

const path={prix:"Grand Prix",gauntlet:"Boss Universe",revenge:"Sovereign’s Revenge",circuit:"Planetary Cups",transmission:"The Last Transmission"};
const next=(label,op="play")=>`<button type="button" data-op="${op}" class="ft-go">${label} ${icon("arrow",17)}</button>`;
const meter=(count,done)=>`<div class="ft-line">${Array.from({length:count},(_,i)=>`<i class="${i<done?"on":""}"></i>`).join("")}</div>`;
function sound(ok){
  accent(ok?"hit":"miss");
}
export function startEvent(key,root,signal,toast){
  const state=adventure(read,key);
  let panel;
  function save(patch){
    Object.assign(state,patch,{at:Date.now()});
    if(!write(key,{...state}))toast("Could not save here. Progress may be lost when you leave.");
  }
  function show(markup,click,timed=false){
    panel?.abort();
    stopAudio();
    if(!timed)score(key==="transmission"?2:key==="revenge"?5:1);
    panel=new AbortController();
    root.classList.toggle("ft-playing",timed);
    root.innerHTML=`<div class="ft-head"><a href="#/home">‹ Arcade</a><b>${path[key]}</b><a href="#/hangar">Hangar</a></div>
      ${markup}
      ${timed?"":'<p class="ft-disclaimer">Adventure progress saves separately from training records.</p>'}`;
    root.onclick=e=>{
      const item=e.target.closest("[data-op]");
      if(item&&root.contains(item)&&!item.disabled)click(item.dataset.op,item);
    };
    window.scrollTo({top:0,behavior:"instant"});
    return panel.signal;
  }
  signal.addEventListener("abort",()=>{panel?.abort();root.onclick=null;},{once:true});
  const ctx={root,state,save,show,next,meter,sound};
  if(key==="prix")grandPrix(ctx);
  if(key==="gauntlet")gauntlet(ctx);
  if(key==="transmission")detective(ctx);
  if(key==="revenge")revenge(ctx);
  if(key==="circuit")circuit(ctx);
}

// One active stimulus per gate. Navigation or hiding the page cancels its clock.
function controls(root,signal,respond,exit){
  if(settings.volume)void unlock();
  let timer,frame;
  const stop=()=>{clearTimeout(timer);cancelAnimationFrame(frame);};
  signal.addEventListener("abort",stop,{once:true});
  const target=root.querySelector(".ft-pad");
  target.focus({preventScroll:true});
  target.addEventListener("pointerdown",e=>{
    if(e.isPrimary&&e.button===0){e.preventDefault();respond();}
  },{signal});
  target.addEventListener("click",e=>{if(!e.detail)respond();},{signal});
  document.addEventListener("keydown",e=>{
    if(e.code!=="Space"||e.altKey||e.ctrlKey||e.metaKey||e.target.closest?.("a,button:not(.ft-pad)"))return;
    e.preventDefault();
    if(!e.repeat)respond();
  },{signal});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)exit();},{signal});
  return (fn,ms)=>{
    stop();
    timer=setTimeout(()=>{frame=requestAnimationFrame(()=>{if(!signal.aborted)fn();});},ms);
  };
}

const rule=[
  "Tap when the packet reads OPEN. Let both LOCK packets expire without touching anything.",
  "Mirrors surround the signal. Read only the lane marked ▼. Tap OPEN and leave LOCK alone.",
  "Sovereign reverses the mirror. Read only the lane marked ▼. Tap LOCK this time and ignore OPEN."
];
// The fragments only move after the phase is scored.
function eclipse(){
  const pieces=Array.from({length:8},(_,i)=>
    `<span style="--turn:${i*45}deg"><span>${sprite(3)}</span></span>`).join("");
  return `<div class="ft-crown">${stamp("crown","#ffd779")}${pieces}</div>`;
}
function revenge({root,state,save,show,next,meter,sound}){
  function briefing(message=""){
    const i=state.phase;
    show(`<section class="ft-stage ft-duel">
      <small>Impulse Firewall · Phase ${i+1} / 3</small><div class="ft-king">${sprite(3)}</div>
      <h1>${phases[i]}</h1><p class="ft-quote">“${["Even the sun answers to me.","Which reflection will you trust?","Your instincts belong to me."][i]}”</p></section>
      <section class="ft-brief">${message?`<strong role="status">${message}</strong>`:""}
      <h2>${i===2?"Reverse the rule":"Defend the relay"}</h2><p>${rule[i]}</p>
      <div class="ft-demo"><span>Tap <b>${i===2?"LOCK":"OPEN"}</b></span><span>Wait <b>${i===2?"OPEN":"LOCK"}</b></span></div>
      <p>Tap the panel or press Space. Score 5 of 6 and hold back on both decoys. Each phase has its own checkpoint.</p>
      ${next(i?"Start phase "+(i+1):state.wins?"Rematch":"Challenge Sovereign")}
      <a class="ft-quiet" href="#/exercise/4">Practise in Impulse Firewall</a></section>`,play);
  }
  function play(){
    const i=state.phase,reverse=i===2,deck=packetWave(i),log=[];
    let phase="waiting",start=0;
    const limit=[1550,1400,1150][i];
    save({});
    const panel=show(`<div class="ft-hud"><b>${phases[i]}</b><span data-count>0 / 6</span></div>
      <button type="button" class="ft-pad ft-combat ft-phase-${i}">
      <span class="ft-enemy">${sprite(3)}</span>
      <span class="ft-armour">${meter(6,6)}</span>
      <span class="ft-command">Tap ${reverse?"LOCK":"OPEN"} only${i?" · Follow ▼":""}</span>
      <span class="ft-lanes"></span><span class="ft-response" role="status">Get ready</span></button>
      <div class="ft-foot"><span>Tap panel / Space</span><button data-op="retry">Restart phase</button></div>`,()=>briefing(),true);
    const $=q=>root.querySelector(q);
    const pad=$(".ft-pad"),lanes=$(".ft-lanes"),label=$(".ft-response");
    const later=controls(root,panel,()=>{if(phase==="signal")resolve(performance.now()-start<limit);},()=>briefing("Paused. Restart this phase when ready."));
    function signal(){
      const packet=deck[log.length];
      lanes.innerHTML=packet.cells.map((open,n)=>`<span class="${n===packet.lane?"aim":""}"><i>${n===packet.lane?"▼":"·"}</i><b>${open!==reverse?"OPEN":"LOCK"}</b></span>`).join("");
      label.textContent="Packet "+(log.length+1)+" of 6";
      pad.dataset.status=phase="signal";
      start=performance.now();
      later(()=>resolve(false),limit);
    }
    function resolve(tap){
      if(phase!=="signal")return;
      const {pass}=deck[log.length],right=pass===tap;
      phase="feedback";
      log.push({pass,right});
      const hits=log.filter(x=>x.right).length;
      label.textContent=right?(tap?"Armour hit":"Decoy avoided"):(tap?"Decoy triggered":"Missed packet");
      pad.dataset.status=right?"hit":"miss";
      $(".ft-armour").innerHTML=meter(6,6-hits);
      $("[data-count]").textContent=hits+" hits · "+log.length+" / 6";
      sound(right);
      later(()=>{
        if(log.length===6)return finish();
        lanes.replaceChildren();pad.dataset.status="waiting";
        label.textContent="Stand by";
        later(signal,400+Math.random()*500);
      },570);
    }
    function finish(){
      const result=phaseScore(state,log);
      if(result.clear)save(result.next);
      const summary=result.hits+"/6 correct · "+result.held+"/2 decoys avoided";
      if(!result.won)return briefing((result.clear?"Phase cleared":"Shield held · Retry")+" · "+summary);
      show(`<section class="ft-stage ft-duel ft-won"><small>${result.flawless?"Flawless duel":"All phases cleared"}</small>
        ${eclipse()}<h1>Sovereign defeated</h1><p>${summary}</p></section>
        <section class="ft-brief"><small>Legendary badge · Victory ${state.wins}</small><h2>Eclipse crest earned</h2>
        <p>Your crest is on your profile. The relay is safe.</p>
        ${next("Challenge again")}<a href="#/profile" class="ft-quiet">View trophies →</a></section>`,()=>briefing());
    }
    later(signal,1150);
  }
  briefing();
}

function circuit({root,state,save,show,next,meter,sound}){
  let index=Math.min(state.cups,4);
  const {ship,engine}=loadout(fleet(career(history())),settings);
  const art=()=>`style="--track:url(./frontier/${index}.webp)"`;
  const ms=time=>time?time+" ms":"—";
  function briefing(message=""){
    const [name,track,pilot,pace]=planets[index];
    const profile=state.bests.slice(index*3,index*3+3);
    show(`<section class="ft-stage ft-cup" ${art()}><small>Planet ${index+1} / 5 · ${track}</small>
      <div class="ft-pair">${vessel(ship,engine)}${insignia(index)}</div><h1>${name} Cup</h1>
      <p>${ships[ship].name} vs ${pilot} · Rival pace ${pace} ms</p></section>
      <div class="ft-planets">${planets.map(([planet],n)=>`<button data-op="${n}" aria-pressed="${index===n}" ${n>state.cups?"disabled":""}>
        <span>${n<state.cups?"✓":n>state.cups?icon("lock",13):"0"+(n+1)}</span>${planet}</button>`).join("")}</div>
      <section class="ft-brief">${message?`<strong role="status">${message}</strong>`:""}<small>Lightspeed career · ${state.cups}/5 cups</small>
        <h2>Win two of three sectors</h2>
        <p>Wait for LAUNCH, then tap the track or press Space. Meet the rival’s average across three launches per sector. An early or missed gate costs that sector.</p>
        ${profile.some(Boolean)?`<p>Best splits · ${profile.map(ms).join(" / ")}</p>`:""}
        ${next("Race "+pilot)}
        <a class="ft-quiet" href="#/hangar/ships">${state.cups<3?"Win 3 cups for Tempest":state.cups<5?"Win 5 cups for Solstice":"Select your legendary ship"} · Hangar →</a></section>`,op=>{
          if(op==="play")return race();
          index=Number(op);briefing();
        });
  }
  function race(){
    save({});
    const [name,,pilot,pace]=planets[index];
    const rounds=[];
    let stateName="idle",time;
    const panel=show(`<div class="ft-hud"><b>${name} Cup</b><span data-position></span></div>
      <button class="ft-pad ft-track" type="button" ${art()}>
      <span class="ft-rival">${insignia(index)} <b>${pilot}</b><span data-target></span></span>
      <span class="ft-beacon"></span>
      <span class="ft-field">${vessel(ship,engine,"ft-player") }${vessel((index+1)%4,3,"ft-foe")}</span>
      <span class="ft-response" role="status"></span></button>
      <div class="ft-foot"><span>Tap track / Space</span><button data-op="retry">Exit race</button></div>`,()=>briefing(),true);
    const $=sel=>root.querySelector(sel),button=$(".ft-pad"),beacon=$(".ft-beacon"),feedback=$(".ft-response");
    function mode(value,text){
      stateName=value;button.dataset.status=value;beacon.textContent=text;
    }
    const later=controls(root,panel,()=>{
      const rt=Math.round(performance.now()-time);
      if(stateName==="hold")resolve(null,"Early launch");
      else if(stateName==="launch")resolve(rt>=100&&rt<=1500?rt:null,rt<100?"Early launch":"Missed gate");
    },()=>briefing("Race paused. Start again when ready."));
    function wait(){
      const sector=Math.floor(rounds.length/3);
      $("[data-position]").textContent="Sector "+(sector+1)+" · Gate "+(rounds.length%3+1)+"/3";
      $("[data-target]").textContent=ms(pace+[30,0,-25][sector]);
      mode("hold","HOLD");feedback.textContent="Tap on LAUNCH";
      later(()=>{
        mode("launch","LAUNCH");
        time=performance.now();
        later(()=>resolve(null,"Missed gate"),1500);
      },1150+Math.random()*1950);
    }
    function resolve(rt,note){
      if(stateName!=="launch"&&stateName!=="hold")return;
      const rival=pace+[30,0,-25][Math.floor(rounds.length/3)];
      rounds.push(rt);
      const ahead=rt!==null&&rt<=rival;
      mode(ahead?"ahead":"behind",rt?ms(rt):note);sound(ahead);
      let label=rt===rival?"Matched rival":ahead?"Overtake · "+(rival-rt)+" ms ahead":rt?pilot+" leads by "+(rt-rival)+" ms":"Sector lost";
      if(rounds.length%3===0){
        const trio=rounds.slice(-3);
        const average=trio.includes(null)?null:Math.round(trio.reduce((a,b)=>a+b)/3);
        label=average===null?"Sector lost · Missed gate":(average<=rival?"Sector won":"Sector lost")+" · "+ms(average)+" average";
      }
      feedback.textContent=label;
      later(rounds.length===9?finish:wait,rounds.length%3===0?1300:850);
    }
    function finish(){
      const {splits,wins,next:update}=raceScore(state,index,rounds);
      const promote=update.cups>state.cups;
      save(update);
      const won=wins>=2,champion=won&&index===4;
      const reward=promote&&(index===2?4:index===4?5:0);
      show(`<section class="ft-stage ft-cup ft-podium" ${art()}>
      <small>${name} · ${wins}/3 sectors</small>
      <div class="ft-places"><div>${won?insignia(index):sprite(ship+4)}<span>2 · ${won?pilot:"You"}</span></div>
      <div>${won?insignia(7):insignia(index)}<span>1 · ${won?"You":pilot}</span></div></div>
      <h1>${champion?"Planetary champion":won?name+" Cup won":pilot+" takes the cup"}</h1></section>
      <section class="ft-brief"><small>${state.cups}/5 cups · ${state.races} races</small>
      ${meter(5,state.cups)}
      ${splits.map(({time,prior,target,won},i)=>`<div class="ft-split"><b>${won?"✓":"–"} S${i+1}</b><span>${time?ms(time):"Miss"} / ${ms(target)}</span>
      <strong>${!time?"No split":prior?(time<prior?"Best −"+(prior-time)+" ms":time===prior?"Matched best":"+"+(time-prior)+" ms"):"First split"}</strong></div>`).join("")}
      ${reward?`<button type="button" class="ft-flight" data-start="16" data-quick data-fly="${reward}">${sprite(reward+4)} ${ships[reward].name} unlocked · Fly now →</button>`:""}
      ${next(won&&!champion?"Next planet":"Race again")}<button class="ft-quiet" data-op="map">All planets</button></section>`,op=>{
        if(op==="map")return briefing();
        if(won&&!champion){index++;briefing();}else race();
      });
    }
    wait();
  }
  briefing();
}
