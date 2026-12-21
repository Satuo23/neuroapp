export {create} from "./hunter-station.js";

export const mission={
  title:"The Invisible Hunter",accent:"#70f7de",audio:true,withStyles:true,
  intro:"Something is breathing in the sealed station. Track it by sound and reach the last escape pod.",
  help:"Use stereo headphones with the left and right sides matched. Tap Play and follow the sound, then choose a passage. The hunter appears only after your call. Replay a clue as often as you need. Keep the volume comfortable.",
  levels:[
    {name:"Footfall",story:"Two metallic steps come from one side of the airlock. Pick the side you hear.",rounds:5},
    {name:"Behind the glass",story:"Find the breath in one of three passages. If it sounds equally loud in both ears, choose Centre.",rounds:5},
    {name:"Echo chamber",story:"A near footstep lands once. A distant step comes back twice as an echo. Pick both the side and the distance.",rounds:5},
    {name:"The pursuit",story:"It moves one passage per step and turns back at either end. Hear two steps and predict where the third will land.",rounds:5},
    {name:"The last hatch",story:"A footstep marks one unsafe hatch. A breath marks another. Choose the silent hatch to reach the escape pod.",rounds:5}
  ],
  ending:"The hunter slips into the pod beside you. Every passage it marked opens to space. It was leading you out."
};

const lanes=["Left","Centre","Right"];
const words=["left","centre","right"];
const objectives=[
  ["Where are the footsteps?","Two steps, both on the same side."],
  ["Where is it breathing?","Equal sound in both ears means Centre."],
  ["How far away is the step?","Pick the side too. Two echoes mean far. One dry step means near."],
  ["Where will it step next?","It moves one passage at a time and turns back at the ends. Listen to two steps, then predict the third."],
  ["Which hatch is safe?","A step and a breath mark two unsafe hatches. Pick the one you didn’t hear."]
];
const names=["Track footsteps","Locate breathing","Side and distance","Predict the third step","Find the silent hatch"];

export function hunt(level,random){
  const pick=a=>a[Math.floor(random()*a.length)];
  let answer=pick([0,2]),choices=["Left","Right"],correct=answer/2;
  let hunter=answer,far=false,trail=[answer],line;
  const events=[];
  const emit=(lane,at,kind="step")=>events.push({lane,at,kind});
  if(level===1){
    emit(answer,0);emit(answer,.56);
    line="Both steps came from the "+words[answer]+" passage.";
  }else if(level===2){
    hunter=answer=correct=pick([0,1,2]);choices=lanes;trail=[answer];
    emit(answer,0,"breath");
    line=answer===1?"The breath was centred equally in both ears.":"The breath came from the "+words[answer]+" passage.";
  }else if(level===3){
    far=random()<.5;
    choices=["Near left","Near right","Far left","Far right"];
    correct+=far?2:0;
    emit(answer,0);
    line="The step came from the "+words[answer]+". "+(far?"Two fading echoes placed it far down the hall.":"No returning echo meant it was nearby.");
  }else if(level===4){
    trail=pick([[0,1,2],[2,1,0],[1,2,1],[1,0,1]]);
    choices=lanes;
    hunter=answer=correct=trail[2];
    emit(trail[0],0);emit(trail[1],.73);
    line=lanes[trail[0]]+" → "+lanes[trail[1]]+" → "+lanes[trail[2]]+". "+(trail[1]===1?"It continued across the hall.":"It reached the edge and turned back.");
  }else{
    hunter=pick([0,1,2]);
    const second=pick([0,1,2].filter(n=>n!==hunter));
    trail=[hunter,second];answer=correct=3-hunter-second;choices=lanes;
    emit(hunter,0);emit(second,.62,"breath");
    line="You heard a step "+(hunter===1?"in the centre":"on the "+words[hunter])+" and breathing "+(second===1?"in the centre":"on the "+words[second])+". "+lanes[answer]+" was the silent hatch.";
  }
  return {level,answer,choices,correct,hunter,far,events,trail,line};
}

