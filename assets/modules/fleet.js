import { adventure } from "./frontier-state.js";
import { dayKey,read } from "./data.js";

export const bosses=[
  {name:"Wisp",power:"Phase cloak",goal:4,rule:"Chain four correct decisions to break the cloak.",quote:"Catch me between blinks.",color:"#89f4f7"},
  {name:"Mirage",power:"Twin shields",goal:3,rule:"Win three pairs. Both decisions in a pair must be correct.",quote:"One reflection always lies.",color:"#edacff"},
  {name:"Overlord",power:"Regeneration",goal:6,rule:"Reach six armour hits. Every miss repairs one plate.",quote:"Every mistake rebuilds me.",color:"#ff9188"},
  {name:"Sovereign",power:"Solar crown",color:"#ffda86",quote:"Three sentries guard my throne."}
];
export const ships=[
  {name:"Kestrel",title:"Scout",color:"#ffc18a"},
  {name:"Manta",title:"Interceptor",color:"#82f8ed"},
  {name:"Spectre",title:"Star racer",color:"#dfb1ff"},
  {name:"Phoenix",title:"Legendary",color:"#ffdb7e"},
  {name:"Tempest",title:"Legendary",color:"#68f5ef"},
  {name:"Solstice",title:"Legendary",color:"#ffb287"}
];
export const engines=[
  {name:"Plasma",color:"#7de4ff"},
  {name:"Aurora",color:"#56ffc1"},
  {name:"Pulse",color:"#ed8bff"},
  {name:"Solar flare",color:"#ffb545"}
];
export const journey=[
  {id:16,name:"Break orbit",story:"Velocity City is sealing its airspace. Launch through the last open gate.",win:"You cleared the skyway. A distress beacon just lit up in the forest."},
  {id:6,name:"Trace the beacon",story:"Search the alien canopy for the signal marking a hidden exit.",win:"Exit coordinates recovered. Three sentries are closing in."},
  {id:4,name:"Hold the line",story:"Protect the navigation relay while the evacuation ships pass through.",win:"The convoy made it to the dock. Clear the final shipment."},
  {id:19,name:"Clear the dock",story:"Check the freighter codes before the last ship crosses the perimeter.",win:"The convoy is clear. Velocity City fades into the stars."}
];
export const stageIndex=n=>n<4?0:n<7?1:2;
export function waveStats(trials,index=0){
  let blocked=0,right=0,hits=0,chain=0;
  const goal=bosses[index].goal;
  trials.forEach((t,i)=>{
    if(t.correct){
      right++;
      if(t.target===false)blocked++;
    }
    chain=t.correct?chain+1:0;
    if(index===0)hits=Math.max(hits,chain);
    if(index===1&&i%2===1&&chain>=2)hits++;
    if(index===2&&hits<goal)hits=Math.max(0,hits+(t.correct?1:-1));
  });
  const clear=trials.length===8 && blocked>=2 && right>=6;
  return {blocked,right,clear,hits:Math.min(hits,goal),broken:hits>=goal,elite:clear&&hits>=goal};
}

const P=globalThis.NeuroforgeProgress;
const weekLength=7*86400000;
export function sovereign(day=dayKey()){
  const index=Math.floor((Date.parse(day+"T00:00:00Z")-Date.UTC(1970,0,5))/weekLength);
  const monday=Date.UTC(1970,0,5)+index*weekLength;
  const rotation=[
    ["Solar eclipse","Reach 22 correct decisions.","hits",22,t=>t.filter(x=>x.correct).length],
    ["Mirror storm","Break at least two special defences.","elite crests",2,(t,w)=>w.filter(b=>b.elite).length],
    ["Supernova","Build a streak of eight correct decisions.","chain",8,t=>P.chain(t).best]
  ];
  const [title,rule,unit,goal,measure]=rotation[((index%3)+3)%3];
  return {week:new Date(monday).toISOString().slice(0,10),title,rule,unit,goal,measure};
}
export function defence(trials,day){
  const waves=[0,1,2].map(i=>waveStats(trials.slice(i*8,i*8+8),i));
  const contract=sovereign(day);
  const score=contract.measure(trials,waves);
  const crown=trials.length===24 && waves.every(w=>w.clear) && score>=contract.goal;
  return {waves,crown,contract,score};
}

