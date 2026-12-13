import { games } from "./data.js";
import { compareRace } from "./races.js";

const progress = globalThis.NeuroforgeProgress;
export const xpStep = 200;
export const tiers = ["Unranked","Bronze","Silver","Gold","Platinum","Diamond"];
export const styles = [
  {id:"classic",name:"Original",level:1,description:"Each game’s signature colours"},
  {id:"tide",name:"Polar tide",level:2,description:"Turquoise glass and aurora ribbons"},
  {id:"ember",name:"Solar flare",level:4,description:"Burnished gold and a rising sun"},
  {id:"quasar",name:"Quasar",level:7,description:"Violet starlight and diamond facets"},
];
export const missions = [
  {key:"runs",goal:5,name:"Five flights",detail:"Finish 5 sessions",icon:"rocket",game:16},
  {key:"games",goal:3,name:"Explore the arcade",detail:"Play 3 different games",icon:"orbit",game:29},
  {key:"days",goal:3,name:"Return to orbit",detail:"Train on 3 different days",icon:"sun",game:2},
];
export const badges = [
  {key:"runs",goal:1,name:"First flight",icon:"rocket",detail:"Finish a session",metal:"#82f4eb"},
  {key:"games",goal:5,name:"Pathfinder",icon:"orbit",detail:"Play 5 different games",metal:"#94baff"},
  {key:"chain",goal:10,name:"Unbroken",icon:"bolt",detail:"Get 10 in a row in one run",metal:"#f7d57d"},
  {key:"wins",goal:1,name:"Ghost hunter",icon:"ghost",detail:"Win a ghost race",metal:"#c7a6ff"},
  {key:"streak",goal:7,name:"Seven suns",icon:"sun",detail:"Train 7 days in a row",metal:"#ffb183"},
  {key:"labs",goal:5,name:"Star chart",icon:"stars",detail:"Visit all 5 labs in training",metal:"#80defa"},
  {key:"gold",goal:3,name:"Triple crown",icon:"crown",detail:"Go Gold in 3 games",metal:"#ffda81"},
  {key:"diamond",goal:1,name:"Supernova",icon:"gem",detail:"Earn Diamond mastery",metal:"#e3bcff"},
];

export function rank(level) {
  const names = ["Cadet","Pilot","Navigator","Commander","Admiral","Star captain"];
  return names[Math.min(names.length-1, Math.floor((level-1)/3))];
}
export function levelFor(xp) { return Math.floor(xp/xpStep)+1; }
export function styleFor(preference,level) {
  return styles.find(s=>s.id===preference && s.level<=level) || styles[0];
}

const dayMillis = 86400000;
function monday(key) {
  const date = new Date(key+"T00:00:00Z");
  date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
  return date.toISOString().slice(0,10);
}
function emptyWeek() {return {runs:0, games:new Set(), days:new Set()};}
function counts(week) {return {runs:week.runs,games:week.games.size,days:week.days.size};}

export function nextMastery(record) {
  if (!record) return "Finish a session to start";
  if (record.best===null) return record.days.size+" training day"+(record.days.size===1?"":"s");
  if (record.tier<3) return tiers[record.tier+1]+" at "+[70,85,95][record.tier]+"%";
  if (record.tier===3) return "Platinum · "+record.golds+"/3 Gold runs";
  if (record.tier===4) return "Diamond · "+Math.min(5,record.golds)+"/5 Gold runs on "+Math.min(3,record.goldDays.size)+"/3 days";
  return "Highest tier reached";
}

function train(record, day, grade) {
  record.runs++;
  record.days.add(day);
  if (grade==null) return;
  record.best=Math.max(record.best??0,grade);
  if (grade>=95) {
    record.golds++;
    record.goldDays.add(day);
  }
  record.tier=record.golds>=5 && record.goldDays.size>=3 ? 5 :
    record.golds>=3 ? 4 : record.best>=95 ? 3 : record.best>=85 ? 2 : record.best>=70 ? 1 : 0;
}

