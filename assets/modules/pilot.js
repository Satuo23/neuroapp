import { activeGames, games,labs,esc,settings } from "./data.js";
import { icon } from "./icons.js";
import { badges,missions,nextMastery,rank,styleFor,styles,tiers,xpStep } from "./career.js";
import { raceDock,raceHistory } from "./race-view.js";

const engravings = {
  rocket:'<path d="M37 68 49 33 52 27 55 33 67 68 52 61Z"/><path d="m49 65 3 10 3-10z"/><path fill="#121633" d="m48 51 4-13 4 13-4-2Z"/>',
  orbit:'<circle cx="52" cy="52" r="15"/><ellipse transform="rotate(-30 52 52)" cx="52" cy="52" rx="28" ry="8" stroke="#141630" stroke-width="6" fill="none"/><ellipse transform="rotate(-30 52 52)" cx="52" cy="52" rx="28" ry="8" stroke="currentColor" stroke-width="2.5" fill="none"/>',
  bolt:'<path d="M57 28 32 56H48L45 76 71 45H56Z"/>',
  ghost:'<path fill-rule="evenodd" d="M34 72V49a18 18 0 0 1 36 0v23l-9-7-9 7-9-7ZM41 45v10h7v-7Zm22 0-7 3v7h7Z"/>',
  sun:'<circle cx="52" cy="52" r="13"/><path d="M52 27v8m0 34v8M27 52h8m34 0h8M34 34l6 6m24 24 6 6M34 70l6-6m24-24 6-6" stroke="currentColor" stroke-width="4"/>',
  stars:'<path d="m48 30 5 16 16 6-16 6-5 16-6-16-15-6 15-6zm19 0 2 6 7 2-7 2-2 6-2-6-7-2 7-2zm-1 29 2 5 6 2-6 2-2 5-2-5-5-2 5-2z"/>',
  crown:'<path d="m30 39 13 9 9-15 9 15 13-9-6 22H36Zm7 25h30v5H37Z"/>',
  gem:'<path d="m29 47 10-11h26l10 11-23 24Z"/><path d="m29 47h46m-23 24L42 47l10-12 10 12-10 24" stroke="#2e2251" stroke-width="2.4" fill="none"/>'
};
export const stamp=(key,color)=>`<svg aria-hidden="true" class="pilot-stamp" viewBox="0 0 104 104" style="color:${color}">
  <path d="m5 40 10-6 6 13 2 26L8 55l8 4ZM99 40l-10-6-6 13-2 26 15-18-8 4Z" fill="currentColor" opacity=".7"/>
  <path fill="#151c36" stroke="currentColor" stroke-width="2" d="M52 5 89 26V72L52 98 15 72V26Z"/>
  <path fill="currentColor" d="m16 26 36-20 36 20-36 9Z" opacity=".8"/>
  <path fill="currentColor" d="m16 27 36 14v56L16 72Z" opacity=".35"/>
  <path fill="currentColor" d="m16 72 36 14 36-14-36 25Z" opacity=".6"/>
  <path fill="#fff" opacity=".55" d="M17 26 52 6v11Z"/>
  <path fill="#10172b" stroke="currentColor" d="M52 15 83 32V69L52 89 21 69V32Z"/>
  <circle cx="52" cy="52" r="28" fill="currentColor" opacity=".12"/>
  <circle cx="52" cy="52" r="29" fill="none" stroke="currentColor" opacity=".7" stroke-dasharray="1 4"/>
  <g fill="currentColor">${engravings[key]}</g></svg>`;

const bar=(value,max)=>`<div class="pilot-bar" aria-hidden="true"><i style="width:${Math.min(100,value/max*100)}%"></i></div>`;
const meter=(xp,level)=>`<div class="pilot-meter">
  <span>Level ${level}</span><span>${xp%xpStep} / ${xpStep} XP</span>${bar(xp%xpStep,xpStep)}</div>`;
const tally=(n,goal)=>Math.min(n,goal)+" / "+goal;
const pinned=c=>badges.find(b=>c.earned.has(b.key) && settings.insignia===b.key);
export function pilotLink(c) {
  const badge=pinned(c)||badges[0];
  return `<a href="#/profile" class="pilot-link">${stamp(badge.icon,badge.metal)}
    <div><b>Player profile</b><span>Level ${c.level} · ${c.xp} XP</span>${bar(c.xp%xpStep,xpStep)}</div>${icon("chev",15)}</a>`;
}

