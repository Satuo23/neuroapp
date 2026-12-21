import { activeGames, games, esc, dayKey, settings } from "./data.js";
import { sector,worlds } from "./universe.js";
import { access,canPlay,canRace,gameMark } from "./membership.js";
import { icon } from "./icons.js";
import { stageStyle } from "./stages.js";
import { tiers,xpStep,levelFor } from "./career.js";
import { raceButton } from "./race-view.js";
import { journey,sprite,ships } from "./fleet.js";
import { waveStats,threats,stageRecap } from "./campaign.js";

const P=globalThis.NeuroforgeProgress;
const pairs={
  1:[2,24],2:[6,1],3:[4,6],4:[16,3],5:[6,2],6:[18,2],7:[5,6],8:[24,2],9:[3,40],10:[5,6],
  11:[13,40],12:[14,13],13:[15,12],14:[12,13],15:[36,13],16:[17,4],17:[18,16],18:[19,6],
  19:[6,18],20:[19,6],21:[16,4],22:[42,18],23:[33,32],24:[26,1],25:[41,24],26:[24,4],
  27:[24,2],28:[32,24],29:[32,30],30:[32,29],31:[30,29],32:[38,29],33:[23,32],34:[32,29],
  35:[34,29],36:[33,32],37:[23,32],38:[33,32],39:[29,30],40:[11,2],41:[42,24],42:[41,18]
};
const prompts=[
  "",
  "Follow the colour cue even when the word disagrees.",
  "Read the middle arrow before the formation disappears.",
  "Keep watch from the lighthouse. Respond only to X.",
  "Route open packets and hold your nerve on the locks.",
  "Keep your gaze centred and find the diamond at the edge.",
  "Spot the changing target in three alien landscapes.",
  "Follow the marked particles as they cross paths.",
  "Switch from letters back to odd and even numbers.",
  "Hold your focus through a longer watch for X.",
  "Switch between the large letter and the tiny letters inside it.",
  "Count the double calls from the lighthouses as the listening cue changes.",
  "Listen for the small change in pitch between two tones.",
  "Put on headphones and locate the hidden sound.",
  "Compare two beats and listen for a change in rhythm.",
  "Track one stream of sound and catch the repeat.",
  "Wait for the launch cue, then race across three planets.",
  "Pick the matching symbol as the number of choices grows.",
  "Use the decoder key to turn each symbol into a number.",
  "Compare freighter codes and catch the smallest mismatch.",
  "Track a stream of patterns and spot the target.",
  "Catch both digits in a stream of letters and recall the order.",
  "Switch to mental maths. Choose a pace that suits you.",
  "Read a short passage and find its central idea.",
  "Watch for the rule change before you classify the next item.",
  "Use each hint to work out how the objects are sorted.",
  "Read the test flight and route cargo when the harbours switch.",
  "Track shapes and tones together in a divided attention test.",
  "See through the scouts’ eyes and find the last spark they saw.",
  "Combine synonyms, opposites and context to evolve the core.",
  "Connect related ideas and repair broken links across twelve constellations.",
  "Go on air for 60 seconds. Find three words per prompt.",
  "Follow a lead and pick the line that proves your theory.",
  "Read a full passage and test what you took away.",
  "Build a sentence from tiles, fix its grammar or sharpen its meaning.",
  "Try a translation and compare it with a reference.",
  "Listen to a passage and pick out the details.",
  "Reduce a whole idea to a single clear sentence.",
  "Trace an argument and challenge its weakest claim.",
  "Match the meaning, complete the sentence and spell the word from memory.",
  "Follow the koi through the ripples and pick the right fish in The Return.",
  "Find the rule that completes the final row of tiles.",
  "Use what balances on each side to solve for the missing mass."
];
function skillMatch(s){
  const early=s.trials.filter(t=>t.note==="Anticipation").length;
  const leak=s.trials.some(t=>t.target===false&&!t.correct);
  if(s.game===16 && early)return [4,early+(early===1?" early launch.":" early launches.")+" Practise waiting on locked packets."];
  if(s.game===16 && s.trials.every(t=>t.correct))return [17,"Every launch was clean. Now pick the right symbol at speed."];
  if(s.game===4)return leak?[3,"A lock slipped through. Practise waiting for X in the watchtower."]:[16,"You held every lock. Now launch the moment the signal appears."];
  if(s.game===2 && s.trials.some(t=>!t.correct && t.condition==="Incongruent"))return [1,"Practise ignoring distractions when the cues disagree."];
  const score=P.grade(s);
  return [pairs[s.game][score!=null&&score<80?1:0],null];
}

