import {settings,esc} from "../modules/data.js";
import {icon} from "../modules/icons.js";
import {tone,unlock,stopAudio} from "../modules/sound.js";
import {channel,validCode,savedSeat} from "../rift/channel.js";
import {DURATION,GOAL,advance,match,ready,apply,lead,pause,resume,bonus,modes} from "./rules.js";
import {well,dial,pairArt,review} from "./art.js";
import {controls,predictor} from "./controls.js";

const btn=(name,label,cls="",aria="")=>`<button type="button" data-sf="${name}" class="${cls}" ${aria?'aria-label="'+aria+'"':""}>${label}</button>`;
const sigil=`<svg class="sf-sigil" viewBox="-58 -38 116 76" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
 <circle r="22"/><circle r="17" stroke-width=".8"/>
 <path d="M-57 0H-22M57 0H22M0-38V-22M0 38V22M-21-21L-15-15M21 21L15 15M-21 21L-15 15M21-21L15-15M-33-6L-40 0L-33 6L-26 0Z M33-6L40 0L33 6L26 0Z"/>
 <path d="M0-16Q2-2 12 0Q2 2 0 16Q-2 2-12 0Q-2-2 0-16" fill="currentColor"/></svg>`;
const clock=t=>Math.floor(t/60)+":"+String(t%60).padStart(2,"0");
function instructions(){
  return `<ol class="sf-directions">
    <li><b>Join four</b> of one shape, touching up, down or sideways. Pairs split on uneven stacks.</li>
    <li><b>Stack a chain.</b> Gems that fall into a new match earn double, then triple. Swap with Next once per pair.</li>
    <li><b>Pull the sun.</b> Lead by ${GOAL} to win early, or lead at 90 seconds. The last 15 seconds count double. Block your entry and lose 12 pull.</li>
  </ol>`;
}
const hints=`<p><b>Touch</b> — Drag sideways, tap to turn, flick down to drop or up to swap.</p>
  <p><b>Keyboard</b> — ← → slide, ↑ or Z turn, ↓ soft fall, Space drops, C swaps.</p>`;
