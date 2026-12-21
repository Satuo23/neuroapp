// All measurements come from game outcomes. The seven groupings and five
// opponent styles are game rules. They do not measure underlying abilities.
const areas=[
  ["Attention",[1,2,3,4,5,6,8,9,10,40],"Neural Flanker","Follow the central arrow before checking its neighbours."],
  ["Processing speed",[16,17,19,21,22],"Lightspeed","Start at a comfortable pace. Keep an eye on early launches as well as response time."],
  ["Working memory",[7,18,27,39],"Symbol Cipher","Rehearse two symbol pairs together before looking back at the key."],
  ["Pattern recognition",[20,41,42],"Neural Scanner","Name the first and last shapes silently. Check their order before deciding."],
  ["Cognitive flexibility",[24,25,26,28],"Dimension Shift","Say the current rule to yourself after each switch."],
  ["Auditory discrimination",[11,12,13,14,15],"Audio Radar","Separate the direction of each sound from its pitch."],
  ["Language comprehension",[23,29,30,31,32,33,34,35,36,37,38],"Context Decoder","Find the clue that would rule out your second choice."]
];
const byGame=new Map(areas.flatMap(([,ids],i)=>ids.map(id=>[id,i])));
const names=["The Strategist","The Instinct","The Observer","The Explorer","The Perfectionist"];
const tendencies=[
  "coming back with a correct choice after a miss",
  "getting answers right on the quicker half of your turns",
  "keeping a steady rhythm within individual games",
  "trying games across several areas",
  "accuracy across your recorded choices"
];
const titles=["","Chromatic Conflict","Neural Flanker","Vigilance Protocol","Impulse Firewall","Peripheral Intelligence","Signal Hunter","Multi-Object Tracking","Attention Recovery","Focus Endurance","Attentional Zoom","Attention Training Technique","Frequency Sentinel","Audio Radar","Rhythm Decoder","Auditory Stream Navigator","Lightspeed","Quantum Decisions","Symbol Cipher","Rapid Comparison","Neural Scanner","Temporal Gateway","Mental Arithmetic Reactor","Information Compression","Dimension Shift","Rule Architect","Reversal Protocol","Dual-Task Control","Perspective Engine","Lexical Reactor","Semantic Constellation","Verbal Fluency Engine","Context Decoder","Deep Reading Laboratory","Sentence Architect","Translation Intelligence","Listening Intelligence","Concept Compression","Argument Architect","Vocabulary Memory System","Steady Observer","Matrix Atlas","Orbital Balance"];
const pct=n=>Math.round(n*100)+"%";
const bound=n=>Math.max(0,Math.min(1,n));
const valid=t=>typeof t?.correct==="boolean";
const timed=t=>Number.isFinite(t?.rt)&&t.rt>0;
const middle=a=>{
  if(!a.length)return null;
  const sorted=a.slice().sort((x,y)=>x-y);
  return Math.round((sorted[(a.length-1)>>1]+sorted[a.length>>1])/2);
};
const count=a=>a.reduce((n,t)=>n+Number(t.correct),0);
const quality=a=>count(a)/a.length;
const label=(n,word)=>n+" "+word+(n===1?"":"s");
const dateText=iso=>new Date(iso).toLocaleDateString("en-AU",{day:"numeric",month:"short",year:"numeric"});
function sessions(history,cutoff){
  const seen=new Set();
  return history.filter(s=>s&&byGame.has(s.game)&&s.completed!==false&&!s.practice&&!s.tutorial&&!s.assessment&&
    Date.parse(s.date)<=cutoff&&Array.isArray(s.trials)&&s.trials.some(valid))
    .sort((a,b)=>Date.parse(b.date)-Date.parse(a.date))
    .filter(s=>{
      if(s.id&&seen.has(s.id))return false;
      if(s.id)seen.add(s.id);
      return true;
    });
}
function summary(trials){
  const times=trials.filter(t=>t.correct&&timed(t)).map(t=>t.rt);
  return {n:trials.length,accuracy:trials.length?quality(trials):null,rt:middle(times),timed:times.length};
}
function strongest(styles){
  return styles.reduce((a,b)=>a.value>=b.value?a:b).name;
}
const paint=r=>r.n?.5+(r.accuracy-.5)*r.n/(r.n+5):.1;
const byScore=regions=>regions.filter(r=>r.n>=5).sort((a,b)=>b.accuracy-a.accuracy||b.n-a.n);
function statement(r){
  return r.name+" reached "+pct(r.accuracy)+" over "+label(r.n,"choice")+(r.timed?" with a median of "+r.rt+" ms on correct answers.":".");
}
function cutoffFor(period,now){
  const ago={day:1,week:7,month:30}[period]||0;
  const date=new Date(now);
  date.setDate(date.getDate()-ago);
  return +date;
}
export function profileFor(history=[],period="current",traces=[],now=Date.now()){
  const cutoff=cutoffFor(period,now);
  let runs=sessions(history,cutoff);
  if(period==="best"&&runs.length){
    // A single perfect click should not outrank an actual full round when
    // at least one game with five or more answers is available.
    const scores=runs.map(s=>({s,...summary(s.trials.filter(valid))}));
    const longer=scores.filter(s=>s.n>=5);
    const pool=longer.length?longer:scores;
    runs=[pool.sort((a,b)=>b.accuracy-a.accuracy||b.n-a.n)[0].s];
  }else runs=runs.slice(0,40);
  if(period!=="current"&&!runs.length)return null;
  const duel=period==="current"?traces.slice(-48).filter(valid):[];
  const buckets=areas.map(()=>[]),quick=[],variations=[],recovery=[],pauses=[];
  function add(source,index){
    const rows=source.filter(valid);
    for(const t of rows)buckets[index].push(t);
    const measured=rows.filter(timed);
    if(measured.length>=5){
      const med=middle(measured.map(t=>t.rt));
      for(const t of measured){
        if(t.rt<=med)quick.push(t);
        variations.push(Math.abs(t.rt-med)/med);
      }
    }
    // Never infer a post-error pause across session boundaries or an
    // unanswered turn. Only compare correct responses within that session.
    const missed=[],clean=[];
    for(let i=1;i<source.length;i++){
      const t=source[i],prev=source[i-1];
      if(!valid(prev)||!valid(t))continue;
      if(!prev.correct)recovery.push(t);
      if(t.correct&&timed(t))(prev.correct?clean:missed).push(t.rt);
    }
    if(missed.length>=3&&clean.length>=3)pauses.push(middle(missed)-middle(clean));
  }
  for(const s of runs)add(s.trials,byGame.get(s.game));
  // Old duel traces have no area labels or session boundaries. They only
  // contribute to the current overall pace and accuracy, never a region.
  const regions=buckets.map((rows,i)=>({name:areas[i][0],...summary(rows)}));
  const {n,accuracy,rt,timed:measured}=summary(buckets.flat().concat(duel));
  const covered=regions.filter(r=>r.n).length;
  const values=n?[
    recovery.length>=3?quality(recovery):0,
    quick.length>=4?quality(quick):0,
    variations.length>=5?1-bound(middle(variations.map(x=>x*1000))/1000):0,
    covered/7,accuracy
  ]:[.52,.54,.67,.4,.65];
  const styles=names.map((name,i)=>({name,value:values[i]}));
  const style=strongest(styles),uncertain=n<20||runs.length<2;
  const asOf=runs.length?new Date(runs[0].date).toISOString():null;
  const source=!n?"Demo opponent. Finish a game to personalise it.":
    (period==="best"?"Best accuracy · "+titles[runs[0].game]:label(runs.length,"saved run"))+
    (asOf?" through "+dateText(asOf):"")+(duel.length?" · "+label(duel.length,"duel choice"):"");
  const ranked=byScore(regions),hesitation=middle(pauses);
  const rhythm=hesitation===null?"I need three timed correct turns after errors and three after hits in the same run to compare pauses.":
    "Across "+label(pauses.length,"comparable run")+", correct responses following errors were "+(hesitation?
      Math.abs(hesitation)+" ms "+(hesitation>0?"slower":"faster")+" at the median.":"equally fast at the median.");
  const insights=[];
  if(!n)insights.push(source,"Start with a short Lightspeed run or play a duel to give your double a first signal.");
  else{
    if(uncertain)insights.push("Early sample. This style may shift as more runs arrive.");
    if(ranked.length)insights.push(statement(ranked[0]));
    if(hesitation!==null)insights.push(rhythm);
    if(recovery.length>=3)insights.push(count(recovery)+" of "+recovery.length+" choices immediately after a miss were correct.");
    if(!measured)insights.push("No timed correct answers yet. The opponent uses a starting pace of 1,100 ms.");
    insights.push(covered+" of seven areas have evidence. Game mix and difficulty affect these scores.");
  }
  return {period,asOf,cutoff,runs:runs.length,traces:duel.length,n,accuracy:accuracy??.65,rt:rt??1100,timed:measured,
    style,styles,regions,weights:regions.map(paint),insights,source,uncertain,simulated:!n,hesitation,rhythm};
}

