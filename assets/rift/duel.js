import {icon} from "../modules/icons.js";
import {settings,esc} from "../modules/data.js";
import {score,accent,tone,stopAudio,unlock} from "../modules/sound.js";
import {match,ready,advance,play,press,route,rule,pause,resume,spirits,symbols,reactions,WINDOW} from "./rules.js";
import {ignite} from "./sky.js";
import {channel,savedSeat,validCode} from "./channel.js";
import {rune,star,defs} from "./runes.js";

const keys=[["KeyA","KeyS","KeyD","KeyF"],["ArrowLeft","ArrowUp","ArrowDown","ArrowRight"]];
const labels=[["A","S","D","F"],["←","↑","↓","→"]];
const button=(action,text,cls="")=>`<button type="button" data-do="${action}" class="${cls}">${text}</button>`;
const timing=t=>t?(t/1000).toFixed(2)+" s":"—";
const stars=n=>`<span class="rd-stars" aria-label="${n} of 5 stars">${Array.from({length:5},(_,k)=>`<i class="${k<n?"rd-won":""}">${star}</i>`).join("")}</span>`;
const player=(i,name)=>`<div class="rd-id rd-p${i}"><b>${spirits[i]}</b> <small>${name}</small></div>`;
const instructions=`<details class="rd-help"><summary>How to play</summary><p>Both players race the same sequence. Use the four keys to match the runes in the order shown. A mistake moves you back one step.</p>
  <p>Follow the arrow. In reverse rounds, start on the right. Skip the crossed-out rune when it appears.</p>
  <p>Each round lasts up to 8 seconds. Finish first or lead when time runs out to take a star. Finishes within 0.1 seconds tie and replay. First to five wins.</p>
  <p>Use A S D F or ← ↑ ↓ →. On a shared keyboard Frost uses letters and Ember uses arrows.</p></details>`;

