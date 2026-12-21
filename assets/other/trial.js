// Replay only decisions we can reconstruct exactly from the four-button grid.
// A missing or invalid reaction time never gets filled in with an estimate.
const N=6;
const key=v=>Number.isInteger(v)&&v>=0&&v<4;
const clip=(x,a,b)=>Math.max(a,Math.min(b,x));
export function recent(rows){
  if(!Array.isArray(rows))return [];
  const last=rows.slice(-N);
  if(last.length!==N||!last.every(r=>r&&key(r.choice)&&key(r.answer)&&
      r.correct===(r.choice===r.answer)&&Number.isFinite(r.rt)&&r.rt>0))return [];
  return last.map(({answer,choice,correct,rt})=>({answer,choice,correct,rt}));
}
function median(nums){
  const s=nums.slice().sort((a,b)=>a-b),i=s.length>>1;
  return (s[i]+s[i-1])/2;
}
export function calibration(random=Math.random){
  const targets=[0,1,2,3];
  for(let i=3;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [targets[i],targets[j]]=[targets[j],targets[i]];
  }
  while(targets.length<N)targets.push((targets.at(-1)+1+Math.floor(3*random()))%4);
  return targets;
}
export function pair(rows,profile={},random=Math.random){
  const run=recent(rows);
  if(!run.length)return null;
  const typical=median(run.map(r=>r.rt));
  const modelTime=Number.isFinite(profile?.rt)&&profile.rt>0?profile.rt:typical;
  const pace=typical*.8+clip(modelTime,.65*typical,typical*1.45)*.2;
  const hitRate=run.filter(r=>r.correct).length/N;
  const learnt=profile?.n&&Number.isFinite(profile.accuracy)?clip(profile.accuracy,0,1):hitRate;
  const accuracy=clip(.76*hitRate+.24*learnt,.08,.98);
  const longest=run.reduce((j,r,i)=>r.rt>run[j].rt?i:j,0);
  const slow=(longest+1+Math.floor(random()*(N-1)))%N;
  // Match overall pace, then give the echo a hesitation on a different cue.
  // This keeps a perfect run distinguishable even when every choice matches.
  const echo=run.map((r,i)=>{
    const correct=random()<accuracy;
    const choice=correct?r.answer:(r.answer+1+Math.floor(3*random()))%4;
    const multiplier=i===slow?1.49+random()*.35:i===longest?.74+random()*.08:.83+random()*.36;
    return {answer:r.answer,choice,correct,rt:Math.max(1,Math.round(pace*multiplier))};
  });
  const own=random()<.5?0:1;
  return {own,runs:own===0?[run,echo]:[echo,run]};
}
const name=id=>id===0?"A":"B";
const timeLabel=rt=>rt>=10000?(rt/1000).toFixed(1)+" s":Math.round(rt)+" ms";
export function verdict(set,pick){
  const {own,runs}=set,won=pick===own;
  const real=runs[own],other=runs[1-own];
  let at=real.findIndex((r,i)=>r.choice!==other[i].choice);
  let clue;
  if(at>=0){
    clue=`On cue ${at+1} you chose ${real[at].choice+1}. The echo chose ${other[at].choice+1}.`;
  }else{
    const gap=i=>Math.abs(real[i].rt-other[i].rt);
    at=real.reduce((prev,r,i)=>gap(i)>gap(prev)?i:prev,0);
    clue=`On cue ${at+1} you took ${timeLabel(real[at].rt)}. The echo took ${timeLabel(other[at].rt)}.`;
  }
  return {won,score:won?100:0,detail:`You chose ${name(pick)}. ${name(own)} was your recording. ${clue}`,traces:[]};
}
// Sora's sensory fronds pulse independently of the two replays.
const judge=`<svg class="trial-sora" viewBox="-45 -44 90 88" aria-hidden="true">
  <defs>
    <radialGradient id="trial-dome" cx=".38" cy=".22"><stop stop-color="#d9fdff"/><stop offset=".35" stop-color="#8cafff"/><stop offset=".67" stop-color="#8d58dc"/><stop offset="1" stop-color="#231247"/></radialGradient>
    <linearGradient id="trial-fin" x2="0" y2="1"><stop stop-color="#bbefff"/><stop offset="1" stop-color="#810ce9" stop-opacity="0"/></linearGradient>
  </defs>
  <g class="trial-tendrils" fill="none" stroke="url(#trial-fin)" stroke-width="1.6">
    ${[-1,1].map(s=>`<g transform="scale(${s} 1)"><path d="M5 9 C32 15 16 29 34 33 M12 6 C43 12 19 30 27 38 M3 8 Q15 22 5 41 M10 10 Q18 26 16 36"/></g>`).join("")}
  </g>
  <g fill="url(#trial-dome)" stroke="#abffff" stroke-width=".8">
    <path d="M-22 -6 Q-35 -6 -39 -24 Q-24 -21 -13 -16 M22 -6 Q35 -6 39 -24 Q24 -21 13 -16"/>
    <path d="M-28 1 Q-27 -28 0 -30 Q27 -28 28 1 Q0 30 -28 1Z"/>
  </g>
  <path d="M-23 0 C-25 -16 -6 -7 0 -9 C8 -7 25 -15 23 0 Q0 23 -23 0Z" fill="#0c1538" stroke="#d0eaff"/>
  <path d="M0 -24 4 -18 0 -13 -4 -18Z" fill="#fcfcff"/>
  <g fill="#81fff0" class="trial-eyes"><ellipse cx="-10" rx="3" ry="5"/><ellipse cx="10" rx="3" ry="5"/></g>
  <path d="M-3 5 Q0 7 3 5" stroke="#97edff" stroke-linecap="round" fill="none"/>
</svg>`;
const prompt=(title,note)=>`<section class="trial-judge">${judge}<div><span class="oy-tag">Sora · Creator Trial</span><h2>${title}</h2></div></section><p>${note}</p>`;

