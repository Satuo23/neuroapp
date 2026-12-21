// A shared flight. The player gets the light channel. The pilot model gets
// the notes. The pilot cannot see the captured shape or the player's choice.
const total=7, target=6, aqua="#77f6ec",gold="#ffcb83",rose="#ff94b2";
const shapes=["Ring","Diamond"],tones=["Rise","Fall"];
const pad=n=>String(n).padStart(2,"0");
const glyph=(n,r=20)=>`<svg width="${r}" height="${r}" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4.5" aria-hidden="true">${n?'<path d="M24 3 45 24 24 45 3 24Z"/>':'<circle cx="24" cy="24" r="17"/>'}</svg>`;
const arrow=n=>n?"↘":"↗";
function shuffle(a,rng){
  for(let k=a.length-1;k>0;k--){
    const j=Math.floor((k+1)*rng());
    [a[k],a[j]]=[a[j],a[k]];
  }
  return a;
}
// Accuracy influences the simulated pilot's tolerance for interference.
// Clean calls always land. Some noisy calls are right too, so the indicator
// cannot substitute for reading the pitch order. Both channels can be replayed.
export function flight(profile={},rng=Math.random){
  const accuracy=profile.n&&Number.isFinite(profile.accuracy)?profile.accuracy:.7;
  const errors=accuracy>=.81?2:3;
  const noisy=shuffle([2,3,4,5,6],rng).slice(0,accuracy<.64?4:3);
  const missed=shuffle([1,...noisy],rng).slice(0,errors);
  const lights=shuffle([0,1,0,1,0,1,Number(rng()<.5)],rng);
  const sounds=shuffle([0,1,0,1,0,1,Number(rng()<.5)],rng);
  return lights.map((shape,i)=>{
    const tone=sounds[i],interference=i===1||noisy.includes(i);
    const count=[1,1,2,3,3,4,4][i];
    const lock=Math.floor(rng()*count);
    const frames=Array.from({length:count},(_,j)=>j===lock?shape:Number(rng()<.5));
    return {frames,lock,tone,interference,call:missed.includes(i)?1-tone:tone,
      step:[900,840,730,680,635,620,580][i]};
  });
}
export function judge(g,choice){
  const shape=g.frames[g.lock],answer=shape*2+g.tone;
  const light=shape===Math.floor(choice/2),pitch=choice%2===g.tone;
  const trusted=choice%2===g.call;
  const correction=!light&&!pitch?"Both channels missed.":!light?"Check the marked shape.":
    !pitch?trusted?"Static fooled your twin.":"Your twin had it right.":trusted?"You agreed on the notes.":"Good override. You caught the static.";
  const detail=`${shapes[shape]} on beat ${g.lock+1}. ${g.tone?"High to low means Fall.":"Low to high means Rise."} ${correction}`;
  return {answer,correct:light&&pitch,trusted,detail};
}
const button=(key,label,style="oy-alt",extra="")=>`<button type="button" data-fuse="${key}" class="${style}" ${extra}>${label}</button>`;