const sounds=[293.66,369.99,440,554.37,659.25,880];
const keyset=[
  ["left","back","Left","←"],["right","arrow","Right","→"],
  ["spin","repeat","Turn","↑"],["swap","layers","Swap","C"],["drop","download","Drop","Space"]
];
function board(own,label){
  return `<div class="sf-well ${own?"sf-own":"sf-other"}">
    <div class="sf-board-title"><div><small>${label}</small><strong>0</strong></div>
      <div class="sf-next"><small>Next</small><canvas aria-label="Next pair"></canvas></div></div>
    <div class="sf-frame"><canvas class="sf-grid" aria-label="${label} falling gem board"></canvas>
      <div class="sf-border" aria-hidden="true"></div></div>
    <div class="sf-caption"></div>
  </div>`;
}
export function enter(root,part,signal){
  const reduced=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  let host,wire,side=0,auth,net,waiting=false,stopped=false,local,level=0,mode="",muted=!Number(settings.volume);
  let raf,draw,paint,clockwork,frameAt=0,lastTick=-1,lastNotes=[],lastSend=0,sending=false;
  let receivedAt=0,toastId,initial=0,reviewAt,summary,clockSecond=-1,oldPreview,oldEnemy;
  const $=sel=>root.querySelector(sel);
  root.innerHTML=`<main class="sf" aria-label="Sunfall">
    <div class="sf-motes" aria-hidden="true">${Array.from({length:32},(_,i)=>`<i style="left:${i*47%100}%;animation-delay:-${i*.89}s"></i>`).join("")}</div>
    <header class="sf-nav">
      ${btn("back",icon("back",17)+"<span>Arcade</span>","sf-back")}
      <div class="sf-brand">${sigil}<span>NeuroForge</span></div>
      <div>${btn("help",icon("info",20),"sf-round","How to play")}${btn("sound",icon("volume",19),"sf-round","Toggle sound")}</div>
    </header>
    <div class="sf-body"></div>
    <div class="sf-status" role="status" hidden></div>
    <div class="sf-note" role="status" hidden></div>
    <dialog class="sf-modal"></dialog>
  </main>`;
  const shell=$(".sf"),body=$(".sf-body"),dialog=$(".sf-modal");
  const on=(el,ev,fn)=>el.addEventListener(ev,fn,{signal});
  function notice(msg){
    const note=$(".sf-note");
    note.hidden=false;note.textContent=msg;
    clearTimeout(toastId);toastId=setTimeout(()=>note.hidden=true,1950);
  }
  function status(msg){
    const el=$(".sf-status");el.hidden=!msg;el.textContent=msg;
  }
  function toggle(){
    const b=$('[data-sf="sound"]');
    b.classList.toggle("sf-muted",muted);b.setAttribute("aria-pressed",String(!muted));
    if(muted)stopAudio();
  }
  function ping(index=0,offset=0,volume=.15){
    if(!muted&&settings.effects)tone(sounds[index],.13,0,"sine",offset,volume*settings.effects/100);
  }
  function score(s){
    if(muted||!settings.music||s.t<0||document.hidden)return;
    const tick=Math.floor(s.t/410);
    if(lastTick===tick)return;
    lastTick=tick;
    const a=[146.83,110,123.47,98][Math.floor(tick/8)%4],vol=settings.music/100;
    if(!(tick%4))tone(a,.55,-.16,"triangle",0,vol*.12);
    if(tick%2||bonus(s.t)===2)tone(a*[2,3,4,6,4,3,6,4][tick%8],.16,.26,"sine",.01,vol*.08);
  }
  function screen(type,html){
    mode=type;shell.dataset.page=type;body.innerHTML=html;window.scrollTo(0,0);
  }
  function sheet(title,inner){
    dialog.innerHTML=`${btn("close",icon("close"),"sf-round","Close")}<small>Sunfall</small><h2>${title}</h2>${inner}`;
    if(!dialog.open)dialog.showModal();
    if(local?.phase==="play")pause(local);
    pad.clear();
  }
  function menu(msg){
    if(dialog.open)dialog.close();
    net?.stop();net=host=wire=auth=local=null;side=0;
    waiting=sending=stopped=false;reviewAt=0;
    status("");stopAudio();pad.clear();
    if(location.hash!=="#/sunfall")history.replaceState(null,"","#/sunfall");
    screen("menu",`<section class="sf-cover">
      <div class="sf-intro"><i></i>Real-time puzzle duel</div>
      <h1>Sunfall</h1>
      <p>Match the gems. Chain the falls.<br>Pull the sun to your side.</p>
      <div class="sf-start">
        ${btn("solo",icon("play",18)+"Play solo","sf-gold")}
        ${btn("invite",icon("user",18)+"Invite a friend","sf-glass")}
        <div>${btn("quick","Find a rival","sf-text")}<i></i>${btn("code","Enter room code","sf-text")}</div>
      </div>
      <div class="sf-foot">${icon("clock",16)} 90 seconds <i></i> Solo or 1 vs 1</div>
    </section>`);
    if(msg)notice(msg);
  }
  function briefing(){
    const solo=!host;
    const alone=host?.count===1;
    screen("brief",`<section class="sf-panel">
      <small>${solo?"Solo duel":host.public?"Quick match":"Private duel"}</small>
      <h2>${solo?"Choose a rival":alone?host.public?"Finding a rival…":"Invite a friend":"Rival connected"}</h2>
      ${solo?`<div class="sf-levels">${modes.map((m,i)=>btn("level-"+i,m)).join("")}</div>
        <p class="sf-skill"></p>`:alone&&!host.public?`<div class="sf-code"><b>${host.code}</b>${btn("copy","Copy invite link","sf-glass")}</div>`:""}
      ${instructions()}
      <div class="sf-tip">Opening move · Slide left once, then drop for a double chain.</div>
      ${alone?btn("menu","Cancel search","sf-glass"):btn("ready","Start duel "+icon("arrow"),"sf-gold")}
    </section>`);
    if(solo)select(level);
  }
  function select(i){
    level=i;
    root.querySelectorAll(".sf-levels button").forEach((b,j)=>b.setAttribute("aria-pressed",i===j));
    $(".sf-skill").textContent=["Relaxed pace with occasional mistakes.","Quicker decisions and more deliberate swaps.","Fast, precise play with an eye for chains."][level];
  }
  function openRoom(action,code,secret){
    if(waiting)return;
    waiting=true;
    screen("connect",`<div class="sf-panel"><h2>Opening the arena…</h2>${btn("menu","Cancel","sf-glass")}</div>`);
    net=channel({game:"sunfall",status,receive(data){
      waiting=false;host=data;side=data.side;
      status(data.away>=0?"Duel paused · waiting for reconnection":"");
      receive(data.state);
    },end(msg){
      if(mode==="end"){
        stopped=true;
        const b=$('[data-sf="ready"]');b.disabled=true;b.textContent="Room closed";notice(msg);
      }else menu(msg);
    }});
    void net.open(action,code,secret);
  }
  function receive(s){
    if(s.phase==="play"){
      if(mode!=="play"||auth?.match!==s.match){
        wire=predictor(side);arena();
      }
      wire.sync(s);receivedAt=performance.now();
    }else if(s.phase==="end"){
      if(mode!=="end")finish(s);
    }else if(mode!=="brief"||host.count!==initial){
      initial=host.count;briefing();
    }
    auth=s;
    const b=$('[data-sf="ready"]');
    if(b&&s.ready[side]){b.disabled=true;b.textContent="Waiting for your rival…";}
  }
  function arena(){
    if(dialog.open)dialog.close();
    reviewAt=0;lastTick=clockSecond=-1;lastNotes=[];oldPreview=oldEnemy="";
    screen("play",`<div class="sf-arena">
      ${board(true,"You")}
      <div class="sf-zenith">
        <div class="sf-title">Sunfall</div>
        <time>1:30</time><small class="sf-rule">Lead by ${GOAL}</small>
        <canvas class="sf-dial" aria-hidden="true"></canvas>
        <div class="sf-track"><i></i><b></b></div>
        <div class="sf-lead" role="status"></div>
        <div class="sf-plan"><small>Landing preview</small><b></b></div>
        <p class="sf-guidance"></p>
      </div>
      ${board(false,local?modes[level]:"Rival")}
      <div class="sf-pad">${keyset.map(([k,art,name,hint])=>`<button data-key="${k}" aria-label="${name}">${icon(art,20)}<span>${name}</span><kbd>${hint}</kbd></button>`).join("")}</div>
      <div class="sf-trail" aria-hidden="true"></div><div class="sf-count"></div>
    </div>`);
    draw=well($(".sf-own .sf-grid"),reduced);
    paint=well($(".sf-other .sf-grid"),reduced);
    clockwork=dial($(".sf-dial"),reduced);
    pad.clear();
  }
  function enabled(){
    const s=local||wire?.current();
    return mode==="play"&&s?.phase==="play"&&s.t>=0&&!s.paused&&!dialog.open&&!document.hidden&&!(host?.away>=0);
  }
  function key(k){
    if(!enabled())return;
    const ok=local?apply(local,0,k,local.players[0].n):wire.push(k);
    if(!ok)return;
    if(k==="spin"||k==="reverse")ping(2,0,.08);
    if(k==="swap"){ping(3);ping(5,.075);}
    if(k==="drop"&&!muted&&settings.effects)tone(164,.092,-.08,"triangle",0,.29*settings.effects/100,86);
    if(local?.phase==="end")finish(local);
    if(!local)flush(performance.now());
  }
  const pad=controls(root,signal,enabled,key);
  function flush(now){
    if(!net||!wire||sending||now-lastSend<48||host?.away>=0||mode!=="play")return;
    const keys=wire.batch();
    if(!keys.length)return;
    sending=true;lastSend=now;
    const link=net;
    void link.send("move",{match:auth.match,keys}).finally(()=>{if(net===link)sending=false;});
  }
  function trail(el,last,own){
    if(reduced||!el.animate)return;
    const layer=$(".sf-trail"),bounds=layer.getBoundingClientRect();
    const board=el.querySelector(".sf-frame").getBoundingClientRect();
    const dial=$(".sf-dial"),target=(dial.clientWidth?dial:$(".sf-track")).getBoundingClientRect();
    const x=board.left+(last.end[0][0]+.5)*board.width/7-bounds.left;
    const y=board.top+(last.end[0][1]+.5)*board.height/12-bounds.top;
    const u=target.left+target.width/2-bounds.left,v=target.top+target.height/2-bounds.top;
    for(let j=0;j<Math.min(6,last.waves.length+3);j++){
      const mote=document.createElement("i");
      mote.style.setProperty("--light",own?"var(--sf-cyan)":"var(--sf-coral)");
      mote.style.opacity=0;layer.append(mote);
      const frames=Array.from({length:16},(_,k)=>{
        const t=k/15,a=x+(u-x)*t,b=y+(v-y)*t-Math.sin(t*Math.PI)*(43+3*j);
        return {transform:`translate(${a}px,${b}px) scale(${1-j*.14})`,opacity:Math.sin(Math.PI*t)**.45};
      });
      const anim=mote.animate(frames,{duration:445,delay:125+j*29,easing:"ease-in-out"});
      anim.onfinish=()=>mote.remove();
    }
  }
  function syncBoard(s,p,el,i){
    const title=el.querySelector("strong");
    const points=String(p.score+s.players[1-i].spills*12);
    if(title.textContent!==points)title.textContent=points;
    pairArt(el.querySelector(".sf-next canvas"),p.next);
    if(lastNotes[i]!==p.n){
      if(lastNotes[i]!=null&&p.last){
        if(p.last.points){
          trail(el,p.last,i===side);
          el.classList.remove("sf-burst");void el.offsetWidth;el.classList.add("sf-burst");
          if(i===side)p.last.waves.forEach((_,n)=>{ping(Math.min(n+1,4),.17*n);ping(Math.min(n+3,5),.17*n+.08);});
        }
        if(p.last.spill)notice(i===side?"Overflow · 12 to your rival":"Rival overflowed · 12 to you");
      }
      lastNotes[i]=p.n;
      el.querySelector(".sf-caption").textContent=p.chain?"Best chain  ×"+p.chain:"No chains yet";
    }
  }
  function renderPlay(s,now){
    const p=s.players[side],enemy=s.players[1-side],diff=lead(s,side);
    // Interpolate between snapshots without committing an early landing.
    const elapsed=local||host?.away>=0?0:Math.max(0,Math.min(140,now-receivedAt));
    const projected=draw(p,now,true,s.t,elapsed);
    paint(enemy,now,false,s.t,elapsed);
    if($(".sf-dial").clientWidth)clockwork(s,side,now);
    syncBoard(s,p,$(".sf-own"),side);syncBoard(s,enemy,$(".sf-other"),1-side);
    const left=Math.ceil((DURATION-Math.max(0,s.t))/1000);
    const sec=s.t<0?-Math.ceil(-s.t/1000):left;
    if(sec!==clockSecond||$(".sf-count").hidden!==(s.t>=0)){
      $("time").textContent=clock(left);
      $(".sf-rule").textContent=left<=15?"Double pull":"Lead by "+GOAL;
      $(".sf-arena").classList.toggle("sf-rush",left<=15);
      const counter=$(".sf-count");
      counter.hidden=s.t>=0;
      if(s.t<0)counter.innerHTML=`<span>${-sec}</span><small>Get ready</small>`;
      if(s.t<0)ping(1,0,.1);
      if(left===15)ping(5);
      clockSecond=sec;
    }
    if(oldEnemy!==diff){
      oldEnemy=diff;
      $(".sf-track").style.setProperty("--pos",Math.max(0,Math.min(100,50-diff/GOAL*50))+"%");
      $(".sf-lead").textContent=diff===0?"Even":diff>0?"You lead by "+diff:"Rival leads by "+(-diff);
    }
    const label=projected.power?`+${projected.power*bonus(s.t)} · ${projected.waves.length>1?projected.waves.length+"× chain":"Match"}`:"Set up a chain";
    if(oldPreview!==label){
      $(".sf-plan b").textContent=label;
      $(".sf-plan").classList.toggle("sf-glint",!!projected.power);
      oldPreview=label;
    }
    const tip=p.n===0&&!p.swapped&&p.r===0&&p.x===3?"Slide left once, then drop for a double chain.":
      projected.waves.length>1?"Chain lined up. Drop to collect it.":p.swapped?"Swap resets on the next pair.":"Use Swap to trade your pair for Next.";
    if($(".sf-guidance").textContent!==tip)$(".sf-guidance").textContent=tip;
    const swap=$('[data-key="swap"]');
    if(swap.disabled!==p.swapped)swap.disabled=p.swapped;
    if(enabled())score(s);
  }

  function finish(s){
    if(dialog.open)dialog.close();
    pad.clear();stopAudio();
    const rival=1-side,mine=s.players[side],win=s.winner===side;
    const caption=s.winner<0?"Perfect balance":win?"The sun is yours":"Eclipsed";
    const final=i=>s.players[i].score+s.players[1-i].spills*12;
    const detail=s.reason==="time"?"Time’s up":win?"Your pull reached the edge":"Your rival took the sun";
    summary=mine.highlight;
    screen("end",`<section class="sf-panel sf-final">
      <small>${detail} &nbsp; · &nbsp; ${clock(Math.floor(s.t/1000))}</small>
      <h2>${caption}</h2>
      <div class="sf-results">${[side,rival].map(i=>`<div><small>${i===side?"You":local?modes[level]:"Rival"}</small>
        <b>${final(i)}</b><p>${s.players[i].cleared} gems · ${s.players[i].chain}× best chain</p>
        ${s.players[1-i].spills?`<p>+${12*s.players[1-i].spills} from overflows</p>`:""}</div>`).join("")}</div>
      <p>${mine.best?"Your strongest drop earned "+mine.best+" pull.":"Try the opening chain. Move left once, then drop."}</p>
      ${summary?btn("replay",icon("repeat",17)+"Watch your best drop","sf-text"):""}
      ${btn("ready",local?"Play again":"Rematch","sf-gold")}
      ${btn("menu","Back to Sunfall","sf-text")}
    </section>`);
    (win?[0,2,3,5]:[3,2,0]).forEach((k,i)=>ping(k,.12*i,.23));
  }
  function frame(now){
    if(signal.aborted)return;
    if(!document.hidden){
      if(mode==="play"){
        if(local){
          advance(local,now);
          if(local.phase==="end")finish(local);
        }
        pad.repeat(now);flush(now);
        if(mode==="play"&&now-frameAt>=6){
          renderPlay(local||wire.current(),now);frameAt=now;
        }
      }
      if(reviewAt&&dialog.open){
        const elapsed=reduced?9999:((now-reviewAt)%(2300+summary.waves.length*1200))/4;
        review(dialog.querySelector("canvas"),summary,elapsed);
      }
    }
    raf=requestAnimationFrame(frame);
  }
  on(dialog,"close",()=>{
    reviewAt=0;
    if(local?.phase==="play"&&!document.hidden)resume(local,performance.now());
  });
  on(root,"click",async e=>{
    const b=e.target.closest("[data-sf]");
    if(!b)return;
    const name=b.dataset.sf;
    if(!muted)void unlock();
    if(name==="back"){
      if(mode==="menu")location.hash="#/home";
      else if(mode==="play")sheet("Leave this duel?",`<p>Leaving ends this match for both players.</p>${btn("close","Keep playing","sf-gold")}${btn("menu","Leave the duel","sf-text")}`);
      else menu();
    }
    if(name==="sound"){muted=!muted;toggle();if(!muted){await unlock();if(!signal.aborted)ping(2);}}
    if(name==="help")sheet("How to play",instructions()+hints+
      (host&&mode==="play"?'<div class="sf-tip">The online clock keeps running.</div>':"")+btn("close","Got it","sf-gold"));
    if(name==="close")dialog.close();
    if(name==="menu")menu();
    if(name==="solo"){briefing();ping(2);}
    if(name.startsWith("level-"))select(+name.slice(-1));
    if(name==="invite"||name==="quick")openRoom(name==="invite"?"create":"quick");
    if(name==="ready"&&!stopped){
      if(net)void net.send("ready",{match:auth.match});
      else{
        local=match({solo:true,level});ready(local,0,performance.now());arena();
      }
    }
    if(name==="replay"&&summary){
      sheet("Best drop",`<div class="sf-review"><canvas class="sf-grid"></canvas></div>
        <p>${summary.waves.length}× chain &nbsp; · &nbsp; +${summary.points} pull</p>${btn("close","Back to results","sf-gold")}`);
      reviewAt=performance.now();
    }
    if(name==="code"){
      sheet("Enter room code",`<form><input aria-label="Room code" required maxlength="6" pattern="[A-HJ-NP-Za-hj-np-z2-9]{6}" placeholder="ABC234" autocomplete="off" autocapitalize="characters"><button class="sf-gold">Join duel</button></form>`);
      $("input").focus();
    }
    if(name==="copy"){
      const url=location.href.split("#")[0]+"#/sunfall/"+host.code;
      try{await navigator.clipboard.writeText(url);if(!signal.aborted)notice("Invite link copied");}
      catch{if(!signal.aborted)sheet("Share this link",`<input readonly aria-label="Invite link" value="${esc(url)}">`);}
    }
  });
  on(root,"submit",e=>{
    e.preventDefault();
    const code=$("input").value.trim().toUpperCase();
    if(validCode(code)){dialog.close();openRoom("join",code);}
  });
  on(document,"visibilitychange",()=>{
    if(local?.phase==="play"){
      if(document.hidden)pause(local);
      else if(!dialog.open)resume(local,performance.now());
    }
  });
  signal.addEventListener("abort",()=>{
    cancelAnimationFrame(raf);clearTimeout(toastId);stopAudio();net?.stop();
  },{once:true});
  toggle();
  if(part&&validCode(part)){
    const secret=savedSeat(part,"sunfall");
    openRoom(secret?"resume":"join",part,secret);
  }else menu(part?"Invalid room code":"");
  raf=requestAnimationFrame(frame);
}