export function mount({host,signal,profile,save,finish,scene,later}){
  const previous=recent(save?.traces);
  const reduced=typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $=selector=>host.querySelector(selector);
  const on=(el,fn)=>el.addEventListener("click",fn,{signal});
  const render=html=>{host.innerHTML=html;host.scrollTop=0};
  let done=false,script=0,recording=false,accept;
  function start(){
    const ready=previous.length>0;
    render(prompt("Which one is you?", "“I’ll show you two versions of the same six decisions. One is yours. The other is an echo I built to match your pace.”")+
      `<div class="oy-note trial-note"><strong>${ready?"Your last six duel responses are ready.":"Give Sora a short recording."}</strong>
      <p>${ready?"Buttons 1–4 run from top left to bottom right. Watch for a hesitation or a wrong button you remember.":"Tap six highlighted buttons at your own pace. Try a deliberate pause on one turn so you’ll recognise it later."}</p></div>
      <button type="button" class="oy-go" data-trial-start>${ready?"Compare my duel":"Record six taps"}</button>
      ${ready?'<button type="button" class="oy-alt" data-trial-new>Record fresh taps</button>':""}
      <small>${profile?.n?"The echo uses your recent pace and accuracy.":"Simulated demo · Sora will learn from your taps."} A fresh recording stays in this trial.</small>`);
    on($("[data-trial-start]"),()=>ready?compare(previous):record());
    if(ready)on($("[data-trial-new]"),record);
  }
  function record(){
    const targets=calibration(),rows=[];
    let active=false,began;
    recording=true;
    render(prompt("Leave a signature","Tap the glowing button or use keys 1–4. A pause or a slip becomes part of your recording.")+
      `<div class="trial-count" role="status"></div><div class="oy-grid trial-pad">
      ${[1,2,3,4].map(n=>`<button class="oy-alt" type="button" data-pad="${n-1}" disabled>${n}</button>`).join("")}</div>
      <div class="trial-beats" aria-hidden="true">${targets.map(()=>"<i></i>").join("")}</div>`);
    const buttons=Array.from(host.querySelectorAll("[data-pad]")),status=$(".trial-count");
    function next(){
      const i=rows.length;
      if(i===N){recording=false;accept=null;compare(rows);return}
      status.textContent=`Tap ${targets[i]+1}  ·  ${i+1} of ${N}`;
      for(const [key,b] of buttons.entries()){
        b.disabled=false;b.classList.toggle("trial-lit",key===targets[i]);
      }
      active=true;began=performance.now();
    }
    accept=key=>{
      if(!active||!recording||signal.aborted)return;
      active=false;
      const answer=targets[rows.length],correct=key===answer;
      const rt=Math.max(1,Math.round(performance.now()-began));
      $(".trial-beats i:nth-child("+(rows.length+1)+")").className=correct?"trial-right":"trial-wrong";
      rows.push({answer,choice:key,correct,rt});
      buttons.forEach(b=>{b.disabled=true;b.classList.remove("trial-lit")});
      status.textContent="Recorded "+(key+1)+" · "+timeLabel(rt);
      scene({pulse:correct?1:-1,accent:correct?"#8efbea":"#ffa285"});
      later(next,300);
    };
    buttons.forEach((b,i)=>on(b,()=>accept(i)));
    status.textContent="Get ready";later(next,400);
  }
  if(typeof window!=="undefined")window.addEventListener("keydown",e=>{
    if(recording&&!e.repeat&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&/^[1-4]$/.test(e.key)){
      e.preventDefault();accept?.(Number(e.key)-1);
    }
  },{signal});
  function compare(rows){
    const set=pair(rows,profile),{runs}=set;
    const longest=Math.max(...rows.map(t=>t.rt),...runs[1-set.own].map(t=>t.rt));
    const duration=ms=>Math.round(125+640*Math.sqrt(ms/longest));
    render(prompt("Find your recording","A and B show the button chosen and time taken for each target. Look for your pauses or misses.")+
      `<section class="trial-log" aria-label="Recorded choices and timing">
      <header><small>Target</small><b>A</b><b>B</b></header>
      ${rows.map((r,i)=>`<div data-cue="${i}"><strong>${r.answer+1}</strong><span></span><span></span></div>`).join("")}</section>
      <div class="trial-key">✓ Hit &nbsp; × Miss &nbsp; · &nbsp; Playback time scaled</div>
      <div class="oy-row">${[0,1].map(id=>`<button type="button" class="oy-go" data-pick="${id}" disabled>I’m ${name(id)}</button>`).join("")}</div>
      <button type="button" class="oy-alt" data-replay>Show all now</button>
      <small class="trial-status" role="status"></small>`);
    const lines=Array.from(host.querySelectorAll("[data-cue]"));
    const pick=Array.from(host.querySelectorAll("[data-pick]"));
    const replay=$("[data-replay]"),status=$(".trial-status");
    let running=false;
    function populate(i,id){
      const mark=runs[id][i],cell=lines[i].children[id+1];
      cell.className=mark.correct?"trial-hit":"trial-miss";
      cell.innerHTML=`<i style="width:${Math.max(1,100*mark.rt/longest)}%"></i><b>${mark.choice+1} ${mark.correct?"✓":"×"}</b><small>${timeLabel(mark.rt)}</small>`;
    }
    function showAll(){
      script++;running=false;
      lines.forEach((line,i)=>{
        line.className="trial-seen";populate(i,0);populate(i,1);
      });
      replay.textContent=reduced?"Review one cue at a time":"Replay together";
      pick.forEach(b=>b.disabled=false);
      status.textContent="Pick A or B to give Sora your verdict.";
    }
    function play(){
      const pass=++script;
      running=true;
      pick.forEach(b=>b.disabled=true);
      replay.textContent="Show all now";
      for(const line of lines){
        line.className="trial-hidden";
        for(const cell of line.querySelectorAll("span")){cell.className="";cell.textContent=""}
      }
      function reveal(i){
        if(pass!==script||signal.aborted)return;
        if(i===N){showAll();return}
        if(i)lines[i-1].className="trial-seen";
        lines[i].className="trial-now";
        status.textContent=`Replaying cue ${i+1} of ${N}`;
        const delays=runs.map(run=>duration(run[i].rt));
        delays.forEach((delay,id)=>later(()=>{
          if(pass!==script)return;
          populate(i,id);
        },delay));
        later(()=>reveal(i+1),Math.max(...delays)+220);
      }
      reveal(0);
    }
    pick.forEach((button,i)=>on(button,()=>{
      if(running||signal.aborted||done)return;
      done=true;script++;
      const outcome=verdict(set,i);
      scene({pulse:outcome.won?1:-1,accent:"#cbb0ff"});finish(outcome);
    }));
    on(replay,()=>running?showAll():play());
    if(reduced)showAll();else play();
  }
  scene({accent:"#baacf9",pulse:.4});start();
}