// A perspective tunnel with paired rails, inward ticks and a moving aperture.
function tunnel(){
  const port=(r,i=0)=>{
    const path=Array.from({length:8},(_,j)=>{
      const a=Math.PI*(j+.5)/4;
      return (j?"L":"M")+(r*Math.sin(a)).toFixed(1)+" "+(r*Math.cos(a)).toFixed(1);
    }).join(" ")+"Z";
    return `<path d="${path}" fill="none" stroke="url(#fuse-wire)" opacity="${.28+.08*i}" stroke-width="${i===5?2:.95}"/>`;
  };
  const stars=Array.from({length:66},(_,i)=>{
    const a=i*2.39996,r=45+(i*37)%119,x=r*Math.sin(a),y=r*Math.cos(a);
    return `<path d="M${x} ${y}l${x*.065} ${y*.065}" stroke="${x<0?aqua:gold}" stroke-width="${i%4?.7:1.3}" opacity="${.22+(i%5)*.12}"/>`;
  }).join("");
  const lines=Array.from({length:8},(_,i)=>`<path d="M0 42V210" transform="rotate(${22.5+45*i})" stroke="url(#fuse-ray)" stroke-width="1.4"/>`).join("");
  return `<svg class="fusion-orbit" aria-hidden="true" viewBox="-177 -65 354 130" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="fuse-wire"><stop stop-color="${aqua}"/><stop offset=".5" stop-color="#bc9eff"/><stop offset="1" stop-color="${gold}"/></linearGradient>
      <linearGradient id="fuse-ray" gradientUnits="userSpaceOnUse" x1="0" y1="38" x2="0" y2="205"><stop stop-color="#aedbff" stop-opacity=".09"/><stop offset=".65" stop-color="#a6edff"/><stop offset="1" stop-color="#7565ff" stop-opacity=".22"/></linearGradient>
    </defs>
    ${lines}${stars}
    ${[42,49,60,78,106,143,189].map((r,i)=>port(r,i)).join("")}
    <circle r="39" fill="#040c1a" fill-opacity=".91" stroke="currentColor" stroke-opacity=".65" stroke-width="2"/>
    <circle r="35" fill="none" stroke="currentColor" stroke-dasharray="1 5" stroke-width="2"/>
    <path d="M-58 -10l9 10-9 10 M58 -10l-9 10 9 10" stroke="currentColor" fill="none" stroke-width="2"/>
  </svg>`;
}
function pitches(tone){
  return `<div class="fusion-notes" aria-hidden="true">${[tone,1-tone].map(hi=>`<i style="--rise:${hi?4:18}px"></i>`).join("")}</div>`;
}
// The caption and pitch graph are always available, including on muted devices.
function music(audio,volume,signal){
  const live=new Set();
  const clear=(osc,node)=>{osc.disconnect();node.disconnect();live.delete(osc)};
  function silence(){
    for(const [osc,node] of live){
      osc.onended=null;
      try{osc.stop()}catch{}
      clear(osc,node);
    }
  }
  signal.addEventListener("abort",silence,{once:true});
  return (tone,win=false)=>{
    if(signal.aborted||!audio||!volume||audio.state!=="running")return;
    silence();
    const notes=win?[392,493.88,587.33,783.99]:tone?[659.25,329.63]:[329.63,659.25];
    try{
      const t=audio.currentTime+.013;
      notes.forEach((hz,i)=>{
        const osc=audio.createOscillator(),node=audio.createGain(),at=t+i*(win?.082:.32);
        live.set(osc,node);osc.frequency.value=hz;
        node.gain.setValueAtTime(0,at);
        node.gain.linearRampToValueAtTime(volume*(win?.08:.25),at+.018);
        node.gain.exponentialRampToValueAtTime(.00001,at+(win?.39:.26));
        osc.connect(node);node.connect(audio.destination);
        osc.onended=()=>clear(osc,node);
        osc.start(at);osc.stop(at+.41);
      });
    }catch{silence()}
  };
}

