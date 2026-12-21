globalThis.NeuroforgeProgress = (() => {
  const dayKey=(date)=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
  const sessionDay=s=>/^\d{4}-\d{2}-\d{2}$/.test(s.localDay) ? s.localDay : dayKey(new Date(s.date));
  const eligible=s=>s.completed!==false && !s.assessment && !s.practice && s.trials.length>0;
  const ordered=list=>list.filter(eligible).sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
  function median(times){
    if(!times.length)return null;
    times.sort((a,b)=>a-b);
    return Math.round((times[Math.floor(times.length/2)]+times[Math.floor((times.length-1)/2)])/2);
  }
  function score(s){
    const scored=s.trials.filter(t=>typeof t.correct==="boolean");
    if(!scored.length)return null;
    const hits=scored.filter(t=>t.correct);
    const count=s.game===31 && s.variant==="On Air" ? {words:hits.length} : {};
    return {...count,accuracy:100*hits.length/scored.length,ms:median(hits.map(t=>t.rt).filter(Number.isFinite))};
  }
  // The saved preference is global, but only colour tasks actually show letter cues.
  const letterCues=s=>!!s.colourCues && ((s.game===1 && s.mode!=="Auditory Stroop") || [6,25].includes(s.game) ||
    (s.game===24 && ["Letter and colour","Shape and colour"].includes(s.mode)));
  // Replaying a fixed course must not reset or replace the adaptive personal record.
  const same=(a,b)=>!a.ghostId && !b.ghostId && a.game===b.game && a.mode===b.mode && (a.variant||"")===(b.variant||"") && letterCues(a)===letterCues(b);
  function compare(a,b){
    if(a.words!=null && b.words!=null)return a.words-b.words;
    if(a.accuracy!==b.accuracy)return a.accuracy-b.accuracy;
    return Number.isFinite(a.ms)&&Number.isFinite(b.ms)?b.ms-a.ms:0;
  }
  const label=x=>x.words!=null?x.words+(x.words===1?" word":" words"):Math.round(x.accuracy)+"% accuracy"+(x.ms===null?"":" · "+x.ms+" ms");
  function prior(s,all){
    return ordered(all).filter(p=>p.id!==s.id && Date.parse(p.date)<=Date.parse(s.date) && same(s,p));
  }
  function comparison(s,all){
    if(s?.ghostId)return "Ghost race complete. See your split times in Training History.";
    if(!s)return "Complete a game to start your training history.";
    const previous=prior(s,all).at(-1);
    if(!previous)return "First completed session in this game and mode.";
    const a=score(s), b=score(previous);
    if(!a||!b)return "You practised for "+Math.round(s.seconds/60)+" min this session, "+Math.round(previous.seconds/60)+" min last session.";
    if(a.words!=null && b.words!=null){
      const change=a.words-b.words;
      return change===0?"You matched your last word count.":Math.abs(change)+(change>0?" more":" fewer")+(Math.abs(change)===1?" word":" words")+" than last session.";
    }
    const delta=Math.round((a.accuracy-b.accuracy)*10)/10;
    if(delta)return Math.abs(delta)+" percentage points "+(delta>0?"higher":"lower")+" accuracy than your last session.";
    if(a.ms!==null && b.ms!==null && a.ms!==b.ms)return Math.abs(a.ms-b.ms)+" ms "+(a.ms<b.ms?"faster":"slower")+" at the same accuracy as last session.";
    return "You matched your last session’s accuracy.";
  }
  function personalRecord(selection,all){
    const best = all.filter(s=>eligible(s) && same(selection,s)).map(score).filter(Boolean)
      .reduce((record,run)=>!record || compare(run,record)>0 ? run : record,null);
    return best ? label(best) : "";
  }
  function recordStatus(s,all){
    if(!eligible(s)||s.ghostId)return null;
    const value=score(s);
    if(!value)return null;
    const previous=prior(s,all).map(score).filter(Boolean).reduce((a,b)=>!a||compare(b,a)>0?b:a,null);
    return {value,previous,improved:!!previous && compare(value,previous)>0};
  }
  function best(s,all){
    if(!eligible(s) || s.ghostId)return "";
    const value=score(s);
    if(!value)return '<div class="record-panel"><strong>Practice complete</strong><p>'+comparison(s,all)+'</p></div>';
    const {previous,improved}=recordStatus(s,all);
    return `<div class="record-panel"><strong>${!previous?"First personal record":improved?"New best!":"Personal best"} </strong><b>${label(!previous||improved?value:previous)}</b><p>${comparison(s,all)}</p></div>`;
  }
  function chain(trials){
    let current=0,best=0;
    for(const t of trials){
      if(typeof t.correct!=="boolean")continue;
      current=t.correct?current+1:0;
      best=Math.max(best,current);
    }
    return {current,best};
  }
  const focusMeasures = {
    1:["Conflict accuracy",t=>t.condition==="Incongruent"],
    2:["Opposing-arrow accuracy",t=>t.condition==="Incongruent"],
    3:["Signals detected",t=>t.target===true],
    4:["Locked packets blocked",t=>t.target===false],
    5:["Diamond locations found",()=>true],
    6:["Hidden targets found",t=>t.target===true],
    7:["Complete sets tracked",()=>true],
    8:["Accuracy after interruptions",t=>t.condition==="Resumption"],
    9:["Signals detected",t=>t.target===true],
    10:["Conflicting letters resolved",t=>t.condition?.endsWith?.("Incongruent")]
  };
  function focus(s,filter){
    const trials=s.trials.filter(t=>typeof t.correct==="boolean"&&filter(t));
    return trials.length?Math.round(100*trials.filter(t=>t.correct).length/trials.length):null;
  }
  function difference(value,previous,unit,lowerIsBetter=false){
    if(value===null||previous===null)return "Waiting for comparable runs";
    const delta=value-previous;
    if(delta===0)return "Matched your last run";
    const better=lowerIsBetter?delta<0:delta>0;
    return Math.abs(delta)+" "+unit+" "+(better?"better":"behind")+" your last run";
  }
  function medalScore(s,result){
    if(s.game===31 && s.variant==="On Air"){
      // A single accepted word shouldn't earn a perfect mastery grade.
      const words=s.trials.filter(t=>t.correct).length;
      return {value:Math.min(100*words/12,result.accuracy),balanced:false};
    }
    if([3,4,6,9].includes(s.game)){
      const hits=focus(s,t=>t.target===true), holds=focus(s,t=>t.target===false);
      if(hits!==null&&holds!==null)return {value:(hits+holds)/2,balanced:true};
    }
    return {value:result.accuracy,balanced:false};
  }
  function grade(s){
    let scored=0,hits=0;
    for(const trial of s.trials){
      if(typeof trial.correct!=="boolean")continue;
      scored++;
      if(trial.correct)hits++;
    }
    return scored ? medalScore(s,{accuracy:100*hits/scored}).value : null;
  }
  function medal(value,mastery){
    const tier = mastery?["","Bronze","Silver","Gold","Platinum","Diamond"][mastery]:value>=95?"Gold":value>=85?"Silver":value>=70?"Bronze":"";
    if(!tier)return "";
    return `<span class="run-medal ${tier.toLowerCase()}"><svg aria-hidden="true" viewBox="0 0 42 48">
      <path fill="currentColor" d="M10 27h22l5 20-13-6-3-10-4 10-12 6z"/>
      <path fill="#10182b" stroke="currentColor" stroke-width="2" d="M21 2 36 9v17l-15 9-15-9V9Z"/>
      <path fill="currentColor" d="m21 7 3 7 8 1-6 5 2 8-7-4-7 4 2-8-6-5 8-1z"/>
      <path fill="white" opacity=".48" d="m21 7 3 7 8 1-11 3-7 10 2-8z"/>
    </svg>${tier}</span>`;
  }
  function runReview(s,all){
    if(!eligible(s) || s.ghostId)return "";
    const result=score(s);
    if(!result)return "";
    const [title,filter]=focusMeasures[s.game] || ["Accuracy",()=>true];
    const last=prior(s,all).at(-1);
    const previous=last?score(last):null;
    const precision=focus(s,filter), previousPrecision=last?focus(last,filter):null;
    const currentChain=chain(s.trials).best;
    const previousChain=last?chain(last.trials).best:null;
    const {value,balanced}=medalScore(s,result);
    const crest=medal(value) || '<strong class="run-medal">Run complete</strong>';
    const stat=(name,value,detail)=>'<div><small>'+name+'</small><strong>'+value+'</strong>'+(previous?'<p>'+detail+'</p>':'')+'</div>';
    if(result.words!=null) return '<section class="run-review panel article"><div class="run-review-heading"><div><h2>Your broadcast</h2><p>60 seconds on air</p></div>'+crest+'</div>'+
      '<div class="run-review-stats">'+stat("Words",result.words,difference(result.words,previous?.words??null,"words"))+
      stat("Accuracy",precision+"%",difference(precision,previousPrecision,"pp"))+
      stat("Longest chain",currentChain,difference(currentChain,previousChain,"words"))+
      '</div><p class="note">Bronze takes 9 words at 70% accuracy, silver 11 at 85% and gold 12 at 95%. Records count accepted words in this mode.</p></section>';
    const goal = value>=95
      ? currentChain===s.trials.length ? "Perfect run. Can you repeat it?" : "Aim for a full chain next time."
      : value>=85 ? "Next medal · Gold at 95%" : value>=70 ? "Next medal · Silver at 85%" : "First medal · Bronze at 70%";
    const peak=Math.max(1,...s.trials.map(t=>Number.isInteger(t.level)?t.level:1));
    const points=s.game===4&&s.variant==="Packet waves"?s.trials.reduce((total,t,i,trials)=>{
      if(!t.correct)return total;
      let bonus=0;
      for(let j=i-1;j>=0&&trials[j].correct&&bonus<50;j--)bonus+=10;
      return total+100+bonus;
    },0):null;
    return '<section class="run-review panel article"><div class="run-review-heading"><div><h2>Your run</h2><p>Peak difficulty '+peak+' / 7'+
      (points===null?"":" · "+points+" points")+'</p></div>'+crest+'</div>'+
      '<div class="run-review-stats">'+stat(title,precision===null?"—":precision+"%",difference(precision,previousPrecision,"pp"))+
      stat("Longest chain",currentChain,difference(currentChain,previousChain,"correct answers"))+
      stat("Median correct response",result.ms===null?"—":result.ms+" ms",difference(result.ms,previous?.ms??null,"ms",true))+
      '</div><p class="medal-goal">'+goal+'</p><p class="note">'+(balanced?"Medals weigh detections and correct holds equally. ":"Medals are based on accuracy. ")+'Gold at 95%, silver at 85%, bronze at 70%. '+(previous?'Comparisons use your previous completed run in this mode. Difficulty may vary between runs.':'Play this mode again to compare your runs.')+'</p></section>';
  }
  function spark(points,caption,large=false,percentage=false){
    if(!points.length)return '<span class="chart-empty">Play to start your trend</span>';
    const w=large?310:116,h=large?62:26;
    const xs=points.map(p=>p.x),ys=points.map(p=>p.y);
    const lo=percentage?0:Math.min(...ys),hi=percentage?100:Math.max(...ys),dx=xs.at(-1)-xs[0];
    const xy=points.map((p,i)=>[dx?3+(p.x-xs[0])/dx*(w-6):points.length>1?3+i*(w-6)/(points.length-1):w/2,hi===lo?h/2:h-3-(p.y-lo)/(hi-lo)*(h-6)]);
    const last=xy.at(-1);
    return `<svg class="progress-spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="${caption}"><title>${caption}</title><path d="M2 ${h-2}H${w-2}" stroke="currentColor" opacity=".16"/><polyline points="${xy.map(p=>p.join(",")).join(" ")}" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="${last[0]}" cy="${last[1]}" r="2.7" fill="currentColor"/></svg>`;
  }
  function card(game,all,tier){
    // An older device can sync a written reflection after a scored Parallax run.
    // Keep those entries in history without replacing the new game's best or chart.
    const runs=ordered(all.filter(s=>s.game===game.id && !s.ghostId &&
      (game.id!==28 || s.mode==="Parallax")));
    // A guided exercise or later sync from an older device must not hide a new record.
    const edition=game.edition;
    const latest=(edition && runs.findLast(s=>s.mode===edition || s.variant===edition)) || runs.at(-1);
    if(!latest)return "";
    const group=runs.filter(s=>same(s,latest)),sc=score(latest);
    const showTime=game.lab===1 && group.some(s=>Number.isFinite(score(s)?.ms));
    const pts=group.slice(-12).map(s=>({x:Date.parse(s.date),y:sc?.words!=null?score(s)?.words:showTime?score(s)?.ms:sc?score(s)?.accuracy:s.seconds/60})).filter(p=>Number.isFinite(p.y));
    const bestScore=group.map(score).filter(Boolean).reduce((a,b)=>!a||compare(b,a)>0?b:a,null);
    // The trophy is the best medal across modes. The sparkline keeps the latest mode.
    const highest=tier==null ? runs.reduce((level,run)=>Math.max(level,grade(run)??0),0) : 0;
    const trophy=medal(highest,tier);
    return '<div class="card-trend">'+trophy+'<small>'+(bestScore?'Best '+label(bestScore):group.length+' practice sessions')+'</small>'+spark(pts,sc?.words!=null?"Accepted words per minute":showTime?"Median correct response time in milliseconds":sc?"Session accuracy trend":"Practice minutes trend",false,!!sc&&sc.words==null&&!showTime)+'</div>';
  }
  function abilities(all,games,labs){
    const runs=ordered(all).filter(s=>!s.ghostId);
    return '<section class="panel article"><h2>Ability trends</h2><p>Last 30 training days for each measure. Results combine games and levels within each ability. Compare the same game and settings for a closer look. Ghost races are excluded.</p><div class="ability-trends">'+labs.map((lab,i)=>{
      const byDay=new Map();
      for(const s of runs.filter(s=>games[s.game-1].lab===i)){
        const day=sessionDay(s),data=byDay.get(day)||{n:0,hits:0,minutes:0,times:[]};
        const scored=s.trials.filter(t=>typeof t.correct==="boolean");
        if(!scored.length || (s.game===11 && s.mode!=="Aurora Sound"))data.minutes+=s.seconds/60;
        for(const t of scored){
          data.n++;
          if(t.correct){
            data.hits++;
            if(i===1 && Number.isFinite(t.rt))data.times.push(t.rt);
          }
        }
        byDay.set(day,data);
      }
      const days=[...byDay].sort(([a],[b])=>a.localeCompare(b));
      function chart(rows,measure,unit,metric){
        const shown=rows.slice(-30);
        const pts=shown.map(([day,d])=>({x:Date.parse(day),y:measure(d)}));
        const endpoints=shown.length?shown[0][0]+" → "+shown.at(-1)[0]+" · "+Math.round(pts.at(-1).y)+unit+" "+metric:
          byDay.size?"No correct timed responses":"No completed sessions";
        return spark(pts,lab.name+" "+metric,true,unit==="%")+"<small>"+endpoints+"</small>";
      }
      const practice=days.filter(([,d])=>d.minutes>0);
      let charts="";
      if(!practice.length || days.some(([,d])=>d.n)){
        charts=i===1 ? chart(days.filter(([,d])=>d.times.length),d=>median(d.times)," ms","median response time")
          :chart(days.filter(([,d])=>d.n),d=>100*d.hits/d.n,"%","accuracy");
      }
      if(practice.length)charts+="<small>Guided practice</small>"+chart(practice,d=>d.minutes," min","practice time");
      return `<div class="ability-trend" style="--category:${lab.color}"><strong>${lab.name}</strong>${charts}</div>`;
    }).join("")+'</div></section>';
  }
  function programme(all,plan,games,icon,home=false,gameMark=()=>""){
    const now=new Date(),today=dayKey(now),runs=ordered(all),days=new Set(runs.map(sessionDay));
    const done=new Set(runs.filter(s=>sessionDay(s)===today).map(s=>s.game));
    const count=plan.filter(id=>done.has(id)).length,next=plan.find(id=>!done.has(id));
    const date=new Date(now);if(!days.has(today))date.setDate(date.getDate()-1);
    let streak=0;while(days.has(dayKey(date))){streak++;date.setDate(date.getDate()-1);}
    const complete=plan.length>0 && count===plan.length;
    const last=runs.at(-1);
    if(home){
      const href=next?"#/exercise/"+next:complete?"#/analytics":"#/programme";
      const action=next?(count?"Continue":"Start training"):complete?"Performance":"Choose games";
      const status=streak?streak+"-day streak":plan.length?plan.reduce((total,id)=>total+games[id-1].minutes,0)+" min today":"Daily training";
      return `<div class="daily-focus ${complete?"is-complete":""}">
        <div class="daily-head"><div><span class="training-streak">${icon(streak?"bolt":"clock",14)} ${status}</span>
          <h2><a href="#/programme">${complete?"Programme complete":"Today’s programme"}</a></h2></div>
          <span class="daily-ring" aria-label="${count} of ${plan.length} complete" style="--done:${100*count/(plan.length||1)}%">${count}/${plan.length}</span>
        </div>
        <div class="plan-list" data-length="${plan.length}">${plan.map((id,i)=>`<a class="arc-plan-row" href="#/exercise/${id}">
          <img alt="" src="./assets/sleeves/${id}.webp" decoding="async"><i>${done.has(id)?icon("check",14):String(i+1).padStart(2,"0")}</i>
          <strong>${games[id-1].name}</strong><small>${done.has(id)?"Done":games[id-1].minutes+" min"}${gameMark(id)}</small></a>`).join("")}</div>
        ${last?`<p>Last run · ${games[last.game-1].name} · ${comparison(last,all)}</p>`:""}
        <div class="daily-actions"><a class="arc-play" href="${href}">${action}${icon("arrow",16)}</a>
          <a class="plan-edit" href="#/programme" aria-label="Edit programme" title="Edit programme">${icon("sliders",17)}</a></div></div>`;
    }
    return `<section class="daily-focus ${complete?"is-complete":""}"><div><span class="training-streak">${icon(streak?"bolt":"clock",14)} ${streak?streak+"-day training streak":"Daily training"}</span><h2>${complete?"Programme complete!":count?"Continue today’s programme":"Start today’s programme"} <small>${count}/${plan.length}</small></h2>
      <div class="daily-segments" aria-hidden="true">${plan.map(id=>'<i class="'+(done.has(id)?'done':'')+'"></i>').join("")}</div>
      <p>${last?"Last run · "+games[last.game-1].name+" · "+comparison(last,all):"Choose a game to begin today’s sequence."}</p></div>
      <a class="arc-play" href="${next?'#/exercise/'+next:complete?'#/analytics':'#/programme'}">${icon(next?"play":"arrow",15)} ${next?games[next-1].name:complete?"View performance":"Choose games"}</a></section>`;
  }
  function celebrate(root){
    const el=root.querySelector(".daily-focus.is-complete");if(!el)return;
    const key="nf.celebrated."+(globalThis.NeuroforgeAccounts.user?.id||"guest");
    try{if(sessionStorage.getItem(key)===dayKey(new Date()))return;sessionStorage.setItem(key,dayKey(new Date()));}catch{}
    el.classList.add("celebrate");
  }
  return {letterCues,recordStatus,chain,runReview,card,best,personalRecord,abilities,grade,programme,celebrate,dayKey,sessionDay};
})();
