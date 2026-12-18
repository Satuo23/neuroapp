import {highlights} from "./moments.js";
import {flashback,trophies} from "./party.js";
import {settings,read,write} from "../modules/data.js";
import {adventure} from "../modules/frontier-state.js";
import {unlock} from "../modules/sound.js";
import {icon} from "../modules/icons.js";
import {channel,savedSeat,validCode} from "../rift/channel.js";
import {names,player,start,advance,move,view,record,unlockAt} from "./rules.js";
import {src,button,logo,tutorial,title,wardrobe,sizePicker,lobby,table,ending,historyPanel} from "./views.js";
import {score,salute,replay} from "./show.js";
import {board} from "./board.js";

export function enter(root,part,signal){
  const $=sel=>root.querySelector(sel);
  const on=(el,event,fn)=>el.addEventListener(event,fn,{signal});
  const audio=score(),still=settings.motion||matchMedia("(prefers-reduced-motion: reduce)").matches;
  let profile=adventure(read,"mine"),soloSize=4,size=2,mode="menu",room,wire,local,practice,side=0;
  let reel,armed=0;
  let s,clock,received,raf,seq,paused,toast,ui,optimistic;
  root.innerHTML=`<main class="mn ${still?"mn-still":""}" aria-label="MINE!">
    <div class="mn-city"></div><div class="mn-lamps"></div><div class="mn-rain"></div>
    <header class="mn-bar">${button("back",icon("back")+"<span>Arcade</span>","mn-back")}
      <div>${logo}</div><div>${button("help",icon("info"),"mn-circle","How to play")}
      ${button("sound",icon("volume"),"mn-circle","Toggle sound")}</div></header>
    <div class="mn-body"></div><div class="mn-alert" role="status" hidden></div>
    <dialog class="mn-modal"></dialog></main>`;
  const stage=$(".mn"),body=$(".mn-body"),dialog=$(".mn-modal");
  function volume(){$('[data-mn="sound"]').setAttribute("aria-pressed",String(!audio.muted));}
  function notify(text){
    const el=$(".mn-alert");el.hidden=!text;el.textContent=text;
    clearTimeout(toast);toast=setTimeout(()=>el.hidden=true,3200);
  }
  function store(data){
    profile={...data,at:Date.now()};
    if(!write("mine",profile))notify("Progress is only available for this visit.");
  }
  function show(page,html){
    mode=stage.dataset.page=page;body.innerHTML=html;
    stage.classList.remove("mn-final");
    $(".mn-back span").textContent=page==="menu"?"Arcade":practice?"Exit":"Leave";
    window.scrollTo(0,0);
  }
  function pause(){
    if(!local||paused||mode!=="game")return;
    paused=performance.now();audio.stop();
    for(const a of body.getAnimations({subtree:true}))a.pause();
  }
  function resume(){
    if(!paused||!local||dialog.open||document.hidden)return;
    const delta=performance.now()-paused;
    local.deadline+=delta;s.deadline+=delta;
    if(local.phase==="deal"){
      local.inviteAt+=delta;
      local.offers.forEach((d,i)=>{if(d?.from===i)d.answerAt+=delta;});
    }
    for(const plan of local.plans||[]){plan.at+=delta;plan.commit+=delta;}
    paused=null;
    for(const a of body.getAnimations({subtree:true}))a.play();
  }
  function modal(label,html){
    pause();
    dialog.innerHTML=`${button("close",icon("close"),"mn-circle","Close")}<h2>${label}</h2>${html}`;
    if(!dialog.open)dialog.showModal();
    dialog.scrollTop=0;
  }
  function clean(){
    cancelAnimationFrame(raf);audio.stop();
    wire?.stop();wire=room=local=s=ui=paused=optimistic=null;side=seq=0;practice=false;
    if(dialog.open)dialog.close();
    notify("");
  }
  function menu(){
    clean();
    if(location.hash!=="#/mine")history.replaceState(null,"","#/mine");
    show("menu",title(profile));
  }
  function solo(demo=false){
    clean();practice=demo;
    const time=performance.now(),me=player(profile.hero,profile.gold);
    local=start([me],demo?3:soloSize,time);
    if(demo){
      advance(local,local.deadline);
      local.deadline=Infinity;
      local.choices=[-1,0,0];local.bids=[0,1,0];
      local.plans.forEach(p=>p.at=Infinity);
      local.players[1].signal=local.players[2].signal=0;
    }
    receive(view(local,0),time);
  }
  function drawLobby(){
    size=Math.max(size,room.state.players.length);
    show("room",lobby(room,size));
  }
  function connect(action,code,secret){
    clean();size=2;
    show("link",`<section class="mn-panel"><h2>Finding a rooftop…</h2>${button("menu","Cancel","mn-glass")}</section>`);
    wire=channel({game:"mine",status:notify,end:msg=>{
      if(mode==="end"){
        wire=null;
        const b=$("[data-mn=again]");b.disabled=true;b.textContent="Room closed";
      }else menu();
      notify(msg);
    },receive:d=>{
      if(room?.state.phase===d.state.phase&&d.state.phase==="pick"&&room.state.round===d.state.round&&
        room.state.match===d.state.match&&d.state.ack<room.state.ack)return;
      const old=room;room=d;side=d.side;
      if(d.state.phase==="lobby"){
        if(mode!=="room"||d.version!==old?.version)drawLobby();
      }else receive(d.state,d.now);
    }});
    void wire.open(action,code,secret,{hero:profile.hero,gold:profile.gold});
  }
  function now(){
    return local?paused||performance.now():clock+performance.now()-received;
  }
  function currentBid(){return optimistic?.bid??(s.choice<0?armed:s.bid);}
  function paint(){ui.paint(s,now(),optimistic?.n??s.choice,currentBid());}
  function receive(state,time){
    if(state.phase!==s?.phase||state.round!==s?.round){seq=state.ack;optimistic=null;armed=0;}
    s=state;clock=time;received=performance.now();
    if(s.phase==="end"){finish();return;}
    if(mode!=="game"){
      if(dialog.open)dialog.close();
      show("game",table(s,side,practice));
      ui=board(stage,side,practice,still,audio);
      raf=requestAnimationFrame(loop);
    }
    if(optimistic&&s.ack>=optimistic.seq)optimistic=null;
    seq=Math.max(s.revision,seq);
    paint();
  }
  function loop(){
    if(mode!=="game"||signal.aborted)return;
    const t=now();
    if(practice&&!paused&&s.phase==="reveal"&&t>=s.deadline){finish();return;}
    if(local&&!paused&&advance(local,t))receive(view(local,side),t);
    if(mode!=="game")return;
    if(!paused)ui.frame(s,t);
    raf=requestAnimationFrame(loop);
  }
  function finish(){
    if(mode!=="end"){
      cancelAnimationFrame(raf);audio.stop();
      if(dialog.open)dialog.close();
      const me=s.players[side];
      if(practice){
        const bid=s.last.bids[0],diamond=s.last.picks[0]===0;
        const lesson=diamond?(bid===2?"Two keys beat one. You won the diamond and have one key left.":bid===1?"You tied for the highest bid. Two keys would have won the diamond.":"One key beat your zero. Try the diamond with two keys."):
          bid?"You jumped alone. Save your keys on uncontested loot next time.":"You got the loot and kept all three keys for later.";
        show("end",`<section class="mn-panel"><small>Practice complete</small><h2>${me.score?"You got it!":bid?"Tied bids!":"Outbid!"}</h2>
          <p>${lesson}</p>
          ${button("play","Play now","mn-gold")}${button("try","Practise again","mn-glass")}${button("menu","Menu","mn-quiet")}</section>`);
        return;
      }
      const next=record(profile,s,side),best=next&&me.score>profile.best;
      const unlocked=next&&profile.totals[me.hero]<unlockAt&&next.totals[me.hero]>=unlockAt;
      if(next)store(next);
      reel=highlights(s.history);
      const medal=reel.awards.find(a=>a.ids.includes(side));
      show("end",ending(s,side,profile,best,unlocked,!!wire,flashback(s,reel.scene),medal));
      replay(body,s.history[reel.scene.index],s.players,still);
      if(!still)salute(body);
      audio.play(s.players.every(p=>p.score<=me.score)?"gold":"lose");
    }
    if(wire){
      const again=$("[data-mn=again]"),human=s.players.filter(p=>!p.bot).length;
      again.disabled=s.votes.includes(side);
      again.textContent=(again.disabled?"Waiting":"Rematch")+(s.votes.length?" · "+s.votes.length+"/"+human:"");
    }
  }
  function choose(op,n,bid=currentBid()){
    if(mode!=="game"||s.phase!=="pick"||paused||now()>=s.deadline||practice&&op!=="pick")return;
    const d={op,n,match:s.match,round:s.round,seq:++seq};
    if(op==="pick")d.bid=bid;
    audio.play(op==="pick"?"tap":op==="point"?"bluff":"quip");
    if(local){
      const t=now();
      move(local,side,d,t);
      receive(view(local,side),t);
    }else{
      if(op==="pick"){optimistic=d;paint();}
      const link=wire;
      void link.send("move",d).then(answer=>{
        if(!answer&&link===wire&&optimistic===d&&s.phase==="pick"){
          optimistic=null;paint();notify("No confirmation. Tap your choice again.");
        }
      });
    }
  }
  function setBid(bid){
    if(mode!=="game"||s.phase!=="pick"||paused||now()>=s.deadline||bid>s.players[side].keys)return;
    const n=optimistic?.n??s.choice;
    if(bid===currentBid())return;
    if(n<0){armed=bid;paint();}
    else choose("pick",n,bid);
    audio.play(bid?"keys":"tap");
  }
  async function handleDeal(key){
    if(s?.phase!=="deal"||paused||now()>=s.deadline)return;
    if(key==="swap"||key.startsWith("item-")){ui.edit(s,key);return;}
    const d={round:s.round,match:s.match,op:key,peer:s.deal?.from};
    if(key.startsWith("send-"))Object.assign(d,{op:"offer",peer:+key.at(-1),...ui.offer()});
    if(local){
      const t=now();
      if(move(local,side,d,t))receive(view(local,side),t);
      return;
    }
    const link=wire;
    const result=await link.send("move",d);
    if(link===wire&&s?.phase==="deal"&&s.match===d.match&&s.round===d.round&&!s.deal){
      notify(result?"That thief is busy. Try another.":"Still connecting. Try again.");
    }
  }
  function action(key){
    if(key==="sound"){audio.toggle();volume();return;}
    if(key==="close"){dialog.close();return;}
    if(key==="menu"){menu();return;}
    if(key==="back"){
      if(mode==="menu"){location.hash="#/home";return;}
      if(mode!=="game"||practice){menu();return;}
      modal("Leave the roof?",`<p>${wire?"A computer will take your seat.":"This ends your game."}</p>
        ${button("menu","Leave game","mn-glass")}${button("close","Keep playing","mn-gold")}`);return;
    }
    if(key==="help"){
      modal("How to play",tutorial+(mode==="menu"?button("try","Try a round","mn-gold"):button("close","Got it","mn-gold")));return;
    }
    if(key==="play"||key==="try"){solo(key==="try");return;}
    if(key==="closet"){modal("Choose your thief",wardrobe(profile)+`<small>Solo crew size</small>${sizePicker(soloSize)}${button("close","Done","mn-gold")}`);return;}
    if(key.startsWith("hero-")||key==="gold"){
      const hero=key==="gold"?profile.hero:+key.at(-1);
      store({...profile,hero,gold:key==="gold"?!profile.gold:hero===profile.hero&&profile.gold});
      body.innerHTML=title(profile);action("closet");audio.play("tap");return;
    }
    if(key.startsWith("size-")){
      if(mode==="room"){size=+key.at(-1);drawLobby();}
      else {soloSize=+key.at(-1);dialog.querySelector(".mn-size").outerHTML=sizePicker(soloSize);}
      return;
    }
    if(key==="invite"||key==="quick"){connect(key==="invite"?"create":"quick");return;}
    if(key==="join"){
      modal("Join the crew",`<form><label>Six-character room code<input required maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="ABC234"></label>
        <p role="status"></p><button class="mn-gold">Join room</button></form>`);
      dialog.querySelector("input").focus();return;
    }
    if(key==="copy"){
      const url=location.origin+"/mine"+location.hash;
      if(!navigator.clipboard){notify("Share the six-character code");return;}
      void navigator.clipboard.writeText(url).then(()=>notify("Private link copied")).catch(()=>notify("Share the room code instead"));return;
    }
    if(key==="start"){void wire.send("start",{size});return;}
    if(key==="again"){
      if(wire)void wire.send("again",{match:s.match});else solo();return;
    }
    if(key==="replay"){replay(body,s.history[reel.scene.index],s.players,still);audio.play("deal");return;}
    if(key==="awards"){modal("Rooftop awards",trophies(s,reel.awards,side));return;}
    if(s?.phase==="deal"){void handleDeal(key);return;}
    if(key==="review"){modal("Round recap",historyPanel(s,side));return;}
    if(key==="resolve"&&practice&&s.phase==="pick"&&s.choice>=0){
      const t=now();local.deadline=t;advance(local,t);receive(view(local,side),t);return;
    }
    if(key.startsWith("bid-"))setBid(+key.at(-1));
    if(key.startsWith("pick-"))choose("pick",+key.at(-1));
    if(key.startsWith("point-"))choose("point",+key.at(-1));
    if(key.startsWith("say-"))choose("quip",+key.at(-1));
  }
  on(root,"click",e=>{
    const el=e.target.closest("[data-mn]");
    if(!el||el.disabled)return;
    void unlock();action(el.dataset.mn);
  });
  on(root,"submit",e=>{
    e.preventDefault();
    const code=e.target.querySelector("input").value.trim().toUpperCase();
    if(validCode(code))connect("join",code);
    else e.target.querySelector("p").textContent="Check the six letters and numbers.";
  });
  on(window,"keydown",e=>{
    if(dialog.open||mode!=="game"||e.repeat||e.altKey||e.metaKey||e.ctrlKey)return;
    const k="123qweasd".indexOf(e.key.toLowerCase());
    if(k===-1)return;
    e.preventDefault();void unlock();
    if(k>=6){setBid(k-6);return;}
    choose(k<3?"pick":"point",k%3);
  });
  on(dialog,"close",resume);
  on(document,"visibilitychange",()=>{if(document.hidden){pause();audio.stop();}else resume();});
  on(window,"pagehide",e=>{if(!e.persisted)wire?.stop(false);});
  signal.addEventListener("abort",()=>{
    cancelAnimationFrame(raf);clearTimeout(toast);wire?.stop();audio.stop();
    if(dialog.open)dialog.close();
  },{once:true});
  volume();
  if(validCode(part)){
    const secret=savedSeat(part,"mine");
    connect(secret?"resume":"join",part,secret);
  }else menu();
  // Load on the MINE! route only, before the first countdown.
  for(const name of [...names.keys(),"loot0","loot1","loot2","skyline"]){const image=new Image();image.src=src(name);}
}
