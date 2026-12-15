import { esc, history, read, settings } from "../modules/data.js";
import { atlas } from "../modules/atlas.js";
import { groups, semanticBank, translations, grammarSentences, claritySentences, passages, vocab, glossary, reviewPool } from "../modules/content.js";
import { speak, stopAudio } from "../modules/sound.js";
import { journeys, spareCarriages, glassWords, ideas, dispatches, fieldNotes, argumentsDeck } from "./decks.js";

const words = [...vocab, ...glossary, ...glassWords];
const broadcasts=[...passages,...fieldNotes];
const comprehension=["Literal comprehension","Inference","Causal reasoning","Critical evaluation","Practical application"];
const studios = new Set([...Object.values(groups).flatMap(group=>Object.values(group).flatMap(s=>s.split(" "))),
  ...words.map(w=>w[0]), ...semanticBank.map(row=>row[0].toLowerCase()),
  ..."sea sky sun star stone sand sit sing song sleep spring stay school story small smile science".split(" ")]);

// Start with unseen cards, then return to the least recently played ones.
// Keep indices (rather than DOM or callbacks) so a paused hand is serialisable.
export function orderFor(length, runs, shuffle) {
  const seen=new Map();
  for(const run of runs)for(const t of run.trials) {
    if(Number.isInteger(t.cardId))seen.set(t.cardId, Math.max(seen.get(t.cardId)||0,Date.parse(run.date)));
  }
  return shuffle(Array.from({length},(_,i)=>i)).sort((a,b)=>(seen.get(a)||0)-(seen.get(b)||0));
}
function draw(c,deck,shuffle,index=c.index){
  if(!c.memory.atlasOrder){
    const runs=history().filter(s=>s.game===c.id && s.mode===c.mode && !s.assessment && !s.ghostId);
    c.memory.atlasOrder=orderFor(deck.length,runs,shuffle);
  }
  const ghost=c.opt?.ghost?.trials[index]?.cardId;
  c.cardId=Number.isInteger(ghost) && ghost>=0 && ghost<deck.length ? ghost : c.memory.atlasOrder[index%deck.length];
  return deck[c.cardId];
}
function options(shuffle,answer,others) {
  const choices=shuffle([answer,...others]);
  return {choices,answer:choices.indexOf(answer)};
}
const note = s=>`<p class="la-note">${esc(s)}</p>`;
const caption = s=>`<span class="la-kicker">${esc(s)}</span>`;
const pad=n=>String(n).padStart(2,"0");
const dots=(count,lit)=>Array.from({length:count},(_,i)=>`<i class="${i<lit?"lit":""}"></i>`).join("");