export function simulate(profile,path="harmony",training=0){
  if(!profile)return null;
  const turns=Math.min(10,Math.max(0,Number(training)||0));
  const kind=["precision","instinct"].includes(path)?path:"harmony";
  // Hypothetical game modifiers, applied to the original measured profile.
  // Reopening a branch or switching paths never compounds a previous boost.
  const base=profile.original||profile;
  const [gain,pace,style]=kind==="instinct"?[-.10,.68,1]:kind==="precision"?[.32,1.23,4]:[.13,.93,0];
  const shift=n=>bound(n+(gain>=0?1-n:n)*gain+(1-n)*turns*.018);
  const speed=ms=>Math.max(1,Math.round(ms*pace*(1-turns*.012)));
  const regions=base.regions.map(r=>r.n?{...r,accuracy:shift(r.accuracy),rt:r.timed?speed(r.rt):null}:{...r});
  const styles=base.styles.map((s,i)=>({...s,value:i===style?1:s.value*.84}));
  return {...base,original:base,simulated:true,path:kind,training:turns,accuracy:shift(base.accuracy),rt:speed(base.rt),
    regions,styles,weights:regions.map(paint),style:names[style],source:"Simulation · "+kind+" · "+label(turns,"training step"),
    insights:["This is a game scenario. Your recorded answers are unchanged.",kind==="precision"?
      "Your double takes longer to answer and aims for accuracy.":kind==="instinct"?
      "Your double answers faster and accepts more errors.":"Your double balances pace and accuracy."]};
}

