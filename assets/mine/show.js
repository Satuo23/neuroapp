import {settings} from "../modules/data.js";
import {tone,stopAudio} from "../modules/sound.js";
import {ROUNDS} from "./rules.js";

const fx={
  tap:[493,740],bluff:[392,311],go:[392,493,587,784],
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
const clamp=x=>Math.max(0,Math.min(1,x));
const frame=(x,y,a,s)=>`translate3d(${x}px,${y}px,0) rotate(${a}deg) scale(${s})`;

// Flight and impact are tied to the server reveal, never to a local
// timeout. Set currentTime on reconnect instead of replaying a whole jump.
export function scramble(board,last,late){
  const fx=board.querySelector(".mn-fx"),box=fx.getBoundingClientRect();
  const runners=[...board.querySelectorAll(".mn-runner")];
  const targets=[...board.querySelectorAll(".mn-object")];
  const origins=runners.map(el=>centre(el.getBoundingClientRect()));
  const points=targets.map(el=>centre(el.getBoundingClientRect()));
  const launch=(el,keys,ms,delay=0,remove=false)=>{
    if(late>=ms+delay){if(remove)el.remove();return;}
    const a=el.animate(keys,{duration:ms,delay,fill:"backwards"});
    a.currentTime=Math.max(0,late);
    if(remove)a.onfinish=()=>el.remove();
  };
  const hasCrash=last.counts.some(n=>n>1);
  if(hasCrash)launch(board,[{transform:"translate(0)"},{transform:"translate(-5px,3px)"},{transform:"translate(4px,-3px)"},{transform:"translate(0)"}],220,740);
  runners.forEach((el,i)=>{
    const n=last.picks[i];
    if(n<0)return;
    const [x,y]=origins[i],[px,py]=points[n];
    const crash=last.counts[n]>1,dir=px>=x?1:-1;
    const dx=px-x,dy=py-y,arc=Math.min(145,-dy*.47);
    const path=[];
    for(let k=0;k<=42;k++){
      const time=k/42;
      const to=time<.5;
      const u=clamp(to?time/.42:(1-time)/.5);
      const lunge=to?1-(1-u)**1.46:u;
      const h=4*u*(1-u)*arc*(to?1:crash?.62:.33);
      const angle=to?dir*30*Math.sin(Math.PI*u):crash?-dir*360*(1-u):dir*-17*Math.sin(Math.PI*u);
      path.push({transform:frame(dx*lunge,dy*lunge-h,angle,1+Math.sin(u*Math.PI)*.2-(crash?.18:0)*u)});
    }
    launch(el,path,1740);
    if(!crash)launch(targets[n].querySelector("img"),[
      {transform:"none"},{transform:"scale(1.23)",offset:.16},
      {transform:frame(-dx,-dy,355,.28),opacity:1,offset:.94},{transform:frame(-dx,-dy,360,.1),opacity:0}
    ],1010,720);
  });
  last.counts.forEach((count,n)=>{
    if(count===0)return;
    const [x,y]=points[n],hit=count>1;
    const spawn=(c,txt="")=>{
      const el=document.createElement("i");el.className=c;el.textContent=txt;
      el.style.left=x-box.left+"px";el.style.top=y-box.top+"px";fx.append(el);return el;
    };
    const burst=spawn(hit?"mn-pow":"mn-bonus",hit?"BONK!":"+"+last.values[n].toLocaleString("en-US"));
    launch(burst,[{transform:"scale(.25)",opacity:0},{transform:"scale(1.13) rotate(-9deg)",opacity:1,offset:.13},
      {transform:"translateY(-9px) rotate(-6deg)",opacity:1,offset:.68},{transform:"translateY(-45px)",opacity:0}],1210,725,true);
    for(let j=0;j<15;j++){
      const angle=j*2.4,d=Math.min(box.width*.19,155)*(.5+Math.random());
      const dx=Math.cos(angle)*d,dy=Math.sin(angle)*d;
      const el=spawn(hit?"mn-star":j%2?"mn-bill":"mn-coin");
      launch(el,[{transform:frame(0,0,0,.3),opacity:0},
        {transform:frame(dx*.6,dy*.6-50,175,1),opacity:1,offset:.32},
        {transform:frame(dx,dy+70,460,.55),opacity:0}],880+Math.random()*340,735,true);
    }
  });
}
export function salute(panel){
  panel.querySelectorAll(".mn-podium img").forEach((img,i)=>{
    img.animate([{transform:"translateY(10px)"},{transform:"translateY(-22px) rotate(-9deg)"},{transform:"translateY(0)"},{transform:"translateY(-7px) rotate(5deg)"},{transform:"none"}],
      {duration:800,delay:80*i,easing:"ease-out"});
  });
}