// Reserve today's next game before ranking the skill match and the closest unlock.
export function nextGames(s,c,plan,today=dayKey()){
  if(!c.awards.has(s.id))return null;
  const seen=new Set(c.runs.filter(r=>P.sessionDay(r)===today).map(r=>r.game));
  const daily=[...new Set(plan.filter(canPlay))];
  const progress=daily.filter(id=>seen.has(id)).length;
  const reserved=new Set([s.game]);
  const allowed=id=>!!games[id-1] && !reserved.has(id) && canPlay(id);
  const due=daily.find(id=>!seen.has(id)&&allowed(id));
  if(due)reserved.add(due);
  const byNovelty=(a,b)=>Number(seen.has(a))-Number(seen.has(b))||
    (c.gamesPlayed.get(a)?.runs||0)-(c.gamesPlayed.get(b)?.runs||0);
  const pool=activeGames.map(g=>g.id).sort(byNovelty);
  const [linked,caption]=skillMatch(s);
  const alternatives=[linked,...pairs[s.game],...pool.filter(i=>games[i-1].lab===games[s.game-1].lab),...pool];
  const skill=caption&&allowed(linked)?linked:alternatives.find(id=>allowed(id)&&!seen.has(id))||alternatives.find(allowed);
  reserved.add(skill);
  const picks=[{id:skill,tag:"Skill match",reason:(linked===skill&&caption)||prompts[skill]}];
  const options=worlds.map((_,i)=>({...sector(c,i),i})).filter(w=>
    !w.complete && (w.i!==5||access().full) && !(w.i===4&&seen.has(40)))
    .sort((a,b)=>b.count-a.count||Number(b.i===games[s.game-1].lab)-Number(a.i===games[s.game-1].lab));
  for(const w of options){
    const id=w.path.find((id,k)=>!w.done[k]&&allowed(id));
    if(!id)continue;
    const action=w.i===5?"Earn Gold":w.i===4?"Visit the garden":"Finish a run";
    const reason=w.count===2?`${action} to unlock the ${w.finish} trail.`:
      `${action} · ${w.name} · ${w.count}/3 complete.`;
    picks.push({id,near:w.count===2,tag:w.count===2?"Unlock a trail":"World mission",reason});
    reserved.add(id);break;
  }
  if(picks.length===1){
    const id=pool.find(id=>allowed(id)&&!c.gamesPlayed.has(id))||pool.find(allowed);
    picks.push({id,tag:"Explore",reason:c.gamesPlayed.has(id)?"Return to a less played game in your collection.":"Discover a new game on your Universe map."});
    reserved.add(id);
  }
  if(due){
    const last=progress===daily.length-1;
    picks.push({id:due,tag:last?"Finish today":"Daily programme",reason:last?"One more game completes your daily programme.":"Keep going with the next game in your programme."});
  }else if(allowed(40)&&!seen.has(40)){
    picks.push({id:40,tag:"Change of pace",reason:prompts[40]});
  }else{
    const id=pool.find(id=>allowed(id)&&games[id-1].lab!==games[s.game-1].lab)||pool.find(allowed);
    picks.push({id,tag:"Change of pace",reason:prompts[id]});
  }
  return {picks,progress,total:daily.length};
}

