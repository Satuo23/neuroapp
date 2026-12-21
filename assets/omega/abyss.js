export {create} from "./abyss-reef.js";

export const mission={
  title:"Voices of the Abyss",accent:"#68f6ee",audio:true,withStyles:true,
  intro:"Pilot a submarine into a singing ocean. Follow one voice through the chorus and listen for a double call.",
  help:"Play the recording. First you hear one voice alone. After a pause, listen for it on every beat. Pick Double if that voice calls twice on any one beat, otherwise pick Single. Other creatures may double too. Replay freely. Headphones help, but pitch and tone also work in mono.",
  levels:[
    {name:"Sunlit shelf",story:"Follow the high, rising call of the glass ray. Did it chirp twice on any one beat? Ignore the low whale.",rounds:4},
    {name:"Midnight reef",story:"The voices trade places. Learn the solo call, then listen for a double from that voice alone.",rounds:5},
    {name:"The choir",story:"Three species sing together. Track the solo voice through the mix and decide if it doubled.",rounds:5},
    {name:"The imitator",story:"The imitator sings the ray’s melody backwards. Follow only the direction of the solo call and listen for a double.",rounds:5},
    {name:"Black water",story:"At 10,000 m the lights go out. Follow the hollow sonar ping in the dark and report a double, even if another voice imitates it.",rounds:6}
  ],
  ending:"The ping came from a black box in the trench. A glass ray answers it with the same call you heard at the surface."
};

// Start and end frequency, amplitude and overtones give each species a
// distinct voice even in mono. The imitator reverses the ray's contour.
const voices=[
  ["Glass ray","high rising chirp",730,1220,.15,[1,.12,.04]],
  ["Moon whale","low falling hum",325,205,.22,[1,.33,.14]],
  ["Bell jelly","bright, steady chime",1400,1395,.126,[1,.13,.06]],
  ["Imitator","high falling chirp",1220,730,.15,[1,.12,.04]],
  ["Sonar","hollow, steady ping",558,558,.17,[1,.01,.28]]
];
const leadIn=1.02,secondHit=.205;

export function recording(level,index,random,prior=[]){
  const pick=n=>Math.floor(random()*n);
  const previous=prior.at(-1);
  const missed=previous&&!previous.correct?voices.findIndex(([name])=>previous.tag?.startsWith(name+" ·")):-1;
  const roster=[[0],[0,1],[0,1,2],[0,3],[4]][level-1];
  const revisit=roster.length>1&&roster.includes(missed);
  const target=revisit?missed:roster[index%roster.length];
  const company=[[1],[1-target],[0,1,2].filter(v=>v!==target),[3-target,1],[2,pick(2)?1:3]][level-1];
  const beats=[4,5,5,6,6][level-1],period=[.63,.56,.55,.54,.50][level-1];
  const direction=pick(2)?1:-1;
  const depth=[300,1100,3200,6450,10000][level-1];
  // Keep the two outcomes within one trial of each other across a dive.
  // A single repeated guess cannot clear a level.
  const limit=Math.ceil(mission.levels[level-1].rounds/2);
  const doubles=prior.filter(r=>r.tag?.endsWith(" · double")).length;
  const singles=prior.length-doubles;
  const targetDouble=doubles<limit&&(singles>=limit||random()<.5);
  const streams=[target,...company].map((voice,i)=>{
    const double=i===0?targetDouble:i===1?(level>=3||random()<.49):random()<.32;
    return {voice,beat:double?pick(beats):-1,pan:[.57,-.65,-.1][i]*direction,
      gain:i===0?1:i===1?[.45,.68,.8,.87,.85][level-1]:.58,delay:i===0?0:(.015+random()*.045)};
  });
  return {streams,beats,period,depth,revisit};
}

export function notes({streams,beats,period}){
  const result=[{...streams[0],time:0}];
  for(let beat=0;beat<beats;beat++){
    for(const voice of streams){
      const time=leadIn+beat*period+voice.delay;
      result.push({...voice,time});
      if(beat===voice.beat)result.push({...voice,time:time+secondHit});
    }
  }
  return result;
}

export function report(plan,prior,double){
  const [target,...rest]=plan.streams;
  const name=voices[target.voice][0],actual=target.beat>=0,correct=actual===double;
  const condition=actual?"double":"single";
  const previous=prior.filter(r=>r.tag.endsWith(" · "+condition));
  const hits=previous.filter(r=>r.correct).length+Number(correct);
  const lure=rest.find(v=>v.beat>=0);
  const fact=actual?name+" doubled on beat "+(target.beat+1)+".":name+" called once per beat.";
  const other=lure?" "+voices[lure.voice][0]+" doubled on beat "+(lure.beat+1)+".":"";
  const tally=actual?"Doubles caught":"Singles recognised";
  return {correct,choice:double?"Double":"Single",tag:name+" · "+condition,rt:null,
    detail:fact+other+" "+tally+" on this dive · "+hits+"/"+(previous.length+1)+"."};
}

