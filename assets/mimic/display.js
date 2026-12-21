import {icon} from "../modules/icons.js";
import {stages,codes,tactics,profile} from "./model.js";

const glyphs={T:"M12 3 22 20H2Z",S:"M3.5 3.5H20.5V20.5H3.5Z",O:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0",D:"M12 1.5 22.5 12 12 22.5 1.5 12Z"};
const words={T:"Triangle",O:"Circle",S:"Square",D:"Diamond"};
export const num=n=>String(n).padStart(2,"0");
export function code(index){
  const order=[...codes[index]];
  return `<span class="mm-code" role="img" aria-label="${order.map(c=>words[c]).join(", ")}">${order.map(c=>
    `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[c]}"/></svg>`).join("")}</span>`;
}
export const btn=(key,label,cls="",extra="")=>`<button type="button" class="${cls}" data-mm="${key}" ${extra}>${label}</button>`;
const go=(key,text)=>btn(key,text+icon("arrow",20),"mm-go");
const label=text=>`<div class="mm-tag">${text}</div>`;
const caption=(s,level)=>label(`Level ${num(level)} &nbsp; / &nbsp; ${s.title}`);
const rate=(n,d)=>d?Math.round(100*n/d)+"%":"—";
function path(save,level,archive=false,full=true){
  return `<div class="mm-track" aria-label="Levels">${stages.map((s,i)=>{
    const locked=(!full&&i>0)||i>=save.cleared+(archive?0:1),done=i<save.cleared;
    return btn("level",`<i>${locked?icon("lock",15):done?icon("check",19):num(i+1)}</i><span>${archive?s.name:s.title}</span>`,"",
      `data-level="${i+1}" style="--beam:${s.color}" aria-label="Level ${i+1}, ${s.title}${locked?", locked":""}" aria-pressed="${i+1===level}" ${locked?"disabled":""}`);
  }).join("")}</div>`;
}
export function home(save,level,full=true,checkpoint=0){
  const s=stages[level-1],resume=save.run?.level===level;
  const action=resume?`Resume · ${save.run.events.length}/6`:level<=save.cleared?"Replay level":level===1?"Start encounter":"Start level "+num(level);
  return `${label(full?"Neural Scanner":"Free encounter · Level 01")}<h1>The <strong>Mimic</strong></h1>
    <p class="mm-story">${level===1?"An alien mind is learning from your mistakes. Find the exact pattern before it learns to fool you.":s.line}</p>
    ${path(save,level,false,full)}
    ${checkpoint?`<small>Level ${num(checkpoint)} checkpoint preserved. You can resume this replay during this visit.</small>`:""}
    ${go("start",action)}
    <div class="mm-secondary">${btn("profile",icon("bars",17)+"Fingerprint")}${btn("archive",icon("atom",17)+"Specimens · "+save.cleared+"/5")}</div>
    ${full?`<a class="mm-classic" href="#/exercise/20/classic">Classic Scanner ${icon("arrow",15)}</a>`:
      '<a class="mm-classic" href="#/membership">Levels 02–05 and Classic Scanner · Explore Pro →</a>'}`;
}
export function archive(save,level){
  const s=stages[level-1],done=save.cleared;
  return `${label("Specimen archive · "+done+"/5")}
    <h2>${done?s.name:"No specimens yet"}</h2>
    <p>${done?s.line:"Win a boss encounter to bring a living specimen back to the Neural Reactor."}</p>
    ${path(save,level,true)}
    ${done?`<p>Level ${num(level)} · ${s.title} &nbsp; · &nbsp; Best ${save.best[level-1]} / 6</p>
      <a class="mm-go" href="#/hangar/reactor">Neural Reactor ${icon("arrow",20)}</a>`:""}
    ${done===5?'<a class="mm-alt" href="#/hangar/omega">Enter Bay 07</a>':""}
    ${btn("menu","Back to scanner","mm-alt")}`;
}
export function energyBar(run,n=run.events.length){
  return `<div class="mm-status"><strong>${n>=3?"Boss":"Scan"} &nbsp;${num(n%3+1)} / 03</strong>
    <div class="mm-charge" aria-label="${run.energy} of 9 energy">${icon("bolt",15)}${Array.from({length:9},(_,i)=>`<i class="${i<run.energy?"lit":""}"></i>`).join("")} <b>${run.energy}</b></div></div>`;
}
export function briefing(save,scan){
  const {level,turn,boss,dual,adaptive,family}=scan,s=stages[level-1];
  const mirror=level===5&&turn===0;
  const h=profile(save.recent);
  const point=h.ranked.find(r=>r.i===family);
  return `${energyBar(save.run)}${caption(s,level)}
    <h2>${boss?s.name:mirror?"Scanning complete":s.title}</h2>
    <p>${boss?s.boss:mirror?s.line:s.tip}</p>
    ${mirror&&h.answered?`<p class="mm-trace">I watched ${h.answered} decisions. You missed ${h.misses} signals and saw ${h.falseAlarms} that weren’t there.</p>`:""}
    ${boss?`<p class="mm-trace">Win 2 of the next 3 scans. Keep at least 1 energy.</p>`:
      !mirror?'<p class="mm-trace">Three scans, then a boss. Keep at least 1 energy.</p>':""}
    ${adaptive&&point?`<small>Adapted to ${tactics[family].toLowerCase()} · ${point.correct}/${point.n} correct</small>`:""}
    <div class="mm-sample"><span>Find this order</span>${code(scan.target)}</div>
    ${go("begin",boss?"Face "+s.name:dual?"Watch both channels":"Begin scan")}`;
}
function rows(items){
  return items.map((v,j)=>`<div class="mm-stream">${items.length>1?`<b>${j?"B":"A"}</b>`:""}${code(v)}</div>`).join("");
}
export function scanView(run,scan){
  return `${energyBar(run)}<div class="mm-target">${label("Target")}${code(scan.target)}</div>
    <div class="mm-reader"><div class="mm-feed"></div>
      <div class="mm-progress">${scan.frames.map(()=>"<i></i>").join("")}</div>
    </div>
    <div class="mm-decision"></div>`;
}
export function signalFrame(scan,j){
  if(j<0)return `<div class="mm-wait">${scan.dual?"Watch both rows":"Remember the order"}</div>`;
  return rows(scan.frames[j].rows);
}
export function answer(run,scan,wager){
  return `<p>${scan.dual?"Did either row match exactly?":"Did the exact pattern appear?"}</p>
    <div class="mm-options">
      ${btn("lens",icon("focus",16)+(run.lens?"Frame "+run.lens:"X-ray −1"),"",!run.lens&&run.energy<2?"disabled":"")}
      ${btn("stake",icon("bolt",15)+(wager?"Risking 2":"Risk 2"),"",`aria-pressed="${wager}" ${run.energy<2?"disabled":""}`)}
    </div>
    <div class="mm-answer">${btn("yes",icon("check",20)+"Present","mm-yes") }${btn("no",icon("close",19)+"Absent","mm-no")}</div>
    <small class="mm-price">${wager?"High confidence · Right +3 / Wrong −2":"Standard · Right +1 / Wrong −1"}</small>`;
}
export function inspect(run,scan){
  const used=run.lens>0&&!!scan.frames[run.lens-1];
  return `${energyBar(run)}${label("Neural X-ray")}
    <h2>${used?"Frame "+num(run.lens):"Pick a neuron"}</h2>
    <p>${used?"Compare the stored pulse with the target.":"Each neuron holds one frame. Spend 1 energy to open one."}</p>
    <div class="mm-sample"><span>Target</span>${code(scan.target)}</div>
    ${used?`<div class="mm-reader mm-inspect">${rows(scan.frames[run.lens-1].rows)}</div>`:
      `<div class="mm-nodes">${scan.frames.map((f,i)=>btn("neuron",num(i+1),"",`data-index="${i}" aria-label="Open frame ${i+1}"`)).join("")}</div>`}
    ${btn("return",used?"Make your call":"Cancel",used?"mm-go":"mm-alt")}`;
}
function film(scan){
  return `<div class="mm-film">${scan.frames.map((f,j)=>`<div class="${scan.answer===j?"match":""}"><small>${num(j+1)}</small>
      ${f.rows.map((v,i)=>`<div class="${scan.answer===j&&i===scan.channel?"true":""}">${code(v)}</div>`).join("")}</div>`).join("")}</div>`;
}
export function verdict(scan,report){
  const {correct,energy,delta,done,won,strikes}=report;
  const tip=scan.present?`Frame ${scan.answer+1}${scan.dual?(scan.channel?"B":"A"):""} matched.`:"No frame matched.";
  return `${energyBar({energy},scan.turn)}
    ${label(tactics[scan.family]+(scan.repeated?" · Replayed decoy":""))}
    <h2 class="${correct?"mm-good":"mm-bad"}">${correct?"Correct":scan.present?"Missed signal":"False alarm"}</h2>
    <p>${tip} ${delta>=0?"+":""}${delta} energy.</p>
    <div class="mm-sample"><span>Target</span>${code(scan.target)}</div>${film(scan)}
    <p class="mm-trace">${scan.boss?`Boss hits &nbsp; ${strikes} · Need 2`:report.events.filter(e=>e[3]===e[4]).length+" correct in this encounter"}</p>
    ${go("next",done?won?(scan.level===5?"Decrypt Bay 07":"Collect specimen"):"View result":scan.turn===2?"Contact boss":"Next scan")}`;
}
export function ending(scan,report,full=true){
  const {won,energy,events,strikes}=report,level=scan.level,s=stages[level-1],final=level===5&&won;
  return `${label(final?"Transmission 07 · Authenticated":won?"Specimen decoded":"Connection lost")}
    <h2>${final?"Bay 07 is open":won?s.name:energy?"The signal escaped":"Out of energy"}</h2>
    <p>${final?"The last transmission came from inside your Hangar. The seventh ship carries your neural signature.":
      won?s.name+" is alive in your Neural Reactor. The next organism has picked up its call.":
      energy?"The boss needs two correct calls. Your earlier discoveries are safe.":"Save some energy for the boss. You can try this level again."}</p>
    <p class="mm-trace">${events.filter(e=>e[3]===e[4]).length}/${events.length} correct &nbsp; · &nbsp; ${strikes} boss hits &nbsp; · &nbsp; ${energy} energy</p>
    ${won&&!full?'<a class="mm-go" href="#/membership">Continue with Pro</a>'+btn("start","Replay level 01","mm-alt"):
      final?`<a class="mm-go" href="#/hangar/omega">Enter Bay 07 ${icon("arrow",20)}</a>`:go("start",won?"Next · "+stages[level].title:"Retry level")}
    <div class="mm-secondary">${btn("profile","Fingerprint") }${btn("menu","Level select")}</div>
    ${won?'<a class="mm-classic" href="#/hangar/reactor">Visit the Neural Reactor ↗</a>':""}`;
}
export function stats(history){
  const s=profile(history);
  if(!s.answered)return `<p>Make your first call to start a fingerprint. Each mark comes from a decision you make in The Mimic.</p>`;
  const slow=s.ranked[0],data=s.rows.filter(r=>r.n),strong=data.sort((a,b)=>b.correct/b.n-a.correct/a.n||b.n-a.n)[0];
  const pos=(i,r)=>[110+Math.sin(i*Math.PI/3)*r,100-Math.cos(i*Math.PI/3)*r];
  const points=fn=>s.rows.map((a,i)=>pos(i,fn(a)).join(",")).join(" ");
  return `<p>Last ${s.answered} campaign calls. The shape shows observed accuracy for each challenge.</p>
    <div class="mm-fingerprint"><svg viewBox="0 0 220 200" role="img" aria-label="Accuracy by challenge">
      ${[.25,.5,.75,1].map(v=>`<polygon points="${points(()=>v*77)}" fill="none" stroke="#85d6ff36"/>`).join("")}
      <polygon points="${points(a=>a.n?77*a.correct/a.n:0)}" fill="#55f8ff42" stroke="#72ffff" stroke-width="2"/>
      ${s.rows.map((a,i)=>{const [x,y]=pos(i,94);return `<text x="${x}" y="${y+5}" fill="${a.n?"#eeffff":"#8c9bac"}" text-anchor="middle">${i+1}</text>`}).join("")}
      </svg><div>${s.rows.map((a,i)=>`<div><b>${i+1}</b> ${a.name}<strong>${a.n?a.correct+"/"+a.n:"—"}</strong></div>`).join("")}</div></div>
    <div class="mm-readout"><span>Correct <b>${rate(s.correct,s.answered)}</b></span><span>Median decision <b>${s.rt==null?"—":s.rt+" ms"}</b></span>
    <span>Misses <b>${s.misses} / ${s.hits+s.misses}</b></span><span>False alarms <b>${s.falseAlarms} / ${s.absent}</b></span>
    <span>High confidence <b>${s.betsWon} / ${s.bets} right</b></span></div>
    <p>Best accuracy so far on <b>${strong.name}</b>. The Mimic currently favours <b>${slow.name}</b> based on recent errors, X-rays and longer decisions.</p>
    <small>Decision time uses correct, unassisted calls from the end of the stream. A dash means no samples. These are gameplay results only.</small>`;
}
export const guide=`<p>Keep the target in mind as the pattern changes. Choose <b>Present</b> if one frame matched the exact order. Choose <b>Absent</b> otherwise. In a double stream, check each row separately.</p>
  <div class="mm-example">${code(0)} <span>Target</span> ${code(0)} <span>Match</span> ${code(1)} <span>Decoy</span></div>
  <p>Start with 5 energy. Each correct call adds 1 and each error costs 1. Tap <b>Risk 2</b> before you answer for +3 or −2. Energy caps at 9.</p>
  <p><b>X-ray</b> costs 1 energy and reveals a single frame. You can reopen that frame for free. Keep at least 1 energy to stay connected.</p>
  <p>Three scans wake a boss. Get at least two of its three calls right to collect a specimen. Defeat five bosses to open Bay 07.</p>
  <p>The Mimic adapts to the last 96 calls. Each completed set of six is saved separately from Classic Scanner in training history.</p>
  <small>Keyboard · 1 Present · 2 Absent · X Inspect · B Risk · Space Continue · Esc Pause</small>`;
