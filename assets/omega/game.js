import {esc,games,labs,settings,read,write,dayKey,history} from "../modules/data.js";
import * as state from "../modules/frontier-state.js";
import {access} from "../modules/membership.js";
import {icon} from "../modules/icons.js";
import {tapes,memoryKey} from "./catalog.js";
import {start,sequence,roundSeed,threshold,hits,settle,session,echo} from "./records.js";
// A previous offline installation can still be activating on a first direct visit.
const {adventure}=state.newSave.omega9?state:await import("../modules/frontier-state.js?launch=omega");
const num=n=>String(n).padStart(2,"0");
const button=(key,label,style="om-secondary",extra="")=>`<button type="button" class="${style}" data-om="${key}" ${extra}>${label}</button>`;
const go=(key,title)=>button(key,title+icon("arrow",18),"om-primary");
const glyph=(key,label,name)=>button(key,icon(name,17),"om-icon",`aria-label="${label}" title="${label}"`);
const tag=text=>`<div class="om-line">${text}</div>`;
const row=(...parts)=>'<div class="om-row">'+parts.join("")+'</div>';
const dateId=()=>"omega-"+(crypto.randomUUID?.()??Date.now()+"-"+Math.floor(Math.random()*1e8));
const rand=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const now=()=>performance.now();
const clearLabel=(misses,won)=>!won?"Try another pass":misses?"Level cleared":"Perfect signal";
const caption=title=>{
  const parts=title.split(" "),cut=parts.length>2?Math.ceil(parts.length/2):1;
  return parts.slice(0,cut).join(" ")+' <em>'+parts.slice(cut).join(" ")+'</em>';
};
function shell(root,head,back,actions){
  root.innerHTML=`<main class="om-shell" tabindex="-1">
    <header class="om-bar"><a href="#/${back[0]}">${icon("back",18)} ${back[1]}</a>
    <strong>${icon("atom",20)}${head}</strong><div>${actions}</div></header>
    <div class="om-stage"><div class="om-visual"><canvas aria-hidden="true"></canvas><div class="om-hud"></div></div>
    <section class="om-panel" aria-label="Mission controls"></section></div>
    <div class="om-error" role="status" hidden>Storage is unavailable. Keep this tab open.</div>
    <dialog aria-labelledby="om-heading"></dialog></main>`;
  return root.querySelector(".om-shell");
}
export async function enter(root,signal,route,style,id){
  const memories=tapes.map(([game,key,title])=>({id:game,key,title,save:adventure(read,memoryKey(game))}));
  const count=memories.filter(m=>m.save.cleared===5).length;
  const reduced=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  const common=style("omega/shell.css");
  if(!id){
    const [{hub}]=await Promise.all([import("./hub.js"),common]);
    if(signal.aborted)return;
    const el=shell(root,"Flight recorder",["home","Lab"],'<a href="#/hangar/omega">Bay 07 '+icon("arrow",16)+'</a>');
    return hub(el,memories,signal,reduced);
  }
  const index=memories.findIndex(m=>m.id===id),entry=memories[index],key=memoryKey(id),game=games[id-1];
  const accounts=globalThis.NeuroforgeAccounts;
  const [{mission,create,round}]=await Promise.all([
    import("./"+entry.key+".js"),common,
    accounts.user&&access().mode!=="preview"&&accounts.request("launch",{owner:accounts.user.id,game:id,race:false,day:dayKey()})
  ]);
  if(mission.withStyles)await style("omega/"+entry.key+".css");
  if(signal.aborted)return;
  document.title=mission.title+" · "+game.name+" · Cereora";
  const el=shell(root,game.name,["lab/"+labs[game.lab].id,"Lab"],
    glyph("help","How to play","info")+glyph("book","Mission log","book")+button("pause",'<svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M6 3v12m6-12v12" fill="none" stroke="currentColor" stroke-width="3"/></svg>',"om-icon",'aria-label="Pause" title="Pause"'));
  el.style.setProperty("--accent",mission.accent);
  el.classList.toggle("om-still",!!reduced);
  const $=q=>el.querySelector(q),panel=$(".om-panel"),hud=$(".om-hud"),dialog=$("dialog"),canvas=$("canvas");
  const on=(target,type,fn)=>target.addEventListener(type,fn,{signal});
  const renderer=create(canvas,{reduced});
  const records=history().slice();
  let allRecovered=count===7;
  let save=entry.save,level=save.run?.level||Math.min(5,save.cleared+1),page,report,ghost=[],frame={},controller;
  let raf,last=0,pulse=0,time=0,x=0,y=0,started=0,locking=false;
  let audio,volume=Math.round(Math.min(100,Math.max(0,Number(settings.volume)||0)));
  let playingTest=null;
  const stage=()=>mission.levels[level-1];
  const quitRound=()=>{controller?.abort();controller=null};
  const warn=()=>$(".om-error").hidden=false;
  const saveState=next=>{
    save={...next,at:Date.now()};
    if(save.cleared===5&&memories.every(m=>m.id===id||m.save.cleared===5))allRecovered=true;
    if(!write(key,save))warn();
  };
  const draw=t=>{
    if(signal.aborted)return;
    raf=requestAnimationFrame(draw);
    if(document.hidden||dialog.open||t-last<(reduced?70:32))return;
    const dt=Math.min((t-last)/1000,.08);last=t;time+=dt;
    const progress=page==="end"?1:(report?.log.length||(save.run?.level===level?save.run.log.length:0))/stage().rounds;
    renderer.render({time,level,pulse:reduced?0:pulse,progress:Math.min(progress,1),x,y,playing:page==="play",frame});
    pulse*=Math.exp(-dt*2.4);
  };
  on(el,"pointermove",e=>{
    if(reduced)return;
    const b=canvas.getBoundingClientRect();
    x=Math.max(-1,Math.min(1,2*(e.clientX-b.left)/b.width-1));
    y=Math.max(-1,Math.min(1,2*(e.clientY-b.top)/b.height-1));
  });
  function show(next,html){
    page=el.dataset.page=next;
    $(".om-bar [data-om=pause]").hidden=next!=="play";
    hud.textContent=page==="play"?"":("Memory "+num(index+1)+"   /   "+stage().name);
    panel.innerHTML=html;panel.scrollTop=0;
    el.focus({preventScroll:true});
  }
  const modeLabel=()=>tag("Level "+num(level)+"  /  "+stage().name);
  const memoryLink=()=>'<a class="om-link" href="#/omega">'+icon("layers",15)+' Black box · '+memories.filter(m=>(m.id===id?save:m.save).cleared===5).length+'/7</a>';
  const controls=()=>`<div class="om-mix">
    <label>${icon("volume",16)}<span class="sr-only">Listening volume</span><input type="range" min="0" max="100" value="${volume}" aria-label="Listening volume"><output>${volume}%</output></label>
    ${button("left","Test L","om-test")}${button("right","Test R","om-test")}
    <small role="status">Use headphones. Test both sides before starting.</small></div>`;
  if(save.run&&save.run.log.length>=mission.levels[save.run.level-1].rounds)saveState({...save,run:null});
  function menu(){
    quitRound();frame={};report=null;pulse=0;
    const resume=level===save.run?.level;
    const selected=stage(),played=level<=save.cleared;
    const action=resume?"Resume · "+(save.run.log.length+1)+" of "+selected.rounds:played?"Replay level "+num(level):"Start level "+num(level);
    const tracks=mission.levels.map(({name},i)=>{
      const locked=i>save.cleared;
      return button("level",`<b>${locked?icon("lock",14):i<save.cleared?icon("check",15):num(i+1)}</b>`,"om-node",
        `data-level="${i+1}" aria-pressed="${level===i+1}" aria-label="Level ${i+1} · ${esc(name)}${locked?" locked":""}" ${locked?"disabled":""}`);
    }).join("");
    show("menu",tag("Memory "+num(index+1)+"  /  Omega")+
      '<h1>'+caption(mission.title)+'</h1>'+
      '<p class="om-lead">'+mission.intro+'</p>'+
      '<div class="om-track">'+tracks+'</div>'+
      '<div class="om-section"><strong>'+num(level)+' · '+selected.name+'</strong><small>'+(played?"Best "+save.best[level-1]:threshold(selected.rounds)+" needed")+" / "+selected.rounds+'</small></div>'+
      '<p>'+selected.story+'</p>'+(mission.audio?controls():"")+
      go("start",action)+(allRecovered?'<small>Your pilot echo follows the best recorded run for this level.</small>':"")+
      row(memoryLink(),'<a class="om-link" href="#/exercise/'+id+'/classic">Classic '+icon("arrow",15)+'</a>'));
  }
  async function enable(){
    if(!mission.audio)return true;
    const status=$(".om-mix small");
    const say=msg=>{if(status)status.textContent=msg;else prompt("Audio unavailable","<p>"+msg+"</p>",button("leave","Return to levels"))};
    if(!volume){say("Raise the listening volume before starting.");return false}
    try{
      audio??=new (window.AudioContext||window.webkitAudioContext)();
      if(audio.state!=="running")await audio.resume();
      if(audio.state!=="running")throw Error("Audio asleep");
      return !signal.aborted;
    }catch{say("Enable sound on your device and try again.");return false}
  }
  function testSound(key){
    playingTest?.stop();
    const a=audio.createOscillator(),g=audio.createGain(),pan=audio.createStereoPanner?.(),t=audio.currentTime;
    a.frequency.value=440;g.gain.value=.0001;
    g.gain.exponentialRampToValueAtTime(.23*volume/100,t+.04);
    g.gain.exponentialRampToValueAtTime(.0001,t+.45);
    a.connect(g);
    if(pan){pan.pan.value=key==="left"?-1:1;g.connect(pan);pan.connect(audio.destination)}
    else g.connect(audio.destination);
    a.start();a.stop(t+.5);playingTest=a;
    a.onended=()=>{a.disconnect();g.disconnect();pan?.disconnect();if(playingTest===a)playingTest=null};
    $(".om-mix small").textContent=pan?(key==="left"?"Left":"Right")+" channel · Repeat to compare.":"Stereo panning unavailable in this browser.";
  }
  function prompt(title,html,footer=button("close","Close")){
    if(page==="play")quitRound();
    dialog.innerHTML='<h2 id="om-heading">'+title+'</h2>'+html+footer;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function pause(){
    if(dialog.open||page!=="play")return;
    prompt("Paused","<p>Completed rounds are saved. Resume to restart this round with the same challenge.</p>",go("close","Resume")+button("leave","Save and return to levels"));
  }
  function book(){
    const log=report?.log||(save.run?.level===level?save.run.log:[])||[];
    const rows=log.map((t,j)=>`<li><b>${num(j+1)} · ${t.correct?"Correct":"Miss"} · ${esc(t.tag)}</b><p>${esc(t.detail)}</p></li>`).reverse().join("");
    const summary=mission.levels.map((v,i)=>`<div class="om-section"><span>${num(i+1)} · ${v.name}</span><small>${i<save.cleared?save.best[i]+" / "+v.rounds:i===save.cleared?"Open":"Locked"}</small></div>`).join("");
    prompt("Mission log",summary+(save.cleared===5?'<p class="om-note">'+mission.ending+'</p>':"")+
      (rows?'<h3>Current level</h3><ol class="om-list">'+rows+'</ol>':""));
  }
  function play(){
    if(signal.aborted||!save.run)return;
    quitRound();frame={};report=null;
    controller=new AbortController();
    const scope=controller.signal,run=save.run,seed=roundSeed(run),i=run.log.length,total=stage().rounds;
    show("play",'<div class="om-section">'+modeLabel()+'<small>'+num(i+1)+' / '+num(total)+'</small></div>'+
      meter(run.log,total)+'<div class="om-play"></div>');
    const later=(fn,ms)=>{
      if(scope.aborted)return;
      const timer=setTimeout(()=>{if(!scope.aborted)fn()},ms);
      scope.addEventListener("abort",()=>clearTimeout(timer),{once:true});
    };
    started=now();
    const finish=input=>{
      if(scope.aborted||signal.aborted||save.run!==run)return;
      const result=settle(save,seed,total,input,now()-started);
      if(!result)return;
      quitRound();report=result;pulse=result.row.correct?1:-1;
      saveState(result.next);
      if(result.done){
        const stamp=new Date(),s=session(id,mission,run,result,stamp,dayKey(stamp)),all=history();
        if(!all.some(a=>a.id===s.id)&&!write("sessions",[s,...all]))warn();
        records.unshift(s);
      }
      feedback(result);
    };
    round({level,index:i,total,seed,random:sequence(seed),prior:run.log.map(t=>({...t})),host:$(".om-play"),scene:v=>{if(!scope.aborted)frame=v||{}},
      finish,signal:scope,later,audio,volume:volume/100,settings,reduced});
  }
  function meter(log,total){
    return '<div class="om-meter" aria-hidden="true">'+Array.from({length:total},(_,i)=>'<i class="'+(i<log.length?log[i].correct?"ok":"miss":i===log.length?"now":"")+'"></i>').join("")+'</div>';
  }
  function comparison(log){
    if(!ghost.length)return "";
    const score=hits(ghost.slice(0,log.length));
    return '<div class="om-echo">'+icon("players",18)+' You '+hits(log)+' &nbsp; · &nbsp; Pilot echo '+score+'</div>';
  }
  function feedback({score,row:t,done,log}){
    const total=stage().rounds;
    show("feedback",modeLabel()+meter(log,total)+
      '<h2 class="'+(t.correct?"om-good":"om-bad")+'" role="status">'+(t.correct?"Correct":"Missed")+'</h2>'+
      '<p class="om-lead">'+esc(t.detail)+'</p>'+
      '<div class="om-section"><strong>'+score+' / '+log.length+' correct</strong><small>'+threshold(total)+' needed · '+(total-log.length)+' left</small></div>'+
      comparison(log)+go("next",done?"See result":"Next round")+button("levels","Levels","om-link"));
  }
  function end(){
    frame={};
    const {won,score,log}=report,last=level===5&&won,full=last&&memories.every(m=>m.id===id||m.save.cleared===5);
    const action=last?'<a class="om-primary" href="#/omega">'+(full?"Reconstruct the pilot":"Open the black box")+icon("arrow",17)+'</a>':
      go(won?"advance":"retry",won?"Next · "+mission.levels[level].name:"Retry level");
    const detail=last?mission.ending:won?mission.levels[level].story:
      "Get "+threshold(log.length)+" correct to advance. Check the mission log to see which rounds to revisit.";
    const errors=log.filter(t=>!t.correct).map(t=>t.tag);
    show("end",modeLabel()+'<h2>'+(last?"Memory restored":clearLabel(log.length-score,won))+'</h2>'+
      '<p class="om-lead">'+detail+'</p>'+meter(log,log.length)+
      '<div class="om-section"><strong>'+score+' / '+log.length+' correct</strong><small>Level '+level+' of 5</small></div>'+
      comparison(log)+(errors.length?'<small>Review · '+esc([...new Set(errors)].join(" / "))+'</small>':"")+action+
      row(button("book","Mission log"),button("levels","Levels"))+memoryLink());
  }
  async function begin(replace=false){
    if(save.run&&save.run.level!==level&&!replace){
      return prompt("Change level?","<p>This will replace your unfinished run of "+mission.levels[save.run.level-1].name+". Your cleared levels stay unlocked.</p>",button("close","Keep checkpoint")+go("replace","Change level"));
    }
    if(!await enable()||signal.aborted)return;
    playingTest?.stop();
    if(replace||!save.run)saveState(start(save,level,rand(),dateId()));
    ghost=allRecovered?echo(records,id,mission,level):[];
    play();
  }
  async function act(b){
    const key=b.dataset.om;
    if(dialog.open&&!dialog.contains(b))return;
    if(key==="pause")return pause();
    if(key==="book")return book();
    if(key==="help")return prompt("How to play",'<p>'+mission.help+'</p><p>'+stage().story+'</p><small>Complete '+threshold(stage().rounds)+' of '+stage().rounds+' rounds correctly to advance. Each answer saves automatically. Opening the log or pausing restarts only the current round.</small>');
    if(key==="close"){
      dialog.close();
      if(page==="play"&&await enable())play();
      return;
    }
    if(key==="leave"||key==="levels"){dialog.close();menu();return}
    if(key==="left"||key==="right"){if(await enable())testSound(key);return}
    if(key==="level"){level=+b.dataset.level;menu();return}
    if(key==="replace"){dialog.close();return begin(true)}
    if(key==="start"||key==="retry")return begin();
    if(key==="advance"){level++;menu();return}
    if(key==="next"&&report){
      if(report.done)return end();
      if(await enable()&&!signal.aborted)play();
    }
  }
  on(el,"input",e=>{
    if(!e.target.matches(".om-mix input"))return;
    volume=+e.target.value;$(".om-mix output").textContent=volume+"%";
  });
  on(el,"click",async e=>{
    const b=e.target.closest("button[data-om]");
    if(!b||b.disabled||locking)return;
    locking=true;
    try{await act(b)}finally{locking=false}
  });
  on(window,"keydown",e=>{if(e.key==="Escape"&&!dialog.open){e.preventDefault();pause()}});
  on(dialog,"cancel",e=>{if(page==="play"){e.preventDefault();dialog.querySelector("[data-om=close],[data-om=leave]")?.click()}});
  on(document,"visibilitychange",()=>{if(document.hidden){pause();playingTest?.stop()}});
  signal.addEventListener("abort",()=>{
    quitRound();cancelAnimationFrame(raf);renderer.dispose();audio?.close().catch(()=>{});
    if(dialog.open)dialog.close();
  },{once:true});
  menu();raf=requestAnimationFrame(draw);
}