function weekPanel(c) {
  const day=new Date(c.weekStart+"T12:00:00Z");
  const label=()=>day.toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
  const from=label();day.setUTCDate(day.getUTCDate()+6);
  const played=new Set(c.runs.filter(s=>globalThis.NeuroforgeProgress.sessionDay(s)>=c.weekStart).map(s=>s.game));
  const fresh=activeGames.find(g=>!played.has(g.id));
  return `<section class="pilot-panel pilot-week"><div class="pilot-kicker">${icon("calendar",14)} ${from} – ${label()}</div>
    <h2>Weekly missions</h2>
    ${missions.map(m=>{
      const n=c.week[m.key],done=n>=m.goal;
      return `<a href="#/exercise/${m.key==="games" && fresh ? fresh.id : m.game}" class="pilot-mission ${done?"is-earned":""}">
      ${stamp(m.icon,done?"#90f6ba":"#94c4ff")}
      <div><b>${m.name}</b><span>${m.detail}</span>${bar(n,m.goal)}</div>
      <div><b>${done?"✓ +30 XP":"+30 XP"}</b><span>${done?"Complete":tally(n,m.goal)}</span></div>
      </a>`;
    }).join("")}</section>`;
}

function badgeShelf(c) {
  const active=pinned(c);
  return `<section class="pilot-shelf"><h2>Badge collection <span>${c.earned.size} / ${badges.length}</span></h2>
    <p>Pin an earned badge to your profile and home screen.</p>
    <div class="pilot-badges">${badges.map(b=>{
      const day=c.earned.get(b.key),current=c.totals[b.key];
      return `<article class="pilot-badge ${day?"is-earned":""}" style="--metal:${b.metal}">
        ${stamp(b.icon,b.metal)}
        <div><h3>${b.name}</h3><p>${b.detail}</p>
        <small>${day?"Earned · "+day:tally(current,b.goal)}</small></div>
        ${day?`<button type="button" data-insignia="${b.key}" aria-pressed="${active===b}" aria-label="Pin ${b.name} badge">${active===b?"✓ Pinned":"Pin badge"}</button>`:""}
        </article>`;
    }).join("")}</div></section>`;
}

function mastery(c) {
  return `<section class="pilot-shelf"><h2>Game mastery <span>${activeGames.filter(g=>c.gamesPlayed.has(g.id)).length} / ${activeGames.length} played</span></h2>
    <p>Bronze starts at 70%, Silver at 85% and Gold at 95%. Earn three Gold runs for Platinum and five across at least three days for Diamond. Guided exercises track days of practice.</p>
    <div class="pilot-filter" aria-label="Filter games">${["All","Attention","Speed","Language","Flexibility","Observer"].map((name,i)=>`<button type="button" data-mastery-filter="${i-1}" aria-pressed="${!i}">${name}</button>`).join("")}</div>
    <div class="pilot-mastery">${activeGames.slice().sort((a,b)=>(c.gamesPlayed.get(b.id)?.runs||0)-(c.gamesPlayed.get(a.id)?.runs||0)).map(game=>{
      const r=c.gamesPlayed.get(game.id);
      const tier=r?.tier||0, color=["#96a8c8","#efa880","#d1e2f6","#ffda83","#88f4dc","#d6abff"][tier];
      return `<a href="#/exercise/${game.id}" data-mastery-lab="${game.lab}" style="--metal:${color}">
        ${tier?stamp(tier===5?"gem":tier>2?"crown":"stars",color):icon(labs[game.lab].icon,26)}
        <div><small>${r?(r.best===null?"Practice":tiers[tier])+" · "+r.runs+(r.runs===1?" run":" runs"):"New game"}</small>
        <b>${esc(game.name)}</b><span>${nextMastery(r)}</span></div>${icon("chev",14)}</a>`;
    }).join("")}</div></section>`;
}

function collection(c) {
  const current=styleFor(settings.finish,c.level);
  const library=globalThis.NeuroforgeWorkspace;
  return `<section class="pilot-shelf"><h2>Card finishes</h2><p>Choose how your collection looks in the Cognitive Lab. Each new finish unlocks for all ${activeGames.length} games.</p>
    <div class="pilot-styles">${styles.map((style,i)=>{
      const active=current===style,locked=c.level<style.level;
      const g=games[[15,5,17,28][i]],palette=library.cardPalette(g.id);
      return `<button type="button" data-finish="${style.id}" aria-pressed="${active}" ${locked?"disabled":""}>
        <span class="foil-sample" style="--card-primary:${palette.primary};--card-secondary:${palette.secondary}">${library.cardArt(g)}</span>
        <b>${style.name}</b><span>${style.description}</span>
        <strong>${active?"✓ Equipped":locked?"Unlock at level "+style.level:"Equip finish"}</strong></button>`;
    }).join("")}</div><a class="pilot-more" href="#/home">View game library ${icon("arrow",16)}</a>
    <small role="status" data-sync-status></small></section>`;
}

