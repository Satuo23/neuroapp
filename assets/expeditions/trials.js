import { settings } from "../modules/data.js";
import { sectorIndex, waveStats } from "../modules/campaign.js";
import { firewallCue, seal } from "../modules/game-art.js";
import { tone } from "../modules/sound.js";

// Each sector grants one collectible. Count only the settled trials of this block.
function collect(memory,index,correct){
  const counts=memory.collections??=[0,0,0];
  return correct && ++counts[sectorIndex(index)]===3;
}

const disc=`<svg viewBox="-150 -150 300 300" class="ex-dial" aria-hidden="true">
  <defs><linearGradient id="ex-gold" x1="0" y1="0" x2="0.4" y2="1">
    <stop stop-color="#fffee3"/><stop offset=".28" stop-color="#c88d47"/>
    <stop offset=".46" stop-color="#ffdd93"/><stop offset=".8" stop-color="#a35e23"/><stop offset="1" stop-color="#fff2ae"/>
  </linearGradient></defs>
  <g stroke="url(#ex-gold)" fill="none">
    <circle r="136" opacity=".7"/><circle r="122" stroke-width="10" pathLength="360" stroke-dasharray=".6 2.4"/>
    <circle r="113" stroke-width="2"/><circle r="109" stroke-width="4" pathLength="360" stroke-dasharray="38 7"/>
    <circle r="100" stroke-width="2" fill="#050a1d" fill-opacity=".94"/>
    ${Array.from({length:8},(_,i)=>`<g transform="rotate(${i*45})">
      <path d="M0-148 10-135 0-112-10-135Z" fill="#141327" stroke-width="2"/>
      <path d="M0-140 4-134 0-125-4-134Z" fill="#fff4cb"/><circle cy="-100" r="3" fill="#ffe7ad"/>
    </g>`).join("")}
  </g>
</svg>`;
export function quantumTrial({index,level,memory,practice},{syms,shuffle,ri}){
  const k=Math.min(syms.length,[2,4,6][index%3]+Math.floor((level-1)/2));
  const choices=shuffle(syms).slice(0,k);
  const answer=ri(0,k-1);
  return {
    prompt:"Match the central symbol", choices, answer, condition:k+" alternatives",
    stim:`<div class="ex-orbit">${disc}${seal(choices[answer])}<i></i></div>`,
    reveal(stim,record){
      const target=stim.querySelector(".cipher-seal").getAttribute("aria-label");
      if(!record.correct) return "Match the "+target.toLowerCase()+" · Tile "+(answer+1);
      const won=collect(memory,index,true);
      return (won&&!practice?"Star lit":"Aligned")+" · "+record.rt+" ms";
    }
  };
}

const shapes=[
  ["diamond","M12 2 21 12 12 22 3 12Z"],
  ["ring","M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"],
  ["delta","M12 3 23 21 12 17 1 21Z"],
  ["cross","M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z"],
  ["hexagon","M7 3h10l5 9-5 9H7l-5-9Z"],
  ["twin chevron","m3 10 9-7 9 7M3 20l9-7 9 7"],
  ["split ring","M8 4a9 9 0 0 0 0 16m8 0a9 9 0 0 0 0-16M12 8v8"]
];
const colours=[["cyan","#71f8ff","C"],["amber","#ffd270","A"],["violet","#d9a5ff","V"]];
function glyph(s,h){
  return `<span class="ex-glyph" style="color:${colours[h][1]}">
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${shapes[s][1]}"/></svg>
    ${settings.colours?`<sup>${colours[h][2]}</sup>`:""}</span>`;
}
export function hunterTrial({mode,index,level,memory,practice},{shuffle,ri,coin}){
  const zone=practice?0:sectorIndex(index);
  // Cycle signatures, keeping the same distractor range at each difficulty and in replays.
  const base=(level-1+zone*2)%shapes.length;
  const shape=(base+index)%shapes.length, hue=(base+zone+index)%colours.length;
  const [cols,rows]=[[4,3],[4,4],[5,4],[5,5],[6,5],[6,6],[7,6]][level-1];
  const size=cols*rows;
  const exists=memory.ghostSignals?.[index]??coin();
  const hit=exists?ri(0,size-1):-1;
  const contacts=shuffle(Array.from({length:size},(_,i)=>{
    const near=mode==="Conjunction search" && i!==hit && i%2===0;
    const s=i===hit||near ? shape : (shape+1+ri(0,Math.min(5,base)))%shapes.length;
    const h=near ? (hue+1+ri(0,1))%colours.length : hue;
    return {s,h,match:i===hit};
  }));
  const name=colours[hue][0]+" "+shapes[shape][0];
  return {
    prompt:"Is this exact signal present?",choices:["Present","Absent"],answer:exists?0:1,
    target:exists,condition:mode,size:size+" items",recap:"Look for a "+name,
    stim:`<div class="ex-scope" style="--cols:${cols};--rows:${rows}">
      <div class="ex-signature">${glyph(shape,hue)}<span><small>Find this signal</small><b>${name}</b></span>
        <small>${size} contacts</small></div>
      <div class="ex-radar">${contacts.map(({s,h})=>`<span class="ex-contact">${glyph(s,h)}</span>`).join("")}</div>
    </div>`,
    reveal(stim,record){
      const won=collect(memory,index,record.correct);
      const radar=stim.querySelector(".ex-radar");
      radar.dataset.scan=exists?"found":"clear";
      if(exists)radar.children[contacts.findIndex(o=>o.match)].classList.add("ex-found");
      if(!record.correct)return exists?"Missed signal · See the marker":"False alarm · No exact match";
      if(won&&!practice)return "Specimen secured · "+record.rt+" ms";
      return (exists?"Signal located":"Field clear")+" · "+record.rt+" ms";
    }
  };
}