export function mount({host,signal,profile,finish,scene,later,audio,volume}){
  const route=flight(profile),chime=music(audio,volume,signal);
  const traces=[];
  let state="intro",index=0,hits=0,rescues=0,started=0,replays=0,checked=false;
  const find=selector=>host.querySelector(selector);
  const show=html=>{host.innerHTML=html;host.scrollTop=0};
  const tag=()=>`<div class="fusion-line"><div class="oy-tag">Gate ${pad(index+1)} / 07</div><span>${hits} clear · Need ${target}</span></div>`;
  const display=(value,mode="")=>`<div class="fusion-window ${mode}">${tunnel()}<div class="fusion-light">${value}</div></div>`;
  const permission=()=>audio&&volume>0&&audio.state==="running";
  const chip=()=>profile?.n?"Simulated twin":"Simulated demo";
  show(`<div class="oy-tag">Co-op flight · ${chip()}</div>
    <h2>Neural Fusion</h2>
    ${display('<span class="fusion-cross">∞</span>',"fusion-ready")}
    <p>You see the shape. Your twin hears two notes. Choose a gate that matches both signals.</p>
    <div class="oy-note">Keep the marked shape. Trust a clear call. In static, check the notes and override a wrong call. Low to high means Rise.</div>
    ${button("start","Launch flight","oy-go")}
    <small>Clear ${target} of ${total} gates. Pitch captions work without sound.</small>`);
  function scan(){
    state="scan";
    const g=route[index],n=g.frames.length;
    const title=n===1?"Remember the shape":`Keep beat ${g.lock+1} of ${n}`;
    show(tag()+`<h3>${title}</h3>`+display('<span class="fusion-cross">+</span>',"fusion-scan")+
      `<div class="fusion-clock">${g.frames.map((_,i)=>`<b class="${i===g.lock?"fusion-mark":""}">${i===g.lock?"Keep ":""}${i+1}</b>`).join("")}</div>
      <p class="fusion-tip" role="status">${n===1?"Watch the centre of the gate.":"Only the shape on the marked beat counts."}</p>`);
    const area=find(".fusion-window"),glyphBox=find(".fusion-light"),line=find(".fusion-tip");
    const steps=host.querySelectorAll(".fusion-clock b");
    function flash(i){
      if(signal.aborted||state!=="scan")return;
      if(i===n){choose();return}
      const marked=i===g.lock;
      area.classList.toggle("fusion-hot",marked);
      steps[i].classList.add("fusion-now");
      glyphBox.innerHTML=glyph(g.frames[i],48);
      line.textContent=marked?"Keep this shape":"Let this shape pass";
      scene({pulse:0,accent:marked?aqua:"#b7aaff"});
      later(()=>{
        steps[i].classList.remove("fusion-now");
        glyphBox.innerHTML='<span class="fusion-cross">+</span>';
        area.classList.remove("fusion-hot");
        later(()=>flash(i+1),Math.round(g.step*.23));
      },Math.round(g.step*.77));
    }
    later(()=>flash(0),n===1?520:830);
  }
  function choose(){
    const g=route[index];
    state="choose";
    const opt=(v,a)=>button("pick",glyph(v,18)+`<span>${shapes[v]} · ${tones[a]}</span>`,"oy-alt",`data-choice="${v*2+a}"`);
    const badge=g.interference?"Static · check notes":"Clear signal";
    show(tag()+`<h3>Which gate?</h3>
      <div class="fusion-call ${g.interference?"fusion-noisy":""}">
        <div><span>${badge}</span><strong>Twin calls ${tones[g.call]} ${arrow(g.call)}</strong></div>
        ${button("check","Check notes")}
      </div>
      <div class="fusion-audit" aria-live="polite">${checked?reading(g):"Low to high means Rise. High to low means Fall."}</div>
      <div class="fusion-gates">
        <b>Trust · ${arrow(g.call)}</b><b>Override · ${arrow(1-g.call)}</b>
        ${opt(0,g.call)}${opt(0,1-g.call)}${opt(1,g.call)}${opt(1,1-g.call)}
      </div>
      ${button("again","Replay shapes","oy-alt fusion-replay")}`);
    started=performance.now();
  }
  function reading(g){
    return pitches(g.tone)+`<strong>${g.tone?"High → low":"Low → high"}</strong><span>${permission()?"Pitch trace":"Pitch captions"}</span>`;
  }
  function resolve(choice){
    state="result";
    const gate=route[index],result=judge(gate,choice);
    const {correct,answer,trusted}=result;
    const rt=replays||checked?null:Math.max(1,Math.round(performance.now()-started));
    traces.push({choice,answer,correct,rt});
    if(correct){
      hits++;
      if(!trusted)rescues++;
      chime(0,true);
    }
    scene({pulse:correct?1:-1,accent:correct?aqua:rose});
    show(tag()+`<h3>${correct?trusted?"Gate cleared":"Flight corrected":"Gate missed"}</h3>`+
      display(glyph(gate.frames[gate.lock],42),correct?"fusion-pass":"fusion-fail")+
      `<p>${result.detail}</p><div class="oy-note">Your twin called ${tones[gate.call]}. You picked ${shapes[Math.floor(choice/2)]} + ${tones[choice%2]}.</div>`+
      button("next",index===total-1?"Flight report":"Next gate","oy-go"));
  }
  host.addEventListener("click",e=>{
    const btn=e.target.closest("[data-fuse]");
    if(!btn||!host.contains(btn)||signal.aborted)return;
    const action=btn.dataset.fuse;
    if(action==="start"&&state==="intro"){scan();return}
    if(action==="next"&&state==="result"){
      if(++index===total){
        state="complete";
        finish({won:hits>=target,score:Math.round(100*hits/total),traces,
          detail:`${hits} of ${total} gates cleared. ${rescues} successful override${rescues!==1?"s":""}. ${hits>=target?"Both signals reached Omega.":"Check the notes whenever the signal shows static."}`});
      }else {checked=false;replays=0;scan()}
      return;
    }
    if(state!=="choose")return;
    if(action==="check"){
      checked=true;
      chime(route[index].tone);
      find(".fusion-audit").innerHTML=reading(route[index]);
      btn.textContent=permission()?"Replay notes":"Read notes";
    }else if(action==="again"){replays++;scan()}
    else if(action==="pick")resolve(Number(btn.dataset.choice));
  },{signal});
}
