import {places,levelOf,ranks,recordTour,displayCase,RUN_REWARD,routes,expressIndex} from "./tour.js";
import {adventure} from "../modules/frontier-state.js";
import {gallery,siteButton,suit,selection,visit,inspect,countLoot,progress} from "./salon.js";
import {chooseRoute,renderRun,runFrame} from "./getaway.js";
import {lesson,lessonRival,coach,guide} from "./lesson.js";
import {starter,VAULT} from "./rules.js";
import {paintings,midnightKinds} from "./locks.js";
import {kitPanel,paintPowers,vaultFrame,nameOf} from "./midnight.js";
import {paintInstrument,attachThreads} from "./instruments.js";
import {settings,read,write} from "../modules/data.js";
import {icon} from "../modules/icons.js";
import {unlock,tone,stopAudio} from "../modules/sound.js";
import {channel,savedSeat,validCode} from "../rift/channel.js";
import {BEAT,BONUS,match,ready,advance,command,position,travel,view,pause,resume,solveStep,flow,pieces} from "./rules.js";
import {rival} from "./rival.js";
import {floor,btn,art,gem,dossier,lockPanel,trace,glyph,nouns} from "./art.js";

const beats=[293.66,329.63,392,440,493.88,587.33,659.25,784,880];
const motifs=[
  [146.83,130.81,98,110],[123.47,146.83,164.81,138.59],[146.83,116.54,130.81,110],
  [98,146.83,164.81,130.81],[130.81,196,185,146.83],[110,116.54,138.59,164.81]
];
const agents=["Rook","Vesper","Nyx"];
const time=sec=>Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");
const tips=`<ol>
  <li><b>Pick a treasure.</b> Grab the most credits in three minutes. The three stars on your map include a private +${BONUS} each. A bigger prize has more locks.</li>
  <li><b>Crack the locks.</b> Match symbols in order, repeat a light sequence, or rotate tracks to join IN to OUT. Tap tiles or use 1–9, reading across each row. Esc returns to the gallery. Finished locks stay open for you.</li>
  <li><b>Use your two abilities.</b> Tap either tool or press Q / W. Phantom needs a second tap on a different treasure. Counterfeit leaves a replica on your next ordinary theft.</li>
  <li><b>Race for the Black Diamond.</b> After three thefts between you, the clock opens the vault. Tap the vault or press 0. Solve all three locks for 1,200 credits. Master Key cannot open these locks.</li>
  <li><b>Know when to leave.</b> Escape (E) after one prize to bank your haul. Your rival gets at most 15 seconds to finish. Still inside at zero? Lose half. Empty the museum and both keep everything.</li>
  <li><b>Choose a getaway.</b> Follow four lights, remember a path or match masks. Each hit banks 40 credits during the remaining countdown. Use the number keys or tap.</li>
  <li><b>Build your collection.</b> Escape for 20 XP per prize, 15 extra for a discovery and 60 extra for the Diamond. Earn 10 XP per getaway hit and 50 for a win.</li>
</ol>`;
const help=btn("help",icon("info",17)+" How to play","mh-text");