export function enter(root,part,signal){
  const reduced=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  const code=part?.toUpperCase()||"";
  let s=match(),mode="menu",room=null,net=null,side=0,screen="",paused=false;
  let muted=!Number(settings.volume),quiet=false,offset=0,buffer=["",""],lastTurn=-1,botAt=0;
  let status="",noticeTimer=0,prevCount=-1,lastReact=0,republishAt=0;
  const $=sel=>root.querySelector(sel);
  const now=()=>Date.now()+offset;
  root.innerHTML=`<div class="rd" data-mode="menu" role="main" aria-label="Rift Duel">${defs}
    <div class="rd-top">
      ${button("exit",icon("chev",17)+"<span>Arcade</span>","rd-exit")}
      <b>RIFT <i>✦</i> DUEL</b>
      ${button("audio",icon("volume",19),"rd-audio")}
    </div>
    <div class="rd-wrap">
      <section class="rd-sky" aria-label="Frost the ice dragon and Ember the solar phoenix">
        <canvas aria-hidden="true"></canvas>
        <div class="rd-story"></div><div class="rd-voices" aria-live="polite"></div>
      </section>
      <div class="rd-scene"></div>
      <div class="rd-social"></div>
      <div class="rd-health" role="status"></div>
    </div>
    <div class="rd-toast" role="status" hidden></div>
  </div>`;
  const game=$(".rd"), scene=$(".rd-scene"),story=$(".rd-story"),social=$(".rd-social");
  const sky=ignite($("canvas"),reduced);
  function notice(text){
    const el=$(".rd-toast");
    if(!el||signal.aborted)return;
    el.textContent=text;el.hidden=false;
    clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{el.hidden=true;},2400);
  }
  function audioLabel(){
    const b=$(".rd-audio");
    b.setAttribute("aria-label",muted?"Turn sound on":"Mute sound");
    b.setAttribute("aria-pressed",String(!muted));
    b.classList.toggle("rd-muted",muted);
  }
  function music(){
    stopAudio();
    if(!muted&&!["live","count","result"].includes(s.phase))void score(3);
  }
  function setStatus(message){
    status=message;
    $(".rd-health").textContent=message;
  }
  function menu(message="",invite=""){
    net?.stop();net=null;room=null;mode="menu";screen="";offset=0;side=0;lastTurn=-1;
    s=match();buffer=["",""];paused=false;setStatus("");
    $(".rd-exit span").textContent="Arcade";
    game.dataset.mode="menu";game.dataset.phase="menu";game.classList.remove("rd-split","rd-final");
    $(".rd-voices").innerHTML="";social.innerHTML="";sky.power([0,0]);
    story.innerHTML=`<div class="rd-title"><h1>Rift Duel</h1><small>Frost <i>✦</i> Ember</small></div>`;
    const form=`<form class="rd-join"><input type="text" aria-label="Six character room code" maxlength="6" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Room code" value="${esc(invite)}"><button class="rd-join-button">${invite?"Join duel":"Join"} ${icon("arrow",16)}</button></form>`;
    scene.innerHTML=`<div class="rd-entry">
      <div class="rd-kicker">Real-time · 2 players</div>
      <h2>${invite?"You’re invited":"One pattern. Two rivals."}</h2>
      <p>Race to tap the runes in order. Win five stars to claim the rift.</p>
      ${message?`<p role="alert" class="rd-warning">${esc(message)}</p>`:""}
      ${invite?form:""}
      <div class="rd-actions">
        ${button("create",icon("user",21)+"Invite a friend","rd-gold")}
        ${button("quick",icon("bolt",20)+"Quick Match","rd-violet")}
      </div>
      ${invite?"":form}
      <div class="rd-actions rd-alt">
        ${button("local",icon("gamepad",19)+"Share one screen")}
        ${button("practice",icon("target",19)+"Solo practice")}
      </div>${instructions}
    </div>`;
    scene.querySelector("form").onsubmit=e=>{
      e.preventDefault();
      const value=$(".rd-join input").value.trim().toUpperCase();
      if(!validCode(value)){notice("Enter the six letters or numbers on the invite.");return;}
      online("join",value);
    };
    window.scrollTo(0,0);
    music();
  }
  function back(message=""){
    window.history.replaceState(null,"","#/rift");
    menu(message);
  }
  function online(action,invite,secret){
    mode="online";screen="";game.dataset.mode=mode;
    scene.innerHTML='<div class="rd-entry"><h2 role="status">Opening the rift…</h2>'+button("exit","Cancel")+"</div>";
    net=channel({receive,status:setStatus,end:back});
    void net.open(action,invite,secret);
  }
  function receive(data){
    if(signal.aborted||mode!=="online")return;
    const old=s;
    room=data;side=data.side;s=data.state;offset=data.now-Date.now();
    if(data.away!==-1)setStatus(spirits[data.away]+" disconnected · Waiting for them to return");
    else if(status)setStatus("");
    if(old.turn===s.turn&&s.phase==="live"&&old.progress[1-side]<s.progress[1-side])sky.pulse(1-side);
    render();
  }
  function couch(local){
    mode=local?"local":"practice";
    s=match();side=0;screen="";lastTurn=-1;offset=0;
    game.dataset.mode=mode;
    if(!local)ready(s,1,now());
    render();
  }
  function person(i){
    return mode==="local"?"Player "+(i+1):i===side?"You":mode==="practice"?"Practice bot":"Rival";
  }
  function stepReady(i){
    if(!muted)void unlock();
    if(net){void net.send("ready",{match:s.match});return;}
    if(mode==="practice")ready(s,1,now());
    ready(s,i,now());render();
  }
  function roster(){
    return `<div class="rd-roster">${spirits.map((name,i)=>`<div class="rd-p${i}">${player(i,person(i))}
      <span>${s.ready[i]?"Ready ✓":"Waiting"}</span></div>`).join("<i>VS</i>")}</div>`;
  }
  function waiting(){
    if(room.public)return `<div class="rd-entry"><div class="rd-kicker">Quick Match</div><h2>Looking for a rival…</h2>
      <p>Waiting for another player to join Quick Match. Only real players enter this queue.</p>
      ${button("exit","Leave queue")}</div>`;
    return `<div class="rd-entry"><div class="rd-kicker">Private room · 1 of 2 players</div><h2>Invite your rival</h2>
      <p>Send this link or ask a friend to enter the room code.</p>
      <strong class="rd-code">${room.code}</strong>
      <div class="rd-actions">${button("copy","Copy invite link","rd-gold")}${button(navigator.share?"share":"code",navigator.share?"Share…":"Copy code")}</div>
      <input hidden class="rd-manual" aria-label="Invite link" readonly>
      <p>Waiting for Ember to join…</p>${button("exit","Close room","rd-link")}</div>`;
  }
  function lobby(){
    const local=mode==="local",practise=mode==="practice";
    return `<div class="rd-entry"><div class="rd-kicker">${local?"Same screen":practise?"Practice · Simulated opponent":room.public?"Quick Match":"Private room · "+room.code}</div>
      ${roster()}<h2>Match the runes</h2>
      <p>Tap in the direction shown. A miss costs one step. First to five stars wins.</p>
      <div class="rd-example">${[0,3,2].map(rune).join("<span>→</span>")}</div>
      <p>${local?"Frost uses A S D F. Ember uses ← ↑ ↓ →. Hold the phone upright and sit opposite each other. Ember plays from the top.":"Tap the keys or use A S D F. Watch for reversals and skip any crossed-out rune."}</p>
      ${s.idle>=2?"<p>Both players were idle. Ready up to start again.</p>":""}
      ${local?button("start","Start duel","rd-gold"):s.ready[side]?'<p class="rd-kicker">Waiting for your rival…</p>':button("ready",practise?"Start practice":"Ready to duel","rd-gold")}
      ${instructions}
    </div>`;
  }
  function scoreboard(){
    const rank=i=>`<div class="rd-score rd-p${i}">${player(i,person(i))}${stars(s.score[i])}<div class="rd-trail" data-progress="${i}"></div></div>`;
    return `<div class="rd-hud">${rank(0)}<div class="rd-round">Round ${s.round}<strong data-clock></strong></div>${rank(1)}</div>`;
  }
  function pad(i){
    const own=mode==="local"?i:0;
    return `<section class="rd-player rd-p${i}" data-side="${i}" aria-label="${spirits[i]}">
      <div class="rd-rule"><b>${s.reverse?"←":"→"}</b> ${rule(s)} <b>${s.reverse?"←":"→"}</b></div>
      <div class="rd-pattern"></div><div class="rd-caption" role="status"></div>
      <div class="rd-pad">${symbols.map((name,k)=>`<button type="button" data-rune="${k}" class="rd-c${k}" aria-label="${spirits[i]} · ${name} · ${labels[own][k]}">
      ${rune(k)}<kbd>${labels[own][k]}</kbd></button>`).join("")}</div>
    </section>`;
  }
  function banner(){
    if(s.phase!=="over")return '<div class="rd-title rd-tiny"><h1>Rift Duel</h1></div>';
    const title=mode==="local"?"Rift champion":s.winner===side?"Victory":"Defeat";
    return `<div class="rd-crown rd-p${s.winner}">${stars(5)}<strong>${title}</strong></div>`;
  }
  function report(){
    const win=s.winner;
    const line=i=>`<div class="rd-p${i}${i===win?" rd-champion":""}">${player(i,person(i))}<b>${s.score[i]} ★</b><span>${timing(s.best[i])}</span>
      <span>${s.errors[i]}</span></div>`;
    const rematch=mode==="local"?button("start","Rematch","rd-gold"):s.ready[side]?"<p>Rematch requested · Waiting for your rival</p>":button("ready",s.ready[1-side]?"Accept rematch":"Rematch","rd-gold");
    return `<div class="rd-entry rd-report">
      <div class="rd-kicker">${mode==="practice"?"Practice complete":"Match "+s.match+" · Series "+s.wins.join(" – ")}</div>
      <h2 class="rd-p${win}">${spirits[win]} wins!</h2>
      <div class="rd-table"><div><span>Player</span><span>Stars</span><span>Fastest</span><span>Errors</span></div>${line(0)}${line(1)}</div>
      <div class="rd-actions">${rematch}${button("exit","Leave duel")}</div></div>`;
  }
  function drawSocial(){
    if(!room||room.count!==2){social.innerHTML="";return;}
    if(!social.children.length)social.innerHTML=`<div class="rd-chat">${reactions.map((r,i)=>button("emote-"+i,r)).join("")}${button("quiet",quiet?"Show reactions":"Mute reactions")}</div>`;
    const messages=room.signals.map((item,i)=>!quiet&&item&&now()-item.at<2600?
      `<div class="rd-pop rd-p${i}">${spirits[i]} · ${reactions[item.index]}</div>`:"").join("");
    const voices=$(".rd-voices");
    if(voices.innerHTML!==messages)voices.innerHTML=messages;
  }
  function predicted(){
    if(!room||s.phase!=="live"||s.seen[side]>=buffer[side].length)return s;
    const copy={...s,progress:[...s.progress],errors:[...s.errors],hits:[...s.hits],seen:[...s.seen]};
    for(const ch of buffer[side].slice(s.seen[side]))press(copy,side,+ch);
    return copy;
  }
  function fill(){
    const view=predicted(),path=route(view),total=path.length;
    const levels=view.progress.map(n=>total?n/total:0);
    sky.power(levels);
    root.querySelectorAll("[data-progress]").forEach((el,i)=>{
      el.style.setProperty("--filled",100*levels[i]+"%");
    });
    for(const panel of root.querySelectorAll(".rd-player")){
      const i=+panel.dataset.side,n=view.progress[i];
      const line=panel.querySelector(".rd-pattern"),caption=panel.querySelector(".rd-caption");
      if(s.phase==="count"){
        caption.textContent=(s.score.includes(4)?"Match point":"Get ready")+" · "+spirits[i];
        continue;
      }
      if(s.phase==="result"){
        const title=s.winner<0?s.decision+" · Replay":spirits[s.winner]+" +1 ★";
        const info=s.winner>=0&&s.finish[s.winner]?timing(s.finish[s.winner]):s.decision==="Time"?"Time’s up":"";
        line.innerHTML=`<strong class="rd-announcement rd-p${s.winner}">${title}</strong>`;
        caption.textContent=info||"Next sequence coming up";
        continue;
      }
      if(s.phase!=="live")continue;
      if(!line.children.length){
        line.innerHTML=s.tiles.map((v,k)=>`<i data-tile="${v}" class="${s.skip===k?"rd-cross":""}">${rune(v)}${s.skip===k?"<span>×</span>":""}</i>`).join("");
      }
      for(let k=0;k<path.length;k++)line.children[path[k]].classList.toggle("rd-done",k<n);
      caption.textContent=spirits[i]+" · "+(n===total?"Complete":n+" / "+total+" runes")+
        (mode==="local"?" · "+s.score[i]+" ★":"");
    }
  }
  function render(){
    if(signal.aborted)return;
    if(s.turn!==lastTurn){
      // A reloaded tab can rejoin partway through a live sequence. The server
      // ignores the acknowledged prefix, so reserve its positions locally.
      buffer=s.seen.map(length=>"0".repeat(length));
      lastTurn=s.turn;
    }
    const waitingSeat=room&&room.count===1;
    const key=[mode,s.phase,s.turn,s.ready.join(""),room?.count,room?.away].join("/");
    const changed=key!==screen;
    if(changed){
      const active=["count","live","result"].includes(s.phase);
      const prev=game.dataset.phase;
      game.dataset.phase=s.phase;
      game.classList.toggle("rd-split",active&&mode==="local");
      $(".rd-exit span").textContent=room?.count===1?"Cancel":"Leave";
      game.classList.toggle("rd-final",active&&s.score.includes(4));
      story.innerHTML=active?scoreboard():banner();
      if(waitingSeat)scene.innerHTML=waiting();
      else if(s.phase==="lobby")scene.innerHTML=lobby();
      else if(s.phase==="over")scene.innerHTML=report();
      else if(s.phase==="away")scene.innerHTML='<div class="rd-entry"><h2>Duel paused</h2><p>Waiting for both players to return…</p></div>';
      else{
        // Keep pressed keys under the same fingers when the sequence appears.
        if(!active||!scene.querySelector(".rd-player")||s.phase==="count"){
          scene.innerHTML=mode==="local"?pad(0)+pad(1):pad(side);
        }else{
          for(const el of scene.querySelectorAll(".rd-pattern"))el.innerHTML="";
        }
        scene.querySelectorAll(".rd-pad button").forEach(b=>{b.disabled=s.phase!=="live";});
      }
      if(s.phase==="count"){
        stopAudio();prevCount=-1;
      }else if(s.phase==="live"){
        botAt=now()+1100;
        if(!muted)tone(770,.09,0,"sine",0,settings.effects*.0025);
      }else if(s.phase==="result"&&s.winner>=0){
        sky.pulse(s.winner,true);
        if(!muted)accent(s.winner===side||mode==="local"?"finish":"break",s.winner?.45:-.45,3);
      }else if(s.phase==="over"&&prev!=="over"){
        sky.pulse(s.winner,true);
        if(!muted)accent("unlock",0,3);
      }
      if(!active)sky.power(s.phase==="over"?s.score.map(n=>Number(n===5)):[0,0]);
      window.scrollTo(0,0);screen=key;
    }
    if(["count","live","result"].includes(s.phase))fill();
    drawSocial();clock();
  }
  function clock(){
    const el=$("[data-clock]");
    if(!el)return;
    const left=Math.max(0,s.until-now());
    const value=s.phase==="live"?(left/1000).toFixed(1)+"s":s.phase==="result"?s.score.join(" – "):"Ready";
    if(el.textContent!==value)el.textContent=value;
    if(s.phase==="live")game.style.setProperty("--time",Math.min(100,100*left/WINDOW)+"%");
    if(s.phase==="count"){
      const count=Math.max(1,Math.ceil(left/1000));
      if(count!==prevCount){
        for(const el of root.querySelectorAll(".rd-pattern"))el.innerHTML=`<strong class="rd-count">${count}</strong>`;
        if(!muted)tone(260,.06,0,"sine",0,settings.effects*.002);
        prevCount=count;
      }
    }
  }
  function publishKeys(){
    republishAt=performance.now()+450;
    void net.send("keys",{keys:buffer[side],turn:s.turn});
  }
  function tap(i,key){
    if(s.phase!=="live"||paused||room&&side!==i||status||now()>=s.until||buffer[i].length>=96)return;
    const view=predicted(),path=route(view);
    if(view.progress[i]>=path.length)return;
    const before=view.progress[i],ok=view.tiles[path[before]]===key;
    buffer[i]+=key;
    if(net)publishKeys();
    else play(s,i,s.turn,buffer[i],now());
    if(ok)sky.pulse(i);
    const panel=$('[data-side="'+i+'"]');
    if(panel){
      const target=panel.querySelector('[data-rune="'+key+'"]');
      if(!reduced)target.animate([{transform:"translateY(3px)",filter:"brightness(1.9)"},{transform:"none",filter:"none"}],{duration:140});
      panel.classList.toggle("rd-error",!ok);
      if(!muted){
        if(!ok)accent("miss",i?.4:-.4,3);
        else tone([329.63,415.3,493.88,659.25][key],.13,i?.4:-.4,"sine",0,settings.effects*.003);
      }
    }
    fill();
    if(!ok&&panel)panel.querySelector(".rd-caption").textContent=before?"Miss · One step back":"Miss · Try again";
  }
  async function copy(what){
    if(!room)return;
    const url=new URL("#/rift/"+room.code,location.href).href;
    const value=what==="code"?room.code:url;
    try{
      if(what==="share"&&navigator.share){await navigator.share({title:"Rift Duel",text:"Race me in Rift Duel!",url});return;}
      await navigator.clipboard.writeText(value);notice(what==="code"?"Code copied":"Invite link copied");
    }catch(err){
      const field=$(".rd-manual");
      if(err.name==="AbortError"||!field)return;
      field.hidden=false;field.value=value;field.focus();field.select();
      notice("Select and copy the highlighted invite.");
    }
  }
  function emote(i){
    if(now()-lastReact<1200)return;
    lastReact=now();void net?.send("react",{index:i});
  }
  root.addEventListener("pointerdown",e=>{
    const b=e.target.closest("[data-rune]");
    if(b&&e.button===0&&!b.disabled){
      e.preventDefault();
      tap(+b.closest("[data-side]").dataset.side,+b.dataset.rune);
    }
  },{signal});
  root.addEventListener("click",e=>{
    const runeButton=e.target.closest("[data-rune]");
    if(runeButton&&!e.detail)tap(+runeButton.closest("[data-side]").dataset.side,+runeButton.dataset.rune);
    const action=e.target.closest("[data-do]")?.dataset.do;
    if(!action)return;
    if(action==="exit"){
      if(mode==="menu")location.hash="/home";
      else back();
      return;
    }
    if(action==="audio"){
      if(!Number(settings.volume))return notice("Raise master volume in Settings first.");
      muted=!muted;audioLabel();music();return;
    }
    if(!muted)void unlock();
    if(["local","practice"].includes(action))couch(action==="local");
    if(action==="start"){stepReady(0);stepReady(1);}
    if(action==="ready")stepReady(side);
    if(action==="create"||action==="quick")online(action);
    if(["share","code","copy"].includes(action))void copy(action);
    if(action.startsWith("emote-"))emote(+action.slice(6));
    if(action==="quiet"){quiet=!quiet;e.target.textContent=quiet?"Show reactions":"Mute reactions";drawSocial();}
  },{signal});
  document.addEventListener("keydown",e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.repeat||s.phase!=="live")return;
    const row=keys.findIndex(k=>k.includes(e.code));
    if(row<0)return;
    e.preventDefault();tap(mode==="local"?row:side,keys[row].indexOf(e.code));
  },{signal});
  document.addEventListener("visibilitychange",()=>{
    if(!net&&mode!=="menu"){
      paused=document.hidden;
      if(paused)pause(s);else resume(s,now());
      render();
    }
  },{signal});
  const timer=setInterval(()=>{
    if(mode==="menu"||paused)return;
    if(!net&&mode!=="online"&&advance(s,now()))render();
    if(mode==="practice"&&s.phase==="live"&&now()>=botAt&&!s.finish[1]){
      tap(1,s.tiles[route(s)[s.progress[1]]]);botAt=now()+600;
    }
    // A dropped final tap has no later input to carry its prefix. Re-send
    // the outstanding taps until acknowledged or this round ends.
    if(net&&s.phase==="live"&&s.seen[side]<buffer[side].length&&
       performance.now()>=republishAt&&now()<s.until)publishKeys();
    if(room?.signals.some(Boolean))drawSocial();
    clock();
  },50);
  signal.addEventListener("abort",()=>{
    clearInterval(timer);clearTimeout(noticeTimer);sky.stop();net?.stop();stopAudio();
  },{once:true});
  window.addEventListener("pagehide",()=>net?.stop(false),{signal});
  audioLabel();
  const saved=validCode(code)&&savedSeat(code);
  if(saved)online("resume",code,saved);
  else menu(code&&!validCode(code)?"Check your invitation code.":"",validCode(code)?code:"");
}
