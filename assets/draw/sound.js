import {settings} from "../modules/data.js";

// Keep the racing mix independent of the site's music and spoken cues.
export function audio(){
  let ctx,bus,motor,noise,disposed=false,quiet=false;
  let phase,match,round,count=4,boost=0,off=false,bump=-1,stroke=-1,note=0;
  const voices=new Set(),ink=[587,740,880,988,880,740];
  const level=()=>Math.fround(Math.min(1,settings.volume*settings.effects/10000));
  const muted=()=>quiet||!(level()>0);
  function unlock(){
    if(disposed||muted())return;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      if(!ctx)ctx=new Audio();
      if(ctx.state!=="running")ctx.resume().catch(()=>{});
    }catch{} // Silent play is available without an audio device.
  }
  function stop(){
    if(!bus)return;
    const t=ctx.currentTime;
    bus.gain.setTargetAtTime(0,t,.004);
    for(const source of voices)source.stop(t+.025);
    voices.clear();bus=motor=null;
  }
  function audible(){
    if(!ctx||disposed||document.hidden||muted()||ctx.state!=="running"){
      stop();return false;
    }
    if(!bus){bus=ctx.createGain();bus.connect(ctx.destination)}
    if(bus.gain.value!==level())bus.gain.value=level();
    return true;
  }
  function source(node){
    voices.add(node);
    node.onended=()=>{voices.delete(node);node.disconnect()};
    return node;
  }
  function ping(hz,length,power,delay=0,end=hz){
    const t=ctx.currentTime+delay,osc=source(ctx.createOscillator()),amp=ctx.createGain();
    osc.frequency.setValueAtTime(hz,t);
    if(end!==hz){
      osc.type="triangle";
      osc.frequency.exponentialRampToValueAtTime(end,t+length);
    }
    amp.gain.setValueAtTime(0,t);
    amp.gain.linearRampToValueAtTime(power,t+.006);
    amp.gain.exponentialRampToValueAtTime(.0001,t+length);
    osc.connect(amp);amp.connect(bus);osc.start(t);osc.stop(t+length+.01);
  }
  function chime(notes,step=.078){
    notes.forEach((hz,i)=>ping(hz,i===notes.length-1?.43:.24,.25,i*step));
  }
  // Two continuous sources for the motor and tyres. Only automate parameters
  // as the speed changes, instead of scheduling a new sound on every frame.
  function drive(f){
    const t=ctx.currentTime;
    if(!motor){
      const rotor=source(ctx.createOscillator()),tyres=source(ctx.createBufferSource());
      const filter=ctx.createBiquadFilter(),hiss=ctx.createGain(),amp=ctx.createGain();
      if(!noise){
        noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
        const samples=noise.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      }
      tyres.buffer=noise;tyres.loop=true;
      rotor.type="sawtooth";rotor.frequency.value=39;
      filter.frequency.value=180;filter.Q.value=.32;
      hiss.gain.value=amp.gain.value=0;
      tyres.connect(hiss);hiss.connect(filter);rotor.connect(filter);
      filter.connect(amp);amp.connect(bus);rotor.start();tyres.start();
      motor={rotor,filter,hiss,amp,next:0};
    }
    if(t<motor.next)return;
    motor.next=t+.055;
    const dirt=f.off,hot=f.boost>0&&!dirt;
    const p=f.players[f.side],skid=Math.abs(p.slide||0),wind=p.draft||0;
    const rpm=35+Math.min(5,f.speed||0)*12+Math.sin(9*t)*1.3;
    motor.rotor.frequency.setTargetAtTime(dirt?44+Math.sin(t*27)*5:rpm+(hot?18:0),t,.095);
    motor.filter.frequency.setTargetAtTime(dirt?760:(hot?920:rpm*4)+skid*1650+wind*260,t,.06);
    motor.hiss.gain.setTargetAtTime(dirt?2.4:(hot?1.2:.28)+skid*1.5+wind*.45,t,.045);
    motor.amp.gain.setTargetAtTime(hot?.115:.082,t,.055);
  }
  function frame(f){
    const changed=f.match!==match||f.round!==round||f.phase!==phase;
    if(changed)stop();
    if(!audible())return;
    const starting=f.phase==="ready"||f.phase==="preview";
    if(changed){
      match=f.match;round=f.round;phase=f.phase;
      count=4;off=false;boost=0;
      if(starting){
        if(f.left>3)chime(f.phase==="preview"?[330,494,659,988]:[294,440,587]);
      }else{
        ping(135,.27,.27,0,66);
        chime([587,880,1175],.048);
      }
    }
    if(starting){
      const n=Math.ceil(f.left);
      if(n>0&&n<count){count=n;ping(740,.14,.3)}
      return;
    }
    if(f.finish||(f.phase==="build"&&f.side===f.architect)){
      if(motor){stop();audible();chime([440,587,880])}
      return;
    }
    drive(f);
    if(f.boost>boost+.18&&!f.off){
      ping(175,.34,.22,0,735);chime([880,1175],.066);
    }
    if(f.off&&!off&&ctx.currentTime-bump>.45){
      bump=ctx.currentTime;
      ping(248,.19,.28,0,84);ping(133,.15,.19,.08,61);
    }
    off=f.off;boost=f.boost||0;
  }
  function hidden(){if(document.hidden)stop()}
  document.addEventListener("visibilitychange",hidden);
  return {unlock,frame,stop,get muted(){return muted()},
    toggle(){
      if(!(level()>0))return;
      quiet=!quiet;
      if(muted())stop();
      else {unlock();if(audible())chime([587,880],.045)}
    },
    pen(){
      if(audible()&&ctx.currentTime-stroke>.14){
        stroke=ctx.currentTime;ping(ink[note++%ink.length],.105,.15);
      }
    },
    win(first){
      stop();
      if(audible())chime(first?[294,440,587,740,880,1175]:[587,440,330,294],.11);
    },
    dispose(){
      disposed=true;stop();document.removeEventListener("visibilitychange",hidden);
      ctx?.close().catch(()=>{});ctx=noise=null;
    }
  };
}
