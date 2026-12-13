import { investigate,chapters,endings } from "./frontier-state.js";
import { bindChoiceControls } from "./choice-controls.js";
import { stamp } from "./pilot.js";
import { icon } from "./icons.js";
import { games } from "./data.js";

const files=[
  {
    lead:"Harbour tape",name:"Orion",other:"Vega",place:"Pier Nine",job:"dockmaster",
    note:"“Berth nine is vacant. Retrieve the ledger before the tide recedes.”",
    words:[["vacant","empty","claimed"],["retrieve","recover","destroy"],["recede","withdraw","surge"]],
    trail:["Anchor","Mooring","Berth"],decoys:["Gavel","Orbit","Shuttle"],
    witness:"Orion says the only night ferry left at eight, so he could not have reached the pier at nine.",
    challenge:"Which assumption does Orion need?",
    claims:["The ferry was the only way there.","The tide rose at eight.","Mara missed the ferry."],
    record:"At 20:54 Orion signed for a private launch. His voice is on the pier recorder at nine.",
    proof:"Orion’s voice at the pier",wrong:"The public ferry timetable",
    last:"The dockmaster admits to hiding a shipment of stolen manuscripts. Mara follows its return voyage home."
  },
  {
    lead:"Observatory tape",name:"Vega",other:"Orion",place:"Dome Six",job:"astronomer",
    note:"“A faint pulse. Conceal the lens until the sky is clear of interference.”",
    words:[["faint","weak","loud"],["conceal","hide","reveal"],["interference","disruption","clarity"]],
    trail:["Lens","Telescope","Observatory"],decoys:["Harbour","Tide","Ledger"],
    witness:"Vega says the telescope was idle at nine. She claims this proves she was elsewhere.",
    challenge:"What must be true for her conclusion to follow?",
    claims:["Every visitor would use the telescope.","The sky was cloudy.","Mara forgot the entry code."],
    record:"At nine the instrument was idle. A separate camera caught Vega hiding a reel behind it.",
    proof:"The independent camera frame",wrong:"The telescope activity log",
    last:"The astronomer releases the reel. Mara had caught the director selling observatory data to the highest bidder."
  }
];
const sources=[32,29,30,38,32];
const exhibits=["A cut cable","Decoded tape","Location","Alibi","Verdict"];
const shuffle=items=>{
  const deck=items.slice();
  for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
  return deck;
};
export function evidence(s){
  const f=files[s.lead-1];
  return [
    "A clean cut silenced Mara’s radio. A backup tape survived.",
    f?.note, f?.place, f?.record, endings[s.ending-1]
  ].slice(0,s.step);
}
export function detective({root,state:s,save,show,next,meter,sound}){
  const chapter=()=>Math.min(s.step,4);
  const visual=()=>`style="--case:url(./${["night-newsroom","reactor-chamber","worlds/station","worlds/archive","universe/scenario-5"][chapter()]}.webp)"`;
  const archive=()=>`<div class="ft-evidence">${endings.map((e,i)=>`<span>${s.archive&(1<<i)?"✓ "+e:"Ending 0"+(i+1)}</span>`).join("")}</div>`;
  function notebook(){
    if(!s.step)return "";
    return `<details class="ft-notes"><summary>${icon("book",16)} Evidence folder · ${s.step} / 5</summary>
      ${evidence(s).map((item,i)=>`<div><b>0${i+1} · ${exhibits[i]}</b><p>${item}</p></div>`).join("")}</details>`;
  }
  function cover(){
    if(s.step===5)return conclusion();
    const f=files[s.lead-1];
    show(`<section class="ft-stage ft-case" ${visual()}><small>The Infinite Archive · Case 01</small>
      <h1>The Last<br>Transmission</h1><p>Five chapters · Three endings</p></section>
      <section class="ft-brief"><small>${games[sources[s.step]-1].name} · Chapter ${s.step+1}/5</small>
      <h2>${chapters[s.step]}</h2>${meter(5,s.step)}
      <p>${f?f.lead+" selected. Follow the evidence before the morning edition goes to press.":"Reporter Mara Vale vanished during her last broadcast. Recover her tapes, test the alibis and decide what goes to print."}</p>
      ${next(s.step?"Continue investigation":"Open the case")}${notebook()}${s.archive?archive():""}</section>`,play);
  }
  function stage(caption,text,content,action,scene=""){
    const signal=show(`<section class="ft-casebar" ${visual()}><small>0${s.step+1} / 05 · ${games[sources[s.step]-1].name}</small>
      <h1>${chapters[s.step]}</h1></section>
      <section class="ft-brief ft-dossier ${scene}">
        <small>${caption}</small><blockquote>${text}</blockquote>${content}
        <p class="ft-hint" role="status"></p>${notebook()}</section>`,action);
    const buttons=[...root.querySelectorAll("[data-option]")];
    if(buttons.length===2)bindChoiceControls(root,buttons,()=>!signal.aborted,signal);
  }
  const choices=items=>`<div id="responses" class="ft-options">${items.map(([text,id])=>`<button data-option data-op="${id}">${text}</button>`).join("")}</div>`;
  function clue(message,choice=0){
    sound(true);
    const n=s.step;
    save(investigate(s,choice));
    if(s.step===5)return conclusion();
    show(`<section class="ft-stage ft-case" ${visual()}><small>Evidence filed · 0${n+1}</small>
      <h1>${exhibits[n]}</h1><p>${message}</p></section>
      <section class="ft-brief"><small>Next · ${games[sources[s.step]-1].name}</small>
      <h2>${chapters[s.step]}</h2>${meter(5,s.step)}${next("Continue")}${notebook()}</section>`,play);
  }
  function miss(item,message){
    sound(false);item.disabled=true;
    root.querySelector(".ft-hint").textContent=message;
    root.querySelector("[data-option]:not(:disabled)")?.focus({preventScroll:true});
  }
  function question(title,story,options,hint,complete){
    stage(title,story,choices(shuffle(options.map((o,i)=>[o,i]))),(id,item)=>{
      if(id==="0"){sound(true);complete();}
      else miss(item,hint);
    });
  }
  function play(){
    const f=files[s.lead-1];
    if(!s.step){
      return question("Context Decoder · Read between the lines",
        "“The storm passed an hour ago. The transmitter has power. The cable ends are perfectly smooth.” What most likely stopped the broadcast?",
        ["Someone cut the cable.","The storm broke the wire.","The battery ran out."],
        "The power is on. Look at the ends of the cable.",
        ()=>stage("Choose a lead · This changes the case","Two backup tapes spin in the dark. There is enough power to restore one. Which do you follow?",
          choices(files.map((v,i)=>[v.lead,i+1])),id=>clue(files[id-1].lead+" recovered. Its transcript is scrambled.",Number(id))));
    }
    if(s.step===1){
      function fuse(i){
        const [word,same,opposite]=f.words[i];
        const positive=i!==1;
        const options=positive?[same,opposite]:[opposite,same];
        stage("Reactor · Fuse "+(i+1)+" of 3",`Link <em>${word}</em> to its ${positive?"closest meaning":"opposite"}.`,
          `<div class="ft-core">${word}</div>${meter(3,i)}${choices(shuffle(options.map((v,j)=>[v,j])))}`,(id,item)=>{
            if(id!=="0"){miss(item,positive?"Try a word with the same sense.":"Invert the meaning this time.");return;}
            if(i===2)return clue(f.note);
            sound(true);fuse(i+1);
          },"ft-fusion");
      }
      return fuse(0);
    }
    if(s.step===2){
      const words=shuffle([...f.trail,...f.decoys]);
      const chain=[];
      stage("Semantic Constellation · Select three stars",f.note+" Connect the three words from the same world as the recording.",
        `<div class="ft-web">${words.map((word,i)=>`<button data-op="${i}">${word}</button>`).join("")}</div>
        <div class="ft-found">No links yet</div>`,(id,item)=>{
          const word=words[Number(id)];
          if(!f.trail.includes(word))return miss(item,"That star belongs to a different lead.");
          sound(true);item.setAttribute("aria-pressed","true");item.disabled=true;chain.push(word);
          root.querySelector(".ft-found").textContent=chain.join(" → ");
          root.querySelector(".ft-hint").textContent="";
          if(chain.length===3)clue("Signal traced to "+f.place+". The "+f.job+" was questioned.");
        },"ft-stars");
      return;
    }
    if(s.step===3){
      return question("Argument Architect · "+f.place,f.witness+" "+f.challenge,f.claims,
        "Look for the missing link between the observation and the conclusion.",()=>clue(f.record));
    }
    stage("Context Decoder · Final verdict",f.record+" Whose alibi collapsed on the night of the broadcast?",
      choices(shuffle([[f.name,"guilty"],[f.other,"innocent"]])),op=>{
        if(op==="innocent")return clue("",1);
        stage("Verify your source","The editor needs evidence that places "+f.name+" at "+f.place+". Which do you present?",
          choices(shuffle([[f.proof,"proof"],[f.wrong,"rumour"]])),answer=>{
            if(answer!=="proof")return clue("",1);
            stage("Choose the ending","A call comes through. It’s Mara. “I’m safe. Run it tonight, or seal the evidence until I get home.”",
              choices([["Protect the source",2],["Go to print",3]]),id=>clue("",Number(id)));
          });
      });
  }
  function conclusion(){
    const f=files[s.lead-1],solved=s.ending!==1;
    const lines=["The evidence did not support your accusation. The editor pulls the story. Mara’s tape still names a place to investigate.",
      "You seal the file. Mara slips back into the city and testifies in private. "+f.last,
      "Your story makes the morning edition. "+f.last];
    show(`<section class="ft-stage ft-case ft-ending" ${visual()}>
      <small>${solved?"Archive detective · Badge earned":"Unresolved · Try another lead"}</small>
      ${solved?'<div class="ft-medal">'+stamp("stars","#ffda87")+'</div>':""}<h1>${endings[s.ending-1]}</h1></section>
      <section class="ft-brief"><small>${f.lead} · Ending 0${s.ending}</small><p>${lines[s.ending-1]}</p>
      ${archive()}${notebook()}${next("Reopen the case")}<a href="#/profile" class="ft-quiet">View trophies →</a></section>`,()=>{
        save(investigate(s));cover();
      });
  }
  cover();
}