function storyPick(pick,n){
  const final=n===3;
  return `<a class="vx-card fx-passage ft-continue" data-pick="${pick.id}" href="#/exercise/${pick.id}" style="${stageStyle(pick.id,true)}">
   <small>${pick.tag} · ${final?"Final chapter":"Chapter "+(n+1)+" / 4"}</small>
   ${final?sprite(7):""}<div><h3>${journey[n].name}</h3>
   <p>${final?"Clear the last shipment to unlock Phoenix.":journey[n].story}</p></div>
   <strong class="ft-go">Play ${games[pick.id-1].name} ${icon("arrow",18)}</strong></a>`;
}
function shipReveal(i){
  return `<section class="ft-unlock"><small>${i===3?"Adventure complete · Velocity City":"Flight seals collected"}</small>
    <div class="ft-ship">${sprite(i+4)}</div><div><small>${ships[i].title} unlocked</small>
    <h2>${ships[i].name}</h2><p>${i===3?"All four chapters cleared. ":""}Your first flight awaits.</p>
    <button type="button" class="ft-go" data-start="16" data-quick data-fly="${i}">Fly ${ships[i].name} in Lightspeed ${icon("arrow",18)}</button>
    <a href="#/hangar/ships">View in Hangar</a></div></section>`;
}
export function suggestionView({picks,progress,total,story,unlock}){
  const lead=story?storyPick(picks[0],story):"";
  const others=story?picks.slice(1):picks;
  return `${lead}<section class="vx-section ${story?"ft-more":""}" aria-labelledby="vx-prompt">
   <div class="vx-title"><h2 id="vx-prompt">${story||unlock?"More to play":"Choose your next game"}</h2>
    <a href="#/programme">${icon(progress===total?"check":"calendar",15)} Daily ${progress}/${total}</a></div>
   <div class="vx-grid">${others.map(({id,tag,reason},n)=>`<a class="vx-card" data-pick="${id}" href="#/exercise/${id}" style="${stageStyle(id,true)}">
     <div class="vx-scene"></div><div class="vx-inner"><div class="vx-tag">${icon(["focus","atom","calendar"][n],15)} ${esc(tag)} · ${games[id-1].minutes} min ${gameMark(id)}</div>
     <h3>${esc(games[id-1].name)}</h3><p>${esc(reason)}</p></div><span class="vx-go">${icon("arrow",17)}</span>
   </a>`).join("")}</div>
   <div class="vx-links"><a href="#/home">Browse all ${activeGames.length} games ${icon("arrow",15)}</a><button type="button" data-recap>Run details ${icon("analytics",15)}</button></div>
  </section>`;
}