function packet(type){
  const path={
    open:"M24 3 45 24 24 45 3 24Z",
    locked:"M6 6H42V42H6ZM14 14 34 34M34 14 14 34",
    audio:"M6 21V27M15 12V36M24 5V43M33 12V36M42 21V27"
  }[type];
  return `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${path}"/></svg>`;
}

export function firewallTrial({index,level,mode,memory,practice},{shuffle,ri}){
  const audio=mode==="Auditory";
  const wave=Math.floor(index/8);
  // Keep both traps fixed across pauses. The audio channel never encodes pitch in the tile.
  const waves=memory.firewallWaves??=[];
  const packets=waves[wave]??=shuffle([true,true,true,true,true,true,false,false]);
  const go=practice ? index===0 : packets[index%8];
  const duration=practice ? 3000 : Math.max(560,1510-(level-1)*123-wave*100);
  const lanes=practice?1:wave+1;
  const lane=ri(0,lanes-1);
  const kind=audio?"audio":go?"open":"locked";
  const log=(memory.bossLog??=[[],[],[]])[wave];
  let earned=0;
  const instruction=go?"Tap Route packet or press Space.":"Wait. The firewall blocks this packet.";
  const cues=audio?"High tone → Route · Low tone → Wait":"Diamond → Route · Crossed square → Wait";
  return {
    prompt:cues,showControlsBeforeSignal:true,choices:["Route packet"],
    answer:go?0:-1,auto:duration,target:go,condition:go?"Go signal":"Withhold",feedbackMs:640,
    stim:`<div class="ex-defence" data-phase="standby" style="--flight:${duration}ms;--lanes:${lanes}">
      <div class="ex-rails">${Array.from({length:lanes},()=>'<div class="ex-lane"><i></i></div>').join("")}</div>
      <div class="ex-barrier"></div>
      <div class="ex-legend">
        <span>${packet(audio?"audio":"open")}${audio?"High":"Open"} <b>Route</b></span>
        <span>${packet(audio?"audio":"locked")}${audio?"Low":"Locked"} <b>Wait</b></span>
      </div></div>`,
    setup(view){
      const board=view.area.querySelector(".ex-defence");
      view.prompt("Scanning for packets");
      view.later(ri(230,580),()=>{
        board.dataset.phase="incoming";
        board.querySelectorAll(".ex-lane")[lane].insertAdjacentHTML("beforeend",`<div class="ex-packet" data-packet="${kind}">${packet(kind)}</div>`);
        view.prompt(practice?instruction:audio?"Listen for the pitch":go?"Open packet":"Locked packet");
        if(audio)tone(go?firewallCue.high:firewallCue.low,.22);
        view.ready();
      });
    },
    onAnswer(correct){
      log.push({target:go,correct});
      const chain=memory.firewallCombo=correct?(memory.firewallCombo||0)+1:0;
      earned=correct?100+Math.min(50,(chain-1)*10):0;
      memory.firewallScore=(memory.firewallScore||0)+earned;
    },
    reveal(stim,rec){
      const result=go?(rec.correct?"Packet routed":"Open packet missed"):(rec.correct?"Lock blocked":"Lock breached");
      rec.note=result;
      const board=stim.querySelector(".ex-defence");
      board.dataset.phase=rec.correct?(go?"routed":"blocked"):"breach";
      if(!practice && log.length===8){
        const w=waveStats(log,wave);
        const title=w.elite?"Elite crest":w.clear?"Boss stopped":"Boss escaped";
        stim.dataset.verdict=title;
        return w.clear?title+" · +"+earned+" pts":"Boss escaped · Need 6 hits and both locks";
      }
      return practice?result+" · "+(go?"Route open packets":"Wait on locks"):result+(earned?" · +"+earned+" pts":"");
    }
  };
}
