import { vocab, glossary } from "../modules/content.js";
import { read, esc, settings } from "../modules/data.js";
import { speak, tone } from "../modules/sound.js";
import { icon } from "../modules/icons.js";

const bank = [...vocab, ...glossary];
const entries = new Map(bank.map(entry => [entry[0], entry]));

// Each cue has a clue in the sentence itself. Use distractors of the same part
// of speech so grammar alone can't identify the missing word.
const scenes = {
  brief: ["The eclipse lasted only six seconds. It was a very _ event.", "lengthy", "permanent"],
  calm: ["Without a breath of wind, the lake stayed perfectly _ all morning.", "turbulent", "restless"],
  eager: ["The children were so _ to see the comet that they arrived two hours early.", "reluctant", "unwilling"],
  scarce: ["A drought left water so _ that each family received a single bucket.", "plentiful", "abundant"],
  fragile: ["The glass was so _ that even a light tap could shatter it.", "sturdy", "durable"],
  coherent: ["The editor joined the scattered fragments into one logical, _ story.", "disjointed", "contradictory"],
  tentative: ["Until the final tests arrive, our conclusion remains _ and open to change.", "definitive", "permanent"],
  subtle: ["Only a trained ear could detect the _ difference in pitch.", "obvious", "dramatic"],
  resilient: ["Within days of the flood, the _ town was running again.", "unrecoverable", "helpless"],
  prudent: ["Checking the weather before setting sail was a _ precaution.", "reckless", "careless"],
  salient: ["Of all the details, the bright orange coat was the most _ and caught every eye.", "inconspicuous", "obscure"],
  elusive: ["Despite years of searching, the exact location of the wreck remained _.", "obvious", "well-known"],
  inherent: ["Risk is _ in exploration. It comes with the activity itself.", "external", "absent"],
  lucid: ["Even the beginners understood her exceptionally clear and _ explanation.", "obscure", "confusing"],
  plausible: ["The story fit the known facts and sounded entirely _ to the jury.", "absurd", "impossible"],
  parsimonious: ["Both models fit equally well. The more _ one required fewer assumptions.", "elaborate", "complicated"],
  equivocal: ["The evidence supported two opposing readings. The result was _.", "conclusive", "unambiguous"],
  contingent: ["Our plans depended on good weather. The trip was _, rather than guaranteed.", "certain", "unconditional"],
  empirical: ["The team replaced speculation with _ evidence from recorded measurements.", "hypothetical", "imaginary"],
  convergent: ["Five independent teams reached the same answer. Their findings were _.", "divergent", "inconsistent"],
  sequence: ["The steps must follow a fixed _. Changing their order ruins the recipe.", "duration", "location"],
  retrieval: ["Recalling a name without looking at a list is an act of memory _.", "storage", "encoding"],
  prevention: ["Fitting a guard before an accident happens is an example of _.", "recovery", "repair"],
  ridership: ["Every trip adds one to the daily bus _ total.", "capacity", "punctuality"],
  liquidity: ["Being able to sell an asset quickly without moving its price is a sign of high _.", "profitability", "volatility"],
  disturbance: ["A sudden gust caused a _ in the steady airflow, briefly changing its speed.", "balance", "stability"],
  isolate: ["By keeping everything else constant, we can _ the effect of light from the other factors.", "combine", "merge"],
  ledger: ["The accountant entered every payment and every receipt in a bound _.", "timetable", "dictionary"],
  visibility: ["Increasing the contrast improved the _ of the faint dot. More people could see it.", "duration", "frequency"],
  initial: ["Before any heat was applied, the scientist recorded the _ temperature.", "final", "peak"],
};
const verbs = {isolate:["to join several factors together", "to assess the value of something"]};
const nouns = new Set(glossary.map(e=>e[0]).filter(word=>word!=="initial" && !verbs[word]));
function shuffle(values, rng) {
  const out = [...values];
  for (let n=out.length-1; n>0; n--) {
    const j = Math.floor(rng()*(n+1));
    [out[j],out[n]] = [out[n],out[j]];
  }
  return out;
}

// Due words stay in date order. Early reviews are playable without changing
// their due dates, even when there is only one actual review in the batch.
export function archiveDeck(deck, count, rng=Math.random, now=Date.now()){
  const due=[], fresh=[], early=[];
  for(const [w] of bank){
    const entry = deck[w];
    if(!entry) fresh.push(w);
    else if(entry.due<=now) due.push(w);
    else early.push(w);
  }
  due.sort((a,b)=>deck[a].due-deck[b].due);
  return [...due,...shuffle(fresh,rng),...shuffle(early,rng)].slice(0,count).map(word=>({
    word, status:!deck[word]?"New word":deck[word].due<=now?"Review":"Extra practice",
    previous:deck[word]?.due??null,
  }));
}

