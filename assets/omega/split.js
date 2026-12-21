// The two clocks. No visual element learns whether a tone was scheduled.
export {create} from "./split-cosmos.js";

export const mission={
  title:"Split Consciousness",
  accent:"#80e8ff",
  audio:true,
  withStyles:true,
  intro:"One universe sends light and the other sends sound. Read both signals to bring the worlds together.",
  help:"Tap Play. Remember the shape on the blue beat and listen for a bell on the gold beat. Silence counts. Copy means report what happened. Flip means choose the opposite, circle for square or tone for silence and vice versa. Pick one answer for both worlds. Replay if you need another look.",
  levels:[
    {name:"First light",rounds:6,story:"Learn each world separately. Name the shape, then listen for a tone or silence. The last two trials ask for both."},
    {name:"Twin stars",rounds:5,story:"Both worlds now speak at once. Watch for a circle or square while you listen for the bell. Choose the matching pair."},
    {name:"Time drift",rounds:6,story:"The clocks have slipped apart. Keep the shape from the blue beat and the sound from the gold beat. Ignore the rest."},
    {name:"Mirror swap",rounds:6,story:"One world flips its rule. On the marked beat, choose the opposite for the world marked Flip. Copy the other world."},
    {name:"Convergence",rounds:7,story:"The universes merge. Track both beat numbers, then copy or flip each signal as marked. Both rules can change."}
  ],
  ending:"The two skies become one. A single star answers in light and sound, carrying the call sign of Omega."
};

