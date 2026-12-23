// No roster, password or admin key goes to browser storage, URLs or analytics.
import {esc} from "../modules/data.js";
import {icon} from "../modules/icons.js";
const css=document.createElement("link");
css.rel="stylesheet";
css.href=new URL("./admin.css",import.meta.url).href;
document.head.append(css);

const number=n=>n.toLocaleString("en-AU");
const date=(v,time=false)=>v?new Date(v).toLocaleString("en-AU",{day:"numeric",month:"short",year:"numeric",
  ...(time?{hour:"numeric",minute:"2-digit"}:{})}):"No sessions";
const day=d=>new Date(d).toLocaleDateString("en-AU",{day:"numeric",month:"short",timeZone:"UTC"});
const duration=s=>s<60?Math.round(s)+"s":s<3600?Math.floor(s/60)+"m":Math.floor(s/3600)+"h "+Math.floor(s%3600/60)+"m";
const accuracy=row=>row.scored?Math.round(100*row.correct/row.scored)+"%":"—";
const choices=(labels,value)=>Object.entries(labels).map(([k,v])=>
  `<option value="${k}" ${String(value)===k?"selected":""}>${esc(v)}</option>`).join("");
const filters={all:"All players",active:"Played in past week",inactive:"No play in past week",paid:"Paid Pro",granted:"Complimentary",free:"Free"};
const sorts={recent:"Last played",name:"Username A–Z",sessions:"Most sessions"};
const periods={7:"7 days",30:"30 days",90:"90 days",365:"365 days",forever:"No expiry"};
const reasons={gift:"Gift",support:"Player support",team:"Team access",promotion:"Promotion",correction:"Correction"};
const ends=until=>until===null?"No expiry":"Until "+date(until,true);
const avatar=name=>`<span class="ad-avatar" aria-hidden="true">${esc(name.slice(0,2).toUpperCase())}</span>`;
const plan=r=>`<span class="ad-chip ${r.paid?"paid":r.grant?"gift":""}">${r.paid?"Paid Pro":r.grant?"Complimentary":r.manage?"Billing pending":"Free"}</span>`;
function pagination(page,total){
  const n=Math.max(1,Math.ceil(total/20));
  return `<div class="ad-pages"><span>${number(total)} ${total===1?"result":"results"}</span>
    <span>Page ${page} of ${n}</span>
    <button data-page="${page-1}" aria-label="Previous page" ${page===1?"disabled":""}>${icon("back",17)}</button>
    <button data-page="${page+1}" aria-label="Next page" ${page>=n?"disabled":""}>${icon("arrow",17)}</button></div>`;
}

