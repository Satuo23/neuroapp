import {icon} from "../modules/icons.js";
import {worlds} from "../modules/universe.js";
import {regionOf} from "../planet/model.js";
import {checkpoint,clues,commit,depart,stops,cityName,collected,routeFor,missionLabel,predict,verdict,house} from "./signal.js";

const gates=["Sun","Wave","Star"],glyphs=["sun","waves","star"];
const number=n=>String(n).padStart(2,"0");
const gateName=i=>icon(glyphs[i],18)+" "+gates[i];
const action=(key,body,css="oy-go",more="")=>
  `<button type="button" data-oy="signal" data-signal="${key}" class="${css}" ${more}>${body}</button>`;
const link=(to,text)=>`<a class="oy-go" href="#/${to}">${text} ${icon("arrow")}</a>`;
const emblem=`<span class="oy-emblem" aria-hidden="true">${icon("user",26)}</span>`;
const foot=label=>'<button type="button" class="oy-text" data-oy="home">'+label+'</button>';
const status=s=>s.step===0?"Lost Signal · Stage 03":s.step===7?
  (s.home===1?cityName(s):worlds[stops(s)[2]][0])+" · "+collected(s)+"/6 beacons":
  ["","Aurelia","Star map","Star map","Star map","Mirror gates","Signal restored"][s.step]+" · Resume";