const shapeNames=["Circle","Square"],soundNames=["Silence","Tone"];
const eye='<path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3"/>';
const bell='<path d="M5 16c3-2-1-12 7-12s4 10 7 12Z M10 20h4 M12 3V2"/>';
const play='<path d="M7 4L20 12 7 20Z" fill="currentColor"/>';
const replay='<path d="M3 4v6h6 M3 10a9 9 0 1 1 1 7"/>';
const shapes=['<circle cx="12" cy="12" r="8.5"/>','<rect x="4.25" y="4.25" width="15.5" height="15.5" rx=".8"/>'];
const icon=(d,size=19)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`;
const join=(a,b)=>[a,b].filter(Boolean).join(" + ");
const describe=(shape,sound)=>join(shapeNames[shape],soundNames[sound]);

// A value of -1 denotes an absent channel, not a silent beat. Each distractor
// is independent, so a player cannot infer a missed target from its neighbours.
export function pattern(level,index,random,prior=[]){
  const count=[1,1,3,2,3][level-1];
  const pick=n=>Math.floor(random()*n);
  let visual=0,aural=0,flipV=false,flipA=false;
  if(level===1){
    if(index<2)aural=-1;
    else if(index<4)visual=-1;
  }
  if(level>=3){
    visual=pick(count);
    aural=level===4?visual:(visual+1+pick(count-1))%count;
  }
  if(level===4){
    flipV=index%2===0;
    flipA=!flipV;
  }
  if(level===5){
    const pair=[1,2,3,0,1+pick(3),pick(3),3][index];
    flipV=!!(pair&1);
    flipA=!!(pair&2);
  }
  const beats=Array.from({length:count},()=>[pick(2),pick(2)]);
  // Teach both possible cues before pairing the streams. A player's answer
  // plus its verdict reconstructs the first solo cue when the app resumes.
  if(level===1&&(index===1||index===3)){
    const lane=index===1?0:1,prev=prior.at(-1);
    const report=(lane?soundNames:shapeNames).indexOf(prev?.choice);
    if(report>=0)beats[0][lane]=prev.correct?1-report:report;
  }
  // A slower second look at the task after a miss, without changing the law.
  const extra=prior.at(-1)?.correct===false?130:0;
  const step=[1100,850,820,740,665][level-1]+extra;
  return {visual,aural,flipV,flipA,beats,step};
}
export function decode(q){
  return [q.visual<0?-1:q.beats[q.visual][0]^Number(q.flipV),q.aural<0?-1:q.beats[q.aural][1]^Number(q.flipA)];
}
export function evaluate(q,shape,sound){
  const [v,a]=decode(q);
  const wrongV=q.visual>=0&&shape!==v,wrongA=q.aural>=0&&sound!==a;
  const result=wrongV&&wrongA?"Both missed.":wrongV?"Shape missed.":wrongA?"Sound missed.":"";
  const explain=(index,lane,flip,words,answer)=>{
    if(index<0)return "";
    const beat=q.beats.length>1?`Beat ${index+1} · `:"";
    const raw=words[q.beats[index][lane]];
    return " "+beat+raw+(flip?" flips to "+words[answer].toLowerCase():"")+".";
  };
  const detail=(result+explain(q.visual,0,q.flipV,shapeNames,v)+explain(q.aural,1,q.flipA,soundNames,a)).trim();
  return {
    correct:!wrongV&&!wrongA,detail,choice:describe(shape,sound),
    tag:q.aural<0?"Shape only":q.visual<0?"Sound only":
      (q.visual===q.aural?"In sync":"Offset beats")+(q.flipV&&q.flipA?" · Flip both":q.flipA?" · Flip sound":q.flipV?" · Flip shape":" · Copy")
  };
}

function tone(audio,volume,signal){
  const voices=new Set();
  function release(voice){
    voice.osc.disconnect();voice.env.disconnect();
    voices.delete(voice);
  }
  signal.addEventListener("abort",()=>{
    for(const voice of voices){
      voice.osc.onended=null;
      try{voice.osc.stop()}catch{}
      release(voice);
    }
  },{once:true});
  return ()=>{
    const t=audio.currentTime+.007;
    // A short, warm bell. Every note ends well before the next clock tick.
    for(const [hz,amp,len] of [[660,.29,.29],[1320,.055,.17],[990,.025,.14]]){
      const osc=audio.createOscillator(),env=audio.createGain(),voice={osc,env};
      osc.frequency.value=hz;
      env.gain.setValueAtTime(0,t);
      env.gain.linearRampToValueAtTime(amp*volume,t+.013);
      env.gain.exponentialRampToValueAtTime(.00001,t+len);
      osc.connect(env);env.connect(audio.destination);
      voices.add(voice);
      osc.onended=()=>release(voice);
      osc.start(t);osc.stop(t+len+.01);
    }
  };
}

export function round({level,index,random,prior,host,scene,finish,signal,later,audio,volume}){
  const q=pattern(level,index,random,prior),count=q.beats.length;
  const see=q.visual>=0,hear=q.aural>=0;
  const title=!hear?"Watch the shape":!see?"Listen for a bell":level===5?"Unite the signals":level===4?"Swap one rule":count>1?"Follow the two clocks":"Catch both signals";
  const hint=!hear?"Which shape appears?":!see?"Choose Tone if a bell rings, or Silence if it stays quiet.":
    q.flipV&&q.flipA?"Flip both. Swap circle with square and tone with silence.":
    q.flipV?"Flip the shape. Swap circle with square. Keep the sound.":
    q.flipA?"Flip the sound. Swap tone with silence. Keep the shape.":
    count>1?"Copy the shape and sound from their marked beats.":"Choose the shape and whether you heard a bell.";
  const cue=(kind,mark,beat,flip)=>beat<0?"":`<div class="split-cue split-${kind}" data-lane="${kind}">
    <span>${icon(mark,17)}${kind}${count>1?" · Beat "+(beat+1):""}</span>
    <strong class="split-law${flip?" split-flip":""}">${flip?"Flip":"Copy"}</strong>
  </div>`;
  const choices=[];
  for(const v of see?[0,1]:[-1])for(const a of hear?[1,0]:[-1])choices.push([v,a]);
  const waitMark='<span aria-hidden="true" class="split-cross">+</span>';
  host.innerHTML=`<h3>${title}</h3>
    <p class="split-tip">${hint}</p>
    <div class="split-clock">
      <div class="split-cues">${cue("shape",eye,q.visual,q.flipV)}${cue("sound",bell,q.aural,q.flipA)}</div>
      <div class="split-screen">
        <div class="split-focus">${waitMark}</div>
        <div class="split-count" aria-live="polite">Ready</div>
      </div>
    </div>
    <button type="button" class="om-primary split-start">${icon(play)}Play${count>1?" "+count+" beats":""}</button>
    <div class="om-choices split-answers">${choices.map(([v,a],i)=>`<button type="button" class="om-secondary" data-pick="${i}" disabled>${v>=0?icon(shapes[v],17):""}${describe(v,a)}</button>`).join("")}</div>`;
  const elem=s=>host.querySelector(s),button=elem(".split-start"),focus=elem(".split-focus"),counter=elem(".split-count");
  const cells=Array.from(host.querySelectorAll("[data-pick]"));
  const panes=[elem(".split-shape"),elem(".split-sound")];
  const ring=tone(audio,volume,signal);
  let plays=0,readyAt=null,busy=false,done=false;
  const locked=b=>{cells.forEach(el=>{el.disabled=b})};
  function mark(i){
    const shape=see&&q.visual===i,sound=hear&&q.aural===i;
    panes[0]?.classList.toggle("split-active",shape);
    panes[1]?.classList.toggle("split-active",sound);
    scene({shape,sound,beats:count,beat:i});
  }
  function problem(){
    busy=false;button.disabled=false;
    counter.textContent="Check volume and retry";
    button.innerHTML=icon(replay)+"Try sound again";
    mark(-1);focus.innerHTML=waitMark;
  }
  function present(i){
    if(signal.aborted||done)return;
    if(hear&&audio.state!=="running")return problem();
    if(i===count){
      mark(-1);focus.innerHTML='<span class="split-cross">?</span>';
      counter.textContent=see&&hear?"Choose the pair":"Choose a signal";
      button.disabled=false;button.innerHTML=icon(replay)+"Replay";
      button.classList.replace("om-primary","om-secondary");
      busy=false;readyAt=performance.now();locked(false);
      return;
    }
    mark(i);
    focus.innerHTML=see?icon(shapes[q.beats[i][0]],55):icon(bell,39);
    counter.textContent=count>1?`Beat ${i+1} / ${count}`:see?"Watch":"Listen";
    if(hear&&q.beats[i][1])ring();
    later(()=>{
      focus.innerHTML=waitMark;mark(-1);
    },Math.round(q.step*.74));
    later(()=>present(i+1),q.step);
  }
  button.addEventListener("click",async()=>{
    if(done||busy||signal.aborted)return;
    busy=true;button.disabled=true;locked(true);readyAt=null;
    if(hear){
      if(!audio||!(volume>0)||audio.state==="closed")return problem();
      try{if(audio.state!=="running")await audio.resume()}catch{if(!signal.aborted)problem();return}
      if(signal.aborted)return;
      if(audio.state!=="running")return problem();
    }
    plays++;
    focus.innerHTML=waitMark;
    counter.textContent="Get ready";
    button.textContent="Playing…";
    later(()=>present(0),410);
  },{signal});
  for(const [i,b] of cells.entries())b.addEventListener("click",()=>{
    if(done||busy||readyAt===null||signal.aborted)return;
    done=true;locked(true);button.disabled=true;
    finish({...evaluate(q,...choices[i]),rt:plays===1?Math.round(performance.now()-readyAt):null});
  },{signal});
}
