import {read,write,history,settings,dayKey} from "../modules/data.js";
import {access} from "../modules/membership.js";
import {icon} from "../modules/icons.js";
import * as states from "../modules/frontier-state.js";
import {soundscape} from "../mimic/audio.js";
import {create as software} from "./software.js";
import {specimen,designer,describe} from "./specimen.js";
import {levels,laws,traits,labels,candidates,previous,begin,streak,probe,answer,cleared} from "./model.js";
const {adventure}=states.newSave.alien?states:await import("../modules/frontier-state.js?launch=alien");
const num=i=>String(i).padStart(2,"0");
const btn=(key,title,cls="ai-alt",extra="")=>`<button type="button" data-ai="${key}" class="${cls}" ${extra}>${title}</button>`;
const go=(key,title)=>btn(key,title+icon("arrow",19),"ai-go");
const note=(text,tone="neutral")=>`<div role="status" class="ai-note" data-tone="${tone}">${text}</div>`;
const kicker=text=>`<div class="ai-kicker">${text}</div>`;
const outcome=a=>a?"Accepted":"Refused";
const pair=(a,b)=>`<div class="ai-row">${a+b}</div>`;
const uid=()=>"alien-"+(crypto.randomUUID?.()??Date.now()+"-"+Math.floor(Math.random()*1e8));
const random=()=>crypto.getRandomValues(new Uint32Array(1))[0];
const mini=(n,id)=>`<div class="ai-mini">${specimen(n,id)}</div>`;
export async function enter(root,signal,route,loadGameStyle){
  const accounts=globalThis.NeuroforgeAccounts;
  await Promise.all([loadGameStyle("alien/scene.css"),loadGameStyle("alien/specimen.css"),
    accounts.user&&access().mode!=="preview"&&accounts.request("launch",{owner:accounts.user.id,game:25,race:false,day:dayKey()})]);
  if(signal.aborted)return;
  document.title="Alien Intelligence · Rule Architect · Cereora";
  const reduced=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  const audio=soundscape(settings);
  let save=adventure(read,"alien"),r=save.run,level=r?.level??Math.min(5,save.cleared+1);
  let page,object=0,msg="",op="and",first=3,second=1,started=0;
  let progress=0,pulse=0,x=0,y=0,raf,renderer,soft=false,time=0,last=0;
  root.innerHTML=`<main class="ai-shell${reduced?" ai-still":""}" tabindex="-1">
   <header class="ai-bar"><a href="#/lab/flexibility">${icon("back",18)} Lab</a>
    <strong>${icon("cube",20)} Rule Architect</strong><div>
    ${btn("help",icon("info",18),"",'aria-label="How to play"')}
    ${btn("sound",icon("volume",17),"",'aria-label="Sound"')}
    ${btn("menu",icon("layers",18),"",'aria-label="Save and return to levels" hidden')}</div></header>
   <div class="ai-stage"><div class="ai-visual"><canvas aria-hidden="true"></canvas><div class="ai-caption"></div></div>
   <section class="ai-panel" aria-label="Experiment controls"></section></div>
   <div role="status" class="ai-error" hidden>Storage unavailable. Stay in this tab to keep playing.</div>
   <dialog class="ai-dialog" aria-labelledby="alien-heading"></dialog></main>`;
  const $=q=>root.querySelector(q),shell=$(".ai-shell"),panel=$(".ai-panel"),dialog=$("dialog");
  let canvas=$("canvas");
  function fallback(){
    if(signal.aborted||soft)return;
    soft=true;
    const old=canvas;canvas=old.cloneNode(false);old.replaceWith(canvas);renderer?.dispose();
    renderer=software(canvas,{reduced});canvas.dataset.renderer="canvas";
  }
  if(!window.WebGL2RenderingContext)fallback();
  else import("./organism.js").then(m=>{
    if(signal.aborted||soft)return;
    const view=m.create(canvas,{reduced,onError:fallback});
    if(soft){view.dispose();return}
    renderer=view;canvas.dataset.renderer="webgl";
  }).catch(fallback);
  function render(now){
    if(signal.aborted)return;
    raf=requestAnimationFrame(render);
    if(!renderer||document.hidden||now-last<(reduced?120:soft?40:23))return;
    const dt=Math.min(.08,(now-last)/1000);last=now;time+=dt;
    try{renderer.render({time,level,pulse:reduced?0:pulse,progress,x,y,asking:page==="teach"||page==="predict"})}
    catch{if(!soft)fallback();else{renderer.dispose();renderer=null}}
    pulse*=Math.exp(-dt*2.6);
  }
  shell.addEventListener("pointermove",e=>{
    if(reduced)return;
    const box=canvas.getBoundingClientRect();
    x=Math.min(1,Math.max(-1,2*(e.clientX-box.left)/box.width-1));
    y=Math.min(1,Math.max(-1,2*(e.clientY-box.top)/box.height-1));
  },{signal});
  const warn=()=>$(".ai-error").hidden=false;
  function sync(next){
    save={...next,at:Date.now()};r=save.run;
    if(!write("alien",save))warn();
  }
  function show(next,html,caption){
    const changed=page!==next;
    shell.dataset.page=page=next;
    panel.innerHTML=html;
    if(changed){panel.scrollTop=0;shell.focus({preventScroll:true})}
    $('[data-ai="menu"]').hidden=page==="home";
    $(".ai-caption").textContent="Sora  /  "+caption;
    audio.setScene(({predict:"scan",teach:"mirror",build:"xray",end:"bay"})[next]||"idle",level);
  }
  function modal(title,body,buttons=btn("close","Continue")){
    dialog.innerHTML=`<h2 id="alien-heading">${title}</h2>${body}${buttons}`;
    dialog.showModal();dialog.scrollTop=0;
  }
  function home(){
    progress=save.cleared/5;msg="";
    const resume=r?.level===level;
    show("home",kicker("Rule Architect  ·  Contact "+num(level))+
      '<h1>Alien <em>Intelligence</em></h1>'+
      '<p class="ai-story">Sora has no words. Offer objects to discover its laws. Then switch sides and see if it can learn yours.</p>'+
      '<div class="ai-track">'+levels.map(([title],i)=>btn("level",`<b>${i<save.cleared?"✓":i>save.cleared?icon("lock",15):num(i+1)}</b><span>${title}</span>`,"",`data-level="${i+1}" aria-pressed="${level===i+1}" ${i>save.cleared?"disabled":""}`)).join("")+'</div>'+
      go("start",resume?"Resume · "+levels[level-1][0]:level<=save.cleared?"Replay · "+levels[level-1][0]:level===1?"Make first contact":"Begin · "+levels[level-1][0])+
      '<a class="ai-link" href="#/exercise/25/classic">Classic Rule Architect '+icon("arrow",14)+'</a>',num(level)+"  ·  "+levels[level-1][0]);
  }
  const title=()=>kicker("Contact "+num(level)+"  /  05")+"<h2>"+levels[level-1][0]+"</h2>";
  const journal=()=>btn("log","Notebook · "+r.log.length);
  function start(replace=false){
    if(r&&level!==r.level&&!replace)return modal("Change level?","<p>This replaces the current experiment. Completed levels stay unlocked.</p>",pair(btn("close","Cancel"),btn("replace","Replace")));
    msg="";started=performance.now();
    if(level===5&&(!r||replace))return build();
    if(!r||replace)sync({...save,run:begin(save,level,random(),uid())});
    object=previous(r);
    audio.cue("start",level);
    if(level===5||r.log.at(-1)?.[2]<2)return question();
    lab();
  }
  function lab(){
    const n=r.log.length,last=r.log.at(-1),pool=candidates(r);
    progress=streak(r)/3;
    const status=last?note(`<b>${outcome(last[1])}</b> · ${describe(last[0])}.${n===1&&object===last[0]?" Tap a trait to change it.":""}`,last[1]?"good":"bad"):"";
    show("lab",title()+'<p>'+levels[level-1][1]+'</p>'+
      (level===3&&!n?note("Previous specimen · "+describe(previous(r))):"")+
      designer(object)+status+
      `<div class="ai-meta"><span>${pool.length===1?"One law fits":pool.length+" possible laws"}</span><span>${n<2?"Run "+(2-n)+" more "+(n?"test":"tests"):"Predict 3 in a row"}</span></div>`+
      (n<2?go("test",n?"Test again":"Offer specimen"):pair(btn("test","Run test"),go("predict","Predict")))+
      pair(btn("hint","Suggest a test"),journal())+msg,"Observing");
  }
  function notebook(){
    const possible=candidates(r),teaching=level===5;
    const preview=possible.slice(0,6).map(i=>laws[i].name).join(" · ");
    modal("Field notebook",kicker(possible.length+" laws still fit")+
      (teaching?"<p>Sora is testing the remaining laws against your choices.</p>":
       `<p>${preview}${possible.length>6?" …":""}</p><small>Change one property and compare reactions. A green response means Sora accepted the specimen.</small>`)+
      (r.log.length?'<div class="ai-log">'+r.log.map(([n,yes,call],j)=>`<div>${mini(n,"log"+j)}<span><b>${j+1} · ${outcome(yes)}</b> ${call===2?"Test":teaching?"Your reply":call===yes?"Correct":"Miss"}<br>${describe(n)}${level===3?"<br>Compared with "+describe(j?r.log[j-1][0]:r.seed&31):""}</span></div>`).reverse().join("")+'</div>':"<p>Offer a specimen to record the first reaction.</p>"));
  }
  function question(){
    const teaching=level===5,pool=candidates(r),n=streak(r);
    progress=teaching?1-pool.length/110:n/3;
    object=probe(r,!teaching);
    show(teaching?"teach":"predict",kicker(teaching?"Roles reversed  /  Sora’s experiment":"Prediction  /  "+n+" of 3 correct in a row")+
      '<div class="ai-progress"><i style="width:'+100*progress+'%"></i></div>'+
      "<h2>"+(teaching?"Would you accept this?":"Will Sora accept it?")+"</h2>"+
      (teaching?note("Your private rule · <b>"+laws[r.law].name+"</b>"):level===3?note("Previous · "+describe(previous(r))):"")+
      `<div class="ai-card">${mini(object,"asked")}<div><b>Specimen ${num(r.log.length+1)}</b><span>${describe(object)}</span></div></div>`+
      msg+pair(btn("no",teaching?"Refuse":"No, refuse"),btn("yes",teaching?"Accept":"Yes, accept","ai-go"))+
      (teaching?journal():pair(btn("lab","Experiment"),journal()))+
      "<small>"+(teaching?"Sora is comparing "+pool.length+" possible rules. Reply according to your rule.":level===4?"Sora compares your calls with simple strategies and tests where they break.":"Get three predictions right in a row. You can return to the bench at any time.")+"</small>",teaching?"Studying you":"Awaiting prediction");
  }
  function play(call){
    const before=candidates(r).length,result=answer(r,object,call);
    if(result.retry){
      msg=note("That conflicts with your private rule. Check the traits and try again. Sora has not seen that reply.","bad");
      audio.cue("miss",level);return question();
    }
    const next=result.r,yes=result.truth,good=call===2?yes:result.ok;
    pulse=good?1:-1;audio.cue(good?"hit":"miss",level);
    if(result.won)return finish(next);
    if(next.log.length>=120)return modal("Notebook full","<p>Start a fresh encounter to continue. Your unlocked levels are safe.</p>",btn("replace","New experiment"));
    sync({...save,run:next});
    msg="";
    if(call===2)return lab();
    if(level===5)msg=note("Your reply ruled out "+(before-candidates(r).length)+" laws. Sora is testing a new possibility.","good");
    else msg=note((result.ok?"Correct. ":"Streak reset. ")+outcome(yes)+" · "+describe(r.log.at(-1)[0])+".",result.ok?"good":"bad");
    question();
  }
  function build(){
    const select=(key,v,text,on)=>btn(key,text,"",`data-v="${v}" aria-pressed="${on}"`);
    const row=(key,list,chosen)=>'<div class="ai-options">'+list.map((v,i)=>key==="second"&&(i>>1)===(first>>1)?"":select(key,i,v,chosen===i)).join("")+'</div>';
    show("build",title()+"<p>Create a rule in secret. Answer Sora’s questions and watch it narrow down 110 possible rules.</p>"+
      kicker("First trait")+row("first",labels,first)+
      '<div class="ai-options">'+["single","and","or","xor"].map((v,i)=>select("op",v,["Only this","Both","Either","Exactly one"][i],v===op)).join("")+'</div>'+
      (op!=="single"?kicker("Second trait")+row("second",labels,second):"")+
      note("Accept · "+(op==="xor"?"Exactly one of "+labels[first]+" and "+labels[second]:laws[custom()].name))+go("teach","Let Sora experiment"),"Listening");
  }
  function custom(){
    if(op==="single")return first;
    let a=Math.min(first,second),b=Math.max(first,second);
    if(op==="xor"&&a%2){a^=1;b^=1}
    return laws.findIndex(l=>l.a===a&&l.b===b&&l.op===op);
  }
  function finish(run){
    const teacher=level===5,decisions=run.log.filter(e=>e[2]!==2),found=teacher?candidates(run)[0]:run.law;
    sync(cleared(save,run));progress=1;
    const stamp=new Date(),original=history();
    const record={id:run.id,date:stamp.toISOString(),localDay:dayKey(stamp),seconds:Math.round((performance.now()-started)/1000),
      game:25,level,mode:"Alien Intelligence",variant:levels[level-1][0],completed:true,
      trials:decisions.map(([n,yes,call])=>({level,condition:teacher?"Teaching Sora":"Prediction",choice:outcome(call),correct:teacher?null:yes===call,rt:null,note:describe(n)}))};
    if(!original.some(s=>s.id===run.id)&&!write("sessions",[record,...original]))warn();
    audio.cue(teacher?"reveal":"clear",level);
    show("end",kicker(teacher?"Contact complete  /  05":"Contact "+num(level)+"  /  Decoded")+
      "<h2>"+(teacher?"Sora learned your law":"You read its mind")+"</h2>"+
      note(laws[found].name,"good")+
      (teacher?`<p>“You taught me how to ask.”</p><p>From 110 possible laws, Sora isolated yours in ${run.log.length} experiments. It only saw your replies.</p>`:
      `<p>${run.log.length-decisions.length} experiments · ${decisions.filter(e=>e[1]===e[2]).length}/${decisions.length} predictions correct.</p><p>${levels[level][1]}</p>`)+
      go("next",teacher?"Create another law":"Next · "+levels[level][0])+(teacher?'<a class="ai-alt" href="#/omega">Memory restored · Open black box</a>':"")+btn("menu","Level select","ai-link"),teacher?"Architect recognised":"Contact established");
  }
  function sound(){
    const b=$('[data-ai="sound"]');b.setAttribute("aria-pressed",String(!audio.muted));
    b.style.opacity=audio.muted?".52":"1";
  }
  shell.addEventListener("click",e=>{
    const b=e.target.closest("button");
    if(!b||b.disabled||dialog.open&&!dialog.contains(b))return;
    const {ai,bit,v}=b.dataset;
    if(ai!=="sound")audio.unlock();
    if(bit!=null&&page==="lab"){
      object^=1<<Number(bit);msg="";lab();audio.cue("select",level);
      panel.querySelector('[data-bit="'+bit+'"]').focus({preventScroll:true});return;
    }
    switch(ai){
      case "help":modal("How to play","<p>Tap a property to change it, then offer the object. Sora accepts or refuses. Try changing only one trait and compare reactions in your notebook.</p><p>After two tests, predict Sora’s response to three objects in a row. If you miss, keep experimenting. Your notebook stays intact.</p><p>In the final level, invent a rule and teach Sora by example. Either includes both. Exactly one excludes both.</p><small>Return to levels at any time. Submitted tests and answers save automatically.</small>");break;
      case "sound":audio.toggle();sound();break;
      case "close":dialog.close();break;
      case "menu":level=r?.level??Math.min(save.cleared+1,5);home();break;
      case "level":level=+b.dataset.level;home();audio.cue("select",level);break;
      case "start":start();break;
      case "replace":dialog.close();start(true);break;
      case "next":level=Math.min(5,level+1);start();break;
      case "test":play(2);break;
      case "lab":object=previous(r);msg="";lab();break;
      case "predict":msg="";question();break;
      case "log":notebook();break;
      case "hint":object=probe(r);msg=note(candidates(r).length===1?"One law fits. Open the notebook to see it, then try Predict.":"Suggested specimen ready. Offer it to compare the remaining laws.");lab();break;
      case "yes":case "no":play(+(ai==="yes"));break;
      case "first":first=+v;if((first>>1)===(second>>1))second=(first+2)%10;build();break;
      case "second":second=+v;build();break;
      case "op":op=v;build();break;
      case "teach":sync({...save,run:begin(save,5,random(),uid(),custom())});msg="";audio.cue("boss",5);question();break;
    }
  },{signal});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)audio.setScene(page==="teach"?"mirror":"idle",level)},{signal});
  signal.addEventListener("abort",()=>{cancelAnimationFrame(raf);renderer?.dispose();audio.dispose();if(dialog.open)dialog.close()},{once:true});
  sound();home();raf=requestAnimationFrame(render);
}