function train(c,n,finished){
  const total=c.total||8,position=Math.min(n,total-1);
  return `<div class="la-track" style="--stop:${position/(total-1)*100}%;--depart:${Math.max(0,position-1)/(total-1)*100}%">
    ${dots(total,Math.min(n+1,total))}
    <svg class="${finished?"la-arrive":""}" aria-hidden="true" viewBox="0 0 52 32">
      <g fill="currentColor"><path d="M4 6h17v3h-1v6h18V9h-2V6h9v3h-2v8h3v5H4ZM9 10v5h7v-5Z" fill-rule="evenodd"/>
      <path d="M45 21l6 7h-8z"/><circle cx="10" cy="24" r="5"/><circle cx="23" cy="24" r="5"/><circle cx="36" cy="25" r="4"/>
      <circle cx="34" cy="4" r="2"/><circle cx="27" cy="2" r="1.4"/></g>
      <path d="M10 24h13l8-4" stroke="#172236" stroke-width="2"/>
    </svg></div><small>${n===total?"End of the line":"Stop "+(position+1)+" / "+total}</small>`;
}
function instrument(c, finished=false, correct=false){
  const hits=(c.hits||0)+Number(correct), n=c.index+Number(finished);
  switch(c.id){
    case 30:{
      const points=[[6,32],[32,23],[50,7],[74,24],[112,17],[136,10],[160,19],[198,11],[175,32],[196,46],[156,36],[124,46],[93,42],[73,56],[52,39],[28,44],[6,32]];
      const active=Math.ceil(16*hits/(c.total||20));
      return `<svg class="la-sky" viewBox="0 0 208 63" aria-hidden="true"><polyline points="${points.join(" ")}"/><polyline class="lit" points="${points.slice(0,active+1).join(" ")}"/>${points.slice(1).map(([x,y],i)=>`<circle class="${i<active?"lit":""}" cx="${x}" cy="${y}" r="2.6"/>`).join("")}</svg><small>${hits} ${hits===1?"star":"stars"} lit</small>`;
    }
    case 31:return `<div class="la-meter">${dots(15,0)}</div><small data-studio>0 matches · First signal at 5</small>`;
    case 34:return `<div class="la-spans">${dots(c.total||10,hits)}</div><small>${hits} ${hits===1?"span":"spans"} lit</small>`;
    case 35:return train(c,n,finished);
    case 36:return `<div class="la-wave">${Array.from({length:32},(_,i)=>`<i style="height:${20+70*Math.abs(Math.sin(i*.56)*Math.cos(i*.23))}%;animation-delay:-${i*.1}s"></i>`).join("")}</div><small data-radio>Receiver ready</small>`;
    case 37:return `<svg class="la-fold" viewBox="0 0 96 48" aria-hidden="true"><path class="lit" d="M4 9 44 31 47 45 22 35Z"/><path class="${n>0?"lit":""}" d="M44 31 66 3 60 30 47 45Z"/><path class="${n>1?"lit":""}" d="M57 33 80 14 93 19 81 18 66 34 47 45Z"/><path class="${n>2?"lit":""}" d="M44 31 10 1 58 24 47 45Z"/></svg><small>${Math.min(3,n)} / 3 folds</small>`;
    case 38:return `<div class="la-duel"><b>Ivory ${hits}</b><span>·</span> Onyx ${n-hits}</div><div class="la-board">${Array.from({length:10},(_,i)=>`<i class="${i<hits?"lit":i>=10-n+hits?"taken":""}"></i>`).join("")}</div><small>${hits>=6?"Match secured":n-hits>=6?"Onyx leads the match":"First to six"}</small>`;
    case 39:return `<div class="la-flowers">${Array.from({length:c.total||5},(_,i)=>`<i class="${i<hits?"lit":""}"></i>`).join("")}</div><small>${hits} ${hits===1?"bloom":"blooms"}</small>`;
    default:return `<div class="la-books">${dots(5,n)}</div><small>${n} / 5 pages</small>`;
  }
}
function scene(c,t){
  const name=atlas[c.id][0];
  const art=`<div class="la-art" aria-hidden="true"><i></i><i></i><i></i></div>`;
  const track=instrument(c);
  return `<div class="la-scene">${art}<div class="la-heading">${caption(name)}<strong lang="${t.sourceLang||"en"}">${esc(t.title).replaceAll("&#39;", "'")}</strong><div class="la-gauge">${track}</div></div></div>`;
}

export function fluencyWords(text) {
  return text.toLowerCase().split(/[,;\n\s]+/).map(w=>w.replace(/^[^\p{L}]+|[^\p{L}]+$/gu,"")).filter(Boolean);
}
export function matchesWord(f,word) {
  if(f.letter && !word.startsWith(f.category.toLowerCase()))return false;
  return (f.letter?studios.has(word):Object.hasOwn(f.dict,word)) || !!f.accepted[f.category]?.includes(word);
}
function broadcast(c,shuffle){
  const letter=c.mode==="Initial letter";
  const category=draw(c,letter?[..."SBPTMCDRFHGLNA"]:Object.keys(groups),shuffle);
  const dict=Object.fromEntries(Object.entries(groups[category]||{}).flatMap(([k,s])=>s.split(" ").map(w=>[w,k])));
  const fluency={category,dict,letter,accepted:read("acceptedWords",{})};
  const best=history().filter(s=>s.game===31&&s.mode===c.mode&&s.completed)
    .reduce((record,s)=>Math.max(record,...s.trials.filter(t=>t.condition===category).map(t=>Number(t.wordCount)||0)),0);
  const goal=best?"Beat your best · "+best+" words":"Five matches light your first signal.";
  return {
    title:letter?"Starts with "+category:category,
    prompt:"Type different words. Separate them with spaces or commas.",
    body:`<div class="la-air" aria-live="polite">${goal}</div>`,
    choices:["Review words"],answer:null,input:"textarea",fluency,wordLimitTime:c.practice?12:60,
    onWords(area,unique){
      const valid=unique.filter(w=>matchesWord(fluency,w)), count=valid.length;
      const last=valid.at(-1);
      const stage=best&&count>best?"New best":best?"Best "+best:["On air","Local signal","Citywide","Coast to coast"][Math.min(3,Math.floor(count/5))];
      area.querySelector(".la-meter").innerHTML=dots(15,count);
      area.querySelector("[data-studio]").textContent=count+" matches · "+stage;
      area.querySelector(".la-air").textContent=(last?last+(dict[last]?" · "+dict[last]:"")+" · ":"")+
        (count>=15?"Full signal":5-count%5+" to next signal")+(unique.length>count?" · "+(unique.length-count)+" to review":"");
    }
  };
}