function summary(s,a,record,m){
  const label=a.race?(a.race.outcome>0?"Ghost beaten":a.race.outcome<0?"Ghost wins":"Dead heat"):
    record?.improved?"New personal best":record&&!record.previous?"First record":"Run complete";
  if(s.game===31 && s.variant==="On Air"){
    const score=s.trials.filter(t=>t.correct).length;
    const gain=record?.improved ? score-record.previous.words : 0;
    const streak=P.chain(s.trials).best;
    const sets=new Map();
    for(const t of s.trials)if(t.correct)sets.set(t.set,(sets.get(t.set)||0)+1);
    const cleared=[...sets.values()].filter(n=>n===3).length;
    const line=gain ? gain+(gain===1?" more word":" more words")+" than your previous best." :
      cleared+(cleared===1?" set cleared":" sets cleared")+" · Best chain of "+streak+".";
    return {label,score,unit:score===1?"word":"words",line};
  }
  let score=m.accuracy===null?Math.round(s.seconds/60)||"<1":m.accuracy,unit=m.accuracy===null?"min":"%";
  let line;
  if(a.race){
    const {gap,time}=a.race;
    line=gap?Math.abs(gap)+" "+(Math.abs(gap)===1?"answer":"answers")+(gap>0?" ahead of":" behind")+" your ghost.":
      time?Math.abs(time)+" ms "+(time>0?"faster":"slower")+" at equal accuracy.":"You matched your ghost’s score.";
  }else if(record?.improved){
    const {value:v,previous:p}=record;
    line=v.accuracy===p.accuracy?(p.ms-v.ms)+" ms faster than your previous best.":
      "Accuracy up from "+Math.round(p.accuracy)+"% to "+Math.round(v.accuracy)+"%.";
  }else if(m.n){
    const n=P.chain(s.trials).best;
    line=n>1?"Best streak · "+n+" correct in a row.":"You completed "+m.n+(m.n===1?" round.":" rounds.");
  }else line="Practice complete. Your time counts towards your training.";
  if(s.game===40 && s.mode==="The Return" && !record?.improved){
    const returns=s.trials.filter(t=>t.condition==="Return" && typeof t.correct==="boolean");
    if(returns.length)line="You found the original koi in "+returns.filter(t=>t.correct).length+" of "+returns.length+" Return rounds.";
  }
  if(s.game===16&&m.median!=null){
    score=m.median;unit="ms median";
    const early=s.trials.filter(t=>t.note==="Anticipation").length;
    if(!a.race&&!record?.improved)line=early?early+(early===1?" early launch.":" early launches.")+" Wait for the signal.":s.trials.filter(t=>t.correct).length+" clean launches out of "+m.n+".";
  }
  if(s.game===4 && s.trials.length===24){
    const bosses=threats.map((_,i)=>waveStats(s.trials.slice(i*8,i*8+8)));
    score=bosses.filter(b=>b.clear).length;unit="/ 3 bosses";
    const i=bosses.findIndex(b=>!b.clear);
    if(!a.race&&!record?.improved)line=i<0?"All three bosses stopped. Every lock held.":threats[i]+" escaped. "+(bosses[i].blocked<2?"Hold both locks next time.":"Aim for six hits next time.");
  }
  return {score,unit,label,line};
}

