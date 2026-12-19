import { settings } from "../modules/data.js";
import { tone, stopAudio, unlock } from "../modules/sound.js";

// A beat contains two ordered voices, each calling once or twice. Timbre and
// register separate the voices on a phone speaker even when stereo is off.
const names = ["Horn","Bell","Both"];
const conditions = ["Selective","Switching","Divided"];
const counts = ["0","1","2","3","4","5","6"];
const counted = ({cue,calls}) => cue === 2 ? calls.every(n=>n===2) : calls[cue]===2;
function compose(c,random) {
  const kind = c.index%3;
  const level = c.practice ? 1 : Math.max(1,Math.min(7,c.level||1));
  const length = !c.practice && (level>=5 || c.index>=9) ? 6 : 4;
  const first = random()<.5?0:1;
  const period = c.practice ? 1500 : 1340-55*(level-1);
  // Draw a count first. Choosing two independent doubles on every beat would
  // make "one" an unusually good guess on the divided attention rounds.
  const total = c.practice ? 1+Math.floor(random()*(length-1)) : Math.floor(random()*(length+1));
  let left = total;
  const beats = [];
  for(let i=0;i<length;i++){
    const cue = kind===2 ? 2 : kind===1 && i>=length/2 ? 1-first : first;
    const hit = random() < left/(length-i);
    if(hit) left--;
    let calls;
    if(cue===2){
      calls = hit ? [2,2] : [[1,1],[1,2],[2,1]][Math.floor(random()*3)];
    } else {
      calls = [1,1];
      calls[cue] = hit ? 2 : 1;
      calls[1-cue] = random()<.5 ? 1 : 2;
    }
    beats.push({cue,calls});
  }
  return {kind,beats,period};
}
export function trial(c,rng=Math.random) {
  const deck = c.memory.aurora ??= [];
  const score = deck[c.index] ??= compose(c,rng);
  const {kind,beats}=score, first=names[beats[0].cue], last=names[beats.at(-1).cue];
  const hits=beats.flatMap((beat,i)=>counted(beat)?[i+1]:[]);
  const answer=hits.length;
  const target = [first,first+" → "+last,"Both"][kind];
  const prompt = ["Count double "+first.toLowerCase()+" calls","Switch from "+first.toLowerCase()+" to "+last.toLowerCase(),"Count beats with two of each"][kind];
  const hint = [
    "Each beat plays a low horn, then a high bell. Count beats with two "+(first==="Horn"?"horns. Ignore the bell.":"bells. Ignore the horn."),
    "Count doubles from the lit tower. Switch after beat "+beats.length/2+" and keep one running total.",
    "Count a beat only when two low horns are followed by two high bells."
  ][kind];
  const explanation = answer===0 ? "No beats matched the cue." :
    (answer===1?"Beat ":"Beats ")+hits.join(", ")+" counted. "+answer+" of "+beats.length+" matched.";
  return {score,prompt,hint,condition:conditions[kind],target,answer,choices:counts.slice(0,beats.length+1),keyOffset:0,
    explanation,recap:prompt+" · "+explanation,manualContinue:true};
}

const triangle='<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M4 2L18 10 4 18Z"/></svg>';
const soundIcon='<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M2 8h5l6-5v18l-6-5H2Z"/><path stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" d="M16 8Q20 12 16 16M19 5Q26 12 19 19"/></svg>';