function constellation(c,shuffle){
  const bank=semanticBank;
  const row=draw(c,bank,shuffle);
  // Reverse clues use distractors from the same domain so recognising the topic alone is insufficient.
  const reverse=c.index%3===2;
  const other=shuffle(bank.filter(x=>x[4]===row[4]&&x!==row)).slice(0,2);
  const harder=c.level>=3||c.index%5===4;
  const [word,meaning,a,b,domain]=row;
  return {
    title:reverse?meaning:word,
    prompt:reverse?"Which term fits the clue?":"Which meaning belongs to this term?",
    ...options(shuffle,reverse?word:meaning,reverse?other.map(x=>x[0]):harder?other.map(x=>x[1]):[a,b]),
    condition:domain, target:word, recap:"Closest relationship · "+word,
    solution:word+" → "+meaning+" · "+domain, quick:true,
  };
}

function assembly(parts,shuffle,spare){
  const bank=shuffle(spare?[...parts,spare]:parts);
  if(bank.slice(0,parts.length).join(" ")===parts.join(" "))bank.push(bank.shift());
  const placed=[];
  return {
    body:`<div class="la-builder"><div class="la-tools"><span data-slots></span><button data-undo>Undo</button><button data-clear>Reset</button></div>
      <div class="la-line" aria-label="Your sentence" aria-live="polite"></div>
      <div class="la-tray">${bank.map((w,i)=>`<button type="button" data-word="${i}">${esc(w)}</button>`).join("")}</div></div>`,
    choices:[spare?"Depart":"Check sentence"], answer:0, untimed:true,
    validate:()=>placed.length===parts.length?"":"Place "+(parts.length-placed.length)+" more to continue.",
    check:()=>placed.map(i=>bank[i]).join(" ")===parts.join(" "),
    attempt:()=>placed.map(i=>bank[i]).join(" "),
    setup(v){
      const area=v.area, $=selector=>area.querySelector(selector);
      const line=$(".la-line"), tiles=[...area.querySelectorAll("[data-word]")];
      const refresh=()=>{
        area.querySelector(".trialmessage").textContent="";
        $("[data-slots]").textContent=placed.length+" / "+parts.length+(spare?" carriages":" words");
        $("[data-undo]").disabled=$("[data-clear]").disabled=!placed.length;
        line.innerHTML=placed.map((n,i)=>`<button data-remove="${i}" aria-label="Return ${esc(bank[n])}">${esc(bank[n])}</button>`).join("")||
          '<span>Tap the tiles below in order</span>';
        tiles.forEach((b,i)=>{ b.disabled=placed.includes(i)||placed.length===parts.length; b.classList.toggle("la-used",placed.includes(i)); });
      };
      const take=i=>{placed.splice(i,1);refresh();};
      line.onclick=e=>{const b=e.target.closest("[data-remove]");if(b)take(+b.dataset.remove);};
      $("[data-undo]").onclick=()=>take(-1);
      $("[data-clear]").onclick=()=>{placed.length=0;refresh();};
      tiles.forEach((button,i)=>button.onclick=()=>{placed.push(i);refresh();});
      refresh();v.ready();
    }
  };
}
function bridge(c,shuffle){
  const bank=c.mode==="Grammar"?grammarSentences:c.mode==="Clarity"?claritySentences:[...grammarSentences,...claritySentences];
  const [answer,...others]=draw(c,bank,shuffle);
  const target=answer.replace(/\.$/,"").split(" ");
  const build=c.mode==="Reconstruction";
  return {
    title:build?"Span "+pad(c.index+1):c.mode==="Clarity"?"Clear the fog":"Repair the span",
    prompt:build?"Rebuild the reference sentence. Tap a placed word to return it.":c.mode==="Clarity"?"Pick the clearest complete revision.":"Which sentence is grammatical?",
    ...(build?assembly(target,shuffle):options(shuffle,answer,others)),
    explanation:answer,solution:answer,
    condition:c.mode,recap:c.mode+" · "+answer
  };
}
function express(c,shuffle){
  const turkish=c.mode.endsWith("Turkish"), source=turkish?1:0;
  const pair=draw(c,journeys,shuffle), parts=pair[1-source];
  const spare=spareCarriages[c.cardId][1-source];
  return { title:pair[source].join(" "), sourceLang:turkish?"en":"tr", prompt:"Build the "+(turkish?"Turkish":"English")+" sentence. Leave one spare carriage.",
    ...assembly(parts,shuffle,spare),solution:parts.join(" "),condition:c.mode };
}
function written(c,shuffle){
  const pair=draw(c,translations,shuffle),tr=c.mode.startsWith("Turkish");
  return {
    title:pair[tr?0:1],prompt:"Translate into "+(tr?"English":"Turkish"),
    input:"textarea", choices:["Review translation"], answer:null,
    review:"Reference translation: "+pair[tr?1:0]+" Other phrasings can also be valid.",
    selfRate:true,rubric:true,condition:c.mode
  };
}