function play(audio,volume,stereo,plan,signal){
  const bus=audio.createGain(),nodes=[],sources=[],start=audio.currentTime+.07;
  bus.gain.value=volume;
  bus.connect(audio.destination);
  const stop=()=>{
    for(const source of sources){try{source.stop()}catch{}}
    for(const node of nodes)node.disconnect();
    bus.disconnect();
    signal.removeEventListener("abort",stop);
  };
  signal.addEventListener("abort",stop,{once:true});
  const channels=plan.streams.map(({pan,voice,gain})=>{
    const channel=audio.createGain();
    nodes.push(channel);channel.gain.value=gain*voices[voice][4];
    if(stereo&&audio.createStereoPanner){
      const p=audio.createStereoPanner();nodes.push(p);
      p.pan.value=pan;channel.connect(p);p.connect(bus);
    }else channel.connect(bus);
    return channel;
  });
  for(const {voice,time} of notes(plan)){
    const [,,from,to,,partials]=voices[voice];
    const at=start+time;
    const channel=channels[plan.streams.findIndex(s=>s.voice===voice)];
    const envelope=audio.createGain();
    nodes.push(envelope);
    envelope.connect(channel);
    const g=envelope.gain;
    g.setValueAtTime(0,at);
    g.linearRampToValueAtTime(1,at+.012);
    const decay=voice===2||voice===4 ? .046 : .109;
    g.exponentialRampToValueAtTime(.54,at+decay);
    g.exponentialRampToValueAtTime(.001,at+.176);
    g.linearRampToValueAtTime(0,at+.181);
    partials.forEach((strength,i)=>{
      const wave=audio.createOscillator(),level=audio.createGain();
      sources.push(wave);nodes.push(wave,level);
      const ratio=i+1;
      wave.frequency.setValueAtTime(from*ratio,at);
      wave.frequency.exponentialRampToValueAtTime(to*ratio,at+.13);
      level.gain.value=strength;
      wave.connect(level);level.connect(envelope);
      wave.start(at);wave.stop(at+.19);
    });
  }
  return {start,stop};
}

export function round({level,index,random,prior,host,scene,finish,signal,later,audio,volume,settings}){
  const plan=recording(level,index,random,prior);
  const {streams,beats,period,depth,revisit}=plan,[name,voice]=voices[streams[0].voice];
  const dark=level===5;
  host.innerHTML=`<p class="om-line">${depth.toLocaleString("en-US")} m &nbsp;·&nbsp; ${revisit?"Try that voice again":streams.length+" voices"}</p>
    <h2>${name}</h2>
    <p>Hear the ${voice} alone, then in the mix. Does it sound twice on any one beat?</p>
    <div class="om-note abyss-monitor"><div aria-live="polite">Solo first · then ${beats} beats</div>
      <div aria-hidden="true">${Array.from({length:beats},()=>"<i></i>").join("")}</div>
    </div>
    <button class="om-primary" type="button">Play</button>
    <div class="om-choices"><button type="button" class="om-secondary" disabled>Single</button>
      <button type="button" class="om-secondary" disabled>Double</button></div>`;
  const [start,single,pair]=host.querySelectorAll("button");
  const status=host.querySelector(".abyss-monitor div"),bars=host.querySelectorAll(".abyss-monitor i");
  let busy=false,heard=false,answered=false;
  scene({depth});
  start.addEventListener("click",async()=>{
    if(busy||answered||signal.aborted)return;
    if(!audio||!(volume>0)){status.textContent="Turn sound on to play.";return}
    busy=true;start.disabled=single.disabled=pair.disabled=true;
    let stopSound;
    try{
      if(audio.state!=="running")await audio.resume();
      if(signal.aborted)return;
      const sound=play(audio,volume,settings?.stereo!==false,plan,signal);
      stopSound=sound.stop;
      start.textContent="Listening…";
      let beat=-3;
      const tick=()=>{
        if(signal.aborted)return;
        const elapsed=audio.currentTime-sound.start;
        const pos=elapsed<.52?-2:elapsed<leadIn?-1:Math.floor((elapsed-leadIn)/period);
        if(pos>=beats){
          sound.stop();busy=false;heard=true;
          start.textContent="Replay";start.disabled=single.disabled=pair.disabled=false;
          status.textContent="Did the "+name.toLowerCase()+" double?";
          bars.forEach(b=>b.className="done");
          scene({depth});
          return;
        }
        if(beat!==pos){
          beat=pos;
          status.textContent=pos===-2?"Solo · "+name:pos===-1?"Listen for that voice":dark?"Listening in darkness":"Chorus · "+(pos+1)+" of "+beats;
          bars.forEach((b,i)=>b.className=dark?"":i===pos?"now":i<pos?"done":"");
          scene({depth,listening:true,dark:dark&&pos>=0});
        }
        const next=pos===-2?.52:pos===-1?leadIn:leadIn+(pos+1)*period;
        later(tick,Math.max(22,Math.ceil((next-elapsed)*1000)));
      };
      tick();
    }catch{
      stopSound?.();busy=false;start.disabled=false;start.textContent="Play";
      status.textContent="Audio unavailable. Check sound and try again.";
    }
  },{signal});
  for(const button of [single,pair])button.addEventListener("click",()=>{
    if(busy||!heard||answered||signal.aborted)return;
    answered=true;
    finish(report(plan,prior,button===pair));
  },{signal});
}
