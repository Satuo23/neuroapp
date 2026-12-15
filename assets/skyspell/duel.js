import {icon} from "../modules/icons.js";
import {settings,esc} from "../modules/data.js";
import {score,accent,tone,stopAudio,unlock} from "../modules/sound.js";
import {channel,savedSeat,validCode} from "../rift/channel.js";
import {reactions} from "../rift/rules.js";
import {match,ready,play,pause,resume,advance,ships,levels,bounty,findPath,scores,rivalMove,solutions,used,DURATION} from "./rules.js";
import {clues} from "./clues.js";
import {wind,wing,crown,compass} from "./art.js";
import {panel,controls} from "./controls.js";

const btn=(op,text,cls="")=>`<button type="button" class="${cls}" data-op="${op}">${text}</button>`;
const help=`<details class="ss-help"><summary>How to play</summary>
  <p>Drag across 3–9 touching letters and release. Diagonals count. On taps, choose <b>Cast</b>. You can also type a word and press Enter. Backspace undoes a letter.</p>
  <div class="ss-demo"><b>S</b><b>A</b><b>I</b><b>L</b></div>
  <p><b>SAIL</b> banks 2 points and claims 4 tiles. Each word banks its length minus two. Each tile you hold adds 1. Cross a rival’s tiles to steal them.</p>
  <p>Connect your home edge to the centre crown with your colour for <b>+5</b>. Diagonal connections count. Solving the current clue banks another <b>+5</b>.</p>
  <p>Use each tile once per word. A word can be scored only once across both crews. Highest total after 60 seconds wins.</p>
</details>`;
const flag=i=>`<i class="ss-flag ss-s${i}" aria-hidden="true"></i>`;
const headline=`<div class="ss-logo">${compass}<div>${wing}<span>NeuroForge</span>${wing}</div>
  <h1>Skyspell</h1><p>Battle for the Crown</p></div>`;