function library(c,shuffle){
  const book=[...fieldNotes,...passages].find(p=>p[0]===c.opt?.topic)||fieldNotes[0];
  const page=c.index%5, [question,answer,...wrong]=book[3+page];
  const sentences=book[2].split(/(?<=[.!?])\s+/);
  const evidence=()=>c.memory.pin!=null?note("Pinned · "+sentences[c.memory.pin]):"";
  const trial={title:book[1],prompt:question,body:evidence(),question:comprehension[page],condition:book[0],
    ...options(shuffle,answer,wrong),solution:answer,recap:question};
  if(passages.includes(book))trial.word=glossary[passages.indexOf(book)][0];
  if(!page) {
    trial.prompt="Pin one line to keep when the book closes.";
    trial.body=`<div class="la-page">${sentences.map((s,i)=>`<button data-line="${i}" aria-pressed="false">${esc(s)}</button>`).join(" ")}</div>
      <button class="la-main" data-read>Close book &amp; answer</button>`;
    trial.setup=v=>{
      const start=performance.now();
      const lines=v.area.querySelectorAll("[data-line]");
      lines.forEach((b,i)=>b.onclick=()=>{
        c.memory.pin=c.memory.pin===i?null:i;
        lines.forEach((el,k)=>el.setAttribute("aria-pressed",String(k===c.memory.pin)));
      });
      v.area.querySelector("[data-read]").onclick=()=>{
        trial.readMs=performance.now()-start;
        trial.words=book[2].split(/\s+/).length;
        v.area.querySelector(".la-body").innerHTML=evidence();
        v.prompt(question);v.ready();
      };
    };
  }
  return trial;
}

