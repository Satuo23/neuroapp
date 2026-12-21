export {create} from "./signal-bridge.js";

export const mission={
  title:"The Last Signal",accent:"#74efeb",withStyles:true,audio:false,
  intro:"You’re the last one awake on K7X. Catch a faint distress call before the approaching ship goes dark.",
  help:"Read the target before each watch. Tap Respond or press Space once while that exact code is on screen. Let other codes and gaps pass. Catch every target without a false alarm to win the watch. The next watch slows down after a loss. The receiver can change between watches.",
  levels:[
    {name:"Cold start",story:"The crew is in cryosleep. Tap Respond each time X appears on the receiver. Let the other letters pass.",rounds:3},
    {name:"False echoes",story:"The distant ship is repeating our call. Respond only to X7. Watch for reversed codes and other close matches.",rounds:3},
    {name:"Dead air",story:"A dust cloud is swallowing the signal. Wait through the longer gaps, then respond only to X7.",rounds:3},
    {name:"Phase fault",story:"The decoder has failed. It may reverse the target between watches. Respond only to the exact code shown above the receiver.",rounds:3},
    {name:"The twin",story:"The stranger’s hull matches ours. Check all three characters. Respond only to K7X to open its flight log.",rounds:3}
  ],
  ending:"Same hull. Same crew. Same name on the pilot’s seat. The crew aboard the other K7X has been asleep for 3,000 years."
};

const logs=[
  ["All cryopods sealed. You have the bridge.","A light is moving against the stars.","The light is sending a pulse."],
  ["More than one call is coming through.","The stranger is copying our codes.","The second echo is drifting closer."],
  ["Signal fading. Keep watching through the gaps.","Dust is blocking the receiver. Wait for a clear code.","One more watch to clear the cloud."],
  ["Decoder reset. Check the new target.","Polarity reversed. Read the target again.","Backup receiver online. Check the target."],
  ["The other hull bears our own markings.","The other pilot has your name.","One last watch to recover the flight log."]
];
const calls=[["X","X","X"],["X7","X7","X7"],["X7","X7","X7"],["7X","X7","7X"],["K7X","K7X","K7X"]];
const noise=[
  ["H","K","T","V","Y","Z","N","M","R"],
  ["K7","V7","7X","X1","X4","7T","R4","X9","X2","H7"],
  ["KX7","K7T","K7Y","X7K","V7X","7KX","K4X","K1X","X7V","H7X","K2X","V7Y"]
];

export function schedule({level,index,random,prior=[]}){
  const target=calls[level-1][index],count=[7,8,8,9,10][level-1];
  const slow=prior.at(-1)?.correct===false;
  const slots=[];
  // No count-in target. The rest of the watch has no fixed target positions.
  const first=1+Math.floor(random()*(count-1)),hits=[first];
  const other=Array.from({length:count-1},(_,i)=>i+1).filter(i=>Math.abs(first-i)>=2);
  if(random()<.48)hits.push(other[Math.floor(random()*other.length)]);
  const reverse=target.split("").reverse().join("");
  const options=noise[target.length-1].filter(v=>v!==target);
  if(level===4&&target==="7X")options.push("X7","4X","7K","7T");
  const free=Array.from({length:count},(_,i)=>i).filter(i=>!hits.includes(i));
  const foil=free[Math.floor(random()*free.length)];
  const gap=level>=3?2+Math.floor(random()*(count-3)):-1;
  for(let i=0;i<count;i++){
    const hit=hits.includes(i),last=slots.at(-1)?.code;
    const pool=options.filter(code=>code!==last&&(i+1!==foil||code!==reverse));
    const code=hit?target:target.length>1&&i===foil?reverse:pool[Math.floor(random()*pool.length)];
    const ms=Math.round([1010,950,910,860,860][level-1]+random()*140+(slow?160:0));
    const idle=Math.round(120+random()*(level===3?420:245)+(i===gap?920+random()*670:0));
    slots.push({code,ms,idle,hit});
  }
  return {target,slots,slow};
}