export function profileView(c,section,user,trophies=0) {
  const badge=pinned(c);
  const name=user?.name||settings.name||"Guest";
  const pages={overview:"Overview",mastery:"Mastery",styles:"Card finishes",races:"Ghost races"};
  const tab=Object.hasOwn(pages,section)?section:"overview";
  const stats=[[c.totals.runs,"Sessions"],[c.days,"Active days"],[c.earned.size+trophies,"Badges"],[c.totals.wins,"Ghost wins"]];
  return `<div class="pilot">
    <section class="pilot-hero">
      <div class="pilot-kicker">${icon("star",15)} Player profile</div>
      <div class="pilot-name">${badge?`<span role="img" aria-label="${badge.name} badge">${stamp(badge.icon,badge.metal)}</span>`:""}<h1>${esc(name)}</h1></div><div class="pilot-rank">${rank(c.level)} <span>·</span> ${c.xp.toLocaleString()} XP</div>
      ${meter(c.xp,c.level)}
      <div class="pilot-stats">${stats.map(([v,k])=>`<div><b>${v}</b><span>${k}</span></div>`).join("")}</div>
    </section>
    <nav class="pilot-nav" aria-label="Profile">${Object.entries(pages).map(([key,label])=>`<a href="#/profile/${key}" ${tab===key?'aria-current="page"':""}>${label}</a>`).join("")}</nav>
    ${tab==="overview"?`<div class="pilot-pair">${weekPanel(c)}${raceDock(c.runs)}</div>${badgeShelf(c)}`:
      tab==="mastery"?mastery(c):tab==="styles"?collection(c):`<div class="pilot-pair">${raceDock(c.runs)}${raceHistory(c.races)||'<section class="pilot-panel"><h2>Your race log</h2><p>Your first completed race will appear here. Replay each round and track your accuracy, time and consistency.</p></section>'}</div>`}
    <details class="pilot-rules"><summary>How XP and races work</summary>
      <p>Complete a session for 40 XP, plus up to 40 for accuracy. Your first finish each day earns 10 extra, each weekly mission earns 30, and winning a ghost race adds 20. Every 200 XP earns a level. Your past completed sessions count. Tutorials, assessments and unfinished sessions are excluded.</p>
      <p>Medals and XP weight detection and correct holds equally when both are present in signal games. Missions reset on Monday. Badges and mastery stay unlocked.</p>
      <p>Race your last completed run for each compatible mode, or open an older result to challenge it. Difficulty follows the recorded level in each round. Questions can vary. Most correct wins, then lower median correct time. Ghost races leave your adaptive level and training records separate. Timing can vary by device.</p>
    </details>
    <a class="pilot-more" href="#/account">${user?"Manage training account":"Guest profile · Sign in to sync"} ${icon("arrow",16)}</a>
    ${!user?'<p class="pilot-note">Guest progress stays in this browser. After signing in, use Import guest progress to transfer your games.</p>':""}
  </div>`;
}

export function rewards(award) {
  if (!award)return "";
  const {gain,first,level,xp,prevLevel,tier,prevTier,unlocks,completed,style,accuracy,race}=award;
  const credits=["40 finish",accuracy?accuracy+" accuracy":"",first?"10 first today":"",race?.outcome===1?"20 race win":"",...completed.map(m=>"30 "+m.name)].filter(Boolean);
  const highlights=[
    ...unlocks.map(b=>stamp(b.icon,b.metal)+"Badge earned · "+b.name),
    ...(tier>prevTier?[stamp("crown","#ffda83")+tiers[tier]+" mastery"]:[]),
  ];
  return `<section class="pilot-reward">
    <a href="#/profile" class="pilot-reward-row">
      <div>${stamp(level>prevLevel?"stars":"rocket","#96f6e1")}<div><strong>+${gain} XP</strong><small>${level>prevLevel?"Level up · ":""}${rank(level)}</small></div></div>
      ${meter(xp,level)}${icon("chev",16)}
    </a>
    ${highlights.length||style?`<div class="pilot-loot">${highlights.map(h=>`<span>${h}</span>`).join("")}
      ${style?`<a href="#/profile/styles">Equip ${style.name} ${icon("arrow",14)}</a>`:""}</div>`:""}
    <details><summary>XP breakdown</summary><p>${credits.join(" + ")}</p><p>${award.next}</p></details>
  </section>`;
}
