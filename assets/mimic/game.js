import {settings,read,write,history,dayKey} from "../modules/data.js";
import {access} from "../modules/membership.js";
import * as state from "../modules/frontier-state.js";
import {icon} from "../modules/icons.js";
import {stages,profile,challenge,start,xray,respond,session,replayState} from "./model.js";
import {soundscape} from "./audio.js";
import {makeSoftware} from "./software.js";
import * as view from "./display.js";

// A direct launch can reach a device while its offline library is still updating.
const {adventure}=state.newSave.mimic?state:await import("../modules/frontier-state.js?launch=mimic");
const {btn,num}=view;
const time=()=>performance.now();
const stageFor=save=>save.run?.level??Math.min(5,save.cleared+1);
const uid=()=>"mimic-"+(crypto.randomUUID?.()??Date.now()+"-"+Math.floor(Math.random()*1e9));
const wave=Array.from({length:25},(_,j)=>`<i style="--h:${3+Math.round(14*Math.abs(Math.sin(j*1.77)*Math.cos(j*.33)))}px;--t:${-j*.11}s"></i>`).join("");

export async function enter(root,signal,route,loadGameStyle){
  document.title="Neural Scanner · The Mimic · Cereora";
  const accounts=globalThis.NeuroforgeAccounts;
  const {full,mode:billingMode}=access();
  await Promise.all([
    loadGameStyle("mimic/scene.css"),
    accounts.user&&full&&billingMode!=="preview"&&accounts.request("launch",{owner:accounts.user.id,game:20,race:false,day:dayKey()})
  ]);
  if(signal.aborted)return;
  const [,part,selection]=route.split("/"),specimen=Number(selection);
  const reduced=!!settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  const audio=soundscape(settings);
  const $=s=>root.querySelector(s);
  const on=(el,type,fn)=>el.addEventListener(type,fn,{signal});
  const replay=replayState(adventure(read,"mimic"),full);
  let save=replay.initial,level=full?stageFor(save):1,finger=profile(save.recent);
  let page,scan,report,wager=false,stageMode="idle",focus=-1,frameIndex=-1;
  let answerAt=0,played=0,startedAt=0,pausedAt=0,timer,until=0,resumeFrame=null,feedback=0;
  let raf,renderer,canvas,software=false,stamp=0,sceneTime=0;
  root.innerHTML=`<main class="mm-shell" tabindex="-1" aria-label="Neural Scanner · The Mimic">
    <header class="mm-bar">
      <a class="mm-back" href="#/lab/speed">${icon("back",18)} Lab</a>
      <strong>${icon("focus",21)} Neural Scanner</strong>
      <div>${btn("help",icon("info",19),"",'aria-label="How to play"')}
      ${btn("audio",icon("volume",18),"",'aria-label="Game audio" aria-pressed="true"')}
      ${btn("pause",'<svg width="17" height="17" viewBox="0 0 17 17" aria-hidden="true"><path stroke="currentColor" stroke-width="4" d="M5 2v13m7-13v13"/></svg>',"",'aria-label="Pause" hidden')}</div>
    </header>
    <div class="mm-stage">
      <div class="mm-visual">
        <canvas aria-hidden="true"></canvas>
        <div class="mm-reticle" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <div class="mm-scope"><span></span><div aria-hidden="true">${wave}</div></div>
      </div>
      <section class="mm-panel" aria-label="Scanner controls"></section>
    </div>
    <div class="mm-warning" role="status" hidden>Storage unavailable. Keep this tab open to continue.</div>
    <dialog aria-labelledby="mm-heading" class="mm-dialog"></dialog>
  </main>`;
  const app=$(".mm-shell"),dialog=$(".mm-dialog"),panel=$(".mm-panel"),name=$(".mm-scope span");
  app.classList.toggle("mm-still",reduced);
  canvas=$(".mm-visual canvas");
  function fallback(){
    if(signal.aborted||software)return;
    software=true;
    const replacement=canvas.cloneNode(false);
    canvas.replaceWith(replacement);renderer?.dispose();canvas=replacement;
    renderer=makeSoftware(canvas,{reduced});canvas.dataset.renderer="canvas";
    stamp=0;
  }
  if(!window.WebGL2RenderingContext)fallback();
  else import("./organism.js").then(mod=>{
    if(signal.aborted||software)return;
    renderer=mod.makeOrganism(canvas,{reduced,onError:fallback});
    canvas.dataset.renderer="webgl";stamp=0;
  }).catch(fallback);
  function render(t){
    if(signal.aborted)return;
    raf=requestAnimationFrame(render);
    if(!renderer||document.hidden||(pausedAt&&stamp))return;
    if(stamp&&t-stamp<(reduced?140:software?40:24))return;
    const delta=stamp?Math.min(80,t-stamp):16;
    stamp=t;sceneTime+=delta*.001;
    const visibleLevel=page==="end"?scan.level:level;
    try{
      renderer.render({time:sceneTime,level:visibleLevel,mode:stageMode,energy:(save.run?.energy??report?.energy??7)/9,
        pulse:reduced?0:feedback,weights:finger.weights,focus});
    }catch(error){
      if(!software)fallback();
      else {renderer?.dispose();renderer=null}
    }
    feedback*=Math.exp(-delta/410);
  }
  function volume(){
    $("[data-mm=audio]").setAttribute("aria-pressed",String(!audio.muted));
  }
  function mode(next,sector=-1){
    stageMode=next;focus=sector;
    const current=page==="end"?scan.level:level;
    const subject=stages[current-1];
    app.style.setProperty("--tone",subject.color);
    app.dataset.mode=next;
    name.textContent=(next==="xray"?"Neural X-ray":next==="mirror"?"Neural imprint":next==="bay"?"Bay 07 · Open":
      (next==="boss"?"Boss":"Specimen")+" "+num(current)+"  /  "+subject.name);
    audio.setScene(next,current);
  }
  function sync(next){
    save=next;finger=profile(save.recent);
    if(!write("mimic",replay.persist(save)))$(".mm-warning").hidden=false;
  }
  function show(next,html){
    page=next;app.dataset.page=page;
    panel.innerHTML=html;
    panel.scrollTop=0;
    $(".mm-stage").scrollTop=0;
    $("[data-mm=pause]").hidden=!["brief","stream","choice","inspect"].includes(next);
    const active=document.activeElement;
    if(active===document.body||!active?.isConnected)app.focus({preventScroll:true});
  }
  function stopTimer(){
    clearTimeout(timer);resumeFrame=null;
  }
  function agenda(callback,ms){
    stopTimer();
    resumeFrame=callback;until=time()+ms;
    timer=setTimeout(()=>{
      if(signal.aborted||pausedAt)return;
      resumeFrame=null;callback();
    },ms);
  }
  function menu(at=stageFor(save)){
    stopTimer();played=startedAt=answerAt=0;level=full?at:1;report=scan=null;
    show("menu",view.home(save,level,full,replay.checkpoint));mode(level===5?"mirror":"idle");
  }
  function archive(at){
    level=Number.isInteger(at)&&at>=1&&at<=save.cleared?at:Math.max(1,save.cleared);
    show("archive",view.archive(save,level));mode(level===5?"mirror":"idle");
  }
  function prompt(title,content,footer){
    if(dialog.open)return;
    pausedAt=time();clearTimeout(timer);audio.suspend();
    dialog.innerHTML=`<h2 id="mm-heading">${title}</h2>${content}
      ${footer||btn("close","Continue","mm-go")}`;
    dialog.showModal();dialog.scrollTop=0;
  }
  function unpause(){
    if(!pausedAt||signal.aborted)return;
    const delta=time()-pausedAt;
    pausedAt=0;
    if(answerAt)answerAt+=delta;
    if(startedAt)startedAt+=delta;
    if(resumeFrame)agenda(resumeFrame,Math.max(0,until+delta-time()));
    audio.setScene(stageMode,level);stamp=0;
  }
  function close(){
    if(dialog.open)dialog.close();
    unpause();
  }
  function pause(){
    if(!save.run||!["stream","choice","inspect","brief"].includes(page))return;
    prompt("Scanner paused",replay.checkpoint?"<p>This replay stays in this visit. Your later checkpoint is safe.</p>":"<p>Your completed decisions are saved. Returning to level select restarts the current scan.</p>",
      btn("close","Resume","mm-go")+btn("leave",replay.checkpoint?"Return to levels":"Save &amp; return to levels","mm-alt"));
  }
  function briefing(){
    wager=false;answerAt=startedAt=0;scan=challenge(save);
    if(save.run.lens>scan.frames.length)sync({...save,run:{...save.run,lens:0}});
    show("brief",view.briefing(save,scan));mode(scan.boss?"boss":level===5?"mirror":"idle",scan.family);
    if(scan.boss)audio.cue("boss",level);
    else if(level===5)audio.cue("reveal",level);
  }
  function encounter(replace=false){
    if(!full&&level!==1)return menu();
    if(save.run&&save.run.level!==level&&!replace){
      prompt("Change level?",`<p>Starting ${stages[level-1].title} replaces your unfinished ${stages[save.run.level-1].title} encounter. Your specimens and fingerprint stay with you.</p>`,
        btn("replace","Start new encounter","mm-go")+btn("close","Keep checkpoint","mm-alt"));
      return;
    }
    if(!save.run||replace){
      const seed=crypto.getRandomValues(new Uint32Array(1))[0];
      sync(start(save,level,seed,uid(),full));
    }
    if(!save.run)return menu();
    played=save.run.ms;briefing();
  }
  function choices(){
    const buttons=$(".mm-decision");
    buttons.innerHTML=view.answer(save.run,scan,wager);
  }
  function decide(){
    page=app.dataset.page="choice";
    $(".mm-feed").innerHTML='<div class="mm-query">?</div>';
    $(".mm-progress").classList.add("finished");
    choices();
    if(!answerAt)answerAt=time();
    mode(scan.boss?"boss":"idle");
    audio.cue("ready",level);
  }
  // Change one frame at a time. A slow device always displays the full
  // sequence. No skipped frames or answers during the stream.
  function nextFrame(){
    if(page!=="stream")return;
    frameIndex++;
    if(frameIndex===scan.frames.length)return decide();
    $(".mm-feed").innerHTML=view.signalFrame(scan,frameIndex);
    $(".mm-progress").children[frameIndex].classList.add("on");
    audio.cue("frame",level);
    agenda(nextFrame,scan.frames[frameIndex].ms);
  }
  function begin(){
    if(!save.run)return;
    wager=false;answerAt=0;startedAt=time();frameIndex=-1;
    show("stream",view.scanView(save.run,scan));
    $(".mm-feed").innerHTML=view.signalFrame(scan,-1);
    $(".mm-decision").innerHTML=`<p role="status">Watch ${scan.frames.length} pulses. Decide when they stop.</p>`;
    mode(scan.boss?"boss":"scan");audio.cue("start",level);
    agenda(nextFrame,scan.turn%3===0?800:1450);
  }
  function inspect(){
    if(page!=="choice"||(!save.run.lens&&save.run.energy<2))return;
    show("inspect",view.inspect(save.run,scan));mode("xray",save.run.lens-1);audio.cue("xray",level);
  }
  function pick(index){
    const next=xray(save,index);
    if(next===save)return;
    sync(next);if(save.run.energy<2)wager=false;
    feedback=1;focus=index;
    show("inspect",view.inspect(save.run,scan));audio.cue("select",level);
  }
  function call(present){
    if(page!=="choice"||!answerAt)return;
    const at=time(),run=save.run;
    report=respond(save,scan,present,at-answerAt,wager);
    if(!report)return;
    played=Math.min(86400000,Math.round(played+at-startedAt));
    answerAt=startedAt=0;
    if(report.save.run)report.save.run.ms=played;
    sync(report.save);
    if(report.done){
      const stamp=new Date();
      const record=session(report,run,stamp.toISOString(),dayKey(stamp),Math.round(played/100)/10);
      if(record){
        const original=history();
        if(!original.some(r=>r.id===record.id)&&!write("sessions",[record,...original]))$(".mm-warning").hidden=false;
      }
    }
    feedback=report.correct?1:-1;
    show("feedback",view.verdict(scan,report));mode(scan.boss?"boss":"idle",scan.family);
    audio.cue(report.correct?"hit":"miss",level);
  }
  function next(){
    if(page!=="feedback")return;
    if(!report.done){
      if(scan.turn===2)return briefing();
      scan=challenge(save);return begin();
    }
    const final=report.won&&level===5;
    show("end",view.ending(scan,report,full));mode(final?"bay":report.won?"idle":"boss");
    audio.cue(final?"reveal":report.won?"clear":"fail",level);
    if(full&&report.won&&!final)level++;
  }
  function press(key,b){
    audio.unlock();
    switch(key){
      case "audio":audio.toggle();volume();break;
      case "help":prompt("How to scan",view.guide);break;
      case "profile":prompt("Your fingerprint",view.stats(save.recent));break;
      case "pause":pause();break;
      case "close":close();break;
      case "leave":stopTimer();close();menu();break;
      case "replace":close();encounter(true);break;
      case "menu":if(part==="archive")location.hash="/mimic";else menu();break;
      case "level":audio.cue("select",level);if(page==="archive")archive(+b.dataset.level);else menu(+b.dataset.level);break;
      case "archive":archive(save.cleared);break;
      case "start":encounter();break;
      case "begin":begin();break;
      case "yes":case "no":call(key==="yes");break;
      case "stake":if(page==="choice"&&save.run.energy>1){wager=!wager;choices();audio.cue("select",level)}break;
      case "lens":inspect();break;
      case "neuron":pick(+b.dataset.index);break;
      case "return":show("choice",view.scanView(save.run,scan));decide();break;
      case "next":next();break;
    }
  }
  on(app,"click",e=>{
    const b=e.target.closest("[data-mm]");
    if(b&&!b.disabled&&(!dialog.open||dialog.contains(b)))press(b.dataset.mm,b);
  });
  on(window,"keydown",e=>{
    if(dialog.open||e.repeat||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==="Escape"){pause();return}
    const key=e.key.toLowerCase();
    const trigger=page==="choice"?({"1":"yes","2":"no","x":"lens","b":"stake"})[key]:
      key===" "&&!e.target.closest("a,button")?({menu:"start",brief:"begin",feedback:"next",end:"start"})[page]:null;
    if(trigger){
      const button=panel.querySelector(`[data-mm="${trigger}"]`);
      if(button&&!button.disabled){e.preventDefault();press(trigger,button)}
    }
  });
  on(dialog,"close",unpause);
  on(document,"visibilitychange",()=>{
    if(document.hidden){audio.suspend();pause()}
    else if(!dialog.open)audio.setScene(stageMode,level);
  });
  signal.addEventListener("abort",()=>{
    stopTimer();cancelAnimationFrame(raf);renderer?.dispose();audio.dispose();
    if(dialog.open)dialog.close();
  },{once:true});
  volume();if(part==="archive")archive(specimen);else menu();
  raf=requestAnimationFrame(render);
}
