// Audio is unlocked by a gesture and never required to read a cue.
export function synth(settings){
  let ctx, muted = !settings.volume || !settings.effects;
  function unlock(){
    if(muted || !globalThis.AudioContext)return;
    try{
      ctx ??= new AudioContext();
      if(ctx.state==="suspended")void ctx.resume().catch(()=>{});
    }catch{}
  }
  function note(f,end,duration=.14,delay=0,amp=.19,type="sine"){
    if(muted||!ctx||ctx.state!=="running")return;
    const t=ctx.currentTime+delay;
    const osc=ctx.createOscillator(), gain=ctx.createGain();
    osc.type=type;
    osc.frequency.setValueAtTime(f,t);
    osc.frequency.exponentialRampToValueAtTime(end,t+duration);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(amp*(settings.volume||35)*(settings.effects||64)/10000,t+.006);
    gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);osc.stop(t+duration+.01);
  }
  return {
    unlock,
    get muted(){return muted},
    toggle(){muted=!muted;unlock();note(440,660)},
    count(){note(440,440,.11)},
    step(damage,combo){
      note(164,38,.32,0,.68);
      if(damage)note(140,36,.45,0,.3,"sawtooth");
      else if(combo&&combo%4===0)[440,554,660].forEach((f,i)=>note(f,f,.28,i*.07));
    },
    input(ok){if(ok){note(640,880);note(960,960,.14,.07)}else note(210,90,.22,0,.32,"triangle")},
    finish(won){(won?[330,440,554,660,880]:[330,277,220,110]).forEach((f,i)=>note(f,f,.58,i*.13,.4,"triangle"))},
    dispose(){void ctx?.close().catch(()=>{})}
  };
}