const summaryText=p=>pct(p.accuracy)+" accuracy over "+label(p.n,"answer")+
  (p.timed?", with a "+p.rt+" ms median for correct responses.":". There are no timed correct answers.");
function runText(s){
  return titles[s.game]+" on "+dateText(s.date)+" had "+summaryText(summary(s.trials.filter(valid)));
}
function sameMode(a,b){
  return a.game===b.game&&a.mode===b.mode&&(a.variant||"")===(b.variant||"")&&
    a.level===b.level&&!!a.colourCues===!!b.colourCues&&!!a.ghostId===!!b.ghostId;
}
function change(runs){
  const a=runs[0];
  if(!a)return "There is no finished run to compare yet. Try two rounds of Lightspeed on the same setting.";
  const b=runs.slice(1).find(s=>sameMode(a,s));
  if(!b)return runText(a)+" Repeat the same mode and level for a comparison.";
  const first=summary(b.trials.filter(valid)),last=summary(a.trials.filter(valid));
  const timing=first.timed&&last.timed?" Median correct time went from "+first.rt+" to "+last.rt+" ms.":"";
  return "On "+titles[a.game]+", the two most recent comparable runs went from "+pct(first.accuracy)+" to "+pct(last.accuracy)+" accuracy."+timing+
    " More runs would make this pattern clearer.";
}
function respondTo(text,p,history){
  const q=String(text||"").toLowerCase().trim().slice(0,500);
  if(/diagnos|mental health|disorder|adhd|autis|\biq\b|intelligen|personality/.test(q))
    return "I can describe your game results. They cannot establish a diagnosis, IQ or personality type.";
  if(/privacy|private|data source|record me|how do you know|how do you work|what do you know|are you real|who are you/.test(q))
    return "I’m a local game model. I use scored choices from up to 40 finished sessions and 48 recent duel responses. Practice and assessments stay out. I have no access to your thoughts.";
  if(/simulat|timeline|alternate|instinct|precision|harmony|future|predict/.test(q)&&!q.includes("style")){
    const kind=q.includes("instinct")?"instinct":q.includes("precision")?"precision":q.includes("harmony")?"harmony":p.path||"harmony";
    const s=simulate(p,kind,p.training);
    return "In the "+kind+" simulation your double plays at "+pct(s.accuracy)+" accuracy and "+s.rt+" ms. "+s.insights[1]+" These settings only apply inside the game.";
  }
  if(/yesterday|last week|last month|days? ago/.test(q)){
    const period=q.includes("week")?"week":q.includes("month")||q.includes("30")?"month":"day";
    const past=profileFor(history,period);
    return past?past.source+" gave "+summaryText(past)+" This snapshot uses only dated games.":"I have no scored sessions from that far back. I won’t invent a past score.";
  }
  const current=p.original||p;
  const runs=sessions(history,current.cutoff??Date.now());
  const id=titles.findIndex((s,i)=>i&&q.includes(s.toLowerCase()));
  if(id>0){
    const matches=runs.filter(s=>s.game===id);
    if(!matches.length)return "I have no completed scored "+titles[id]+" session in this period. Try one to start a record.";
    if(/compar|improv|progress|trend|better/.test(q))return change(matches);
    return runText(matches[0])+" I found "+label(matches.length,"finished run")+" for this game.";
  }
  if(!current.n)return "I’m using a demo opponent. Finish Neural Scanner to start a pattern record, or play a duel to teach me your choices.";
  const observed=byScore(current.regions);
  const bottom=observed.at(-1),top=observed[0];
  const region=[/focus|attention|concentrat/,/processing speed|reaction speed/,/memory|remember/,/pattern|recognition/,/flexib|switch/,/audio|sound|auditory|listen/,/language|reading|words/].findIndex(pattern=>pattern.test(q));
  if(region>=0){
    const r=current.regions[region],a=areas[region];
    return (r.n?statement(r):"I have no scored "+r.name.toLowerCase()+" choices yet.")+" Try "+a[2]+". "+a[3];
  }
  if(/last (run|session|game)|recent|latest|played/.test(q)){
    if(!runs.length)return "Your current record contains duel choices only. A finished scored session will appear here.";
    return "Most recently, "+runText(runs[0])+(runs[1]?" Before that, "+runText(runs[1]):"");
  }
  if(/mistake|error|hesitat|recover|after a miss|slow down|wrong/.test(q)){
    return (current.insights.find(s=>s.includes("immediately"))||"Your record has "+(current.n-Math.round(current.n*current.accuracy))+" incorrect choices.")+" "+current.rhythm;
  }
  if(/compar|trend|getting better|have i improved|am i improving|progress|changing/.test(q))return change(runs);
  if(/best (run|game|session)|record/.test(q)){
    const best=profileFor(history,"best",[],current.cutoff);
    return best?best.source+" gave "+summaryText(best)+" Runs with at least five choices take priority.":"Play a complete session first. Duel traces alone have no dated record.";
  }
  if(/style|strategist|observer|perfectionist|explorer|who am i|archetype|why am i/.test(q)){
    const i=names.indexOf(current.style);
    return "Your play resembles "+current.style+" here. That style rewards "+tendencies[i]+". "+
      (current.uncertain?"This is still an early sample.":"The label can change as recent results replace older ones.");
  }
  if(/improv|practice|practise|recommend|advice|should|train|next|beat|win/.test(q)){
    const idx=bottom?current.regions.indexOf(bottom):current.regions.findIndex(r=>r.n);
    const a=areas[Math.max(0,idx)];
    return (bottom?statement(bottom)+" ":"I’d start with a repeatable challenge. ")+"Try "+a[2]+". "+a[3]+" Repeat the same settings and compare accuracy first.";
  }
  if(/strong|best|weak|worst|struggl|poor|good at|bad at/.test(q)){
    if(!top)return "I need at least five choices in an area to rank it. "+current.source+".";
    if(top===bottom)return statement(top)+" Only one area has five or more choices so far.";
    if(top.accuracy===bottom.accuracy)return "All areas with five or more choices are tied at "+pct(top.accuracy)+".";
    return "Among areas with at least five choices, "+statement(/weak|worst|struggl|poor|bad at/.test(q)?bottom:top)+" Difficulty varies by game.";
  }
  if(/fast|slow|timing|response|speed|reaction/.test(q)){
    return current.timed?"Your median correct response took "+current.rt+" ms across "+label(current.timed,"timed choice")+". Compare one game at a time because reading and reflex games use different clocks.":
    "There are no timed correct responses in this sample. Lightspeed can add a first timed run.";
  }
  if(/score|percent|accuracy|accurate|correct|result|summary|how am i|profile|performance|tell me/.test(q))
    return "Your recorded sample shows "+summaryText(current)+" "+current.source+".";
  return "I can answer questions about your games. Try “What changes after a mistake?” or “What should I play next?”";
}
export function reply(text,profile,history=[]){
  const p=profile||profileFor(history);
  const message=respondTo(text,p,history);
  return p.original&&!message.includes("simulation")?"Using your recorded baseline. "+message:message;
}
