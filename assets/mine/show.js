import {trajectory,accessory,expression,colors,pose,pathOf} from "./stunts.js";
import {audit} from "./deals.js";
import {settings} from "../modules/data.js";
import {tone,stopAudio} from "../modules/sound.js";
import {ROUNDS} from "./rules.js";

const fx={
  keys:[740,988],unlock:[392,587,784,988,1175,1568],deal:[523,659,988],busted:[440,311,220,155],tap:[493,740],bluff:[392,311],go:[392,493,587,784],
  win:[392,523,659,783,1047],lose:[220,196,130],gold:[523,659,784,1047,1319,1568],
  tick:[880],quip:[587,880,659],air:[247,349,523]
};
// A short, syncopated pizzicato score. Schedule just the current beat so
// returning from a hidden tab never queues a backlog of music.
export function score(){
  let muted=!settings.volume,last=-1;
  function play(id){
    if(muted||!settings.effects||document.hidden)return;
    if(id==="crash"){
      tone(210,.17,0,"triangle",0,.52*settings.effects/100,58);
      tone(115,.24,.16,"sine",.11,.44*settings.effects/100,310);
      return;
    }
    fx[id].forEach((hz,i)=>tone(hz,id==="tick"?.048:.126,.07*i,"sine",i*.074,.34*settings.effects/100));
  }
  function beat(t,round){
    if(muted||!settings.music||document.hidden)return;
    const k=Math.floor(t/(round===ROUNDS?126:155));
    if(last===k||k<0)return;
    last=k;
    const v=settings.music/100,root=[146.83,146.83,196,164.81,146.83,174.61,130.81,110][Math.floor(k/8)%8];
    const step=k%8;
    if(step===0||step===4)tone(root*(step===4?.75:1),.18,-.18,"triangle",0,.2*v);
    const melody=[2,3,0,2.38,0,2,3.56,0,0,3,2,0,3.56,3,0,2.38][k%16];
    if(melody)tone(root*melody,.085,.19,"triangle",0,.13*v);
    if(step===3||step===6)tone(3*root,.051,-.24,"sine",.03,.09*v);
  }
  return {play,beat,stop:stopAudio,get muted(){return muted;},toggle(){
    muted=!muted;if(muted)stopAudio();else play("tap");
  }};
}
const centre=rect=>[rect.left+rect.width/2,rect.top+rect.height/2];
// The same choreography drives the live jump and the half-speed replay.
// Seeking from the server clock keeps a late tab on the same reveal.
export function scramble(board,last,late,players,rate=1){
  const fx=board.querySelector(".mn-fx"),box=fx.getBoundingClientRect();
  const runners=[...board.querySelectorAll(".mn-runner")],targets=[...board.querySelectorAll(".mn-object")];
  const frames=runners.map(el=>el.querySelector("img").getBoundingClientRect());
  const origins=frames.map(centre);
  const points=targets.map(el=>centre(el.getBoundingClientRect()));
  const size=Math.min(box.width/850,box.height/560,1);
  const launch=(el,keys,ms,delay=0,remove=false)=>{
    if(late>=ms+delay){if(remove)el.remove();return;}
    const a=el.animate(keys,{duration:ms,delay,fill:"backwards"});
    a.playbackRate=rate;a.currentTime=Math.max(0,late);
    if(remove)a.onfinish=()=>el.remove();
  };
  const spawn=(x,y,c,html="",color="")=>{
    const el=document.createElement("i");el.className=c;el.innerHTML=html;
    el.style.left=x-box.left+"px";el.style.top=y-box.top+"px";
    if(color)el.style.setProperty("--dust",color);
    fx.append(el);return el;
  };
  const hits=Math.max(...last.counts),slot=last.counts.indexOf(hits);
  if(hits>1&&rate===1){
    const [x,y]=points[slot],zoom=Math.min(.17,.06+hits*.02);
    const dx=(box.left+box.width*.5-x)*zoom,dy=(box.top+box.height*.5-y)*zoom;
    launch(board,[{transform:"none"},{transform:pose(dx,dy,0,1+zoom),offset:.37},
      {transform:pose(dx-6,dy+3,-.6,1+zoom),offset:.43},{transform:pose(dx+5,dy-2,.4,1+zoom),offset:.49},
      {transform:pose(dx,dy,0,1+zoom),offset:.64},{transform:"none"}],930,365);
  }
  const crossed=last.picks.findIndex((_,i)=>audit(last,i)?.result==="broken");
  if(crossed!==-1){
    const title=spawn(box.left+box.width*.5,box.top+box.height*(rate===1?.27:.53),"mn-betray","Double cross!");
    launch(title,[{transform:"scale(2.1) rotate(9deg)",opacity:0},{transform:"scale(.92) rotate(-6deg)",opacity:1,offset:.16},
      {transform:"scale(1) rotate(-4deg)",opacity:1,offset:.84},{transform:"scale(.9) rotate(-4deg)",opacity:0}],1020,694,true);
  }
  runners.forEach((el,i)=>{
    const n=last.picks[i];
    if(n<0)return;
    const [x,y]=origins[i],[px,py]=points[n],dx=px-x,dy=py-y;
    const crowd=last.picks.flatMap((k,j)=>k===n?[j]:[]),crash=!last.earnings[i];
    const spread=(crowd.indexOf(i)-(crowd.length-1)/2)*Math.min(60*size,box.width*.27/crowd.length);
    const hero=players[i].hero,keys=trajectory(hero,dx,dy,spread,crash);
    launch(el,pathOf(keys),1740);
    const face=document.createElement("span");
    face.className="mn-reaction";face.setAttribute("aria-hidden","true");
    face.style.width=Math.min(frames[i].width,frames[i].height)+"px";
    face.innerHTML=expression(hero,crash);el.append(face);
    launch(face,[{opacity:0,transform:crash?"scale(1.18)":"translateY(-20%)"},
      {opacity:1,transform:"none",offset:.12},{opacity:1,offset:.83},{opacity:0}],1190,1440,true);
    // Coloured trails follow the actual arc, including the teleport.
    for(let k=0;k<7;k++){
      const step=keys[4+3*k];
      const dust=spawn(x+step.x,y+step.y,"mn-dust mn-dust-"+hero,"",colors[hero]);
      launch(dust,[{opacity:0,transform:pose(0,0,0,.15)},{opacity:.9,transform:pose(0,0,0,1),offset:.22},
        {opacity:0,transform:pose((k%2?1:-1)*28*size,-46*size,75,hero===3?2.8:.2)}],hero===3?580:345,148+96*k,true);
    }
    if(hero===4||crash&&crowd[0]===i){
      const shock=spawn(px,py,"mn-shock","",colors[hero]);
      launch(shock,[{transform:"scale(.12)",opacity:.9},{transform:"scale(2.1)",opacity:0}],535,680,true);
    }
    if(crash){
      const hat=spawn(px+spread,py,"mn-hat",accessory(hero));
      const dir=spread===0?(i%2?-1:1):Math.sign(spread);
      launch(hat,[{transform:pose(0,0),opacity:0},{transform:pose(dir*60*size,-105*size,220),opacity:1,offset:.32},
        {transform:pose(dir*145*size,75*size,460,.6),opacity:0}],850,733,true);
    }else{
      launch(targets[n].querySelector("img"),[{transform:"none"},{transform:"scale(1.22)",offset:.16},
        {transform:pose(-dx,-dy,355,.34),opacity:1,offset:.94},{transform:pose(-dx,-dy,360,.1),opacity:0}],1010,720);
    }
  });
  last.counts.forEach((count,n)=>{
    if(count===0)return;
    const [x,y]=points[n],hit=!last.earnings.some((v,k)=>v&&last.picks[k]===n);
    if(count>1&&!hit){
      const spark=spawn(x,y,"mn-unlocked");
      launch(spark,[{transform:"scale(.35)",opacity:0},{transform:"scale(.94)",opacity:.95,offset:.35},
        {transform:"scale(1.42)",opacity:0}],880,695,true);
    }
    if(!(hit&&crossed!==-1)){
      const burst=spawn(x,y,hit?"mn-pow":"mn-bonus",hit?"BONK!":"+"+last.values[n].toLocaleString("en-US"));
      launch(burst,[{transform:"scale(.25)",opacity:0},{transform:"scale(1.13) rotate(-9deg)",opacity:1,offset:.13},
      {transform:"translateY(-9px) rotate(-6deg)",opacity:1,offset:.68},{transform:"translateY(-45px)",opacity:0}],1100,725,true);
    }
    for(let j=0;j<13;j++){
      const angle=j*2.4,d=155*size*(.5+Math.random());
      const dx=Math.cos(angle)*d,dy=Math.sin(angle)*d;
      const el=spawn(x,y,hit?"mn-star":j%2?"mn-bill":"mn-coin");
      launch(el,[{transform:pose(0,0,0,.3),opacity:0},
        {transform:pose(dx*.6,dy*.6-50*size,175,1),opacity:1,offset:.32},
        {transform:pose(dx,dy+70*size,460,.55),opacity:0}],880+Math.random()*340,735,true);
    }
  });
}
export function replay(panel,last,players,still){
  const screen=panel.querySelector(".mn-screen");
  if(still){
    panel.querySelector(".mn-rewind").hidden=true;
    return;
  }
  for(const a of screen.getAnimations({subtree:true}))a.cancel();
  screen.querySelector(".mn-fx").replaceChildren();
  screen.querySelectorAll(".mn-reaction").forEach(el=>el.remove());
  scramble(screen,last,0,players,.5);
}
export function salute(panel){
  panel.querySelectorAll(".mn-podium img").forEach((img,i)=>{
    img.animate([{transform:"translateY(10px)"},{transform:"translateY(-22px) rotate(-9deg)"},{transform:"translateY(0)"},{transform:"translateY(-7px) rotate(5deg)"},{transform:"none"}],
      {duration:800,delay:80*i,easing:"ease-out"});
  });
}