// Draw the same coastline for any score, independently of the calls.
let serial=0;
function coast(){
  const id="au"+(++serial)+"-";
  const paint=k=>"url(#"+id+k+")";
  const line=(n,start,end,extra='')=>'<linearGradient id="'+id+n+'" '+extra+'><stop stop-color="'+start+'"/><stop offset="1" stop-color="'+end+'"/></linearGradient>';
  const down='x2="0" y2="1"';
  const beacon=(side,colour,base)=>`
    <g class="au-tower au-tower-${side}" transform="${side===0?"translate(175 0)":"translate(825 0) scale(-1 1)"}">
      <path d="M-200 234L-137 221 -93 226 -78 211 -35 206 -17 201 35 203 67 219 91 223 115 238 -203 242Z" fill="#102038"/>
      <path d="M-208 265L-157 231 -126 234 -86 221 -47 235 -29 225 30 221 78 231 89 244 123 251 158 249 169 255 73 258 53 265Z" fill="#06162c"/>
      <path d="M-37 205L-13 197H18L56 218 23 211-11 208Z" fill="${colour}" opacity=".4"/>
      <path fill="${paint('wall')}" d="M-17 123H17L26 208H-26Z"/>
      <path fill="${base}" d="M-19 136H19L20 148H-20ZM-22 170H22L23 183H-23Z"/>
      <path fill="#031b38" d="M-17 124H1L-3 208H-26Z" opacity=".57"/>
      <path fill="${colour}" d="M15 124H17L26 208H23Z"/>
      <path d="M-4 156h8v7h-8ZM-1 208V195Q5 186 11 195V208Z" fill="#fae6ac"/>
      <path d="M-26 110H26V118L17 128H-17L-26 118ZM-17 116V91H17V116Z" fill="#0a1931"/>
      <path d="M-24 114V104H24V114M-23 117H23M0 78V67" stroke="#d4e3fb" stroke-width="2" fill="none"/>
      <path d="M-23 92L-7 78H7L23 92Z" fill="${base}" stroke="${colour}" stroke-width="1"/>
      <g class="au-glow">
        <path class="au-ray" d="M0 103L315 34 315 107Z" fill="${paint('beam'+side)}"/>
        <circle cx="0" cy="102" r="63" fill="${paint('glow'+side)}"/>
        <path stroke="${colour}" opacity=".7" d="M-33 102H33M0 68V135"/>
      </g>
      <path d="M-13 95H13V111H-13Z" fill="${colour}"/><path d="M-6 95V111M6 95V111" stroke="#213043" stroke-width="2"/>
      <circle cy="103" r="6" fill="#ffffdc"/>
      <g class="au-glow">${Array.from({length:13},(_,i)=>'<path d="M'+(-10-i*2+Math.sin(i)*9)+' '+(266+i*5)+'h'+(21+i*3)+'" stroke="'+colour+'" opacity="'+(.75-i*.045)+'" stroke-width="2"/>').join('')}</g>
    </g>`;
  const gradients=["#78ffef","#ffbe64"].map((colour,i)=>`
    <linearGradient id="${id}beam${i}"><stop stop-color="${colour}" stop-opacity=".85"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></linearGradient>
    <radialGradient id="${id}glow${i}"><stop stop-color="${colour}"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient>`).join("");
  return `<svg class="au-coast" viewBox="0 0 1000 330" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      ${line("sky","#071338","#4276aa",down)}${line("water","#2c6f92","#031831",down)}
      ${line("wall","#7e96c2","#f4eed3")}${gradients}
      <radialGradient id="${id}luna"><stop stop-color="#c1faff"/><stop offset="1" stop-color="#b7ecff" stop-opacity="0"/></radialGradient>
      <linearGradient id="${id}veil" ${down}><stop stop-color="#438ffc" stop-opacity="0"/><stop offset=".6" stop-color="#8b8ffc" stop-opacity=".3"/><stop offset="1" stop-color="#57ffe4" stop-opacity=".88"/></linearGradient>
    </defs>
    <path fill="${paint("sky")}" d="M0 0H1000V224H0Z"/>
    <g class="au-aurora">${Array.from({length:105},(_,i)=>{
      const x=i*11-55,y=Math.round(83+Math.sin(i*.124)*34+Math.cos(i*.177)*19);
      return '<path d="M'+x+' '+y+'l30 -145h14l-30 '+(145+Math.round(Math.cos(i*.21)*4))+'Z" opacity="'+(.63+.21*Math.sin(i*.37)).toFixed(2)+'" fill="'+paint("veil")+'"/>';
    }).join('')}</g>
    ${Array.from({length:76},(_,i)=>'<circle cx="'+(i*307%991)+'" cy="'+(i*137%163)+'" r="'+(i%9?1:2)+'" fill="#edfffa" opacity="'+(.42+.16*(i%4))+'"/>').join('')}
    <circle cx="500" cy="108" r="130" fill="${paint("luna")}"/>
    <circle cx="500" cy="108" r="47" fill="#dbfbff"/>
    <circle cx="485" cy="94" r="8" fill="#c4ebf3"/><circle cx="498" cy="85" r="4" fill="#c4ebf3"/>
    <path fill="#325385" d="M0 130L69 158 111 129 145 160 182 117 238 163 292 109 327 141 350 133 410 177 451 156 495 190 555 152 590 166 652 115 691 151 724 129 788 168 830 120 880 147 942 119 1000 132V225H0Z"/>
    <path fill="#9fcdec" d="M251 150L292 109 321 136 294 125 288 134 286 128ZM614 146L652 115 678 140 656 128 650 140 642 132ZM390 162L350 133 341 137 353 144Z"/>
    <path fill="#152f55" d="M0 128L99 169 154 153 206 179 272 156 324 181 349 177 436 206 484 207 563 189 628 199 715 173 773 182 830 152 899 171 966 140 1000 164V226H0Z"/>
    <path d="M0 214H1000V330H0Z" fill="${paint("water")}"/>
    <g class="au-current">${Array.from({length:39},(_,i)=>'<path d="M'+(i*271%922)+' '+(i*43%116+214)+'h'+(i%5*15+24)+'" stroke="#8cfaef" stroke-width="1.4" opacity=".2"/>').join("")}
    ${Array.from({length:17},(_,i)=>'<path d="M'+Math.round(443+i*2+Math.sin(i*7)*12)+' '+(216+i*6)+'h'+(112-i*4)+'" stroke="#cdfcff" stroke-width="3" opacity="'+(.72-i*.037)+'"/>').join("")}</g>
    ${beacon(0,"#74f7f1","#06999f")}${beacon(1,"#ffd98b","#b25323")}
    </svg>`;
}

export function hero(){return '<div class="au-hero">'+coast()+'</div>';}

