import {duelToolbar, invitation} from "../modules/multiplayer-crew.js";
import {settings, esc} from "../modules/data.js";
import {icon} from "../modules/icons.js";
import {channel, savedSeat, validCode} from "../rift/channel.js";
import {actions, roles, start, advance, move} from "./rules.js";
import {button, menu, joinForm, practice, connecting, guide, lobby, play, result, hazards, sectors} from "./views.js";
import {bodyInvite} from "./invite.js";
import {synth} from "./audio.js";
import {createScene as flat} from "./fallback.js";

const time=()=>performance.now();
function put(node,text){if(node.textContent!==text)node.textContent=text}

export function enter(root,part,signal){
  const reduced=settings.motion || matchMedia("(prefers-reduced-motion: reduce)").matches;
  const audio=synth(settings);
  const $=sel=>root.querySelector(sel);
  const on=(node,event,handler)=>node.addEventListener(event,handler,{signal});
  root.innerHTML=`<main class="ob" aria-label="ONE BODY">
    ${duelToolbar("body",button)}
    <div class="ob-main"></div>
    <div class="ob-toast" role="status" hidden></div>
    <dialog class="ob-dialog" aria-labelledby="ob-title"></dialog>
  </main>`;
  const stage=$(".ob"),main=$(".ob-main"),dialog=$("dialog"),toast=$(".ob-toast");
  let wire,room,state,local=false,shared=false,side=0,practiceRole=0,scene,frame,paused,expiry;
  let offset=0,pending,beatKey="",count=0,graphics,prepared,finishing=false;
  const now=()=>paused??(time()+offset);
  const volume=()=> $("[data-ob=sound]").setAttribute("aria-pressed",String(!audio.muted));
  function notify(message){
    clearTimeout(expiry);toast.textContent=message;toast.hidden=!message;
    if(message)expiry=setTimeout(()=>toast.hidden=true,4300);
  }
  function show(screen,html){
    stage.dataset.page=screen;
    put($(".ob-back span"),screen==="menu"?"Arcade":screen==="match"?"Leave":"Back");
    main.innerHTML=html;
    main.scrollTop=0;
  }
  function stop(){
    cancelAnimationFrame(frame);
    scene?.dispose();scene=null;
    wire?.stop();wire=room=state=paused=pending=null;
    local=shared=finishing=false;side=count=offset=0;beatKey="";
    if(dialog.open)dialog.close();
    notify("");
  }
  function home(){
    stop();
    warm();
    if(location.hash!=="#/body")history.replaceState(null,"","#/body");
    show("menu",menu());
  }
  function pause(){
    if(local && stage.dataset.page==="match" && paused==null)paused=time();
  }
  function resume(){
    if(paused==null||!local||dialog.open||document.hidden)return;
    const delta=time()-paused;
    state.since+=delta;state.deadline+=delta;
    if(state.last)state.last.at+=delta;
    paused=null;
  }
  function modal(title,html){
    pause();
    dialog.innerHTML=button("close",icon("close"),"ob-close","Close")+`<h2 id="ob-title">${title}</h2>`+html;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function warm(){
    if(graphics || prepared || !window.WebGL2RenderingContext)return;
    // Compile shaders in the lobby. A slow device can still play from beat
    // one using the illustrated canvas, without waiting for the 3D bundle.
    graphics=import("./scene.js").then(mod=>{
      if(signal.aborted||stage.dataset.page==="match")return;
      const canvas=document.createElement("canvas");
      canvas.style.cssText="position:absolute;visibility:hidden;width:48px;height:48px";
      canvas.setAttribute("aria-hidden","true");
      stage.append(canvas);
      let renderer;
      try{
        if(!canvas.getContext("webgl2",{antialias:true,powerPreference:"low-power"}))return;
        renderer=mod.createScene(canvas,{reduced});
        renderer.draw(null,0,0);
        prepared={canvas,renderer};
      }catch{renderer?.dispose()}
      finally{canvas.remove();canvas.removeAttribute("style")}
    }).catch(()=>{}).finally(()=>graphics=null);
  }
  function offline(role,pair=false){
    home();
    practiceRole=role;local=true;shared=pair;
    warm();
    state=start(time(),1,pair?2:1,role);
    update();
  }
  function connect(action,code,secret){
    stop();
    warm();
    show("link",connecting());
    wire=channel({game:"body",status:notify,end:msg=>{
      if(state?.phase==="end"){
        wire=null;
        const b=$("[data-ob=again]");
        if(b){b.disabled=true;put(b,"Room closed")}
      }else home();
      notify(msg);
    },receive:data=>{
      if(room && room.version===data.version && room.now>=data.now)return;
      // Use the least delayed snapshot to keep timers on the server clock.
      const delta=data.now-time();
      offset=room?Math.max(offset,delta):delta;
      const changed=room?.version!==data.version;
      room=data;side=data.side;state=data.state;
      if(!changed)return;
      if(state.phase==="lobby")show("lobby",lobby(data));
      else update();
    }});
    void wire.open(action,code,secret);
  }
  function launchView(){
    if(dialog.open)dialog.close();
    show("match",play(shared));
    let canvas=$("canvas");
    function fallback(){
      if(!canvas.isConnected || signal.aborted)return;
      scene?.dispose();
      // A WebGL canvas cannot subsequently acquire a 2D context.
      const replacement=canvas.cloneNode(false);
      canvas.replaceWith(replacement);
      scene=flat(replacement,{reduced});
    }
    if(prepared){
      const ready=prepared;
      prepared=null;
      canvas.replaceWith(ready.canvas);
      canvas=ready.canvas;
      scene=ready.renderer;
      if(canvas.getContext("webgl2")?.isContextLost())fallback();
      else canvas.addEventListener("webglcontextlost",fallback,{once:true});
    }else fallback();
    frame=requestAnimationFrame(tick);
  }
  function tick(){
    if(signal.aborted||stage.dataset.page!=="match")return;
    const t=now();
    if(local && !paused && advance(state,t))update();
    if(state.phase==="end"){
      if(!finishing)return;
      if(t-state.since>=1100){
        finishing=false;
        report();
        return;
      }
      scene?.draw(state,t,side);
      frame=requestAnimationFrame(tick);
      return;
    }
    if(!paused){
      const remaining=Math.max(0,(state.deadline-t)/(state.deadline-state.since));
      $(".ob-timer i").style.transform="scaleX("+Math.min(1,remaining)+")";
      if(state.phase==="countdown"){
        const seconds=Math.max(1,Math.ceil((state.deadline-t)/1000));
        if(seconds!==count){
          count=seconds;
          put($(".ob-count b"),String(seconds));audio.count();
        }
      }
      scene?.draw(state,t,side);
    }
    frame=requestAnimationFrame(tick);
  }
  function report(){
    cancelAnimationFrame(frame);
    scene?.dispose();scene=null;
    show("end",result(state,side,local,shared));
    if(!local&&!wire){
      const b=$("[data-ob=again]");
      b.disabled=true;put(b,"Room closed");
    }
    warm();
  }
  function update(){
    const g=state,role=g.players[side].role;
    if(g.phase==="end"){
      if(finishing)return;
      if(stage.dataset.page==="match"){
        if(dialog.open)dialog.close();
        audio.finish(g.won);
        if(!reduced && now()-g.since<1100){
          finishing=true;
          put($(".ob-health b"),g.stability+"%");
          $(".ob-health i").style.transform="scaleX("+g.stability/100+")";
          put($(".ob-score b"),g.score.toLocaleString("en-AU"));
          put($(".ob-score small"),g.combo+" streak");
          $(".ob-timer i").style.transform="scaleX(0)";
          $(".ob-impact").hidden=true;
          for(const b of main.querySelectorAll("[data-ob=pick]"))b.disabled=true;
          for(const title of main.querySelectorAll(".ob-order strong"))put(title,g.won?"Across!":"Mech down");
          return;
        }
      }
      report();
      return;
    }
    finishing=false;
    if(stage.dataset.page!=="match")launchView();
    const countdown=g.phase==="countdown";
    const key=[g.match,g.phase,g.beat].join("-");
    if(key!==beatKey){
      beatKey=key;pending=null;
      if(!countdown)audio.step(g.last?.damage,g.combo);
      put($(".ob-health b"),g.stability+"%");
      $(".ob-health").classList.toggle("ob-low",g.stability<=32);
      $(".ob-health i").style.transform="scaleX("+g.stability/100+")";
      put($(".ob-sector b"),sectors[g.sector]);
      put($(".ob-sector small"),"Beat "+(g.beat+1)+" / "+g.total);
      put($(".ob-score b"),g.score.toLocaleString("en-AU"));
      put($(".ob-score small"),g.combo+" streak");
      $(".ob-count").hidden=!countdown;
      put($(".ob-count small"),shared?"Two pilots · one screen":"You pilot the "+roles[role].toLowerCase());
      put($(".ob-count span"),shared?"P1 · Left controls    /    P2 · Right controls":actions[role].map((label,i)=>hazards[role][i]+" → "+label).join("  /  "));
      const prev=g.last;
      const feedback=$(".ob-impact");
      const missed=prev && prev.cue[role]!==null && prev.cue[role]!==prev.picks[role];
      feedback.className="ob-impact"+(prev?.damage?" ob-hit":"");
      put(feedback,!prev?"":prev.perfect?g.combo+" in sync":missed?"Miss · −"+prev.damage:prev.saves?"Braced · −"+prev.damage:"Team −"+prev.damage);
      feedback.hidden=!prev;
    }
    const panels=$(".ob-crew").children;
    for(const p of g.players){
      const r=p.role,box=panels[r],locked=g.picks[r]!=null;
      box.dataset.self=String(role===r);
      box.dataset.lock=String(locked);
      const name=role===r&&!shared?"You":p.bot?"Bot":"P"+(g.players.indexOf(p)+1);
      const status=locked?g.picks[r]===2?"Brace":"Set":g.cue[r]==null?"":"Act";
      put(box.querySelector("small"),name+(status?" · "+status:""));
    }
    const pads=$(".ob-deck").children;
    updateControls(pads[0],side,countdown);
    if(shared)updateControls(pads[1],1,countdown);
  }
  function updateControls(pad,player,countdown){
    const g=state,role=g.players[player].role,cue=g.cue[role],assist=cue===null;
    const chosen=g.picks[role]??pending?.choice;
    const sent=chosen!=null,correct=chosen===(cue??2);
    const hint=countdown?"Watch the cue":assist?"Rest beat":hazards[role][cue];
    put(pad.querySelector("small"),(shared?"P"+(player+1)+" · ":"")+roles[role]+(countdown||assist||g.sector!==0||shared?"":"  /  "+hint));
    const prompt=countdown?"Get ready":sent?
      (pending&&g.picks[role]==null?"Sending…":correct?assist?"Braced":"Locked in":"Needed "+actions[role][cue]):
      assist?shared?"Cover crew":"Cover your crew":g.sector===0?actions[role][cue]:hazards[role][cue];
    put(pad.querySelector("strong"),prompt);
    for(const b of pad.querySelector(".ob-keys").children){
      const i=Number(b.dataset.choice);
      b.hidden=countdown?i===2:(i===2)!==assist;
      b.disabled=countdown||sent;
      b.dataset.result=sent && i===chosen?(correct?"hit":"miss"):!countdown&&g.sector===0&&cue===i?"hint":"";
      put(b.querySelector("span"),i===2?"Brace":actions[role][i]);
    }
  }
  async function pick(choice,player=side){
    if(state?.phase!=="play"||pending||paused||dialog.open)return;
    const g=state,role=g.players[player].role,expected=g.cue[role]??2;
    if(g.picks[role]!=null||(choice===2)!==(expected===2)||now()>=g.deadline)return;
    audio.unlock();
    const data={match:g.match,beat:g.beat,choice};
    if(local){
      if(move(g,player,data,now())){audio.input(choice===expected);update()}
    }else if(wire){
      pending=data;update();
      const ack=await wire.send("move",data);
      if(pending!==data)return;
      pending=null;
      if(ack?.state?.picks[role]===choice)audio.input(choice===expected);
      if(state?.phase==="play")update();
    }
  }
  function back(){
    if(stage.dataset.page==="menu")location.hash="#/multiplayer";
    else if(stage.dataset.page==="match")modal("Leave the bridge?",
      `<p>${local?"This run will end.":"A bot will take your place. Your crew can keep going."}</p>`+
      button("close","Keep playing","ob-primary")+button("leave","Leave","ob-link"));
    else home();
  }
  on(main,"pointerdown",e=>{
    const b=e.target.closest("[data-ob=pick]");
    if(b&&!b.disabled&&e.pointerType==="touch"){
      e.preventDefault();
      void pick(Number(b.dataset.choice),shared?Number(b.dataset.player):side);
    }
  });
  on(root,"click",async e=>{
    const b=e.target.closest("[data-ob]");
    if(!b||b.disabled)return;
    const key=b.dataset.ob;
    audio.unlock();
    if(/^solo[0-3]$/.test(key))return offline(Number(key.at(-1)));
    switch(key){
      case "back":return back();
      case "close":dialog.close();return;
      case "menu":case "leave":return home();
      case "help":return modal("How to play",guide(!!wire&&stage.dataset.page==="match",shared));
      case "sound":audio.toggle();volume();return;
      case "two":
        warm();
        return modal("Two on one screen",`<p>Share your screen. Player 1 takes the left controls, player 2 takes the right. Match your own cue. Tap Brace when your partner steps.</p>
          <p>On a keyboard, use <b>A / D</b> and <b>J / L</b> to move. Brace with <b>S</b> and <b>K</b>.</p>
          ${button("pair","Start together","ob-primary")}`);
      case "pair":return offline(0,true);
      case "practice":
        if(wire)home();
        warm();return modal("Practice",practice());
      case "create":case "quick":return connect(key);
      case "code":show("join",joinForm());$("#ob-code").focus();return;
      case "start":return wire?.send("start");
      case "copy":{
        const link=bodyInvite(location.origin,room.code);
        try{await navigator.clipboard.writeText(link);notify("Invite link copied")}
        catch{
          if(!signal.aborted&&state?.phase==="lobby"){
            modal("Share the link",`<input aria-label="Invitation" value="${esc(link)}" readonly>`);
            $("dialog input").select();
          }
        }
        return;
      }
      case "pick":if(e.pointerType==="touch")return;return pick(Number(b.dataset.choice),shared?Number(b.dataset.player):side);
      case "again":return local?offline(shared?(practiceRole+1)%4:practiceRole,shared):wire?.send("again",{match:state.match});
    }
  });
  on(main,"submit",e=>{
    e.preventDefault();
    const path=invitation("body",$("#ob-code").value);
    if(!path?.startsWith("#/body/")){
      put($("#ob-error"),"Enter six characters or a ONE BODY invite.");
      return;
    }
    connect("join",path.split("/")[2]);
  });
  on(window,"keydown",e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||dialog.open||stage.dataset.page!=="match")return;
    const code="adsjlk".indexOf(e.key.toLowerCase());
    const choice=shared?(code<0?undefined:code%3):{"1":0,"2":1," ":2}[e.key];
    if(e.key==="Escape")return back();
    if(choice===undefined||e.target.closest?.(".duel-toolbar")&&e.key===" ")return;
    e.preventDefault();
    if(!e.repeat)void pick(choice,shared?Math.floor(code/3):side);
  });
  on(dialog,"close",resume);
  on(document,"visibilitychange",()=>{if(document.hidden)pause();else resume()});
  on(window,"pagehide",()=>wire?.stop(false));
  signal.addEventListener("abort",()=>{stop();prepared?.renderer.dispose();audio.dispose()},{once:true});
  volume();
  warm();
  const code=part?.toUpperCase();
  if(!validCode(code))home();
  else{
    const secret=savedSeat(code,"body");
    if(secret)connect("resume",code,secret);
    else show("join",joinForm(code));
  }
}