export function enter(root,part,signal){
  const reduced=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  let s=match(),side=0,mode="menu",level=0,net,room,offset=0,layout="",moves=0,botAt=0,paths;
  let record="";
  let quiet=false,muted=!Number(settings.volume),lastCount=0,paused=false,noticeTimer;
  const $=sel=>root.querySelector(sel);
  const now=()=>Date.now()+offset;
  root.innerHTML=`<main class="ss" aria-label="Skyspell">
    <canvas aria-hidden="true"></canvas><canvas aria-hidden="true" class="ss-sparks"></canvas>
    <header class="ss-top">${btn("exit",icon("chev",16)+"<span>Arcade</span>","ss-exit")}
      <div>✧ <b>Skyspell</b> ✧</div>${btn("audio",icon("volume",20),"ss-audio")}</header>
    <div class="ss-scene"></div>
    <div class="ss-chat"></div>
    <div class="ss-toast" role="status" hidden></div>
    <div class="ss-health" role="status"></div>
  </main>`;
  const game=$(".ss"),scene=$(".ss-scene"),chat=$(".ss-chat");
  const sky=wind($("canvas"),reduced);
  const pad=controls(root,signal,()=>s,submit,pluck);
  function pluck(i,n){
    if(muted)return;
    if(n<0)accent("miss",0,1);
    else tone(293.66*2**([0,0,2,4,7,9,12,14,16,19][n]/12),.12,i?.35:-.35,"sine",0,settings.effects*.002);
  }
  function audio(){
    const el=$(".ss-audio");
    el.classList.toggle("ss-muted",muted);
    el.setAttribute("aria-label",muted?"Enable sound":"Mute sound");
    el.setAttribute("aria-pressed",String(!muted));
    stopAudio();
    if(!muted&&["menu","lobby","over"].includes(game.dataset.phase))void score(2);
  }
  function notice(message){
    if(signal.aborted)return;
    const box=$(".ss-toast");box.textContent=message;box.hidden=false;
    clearTimeout(noticeTimer);
    noticeTimer=setTimeout(()=>{box.hidden=true;},2100);
  }
  function health(message){$(".ss-health").textContent=message;}
  function menu(message="",invite=""){
    net?.stop();room=net=null;s=match();offset=side=moves=0;mode="menu";layout="";paused=false;
    game.dataset.mode=mode;game.dataset.phase="menu";health("");
    chat.innerHTML="";$(".ss-exit span").textContent="Arcade";
    const form=`<form class="ss-form"><input placeholder="Room code" aria-label="Six character room code" autocomplete="off" required maxlength="6" value="${esc(invite)}"><button>Join ${icon("arrow",16)}</button></form>`;
    scene.innerHTML=`${headline}<div class="ss-deck">
      <small>60 seconds · 1–2 players</small>
      <h2>${invite?"Join the crew":"Claim the skies with words"}</h2>
      <p>Trace words to steal tiles. Link your edge to the crown.</p>
      ${message?`<p class="ss-alert" role="alert">${esc(message)}</p>`:""}
      ${invite?form:""}
      <div class="ss-pair">${btn("solo",icon("bolt",21)+"Play solo","ss-primary") }
      ${btn("create",icon("user",20)+"Invite a friend","ss-teal")}</div>
      <div class="ss-level"><span>Solo rival</span>${levels.map((name,i)=>btn("level"+i,name)).join("")}</div>
      <div class="ss-pair">${btn("local",icon("gamepad",20)+"One screen") }${btn("quick",icon("signal",18)+"Quick Match")}</div>
      ${invite?"":form}
      ${help}</div>`;
    selectLevel(level);
    $(".ss-form").onsubmit=e=>{
      e.preventDefault();
      const code=$(".ss-form input").value.trim().toUpperCase();
      if(!validCode(code))return notice("Enter the six characters on the invitation.");
      online("join",code);
    };
    audio();window.scrollTo(0,0);
  }
  function selectLevel(n){
    level=n;
    root.querySelectorAll(".ss-level button").forEach((b,i)=>b.setAttribute("aria-pressed",String(level===i)));
  }
  function leave(message){
    window.history.replaceState(null,"","#/skyspell");menu(message);
  }
  function online(action,code,secret){
    mode="online";layout="";game.dataset.mode=mode;game.dataset.phase="lobby";
    scene.innerHTML=headline+'<div class="ss-deck">Opening the harbour…</div>';
    $(".ss-exit span").textContent="Cancel";
    net=channel({game:"skyspell",status:health,end:leave,receive(data){
      if(signal.aborted)return;
      room=data;side=data.side;offset=data.now-Date.now();
      if(data.state.match!==s.match)moves=0;
      s=data.state;
      health(data.away<0?"":ships[data.away]+" disconnected · Waiting for reconnection");
      render();
    }});
    void net.open(action,code,secret);
  }
  function start(kind){
    mode=kind;game.dataset.mode=mode;layout="";s=match();
    if(kind==="solo")begin();else render();
  }
  function begin(){
    if(net){void net.send("ready",{match:s.match});return;}
    ready(s,0,now());ready(s,1,now());moves=0;paths=null;render();
  }
  function name(i){
    return mode==="local"?"Player "+(i+1):i===side?"You":mode==="solo"?levels[level]:"Rival";
  }
  function lobby(){
    if(room?.count===1){
      if(room.public)return `<small>Quick Match</small><h2>Searching the skies…</h2>
        <p>Waiting for another player to enter Quick Match.</p>${btn("exit","Leave queue")}`;
      return `<small>Private flight · 1 of 2</small><h2>Invite a friend</h2>
        <p>Share this link or enter the code on the other device.</p>
        <strong class="ss-code">${room.code}</strong><div class="ss-pair">
        ${btn("copy","Copy invite link","ss-primary") }${btn("share",navigator.share?"Share…":"Copy code")}</div>
        <input hidden class="ss-manual" aria-label="Invitation" readonly><p>Waiting for a second player…</p>`;
    }
    return `<small>${mode==="local"?"One screen":room.public?"Quick Match":"Room · "+room.code}</small>
      <h2>Race for the crown</h2>
      <div class="ss-pair">${ships.map((ship,i)=>`<div class="ss-crew ss-s${i}">${flag(i)}${ship}<span>${name(i)} · ${s.ready[i]?"Ready":i?"Right":"Left"}</span></div>`).join("")}</div>
      <p>${mode==="local"?"Use both boards at once. On a portrait phone, sit opposite each other. Solstice plays from the top.":"Steal tiles by spelling new words across them."}</p>
      <p>Drag through 3 or more letters, then release. Connect your edge to the crown for 5 extra points.</p>
      ${s.ready[side]?"<p>Waiting for your rival…</p>":btn("ready",mode==="local"?"Start together":"Ready to fly","ss-primary")}
      ${help}`;
  }
  function arena(){
    const stat=i=>`<div class="ss-stat ss-s${i}${mode!=="local"&&i===side?" ss-mine":""}" data-stat="${i}">
      <div class="ss-name">${flag(i)}${ships[i]} <small>${name(i)}</small></div>
      <strong>0</strong><div class="ss-break"></div><div class="ss-log"></div>
      </div>`;
    return `<div class="ss-field">${stat(0)}<div class="ss-timer"><b></b><div></div></div>${stat(1)}
      ${mode==="local"?'<div class="ss-clue ss-echo"></div>':""}<div class="ss-clue"></div>
      <div class="ss-boards">${mode==="local"?panel(0)+panel(1):panel(side)}</div>
      <div class="ss-tip"></div>
    </div>`;
  }
  function saveRecord(){
    // Personal scores belong to this browser and this bot level only.
    const key="nf.skyspell.best."+level;
    record="";
    if(mode!=="solo")return;
    try{
      const total=scores(s)[0].total;
      const previous=Number(localStorage.getItem(key))||0;
      if(total>previous)localStorage.setItem(key,String(total));
      record=`<small class="ss-best">${levels[level]} · ${total>previous?"New best!":"Best on this device"} ${Math.max(total,previous)}</small>`;
    }catch{}
  }
  function report(){
    const totals=scores(s);
    const list=paths||solutions(s.letters);
    const missed=[...list.keys()].filter(w=>!used(s,w)).sort((a,b)=>b.length-a.length);
    const best=[...new Set([...s.targets.filter(w=>!used(s,w)),...missed])].slice(0,4);
    const winner=s.winner<0?"Draw":ships[s.winner]+" wins!";
    const cards=totals.map((value,i)=>{
      const my=s.moves.filter(m=>m.side===i);
      const longest=my.map(m=>m.word).sort((a,b)=>b.length-a.length)[0];
      return `<div class="ss-crew ss-s${i}">${flag(i)}${ships[i]}<strong>${value.total}</strong>
        <span>${my.length} ${my.length===1?"word":"words"} · ${my.reduce((a,m)=>a+m.stolen,0)} stolen</span>
        <span>${s.bank[i]} bank + ${value.land} tiles${value.bonus?" + 5 crown":""}</span>
        <span>Longest · ${longest||"—"}</span></div>`;
    }).join("");
    return `<small>Flight ${s.match} · Series ${s.wins.join(" – ")}</small><h2>${winner}</h2>${record}
      <div class="ss-pair">${cards}</div>
      <p>${list.size} possible words${best.length?" · Tap a missed word to see its path":""}</p>
      <div class="ss-discover">${best.map(w=>btn("show",w)).join("")}</div><div class="ss-answer"></div><div class="ss-reveal"></div>
      <div class="ss-pair">${s.ready[side]?"<p>Rematch requested</p>":btn("ready",s.ready[1-side]?"Accept rematch":"Rematch","ss-primary") }${btn("exit","Leave")}</div>`;
  }
  function drawHud(){
    const totals=scores(s);
    for(const [i,t] of totals.entries()){
      const stat=$('[data-stat="'+i+'"]');
      stat.querySelector("strong").textContent=t.total;
      stat.querySelector(".ss-break").innerHTML=`${s.bank[i]} bank · ${t.land} tiles ${t.bonus?'<b>+5 ♛</b>':""}`;
      const my=s.moves.filter(m=>m.side===i).slice(-4).reverse();
      stat.querySelector(".ss-log").innerHTML=my.map(m=>`<div>${m.word}<span>${m.prize?"★ ":""}+${m.points}</span></div>`).join("");
    }
    const target=bounty(s);
    const label=target?`<b>${target[0]} _ _ _ _</b> ${clues[target]}`:"All clues solved";
    for(const el of root.querySelectorAll(".ss-clue"))el.innerHTML=target?`<button type="button" data-op="hint" title="Show the first two tiles">
      <i>+5</i><span>${label}</span><em>Hint</em></button>`:label;
    for(const hand of root.querySelectorAll("[data-hand]")){
      const i=+hand.dataset.hand;
      hand.querySelector(".ss-mini").innerHTML=`<b>${ships[i]} · ${totals[i].total}</b><span>${i?"Right":"Left"}${totals[i].bonus?" +5 ♛":""}</span><time></time>`;
      for(const [k,el] of hand.querySelectorAll("[data-cell]").entries()){
        const owner=s.owner[k];
        el.dataset.owner=owner;
        el.querySelector("b").textContent=s.letters[k];
        el.setAttribute("aria-label",s.letters[k]+(k===12?" · Crown":"")+(owner!==-1?" · "+ships[owner]:""));
        el.classList.toggle("ss-linked",owner!==-1&&totals[owner].linked.has(k));
      }
      pad.draw(i);
    }
    const total=s.moves.length;
    for(const m of s.moves.slice(moves)){
      const friendly=mode==="local"||side===m.side;
      if(friendly){
        pad.tell(m.side,m.word+" +"+m.points+(m.prize?" · Clue!":m.stolen?" · Stole "+m.stolen:""));
        if(!muted)accent(m.prize?"unlock":"hit",m.side?.25:-.25,2);
      }
      for(const hand of root.querySelectorAll("[data-hand]")){
        for(const k of m.path){
          const el=hand.querySelector('[data-cell="'+k+'"]');
          sky.burst(el,m.side);
          if(!reduced)el.animate([{filter:"brightness(1.65)"},{filter:"none"}],{duration:370});
        }
      }
    }
    moves=total;
    const rival=[...s.moves].reverse().find(m=>m.side!==side);
    $(".ss-tip").textContent=mode==="local"?"Connect your edge to the crown · +5":rival?
      ships[rival.side]+" found "+rival.word+(rival.stolen?" · Stole "+rival.stolen:""):"Link the "+(side?"right":"left")+" edge to the crown for +5";
  }
  function social(){
    if(!room||room.count!==2){chat.innerHTML="";return;}
    if(!chat.children.length){
      chat.innerHTML=reactions.map((r,i)=>btn("say"+i,r)).join("")+btn("quiet",quiet?"Unmute":"Mute");
    }
    for(const [i,reaction] of room.signals.entries()){
      if(reaction&&reaction.at>Number(chat.dataset["last"+i]||0)){
        chat.dataset["last"+i]=reaction.at;
        if(!quiet&&now()-reaction.at<2600)notice(ships[i]+" · "+reactions[reaction.index]);
      }
    }
  }
  function clock(){
    const left=Math.max(0,s.until-now()),seconds=Math.ceil(left/1000);
    if(s.phase==="count"&&lastCount!==seconds){
      lastCount=seconds;
      for(const el of root.querySelectorAll(".ss-count"))el.textContent=seconds||"Fly!";
      if(!muted)tone(330,.08,0,"sine",0,settings.effects*.002);
    }
    if(s.phase==="live"||s.phase==="count"){
      const shown=s.phase==="count"?"Ready":seconds+"s";
      for(const el of root.querySelectorAll(".ss-timer b,.ss-mini time"))if(el.textContent!==shown)el.textContent=shown;
      game.classList.toggle("ss-rush",s.phase==="live"&&seconds<=10);
      game.style.setProperty("--remain",(s.phase==="count"?100:left/DURATION*100)+"%");
    }
  }
  function render(){
    if(signal.aborted)return;
    const key=[s.phase,s.match,s.turn,room?.count,s.ready.join("")].join("/");
    if(key!==layout){
      const old=game.dataset.phase;
      layout=key;game.dataset.phase=s.phase;
      $(".ss-exit span").textContent="Leave";
      game.classList.remove("ss-rush");
      if(s.phase==="live"||s.phase==="count"){
        if(s.phase==="count"||!$(".ss-field"))scene.innerHTML=arena();
        if(s.phase==="count"){
          stopAudio();lastCount=-1;
          for(const el of root.querySelectorAll(".ss-clue"))el.textContent="Drag through 3 or more letters";
          $(".ss-tip").textContent="Steal tiles · Solve clues · Claim the crown";
        }else{
          if(mode==="solo"){
            botAt=now()+[9700,6700,4200][level];
            paths=solutions(s.letters);
          }
          moves=s.moves.length;
          if(!muted)accent("boost",0,2);
        }
        pad.reset();
      }else{
        if(s.phase==="over"&&old!=="over")saveRecord();
        const body=s.phase==="lobby"?lobby():s.phase==="over"?report():
          "<h2>Flight paused</h2><p>Waiting for both players to return…</p>";
        scene.innerHTML=headline+'<div class="ss-deck">'+body+'</div>';
        if(s.phase==="over"&&old!=="over"){
          sky.burst($(".ss-deck h2"),s.winner,true);
          if(!muted)accent("finish",0,2);
        }
      }
      window.scrollTo(0,0);
    }
    if(s.phase==="live")drawHud();
    social();clock();
  }
  async function submit(i,path,item){
    if(net){
      const connection=net,turn=s.turn;
      const response=await net.send("word",{turn,path});
      if(net!==connection||s.turn!==turn||s.phase!=="live")return;
      if(!response)pad.tell(i,"Connection lost · Check score",true);
      else if(!s.moves.some(m=>m.word===item.word&&m.side===i))
        pad.tell(i,used(s,item.word)?"Rival found it first":"Try again",true);
    }else if(play(s,i,s.turn,path,now()))render();
    else pad.tell(i,"Try again",true);
  }
  async function share(op){
    const url=new URL("#/skyspell/"+room.code,location.href).href;
    const text=op==="copy"?url:room.code;
    try{
      if(op==="share"&&navigator.share){await navigator.share({url,title:"Skyspell"});return;}
      await navigator.clipboard.writeText(text);
      notice(op==="copy"?"Invite link copied":"Room code copied");
    }catch(err){
      const field=$(".ss-manual");
      if(!field||err.name==="AbortError")return;
      field.hidden=false;field.value=text;field.select();
    }
  }
  function hint(){
    const target=bounty(s);
    if(!target)return;
    const path=findPath(s.letters,target);
    for(const box of root.querySelectorAll("[data-hand]")){
      for(const [n,k] of path.slice(0,2).entries()){
        const el=box.querySelector('[data-cell="'+k+'"]');
        el.dataset.hint=n+1;
        setTimeout(()=>{delete el.dataset.hint;},2400);
      }
    }
  }
  root.addEventListener("click",e=>{
    const el=e.target.closest("[data-op]"),op=el?.dataset.op;
    if(!op)return;
    if(op==="exit"){
      if(mode==="menu")location.hash="/home";else leave();
      return;
    }
    if(op==="audio"){
      if(!settings.volume)return notice("Raise master volume in Settings.");
      muted=!muted;audio();return;
    }
    if(!muted)void unlock();
    if(op.startsWith("level"))selectLevel(+op.at(-1));
    if(op==="solo"||op==="local")start(op);
    if(op==="create"||op==="quick")online(op);
    if(op==="ready")begin();
    if(op==="copy"||op==="share")void share(op);
    if(op==="hint")hint();
    if(op.startsWith("say"))void net?.send("react",{index:+op.at(-1)});
    if(op==="quiet"){quiet=!quiet;el.textContent=quiet?"Unmute":"Mute";}
    if(op==="show"){
      const path=findPath(s.letters,el.textContent);
      $(".ss-answer").textContent=clues[el.textContent]||el.textContent;
      for(const b of root.querySelectorAll(".ss-discover button"))b.setAttribute("aria-pressed",String(b===el));
      $(".ss-reveal").innerHTML=[...s.letters].map((c,i)=>`<b class="${path.includes(i)?"ss-step":""}">${c}${path.includes(i)?`<sup>${path.indexOf(i)+1}</sup>`:""}</b>`).join("");
      $(".ss-reveal").scrollIntoView({block:"nearest"});
    }
  },{signal});
  document.addEventListener("visibilitychange",()=>{
    if(net||mode==="menu")return;
    paused=document.hidden;
    if(paused)pause(s,now());else resume(s,now());
    render();
  },{signal});
  const timer=setInterval(()=>{
    if(paused||mode==="menu")return;
    if(!net&&advance(s,now()))render();
    if(mode==="solo"&&s.phase==="live"&&now()>=botAt){
      const path=rivalMove(s,paths,level);
      botAt=now()+[9000,6000,3700][level]+Math.random()*1400;
      if(path&&play(s,1,s.turn,path,now()))render();
    }
    clock();
  },60);
  signal.addEventListener("abort",()=>{
    clearInterval(timer);clearTimeout(noticeTimer);net?.stop();sky.stop();stopAudio();
  },{once:true});
  window.addEventListener("pagehide",()=>net?.stop(false),{signal});
  const code=part?.toUpperCase()||"",secret=validCode(code)&&savedSeat(code,"skyspell");
  if(secret){audio();online("resume",code,secret);}
  else menu(code&&!validCode(code)?"Check your invitation code.":"",validCode(code)?code:"");
}
