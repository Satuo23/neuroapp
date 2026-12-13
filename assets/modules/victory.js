import { games, esc, dayKey, settings } from "./data.js";
import { sector,worlds } from "./universe.js";
import { access,canPlay,canRace } from "./membership.js";
import { icon } from "./icons.js";
import { stageStyle } from "./stages.js";
import { tiers,xpStep,levelFor } from "./career.js";
import { raceButton } from "./race-view.js";
import { waveStats,threats } from "./campaign.js";

const P=globalThis.NeuroforgeProgress;
const pairs={
  1:[2,24],2:[6,1],3:[4,6],4:[16,3],5:[6,2],6:[18,2],7:[5,6],8:[24,2],9:[3,40],10:[5,6],
  11:[13,40],12:[14,13],13:[15,12],14:[12,13],15:[36,13],16:[17,4],17:[18,16],18:[19,6],
  19:[6,18],20:[19,6],21:[16,4],22:[42,18],23:[37,32],24:[26,1],25:[41,24],26:[24,4],
  27:[24,2],28:[32,24],29:[32,30],30:[32,29],31:[30,29],32:[38,29],33:[37,32],34:[32,29],
  35:[34,29],36:[33,32],37:[23,32],38:[33,32],39:[29,30],40:[11,2],41:[42,24],42:[41,18]
};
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
  const pool=games.map(g=>g.id).sort(byNovelty);
  const [linked,caption]=skillMatch(s);
  const skill=[linked,...pairs[s.game],...pool.filter(i=>games[i-1].lab===games[s.game-1].lab),...pool].find(allowed);
  reserved.add(skill);
  const picks=[{id:skill,tag:"Skill match",reason:linked===skill&&caption||"Try "+games[skill-1].ability.toLowerCase()+" in a different game."}];
  const options=worlds.map((_,i)=>({...sector(c,i),i})).filter(w=>
    !w.complete && (w.i!==5||access().full) && !(w.i===4&&seen.has(40)))
    .sort((a,b)=>b.count-a.count||Number(b.i===games[s.game-1].lab)-Number(a.i===games[s.game-1].lab));
  for(const w of options){
    const id=w.path.find((id,k)=>!w.done[k]&&allowed(id));
    if(!id)continue;
    const action=w.i===5?"Earn Gold":w.i===4?"Visit the garden":"Finish a run";
    const reason=w.count===2?`${action} to unlock the ${w.finish} trail.`:
      `${action} in ${w.name} · ${w.count}/3 objectives complete.`;
    picks.push({id,tag:w.count===2?"Unlock a trail":"World mission",reason});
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
    picks.push({id:40,tag:"Wind down",reason:"Take two quiet minutes by the lake."});
  }else{
    const id=pool.find(id=>allowed(id)&&games[id-1].lab!==games[s.game-1].lab)||pool.find(allowed);
    picks.push({id,tag:"Change of pace",reason:"Switch to "+games[id-1].ability.toLowerCase()+" for a fresh challenge."});
  }
  return {picks,progress,total:daily.length};
}

export function suggestionView({picks,progress,total}){
  return `<section class="vx-section" aria-labelledby="vx-prompt">
   <div class="vx-title"><h2 id="vx-prompt">Choose your next game</h2>
    <a href="#/programme">${icon(progress===total?"check":"calendar",15)} Daily ${progress}/${total}</a></div>
   <div class="vx-grid">${picks.map(({id,tag,reason},n)=>`<a class="vx-card" data-pick="${id}" href="#/exercise/${id}" style="${stageStyle(id,true)}">
     <div class="vx-scene"></div><div class="vx-inner"><div class="vx-tag">${icon(["focus","atom","calendar"][n],15)} ${esc(tag)} · ${games[id-1].minutes} min</div>
     <h3>${esc(games[id-1].name)}</h3><p>${esc(reason)}</p></div><span class="vx-go">${icon("arrow",17)}</span>
   </a>`).join("")}</div>
   <div class="vx-links"><a href="#/home">Browse all ${games.length} games ${icon("arrow",15)}</a><button type="button" data-recap>Run details ${icon("analytics",15)}</button></div>
  </section>`;
}

function summary(s,a,record,m){
  const label=a.race?(a.race.outcome>0?"Ghost beaten":a.race.outcome<0?"Ghost wins":"Dead heat"):
    record?.improved?"New personal best":record&&!record.previous?"First record":"Run complete";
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

export function victory(s,player,plan,metrics,raceReady,fresh){
  const a=player.awards.get(s.id);
  if(!a)return "";
  const record=P.recordStatus(s,player.runs);
  const {label,line,score,unit}=summary(s,a,record,metrics);
  const highlights=[a.tier>a.prevTier?tiers[a.tier]+" mastery":"",...a.unlocks.map(b=>b.name),...a.completed.map(m=>m.name),a.style?.name].filter(Boolean);
  const newLevel=a.level>a.prevLevel;
  const extras=highlights.length?`<a class="vx-prize" href="#/profile">${icon("star",16)} ${esc(highlights[0])}${highlights.length>1?" +"+(highlights.length-1):""}</a>`:"";
  const race=!s.ghostId&&raceReady&&canRace(s.game,player.runs);
  const stats=metrics.n?(unit==="%"?s.trials.filter(t=>t.correct).length+"/"+metrics.n+" correct":metrics.accuracy+"% accuracy"):"Practice";
  return `<div class="vx-wrap${fresh?" vx-fresh":""}${record?.improved?" vx-best":""}">
    <section class="vx-hero" data-victory="${s.game}" style="${stageStyle(s.game,true)}">
    <div class="vx-over">${icon("star",16)} ${esc(games[s.game-1].name)} · ${label}</div>
    <h1>${esc(score)} <small>${unit}</small></h1><p>${esc(line)}</p>
    <div class="vx-stats">${stats} <b>+${a.gain} XP</b> ${extras}</div>
    <a class="vx-progress" href="#/profile" aria-label="Level ${a.level}, ${a.xp} total XP"><span>${newLevel?"Level up · ":""}Lv ${a.level}</span>
      <i><b data-initial="${a.xp-a.gain}" data-final="${a.xp}" style="width:${a.xp%xpStep/xpStep*100}%"></b></i><span>${a.xp%xpStep}/${xpStep}</span></a>
    <div class="vx-actions">
    ${canPlay(s.game)?`<a href="#/exercise/${s.game}">${icon("play",14)} Play again</a>`:""}
    ${race?`<span class="pace-callout">${raceButton(s)}</span>`:""}
    </div></section>${suggestionView(nextGames(s,player,plan))}</div>`;
}
export function connectVictory(root){
  const details=root.querySelector("[data-recap]");
  if(!details)return;
  details.onclick=()=>{
    const target=root.querySelector(".pilot-reward");
    target.tabIndex=-1;target.focus({preventScroll:true});target.scrollIntoView({block:"center"});
  };
  const bar=root.querySelector(".vx-fresh [data-final]");
  if(!bar||settings.motion||matchMedia("(prefers-reduced-motion:reduce)").matches)return;
  const start=Number(bar.dataset.initial),end=Number(bar.dataset.final);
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