export function board(s,t){
  const {beats}=t.score;
  return `<div class="au-stage${settings.motion?' au-still':''}" data-cue="${beats[0].cue}">
    <div class="au-panorama">${coast()}
      ${['Low horn','High bell'].map((label,i)=>`<button type="button" data-sample="${i}" class="au-sample" aria-label="Preview a double ${names[i].toLowerCase()}">${soundIcon}${label}</button>`).join("")}
    </div>
    <div class="au-beats" aria-label="What to count on each beat">${beats.map((b,i)=>`<span data-who="${b.cue}"><i>${i+1}</i><b>${names[b.cue]}</b></span>`).join("")}</div>
    <div class="au-console"><button type="button" data-listen>${triangle} Play ${beats.length} beats</button>
      <div class="au-now" role="status">Tap a tower label to hear a double.</div>
      <div class="au-answers" hidden>${t.choices.map((label,i)=>`<button type="button" data-choice="${i}" disabled>${label}</button>`).join("")}</div>
    </div>
  </div>`;
}

// Each low call leads its paired bell by half a beat. Two harmonics start
// together, so neither the volume nor the pan encodes the count.
const callLength=.135;
const doubleGap=period=>Math.min(.245,period*.217);
function playVoice(source,count,start,period){
  const hz=source?880:220, pan=source ? .7 : -.7;
  const len=callLength;
  for(let i=0;i<count;i++){
    const at=start+i*doubleGap(period);
    tone(hz,len,pan,source?"sine":"triangle",at,source ? .39 : .51);
    tone(hz*2,len*.65,pan,"sine",at,source ? .09 : .115);
  }
}
export function setup(v,t){
  const find=q=>v.area.querySelector(q);
  const stage=find('.au-stage'), play=find('[data-listen]'), now=find('.au-now'), answers=find('.au-answers');
  const preview=[...stage.querySelectorAll('[data-sample]')], parts=[...stage.querySelectorAll('.au-beats span')];
  const {beats,period}=t.score;
  let busy=false;
  const active=()=>!v.signal.aborted && v.alive();
  v.signal.addEventListener('abort',stopAudio,{once:true});
  async function start(source){
    if(busy || !active())return;
    busy=true;
    for(const el of [...preview,play])el.disabled=true;
    const ok=await unlock();
    if(!active())return;
    function release(){
      for(const el of [...preview,play])el.disabled=false;
      busy=false;
    }
    if(!ok || !settings.volume){
      now.textContent="Check your game volume and tap Play again.";
      release();return;
    }
    stopAudio();
    if(source!==null){
      stage.dataset.cue=String(source);
      now.textContent="Two "+(source===0?"low horns":"high bells");
      playVoice(source,2,.055,1.4);
      v.later(620,()=>{
        if(!active())return;
        stage.dataset.cue=String(beats[0].cue);
        now.textContent="Tap a tower label to hear a double.";
        release();
      });
      return;
    }
    play.hidden=true;
    stage.classList.add('au-sounding');
    now.textContent="Get ready · "+names[beats[0].cue];
    const lead=440;
    // The last possible bell starts half a beat plus one double-call gap
    // after the horn. Allow its full 50 ms release plus 20 ms clearance
    // before changing the lit tower, even at the fastest setting. Use the
    // same lead for singles and doubles so the display gives no count away.
    const nextCueLead=Math.min(135,period/2-1000*(doubleGap(period/1000)+callLength)-70);
    beats.forEach((beat,i)=>{
      const onset=(lead+i*period)/1000;
      beat.calls.forEach((count,source)=>playVoice(source,count,onset+source*period/2000,period/1000));
      v.later(lead+i*period-(i===0?135:nextCueLead),()=>{
        if(!active())return;
        stage.dataset.cue=String(beat.cue);
        if(i>0)parts[i-1].classList.remove('au-on');
        parts[i].classList.add('au-on');
        now.textContent="Beat "+(i+1)+" of "+beats.length+" · "+names[beat.cue];
      });
    });
    v.later(lead+beats.length*period+60,()=>{
      if(!active())return;
      stage.classList.remove('au-sounding');
      parts.at(-1).classList.remove('au-on');
      stage.dataset.cue="2";
      now.textContent="How many beats counted?";
      answers.hidden=false;
      for(const button of answers.querySelectorAll('button'))button.disabled=false;
      v.ready();
    });
  }
  preview.forEach((button,i)=>{button.onclick=()=>start(i);});
  play.onclick=()=>start(null);
}
export function feedback(area,t,rec){
  const stage=area.querySelector('.au-stage');
  stage.classList.add('au-reviewed');
  stage.querySelector('.au-now').textContent=(rec&&!rec.correct?"You counted "+rec.choice+". ":"")+"Horn / bell calls on each beat";
  stage.querySelectorAll('.au-beats span').forEach((part,i)=>{
    const beat=t.score.beats[i], match=counted(beat);
    part.classList.add(match?'au-match':'au-other');
    part.querySelector('i').textContent=(match?'✓ ':'')+beat.calls.join(' / ');
  });
}
