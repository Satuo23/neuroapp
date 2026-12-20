import {duelToolbar,invitation} from "../modules/multiplayer-rooms.js";
import {settings} from "../modules/data.js";
import {icon} from "../modules/icons.js";
import {channel,savedSeat,validCode} from "../rift/channel.js";
import {button,menu,modeText,lobby,guide,joinForm,preview,results,arena} from "./views.js";
import {start,sprint,player,advance,move,view,center,steering,half,clamp,count,raceOrder} from "./rules.js";
import {worldId,laneAt,pathColor} from "./circuit.js";
import {makeGhost,ghostPanel} from "./ghost-pad.js";
import {photoFinish} from "./photo.js";
import {makePad} from "./pad.js";
import {makeRace as flat} from "./fallback.js";
import {audio} from "./sound.js";
import {drawInvite} from "./invite.js";

const now=()=>performance.now();
function put(el,text){if(el.textContent!==text)el.textContent=text}
export function enter(root,part,signal){
  const reduced=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sound=audio();
  const $=sel=>root.querySelector(sel);
  const on=(el,name,fn)=>el.addEventListener(name,fn,{signal});
  root.innerHTML=`<main class="dd" aria-label="DRAW OR DIE!">
    ${duelToolbar("draw",button)}
    <div class="dd-main"></div>
    <div class="dd-toast" role="status" hidden></div>
    <dialog class="dd-modal" aria-labelledby="dd-label"></dialog></main>`;
  const stage=$(".dd"),body=$(".dd-main"),dialog=$(".dd-modal"),toast=$(".dd-toast");
  const sceneModule=window.WebGLRenderingContext?import("./race.js").catch(()=>null):null;
  const sky=new Image();sky.src="./assets/draw/sky.webp";
  let world="tokyo",splitting=false,sliding=false,slideTouch,steerTouch,fastMode=false,boostUntil=0,lastDriveSeq=0;
  let state,room,wire,local,paused,received,clock,seq=0,side=0,size=2,soloSize=2;
  let ui,key="",raf,timeout,match=0,software=false,drawSign=1;
  let held=0,aim=null,drag,position=0,lastFrame,lastDrive=-Infinity,lastTarget;
  function volume(){
    $("[data-dd=sound]").setAttribute("aria-pressed",String(!sound.muted));
  }
  function notify(msg){
    toast.hidden=!msg;toast.textContent=msg;
    clearTimeout(timeout);
    if(msg)timeout=setTimeout(()=>toast.hidden=true,3600);
  }
  function resetInput(){
    held=0;aim=drag=null;steerTouch=slideTouch=null;splitting=sliding=false;lastDrive=-Infinity;lastTarget=null;boostUntil=lastDriveSeq=0;
  }
  function dispose(){
    const old=ui;
    ui=null;key="";
    old?.renderer?.dispose();
    resetInput();
  }
  function clean(){
    cancelAnimationFrame(raf);raf=null;clearTimeout(timeout);toast.hidden=true;
    dispose();wire?.stop();sound.stop();
    wire=state=room=local=paused=null;side=seq=0;
    if(dialog.open)dialog.close();
  }
  function show(phase,html){
    stage.dataset.phase=phase;
    $(".dd-back span").textContent=phase==="menu"?"Arcade":"Leave";
    body.innerHTML=html;body.scrollTop=0;
  }
  function home(){
    clean();
    if(location.hash!=="#/draw")history.replaceState(null,"","#/draw");
    show("menu",menu(soloSize,fastMode,world));
  }
  function pause(){
    sound.stop();
    if(local&&!paused)paused=now();
  }
  function resume(){
    if(!paused||!local||dialog.open||document.hidden)return;
    const t=now(),delta=t-paused;
    for(const field of ["since","deadline","wake","last"])local[field]+=delta;
    paused=null;lastFrame=t;
    receive(view(local,side),t);
  }
  function modal(label,html){
    letGo();pause();
    dialog.innerHTML=`${button("close",icon("close",19),"dd-close","Close")}<h2 id="dd-label">${label}</h2>${html}`;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function solo(fast=false){
    clean();
    const time=now();local=fast?sprint(soloSize,time,++match,[player(0)],world):start([player(0)],soloSize,time,++match,world);
    receive(view(local,0),time);
  }
  function connect(action,code,secret){
    clean();size=2;
    show("lobby",`<section class="dd-panel"><h2>Connecting…</h2>${button("menu","Cancel")}</section>`);
    wire=channel({game:"draw",status:notify,end:msg=>{
      if(state?.phase==="end"){
        wire=null;const b=$("[data-dd=again]");b.disabled=true;b.textContent="Room closed";
      }else home();
      notify(msg);
    },receive:data=>{
      if(room&&room.version===data.version&&room.now>data.now)return;
      const seatChanged=room?.side!==data.side||room?.host!==data.host;
      room=data;side=data.side;fastMode=!!data.sprint;world=worldId(data.world);
      if(data.state.phase==="lobby"){
        size=Math.max(size,data.state.players.length);
        if(seatChanged||state?.phase!=="lobby"||state.players.length!==data.state.players.length){
          show("lobby",lobby(room,size));
          const b=$("[data-dd=start]");if(b)b.disabled=data.state.players.length<2;
        }
        state=data.state;
      }else receive(data.state,data.now);
    }});
    void wire.open(action,code,secret,{sprint:fastMode,world});
  }
  function join(code){
    const secret=savedSeat(code,"draw");
    connect(secret?"resume":"join",code,secret);
  }
  function send(data){
    const input={...data,round:state.round,match:state.match,seq:++seq};
    if(data.op==="drive"){
      lastDriveSeq=seq;input.drift=sliding;
      if(wire&&now()<boostUntil)input.nitro=true;
    }
    if(local){
      const t=now();
      if(move(local,side,input,t))receive(view(local,side),t);
    }else void wire?.send("move",input);
  }
  function pencil(points){
    if(paused||state?.architect!==side)return;
    sound.unlock();sound.pen();send({op:"draw",points});
  }
  function split(active){
    splitting=active;
    const b=$("[data-dd=split]");
    if(b)b.setAttribute("aria-pressed",String(active));
  }
  function fork(points){
    if(paused||state?.architect!==side)return;
    split(false);
    sound.unlock();sound.pen();send({op:"split",points});
  }
  function preset(curve){
    split(false);
    if(state?.architect!==side||state.lock>count)return;
    const {lock,road}=state;
    const v=road[lock-1],points=[];
    for(let i=0;i<Math.min(10,count-lock+1);i++){
      const k=(i+1)/10;
      points.push([lock+i,curve?clamp(v*(1-k)+drawSign*.56*Math.sin(k*2*Math.PI),-.75,.75):v]);
    }
    drawSign*=-1;pencil(points);
  }
  // A fresh canvas is required when changing between WebGL and Canvas 2D.
  function useFlat(target){
    if(ui!==target||ui.flat)return;
    software=target.flat=true;
    const canvas=target.canvas.cloneNode(false);
    target.canvas.replaceWith(canvas);
    target.renderer?.dispose();
    target.canvas=canvas;target.renderer=flat(canvas,{reduced});
    canvas.dataset.engine="canvas";
  }
  async function prepare(target){
    const api=software?null:await sceneModule;
    if(ui!==target)return;
    if(!api)return useFlat(target);
    try{
      const canvas=target.canvas;
      const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,powerPreference:"high-performance"});
      if(!gl)return useFlat(target);
      target.renderer=api.makeRace(canvas,{reduced});
      canvas.dataset.engine="webgl";
      canvas.addEventListener("webglcontextlost",()=>useFlat(target),{once:true});
    }catch{useFlat(target)}
  }
  function receive(s,t){
    if(signal.aborted)return;
    state=s;received=now();clock=t;
    const phase=s.phase,draw=s.architect===side,ghost=phase==="race"&&s.players[side].ghost;
    const next=s.match+"/"+s.round+"/"+(ghost?"ghost":phase==="ready"?"build":phase);
    stage.dataset.phase=phase;
    if(key!==next){
      dispose();key=next;seq=s.ack;lastFrame=received;position=s.players[side].x;
      if(phase==="end"){
        sound.stop();sound.win(s.players[s.order[0]].score===s.players[side].score);
        show(phase,results(s,side));photoFinish(body,s,side,reduced,signal);
      }else if(phase==="preview"){
        show(phase,preview(s,side));
        ui={clock:$(".dd-clock"),bar:$(".dd-timing i"),launch:$(".dd-launch"),label:$(".dd-launch span")};
        $(".dd-timing").style.setProperty("--green",40000/(s.deadline-s.since)+"%");
      }else if(ghost){
        sound.stop();show(phase,ghostPanel(s,side));
        ui={ghost:true,renderer:makeGhost(body,{reduced,onDraw:(kind,points)=>{
          if(!paused){sound.unlock();sound.pen();send({op:"ghost",kind,points})}
        }})};
      }else{
        show(phase,arena(s,side));
        ui={draw,canvas:$("canvas"),clock:$(".dd-clock"),points:$(".dd-points"),hint:$(".dd-hint"),
          flash:$(".dd-flash"),strip:$(".dd-strip"),meter:$(".dd-meter i"),play:$(".dd-play"),
          speed:$(".dd-dial strong"),chain:$(".dd-dial em"),tank:$(".dd-nitro"),bars:body.querySelectorAll(".dd-nitro b"),
          field:body.querySelectorAll(".dd-meter b"),wave:$(".dd-meter em"),lane:$(".dd-strip em"),
          drift:$("[data-dd=drift]"),roll:$("[data-dd=roll]"),split:$("[data-dd=split]")};
        if(draw)ui.renderer=makePad(ui.canvas,{reduced,onDraw:pencil,isSplitting:()=>splitting,onSplit:fork});
        else void prepare(ui);
      }
    }
    seq=Math.max(seq,s.ack);
    if(phase==="end"&&wire){
      const b=$("[data-dd=again]");
      b.disabled=s.votes.includes(side);
      if(s.votes.length)b.textContent=`${b.disabled?"Waiting":"Rematch"} · ${s.votes.length}/${s.players.filter(p=>!p.bot).length}`;
    }
    if(!raf&&ui)raf=requestAnimationFrame(loop);
  }
  function loop(){
    raf=null;
    if(!ui||signal.aborted)return;
    const tick=now();
    if(local&&!paused&&advance(local,tick))receive(view(local,side),tick);
    if(!ui)return;
    if(!raf)raf=requestAnimationFrame(loop);
    if(paused)return;
    const dt=clamp((tick-lastFrame)/1000,0,.12);lastFrame=tick;
    const t=Math.min(state.deadline,local?tick:clock+tick-received);
    const s=state,p=s.players[side],left=Math.max(0,(s.deadline-t)/1000);
    const race=s.phase==="race",ready=s.phase==="ready",draw=s.architect===side;
    const audible=!dialog.open&&!document.hidden;
    const time=tick/1000;
    if(s.phase==="preview"){
      const live=left<=.4&&!p.launch;
      put(ui.clock,p.launch==="perfect"?"✓":left.toFixed(2));
      ui.bar.style.transform=`scaleX(${clamp((t-s.since)/(s.deadline-s.since),0,1)})`;
      ui.launch.disabled=!!p.launch;
      ui.launch.classList.toggle("live",live);
      ui.launch.classList.toggle("win",p.launch==="perfect");
      put(ui.label,p.launch==="early"?"Too early":p.launch==="perfect"?"Perfect launch":live?"Launch now!":"Launch");
      if(audible)sound.frame({...s,side,time,left,speed:0,boost:0,off:false});
      return;
    }
    if(ui.ghost){ui.renderer.render({...s,side,left,time});return}
    const extra=ready?0:clamp((t-s.at)/1000,0,.2);
    const players=s.players.map(v=>{
      const car={...v,x:v.ghost||v.finish?v.x:steering(v.x,v.target,extra),
        progress:Math.min(s.road.length-1,v.progress+extra*v.speed)};
      // Interpolate the server's ballistic curve between network snapshots.
      if(v.flight&&v.air>0){
        const remaining=Math.max(0,v.flight-extra*20),u=1-remaining/v.hang;
        car.air=.48*v.hang*u*(1-u);
        if(v.turn){
          const a=1-remaining/Math.abs(v.turn);
          car.roll=Math.sign(v.turn)*a*a*(3-2*a);
        }
      }
      return car;
    });
    const progress=draw?Math.min(count,s.progress+extra*2):players[side].progress;

    if(!draw){
      if(p.nitro>0||p.charge!==3)boostUntil=0;
      const desired=held||aim;
      if(desired!==null&&desired!==lastTarget&&(tick-lastDrive>=75||!drag)){
        lastDrive=tick;lastTarget=desired;send({op:"drive",x:desired});
      }else if(wire&&desired!==null&&desired===lastTarget&&s.ack<lastDriveSeq&&!p.finish&&tick-lastDrive>=450){
        // A lost release can leave the server steering after the finger lifts.
        // Repeat the same input ID so delayed requests remain harmless.
        lastDrive=tick;
        void wire.send("move",{op:"drive",x:desired,drift:sliding,round:s.round,match:s.match,seq:lastDriveSeq});
      }
      if(!ready&&!p.finish){
        const sync=players[side].x;
        if(desired===null||s.ack===seq)position=steering(position,sync,dt*1.45);
        else position=steering(position,desired,dt);
      }else position=p.x;
      players[side].x=position;
    }
    const route=laneAt(s,progress,position),roadX=route.x;
    const off=!draw&&Math.abs(position-roadX)>route.half;
    const boost=p.nitro>0?1.05:p.boost;
    const frame={...s,time,progress,side,half,players,laneX:roadX,x:position,speed:p.speed,boost,off,
      chain:p.chain||0,perfect:p.perfect||0,nitro:p.nitro||0,
      finish:p.finish,left,built:draw||race?s.built:Math.min(count,Math.max(s.built,Math.ceil(progress)+5))};
    if(audible)sound.frame(frame);
    if(ui.renderer){
      try{ui.renderer.render(frame)}
      catch(err){if(draw||ui.flat)throw err;useFlat(ui)}
    }
    put(ui.clock,ready?"IN "+Math.ceil(left):race?Math.floor(progress/s.built*100)+"%":left.toFixed(1)+"s");
    put(ui.points,race?`#${raceOrder(s.players).indexOf(side)+1} / ${s.players.length}`:
      draw?`+${s.estimate.design} est.`:`${p.score} pts`);
    ui.meter.style.transform=`scaleX(${progress/(race?s.built:count)})`;
    if(race)ui.field.forEach((dot,i)=>dot.style.left=players[i].progress/s.built*100+"%");
    if(draw){
      ui.split.disabled=s.lock>count-5||!!s.paths?.some(a=>a.start<s.lock);
      if(ui.split.disabled)split(false);
      put(ui.hint,splitting?"Sketch a green shortcut ahead":s.lock>count?"Road locked":ready?"Draw now · Drivers launch in "+Math.ceil(left):
        `${s.estimate.drawn}/30 drawn · ${s.progress<1?"Keep building":s.estimate.clean+"% on track"}`);
      return;
    }
    ui.strip.style.setProperty("--lane",50+center(s.road,progress)*50+"%");
    const alt=s.paths?.find(path=>progress>=path.start&&progress<path.start+path.xs.length-1);
    ui.lane.hidden=!alt;
    if(alt){
      ui.lane.style.left=(50+50*center(alt.xs,progress-alt.start))+"%";
      ui.lane.style.width=alt.half*100+"%";
      ui.lane.style.color=pathColor[alt.kind];
    }
    const gap=progress-s.collapse,urgent=race&&gap<5&&s.collapse>0&&!p.finish;
    if(race){
      ui.wave.style.width=Math.max(0,100*s.collapse/s.built)+"%";
      ui.play.style.setProperty("--fear",urgent?String(clamp((6-gap)/5,0,1)):"0");
      ui.play.classList.toggle("dd-alert",urgent);
      ui.play.classList.toggle("dd-drafting",p.draft>.32);
      ui.roll.hidden=!p.canRoll||!!p.finish;
      ui.drift.hidden=!ui.roll.hidden||!!p.finish;
      ui.drift.setAttribute("aria-pressed",String(sliding));
    }
    ui.strip.style.setProperty("--dot",50+position*50+"%");
    const target=s.gates.find(i=>i>progress);
    ui.strip.style.setProperty("--gate",target?50+s.road[target]*50+"%":"-50%");
    ui.play.classList.toggle("dd-off",off);
    ui.play.classList.toggle("dd-boost",!off&&boost>0);
    ui.play.classList.toggle("dd-firing",p.nitro>0);
    ui.play.classList.toggle("dd-precise",p.perfect>0);
    put(ui.speed,String(Math.round(p.speed*43.2)).padStart(3,"0"));
    put(ui.chain,p.draft>.32?"DRAFT "+Math.round(p.draft*100)+"%":p.chain>1?"×"+p.chain+" RINGS":"");
    const full=p.charge===3;
    ui.tank.disabled=!race||!full||p.nitro>0||off||!!p.finish;
    ui.tank.setAttribute("aria-label","Nitro boost, "+(p.charge||0)+" of 3 bars");
    ui.bars.forEach((bar,i)=>bar.classList.toggle("filled",i<p.charge));
    put(ui.flash,ready?String(Math.ceil(left)):p.finish?"Finished!":off?position>roadX?"◀  Steer left":"Steer right  ▶":
      p.landed>.24?"Clean roll!":p.near>.29?"Near miss!":p.drifted>.19?"Drift +1":
      p.launch==="perfect"&&progress<3?"Perfect launch":p.canRoll?"Roll now!":p.perfect>.22?"Perfect!":
      p.nitro>0?"Nitro":route.extra>1?"Shortcut!":p.boost>.48?(race?"Boost!":"+6  Ring"):"");
    const author=s.players[race?Math.min(s.players.length-1,Math.floor(progress/count)):s.architect];
    const hits=race?p.raceGates:p.gates;
    put(ui.hint,ready?"Drag or hold the arrows · Aim for rings":
      p.finish?`${(p.finish/1000).toFixed(2)}s · Waiting for results`:
      urgent?`Collapse · ${Math.max(0,Math.round(gap*12))} m behind`:
      race&&s.players.some(v=>v.finish)?`Finish in ${Math.ceil(left)}s`:
      race&&progress<7?"Hold Drift through turns · Tap Nitro to boost":
      race&&p.draft>.4?"Slipstream · Pass close for a charge":
      race&&s.ramps.some(k=>k>progress&&k-progress<3)?"Jump ahead · Tap Roll in the air":
      race&&alt&&!off&&route.kind!=="main"?({boost:"Boost strip",bridge:"Bridge · Protected",gravity:"Gravity tunnel",alternative:"Alternate lane"})[route.kind]||"Shortcut · Stay on green":
      race&&s.paths?.some(a=>a.start>progress&&a.start-progress<4&&a.kind==="split")?"Green fork ahead · Faster, narrower":
      s.sprint?`${hits} / ${s.gates.length} rings  ·  ${((t-s.since)/1000).toFixed(1)} s`:
      `${author.name}’s road  ·  ${hits} ${hits===1?"ring":"rings"}`);
  }
  const steeringKey=e=>({ArrowLeft:-1,ArrowRight:1,a:-1,d:1,A:-1,D:1})[e.key];
  function canSteer(){
    return ui&&!ui.draw&&!ui.ghost&&ui.canvas&&!dialog.open&&!state.players[side].finish;
  }
  function release(){
    if(held&&canSteer()){
      // Cancel the remote target on release, including taps shorter than one frame.
      const sign=held;
      held=0;aim=clamp(position+sign*.035,-1,1);
      lastTarget=null;
    }
    drag=null;
  }
  function nitro(){
    if(canSteer()&&!ui.tank.disabled&&state.phase==="race"&&!paused){
      sound.unlock();boostUntil=now()+400;send({op:"nitro",x:held||aim||state.players[side].target});
    }
  }
  function launch(){
    if(state?.phase!=="preview"||paused||dialog.open||state.players[side].launch)return;
    sound.unlock();send({op:"launch"});
  }
  function stunt(op,down){
    if(!canSteer()||state.phase!=="race"||paused)return;
    if(op==="drift"){
      if(sliding===down)return;
      sliding=down;
      // Include the current direction on the action and repeat the grip
      // state with the next steering packet in case responses interleave.
      lastTarget=null;
    }else if(!state.players[side].canRoll)return;
    sound.unlock();send({op,down,x:held||aim||state.players[side].target});
  }
  function letGo(){
    steerTouch=slideTouch=null;release();
    if(sliding)stunt("drift",false);
  }
  on(window,"keydown",e=>{
    if(e.code==="Space"&&state?.phase==="preview"&&!dialog.open){
      e.preventDefault();if(!e.repeat)launch();return;
    }
    if((e.key==="Shift"||e.code==="KeyR")&&canSteer()&&state.phase==="race"){
      e.preventDefault();if(!e.repeat)stunt(e.key==="Shift"?"drift":"roll",true);return;
    }
    if(e.code==="Space"&&canSteer()&&state.phase==="race"){
      e.preventDefault();if(!e.repeat)nitro();return;
    }
    if(!canSteer()||!steeringKey(e)||e.altKey||e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    if(!e.repeat){sound.unlock();held=steeringKey(e);aim=null}
  });
  on(window,"keyup",e=>{
    if(held&&held===steeringKey(e))release();
    if(e.key==="Shift"&&sliding)stunt("drift",false);
  });
  on(window,"blur",letGo);
  function track(e){
    if(!drag||e.pointerId!==drag.id||!canSteer())return;
    const x=drag.strip?(e.clientX-drag.left)*2/drag.width-1:
      drag.origin+(e.clientX-drag.start)/Math.min(300,drag.width*.42);
    aim=Math.round(clamp(x,-1,1)*1000)/1000;
  }
  on(body,"pointerdown",e=>{
    if(!canSteer()||e.button!==0)return;
    const drift=e.target.closest("[data-dd=drift]");
    if(drift&&slideTouch==null){
      slideTouch=e.pointerId;drift.setPointerCapture(e.pointerId);stunt("drift",true);return;
    }
    if(steerTouch!=null)return;
    const surface=e.target.closest(".dd-race,.dd-strip,[data-dd=left],[data-dd=right]");
    if(!surface)return;
    sound.unlock();
    steerTouch=e.pointerId;surface.setPointerCapture(e.pointerId);
    if(surface.dataset.dd){held=surface.dataset.dd==="left"?-1:1;aim=null;return}
    held=0;
    const bounds=surface.getBoundingClientRect();
    drag={id:e.pointerId,origin:position,start:e.clientX,left:bounds.left,width:bounds.width,strip:surface===ui.strip};
    track(e);
  });
  on(body,"pointermove",track);
  for(const event of ["pointerup","pointercancel","lostpointercapture"])on(body,event,e=>{
    if(e.pointerId===slideTouch){slideTouch=null;stunt("drift",false);return}
    if(e.pointerId!==steerTouch)return;
    steerTouch=null;
    if(event==="pointerup")track(e);
    release();
  });
  on(stage,"change",e=>{
    if(e.target.name!=="seats")return;
    if(stage.dataset.phase==="menu")soloSize=Number(e.target.value);
    else size=Number(e.target.value);
  });
  on(dialog,"close",resume);
  on(dialog,"submit",e=>{
    e.preventDefault();
    const route=invitation("draw",e.target.elements.invite.value);
    if(!route?.startsWith("#/draw/")){
      $("form [role=alert]").textContent="Check your six-character code or use a DRAW OR DIE! invite.";return;
    }
    join(route.split("/")[2]);
  });
  on(stage,"click",async e=>{
    const b=e.target.closest("[data-dd]");
    if(!b||b.disabled)return;
    sound.unlock();
    switch(b.dataset.dd){
      case "back":
        if(stage.dataset.phase==="menu")location.hash="/multiplayer";
        else if(ui)modal("Leave this race?",`<p>${local?"This will end your solo run.":"A bot will take your seat. The live race continues."}</p>${button("close","Keep racing","dd-go")}${button("menu","Leave race","dd-quiet")}`);
        else home();
        break;
      case "help":modal("How to play",guide+(wire?"<p>Live rooms keep running while this is open.</p>":"")+button("close","Got it","dd-go"));break;
      case "close":dialog.close();break;
      case "menu":home();break;
      case "sound":sound.toggle();volume();break;
      case "solo":solo(fastMode);break;
      case "classic":case "sprint":
        fastMode=b.dataset.dd==="sprint";
        for(const el of body.querySelectorAll(".dd-modes button"))el.setAttribute("aria-pressed",String(el===b));
        put($(".dd-description"),modeText(fastMode));break;
      case "world":
        world=worldId(b.dataset.world);
        for(const el of body.querySelectorAll("[data-world]"))el.setAttribute("aria-pressed",String(el===b));
        break;
      case "split":split(!splitting);break;
      case "launch":launch();break;
      case "roll":stunt("roll",true);break;
      case "drift":if(!e.detail)stunt("drift",!sliding);break;
      case "nitro":nitro();break;
      case "join":modal("Join a race",joinForm);$("form input").focus();break;
      case "create":case "quick":connect(b.dataset.dd);break;
      case "copy":{
        const url=drawInvite(location.origin,room.code);
        try{await navigator.clipboard.writeText(url);notify("Invite link copied")}
        catch{modal("Share this link",`<input readonly value="${url}">`);$(".dd-modal input").select()}
        break;
      }
      case "start":await wire?.send("start",{size,sprint:fastMode});break;
      case "curve":case "line":preset(b.dataset.dd==="curve");break;
      case "left":case "right":
        if(!e.detail&&canSteer())aim=clamp(position+(b.dataset.dd==="left"?-.16:.16),-1,1);
        break;
      case "again":
        if(local)solo(local.sprint);
        else await wire?.send("again",{match:state.match});
    }
  });
  on(document,"visibilitychange",()=>{if(document.hidden){letGo();pause()}else resume()});
  on(window,"pagehide",()=>{wire?.stop(false);sound.stop()});
  on(window,"pageshow",e=>{
    if(e.persisted&&room?.code&&wire)join(room.code);
  });
  signal.addEventListener("abort",()=>{clean();sound.dispose()},{once:true});
  volume();
  const code=part?.toUpperCase();
  if(validCode(code))join(code);else home();
}