const phases = ["Match","Context","Recall"];
function makeBoard(item, pass, level, rng) {
  const [word,,definition]=entries.get(item.word);
  if(pass===0){
    const nearby=verbs[word] || shuffle(bank.filter(e=>e[0]!==word && !verbs[e[0]] &&
       nouns.has(e[0])===nouns.has(word)).map(e=>e[2]),rng).slice(0,2);
    const choices=shuffle([definition,...nearby],rng);
    return {choices, answer:choices.indexOf(definition)};
  }
  if(pass===1){
    const [,a,b]=scenes[word];
    const choices=shuffle([word,a,b],rng);
    return {choices,answer:choices.indexOf(word)};
  }
  const decoys=shuffle([..."etainoshrdlumcpgybfkwv"].filter(ch=>!word.includes(ch)),rng).slice(0,level>=5?2:1);
  const tiles=shuffle([...word,...decoys],rng);
  if(tiles.join("").includes(word))tiles.reverse();
  return {choices:["Check word","Skip & reveal"],answer:0,tiles};
}

export function trial(c,rng=Math.random){
  const total=c.practice?1:5, slot=c.index%total, pass=Math.floor(c.index/total);
  const archive=c.memory.archive??={list:archiveDeck(read("vocabulary",{}),total,rng), puzzles:[], step:1+Math.floor(rng()*2)};
  // Rotate the review order between passes so the player must read the cue.
  // Shifting forward by at most two guarantees at least two intervening words.
  const wordIndex=(slot+pass*archive.step)%total;
  const item=archive.list[wordIndex];
  const [word,synonym,definition,,,translation]=entries.get(item.word);
  const field=archive.puzzles[c.index]??=makeBoard(item,pass,c.practice?1:c.level,rng);
  const t={
    ...field,choices:[...field.choices],word,slot,pass,count:total,item,wordIndex,sequence:archive.list.map(a=>a.word),
    condition:phases[pass],manualContinue:true,
    prompt:["Match the meaning","Complete the sentence","Rebuild the word"][pass],
    hint:[
      "Pick the meaning. This word will return in two more challenges.",
      "Use the clue in the sentence to fill the gap.",
      "Tap letters or type the word. Leave "+(field.tiles?.length-word.length===2?"two spare letters.":"one spare letter.")+
        (c.practice?"":" Skipping counts as a miss."),
    ][pass],
    explanation:word+" · "+definition+". Turkish · "+translation+"."+(pass===1?" Similar meaning · "+synonym+".":""),
    recap:[word, scenes[word][0].replace("_","___"),definition][pass],
    clue:pass===0?word:pass===1?scenes[word][0]:definition,
  };
  if(pass===2){
    // Keyboard shortcuts in the parent also call advance. Guard against a
    // premature check regardless of which input path initiated the action.
    t.noShortcuts=true;
    t.resumeDraft=true;
    // Keep the exact tile indices across pauses, including repeated letters.
    t.picked=field.picked??=[];
    t.onAnswer=()=>{delete field.picked};
    t.spelling=()=>t.picked.map(i=>t.tiles[i]).join("");
    t.advance=i=>{
      if(i===1)return true;
      if(t.picked.length!==word.length)return false;
      t.choices[0]=t.spelling();
      return true;
    };
    t.check=i=>i===0 && t.spelling()===word;
  }
  return t;
}

// One update per word, only after the player has made all three attempts.
// A newer due date from another session or device takes priority.
export function schedule(deck,t,rec,s,now=Date.now()){
  if(t.condition!=="Recall" || t.item.status==="Extra practice" || s.practice ||
      s.opt?.assessment || s.opt?.ghost || s.assessment || s.ghostId) return null;
  const old=deck[t.word];
  if((old?.due??null)!==t.item.previous || old?.due>now)return null;
  const prior=s.trials.filter(a=>a.word===t.word && a.condition!=="Recall");
  if(!["Match","Context"].every(label=>prior.some(a=>a.condition===label)))return null;
  const days=!rec.correct?0:prior.some(a=>!a.correct)?1:Math.min(180,Math.max(2,(old?.days||0)*2));
  t.interval=days;
  return {...deck,[t.word]:{...old,days,due:now+(days?days*86400000:600000)}};
}