export function whereabouts(){
  const s=checkpoint();
  if(s.home===1)return "I’m in "+cityName(s)+" on Aurelia. Fly down to my hologram above the city.";
  if(s.home===2)return "Look beside "+worlds[stops(s)[2]][0]+" on the star map. That’s where we decided I’d live.";
  if(!s.step)return "I left a trail on Aurelia. Choose Find your double in the chamber to follow it.";
  if(s.step===1)return clues[s.city];
  if(s.step<=4)return "I left "+cityName(s)+". You’ve traced "+(s.step-2)+" of my three constellations. Meet me on the star map.";
  if(s.step===5)return "You found me near "+worlds[stops(s)[2]][0]+". Slip past my predictions three times and you can bring me home.";
  return "I’m waiting for you to pick a home. I can stay in "+cityName(s)+" or in orbit beside "+worlds[stops(s)[2]][0]+".";
}
export function portal(){
  const s=checkpoint();
  return action("open",emblem+"<span><strong>"+missionLabel(s)+"</strong><small>"+status(s)+"</small></span>"+icon("arrow",20),"oy-portal");
}
export function search({show,scene,profile,recent,save,warn,panel}){
  let moves=[],guesses=[],s=checkpoint();
  const target=()=>worlds[stops(s)[2]][0];
  function store(value){
    s=value;
    if(!commit(value))warn();
  }
  function page(title,content,colour="#8cf5ef",pose="signal"){
    show("signal",'<div class="oy-tag">Lost Signal &nbsp; / &nbsp; Stage 03</div><h2>'+title+'</h2>'+content+
      foot("Back to the chamber"),pose);
    scene({accent:colour,pulse:.8,marks:s.marks});
  }
  function open(){
    s=checkpoint();
    moves=[];guesses=[];
    if(s.step===5)return turn();
    if(s.step===6)return decision();
    if(s.step===7)return reunion();
    const start=s.step===0;
    const items=["Locate a beacon on Aurelia","Follow three constellations","Outsmart your double"];
    const last=latest();
    page(start?"I left the chamber.":"Pick up my trail.",
      '<p>'+(start?"“Somewhere on Aurelia, a second version of you just woke up. Find me before I learn your next move.”":
        s.step===1?"One city holds a trace of your double. Decode the message on the planet.":
        "You found my beacon in "+cityName(s)+". I left three more signals among the stars.")+'</p>'+
      '<ol class="oy-legs">'+items.map((item,i)=>'<li><b>'+(s.step>=2&&i===0?icon("check",17):number(i+1))+'</b>'+item+'</li>').join("")+'</ol>'+
      (start?action("depart","Search Aurelia "+icon("arrow")):link(routeFor(s),missionLabel(s)))+
      (start?'<small>'+(last?"Your last training run and selected timeline shape this route.":"You can follow a starter trail without a training record.")+" No timer. Progress saves between stops.</small>":""));
  }
  function latest(){
    return recent().filter(r=>regionOf(r)!==undefined).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))[0];
  }
  function start(){
    const last=latest(),p=profile();
    const seed=(Math.floor(Math.random()*4294967296)^p.n^p.rt^(save().path<<24))>>>0;
    const from=last?(regionOf(last)+1+save().path)%6:seed%6;
    store(depart(s,from,seed));
    location.hash="/"+routeFor(s);
  }
  function turn(){
    // Make each prediction before a gate can be pressed. No input latency,
    // tracking or hidden timers are involved in this game.
    const n=moves.length,done=n===5;
    const wins=moves.filter((g,i)=>g!==guesses[i]).length;
    const escaped=n&&moves.at(-1)!==guesses.at(-1);
    const tally=`<div class="oy-score"><span>Escapes &nbsp; ${wins} · Goal 3</span><span>Turn ${Math.min(n+1,5)} of 5</span></div>
      <div class="oy-track" aria-label="${wins} escapes in ${n} turns">${Array.from({length:5},(_,i)=>i>=n?"<i></i>":
        `<i class="${guesses[i]===moves[i]?"caught":"escaped"}">${icon(guesses[i]===moves[i]?"close":"check",16)}</i>`).join("")}</div>`;
    const feedback=n?`<div class="oy-guess" role="status"><span>${escaped?"Escaped":"Caught"} · You chose ${gates[moves.at(-1)]}</span><span>I guessed ${gateName(guesses.at(-1))}</span></div>`:"";
    if(done){
      store(verdict(s,moves));
      page(wins>=3?"You surprised me.":"I saw you coming.",feedback+tally+
        "<p>"+(wins===0?"I predicted all five gates.":"You slipped past me "+(wins===1?"once":wins+" times")+".")+" Best so far · "+s.best+"/5. "+(wins>=3?"You can bring me home.":"Escape three times to bring me home.")+"</p>"+
        '<small>I first look for the gate you usually pick after your last one. If there’s no clear pattern, I count your favourite gates and break ties using this route.</small>'+
        action(wins>=3?"choose":"open",wins>=3?"Choose a home":"Retry the five gates"),wins>=3?"#8cf5ef":"#ffb098");
      return;
    }
    guesses.push(predict(s,moves));
    page("Can I predict you?",
      "<p>Pick a gate I didn’t predict. Escape three times in five turns. I look for patterns in the gates you choose.</p>"+
      tally+'<div class="oy-gates">'+gates.map((name,i)=>action("gate",icon(glyphs[i],32)+name,"oy-gate",`data-i="${i}"`)).join("")+'</div>'+
      feedback+'<small>Prediction locked · '+target()+'</small>',n&&!escaped?"#ffb098":"#8cf5ef");
  }
  function decision(){
    page("Where should I live?",
      "<p>“You found me. Choose where we’ll meet next.”</p>"+
      action("house","<strong>Stay in "+cityName(s)+"</strong><small>Look for my hologram above the city on Aurelia.</small>","oy-fate",'data-i="1"')+
      action("house","<strong>Orbit "+target()+"</strong><small>Find me beside the world on your star map.</small>","oy-fate",'data-i="2"')+
      '<small>You’ll keep a beacon in '+cityName(s)+" either way. Your existing timeline and memories stay intact.</small>","#ffd696");
  }
  function reunion(){
    const planet=s.home===1,count=collected(s);
    const to=planet?"universe/visit":"universe/"+stops(s)[2];
    const name=planet?cityName(s):target();
    page("I’m here.",
      '<div class="oy-location">'+emblem+'<span><small>'+(planet?"Aurelia":"Star map")+'</small><strong>'+name+'</strong></span></div>'+
      "<p>"+(count===6?"All six cities carry your signal. You can revisit them on Aurelia.":"You’ve left a beacon in "+count+" of 6 cities. Each new search takes me to another city.")+"</p>"+
      link(to,"Visit "+name)+
      '<div class="oy-row"><button class="oy-alt" data-oy="talk">Talk to me</button><button class="oy-alt" data-oy="duel">Mirror duel</button></div>'+
      action("again","Start another search","oy-text"),"#ffd696");
  }
  function handle(button){
    const {signal:key,i}=button.dataset;
    if(key==="open")return open();
    if(key==="depart"&&(s.step===0||s.step===7))return start();
    if(key==="again"&&s.step===7)return page("Leave this home?",
      "<p>I’ll leave "+(s.home===1?cityName(s):target())+" for a new hiding place. All your beacons will stay lit.</p>"+
      action("depart","Begin a new search")+action("open","Stay here","oy-alt"));
    if(key==="gate"&&s.step===5&&moves.length<5&&gates[+i]){
      moves.push(+i);
      turn();
      panel.querySelector(moves.length===5?".oy-go":'[data-i="'+i+'"]')?.focus({preventScroll:true});
    }
    if(key==="choose"&&s.step===6)decision();
    if(key==="house"&&s.step===6&&[1,2].includes(+i)){store(house(s,+i));reunion()}
  }
  return {open,handle};
}