// Derive rewards from the saved sessions, in stable order. Viewing a result, syncing,
// reloading or importing an existing session can never grant a second reward.
export function career(history, now=new Date()) {
  const all=new Map(history.filter(s=>s && typeof s.id==="string" && s.id && Number.isInteger(s.game) && games[s.game-1] &&
    !s.assessment && s.completed!==false && !s.practice && Array.isArray(s.trials) && s.trials.length &&
    Number.isFinite(Date.parse(s.date))).map(s=>[s.id,s]));
  const runs=[...all.values()].sort((a,b)=>Date.parse(a.date)-Date.parse(b.date) || a.id.localeCompare(b.id));
  const gamesPlayed=new Map(), awards=new Map(), earned=new Map(), weeks=new Map();
  const days=new Set(), labs=new Set(), races=[], streakEnds=new Map();
  const totals={runs:0,games:0,chain:0,wins:0,streak:0,labs:0,gold:0,diamond:0};
  let xp=0;
  for (const s of runs) {
    const key=progress.sessionDay(s);
    const day=Number.isFinite(Date.parse(key))?key:progress.dayKey(new Date(s.date));
    const start=monday(day);
    const week=weeks.get(start)||emptyWeek();
    weeks.set(start,week);
    const grade=progress.grade(s);
    const race=compareRace(s,all.get(s.ghostId));
    const first=!days.has(day);
    const weekBefore=counts(week);
    week.runs++;week.days.add(day);week.games.add(s.game);
    const weekAfter=counts(week);
    const completed=missions.filter(m=>weekBefore[m.key]<m.goal && weekAfter[m.key]>=m.goal);
    const accuracy=grade===null ? 0 : Math.round(grade*.4);
    const gain=40+accuracy+(first?10:0)+(race?.outcome===1?20:0)+30*completed.length;
    const prevLevel=levelFor(xp);
    xp+=gain;
    const level=levelFor(xp);
    const record=gamesPlayed.get(s.game)||{runs:0,days:new Set(),golds:0,goldDays:new Set(),best:null,tier:0};
    const prevTier=record.tier;
    train(record,day,grade);
    gamesPlayed.set(s.game,record);
    days.add(day);
    labs.add(games[s.game-1].lab);
    if (race) {
      races.push({run:s,race});
      if (race.outcome===1) totals.wins++;
    }
    if (first) {
      const time=Date.parse(day);
      // Merge adjacent day ranges, including out-of-order imports.
      const left=streakEnds.get(time-dayMillis)||0, right=streakEnds.get(time+dayMillis)||0;
      const consecutive=left+1+right;
      streakEnds.set(time-dayMillis*left,consecutive);
      streakEnds.set(time+dayMillis*right,consecutive);
      totals.streak=Math.max(totals.streak,consecutive);
    }
    totals.runs++;
    totals.games=gamesPlayed.size;
    totals.labs=labs.size;
    totals.chain=Math.max(totals.chain,progress.chain(s.trials).best);
    if(prevTier<3 && record.tier>=3)totals.gold++;
    if(prevTier<5 && record.tier===5)totals.diamond++;
    const unlocks=badges.filter(b=>!earned.has(b.key) && totals[b.key]>=b.goal);
    for(const b of unlocks)earned.set(b.key,day);
    awards.set(s.id,{gain,accuracy,first,xp,level,prevLevel,unlocks,completed,race,
      tier:record.tier,prevTier,next:nextMastery(record),
      style:styles.find(style=>style.level>prevLevel && style.level<=level)});
  }
  const weekStart=monday(progress.dayKey(now));
  const week=weeks.get(weekStart)||emptyWeek();
  return {runs,totals,gamesPlayed,earned,awards,races,xp,level:levelFor(xp),days:days.size,
    week:counts(week),weekStart};
}