function overview(r){
  const metrics=[["all","players","All players",r.total],["active","activity","Active · 7 days",r.active],
    ["paid","star","Paid Pro",r.paid],["granted","ticket","Complimentary",r.granted]];
  return `<section class="ad-overview" aria-label="All players">
    <div class="ad-metrics">${metrics.map(([filter,ic,title,value])=>
      `<button data-filter-plan="${filter}"><span>${icon(ic,16)}${title}</span><b>${number(value)}</b></button>`).join("")}</div>
    <div class="ad-trend"><div class="ad-line"><strong>Daily activity</strong>
      <select aria-label="Daily activity metric" data-chart><option value="sessions">Sessions</option><option value="players">Players</option></select></div>
      <div data-bars></div></div></section>
    <p class="ad-footnote">${number(r.sessions)} saved sessions across all accounts. Activity counts exclude guest play on unsynced devices.</p>`;
}
function chart(box,trend,field){
  const max=Math.max(1,...trend.map(row=>row[field]));
  const legend=r=>day(r.day)+" · "+r.sessions+" sessions · "+r.players+" players";
  box.innerHTML=`<div class="ad-bars">${trend.map((r,i)=>
    `<button data-day="${i}" aria-label="${legend(r)}"><span style="height:${100*r[field]/max}%"></span></button>`).join("")}</div>
    <div class="ad-line"><small data-day-label></small><small>14 days · UTC</small></div>`;
  const label=box.querySelector("[data-day-label]");
  const show=i=>label.textContent=legend(trend[i]);
  for(const b of box.querySelectorAll("button"))b.onpointerenter=b.onfocus=b.onclick=()=>show(b.dataset.day);
  show(13);
}
function directory(r){
  return `<div class="ad-row ad-cols"><span>Player</span><span>Access</span><span>Sessions</span><span>Time played</span><span>Last played</span></div>
    ${r.rows.map((row,i)=>`<button class="ad-row" data-player="${i}">
      <span class="ad-user">${avatar(row.name)}<strong>${esc(row.name)}</strong></span>
      <span>${plan(row)}</span><span>${number(row.sessions)}<i> sessions</i></span>
      <span>${duration(row.seconds)}</span><span>${date(row.lastAt)}</span>${icon("chev",15)}</button>`).join("")||
    '<p class="ad-empty">No matching players. Try another username or filter.</p>'}
    ${pagination(r.page,r.matches)}`;
}
function grantPanel(p){
  const billing=p.paid||p.manage;
  return `<h3>Complimentary Pro</h3>
    <p>${p.grant?esc(ends(p.grant.until))+". ":""}${billing?
      "Stripe manages this subscription. Paid access and billing stay unchanged.":"Unlock all Pro features without charging this player."}</p>
    ${billing?"":`<label>Access period<select name="days">${choices(periods,30)}</select></label>`}
    ${!billing||p.grant?`<label>Reason<select name="reason">${choices(reasons,p.grant?"support":"gift")}</select></label>`:""}
    ${billing?"":`<button class="ad-primary" data-admin-review>${p.grant?"Change duration":"Grant Pro"} ${icon("arrow",17)}</button>`}
    ${p.grant?'<button data-admin-revoke class="ad-danger">Revoke complimentary Pro</button>':""}`;
}
function details(p,games){
  const stats=[["Sessions",number(p.sessions)],["Completed",number(p.completed)],["Time played",duration(p.seconds)],["Accuracy",accuracy(p)]];
  return `<section data-admin-detail>
    <button data-return>${icon("back",15)} All players</button>
    <div class="ad-profile">${avatar(p.name)}<div><h2>${esc(p.name)}</h2><p>${p.lastAt?"Last played "+date(p.lastAt,true):"No sessions yet"}</p></div>${plan(p)}</div>
    <div class="ad-split"><div>
      <div class="ad-totals">${stats.map(([label,value])=>`<div><small>${label}</small><strong>${value}</strong></div>`).join("")}</div>
      <div class="ad-card"><h3>By game</h3><div class="ad-game ad-cols"><span>Game</span><span>Sessions</span><span>Time</span><span>Accuracy</span></div>
      ${p.games.map(g=>`<div class="ad-game"><strong>${esc(games[g.game-1]?.name||"Game "+g.game)}</strong><span>${g.sessions}</span><span>${duration(g.seconds)}</span><span>${accuracy(g)}</span></div>`).join("")||'<p class="ad-empty">Game stats appear after the first saved session.</p>'}
      <p>Accuracy counts correct answers out of scored trials. Practice and unscored responses are excluded.</p></div>
    </div><section class="ad-card" data-grant aria-label="Complimentary access">${grantPanel(p)}</section></div></section>`;
}
function history(r){
  return `<div class="ad-card"><h2>Access history</h2><p>Manual Pro changes, newest first. Times are shown in your local time zone.</p>
    ${r.rows.map(row=>`<div class="ad-entry">
      <div><strong>${esc(row.target??"Deleted player")}</strong><small>${esc(reasons[row.reason])} · by ${esc(row.actor??"Deleted admin")}</small></div>
      <div><b>${({grant:"Granted",update:"Updated",revoke:"Revoked"})[row.action]}</b><small>${row.action==="revoke"?"":ends(row.until)}</small></div>
      <time>${date(row.at,true)}</time></div>`).join("")||'<p class="ad-empty">No complimentary Pro changes yet.</p>'}
    ${pagination(r.page,r.total)}</div>`;
}

