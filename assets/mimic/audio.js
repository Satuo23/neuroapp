// Pairs of slightly detuned partials give the organism a slow breathing pulse.
// The scanner tick is identical for every frame, including decoys and matches.
const chords={
  idle:[1,1.5,2.25],scan:[1,2,3],xray:[1.5,2.25,3.75],boss:[.75,1,1.06],
  mirror:[1,1.49,2.02],bay:[1,1.5,2.5]
};
const key=level=>[110,123.47,98,82.41,110][level-1]||110;
const gain=v=>Math.max(0,Math.min(1,Number(v)/100||0));
export function soundscape(settings){
  let ctx,bed,quiet=false,paused=false,disposed=false,mode="idle",level=1;
  const voices=new Set();
  const mix=channel=>gain(settings.volume)*gain(settings[channel]);
  const muted=()=>quiet||!(mix("music")||mix("effects"));
  const canPlay=()=>ctx&&!disposed&&!paused&&!muted()&&!document.hidden;
  function voice(hz,volume,pan=0){
    const o=ctx.createOscillator(),g=ctx.createGain();
    const p=settings.stereo&&ctx.createStereoPanner?.();
    o.frequency.value=hz;g.gain.value=volume;
    o.connect(g);
    if(p){p.pan.value=pan;g.connect(p);p.connect(ctx.destination)}
    else g.connect(ctx.destination);
    const v={o,g};
    voices.add(v);
    o.onended=()=>{voices.delete(v);o.disconnect();g.disconnect();if(p)p.disconnect()};
    return v;
  }
  function fade(group,duration){
    if(!ctx||!group)return;
    const t=ctx.currentTime;
    for(const v of group){
      const a=v.g.gain;
      a.cancelScheduledValues(t);a.setTargetAtTime(0,t,duration/6);
      v.o.stop(t+duration);
    }
  }
  function music(){
    if(!canPlay()||bed||!mix("music"))return;
    const base=key(level),t=ctx.currentTime;
    const vol=mix("music")*(mode==="scan"?.042:.084);
    bed=[];
    (chords[mode]||chords.idle).forEach((ratio,i)=>{
      for(const sign of [-1,1]){
        const v=voice(base*ratio+sign*(mode==="boss"?.76:.1+i*.036),0,sign*.56);
        v.g.gain.setTargetAtTime(vol/(i+1),t,.23+i*.14);
        v.o.start(t);bed.push(v);
      }
    });
  }
  function unlock(){
    if(disposed||muted()||document.hidden)return;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      ctx??=new Audio();
      if(ctx.state!=="running")ctx.resume().catch(()=>{});
      music();
    }catch{} // Sound is optional on restricted devices.
  }
  function stop(){
    fade(voices,.03);bed=null;
  }
  function suspend(){
    paused=true;stop();
  }
  function setScene(next,n=1){
    if(next==="pause")return suspend();
    if(mode!==next||level!==n){fade(bed,.48);bed=null}
    mode=next;level=n;paused=false;music();
  }
  function cue(name,n=1){
    if(!canPlay()||!mix("effects"))return;
    const time=ctx.currentTime,base=key(n),volume=mix("effects");
    function ping(r,len,amp,delay=0,to=r,pan=0){
      const t=time+delay,{o,g}=voice(base*r,0,pan);
      if(to!==r){
        o.type="triangle";
        o.frequency.setValueAtTime(base*r,t);
        o.frequency.exponentialRampToValueAtTime(base*to,t+len);
      }
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(amp*volume,t+Math.min(.012,len*.16));
      g.gain.exponentialRampToValueAtTime(.0001,t+len);
      o.start(t);o.stop(t+len+.01);
    }
    function call(notes,step,tail){
      notes.forEach((r,i)=>ping(r,tail,.22,i*step,r,i%2?.4:-.4));
    }
    switch(name){
      case "frame":ping(7,.047,.085);break;
      case "select":ping(5,.12,.2);break;
      case "start":call([2,3,4.5],.085,.42);break;
      case "ready":ping(6,.24,.19);ping(9,.2,.09,.04);break;
      case "hit":call([4,6,8],.065,.43);break;
      case "miss":ping(3,.32,.25,0,1.3);break;
      case "xray":ping(1.5,.65,.25,0,9,-.5);ping(12,.42,.14,.23,6,.5);break;
      case "boss":
        ping(.75,1.35,.33,0,.5);
        ping(3,.58,.27,0,5,-.7);ping(4.5,.67,.24,.33,1.5,.7);break;
      case "clear":call([2,3,4,5,6,8],.105,.8);break;
      case "fail":call([3,2.25,1.5,1],.16,.65);break;
      case "reveal":
        ping(.5,2,.36,0,1);ping(2,.98,.26,.07,4.5,-.65);
        ping(4.5,1,.23,.57,2,.65);
        [2,3,4,5,8].forEach((r,i)=>ping(r,1.45,.19,1+i*.13));break;
    }
  }
  function hidden(){if(document.hidden)suspend()}
  document.addEventListener("visibilitychange",hidden);
  return {unlock,cue,setScene,suspend,get muted(){return muted()},
    toggle(){quiet=!quiet;if(quiet)stop();else unlock();return !muted()},
    dispose(){
      if(disposed)return;
      disposed=true;document.removeEventListener("visibilitychange",hidden);
      stop();ctx?.close().catch(()=>{});ctx=null;
    }};
}
