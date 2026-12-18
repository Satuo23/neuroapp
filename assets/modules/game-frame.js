import { esc } from "./data.js";
import { icon } from "./icons.js";
import { stageStyle } from "./stages.js";

const pad=n=>String(n).padStart(2,"0");

export function gameLaunch(game,lab,options,{help=esc(game.how),extra="",previews=[]}={}){
  const {id,name,ability,minutes,audio}=game;
  const preview=previews.length ? `<div class="game-previews" role="group" aria-label="Preview stages">
    ${previews.map(({title,detail,art},i)=>`<button type="button" data-preview="${i}" aria-pressed="${i===0}" style="--art:url(${art})">
      <strong>${esc(title)}</strong><small>${esc(detail)}</small></button>`).join("")}</div>` : "";
  return `<a class="backlink" href="#/lab/${lab.id}">${icon("back",15)} ${esc(lab.name)}</a>
    <header class="game-launch" data-launch="${id}" style="${stageStyle(id,true)}">
      <div class="game-cover" aria-hidden="true"></div>
      <div class="game-info">
        <div class="game-meta">${icon(lab.icon,17)}${esc(ability)}<span>·</span>${minutes} min${audio?icon("headphones",16):""}</div>
        <h1>${esc(name)}</h1>
        <div class="game-help">${help}</div>
        ${extra}
        <div class="game-options">${options}</div>
        <div class="entry-play">
          <button class="btn primary" data-quick data-start="${id}">${icon("play",18)} Play</button>
          <button class="btn secondary" data-start="${id}">${id===31?"Practice":"Tutorial &amp; practice"}</button>
        </div>
      </div>${preview}
    </header>`;
}

export function connectPreviews(root){
  const buttons=root.querySelectorAll("[data-preview]");
  for(const button of buttons)button.onclick=()=>{
    for(const item of buttons)item.setAttribute("aria-pressed",String(item===button));
    root.querySelector(".game-launch").style.setProperty("--panorama",button.style.getPropertyValue("--art"));
  };
}

// Every scored game uses the same navigation, status position and progress semantics.
// Long or timed sessions use a single bar, so the line stays readable on small screens.
export function gameBar(session,{detail="",time="",percent,screen=""}={}){
  const {game,practice,opt={},trials=[],index=0,total=0}=session;
  const mode=opt.mode==="Standard" ? game.ability : opt.mode;
  const state=screen || (practice?"Practice":opt.assessment?"Assessment":opt.ghost?"Ghost race":"");
  const status=[state,detail || mode].filter(Boolean).join(" · ");
  const count=time || (total ? pad(index+1)+" / "+pad(total) : "");
  const progress=percent!==undefined || total>30
    ? `<i class="game-fill" style="width:${percent??100*index/total}%"></i>`
    : Array.from({length:total},(_,i)=>{
      const state=i===index?"current":trials[i]?resultClass(trials[i]):"";
      return `<i class="${state}"></i>`;
    }).join("");
  return `<header class="game-bar">
    <a href="#/home" data-session-home aria-label="Home" title="Home">${icon("home",19)}</a>
    <strong class="game-title">${esc(game.name)}</strong>
    <div class="game-status"><div><span>${esc(status)}</span><b>${esc(count)}</b></div>
      ${progress?`<div class="game-track" aria-hidden="true">${progress}</div>`:""}
    </div>
    ${screen?"":'<button type="button" data-pause aria-label="Pause" title="Pause"><i></i></button>'}
    <button type="button" data-session-exit aria-label="End session" title="End session">${icon("close",19)}</button>
  </header>`;
}

function resultClass(record){
  return record.correct==null?"complete":record.correct?"hit":"miss";
}

export function updateProgress(host,record,session){
  const segment=host.querySelector(".game-track .current");
  if(segment)segment.className=resultClass(record);
  const fill=host.querySelector(".game-fill");
  if(fill && session.game.id!==9)fill.style.width=100*(session.index+1)/session.total+"%";
}
