import { esc, settings } from "../modules/data.js";
import { icon } from "../modules/icons.js";
import { gameBar } from "../modules/game-frame.js";
import { totalFor } from "../modules/races.js";
import { ghostHud } from "../modules/race-view.js";

const chapters={
  11:["Aurora Sound",3,["Select","Switch","Both"]],
  26:["Sky Ferry",3,["Read the test","Find the rule","Route cargo"]],
  30:["Star Atlas",3,["Identify","Connect","Repair"]],
  34:["Skyline Studio",2,["Rebuild","Grammar","Clarity"]],
  39:["Lantern Archive",3,["Match","Context","Recall"]]
};
const soundscape="Set a comfortable mix of three sounds. Follow the focus cue and count the tones at the end of each phase. You can leave the observation blank.";
const plans={
  Reconstruction:"Read the brief, then tap the phrase tiles in order to build a sentence that says exactly what happened.",
  Grammar:"Pair each verb with its subject. Ignore nearby nouns that belong to a different phrase.",
  Clarity:"Pick the revision that makes the meaning clear and keeps every fact in the brief."
};
function stats(s){
  if(s.practice)return '<span>Practice · No score saved</span>';
  if(s.opt.ghost)return ghostHud(s);
  let hits=0,chain=0;
  for(const r of s.trials){if(r.correct){hits++;chain++}else chain=0}
  return '<span>'+icon("check",16)+'<b>'+hits+'</b> correct</span><span>'+icon("bolt",15)+'<b>'+chain+'</b> streak</span>';
}
function preview(root,id,mod){
  const card=root.querySelector('[data-launch="'+id+'"]');
  const [title,,steps]=chapters[id];
  const mode=card.querySelector('#mode'),help=card.querySelector('.game-help'),meta=card.querySelector('.game-meta');
  const original=help.textContent;
  card.classList.add('ms-launch');
  card.dataset.ms=id;
  if(settings.motion)card.classList.add("ms-still");
  card.querySelector('.game-cover').innerHTML='<div class="ms-art">'+(mod.hero?.()||'')+'</div>';
  const heading=card.querySelector('h1'),name=heading.textContent;
  const tags=document.createElement("div");
  tags.className="ms-tags";
  tags.innerHTML=steps.map((step,i)=>'<span><b>0'+(i+1)+'</b>'+esc(step)+'</span>').join("");
  help.after(tags);
  function update(){
    const guided=id===11 && mode.value!==title;
    tags.hidden=guided;
    heading.innerHTML='<small>'+esc(guided?"Guided listening":title)+'</small>'+esc(name);
    help.textContent=guided?soundscape:id===34?plans[mode.value]:original;
    meta.innerHTML=icon(guided||id===11?"headphones":"play",16)+(guided?esc(mode.value):totalFor(id,mode.value)+" rounds · Scored");
  }
  mode.addEventListener('change',update);
  update();
}

export function makeScene(id,mod){
  const [title,practice]=chapters[id];
  return {
    title,practice,stats,trial:mod.trial,schedule:mod.schedule,
    preview:root=>preview(root,id,mod),
    instructions:(game,mode)=>id===34?plans[mode]:game.how,
    screen(s,t){
      return gameBar(s,{detail:title})+
        '<section class="ms-play'+(settings.motion?' ms-still':'')+'" data-ms="'+id+'">'+
        '<div class="ms-scroll"><header class="ms-heading"><h2 id="prompt" aria-live="polite">'+esc(t.prompt)+'</h2>'+
        (t.hint?'<p>'+esc(t.hint)+'</p>':'')+'</header>'+
        '<div id="responses" class="ms-board">'+mod.board(s,t)+'</div></div>'+
        '<div class="ms-dock"><div class="trialmessage" role="status"></div><div class="ms-result"></div>'+
        '<div class="round-footer">'+stats(s)+'</div></div></section>';
    },
    connect(v,t,s){
      mod.setup(v,t,s);
    },
    reveal(area,t,rec,s,next){
      area.dataset.result=rec.correct?"hit":"miss";
      area.querySelector('.trialmessage').textContent='';
      for(const el of area.querySelectorAll('.ms-board button')) {
        el.disabled=true;
        if(!t.check && el.hasAttribute('data-choice')){
          const k=Number(el.dataset.choice);
          if(k===t.answer)el.classList.add('ms-answer');
          else if(t.choices[k]===rec.choice)el.classList.add('ms-miss');
        }
      }
      mod.feedback?.(area,t,rec,s);
      const last=s.index+1===s.total;
      const button=last?(s.practice?"Finish practice":"See results"):"Next";
      const label=rec.correct?"Correct":t.check?"Review":(t.ruleType==="Repair"?"Broken link · ":"Answer · ")+t.choices[t.answer];
      const result=area.querySelector(".ms-result");
      result.innerHTML='<div role="status"><strong>'+esc(label)+'</strong>'+
        (t.explanation?'<p>'+esc(t.explanation)+'</p>':'')+
        '</div><button type="button" data-next>'+button+icon("arrow",16)+'</button>';
      const proceed=result.querySelector("[data-next]");
      proceed.onclick=()=>{proceed.disabled=true;next()};
      proceed.focus({preventScroll:true});
    }
  };
}