function radio(c,shuffle){
  const book=draw(c,broadcasts,shuffle);
  const ghostType=comprehension.indexOf(c.opt?.ghost?.trials[c.index]?.question);
  const type=ghostType>=0 ? ghostType : (c.index+(c.memory.frequency??=Math.floor(Math.random()*5)))%5;
  const [question,answer,...wrong]=book[type+3];
  const trial={
    title:book[1],prompt:"Listen to the broadcast, then open the question.",
    body:`<div class="la-tuner"><button data-play>Play passage</button><button class="la-main" data-finish-listen>Open question</button></div>
      <details class="la-transcript" ${settings.transcript?"open":""}><summary>Transcript</summary><p>${esc(book[2])}</p></details>`,
    ...options(shuffle,answer,wrong),solution:answer,question:comprehension[type],recap:question,
    setup(v){
      const start=performance.now(), area=v.area, play=area.querySelector("[data-play]");
      const status=area.querySelector("[data-radio]");
      let attempts=0, closed=false;
      const update=text=>{
        if(closed||!v.alive())return;
        status.textContent=text;
        area.querySelector(".la-wave").classList.toggle("playing",text==="On air");
      };
      const fallback=()=>{
        if(closed||!v.alive())return;
        area.querySelector("details").open=true;
        update(!settings.volume||!settings.voice?"Voice muted · Transcript open":"Audio unavailable · Transcript open");
      };
      play.onclick=()=>{
        stopAudio();
        if(!settings.volume||!settings.voice){fallback();return;}
        attempts++; play.textContent="Replay";
        update("On air");
        speak(book[2],fallback,()=>update("Broadcast complete"));
      };
      area.querySelector("[data-finish-listen]").onclick=()=>{
        update("Signal received");
        closed=true; stopAudio();
        trial.listenMs=performance.now()-start;
        trial.plays=attempts;
        trial.transcript=area.querySelector("details").open;
        area.querySelector(".la-body").innerHTML="";
        v.prompt(question);v.ready();
      };
    }
  };
  return trial;
}
function paper(c,shuffle){
  if(c.mode!=="Paper Flight"){
    const cap=[100,50,100][c.index],last=c.index===2;
    return {
      title:draw(c,ideas,shuffle,0),
      body:c.memory.previous?caption("Your previous draft")+note(c.memory.previous):"",
      prompt:last?"Compress the idea into one sentence":"Explain the idea in up to "+cap+" words",
      choices:["Review draft"],input:"textarea",answer:null,maxWords:cap,oneSentence:last,
      onText:x=>c.memory.previous=x, condition:last?"One sentence":cap+" words",
      review:"Check that your draft keeps the main idea, the cause and any important limits."
    };
  }
  const story=draw(c,dispatches,shuffle,0);
  const n=c.index%3, answer=story[2+n*2], decoy=story[3+n*2];
  const source=n===0?story[1]:story[n*2];
  return {
    title:story[0],prompt:["Keep the finding. Which first cut is accurate?","Fold it again. Which version keeps the same meaning?","Final fold. Which headline can you defend?"][n],
    body:note(source), ...options(shuffle,answer,[decoy]),solution:answer,
    condition:["First cut","Short edit","Headline"][n], recap:source
  };
}
const moves=[
  ["Identify the observed premise.","This observation is the starting point."],
  ["Which claim is the conclusion?","The conclusion is what the evidence is meant to support."],
  ["What does this argument assume?","This unstated link makes the prediction plausible."],
  ["Find a counterexample to the reasoning.","This detail could prevent the expected result."],
  ["Which prediction goes beyond the evidence?","A possibility does not justify certainty."],
];
function gambit(c,shuffle){
  const [fact,reason,claim,link,counter]=draw(c,argumentsDeck,shuffle);
  const n=c.index%5, [prompt,why]=moves[n];
  const strong=claim.replace(" may "," will definitely ");
  const [answer,...wrong]=[
    [fact,claim,link],[claim,reason,fact],[link,claim,counter],[counter,link,reason],[strong,claim,link],
  ][n];
  const body=`<div class="la-case">${esc(fact)} ${esc(reason)} <em>${esc(claim)}</em></div>`;
  return {title:["Opening","Development","Middle game","Counterplay","Endgame"][Math.floor(c.index/2)],
    prompt,body,...options(shuffle,answer,wrong),solution:answer,why,
    question:prompt,recap:prompt+" · "+fact,condition:prompt};
}