export function hero(){return '<div class="va-hero" aria-hidden="true"></div>';}
function lights(s,t){
  const lights=Array.from({length:t.count},(_,i)=>{
    const answered=s.trials.filter(a=>a.word===t.sequence[i]);
    return '<i class="'+(t.wordIndex===i?'va-active ':'')+(answered.some(a=>!a.correct)?'va-ember':answered.length?'va-lit':'')+'"><b></b></i>';
  }).join("");
  return '<div class="va-lights" aria-hidden="true">'+lights+'</div>';
}
export function board(s,t){
  const heading='<div class="va-banner">'+lights(s,t)+'<span>'+t.condition+' · '+(s.practice?'Practice':t.item.status)+'</span></div>';
  const muted=!Number(settings.volume)||!Number(settings.voice);
  const voice=t.pass===0?'<button class="va-voice" type="button" data-pronounce '+
    (muted?'disabled aria-label="Pronunciation muted in Settings">Muted':'aria-label="Pronounce word">'+icon('volume',20))+'</button>':'';
  const clue= t.pass===1?esc(t.clue).replace('_','<strong aria-label="blank">_____</strong>'):esc(t.clue);
  const card='<div class="va-clue">'+(t.pass===2?'<small>Meaning</small>':'')+'<div>'+clue+voice+'</div></div>';
  const options=t.pass!==2?'<div class="va-options">'+t.choices.map((label,i)=>
    '<button type="button" data-choice="'+i+'"><i>'+(i+1)+'</i><span>'+esc(label)+'</span></button>').join("")+'</div>':
    '<div class="va-slots" aria-live="polite" aria-label="Your word">'+Array.from(t.word,()=>'<span></span>').join("")+'</div>'+
    '<div class="va-tiles">'+t.tiles.map((ch,i)=>'<button type="button" data-tile="'+i+'">'+ch.toUpperCase()+'</button>').join("")+'</div>'+
    '<div class="va-actions"><button type="button" data-undo disabled>Undo</button><button type="button" data-reset disabled>Clear</button>'+
    '<button type="button" data-choice="0" disabled>Check</button><button type="button" data-choice="1">'+esc(t.choices[1])+'</button></div>';
  return '<section class="va-stage va-pass'+t.pass+'">'+heading+card+options+'</section>';
}

export function setup(v,t){
  const root=v.area.querySelector(".va-stage");
  if(t.pass===0){
    const speakBtn=root.querySelector("[data-pronounce]");
    speakBtn.onclick=()=>speak(t.word,()=>{ if(v.alive()){speakBtn.textContent="No audio";speakBtn.disabled=true;} });
  }
  if(t.pass===2){
    const tiles=[...root.querySelectorAll("[data-tile]")],slots=[...root.querySelectorAll(".va-slots span")];
    const undo=root.querySelector("[data-undo]"),reset=root.querySelector("[data-reset]"),check=root.querySelector('[data-choice="0"]');
    function paint(){
      const letters=t.spelling().toUpperCase();
      tiles.forEach((btn,i)=>{btn.disabled=t.picked.includes(i)||letters.length===t.word.length});
      slots.forEach((slot,i)=>{slot.textContent=letters[i]||""});
      undo.disabled=reset.disabled=!letters.length;
      check.disabled=letters.length!==t.word.length;
    }
    function take(i){
      if(!v.alive() || i<0 || t.picked.length>=t.word.length || t.picked.includes(i))return;
      t.picked.push(i);
      paint();
      if(!check.disabled)check.focus?.();
      if(settings.effects)tone(340+t.picked.length*24,.095,0,"sine",0,.12*settings.effects/100);
    }
    tiles.forEach((el,i)=>{el.onclick=()=>take(i)});
    undo.onclick=()=>{if(v.alive()){t.picked.pop();paint()}};
    reset.onclick=()=>{if(v.alive()){t.picked.length=0;paint()}};
    document.addEventListener("keydown",e=>{
      if(!v.alive()||e.defaultPrevented||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.repeat||
         e.target?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName))return;
      if(/^[a-z]$/i.test(e.key)){
        e.preventDefault();
        take(t.tiles.findIndex((ch,i)=>ch===e.key.toLowerCase()&&!t.picked.includes(i)));
      }else if(e.key==="Backspace"){e.preventDefault();undo.onclick()}
      else if(e.key==="Enter"&&!check.disabled&&!e.target.closest?.("button")){e.preventDefault();v.choose(0)}
    },{signal:v.signal});
    paint();
  }
  v.ready();
}

export function feedback(area,t,rec){
  const root=area.querySelector(".va-stage");
  if(!root)return;
  const lamp=root.querySelector(".va-active");
  if(lamp){
    lamp.classList.remove("va-active");
    if(!rec.correct)lamp.classList.add("va-ember");
    else lamp.classList.add("va-lit");
  }
  root.querySelectorAll("button").forEach(b=>{b.disabled=true});
  if(t.pass===2){
    root.querySelectorAll(".va-slots span").forEach((el,i)=>{
      el.classList.add(t.spelling()[i]===t.word[i]?"va-right":"va-wrong");
      el.textContent=t.word[i].toUpperCase();
    });
    if(t.interval!==undefined)root.querySelector(".va-banner span").textContent="Next review · "+(t.interval===0?"10 minutes":t.interval===1?"tomorrow":t.interval+" days");
  }else root.querySelector('[data-choice="'+t.answer+'"]').classList.add("va-right");
}
