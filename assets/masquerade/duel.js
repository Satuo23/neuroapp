import {icon} from "../modules/icons.js";
import {settings,esc} from "../modules/data.js";
import {tone,stopAudio,unlock} from "../modules/sound.js";
import {channel,savedSeat,validCode} from "../rift/channel.js";
import {match,ready,pause,resume,advance,command,view,places,names,acts,actAt,unlockAt} from "./rules.js";
import {roomScene,trace} from "./scene.js";
import {portrait} from "./figures.js";

const button=(op,html,cls="",label="")=>`<button type="button" class="${cls}" data-mq="${op}" ${label?'aria-label="'+label+'"':""}>${html}</button>`;
const crest=`<svg class="mq-seal" viewBox="0 0 112 58" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
  <defs><g id="mq-half"><path d="M56 49C45 31 25 56 14 21Q5 14 5 7Q14 16 28 14Q40 13 56 26M56 43C48 29 30 49 18 21Q39 14 56 31"/>
  <path d="M46 32Q36 23 25 25Q32 35 46 32Z" fill="currentColor"/><path d="M36 11Q52 12 56 21M10 23Q21 48 42 43M25 8L29 5L33 8L29 11Z"/></g></defs>
  <use href="#mq-half"/><use href="#mq-half" transform="translate(112) scale(-1 1)"/><path d="M56 2L60 10L56 17L52 10Z M56 25V47M53 52L56 56L59 52"/>
</svg>`;
const emblems=[
  '<circle cx="12" cy="13" r="8"/><path d="M12 8v5l4 2M9 2h6M12 2v3"/>',
  '<path d="M18 4a8 8 0 1 0 2 12Q9 17 13 3M3 21h18M17 8h5m-2.5-2.5v5"/>',
  '<rect x="4" y="3" width="16" height="18" rx="1"/><circle cx="12" cy="10" r="3"/><path d="M7 18q5-9 10 0"/>',
  '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 6 9 7 9-7M3 18l6-6m6 0 6 6"/>',
  '<path d="M4 21Q7 6 21 3Q21 16 9 17m-5 4L16 8M7 21h13M15 13l5-1"/>',
  '<path d="M8 17V6l12-3v12M8 9l12-3"/><ellipse cx="5" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="16" rx="3" ry="2.5"/>',
  '<path d="M10 21H4V3h9v5m-4 5h13l-5-5m5 5-5 5"/>'
];
const emblem=i=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${emblems[i]}</svg>`;
const instructions=`<ol class="mq-steps">
  <li><b>Find your mask</b>Follow the turquoise crown. Tap to walk or choose Mingle to join the guests. Idle masks mingle on their own.</li>
  <li><b>Steal three secrets</b>Tap a gold order to walk there. Stay until the seal fills. Each secret leaves a clue for your rival. Finish all three and slip out at the gate.</li>
  <li><b>Or expose your rival</b>Compare witness portraits. Tap a guest and hold Reveal to accuse. One wrong guess costs you the ball.</li>
  </ol><p class="mq-note">After 90 seconds, the most secrets win. Equal scores draw.</p>`;
const fmt=t=>String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0");
const soundtrack=[
  [146.83,220,349,440],[130.81,196,329,392],[116.54,174,293,349],[110,164,277,329],
  [146.83,220,349,523],[98,196,293,466],[110,164,277,440],[146.83,220,293,349]
];
export function enter(root,part,signal){
  const reduced=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  let local,net,s,room,side=0,shown="",stage,selected=-1,hold,animation,toastTimer,ending=0;
  let muted=!Number(settings.volume),beat=-1,previous,loading=false,closed=false;
  const $=sel=>root.querySelector(sel);
  root.innerHTML=`<main class="mq" aria-label="Masquerade">
    <div class="mq-dust" aria-hidden="true">${Array.from({length:23},(_,i)=>`<i style="left:${i*71%100}%;animation-delay:-${i*2.71}s"></i>`).join("")}</div>
    <header class="mq-nav">${button("exit",icon("back",17)+"<span>Arcade</span>","mq-back")}
      <div class="mq-brand">${crest}<span>NeuroForge</span></div>
      <div>${button("help",icon("info",20),"mq-round","How to play")}${button("audio",icon("volume",19),"mq-round","Toggle sound")}</div>
    </header>
    <div class="mq-content"></div>
    <dialog class="mq-sheet"></dialog>
    <div class="mq-toast" role="status" hidden></div>
    <div class="mq-status" role="status" hidden></div>
  </main>`;
  const shell=$(".mq"),content=$(".mq-content"),dialog=$("dialog");
  const listen=(el,event,fn)=>el.addEventListener(event,fn,{signal});
  function toast(message){
    const el=$(".mq-toast");
    clearTimeout(toastTimer);el.hidden=false;el.textContent=message;
    toastTimer=setTimeout(()=>el.hidden=true,2600);
  }
  function status(message){
    const el=$(".mq-status");
    el.hidden=!message;el.textContent=message;
  }
  function audio(){
    const b=$('[data-mq="audio"]');
    b.setAttribute("aria-pressed",String(!muted));
    b.classList.toggle("mq-muted",muted);
    if(muted)stopAudio();
  }
  function chord(notes){
    if(!muted&&settings.effects)notes.forEach((n,i)=>tone(n,.2+i*.08,0,"sine",.115*i,.22*settings.effects/100));
  }
  function music(t){
    const b=Math.floor(t/.52);
    if(b===beat||b<0||muted||!settings.music||document.hidden)return;
    beat=b;
    const notes=soundtrack[Math.floor(b/3)%8],gain=settings.music/100;
    if(b%3===0)tone(notes[0],.91,-.22,"triangle",0,gain*.18);
    if(actAt(t)===1)return;
    const k=b%3;
    tone(notes[k===0?3:k],.32,.24,"sine",0,gain*(k?.1:.16));
    if(k)tone(notes[3],.23,-.1,"sine",.025,gain*.06);
  }
  function sheet(title,html){
    dialog.innerHTML=`${button("close",icon("close"),"mq-round","Close")}<small>Masquerade</small><h2>${title}</h2>${html}`;
    if(!dialog.open)dialog.showModal();
    if(local&&s?.phase==="play")pause(local);
    release();
  }
  listen(dialog,"close",()=>{
    if(local&&s?.phase==="play"&&!document.hidden)resume(local,performance.now());
  });
  function screen(key,html){
    shown=key;
    shell.dataset.screen=key.split("-")[0];
    content.innerHTML=html;
    window.scrollTo(0,0);
  }
  function menu(message){
    if(dialog.open)dialog.close();
    net?.stop();net=room=local=stage=s=previous=null;closed=false;loading=false;
    stopAudio();release();status("");side=0;beat=-1;
    if(location.hash!=="#/masquerade")history.replaceState(null,"","#/masquerade");
    screen("menu",`<div class="mq-cover">
      <div class="mq-kicker">Venice &nbsp;·&nbsp; The midnight ball</div>
      <h1>Masquerade</h1>
      <p>Twenty-four masks. One rival.<br>Unmask them before they find you.</p>
      <div class="mq-options">
        ${button("solo",icon("play",17)+" Play solo","mq-gold")}
        ${button("create",icon("user",17)+" Invite a friend","mq-outline")}
        <div>${button("quick","Find a rival","mq-link")}<i></i>${button("join-form","Enter room code","mq-link")}</div>
      </div>
      <div class="mq-meta">${icon("clock",16)} 90 seconds <i></i> Social deduction</div>
    </div>`);
    if(message)toast(message);
  }
  function brief(){
    const connected=room?.count===2;
    const waiting=room&&!connected;
    const invitation=waiting&&!room.public;
    const title=local?"Your secret orders":invitation?"Invite a friend":waiting?"Finding a rival…":"Your rival is here";
    screen("brief",`<div class="mq-paper">
      <small>Palazzo Veneziano &nbsp; · &nbsp; ${local?"Solo":room.public?"Open match":"Private room"}</small>
      <h2>${title}</h2>
      ${invitation?`<div class="mq-invite"><b>${room.code}</b>${button("copy","Copy invite link","mq-outline")}</div>`:""}
      ${waiting?'<p class="mq-wait">Waiting for another player…</p>':""}
      ${instructions}
      ${waiting?button("menu","Cancel","mq-outline"):button("ready","Enter the ball "+icon("arrow"),"mq-gold")}
    </div>`);
  }
  function open(action,code,secret){
    if(loading)return;
    loading=true;
    screen("connecting",`<div class="mq-paper"><h2>Opening the doors…</h2>${button("menu","Cancel","mq-outline")}</div>`);
    net=channel({game:"masquerade",status,receive(data){
      loading=false;room=data;side=room.side;
      status(room.away>=0?"Ball paused · waiting for reconnection":"");
      update(data.state);
    },end(message){
      if(s?.phase==="end"){
        closed=true;status("");
        const again=$('[data-mq="ready"]');again.disabled=true;again.textContent="Room closed";
        toast(message);
      }else menu(message);
    }});
    void net.open(action,code,secret);
  }
  function move(d){
    if(s?.phase!=="play"||s.t<0||room?.away>=0)return;
    if(local){
      command(local,0,d);
      update(view(local,0));
    }else void net.send("move",{match:s.match,...d});
  }
  function ball(){
    selected=-1;beat=-1;
    screen("ball-"+s.match,`<div class="mq-match">
      <div class="mq-hud"><div><small>Masquerade</small><h2 class="mq-act"></h2></div>
        <span class="mq-guests"></span><time></time><div class="mq-clock"></div>
      </div>
      <div class="mq-floor">
        <canvas class="mq-scene" aria-label="Ballroom. Tap the floor to walk or tap a mask to inspect." tabindex="0"></canvas>
        ${places.map(([name,,x,y,left,top],i)=>`<button class="mq-medal" title="${name}" aria-label="Walk to ${name}" data-mq="place" data-index="${i}" style="left:${left/10}%;top:${top/8}%">${emblem(i)}</button>`).join("")}
        <div class="mq-countdown"></div>
      </div>
      <div class="mq-panel">
        <div class="mq-person"><canvas class="mq-face"></canvas>
          <div><small>Your mask</small><h3>${names[s.me]}</h3></div>
          ${button("mingle","Mingle","mq-outline")}
        </div>
        <div class="mq-orders"><small>Secret orders <span>0 / 3</span></small>
          ${[...s.jobs,6].map((id,i)=>`<button data-mq="place" class="mq-job" data-index="${id}">
            ${emblem(id)}<span>${places[id][1]}</span><b></b></button>`).join("")}
        </div>
        <div class="mq-whisper" role="status"></div>
        <div class="mq-inspector"></div>
      </div>
    </div>`);
    stage=roomScene($(".mq-scene"),reduced);
    portrait($(".mq-face"),s.me);
    inspect(-1);
  }
  function inspect(i){
    release();selected=i;
    const el=$(".mq-inspector");
    const nav=`${button("prev",icon("back",16),"mq-round","Previous guest")}${button("next",icon("arrow",16),"mq-round","Next guest")}`;
    el.innerHTML=i<0?`<div class="mq-suspect"><div><small>Suspect</small><p>Tap a guest to inspect</p></div>${nav}</div>`:
      `<div class="mq-suspect"><canvas class="mq-face"></canvas><div><small>Suspect</small><h3>${names[i]}</h3></div>
        ${nav}${button("clear",icon("close",16),"mq-round","Clear suspect")}</div>
        ${button("expose","Hold to reveal · one chance","mq-risk")}`;
    if(i>=0)portrait(el.querySelector("canvas"),i);
  }
  function cycle(delta){
    const ids=s.crowd.map((p,i)=>p&&i!==s.me?i:-1).filter(i=>i>=0);
    const n=selected<0?(delta>0?-1:0):ids.indexOf(selected);
    inspect(ids[(n+delta+ids.length)%ids.length]);
  }

  function hud(){
    stage.ingest(s);
    if(selected>=0&&!s.crowd[selected]){inspect(-1);toast("Your suspect has left the ball.");}
    const t=Math.max(0,s.t),act=actAt(t),remaining=Math.ceil(90-t);
    const count=$(".mq-countdown");
    count.hidden=s.t>=0;
    if(s.t<0)count.innerHTML=`<small>You are ${names[s.me]}</small><strong>${Math.ceil(-s.t)}</strong>Follow the turquoise crown`;
    $(".mq-act").textContent=acts[act][1];
    $(".mq-guests").textContent=s.crowd.filter(Boolean).length+" masks";
    $("time").textContent=fmt(remaining);
    $(".mq-clock").style.width=100-t/90*100+"%";
    $(".mq-hud").classList.toggle("mq-late",remaining<=15);
    if(previous?.phase==="play"){
      if(previous.count<s.count){toast(s.count===3?"Secrets secured · escape through the gate":"Secret "+s.count+" secured");chord([523,659,784]);}
      if(previous.clues.length<s.clues.length)chord([392,294]);
      if(act>0&&previous.t<acts[act][0]){toast(acts[act][2]);chord([220,330,440]);}
    }
    const clue=s.clues.at(-1);
    const line=clue?`${places[clue.id][0]} · ${Math.floor(t-clue.time)+3}s ago`:"Watch for your rival’s first move.";
    const tip=$(".mq-whisper");
    if(tip.dataset.clues!==String(s.clues.length)){
      tip.dataset.clues=s.clues.length;
      tip.innerHTML=`<div><small>${clue?"Rival spotted":"Whispers"}</small><p></p></div>
        ${clue?button("clues","Clues · "+s.clues.length,"mq-outline"):""}`;
    }
    tip.querySelector("p").textContent=line;
    $(".mq-orders small span").textContent=s.count+" / 3";
    const id=s.jobs[s.count]??6;
    const wait=Math.ceil((unlockAt[s.count]||0)-t);
    root.querySelectorAll(".mq-medal").forEach((b,j)=>{
      b.classList.toggle("mq-active",id===j&&wait<=0);
      b.classList.toggle("mq-sighting",clue?.id===j&&t-clue.time<6);
    });
    root.querySelectorAll(".mq-job").forEach((b,j)=>{
      const done=j<s.count,active=j===s.count;
      b.hidden=j===3?s.count<3:s.count===3;
      b.disabled=!active||wait>0;
      b.classList.toggle("mq-done",done);
      b.classList.toggle("mq-active",active&&wait<=0);
      const label=done?icon("check",17):!active?icon("lock",14):wait>0?wait+"s":s.progress?Math.ceil(s.progress*100)+"%":icon("arrow",16);
      b.querySelector("b").innerHTML=label;
      b.style.setProperty("--fill",active?s.progress*100+"%":"0%");
    });
  }
  function reveal(){
    release();stage=null;
    if(dialog.open)dialog.close();
    const {result:r}=s,other=1-side,opponent=r.players[other];
    const won=r.winner===side;
    const title=r.winner<0?"A perfect draw":r.reason==="escape"?(won?"You escaped":"They escaped"):
      r.reason==="time"?(won?"You won the night":"Outplayed"):
      r.target===r.players[1-r.accuser]?(won?"Unmasked":"Cover blown"):(won?"You fooled them":"Wrong mask");
    const line=r.reason==="expose"?
      (r.accuser===side?"You accused ":"Your rival accused ")+names[r.target]+(r.target===r.players[1-r.accuser]?". The mask fell.":", an innocent guest."):
      r.reason==="time"?"The final bell rang. Secrets decide the night.":"Three secrets passed through the palace gate.";
    screen("end-"+s.match,`<div class="mq-final">
      <section><small>${r.winner<0?"Draw":won?"Victory":"Defeat"} &nbsp; · &nbsp; ${fmt(Math.floor(s.t))}</small>
        <h2>${title}</h2><p>${line}</p>
        <div class="mq-pair">${[side,other].map((j,k)=>`<div><canvas class="mq-face"></canvas>
          <small>${k?"Rival":"You"}</small><h3>${names[r.players[j]]}</h3>
          <p>${r.counts[j]} / 3 secrets</p></div>`).join("")}</div>
        ${button("ready",local?"Play again":"Rematch","mq-gold")}
        ${button("menu","Back to the invitation","mq-link")}
      </section>
      <div><div class="mq-map"><canvas width="1000" height="800" aria-label="The routes of both players"></canvas></div>
        <div class="mq-recap"><div><small>Paths crossed</small><h3>${r.passes} ${r.passes===1?"time":"times"}</h3></div>
        ${button("replay",icon("repeat")+" Replay paths","mq-outline")}</div></div>
    </div>`);
    portrait($(".mq-face"),s.me);portrait($(".mq-pair div:last-child canvas"),opponent);
    ending=performance.now();
    trace($(".mq-map canvas"),r,side,reduced?1:0);
    chord(won?[293,369,440,587,880]:[440,392,330,293]);
  }
  function update(next){
    previous=s;s=next;
    if(s.phase==="play"){
      if(previous?.phase==="play"&&s.match===previous.match&&s.t<previous.t){
        s=previous;
        return;
      }
      if(shown!=="ball-"+s.match){
        if(dialog.open)dialog.close();
        ball();
      }
      hud();return;
    }
    if(s.phase==="end"){
      if(shown!=="end-"+s.match)reveal();
    }else if(shown!=="brief"||room?.count===2&&$(".mq-wait"))brief();
    const btn=$('[data-mq="ready"]');
    if(btn&&s.ready[side]){
      btn.disabled=true;btn.textContent="Waiting for your rival…";
    }
  }
  function release(){
    if(hold)hold.button.style.removeProperty("--fill");
    hold=null;
  }
  function accuse(btn){
    if(hold||selected<0||s.t<0||s.phase!=="play"||room?.away>=0||dialog.open)return;
    hold={id:selected,at:performance.now(),button:btn};
  }
  function frame(now){
    if(signal.aborted)return;
    if(!document.hidden){
      if(local&&advance(local,now))update(view(local,0));
      if(stage){
        stage.draw(now,selected);
        if(!local?.paused&&!(room?.away>=0))music(s.t);
      }
      if(hold){
        const done=(now-hold.at)/1100;
        hold.button.style.setProperty("--fill",Math.min(1,done)*100+"%");
        if(done>=1){
          const id=hold.id;release();
          move({kind:"expose",id});
        }
      }
      if(s?.phase==="end"&&ending){
        const progress=reduced?1:Math.min(1,(now-ending)/6200);
        trace($(".mq-map canvas"),s.result,side,progress);
        if(progress===1)ending=0;
      }
    }
    animation=requestAnimationFrame(frame);
  }
  function witnesses(){
    sheet("Witness accounts",`<p>Your rival appears in every group. Look for the same mask twice. Tap a portrait to track a suspect.</p>
      ${s.clues.map(({masks,id,time})=>`<div class="mq-account">
        <small>${places[id][0]} &nbsp; · &nbsp; ${fmt(Math.floor(time-3))} into the ball</small>
        <div>${masks.map(i=>`<button data-mq="suspect" data-index="${i}" ${s.crowd[i]?"":"disabled"}>
          <canvas class="mq-face"></canvas>${s.crowd[i]?names[i]:"Left"}</button>`).join("")}</div></div>`).join("")}
      ${room?'<p class="mq-note">The online clock keeps running.</p>':""}${button("close","Return to the ball","mq-outline")}`);
    for(const b of dialog.querySelectorAll("[data-index]"))portrait(b.querySelector("canvas"),Number(b.dataset.index));
  }
  function showHelp(){
    sheet("How to play",instructions+`<p class="mq-note">Arrow keys move. Use 1–3 for orders and 4 for the gate. M mingles, Q and E browse masks. Hold Space to accuse.</p>
      ${room&&s?.phase==="play"?'<p class="mq-note">The online clock keeps running.</p>':""}${button("close","Got it","mq-gold")}`);
  }
  listen(root,"click",async e=>{
    const btn=e.target.closest("[data-mq]");
    if(!btn)return;
    const op=btn.dataset.mq;
    if(!muted)void unlock();
    if(op==="audio"){muted=!muted;if(!muted)void unlock();audio();chord([440,660]);}
    if(op==="exit"){
      if(shown==="menu")location.hash="#/home";
      else if(s?.phase==="play")sheet("Leave the ball?",`<p>This ends the match for both masks.</p>${button("close","Keep playing","mq-gold")}${button("leave","Leave match","mq-link")}`);
      else menu();
    }
    if(op==="close")dialog.close();
    if(op==="leave"){dialog.close();menu();}
    if(op==="help")showHelp();
    if(op==="menu")menu();
    if(op==="solo"){
      local=match({solo:true});update(view(local,0));chord([220,330,440]);
    }
    if(op==="ready"&&!closed){
      if(local){ready(local,0,performance.now());update(view(local,0));}
      else void net.send("ready",{match:s.match});
    }
    if(op==="quick"||op==="create")open(op);
    if(op==="join-form"){
      sheet("Enter room code",`<form><input aria-label="Six-character room code" autocomplete="off" autocapitalize="characters" maxlength="6" placeholder="ABC234" required><button class="mq-gold">Join the ball</button></form>`);
      $("input").focus();
    }
    if(op==="copy"){
      const link=location.href.split("#")[0]+"#/masquerade/"+room.code;
      try{await navigator.clipboard.writeText(link);if(!signal.aborted)toast("Invitation copied");}
      catch{if(!signal.aborted)sheet("Share this link",`<input readonly aria-label="Invitation link" value="${esc(link)}">`);}
    }
    if(op==="place"){
      const id=Number(btn.dataset.index);
      stage.point(places[id][2],places[id][3]);move({kind:"visit",id});
    }
    if(op==="clear")inspect(-1);
    if(op==="clues")witnesses();
    if(op==="suspect"){
      dialog.close();
      const id=Number(btn.dataset.index);
      if(s.crowd[id])inspect(id);
      else toast("This guest has already left.");
    }
    if(op==="prev"||op==="next"){cycle(op==="prev"?-1:1);$('[data-mq="'+op+'"]').focus({preventScroll:true});}
    if(op==="mingle"){move({kind:"mingle"});toast("Mingling · tap the floor to take over");}
    if(op==="replay")ending=performance.now();
  });
  listen(root,"submit",e=>{
    e.preventDefault();
    const code=$("input").value.trim().toUpperCase();
    if(!validCode(code)){
      const input=$("input");
      input.setCustomValidity("Check your six-character code.");
      input.reportValidity();input.oninput=()=>input.setCustomValidity("");return;
    }
    dialog.close();open("join",code);
  });
  listen(root,"pointerdown",e=>{
    if(e.button!==0||!e.isPrimary||!stage)return;
    const btn=e.target.closest('[data-mq="expose"]');
    if(btn){btn.setPointerCapture(e.pointerId);accuse(btn);return;}
    if(!e.target.matches(".mq-scene")||s.t<0)return;
    const bounds=e.target.getBoundingClientRect();
    const x=(e.clientX-bounds.left)/bounds.width*1000,y=(e.clientY-bounds.top)/bounds.height*800;
    const nearby=stage.pick(x,y);
    if(nearby.length){
      inspect(nearby[(nearby.indexOf(selected)+1)%nearby.length]);
    }else{
      stage.point(x,y);move({kind:"walk",x,y});
    }
  });
  listen(root,"contextmenu",e=>{if(e.target.closest(".mq-risk,.mq-floor"))e.preventDefault();});
  for(const event of ["blur","pointerup","pointercancel","lostpointercapture"])listen(window,event,release);
  listen(window,"keydown",e=>{
    if(!stage||dialog.open||s.t<0||e.altKey||e.metaKey||e.ctrlKey)return;
    const key=e.key.toLowerCase();
    if((key===" "&&selected>=0)||(key==="enter"&&e.target.matches(".mq-risk"))){
      e.preventDefault();if(!e.repeat)accuse($(".mq-risk"));return;
    }
    if(e.repeat)return;
    if(key==="escape")inspect(-1);
    if(["q","e"].includes(key))cycle(key==="e"?1:-1);
    if(key==="m")move({kind:"mingle"});
    if(["1","2","3","4"].includes(key))move({kind:"visit",id:s.jobs[Number(key)-1]??6});
    const vec={arrowleft:[-100,0],arrowright:[100,0],arrowup:[0,-85],arrowdown:[0,85]}[key];
    if(vec){
      e.preventDefault();
      const [x,y]=s.crowd[s.me];move({kind:"walk",x:x+vec[0],y:y+vec[1]});
    }
  });
  listen(window,"keyup",e=>{if(e.key===" "||e.key==="Enter")release();});
  listen(document,"visibilitychange",()=>{
    release();
    if(local&&s.phase==="play"){
      if(document.hidden)pause(local);
      else if(!dialog.open)resume(local,performance.now());
    }
  });
  signal.addEventListener("abort",()=>{
    cancelAnimationFrame(animation);stopAudio();clearTimeout(toastTimer);
    net?.stop();release();
  },{once:true});
  audio();
  if(part&&validCode(part)){
    const secret=savedSeat(part,"masquerade");open(secret?"resume":"join",part,secret);
  }else menu(part?"That invitation code is invalid.":"");
  animation=requestAnimationFrame(frame);
}