export function victory(s,player,plan,metrics,raceReady,fresh,collection){
  const a=player.awards.get(s.id);
  if(!a)return "";
  const record=P.recordStatus(s,player.runs);
  const {label,line,score,unit}=summary(s,a,record,metrics);
  const event=collection?.events.get(s.id);
  const loot=event?.rewards||[];
  const tab=loot.length?(s.game===4?"hangar/bosses":"hangar/ships"):"profile";
  const highlights=[...loot,a.tier>a.prevTier?tiers[a.tier]+" mastery":"",...a.unlocks.map(b=>b.name),...a.completed.map(m=>m.name),a.style?.name].filter(Boolean);
  const newLevel=a.level>a.prevLevel;
  const reveal=event?.art==null?"":`<a class="vx-collect" href="#/${tab}" aria-label="View ${esc(loot[0])}">${sprite(event.art)}</a>`;
  const extras=highlights.length?`<a class="vx-prize" title="${esc(highlights.join(" · "))}" href="#/${tab}">${icon("star",16)} ${esc(highlights[0])}${highlights.length>1?" +"+(highlights.length-1):""}</a>`:"";
  const race=!s.ghostId&&raceReady&&canRace(s.game,player.runs);
  const options=nextGames(s,player,plan);
  // Preserve the current chapter even when a nearby unlock competes for its slot.
  if(event?.chapter!=null&&collection.stage===event.chapter+1){
    const {id}=journey[collection.stage];
    const daily=options.picks[2].id===id;
    const remaining=options.picks.filter(p=>p.id!==id);
    if(remaining.length===3)remaining.splice(remaining[1].near?0:1,1);
    options.picks=[{id,tag:daily?"Daily + escape":"Escape"},...remaining];
    options.story=collection.stage;
  }
  const acquired=ships.findIndex(c=>loot.includes(c.name+" ship"));
  const unlock=acquired>0&&fresh;
  options.unlock=unlock;
  const bonus=s.game===4?`<a class="ft-challenge" href="#/revenge">${sprite(3)}<span><small>Optional boss battle</small><strong>Sovereign’s Revenge</strong></span>${icon("arrow",18)}</a>`:"";
  const stats=metrics.n?(unit==="%"?s.trials.filter(t=>t.correct).length+"/"+metrics.n+" correct":metrics.accuracy+"% accuracy"):"Practice";
  return `<div class="vx-wrap${fresh?" vx-fresh":""}${record?.improved?" vx-best":""}">
    ${unlock&&!options.story?shipReveal(acquired):""}<section class="vx-hero" data-victory="${s.game}" style="${stageStyle(s.game,true)}">
    <div class="vx-over">${icon("star",16)} ${esc(games[s.game-1].name)} · ${label}</div>
    <h1>${esc(score)} <small>${unit}</small></h1><p>${esc(line)}</p>
    <div class="vx-stats">${stats} <b>+${a.gain} XP</b> ${extras}</div>
    <a class="vx-progress" href="#/profile" aria-label="Level ${a.level}, ${a.xp} total XP"><span>${newLevel?"Level up · ":""}Lv ${a.level}</span>
      <i><b data-initial="${a.xp-a.gain}" data-final="${a.xp}" style="width:${a.xp%xpStep/xpStep*100}%"></b></i><span>${a.xp%xpStep}/${xpStep}</span></a>
    <div class="vx-actions">
    ${fresh&&player.runs.length===1&&s.game===16?'<a href="#/other">Meet your double →</a>':""}
    ${canPlay(s.game)?`<a href="#/exercise/${s.game}">${icon("play",14)} Play again</a>`:""}
    ${race?`<span class="pace-callout">${raceButton(s)}</span>`:""}
    ${reveal}</div></section>${stageRecap(s)}${unlock&&options.story?`<button class="ft-flight" type="button" data-start="16" data-quick data-fly="${acquired}">${sprite(acquired+4)} ${ships[acquired].name} unlocked · Fly now ${icon("arrow",16)}</button>`:""}
    ${!options.story?bonus:""}${suggestionView(options)}${options.story?bonus:""}</div>`;
}
export function connectVictory(root){
  const details=root.querySelector("[data-recap]");
  if(!details)return;
  details.onclick=()=>{
    const target=root.querySelector(".ft-review");
    if(!target)return;
    target.open=true;
    target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:"center"});
  };
  const bar=root.querySelector(".vx-fresh [data-final]");
  if(!bar||settings.motion||matchMedia("(prefers-reduced-motion:reduce)").matches)return;
  const start=Number(bar.dataset.initial),end=Number(bar.dataset.final);
  const hero=root.querySelector(".vx-hero");
  const origin=hero.querySelector(".vx-stats b").getBoundingClientRect();
  const goal=bar.parentElement.getBoundingClientRect();
  const box=hero.getBoundingClientRect();
  if(hero.animate&&!document.body.classList.contains("high-contrast")){
    for(let i=0;i<6;i++){
      const dot=document.createElement("i");
      dot.className="vx-spark";
      hero.appendChild(dot);
      const x=origin.left-box.left+origin.width*i/6,y=origin.top-box.top;
      const endX=goal.left-box.left+goal.width*(end%xpStep)/xpStep;
      const fly=dot.animate([
        {transform:`translate(${x}px,${y}px) scale(.2)`,opacity:0},
        {transform:`translate(${x+20-i*7}px,${y-12-i*3}px)`,opacity:1,offset:.34},
        {transform:`translate(${endX}px,${goal.top-box.top}px) scale(.5)`,opacity:0}
      ],{delay:i*44,duration:670,easing:"ease-in-out"});
      fly.onfinish=()=>dot.remove();
    }
  }
  let since;
  const tick=now=>{
    if(!bar.isConnected)return;
    since??=now;
    const t=Math.min(1,(now-since)/990);
    const xp=Math.round(start+(end-start)*(1-(1-t)**3));
    const up=levelFor(xp)>levelFor(start);
    bar.parentElement.previousElementSibling.textContent=(up?"Level up · ":"")+"Lv "+levelFor(xp);
    bar.style.width=xp%xpStep/xpStep*100+"%";
    bar.parentElement.nextElementSibling.textContent=xp%xpStep+"/"+xpStep;
    if(t<1)requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
