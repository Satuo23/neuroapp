import {settings,esc,history,read,write} from "../modules/data.js";
import {icon} from "../modules/icons.js";
import * as state from "../modules/frontier-state.js";
import {memoryKey,tapes} from "../omega/catalog.js";
import {profileFor,simulate,reply} from "./model.js";
import {choose,restore,trained,complete,ready,games,editTimeline} from "./state.js";
import {access} from "../modules/membership.js";
import {portal,search,whereabouts} from "./search.js";
import {create as software} from "./software.js";
const {adventure}=state.newSave.other?state:await import("../modules/frontier-state.js?launch=other");
const pct=n=>n==null?"—":Math.round(n*100)+"%";
const num=n=>String(n).padStart(2,"0");
const tag=t=>`<div class="oy-tag">${t}</div>`;
const btn=(act,t,cls="oy-alt",more="")=>`<button type="button" data-oy="${act}" class="${cls}" ${more}>${t}</button>`;
const go=(act,t)=>btn(act,t+icon("arrow",18),"oy-go");
const line=(a,b)=>`<div class="oy-line"><span>${a}</span><strong>${b}</strong></div>`;
const paths=["instinct","precision","harmony"];
const colours=["#c2a7ff","#ff967e","#74dfff","#bda4ff"];
const endings=["Original","Merge","Release","Recreate"];
const endingsText=["","Your active simulation blends with your recorded profile. This hybrid sets the pace of your next duels.","Your rival gains one simulated training step each day, up to ten. Its progress is calculated when you return.","A new double starts with a clean slate. Earlier records remain in your history and your previous double is archived."];
const titles=["Mirror duel","Neural Fusion","Creator Trial"];
const glyphs=["bolt","layers","cube"];
export async function enter(root,signal,route,style){
  await Promise.all(["view",...games].map(k=>style("other/"+k+".css")));
  if(signal.aborted)return;
  document.title="The Other You · The Omega Paradox · Cereora";
  const reduced=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  const count=tapes.filter(([id])=>adventure(read,memoryKey(id)).cleared===5).length;
  const sessions=history();
  let save=adventure(read,"other"),mode="idle",region=0,pulse=0,x=0,y=0,accent=colours[save.path],profile;
  let marks=0,frame=0,last=0,time=0,renderer,soft=false,view,screen,ctx,conversation=[],speak=false;
  const on=(t,key,fn)=>t.addEventListener(key,fn,{signal});
  const recent=()=>save.ending===3?sessions.filter(s=>Date.parse(s.date)>save.since):sessions;
  const refresh=()=>{
    const reset=save.ending===3;
    profile=profileFor(reset?sessions.filter(s=>Date.parse(s.date)>save.since):sessions,"current",save.traces);
    return profile;
  };
  function active(){
    if(!save.path)return profile;
    const i=save.path-1,p=simulate(profile,paths[i],trained(save,i));
    if(save.ending!==1)return p;
    return {...p,accuracy:(profile.accuracy+p.accuracy)/2,rt:Math.round((profile.rt+p.rt)/2)};
  }
  refresh();
  root.innerHTML=`<main class="oy-shell" tabindex="-1">
   <header class="oy-bar"><a href="#/omega">${icon("back",16)} Omega</a>
   <strong>${icon("network",20)} The Other You</strong><div>
   ${btn("home",icon("grid",17),"oy-icon",'aria-label="Echo chamber" hidden')}
   ${btn("info",icon("info",17),"oy-icon",'aria-label="About your double"')}</div></header>
   <div class="oy-world"><div class="oy-art"><canvas aria-hidden="true"></canvas>
   <div class="oy-id"></div></div><section class="oy-panel" aria-label="The Other You"></section></div>
   <span role="status" class="oy-warning" hidden>Storage unavailable. Stay in this tab to keep progress.</span>
   <dialog aria-label="Mission controls"></dialog></main>`;
  const el=root.querySelector(".oy-shell"),$=s=>el.querySelector(s),panel=$(".oy-panel"),dialog=$("dialog");
  let canvas=$("canvas");
  el.classList.toggle("oy-still",!!reduced);
  function sync(next){
    save={...next,at:Date.now()};
    if(!write("other",save))$(".oy-warning").hidden=false;
    refresh();
  }
  function fallback(){
    if(soft||signal.aborted)return;
    soft=true;const old=canvas;canvas=old.cloneNode(false);old.replaceWith(canvas);renderer?.dispose();
    renderer=software(canvas,{reduced});canvas.dataset.renderer="canvas";
  }
  if(!window.WebGL2RenderingContext)fallback();
  else import("./avatar.js").then(m=>{
    if(signal.aborted||soft)return;
    const a=m.create(canvas,{reduced,onError:fallback});
    if(soft){a.dispose();return}
    renderer=a;canvas.dataset.renderer="webgl";
  }).catch(fallback);
  function draw(t){
    if(signal.aborted)return;
    frame=requestAnimationFrame(draw);
    if(!renderer||document.hidden||dialog.open||t-last<(reduced?115:soft?39:28))return;
    const dt=Math.min(80,t-last)*.001;time+=dt;last=t;
    try{renderer.render({time,mode,marks,x,y,region,weights:profile.weights,accent,pulse:reduced?0:pulse})}
    catch{if(!soft)fallback();else{renderer.dispose();renderer=null}}
    pulse*=Math.exp(-2.7*dt);
  }
  on(el,"pointermove",e=>{
    if(reduced)return;
    const b=canvas.getBoundingClientRect();
    x=Math.max(-1,Math.min(1,2*(e.clientX-b.left)/b.width-1));
    y=Math.max(-1,Math.min(1,2*(e.clientY-b.top)/b.height-1));
  });
  function scene(v){
    if(v.marks!==undefined)marks=v.marks;
    if(typeof v.pulse==="number")pulse=v.pulse;
    if(v.accent){accent=v.accent;el.style.setProperty("--accent",accent)}
  }
  function show(name,html,pose="idle"){
    view?.abort();view=new AbortController();
    if(speak)window.speechSynthesis?.cancel();
    dialog.close();screen=name;mode=pose;
    el.dataset.screen=name;el.dataset.mode=mode;
    scene({accent:colours[save.path]});
    $(".oy-id").textContent=(profile.n?"Echo ":"Demo ")+num(save.generations+1)+"  /  "+(save.path?paths[save.path-1]:profile.style);
    $('[data-oy=home]').hidden=name==="home";
    $('[data-oy=info]').innerHTML=games.includes(name)?'<svg width="18" height="18" viewBox="0 0 18 18"><path stroke="currentColor" stroke-width="3" d="M6 3v12m6-12v12"/></svg>':icon("info",17);
    $('[data-oy=info]').setAttribute("aria-label",games.includes(name)?"Pause":"About your double");
    panel.innerHTML=html;panel.scrollTop=0;el.focus({preventScroll:true});
  }
  const stats=p=>line("Accuracy",pct(p.accuracy))+line("Response",p.timed||p.simulated?Math.round(p.rt)+" ms":"No timed calls");
  const back=()=>btn("home","Back to the chamber","oy-text");
  const trail=search({show,scene,profile:active,recent,save:()=>save,panel,warn:()=>$(".oy-warning").hidden=false});
  function home(){
    const label=ready(save,count)?"The eighth memory":count+"/7 memories · "+save.wins.filter(Boolean).length+"/3 wins";
    show("home",tag("The Omega Paradox  /  Echo chamber")+
      '<h1>The Other <em>You</em></h1>'+
      '<p>'+(profile.n?esc(profile.style)+" · "+profile.n+" scored decision"+(profile.n===1?"":"s")+". "+(profile.uncertain?"Early estimate. Play to refine it.":"Your double changes as you play."):"Meet a starter double. Finish a duel or training game to give it your playing style.")+'</p>'+
      portal()+
      '<div class="oy-menu">'+[["brain","Living brain","atom","7 regions"],["paths","Timelines","network",save.path?paths[save.path-1]:access().full?"3 futures":"Try Instinct"],["talk","Talk","waves","Ask your echo"]].map(([k,t,g,l])=>btn(k,icon(g,21)+"<strong>"+t+"</strong><small>"+l+"</small>","oy-tile")).join("")+'</div>'+
      '<div class="oy-games">'+games.map((g,i)=>btn(g,icon(glyphs[i],22)+'<span><strong>'+titles[i]+'</strong><small>'+["Face your past self","Pilot together","Sora’s identity test"][i]+'</small></span>'+(save.wins[i]?"<b>✓ "+save.wins[i]+"</b>":"")+icon("chev",17),"oy-game")).join("")+'</div>'+
      btn("memory",icon(ready(save,count)?"star":"lock",16)+" "+label,"oy-go"));
  }
  function brain(){
    const a=profile.regions[region];
    show("brain",tag("Neural map  /  "+num(region+1))+"<h2>"+a.name+"</h2>"+
      '<div class="oy-options">'+profile.regions.map((r,i)=>btn("region",r.name,"",`data-i="${i}" aria-pressed="${region===i}"`)).join("")+'</div>'+
      '<div class="oy-note">'+(a.n?line("Scored decisions",a.n)+line("Accuracy",pct(a.accuracy))+line("Response time",a.rt?Math.round(a.rt)+" ms":"—"):"No scored decisions in this region yet.")+'</div>'+
      '<h3>'+esc(profile.n?profile.style:"Starter profile")+'</h3>'+
      (profile.n?'<div class="oy-bars">'+profile.styles.map(s=>`<div><span>${esc(s.name)}</span><i><b style="width:${pct(s.value)}"></b></i></div>`).join("")+'</div>':"")+
      '<small>'+esc(profile.source||"Recent game results")+' · '+(profile.uncertain?"Early estimate. ":"")+'The lights describe game results. They do not measure brain activity.</small>'+back(),"brain");
    pulse=.75;
    $(".oy-id").textContent=a.name+"  /  "+(a.n?pct(a.accuracy):"No data");
  }
  function timelines(){
    const {full,mode}=access();
    if(!full){
      const opponent=simulate(profile,"instinct",trained(save,0));
      show("paths",tag("Parallel timelines · Free")+"<h2>Meet Instinct</h2>"+
        "<p>What if you reacted faster? Try this simulated rival, then compare it with your original double.</p>"+
        '<div class="oy-note">'+line("Projected accuracy",pct(opponent.accuracy))+line("Response time",Math.round(opponent.rt)+" ms")+"</div>"+
        '<div class="oy-options">'+["Original","Instinct"].map((name,i)=>btn("select",name,"oy-alt",`data-i="${i}" aria-pressed="${save.path===i}"`)).join("")+"</div>"+
        go("duel","Duel "+["Original","Instinct","Precision","Harmony"][save.path])+
        (save.path>1?"<small>Your selected rival is saved. Switching away requires Pro to select it again.</small>":"")+
        '<div class="oy-note"><h3>Train your rivals</h3><p>Unlock Precision and Harmony with Pro. Train all three rivals and see how their speed and accuracy change.</p></div>'+
        '<a href="#/membership" class="oy-alt">Explore Pro</a>'+back());
      return;
    }
    const rows=paths.map((path,i)=>{
      const n=trained(save,i),p=simulate(profile,path,n);
      return `<div class="oy-path" style="--path:${colours[i+1]}">${btn("select","<strong>"+["Instinct","Precision","Harmony"][i]+"</strong><small>"+[ "Faster calls","More care","Balance"][i]+"</small>","oy-select",`data-i="${i+1}" aria-pressed="${save.path===i+1}"`)}
        <span>${pct(p.accuracy)}<small>${Math.round(p.rt)} ms</small></span>
        ${btn("train",n===10?"Max":"Train +","oy-alt",`data-i="${i}" ${n===10?"disabled":""}`)}
        <div><i style="width:${n*10}%"></i></div></div>`;
    }).join("");
    show("paths",tag("Parallel timelines")+"<h2>Three futures</h2><p>Train one strategy, then select its name to use it in your next duel.</p>"+
      rows+'<small>Simulated trade-offs based on '+(profile.n?"your recent games":"a starter profile")+'. These are fictional opponents. Training does not change your actual results.</small>'+
      '<div class="oy-row">'+btn("select","Original","oy-alt",'data-i="0"')+go("duel","Duel")+'</div>'+
      (mode==="preview"?'<a href="#/membership" class="oy-text">About the Pro preview</a>':"")+back());
  }
  const localVoice=()=>window.speechSynthesis?.getVoices().find(v=>v.localService&&v.lang.startsWith("en"));
  function talk(text){
    if(text){
      const answer=/^where (are you|is my double)\??$/i.test(text)?whereabouts():String(reply(text,profile,recent()));
      conversation.push([text,answer]);conversation=conversation.slice(-12);
    }
    show("talk",tag("Echo channel  /  Local dialogue")+
      '<h2>Talk to your double</h2><div class="oy-chat" aria-live="polite">'+
      (conversation.length?conversation.map(([q,a])=>'<b>'+esc(q)+'</b><p>'+esc(a)+'</p>').join(""):'<p>'+esc(profile.insights[0]||"Let’s play a duel. I’ll learn from the decisions you make.")+'</p>')+'</div>'+
      '<div class="oy-options">'+["Where are you?","My style","My weak spots","Last game","Training advice"].map(q=>btn("ask",q,"")).join("")+'</div>'+
      '<form><input aria-label="Message your echo" maxlength="240" placeholder="Ask about your play…" required><button type="submit" aria-label="Send">'+icon("arrow",18)+'</button></form>'+
      '<small>Replies use game statistics and built-in dialogue. Your messages stay in this tab.</small>'+
      (localVoice()?btn("voice",speak?"Voice on":"Voice off","oy-alt"):"")+back(),"talk");
    const stream=$(".oy-chat");stream.scrollTop=stream.scrollHeight;
    if(text&&speak&&localVoice()){
      const u=new SpeechSynthesisUtterance(conversation.at(-1)[1]);u.voice=localVoice();u.volume=settings.volume/100;window.speechSynthesis.speak(u);
    }
    pulse=.9;
  }
  function memory(){
    const unlocked=ready(save,count);
    show("memory",tag("Black box  /  08")+'<h2>'+(unlocked?"Which one is real?":"The eighth memory")+'</h2>'+
      (unlocked?'<p>“If I can learn to play like you, what makes you the original?”</p>'+endings.slice(1).map((a,i)=>btn("choose",'<strong>'+a+'</strong><small>'+endingsText[i+1]+'</small>',"oy-fate",'data-i="'+(i+1)+'"')).join(""):
       '<p>Restore the seven flight records and earn one win in each challenge to open the final memory.</p><a class="oy-alt" href="#/omega">Flight recorder · '+count+'/7</a>'+
       games.map((g,i)=>btn(g,titles[i]+" · "+(save.wins[i]?"Won":"Play"))).join(""))+
      (save.archive.length?'<h3>Previous doubles</h3>'+save.archive.map((a,i)=>btn("restore","Echo "+num(a.gen+1)+" · "+endings[a.ending],"oy-alt",'data-i="'+i+'"')).join(""):"")+back(),"ascend");
  }
  function confirm(i){
    dialog.innerHTML="<h2>"+endings[i]+"</h2><p>"+endingsText[i]+"</p><small>The last six versions can be restored. Game history and wins stay intact.</small>"+btn("accept","Confirm "+endings[i],"oy-go",'data-i="'+i+'"')+btn("close","Cancel");
    dialog.showModal();
  }
  function info(){
    if(screen==="signal"){
      dialog.innerHTML="<h2>Lost Signal</h2><p>Find your double on Aurelia, decode three star patterns, then choose gates your double won’t predict. You can resume at any stop. Leaving a gate round restarts its five turns.</p>"+btn("close","Continue");
      dialog.showModal();return;
    }
    const play=games.includes(screen);
    if(play)view.abort();
    dialog.innerHTML=play?"<h2>Paused</h2><p>This challenge will restart. Completed challenges are saved.</p>"+go(screen,"Restart challenge")+btn("home","Back to chamber"):
      "<h2>Your double</h2><p>Your profile uses recorded gameplay. A simulation generates new choices and response times. The Creator Trial compares real decisions with a simulation.</p><p>All three challenges are open. Winning them and recovering seven memories unlocks the final choice.</p>"+btn("close","Continue");
    dialog.showModal();
  }
  async function play(key){
    show(key,'<p>Opening challenge…</p>',key);
    const scope=view.signal;
    let audio=null;
    if(key==="fusion"&&settings.volume){
      try{ctx??=new (window.AudioContext||window.webkitAudioContext)();await ctx.resume();audio=ctx}catch{}
    }
    const mod=await import("./"+key+".js");
    if(scope.aborted)return;
    panel.innerHTML="";
    const later=(f,ms)=>{
      const timer=setTimeout(()=>{if(!scope.aborted)f()},ms);
      scope.addEventListener("abort",()=>clearTimeout(timer),{once:true});
    };
    function finish(result){
      if(scope.aborted)return;
      sync(complete(save,key,result));const i=games.indexOf(key);
      show("result",tag(titles[i])+ "<h2>"+(result.won?"Signal matched":"Try again")+"</h2>"+
        '<p>'+esc(result.detail)+'</p>'+line("Score",Math.round(result.score)+" / 100")+line("Best",save.best[i]+" / 100")+
        (ready(save,count)?go("memory","Open memory 08"):"")+btn(key,"Play again")+back(),result.won?"ascend":"idle");
      pulse=result.won?1:-1;
    }
    mod.mount({host:panel,signal:scope,history:recent(),profile:active(),save,finish,scene,later,audio,volume:settings.volume/100});
  }
  on(el,"submit",e=>{e.preventDefault();const q=e.target.querySelector("input")?.value.trim();if(q)talk(q)});
  on(el,"click",e=>{
    const b=e.target.closest("[data-oy]");if(!b||b.disabled)return;
    const k=b.dataset.oy,i=Number(b.dataset.i);
    if(games.includes(k)){play(k).catch(err=>{console.error(err);if(!signal.aborted&&screen===k)show("error","<p>Reconnect to load this challenge.</p>"+back())});return}
    switch(k){
      case "home":home();break;
      case "signal":trail.handle(b);break;
      case "close":dialog.close();break;
      case "info":info();break;
      case "brain":brain();break;
      case "region":region=i;brain();break;
      case "paths":timelines();break;
      case "train":
      case "select":{
        const next=editTimeline(save,k,i,access().full);
        if(next!==save){sync(next);pulse=1}
        timelines();break
      }
      case "talk":talk();break;
      case "ask":talk(b.textContent);break;
      case "voice":speak=!speak;talk();break;
      case "memory":memory();break;
      case "choose":confirm(i);break;
      case "accept":sync(choose(save,count,i));conversation=[];show("fate",tag("Memory 08  /  "+endings[i])+"<h2>Echo "+num(save.generations+1)+" online</h2><p>"+endingsText[i]+"</p>"+go("duel","Meet your double")+back(),"ascend");pulse=1;break;
      case "restore":sync(restore(save,i));conversation=[];home();break;
    }
  });
  on(dialog,"cancel",e=>{if(games.includes(screen)){e.preventDefault();home()}});
  on(document,"visibilitychange",()=>{if(document.hidden&&games.includes(screen)&&!dialog.open)info()});
  on(window,"keydown",e=>{if(e.key==="Escape"&&!dialog.open){e.preventDefault();if(games.includes(screen))info();else home()}});
  signal.addEventListener("abort",()=>{view?.abort();cancelAnimationFrame(frame);renderer?.dispose();ctx?.close().catch(()=>{});if(speak)window.speechSynthesis?.cancel();if(dialog.open)dialog.close()},{once:true});
  if(route==="other/timelines")timelines();else if(route==="other/signal")trail.open();else home();
  frame=requestAnimationFrame(draw);
}