export function reviewInterval(previous,correct,now=Date.now()){
  const days=correct?Math.min(365,Math.max(1,(previous?.days||0)*2)):0;
  return {days,due:now+(days?days*86400000:600000)};
}
function nursery(c,shuffle){
  const deck=read("vocabulary",{});
  if(!c.memory.reviewQueue){
    const pool=reviewPool(deck);
    c.memory.reviewQueue=[...pool.filter(([word])=>deck[word]),...shuffle(pool.filter(([word])=>!deck[word]))];
  }
  const w=c.memory.reviewQueue[c.index];
  const [word,synonym,def,,use,turkish]=w;
  if(c.mode!=="Glasshouse"){
    return {
      title:word,prompt:"Write the definition from memory.",input:"textarea",answer:null,
      choices:["Reveal definition"],condition:"Spaced recall",reviewWord:word,selfRate:true,
      body:'<button data-pronounce>Pronounce word</button>',
      setup(v){
        const b=v.area.querySelector("[data-pronounce]");
        b.onclick=()=>{
          if(!settings.volume||!settings.voice){b.textContent="Voice muted in Settings";return;}
          speak(word,()=>{if(b.isConnected)b.textContent="Audio unavailable";});
        };
        v.ready();
      },
      review:def+". Example: "+use+" Synonym: "+synonym+". Turkish: "+turkish+"."
    };
  }
  const rest=shuffle(words.filter(x=>x[0]!==word && x[1]!==word && x[0]!==synonym && x[1]!==synonym && x[5]!==turkish));
  const candidates=rest.filter(x=>Math.abs(x[0].length-word.length)<=2);
  const sentence=use.replace(new RegExp(word,"i"),"____");
  const gap=`<div class="la-cloze">${esc(sentence).replace("____","<b>_____</b>")}</div>`;
  return {
    title:deck[word]?"Return to bloom":"New seed",condition:"Context recall",word,
    prompt:"Which word fits both the meaning and the sentence?",
    body:gap+note(def), ...options(shuffle,word,(candidates.length>=3?candidates:rest).slice(0,c.level>=3?3:2).map(x=>x[0])),
    solution:word+" · "+turkish,why:use,recap:sentence,
    schedule:true
  };
}

const stations={30:constellation,31:broadcast,33:library,34:bridge,35:(c,shuffle)=>c.mode.startsWith("Express")?express(c,shuffle):written(c,shuffle),
  36:radio,37:paper,38:gambit,39:nursery};
export function languageTrial(c,shuffle){
  const trial=stations[c.id](c,shuffle);
  // Keep the instruction beside the active control, above the tiles or text.
  if(trial.untimed || trial.body?.includes("data-read") || c.id===36){
    const setup=trial.setup;
    trial.setup=v=>{
      const prompt=v.area.querySelector("#prompt");
      v.area.querySelector(".la-body").before(prompt);
      setup(v);
    };
  }
  trial.cardId=c.cardId;
  trial.stim=scene(c,trial)+'<div class="la-body">'+(trial.body||"")+'</div>';
  if(trial.answer===null)return trial;
  trial.manualContinue=!trial.quick;
  trial.feedbackMs=1200;
  trial.reveal=(stim,record)=>{
    const ok=record.correct;
    if(!ok)trial.manualContinue=true;
    const score=(c.hits||0)+Number(ok);
    stim.querySelector(".la-gauge").innerHTML=instrument(c,true,ok);
    stim.querySelector(".la-scene").classList.add(ok?"success":"miss");
    if(c.id===37 && c.index===2)stim.querySelector(".la-scene").classList.add("unfold");
    const correction=trial.solution || trial.choices[trial.answer];
    const extra=trial.why || (c.id===35 ? trial.title : "");
    stim.querySelector(".la-body").innerHTML=`<div class="la-solution">${!ok&&record.choice?caption("Your answer · "+record.choice):""}<strong>${esc(correction)}</strong>${extra?note(extra):""}${trial.schedule&&!c.practice?note(ok?"Next review in "+record.reviewDays+" day"+(record.reviewDays===1?"":"s")+".":"Due again in 10 minutes."):""}</div>`;
    if(c.id===38 && c.index===9)return score>5?"Checkmate · Ivory wins":score===5?"Draw · Five each":"Onyx wins · "+(10-score)+" to "+score;
    if(!ok)return record.choice==="Time expired"?"Time expired":"Review the answer";
    return ({30:"Star lit",33:"Evidence secured",34:"Span complete",35:"Ticket punched",36:"Signal decoded",37:c.index===2?"Cleared for flight":"Fold complete",38:"Ivory takes the move",39:"New bloom"})[c.id];
  };
  return trial;
}