export function enter(root,part,signal){
  const reduced=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $=sel=>root.querySelector(sel),all=sel=>[...root.querySelectorAll(sel)];
  const on=(el,ev,f)=>el.addEventListener(ev,f,{signal});
  let kit=starter.slice(),training=false,save=adventure(read,"heist");
  function persist(next){
    save={...next,at:Date.now()};
    if(!write("heist",save))notify("Can’t save this career on this device.");
  }
  let mode,wire,side=0,local,bot,state,level=0,muted=!Number(settings.volume),waiting=false;
  let raf,receivedAt,lastBeat,toast,eventTimer,disabled=false,arming=false,controls;
  let queue=[],sending=false,serial=0,flashing=-1,echo,overlay,prev;
  root.innerHTML=`<main class="mh ${reduced?"mh-still":""}" aria-label="Mind Heist">
    <header class="mh-nav">
      ${btn("home",icon("back")+"<span>Arcade</span>","mh-home","Back")}
      <div>${gem} <span>Mind Heist</span></div>
      <div>${btn("help",icon("info",19),"mh-round","How to play")}${btn("audio",icon("volume",19),"mh-round","Toggle sound")}</div>
    </header>
    <div class="mh-body"></div><div class="mh-toast" role="status" hidden></div><div class="mh-net" role="status" hidden></div>
    <dialog class="mh-modal"></dialog>
  </main>`;
  const stage=$(".mh"),body=$(".mh-body"),dialog=$("dialog.mh-modal");
  function sound(){
    const b=$('[data-mh="audio"]');
    b.setAttribute("aria-pressed",String(!muted));b.classList.toggle("mh-muted",muted);
    if(muted)stopAudio();
  }
  function note(n=0,delay=0,vol=.25,len=.14){
    if(!muted&&settings.effects)tone(beats[n],len,(n-4)*.07,"sine",delay,vol*settings.effects/100);
  }
  function music(t,left){
    if(muted||!settings.music||document.hidden||t<0)return;
    const site=state.site,scale=motifs[site];
    const tick=Math.floor(t/(state.run?205:[340,268,300,440,385,312][site]));
    if(tick===lastBeat)return;
    lastBeat=tick;
    const v=settings.music/100,a=scale[Math.floor(tick/12)%4];
    if(tick%[3,2,3,6,4,3][site]===0)tone(a,site===3?.85:.38,-.2,site===4?"sine":"triangle",0,.115*v);
    if([0,4,7,10].includes(tick%12)||left<=15)tone(a*[2,3,4,4.5,3,4][(tick+site)%6],site===3?.36:.11,.26,"sine",.02,.085*v);
  }
  function status(msg){const el=$(".mh-net");el.hidden=!msg;el.textContent=msg;}
  function notify(msg){
    const el=$(".mh-toast");el.hidden=false;el.textContent=msg;
    clearTimeout(toast);toast=setTimeout(()=>el.hidden=true,2400);
  }
  function event(msg,ms=1950){
    const el=$(".mh-event");el.hidden=!msg;el.textContent=msg;
    clearTimeout(eventTimer);if(msg)eventTimer=setTimeout(()=>el.hidden=true,ms);
  }
  function screen(page,html){
    stage.classList.toggle("mh-training",training);
    mode=stage.dataset.page=page;body.innerHTML=html;
    if(page!=="play")stage.classList.remove("mh-urgent","mh-arming");
    $(".mh-home span").textContent=page==="menu"?"Arcade":page==="play"?training?"Skip":"Leave":"Back";
    window.scrollTo(0,0);
  }
  function sheet(title,copy,action=""){
    dialog.classList.toggle("mh-visiting",copy.includes("mh-collection"));
    dialog.classList.toggle("mh-planning",copy.includes('class="mh-kit"'));
    dialog.innerHTML=`${btn("close",icon("close"),"mh-round","Close")}<small>Mind Heist</small><h2>${title}</h2>${copy}${action}`;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
    if(local&&mode==="play"){pause(local);stopAudio();}
  }
  function clean(){
    cancelAnimationFrame(raf);stopAudio();wire?.stop();wire=null;
    if(dialog.open)dialog.close();
    training=false;stage.classList.remove("mh-midnight","mh-inside","mh-running");
    local=bot=state=prev=controls=null;arming=waiting=disabled=sending=false;queue=[];serial=0;
    status("");$(".mh-toast").hidden=true;
  }
  function menu(){
    clean();side=0;
    if(kit.length!==2)kit=starter.slice();
    if(location.hash!=="#/heist")history.replaceState(null,"","#/heist");
    screen("menu",`<div class="mh-cover">
      <div class="mh-dust" aria-hidden="true">${Array.from({length:22},(_,n)=>`<i style="left:${n*37%99}%;animation-delay:-${.86*n}s"></i>`).join("")}</div>
      <div class="mh-poster">
        <small class="mh-byline">The Grand Tour</small>
        <h1>Mind<br><em>Heist</em></h1>
        <p>Two thieves. Six jobs. One Black Diamond.</p>
        ${siteButton(save)}
        <div class="mh-actions">
          ${btn("solo",icon("play",20)+" Play solo","mh-gold")}
          ${btn("invite",icon("user")+" Invite a friend","mh-glass")}
          ${btn("quick",icon("signal")+" Find rival","mh-text")}
          ${btn("join",icon("grid",16)+" Join by code","mh-text")}
        </div>
        <div class="mh-info">${btn("learn",icon("play",16)+" Play tutorial","mh-text")}<i></i>
        ${btn("gallery",gem+" My gallery · "+countLoot(save)+"/22","mh-text")}</div>
      </div>
    </div>`);
  }
  function solo(){
    clean();local=match(save.site);bot=rival(level);side=0;
    const rivals=[["phantom","counterfeit"],["inside","blackout"],["monocle","master"]];
    ready(local,0,performance.now(),{kit});ready(local,1,performance.now(),{kit:rivals[level]});
    local.t=local.last=0;
    receive(view(local,0));
  }
  function lobby(d){
    const alone=d.count<2;
    screen("lobby",`<div class="mh-box ${alone?"":"mh-planning"}">
      ${gem}<small>${d.public?"Open match":"Private match"}</small>
      <h2>${alone?d.public?"Finding a rival…":"Invite a rival":"Both thieves are in"}</h2>
      <div class="mh-perk"><b>${places[d.state.site][0]}</b> · ${places[d.state.site][2]}</div>
      ${!d.public&&!alone?'<div class="mh-sharing"></div>':""}
      ${alone&&!d.public?`<p>Share this code or send a private link.</p><strong class="mh-code">${d.code}</strong>${btn("copy","Copy invite link","mh-gold")}`:""}
      ${alone?btn("menu",d.public?"Cancel search":"Close room","mh-text"):`${kitPanel(kit)}${btn("ready","Ready to play","mh-gold")}${help}`}
    </div>`);
  }
  function connect(action,code,secret){
    clean();
    screen("link",`<div class="mh-box"><h2>Opening the gallery…</h2>${btn("menu","Cancel","mh-glass")}</div>`);
    wire=channel({game:"heist",status,receive:d=>{
      side=d.side;waiting=d.away>=0;
      if(d.state.phase==="lobby"&&(mode!=="lobby"||d.count===2&&!$("[data-mh=ready]")))lobby(d);
      receive(d.state);
    },end:msg=>{
      if(mode==="end"){
        disabled=true;const b=$('[data-mh="ready"]');b.disabled=true;b.textContent="Room closed";
      }else menu();
      notify(msg);
    }});
    void wire.open(action,code,secret,{site:save.site});
  }
  async function flush(){
    if(sending||!wire||!queue.length||waiting)return;
    const link=wire,first=queue[0];sending=true;
    // Coalesce taps made during a round trip. Each still carries its own
    // sequence number and lock identity, including on a reconnect.
    const moves=queue.slice(0,8).map(({op,n,epoch,seq})=>({op,n,epoch,seq}));
    try{await link.send("move",{match:first.match,moves});}
    finally{
      if(link===wire){
        sending=false;
        if(queue.length&&queue[0]!==first)void flush();
      }
    }
  }
  // Only predict movement and tile feedback. Credits and ownership always
  // come from the authoritative match, including two simultaneous solves.
  function send(op,n=0,epoch=state.epoch){
    if(waiting||state.t<0||state.players[side].exit&&op!=="stride"||queue.length>=18)return;
    const d={match:state.match,op,n,epoch,seq:++serial};
    if(local){
      advance(local,performance.now());
      command(local,side,d);if(training)lessonRival(local);receive(view(local,side));
    }else{
      queue.push(d);renderLock();void flush();
    }
  }
  function receive(s){
    receivedAt=performance.now();
    const before=state;state=s;
    if(s.phase!=="play"){
      if(s.phase==="end"&&mode!=="end")results();
      const sharing=$(".mh-sharing");
      if(s.phase==="lobby"&&sharing&&(!sharing.firstChild||before?.shared!==s.shared||!!before?.guestGallery!==!!s.guestGallery)){
        sharing.innerHTML=btn("share",s.shared?"Stop sharing gallery":"Show my gallery","mh-glass")+
          (s.guestGallery?btn("visit","Visit rival’s gallery","mh-text"):"")+
          "<p>Only your rank, outfit and collection are shared in this private room.</p>";
        if(!s.guestGallery&&dialog.open&&dialog.classList.contains("mh-visiting"))dialog.close();
      }
      const b=$('[data-mh="ready"]');
      if(b&&s.ready[side]){
        b.disabled=true;b.textContent="Waiting for your rival…";
        all("[data-mh^=pick-],[data-mh=edit]").forEach(el=>el.disabled=true);
      }
      return;
    }
    if(mode!=="play"){
      if(dialog.open)dialog.close();
      if(!training)kit=s.kit.slice();
      queue=[];serial=s.ack;prev=null;lastBeat=-1;overlay=null;arming=false;echo=null;
      screen("play",floor(s,training?"Coach":local?agents[level]:"Rival"));
      if(training)$(".mh-lesson").hidden=false;
      for(const el of [$(".mh-seat .mh-face"),$(".mh-actor .mh-face")])el.outerHTML=suit(save.style);
      for(const route of routes){const img=new Image();img.src="./assets/heist/"+route[3]+".webp";}
      for(const path of paintings){const img=new Image();img.src="./assets/"+path+".webp";}
      controls={run:$(".mh-escape"),gate:$(".mh-gate"),vault:$(".mh-vault"),stone:$(".mh-vault canvas"),powers:all(".mh-power"),cases:all(".mh-case"),actors:all(".mh-actor"),scores:all(".mh-seat"),clock:$(".mh-clock"),
        panel:$(".mh-content"),escape:$('[data-mh="escape"]')};
      raf=requestAnimationFrame(loop);
    }else if(before?.phase==="play"){
      if(s.run&&before.run?.step!==s.run.step){
        if(s.run.last){note(4);note(7,.07);}else note(s.run.step?0:2);
      }
      const delta=s.players[side].score-before.players[side].score;
      const rivalDelta=s.players[1-side].score-before.players[1-side].score;
      if(delta||rivalDelta){
        const n=s.cases.findIndex((c,j)=>c.owner>=0&&before.cases[j]?.owner<0);
        if(delta){
          const prize=s.cases.find((c,j)=>c.owner===side&&before.cases[j]?.owner<0);
          event("+"+delta+"  ·  "+(prize?pieces[prize.art]:"Treasure")+" taken");
          [0,2,4,7,8].forEach((k,j)=>note(k,j*.064,.32,.25));
        }else {event("Rival took "+(n<0?"a prize":pieces[s.cases[n].art]));note(0);}
        s.cases.forEach((c,j)=>{if(c.owner>=0&&before.cases[j]?.owner<0)burst(j);});
      }else if(s.bad>before.bad){event("Missed  ·  Try again",1100);note(1);note(0,.09);}
      else if(s.keys.some((k,j)=>k>before.keys[j])){event("Lock opened",1050);note(5);note(7,.085);}
      if(before.midnight===null&&s.midnight!==null){
        event("Midnight · Black Diamond unlocked",2900);
        if(!muted&&settings.effects)for(const d of [0,.52,1.04]){
          tone(196,1,0,"sine",d,.32*settings.effects/100);
          tone(590,.65,0,"sine",d,.14*settings.effects/100);
        }
        if(!reduced){
          controls.gate.classList.add("mh-revealing");
          $(".mh-scene").animate([{filter:"brightness(1)"},{filter:"brightness(.59)"},{filter:"brightness(1)"}],{duration:820});
          controls.gate.animate([{boxShadow:"0 0 0 0 #ffda8f"},{boxShadow:"0 0 20px 42px #ffda8f00"}],{duration:900,iterations:2});
        }
      }
      if(s.fooled&&!before.fooled)event("Counterfeit · Your rival has the original",2400);
      if(s.replica>=0&&before.replica<0)event("Replica planted · Haul concealed");
      if(s.used.length>before.used.length){
        const last=s.used.at(-1);
        const label={monocle:"Monocle on · Copies revealed",inside:"Coral marks show rival objectives",counterfeit:"Copy armed · Take an ordinary treasure",blackout:"Hidden for 8 seconds",phantom:"Phantom away · Hidden for 9 seconds"};
        if(label[last])event(label[last]);
      }
      if(s.players[1-side].exit&&!before.players[1-side].exit){
        arming=false;event("Rival escaped  ·  Get out in time!",3300);note(8);note(8,.23);
      }
    }
    serial=Math.max(serial,s.ack);
    queue=queue.filter(d=>d.seq>s.ack);
    void flush();
    update();
    if(s.t>=0&&!waiting&&controls.first!=null){
      const n=controls.first;controls.first=null;
      controls.cases[n].classList.remove("mh-planned");
      send("go",n);
    }
  }
  function burst(n){
    if(reduced)return;
    const fromVault=n===VAULT&&!controls.vault.hidden;
    const el=n===VAULT?controls.gate:controls.cases[n];
    const mine=state.cases[n].owner===side;
    const score=controls.scores[mine?0:1].querySelector("strong");
    const prize=el.querySelector("img,.mh-stone").cloneNode(true);
    const a=(fromVault?controls.stone:el).getBoundingClientRect(),b=score.getBoundingClientRect();
    prize.setAttribute("class","mh-flight");stage.append(prize);
    const size=Math.min(fromVault?155:84,a.width*.42);
    const x=a.left+(a.width-size)/2,y=a.top+a.height*(fromVault?.5:.36)-size/2;
    const dx=b.left+(b.width-size)/2-x,dy=b.top+(b.height-size)/2-y;
    Object.assign(prize.style,{width:size+"px",left:x+"px",top:y+"px"});
    prize.animate([{transform:"scale(1)"},{transform:`translate(${dx*.4}px,${dy*.5-40}px) scale(1.14)`,offset:.4},
      {transform:`translate(${dx}px,${dy}px) scale(.32)`,opacity:0}],
      {duration:560,easing:"cubic-bezier(.2,.58,.48,1)"}).onfinish=()=>prize.remove();
    score.animate([{filter:"brightness(1.8)",transform:"scale(1.17)"},{transform:"scale(1)"}],{duration:400});
    for(let j=0;j<13;j++){
      const spark=document.createElement("i");
      spark.className="mh-spark";el.append(spark);
      const a=Math.PI*2*j/13,d=32+(j%4)*11;
      spark.animate([{opacity:1,transform:"scale(.4)"},{opacity:0,transform:`translate(${d*Math.cos(a)}px,${d*Math.sin(a)}px) rotate(135deg)`}],{duration:650,easing:"ease-out"}).onfinish=()=>spark.remove();
    }
  }
  function update(){
    const s=state,me=s.players[side],them=s.players[1-side];
    const {cases,scores,panel,powers,escape,gate,vault}=controls;
    const stamp=[s.epoch,me.hits,them.hits,s.site===1?expressIndex(s.t):0,me.score,them.score,me.exit,them.exit,s.fake?.until,arming,waiting,s.used.length,s.midnight,s.replica,s.fooled,them.trail?.n,them.concealed].join("/");
    if(stamp!==prev){
      prev=stamp;
      [me,them].forEach((p,i)=>{
        const el=scores[i];el.querySelector("strong").textContent=(p.score+p.hits*RUN_REWARD).toLocaleString("en-US");
        const count=s.cases.filter(c=>c.owner===(i?1-side:side)).length;
        el.querySelector("span").innerHTML=p.exit?"Safe":artStack(count);
      });
      const left=s.cases.filter(c=>c.owner<0).length;
      if(me.exit||left<=(s.target<0?0:1))arming=false;
      stage.classList.toggle("mh-arming",arming);
      const diamond=s.cases[VAULT],inside=s.target===VAULT;
      stage.classList.toggle("mh-midnight",!!diamond);
      stage.classList.toggle("mh-inside",inside&&!arming);
      vault.hidden=!inside||arming;
      $(".mh-cases").inert=!vault.hidden;
      gate.disabled=me.exit||!diamond||diamond.owner>=0||inside;
      gate.lastElementChild.textContent=!diamond?"Vault · "+s.cases.filter(c=>c.owner>=0).length+" / 3":diamond.owner>=0?
        (diamond.owner===side?"Diamond secured":"Diamond taken"):them.trail?.n===VAULT?"Rival in vault · 1,200":"Black Diamond · 1,200";
      gate.classList.toggle("mh-open",!!diamond&&diamond.owner<0);
      gate.setAttribute("aria-label",diamond?gate.lastElementChild.textContent:"The vault opens after three thefts");
      if(inside){
        $(".mh-seals").innerHTML=diamond.kinds.map((_,j)=>`<i class="${j<s.keys[VAULT]?"mh-broken":""}"></i>`).join("");
        $(".mh-vault-title span").textContent=them.trail?.n===VAULT?"Contested · 1,200":"1,200 credits";
      }
      cases.forEach((el,n)=>{
        const c=s.cases[n],taken=c.owner>=0;
        el.disabled=me.exit||taken;
        el.classList.toggle("mh-express",s.site===1&&n===expressIndex(s.t)&&!taken);
        el.classList.toggle("mh-intel",!!s.intel?.includes(n)&&!taken);
        el.classList.toggle("mh-copy",s.replica===n);
        if(s.intel?.includes(n)&&!taken)el.title="Rival’s objective";
        el.classList.toggle("mh-taken",taken);
        el.classList.toggle("mh-selected",s.target===n);
        el.classList.toggle("mh-theirs",them.trail?.n===n&&!them.exit);
        if(taken){
          el.querySelector(".mh-tag").textContent=c.owner===side?s.replica===n?"Copy":"Yours":"Rival";
          el.setAttribute("aria-label",pieces[c.art]+" taken");
        }else allLocks(el,s.keys[n]);
      });
      paintPowers(s,side,powers,arming,s.t);
      escape.disabled=me.exit||!me.score;
      if(me.exit)escape.textContent="Escaped";
      if(arming)event("Tap a different treasure to send Phantom",60000);
      else if(controls.instructing&&$(".mh-event").textContent.startsWith("Tap a different"))event("");
      controls.instructing=arming;
      if(s.target<0){overlay=null;panel.innerHTML=dossier(s,side);}
    }
    if(s.run){
      stage.classList.add("mh-running");
      renderRun(controls.run,s.run,save.style);
      if(!s.run.done)for(const d of queue)if(d.op==="stride")controls.run.steps[d.n].classList.add("mh-pending");
      return;
    }
    renderLock();
    if(training)coach($(".mh-match"),s);
  }
  function allLocks(el,open){
    el.querySelectorAll(".mh-tag svg").forEach((lock,j)=>lock.classList.toggle("mh-unlocked",j<open));
  }
  function artStack(count){return count?gem+" × "+count:"";}
  function gameTime(now){
    if(waiting||local?.paused)return state.t;
    return local?local.t:state.t+Math.min(500,now-receivedAt);
  }
  function renderLock(){
    const s=state;
    if(!s.puzzle)return;
    const panel=controls.panel;
    if(overlay!==s.epoch){
      overlay=s.epoch;flashing=-1;
      panel.innerHTML=lockPanel(s);
      if(s.puzzle.kind==="threads")attachThreads($(".mh-instrument"),b=>act(b.dataset.mh,b));
      controls.tiles=all(".mh-tile");controls.task=$(".mh-task");controls.cue=$(".mh-cue");
      controls.replay=$('[data-mh="replay"]');
      controls.label="";controls.preview=null;
      echo=s.puzzle.kind==="echo"&&s.puzzle.pattern?{pattern:s.puzzle.pattern,start:Math.max(s.show,s.t+110)}:null;
    }
    const preview=[s.ack,queue.length,s.puzzle.stage].join("/");
    if(controls.preview===preview)return;
    controls.preview=preview;
    const lock={...s.puzzle,grid:s.puzzle.grid.slice()};
    for(const d of queue){
      if(d.epoch!==s.epoch||d.op!=="key")continue;
      if(lock.kind==="palace")break;
      if(lock.kind==="echo")lock.index=Math.min(lock.count,lock.index+1);
      else if(solveStep(lock,d.n)!=="hit")break;
    }
    if(midnightKinds.includes(lock.kind)){paintInstrument(panel,lock);return;}
    const {tiles,cue,task}=controls;
    if(lock.kind==="sigil"){
      task.textContent="Tap the symbols in this order";
      cue.innerHTML=lock.pattern.map((k,j)=>`<span aria-label="${nouns[k]}" class="${j===lock.index?"mh-current":j<lock.index?"mh-done":""}">${glyph(k)}</span>`).join("");
    }
    const powered=lock.kind==="track"?flow(lock.grid).lit:[];
    if(lock.kind==="track"){
      task.textContent="Rotate tiles to connect IN to OUT";
      cue.innerHTML='<b>IN</b><i></i><span>Power the line</span><i></i><b>OUT</b>';
    }
    if(lock.kind==="echo")cue.innerHTML=Array.from({length:lock.count},(_,k)=>`<i class="${k<lock.index?"mh-on":""}"></i>`).join("");
    tiles.forEach((tile,k)=>{
      const span=tile.firstElementChild,value=lock.grid[k];
      tile.classList.toggle("mh-powered",powered.includes(k));
      if(tile.dataset.value===String(value))return;
      if(lock.kind==="track"&&tile.dataset.value&&!reduced){
        span.animate([{transform:"rotate(-90deg)"},{transform:"rotate(0deg)"}],{duration:130,easing:"ease-out"});
      }
      tile.dataset.value=value;
      if(lock.kind==="sigil"){
        span.innerHTML=glyph(value);tile.setAttribute("aria-label",(k+1)+" "+nouns[value]);
      }else if(lock.kind==="track"){
        span.innerHTML=trace(value);
        const ends=["up","right","down","left"].filter((_,j)=>value&(1<<j));
        tile.setAttribute("aria-label",`${k+1} connects ${ends.join(" and ")}`);
      }else span.textContent=k+1;
    });
    if(lock.kind==="echo")playEcho(gameTime(performance.now()));
  }
  function playEcho(t){
    const {tiles,task,replay}=controls;
    const elapsed=echo?t-echo.start:Infinity;
    const index=Math.floor(elapsed/BEAT);
    const watching=!!echo&&index<echo.pattern.length;
    const lit=watching&&index>=0&&elapsed%BEAT<455?echo.pattern[index]:-1;
    if(lit!==flashing){
      if(flashing>=0)tiles[flashing].classList.remove("mh-flash");
      if(lit>=0){tiles[lit].classList.add("mh-flash");note(lit,0,.31,.21);}
      flashing=lit;
    }
    const label=watching?"Watch the lights"+(index>=0?"  ·  "+(index+1)+" / "+echo.pattern.length:""):"Repeat the sequence";
    if(controls.label!==label){
      controls.label=label;task.textContent=label;replay.disabled=watching;
    }
    return watching;
  }
  function loop(now){
    if(mode!=="play"||signal.aborted)return;
    if(local&&!local.paused){
      const publish=advance(local,now),ack=local.players[1].ack;
      bot(local);
      if(publish||ack!==local.players[1].ack||local.phase==="end")receive(view(local,side));
      if(mode!=="play")return;
    }
    const s=state,t=gameTime(now),me=s.players[side],other=s.players[1-side];
    const {clock,actors,powers}=controls;
    const seconds=Math.max(0,Math.ceil((s.until-Math.max(t,0))/1000));
    const label=waiting?"Paused":s.t<0?"Get ready":me.exit?"Safe":other.exit?"Get out!":"Time left";
    const display=time(seconds);
    if(clock.last!==display+label){
      const timeLeft=dialog.open&&dialog.querySelector(".mh-exit-time");
      if(timeLeft)timeLeft.textContent=display;
      clock.last=display+label;
      clock.querySelector("strong").textContent=display;
      clock.querySelector("small").textContent=label;
      stage.classList.toggle("mh-urgent",seconds<=15&&!me.exit);
      if(seconds<=10&&!me.exit&&!waiting)note(6,0,.18,.05);
    }
    if(s.run){
      runFrame(controls.run,s.run,t);
      if(!waiting&&!local?.paused)music(t,seconds);
      raf=requestAnimationFrame(loop);
      return;
    }
    paintPowers(s,side,powers,arming,t);
    if(!controls.vault.hidden)vaultFrame(controls.stone,t,reduced);
    if(waiting||s.t<0){
      if(!controls.banner)event(waiting?"Rival reconnecting…":"Pick your first treasure",60000);
      controls.banner=true;
    }else if(controls.banner){controls.banner=false;event("");}
    // Keep the locally started glide through its acknowledgement so a
    // delayed server snapshot cannot snap the token back along its path.
    const move=queue.findLast(d=>d.op==="go");
    if(move&&!move.trail){
      move.trail=travel(controls.glide||me.trail,move.n,t);
      controls.glide=move.trail;
    }
    if(!move&&controls.glide?.n!==me.trail?.n)controls.glide=null;
    [controls.glide||me.trail,other.trail,s.fake?.trail||s.exposed?.trail].forEach((trail,j)=>{
      const el=actors[j],hide=j===2?!trail:j?other.exit||other.concealed:me.exit;
      if(el.hidden!==hide)el.hidden=hide;
      if(hide)return;
      const [x,y]=position(trail,reduced?Infinity:t);
      const point=(50+(x-1)*28+(j===1?10.8:-10.8)).toFixed(3)+"%,"+Math.min(93,29.9+y*24.7).toFixed(3)+"%";
      if(el.last!==point){
        el.last=point;[el.style.left,el.style.top]=point.split(",");
      }
    });
    if(s.puzzle?.kind==="echo")playEcho(t);
    if(!waiting&&!local?.paused)music(t,seconds);
    raf=requestAnimationFrame(loop);
  }
  function results(){
    cancelAnimationFrame(raf);stopAudio();queue=[];arming=false;
    if(dialog.open)dialog.close();
    stage.classList.remove("mh-urgent","mh-arming");
    const s=state,me=s.players[side],them=s.players[1-side],diff=me.secured-them.secured;
    stage.classList.remove("mh-running");
    if(training){
      screen("end",`<div class="mh-box">${gem}<small>Practice complete</small><h2>Ready for a heist</h2>
        <p>You banked ${me.score} credits and earned ${me.hits*RUN_REWARD} more on your getaway. You’ll keep real treasures in your gallery when you escape in a match.</p>
        <p>Steal more than your rival in three minutes. Once someone leaves, you have at most 15 seconds to get out.</p>
        ${btn("start","Play solo","mh-gold")}${btn("learn","Practise again","mh-text")}${btn("menu","Back to Mind Heist","mh-text")}</div>`);
      note(4);note(7,.08);return;
    }
    const record=recordTour(save,s,side);
    const best=me.secured>save.best;
    if(record)persist(record.next);
    const title=diff===0?"Dead heat":diff>0?"Heist won":"Outplayed";
    const reason=s.reason==="empty"?"The gallery is empty. Both hauls are safe.":s.reason==="escaped"?"Both thieves escaped.":!me.exit?"Time ran out. You lost half your haul.":"You got away. Your rival lost half their haul.";
    (diff>0?[0,2,4,5,7,8]:[5,4,2,0]).forEach((v,i)=>note(v,.115*i,.32,.3));
    screen("end",`<div class="mh-box mh-result"><small>After the heist &nbsp; / &nbsp; ${time(Math.ceil(s.t/1000))}</small><h2>${title}</h2>
      <p>${reason}</p>
      <div class="mh-ledger">${[side,1-side].map((i,j)=>{
        const p=s.players[i],loot=s.cases.filter(c=>c.owner===i);
        const stars=p.marks.filter(n=>s.cases[n].owner===i).length;
        const extra=p.score-loot.reduce((total,c)=>total+c.value,0)-stars*BONUS;
        return `<div><small>${j?local?agents[level]:"Rival":"You"}</small><strong>${p.secured.toLocaleString("en-US")}</strong>
          <div>${loot.map(c=>art(c.art)).join("")||"No treasure"}</div>
          <span>${stars} ★ · +${stars*BONUS} bonus</span>${extra?`<span>${places[s.site][1]} +${extra}</span>`:""}<span>${loot.some(c=>c.art===VAULT)?"Black Diamond · 1,200":p.fooled?"Caught by a copy":p.used.length+" / 2 abilities used"}</span><span>${p.route!=null?routes[p.route][0]+" +"+p.hits*RUN_REWARD:p.exit?"Escaped":"−"+(p.score-p.secured)+" at timeout"}</span>
        </div>`;
      }).join("")}</div>
      <div class="mh-summary"><b>${record?.ranked?"Rank up · ":""}${ranks[levelOf(save.xp)]} ${record?" · +"+record.xp+" XP":""}</b>
        ${progress(save)}
        <p>${[best?"Personal best":"",record?.fresh.length?record.fresh.length+" new in your gallery":""].filter(Boolean).join(" · ")}</p></div>
      ${btn("ready",icon("repeat")+(local?" Play again":" Rematch"),"mh-gold")}
      ${btn("edit","Change abilities","mh-text")}${btn("menu","Back to Mind Heist","mh-text")}
    </div>`);
  }
  function act(name,el){
    if(name==="audio"){muted=!muted;sound();if(!muted)note(6);return;}
    if(name==="close"){dialog.close();return;}
    if(name==="menu"){menu();return;}
    if(name==="start"){menu();act("solo");return;}
    if(name==="learn"){
      clean();training=true;side=0;local=lesson(performance.now());bot=lessonRival;receive(view(local,side));return;
    }
    if(name==="sites"){screen("sites",selection(save));return;}
    if(name.startsWith("site-")){persist({...save,site:+name.at(-1)});menu();note(5);return;}
    if(name==="gallery"){screen("gallery",gallery(save));return;}
    if(name.startsWith("style-")){
      const style=+name.at(-1);
      if(style<=levelOf(save.xp)){persist({...save,style});body.innerHTML=gallery(save);note(7);}
      return;
    }
    if(name.startsWith("relic-")){
      const id=Number(name.slice(6));
      sheet(pieces[id],inspect(save,id),btn("close","Return to gallery","mh-glass"));return;
    }
    if(name==="share"){void wire.send("exhibit",{gallery:state.shared?null:displayCase(save)});return;}
    if(name==="visit"&&state.guestGallery){sheet("Rival’s gallery",visit(state.guestGallery));return;}
    if(name==="home"){
      if(training){menu();return;}
      if(mode==="menu"){location.hash="#/home";return;}
      if(mode!=="play"){menu();return;}
      sheet("Leave the heist?",`<p>${local?"This solo run will end.":"This closes the room for both thieves."}</p>`,btn("menu","Leave match","mh-gold")+btn("close","Keep playing","mh-text"));return;
    }
    if(name==="help"){
      sheet("How to play",tips,(mode==="menu"?btn("learn","Play tutorial","mh-gold"):"")+btn("close","Got it","mh-text"));return;
    }
    if(name==="solo"||name==="edit"){
      sheet("Choose your tools",kitPanel(kit),name==="solo"?
        `<small>Pick a rival to start</small><div class="mh-levels">${agents.map((a,i)=>btn("level-"+i,`<strong>${a}</strong><span>${["Relaxed","Skilled","Expert"][i]}</span>`,"mh-glass")).join("")}</div>`:
        btn("save","Save abilities","mh-gold"));
      return;
    }
    if(name==="save"){dialog.close();return;}
    if(name.startsWith("pick-")){
      const id=name.slice(5),box=el.closest(".mh-kit"),hint=box.querySelector(".mh-kithint");
      const active=kit.includes(id);
      if(active)kit=kit.filter(k=>k!==id);
      else if(kit.length===2){hint.textContent="Deselect one of your two tools first.";return;}
      else kit.push(id);
      el.setAttribute("aria-pressed",String(!active));
      hint.textContent=kit.length===2?"Ready · "+kit.map(nameOf).join(" + "):"Choose "+(2-kit.length)+" more to play";
      all("[data-mh^=level-],[data-mh=ready],[data-mh=save]").forEach(b=>b.disabled=kit.length!==2||disabled);
      note(kit.length+2);
      return;
    }
    if(name.startsWith("level-")&&kit.length===2){level=+name.at(-1);solo();return;}
    if(name==="invite"||name==="quick"){connect(name==="invite"?"create":"quick");return;}
    if(name==="join"){
      sheet("Join a friend",`<form><input aria-label="Invitation code" placeholder="Room code" required maxlength="6" autocomplete="off" autocapitalize="characters"><button class="mh-gold">Join room</button><p role="status"></p></form>`);
      dialog.querySelector("input").focus();return;
    }
    if(name==="copy"){
      const link=location.origin+"/mind-heist"+location.hash;
      void navigator.clipboard?.writeText(link).then(()=>notify("Invite link copied")).catch(()=>notify("Share the six characters above"));
      if(!navigator.clipboard)notify("Share the six characters above");
      return;
    }
    if(name==="ready"&&!disabled){
      if(local)solo();else void wire.send("ready",{match:state.match,kit});return;
    }
    if(mode!=="play"||waiting)return;
    if(state.players[side].exit){
      const r=state.run;
      if(name.startsWith("stride-")&&r&&!r.done){
        // The whole memory path is already visible to the player. Buffer
        // four fast taps in order, including those made during a round trip.
        // Roof and mask inputs must wait for each new authoritative cue.
        const pending=queue.filter(d=>d.op==="stride").length;
        if((r.route!==1&&pending)||r.step+pending>=4)return;
        el.classList.add("mh-pending");
        send("stride",Number(name.at(-1)),r.step+pending);
      }
      return;
    }
    if(training&&!name.startsWith("route-")&&guide(state)[3]!==name&&!(name.startsWith("key-")&&state.target===4)){
      notify("Follow the gold outline to continue.");return;
    }
    if(state.t<0){
      if(name.startsWith("go-")){
        controls.first=Number(name.at(-1));
        controls.cases.forEach((tile,k)=>tile.classList.toggle("mh-planned",k===controls.first));
        event("First target · "+pieces[state.cases[controls.first].art]);
      }
      return;
    }
    const now=performance.now(),s=state,t=gameTime(now),n=Number(name.at(-1));
    if(name==="escape"&&s.players[side].score){
      sheet("Choose your exit",chooseRoute(s,side,training,!!wire));controls.clock.last=null;return;
    }
    if(name==="bank"||name.startsWith("route-")){
      dialog.close();
      if(local)resume(local,now);
      send(name==="bank"?"exit":"escape",n);return;
    }
    if(name.startsWith("power-")&&s.kit[n]!=="phantom"){
      if(queue.some(d=>d.op==="power"&&d.n===n))return;
      arming=false;send("power",n);note(4);note(7,.075);return;
    }
    if(name.startsWith("power-")||name==="back"&&arming){
      arming=!arming;event("");update();note(3);return;
    }
    if(name==="back"&&s.target>=0){send("back");return;}
    if(name.startsWith("go-")){
      if(!s.cases[n]||s.cases[n].owner>=0)return;
      if(n===s.target){if(arming)event("Pick a different treasure");return;}
      if(arming){arming=false;send("fake",n);update();}
      else send("go",n);
      note(2);note(5,.06,.2);return;
    }
    if(!s.puzzle||queue.some(d=>["go","back","replay"].includes(d.op)))return;
    if(t<s.wait||s.puzzle.kind==="echo"&&playEcho(t))return;
    if(name==="replay"){send("replay");return;}
    if(name.startsWith("key-")){
      if(!reduced&&!el.classList.contains("mh-band"))el.animate([{boxShadow:"inset 0 0 25px #9efcea99"},{boxShadow:"inset 0 0 0 transparent"}],{duration:230});
      const kind=s.puzzle.kind;
      note(n,0,.24,.12);
      if(!muted&&settings.effects){
        const v=settings.effects/100;
        if(kind==="clock")tone(162,.048,0,"triangle",.008,v*.32,89);
        if(kind==="crystal")tone([392,493.88,587.33][n],.32,0,"sine",.015,v*.18);
        if(kind==="mirror")tone(644,.1,0,"sine",0,v*.1,1220);
      }
      send("key",n);
    }
  }
  on(root,"click",e=>{
    const b=e.target.closest("[data-mh]");
    if(!b||b.disabled)return;
    void unlock();act(b.dataset.mh,b);
  });
  on(root,"submit",e=>{
    e.preventDefault();
    const code=e.target.querySelector("input").value.trim().toUpperCase();
    if(validCode(code))connect("join",code);
    else e.target.querySelector("p").textContent="Enter all six characters of the invite.";
  });
  on(window,"keydown",e=>{
    if(mode!=="play"||dialog.open||e.ctrlKey||e.altKey||e.metaKey||e.repeat)return;
    let name={escape:"back",d:"power-"+state.kit.indexOf("phantom"),q:"power-0",w:"power-1","0":"go-9",e:"escape",r:"replay"}[e.key.toLowerCase()];
    if(/^[1-9]$/.test(e.key))name=(state.run?"stride-":arming||state.target<0?"go-":"key-")+(+e.key-1);
    if(!name)return;
    e.preventDefault();void unlock();
    const el=$('[data-mh="'+name+'"]');
    if(el&&!el.disabled||name==="back")act(name,el);
  });
  on(dialog,"close",()=>{if(kit.length!==2){kit=starter.slice();const b=$("[data-mh=ready]");if(b&&!disabled)b.disabled=false;}if(local&&!document.hidden&&!dialog.open)resume(local,performance.now());});
  on(document,"visibilitychange",()=>{
    if(!local||mode!=="play")return;
    if(document.hidden){pause(local);stopAudio();}
    else if(!dialog.open)resume(local,performance.now());
  });
  on(window,"pagehide",e=>{if(!e.persisted)wire?.stop(false);});
  signal.addEventListener("abort",()=>{clean();clearTimeout(toast);clearTimeout(eventTimer);},{once:true});
  sound();
  if(validCode(part)){
    const secret=savedSeat(part,"heist");
    connect(secret?"resume":"join",part,secret);
  }else menu();
}