// Synthesize a mono source and its early reflections, then place the whole
// sound in a stereo buffer. All replays of a clue use identical samples.
export function recording(h,rate,seed){
  const duration=h.level===3?1.36:Math.max(...h.events.map(e=>e.at+(e.kind==="step"?.49:.96)));
  const channels=[new Float32Array(Math.ceil(duration*rate)),new Float32Array(Math.ceil(duration*rate))];
  let state=seed>>>0;
  const noise=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/2147483648)-1;
  for(const e of h.events){
    const air=e.kind==="breath";
    const len=Math.floor(rate*(air?.96:.49));
    const mono=new Float32Array(len);
    const tau=Math.PI*2;
    let low=0,high=0,rumble=0;
    for(let i=0;i<len;i++){
      const t=i/rate,x=noise();
      low+=(x-low)*.094;high+=(x-high)*.44;
      rumble+=(low-rumble)*.025;
      const hiss=high-low;
      if(air){
        const amp=Math.sin(Math.PI*t/.96)**1.4*(.83+.11*Math.sin(tau*t*7.4)+.06*Math.sin(tau*t*19));
        mono[i]=amp*(hiss*.79+(low-rumble)*1.11+.07*Math.sin(tau*(247*t-27*t*t)+.4*Math.sin(21*t)));
      }else{
        const strike=.46*Math.sin(tau*(97*t+2.2*(1-Math.exp(-46*t))))*Math.exp(-16*t);
        let metal=0;
        for(const hz of [367,683,975,1493])metal+=Math.sin(tau*hz*t)*.067;
        const heel=Math.min(1,t*510)*(strike+metal*Math.exp(-11*t)+hiss*.63*Math.exp(-54*t));
        const u=t-.091;
        const toe=u>0?(Math.sin(tau*u*156)*.23+hiss*.52)*Math.min(1,u*490)*Math.exp(-28*u):0;
        mono[i]=(heel+toe)*Math.min(1,(len-i)/(rate*.025));
      }
    }
    const refs=h.far?[[0,.74],[.34,.46],[.68,.29]]:[[0,1]];
    for(const [delay,volume] of refs)for(let ch=0;ch<2;ch++){
      const across=e.lane!==1&&ch!==e.lane/2;
      const gain=volume*(e.lane===1?.707:across?.135:.99);
      const start=Math.round((e.at+delay+(across?.00056:0))*rate);
      for(let i=0;i<len&&i+start<channels[ch].length;i++)channels[ch][i+start]+=mono[i]*gain;
    }
  }
  let peak=.6;
  for(const ch of channels)for(let i=0;i<ch.length;i++)peak=Math.max(peak,Math.abs(ch[i]));
  for(const ch of channels)for(let i=0;i<ch.length;i++)ch[i]*=.83/peak;
  return channels;
}

const arrows=[
  "M18 12H5M11 6l-6 6 6 6",
  "M12 20V4M6 10l6-6 6 6",
  "M5 12h13M12 6l6 6-6 6"
];
export function round({level,host,scene,finish,signal,audio,volume,settings,seed,random}){
  const h=hunt(level,random),[title,note]=objectives[level-1];
  const stereoOff=settings?.stereo===false;
  host.innerHTML=`<h2>${title}</h2><p>${note}</p>
    <button type="button" class="om-primary hunter-play">
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 20 20" fill="currentColor"><path d="M4 2 18 10 4 18Z"/></svg>
      <span>${stereoOff?"Play in stereo":"Play"}</span>
    </button>
    <div role="status" class="hunter-status">${stereoOff?"Play uses stereo for this round only.":"Use stereo headphones. Listen before you choose."}</div>
    <div class="hunter-gates" style="--lanes:${h.choices.length===3?3:2}">${h.choices.map((name,i)=>{
      const side=h.choices.length===3?i:(i%2)*2;
      return `<button type="button" class="om-secondary" data-hunter="${i}" disabled>
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${arrows[side]}"/></svg>${name}</button>`;
    }).join("")}</div>`;
  const btn=host.querySelector(".hunter-play"),status=host.querySelector(".hunter-status");
  const text=btn.querySelector("span"),doors=[...host.querySelectorAll("[data-hunter]")];
  let heard=false,playing=false,done=false,clip,source,gain,started;
  scene({hunt:true});
  const mute=()=>{
    if(source){source.onended=null;source.stop();source.disconnect();source=null}
    gain?.disconnect();gain=null;
  };
  signal.addEventListener("abort",mute,{once:true});
  function busy(value){
    playing=value;btn.disabled=value;
    for(const d of doors)d.disabled=value||!heard;
    host.classList.toggle("hunter-listening",value);
    scene({hunt:true,listening:value});
  }
  btn.addEventListener("click",async()=>{
    if(playing||done||signal.aborted)return;
    if(!audio||!(volume>0)){
      status.textContent="Turn up the game volume or enable sound, then try again.";return;
    }
    busy(true);
    try{
      if(audio.state!=="running")await audio.resume();
      if(signal.aborted)return;
      if(!clip){
        const stereo=recording(h,audio.sampleRate,seed);
        clip=audio.createBuffer(2,stereo[0].length,audio.sampleRate);
        for(let j=0;j<2;j++)clip.getChannelData(j).set(stereo[j]);
      }
      source=audio.createBufferSource();source.buffer=clip;
      gain=audio.createGain();gain.gain.value=Math.min(1,volume);
      source.connect(gain);gain.connect(audio.destination);
      source.onended=()=>{
        if(signal.aborted||done)return;
        source.disconnect();source=null;gain.disconnect();gain=null;
        heard=true;started=performance.now();busy(false);
        text.textContent="Replay";status.textContent="Choose a passage or listen again.";
      };
      text.textContent="Listening…";status.textContent="Follow the sound in your headphones.";
      source.start();
    }catch{
      mute();busy(false);text.textContent="Play";status.textContent="Sound could not start. Check your audio and tap Play.";
    }
  },{signal});
  for(const el of doors)el.addEventListener("click",()=>{
    if(playing||!heard||done||signal.aborted)return;
    done=true;
    const key=Number(el.dataset.hunter);
    for(const door of doors)door.disabled=true;
    btn.disabled=true;
    scene({hunt:true,revealed:true,answer:h.answer,hunter:h.hunter,trail:h.trail,far:h.far});
    finish({correct:key===h.correct,detail:h.line,tag:names[level-1],choice:h.choices[key],rt:Math.round(performance.now()-started)});
  },{signal});
}