export function openAdmin(box,accounts,games){
  const owner=accounts.user.id;
  const find=s=>box.querySelector(s);
  let key,expiry,deadline,searchTimer,revision=0,view,listing,player,writing=false;
  let params={q:"",filter:"all",sort:"recent",page:1};
  let auditPage=1,field="sessions";
  const controller=new AbortController();
  function clear(){
    const old=key;
    key=null;listing=null;player=null;view=null;revision++;writing=false;
    clearTimeout(expiry);
    clearTimeout(searchTimer);
    params={q:"",filter:"all",sort:"recent",page:1};
    auditPage=1;
    box.replaceChildren();
    if(old)void accounts.request("admin/lock",{owner,key:old}).catch(()=>{});
  }
  function locked(message=""){
    clear();
    box.innerHTML=`<section class="ad-lock ad-card">
      <div class="ad-key">${icon("lock",24)}</div>
      <small>OWNER ACCESS</small><h1>Admin panel</h1>
      <p>Confirm your password to manage Cereora as <strong>${esc(accounts.user.name)}</strong>. The panel locks after ten minutes.</p>
      <form data-admin-unlock method="post">
        <input type="hidden" name="username" autocomplete="username" value="${esc(accounts.user.name)}">
        <label>Current password<input name="password" autocomplete="current-password" type="password" required></label>
        <button class="ad-primary" type="submit">Unlock panel ${icon("arrow",18)}</button>
      </form><p class="ad-error" role="status">${esc(message)}</p><a href="#/account">Back to account</a></section>`;
    const form=find("form");
    form.onsubmit=async event=>{
      event.preventDefault();
      const input=form.elements.password,submit=form.querySelector("button");
      if(submit.disabled)return;
      submit.disabled=true;
      const note=find('[role="status"]');
      note.textContent="Checking…";
      const task=accounts.request("admin/unlock",{owner,password:input.value});
      input.value="";
      try{
        const unlocked=await task;
        if(!form.isConnected||controller.signal.aborted)return;
        key=unlocked.key;
        deadline=Date.now()+unlocked.lifetime;
        expiry=setTimeout(()=>locked("Session ended. Enter your password to continue."),unlocked.lifetime);
        workspace();
      }catch(e){
        submit.disabled=false;note.textContent=e.message;input.focus();
      }
    };
  }
  function workspace(){
    box.innerHTML=`<header class="ad-top"><div><small>ADMIN PANEL</small><h1>Player management</h1></div>
      <button data-admin-lock>${icon("lock",16)} Lock</button></header>
      <div class="ad-nav"><button data-list>${icon("players",18)} Players</button>
        <button data-admin-audit>${icon("history",18)} History</button>
        <button data-refresh>${icon("repeat",17)} Refresh</button></div>
      <div data-message role="status"></div><div data-panel></div>`;
    find("[data-admin-lock]").onclick=()=>locked();
    find("[data-admin-audit]").onclick=()=>audit(1);
    find("[data-list]").onclick=()=>players();
    find("[data-refresh]").onclick=()=>view==="audit"?audit(auditPage):view==="detail"?show(player.id):players();
    players();
  }
  function message(text="",error=false){
    const el=find("[data-message]");
    if(el){el.textContent=text;el.classList.toggle("ad-error",error);}
  }
  function changeView(next){
    view=next;
    find("[data-admin-audit]").setAttribute("aria-pressed",String(next==="audit"));
    find("[data-list]").setAttribute("aria-pressed",String(next!=="audit"));
  }
  async function load(action,data,done){
    if(!key||writing)return;
    clearTimeout(searchTimer);
    const ticket=++revision;
    message("Loading…");
    try{
      const response=await accounts.request("admin/"+action,{...data,owner,key});
      if(ticket!==revision)return;
      message();
      done(response);
    }catch(e){
      if(ticket!==revision)return;
      if(e.status===401||e.status===403)locked(e.message);
      else message(e.message,true);
    }
  }
  function pages(go){
    for(const b of box.querySelectorAll("[data-page]"))b.onclick=()=>go(Number(b.dataset.page));
  }
  function players(){
    if(writing)return;
    changeView("players");player=null;
    find("[data-panel]").innerHTML=`<div data-overview></div>
      <section class="ad-directory"><div class="ad-line ad-tools">
        <label>${icon("search",17)}<input data-admin-search type="search" placeholder="Search usernames" aria-label="Search usernames" maxlength="32" autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(params.q)}"></label>
        <select data-plan-filter aria-label="Filter players">${choices(filters,params.filter)}</select>
        <select data-order aria-label="Sort players">${choices(sorts,params.sort)}</select></div>
        <div data-results></div></section>`;
    const search=find("[data-admin-search]");
    search.oninput=()=>{
      params.q=search.value;params.page=1;revision++;
      clearTimeout(searchTimer);
      find("[data-results]").replaceChildren();
      searchTimer=setTimeout(getList,220);
    };
    find("[data-order]").onchange=e=>{params.sort=e.target.value;params.page=1;getList();};
    find("[data-plan-filter]").onchange=e=>{params.filter=e.target.value;params.page=1;getList();};
    getList();
  }
  function getList(){
    load("players",params,r=>{
      listing=r;params.page=r.page;
      find("[data-overview]").innerHTML=overview(r);
      const select=find("[data-chart]");
      select.value=field;
      select.onchange=()=>{field=select.value;chart(find("[data-bars]"),r.trend,field);};
      select.onchange();
      for(const b of box.querySelectorAll("[data-filter-plan]")){
        b.setAttribute("aria-pressed",String(params.filter===b.dataset.filterPlan));
        b.onclick=()=>{params={...params,q:"",filter:b.dataset.filterPlan,page:1};players();};
      }
      find("[data-results]").innerHTML=directory(r);
      for(const row of box.querySelectorAll("[data-player]"))row.onclick=()=>show(listing.rows[Number(row.dataset.player)].id);
      pages(page=>{params.page=page;getList();find(".ad-directory").scrollIntoView({block:"start"});});
    });
  }
  function show(target,notice=""){
    load("player",{target},r=>{
      changeView("detail");player=r;
      find("[data-panel]").innerHTML=details(r,games);
      find("[data-return]").onclick=players;
      bindGrant();
      message(notice);
      window.scrollTo(0,0);
    });
  }
  function bindGrant(){
    const grant=find("[data-grant]");
    const review=revoke=>{
      const choice=grant.querySelector("[name=days]")?.value;
      const days=revoke?"revoke":choice==="forever"?choice:Number(choice);
      const reason=grant.querySelector("[name=reason]").value;
      const action=revoke?"Revoke complimentary Pro":player.grant?"Replace access period":"Grant complimentary Pro";
      grant.innerHTML=`<h3>${action}?</h3><p>Player <strong>${esc(player.name)}</strong></p>
        <p>${revoke?"The grant will end immediately.":days==="forever"?"Access will last until revoked.":"Access will last "+periods[days]+" from now."} ${reasons[reason]}. No Stripe charges or subscription changes.</p>
        <button class="${revoke?"ad-danger":"ad-primary"}" data-admin-confirm>Confirm ${revoke?"revocation":player.grant?"change":"grant"}</button>
        <button data-cancel>Cancel</button>`;
      find("[data-cancel]").onclick=()=>{grant.innerHTML=grantPanel(player);bindGrant();};
      find("[data-admin-confirm]").onclick=()=>commit({target:player.id,version:player.grant?.version??null,days,reason});
      find("[data-admin-confirm]").focus();
    };
    if(find("[data-admin-review]"))find("[data-admin-review]").onclick=()=>review(false);
    if(find("[data-admin-revoke]"))find("[data-admin-revoke]").onclick=()=>review(true);
  }
  async function commit(data){
    if(!key||writing)return;
    const ticket=++revision;
    writing=true;
    for(const b of box.querySelectorAll("button:not([data-admin-lock])"))b.disabled=true;
    message("Saving change…");
    let notice;
    try{
      await accounts.request("admin/change",{owner,key,...data});
      notice=data.days==="revoke"?"Complimentary access revoked.":"Complimentary access saved.";
    }catch(e){
      if(ticket!==revision)return;
      if(e.status===401||e.status===403)return locked(e.message);
      notice=e.temporary?"The reply was interrupted. Check the current access and history before retrying.":e.message;
    }
    if(ticket!==revision)return;
    writing=false;
    for(const b of box.querySelectorAll(".ad-nav button"))b.disabled=false;
    find("[data-grant]").textContent=notice;
    await show(data.target,notice);
  }
  function audit(page){
    load("audit",{page},r=>{
      changeView("audit");auditPage=r.page;player=null;
      find("[data-panel]").innerHTML=history(r);
      pages(audit);window.scrollTo(0,0);
    });
  }
  window.addEventListener("pagehide",()=>clear(),{signal:controller.signal});
  document.addEventListener("visibilitychange",()=>{
    if(key&&Date.now()>=deadline)locked("Session ended. Enter your password to continue.");
  },{signal:controller.signal});
  locked();
  return ()=>{controller.abort();clear();};
}