export function assess(target,slots,taps){
  const hits=slots.map((s,i)=>s.hit?taps[i]:null).filter(Number.isFinite);
  const missed=slots.filter((s,i)=>s.hit&&!Number.isFinite(taps[i])).length;
  const alarms=slots.filter((s,i)=>!s.hit&&Number.isFinite(taps[i])).length;
  const wrong=slots.find((s,i)=>!s.hit&&Number.isFinite(taps[i]));
  const correct=!missed&&!alarms;
  const choice=hits.length+"/"+(hits.length+missed)+" caught · "+alarms+" false alarm"+(alarms===1?"":"s");
  const fact=wrong?"You answered "+(wrong.code||"during a gap")+". ":"";
  const detail=correct?"Every "+target+" caught. No false alarms.":fact+
    (missed?"Missed "+target+" "+(missed===1?"once":missed+" times")+". ":"")+"Only "+target+" counts. "+choice+".";
  return {correct,choice,detail,tag:"Watch for "+target,rt:hits.length?Math.round(hits.reduce((a,b)=>a+b,0)/hits.length):null};
}

export function round({level,index,random,prior,host,scene,finish,signal,later}){
  const {slots,target,slow}=schedule({level,index,random,prior});
  scene({monitor:false,fault:level===4,watch:index});
  host.innerHTML=`
    <div class="signal-rule"><h2>Respond only to <b>${target}</b></h2></div>
    <p class="signal-message">${logs[level-1][index]}</p>
    <div class="signal-scope">
      <div class="signal-top"><span>${level===4?"Resynced":"Receiver"}</span><span class="signal-status">${slow?"Slower watch":"Standby"}</span></div>
      <div class="signal-code" role="status" aria-live="polite">·</div>
      <div class="signal-strip" aria-hidden="true">${slots.map(()=>"<i></i>").join("")}</div>
    </div>
    <button type="button" class="om-primary signal-key">Begin watch</button>
    <small class="signal-tip">Tap or press Space once per match. Wait through gaps. Catch every ${target} with no false alarms.</small>`;
  const $=q=>host.querySelector(".signal-"+q);
  const button=$("key"),face=$("code"),status=$("status"),bar=$("strip").children;
  let current=null,started=0,watching=false,done=false;
  const readings=[],taps=[];
  function open(slot){
    current=slot;
    readings.push(slot);
    face.textContent=slot.code||"·";
    face.classList.toggle("signal-dim",!slot.code);
    started=performance.now();
  }
  function next(i){
    if(signal.aborted||done)return;
    if(i===slots.length){
      done=true;
      finish(assess(target,readings,taps));
      return;
    }
    open(slots[i]);
    bar[i].classList.add("signal-read");
    status.textContent=(i+1)+" / "+slots.length;
    later(()=>{
      if(signal.aborted||done)return;
      if(i===slots.length-1)return next(i+1);
      open({hit:false,code:""});
      later(()=>next(i+1),slots[i].idle);
    },slots[i].ms);
  }
  function act(){
    if(signal.aborted||done)return;
    if(!watching){
      watching=true;
      button.textContent="Respond";
      scene({monitor:true,watch:index});
      $("message").textContent="Watch the receiver. Respond once for each "+target+".";
      next(0);
      return;
    }
    const i=readings.length-1;
    if(!current||Number.isFinite(taps[i]))return;
    taps[i]=Math.round(performance.now()-started);
    button.classList.add("signal-ack");
    later(()=>button.classList.remove("signal-ack"),105);
  }
  button.addEventListener("click",act,{signal});
  host.ownerDocument.addEventListener("keydown",e=>{
    if(e.code!=="Space"||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return;
    if(e.target!==button&&e.target!==host.ownerDocument.body&&e.target.closest?.("button,a,input,textarea,select,dialog,[contenteditable]"))return;
    if(host.ownerDocument.querySelector("dialog[open]"))return;
    e.preventDefault();
    if(!e.repeat)act();
  },{signal});
}