// Walk the same deduplicated chronological training log that grants XP.
// A run advances at most one chapter. Visits to history never write progress.
export function fleet(player,today=dayKey(),cups=adventure(read,'circuit').cups){
  const trophies=[0,0,0],elite=[0,0,0],weeks=new Set(),days=new Set(),events=new Map();
  let stage=0,laps=0,clean=0,seals=0;
  const contract=sovereign(today);
  for(const s of player.runs){
    if(!s.completed || ![4,6,16,19].includes(s.game))continue;
    const savedDay=P.sessionDay(s);
    const day=Number.isFinite(Date.parse(savedDay))?savedDay:dayKey(new Date(s.date));
    const event={rewards:[]};
    if(s.game===4&&s.trials.length===24){
      const {waves,crown,contract:at,score}=defence(s.trials,day);
      const count=trophies.filter(Boolean).length;
      waves.forEach((w,i)=>{
        if(w.clear&&++trophies[i]===1){
          event.art??=i;
          event.rewards.push(bosses[i].name+" trophy");
        }
        if(w.elite&&++elite[i]===1){
          event.art??=i;
          event.rewards.push(bosses[i].name+" elite crest");
        }
      });
      if(count<2&&trophies.filter(Boolean).length>=2)event.rewards.push("Pulse trail");
      if(crown&&!weeks.has(at.week)){
        event.art=3;
        event.rewards.unshift("Sovereign crown");
        if(!weeks.size)event.rewards.push("Solar flare trail");
        weeks.add(at.week);
      }
      event.crown=crown;
      event.score=score;
      event.contract=at;
    }
    if(s.game===16 && s.trials.length===10){
      const hits=[0,0,0];
      s.trials.forEach((t,i)=>{if(t.correct&&Number.isFinite(t.rt))hits[stageIndex(i)]++;});
      const before=clean;
      clean+=hits.reduce((a,b)=>a+b,0);
      if(before<10&&clean>=10)event.rewards.push("Aurora trail");
      if(hits.every(n=>n>=2)){
        const earned=seals>=3&&days.size>=2;
        days.add(day);
        if(++seals===1)event.rewards.unshift("Manta ship");
        if(!earned&&seals>=3&&days.size>=2)event.rewards.push("Spectre ship");
      }
    }
    if(s.game===journey[stage].id && s.trials.length===(s.game===4?24:10)){
      event.chapter=stage++;
      if(stage===journey.length){
        stage=0;
        if(++laps===1)event.rewards.push("Phoenix ship");
      }
    }
    if(event.rewards.length){
      if(s.game===16)event.art=seals>=3&&days.size>=2?6:seals?5:4;
      if(s.game===19)event.art=7;
    }
    events.set(s.id,event);
  }
  return {trophies,elite,contract,weeks,days,events,stage,laps,seals,clean,
    ships:[true,!!seals,seals>=3&&days.size>=2,!!laps,cups>=3,cups>=5],
    engines:[true,clean>=10,trophies.filter(Boolean).length>=2,!!weeks.size]};
}
export function loadout(state,prefs){
  const pick=(items,key)=>Number.isInteger(key)&&items[key]?key:0;
  return {ship:pick(state.ships,prefs.ship),engine:pick(state.engines,prefs.engine)};
}
export function insignia(index){
  return `<i class="fx-sprite ft-icon" aria-hidden="true" style="--col:${(index%4)*100/3}%;--row:${index>=4?100:0}%"></i>`;
}
export function sprite(id){
  if(id>=8)return insignia(id-3);
  return `<i class="fx-sprite" aria-hidden="true" style="--col:${(id%4)*100/3}%;--row:${id>=4?100:0}%"></i>`;
}
export function vessel(ship,engine,kind=""){
  const i=ships[ship]&&Number.isInteger(ship)?ship:0;
  const color=(Number.isInteger(engine)&&engines[engine]||engines[0]).color;
  return `<span class="fx-vessel ${kind}" data-ship="${i}" style="--exhaust:${color}" aria-hidden="true"><i class="fx-trail"></i>${sprite(i+4)}</span>`;
}
export function bossBoard(index,log,state,prior,day) {
  const b=bosses[index],w=waveStats(log,index);
  const end=log.length===8;
  const entering=log.length===0&&state==="standby";
  const final=index===2 && prior.slice(0,2).every((t,i)=>waveStats(t,i).clear);
  const status=end?(w.elite?"Elite crest secured":w.clear?"Boss stopped":"Boss escaped"):w.broken?"Special defence down · Hold both locks":
    ["Break cloak · 4 in a row","Pierce shields · 3 perfect pairs","6 armour hits · Miss repairs 1"][index];
  let banner=status;
  if(final){
    const all=prior.flat();
    const {score,crown,contract}=defence(all,day);
    const task=count(score,contract.goal)+" "+contract.unit;
    banner=sprite(3)+" Sovereign · "+(end?(crown?"Crown secured":"Escaped"):task+" · Stop Overlord");
  }
  const caption=end?(w.elite?"Elite crest":w.clear?"Stopped":"Escaped"):w.broken?"Defence broken":b.power+" "+w.hits+"/"+b.goal;
  return `<div class="nf-boss wave-${index}${entering?" fx-enter":""}${end&&w.clear?" fx-defeat":""}" style="--hue:${b.color}">
    <span class="fx-face">${sprite(index)}</span><div><strong>${b.name}</strong><small>${caption}</small></div>
    <div><small>Hits ${Math.min(6,w.right)}/6 <span>Locks ${w.blocked}/2</span></small><div class="nf-armor">${Array.from({length:6},(_,i)=>'<i class="'+(i<w.right?"lit":"")+'"></i>').join("")}</div></div>
    </div><div class="fx-skill${final?" fx-final":""}">${banner}</div>`;
}
function count(n,goal){return Math.min(n,goal)+"/"+goal;}
