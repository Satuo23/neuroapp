globalThis.NeuroforgeWorkspace = (() => {
  const categories = ["Attention", "Speed", "Language", "Flexibility", "Observer"];
  const covers = {
    1:"arcade/prism.png", 2:"expeditions/focus.svg", 8:"expeditions/reset.svg", 6:"field-art/station.webp",
    12:"arcade/wave.png", 14:"arcade/wave.png", 16:"raceway/poster.webp",
    17:"field-art/optics.webp", 18:"field-art/vault.webp", 24:"arcade/cube.png",
    29:"reactor-chamber.webp", 32:"night-newsroom.webp", 42:"arcade/orbit.png"
  };
  const cover = (game,art) => covers[game.id] ? "./assets/" + covers[game.id] : art[`game-${game.id}.webp`];
  // Engrave additional metalwork as this game gains mastery. Keep the cover visible.
  function engraving(rank){
    if(!rank)return "";
    const edge='<path d="M0 57V18L19 1h75m172 0h75l18 18v38m0 90v41l-18 17h-75m-172 0H19L1 187v-40"/>';
    const stars=Array.from({length:18},(_,i)=>
      `<path transform="rotate(${20*i} 180 103)" d="m180 7 3 7-3 3-3-3Z"/>`).join("");
    return `<svg class="ft-engraving" aria-hidden="true" viewBox="0 0 360 206" preserveAspectRatio="none">
      <g stroke="currentColor" stroke-width="2.5" fill="none">${edge}
        ${rank>1?'<path d="M6 34V22L22 6h41m234 0h41l16 16v12m0 137v13l-16 16h-41m-234 0H22L6 184v-13"/>':""}
        ${rank>2?'<path d="M94 1h30l9 7h30l17 11 17-11h30l9-7h30M94 205h30l9-7h30l17-11 17 11h30l9 7h30"/>':""}</g>
      <g fill="currentColor">${rank>=3?'<path d="m180 2 6 5-6 5-6-5zm0 192 6 5-6 5-6-5z"/>':""}
      ${rank>=4?'<g class="ft-stars" opacity=".75">'+stars+'</g>':""}
      ${rank===5?'<path d="m0 66 9 19 4 18-4 18-9 19zm360 0-9 19-4 18 4 18 9 19z"/><path d="M19 76l4 22 10 5-10 5-4 22-4-22-9-5 9-5zm322 0 4 22 10 5-10 5-4 22-4-22-9-5 9-5z"/>':""}</g>
    </svg>`;
  }
  const features = [
    [16, "Launch on the signal and race to orbit in ten reactions."],
    [32, "Read the clues and uncover the story behind the headlines."],
    [29, "Power the reactor with synonyms, opposites, and words in context."]
  ];
  const spotlight=[
    ["other","The Other You","Meet your digital double"],
    ["mimic","The Mimic","Find the impostor",20],
    ["alien","Alien Intelligence","Discover the hidden rule",25]
  ];
  function gameLink(id,canPlay){
    const full=canPlay(id),sample=!full&&id===20;
    return {url:full||sample?"#/exercise/"+id:"#/membership",
      action:full?"Play":sample?"Try level 1":"Explore Pro",badge:full?"":sample?"Level 1 free":"Pro"};
  }
  // The library opens the adventure. The Classic launch screen still uses game.how.
  function cardInstructions(game) {
    if (game.id===25) return "Offer objects to Sora. Change one trait at a time to discover its rule, then teach it yours.";
    return game.how;
  }
  function render({games, activeGames=games, plan, all, progress, icon, esc, finish, resume, extra, events, duels="",first,gameMark,canPlay=()=>true}) {
    const stories=spotlight.map(([route,title,detail,id])=>{
      const {badge}=id?gameLink(id,canPlay):{};
      const dest=badge==="Pro"?"membership":route;
      return `<a class="arc-story arc-${route}" href="#/${dest}">
        <img alt="" src="./assets/${route}/showcase.webp" decoding="async">
        <span><b>${title}</b><small>${badge==="Pro"?"View plans":badge?"Try level 1":detail}</small></span>
        ${gameMark(id)}
        ${icon("arrow",18)}</a>`;
    }).join("");
    const selectors = features.map(([id],i) =>
      `<button type="button" aria-label="Feature ${esc(games[id-1].name)}" title="${esc(games[id-1].name)}" data-feature="${i}" aria-pressed="false"></button>`
    ).join("");
    return `<div data-finish="${finish}" class="arc-hub studio-home ${resume?"ft-continuing":""} ${all.length?"returning":""}">
      <h1 class="sr-only">Cereora Cognitive Lab</h1>
      <div class="studio-lead">
        <section class="studio-feature" ${first?'aria-label="First game"':'aria-label="Featured games" aria-roledescription="carousel"'}>
          <div class="arc-spot">
            <div class="arc-spot-content" aria-live="polite" aria-atomic="true"></div>
            <div class="feature-picker" role="group" aria-label="Select a featured game">
              <button data-direction="-1" aria-label="Previous game">${icon("chev",18)}</button>
              ${selectors}
              <button data-direction="1" aria-label="Next game">${icon("chev",18)}</button>
            </div>
          </div>
        </section>
        <nav class="arc-stories" aria-label="Featured adventures">${stories}</nav>
        ${first?"":`<section class="studio-programme" aria-label="Daily programme">
          ${progress.programme(all,plan,games,icon,true,gameMark)}</section>`}
      </div>
      ${resume}
      ${duels}
      <section class="arc-library" aria-label="Browse games and events">
        <div class="arc-heading"><div class="arc-tabs">
          <button data-shelf="games" aria-pressed="true" aria-controls="shelf-games">Game library <span>${activeGames.length}</span></button>
          <button data-shelf="events" aria-pressed="false" aria-controls="shelf-events">Special events <span>${events.count}</span></button>
        </div>
        <div class="arc-utilities">
          <label class="arc-search">${icon("search",17)}<input type="search" placeholder="Search games" aria-label="Search games" aria-keyshortcuts="/"><kbd aria-hidden="true">/</kbd></label>
          <div class="arc-view" role="group" aria-label="Library layout">
            <button data-view="grid" aria-label="Grid view" title="Grid view">${icon("grid",17)}</button>
            <button data-view="list" aria-label="List view" title="List view">${icon("menu",19)}</button>
          </div>
        </div></div>
        <div id="shelf-events" hidden>${events.html}</div>
        <div id="shelf-games"><div class="arc-filters" role="group" aria-label="Game filters">
        ${["All games",...categories,"Saved"].map((label,i)=>`<button data-filter-lab="${i-1}" aria-pressed="${i===0}">${i===6 ? icon("bookmark",14) : ""}${label}</button>`).join("")}</div>
        <p class="sr-only" role="status" data-arc-status></p>
        <div class="arc-results" data-other-result hidden></div><div class="arc-grid"></div>
        <div class="arc-empty" hidden><h3>No matching games</h3><p></p><button class="arc-line-btn" data-reset>Show all games</button></div>
        <button class="arc-line-btn arc-more" data-more>Load more games ${icon("plus",15)}</button></div>
      </section>
      ${extra}
      <footer class="arc-footer"><div><b><img src="./assets/arcade/mark.svg" alt="" width="25" height="25">Cereora</b><p>Short games for focus, speed and language skills.</p></div>
        <a href="/games/">Game guides</a><a href="#/profile">Player profile</a><a href="#/history">Training history</a><a href="#/settings">Settings</a>
      </footer>
      </div>`;
  }
  const fold=text=>text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
  function findExtras(query,rooms={}){
    const terms=fold(query).split(/ +/);
    if(!terms.some(w=>w.length>=2&&w!=="the"))return [];
    return [
      ["other","The Other You","Digital double","doppelganger stage 2"],
      ["omega","The Omega Paradox","Story hub","stage 1 flight recorder"],
      ...Object.entries(rooms).map(([id,title])=>[id,title,"Multiplayer",id==="draw"?"race road chaos circuit":id])
    ].filter(([,title,info,alias])=>{
      const text=fold(title+" "+info+" "+alias);
      return terms.every(w=>text.includes(w));
    });
  }
  function matchesGame(game,lab,words) {
    const text=[game.name,game.edition,game.ability,lab.name,...game.modes].join(" ").toLowerCase();
    return words.every(w=>text.includes(w));
  }
  function connect(root,{canPlay,gameMark,mastery,games,activeGames=games,labs,icon,esc,art,read,write,all,progress,first,rooms}) {
    const $ = selector=>root.querySelector(selector);
    progress.celebrate(root);
    const batch=8;
    let slide = all.length % features.length, lab = -1, limit = batch;
    const stored = read("savedGames", []);
    const saved = new Set(Array.isArray(stored) ? stored : []);
    const curated = [6,32,17,4,16,29,2,18];
    const ordered = [...curated.map(id=>games[id-1]),...activeGames.filter(g=>!curated.includes(g.id))];
    const input=$(".arc-search input"),grid=$(".arc-grid");
    // Reuse chart markup only while this library and its history snapshot are mounted.
    const charts = new Map();
    function progressCard(game) {
      if (!charts.has(game.id)) charts.set(game.id,progress.card(game,all,mastery.get(game.id)?.tier));
      return charts.get(game.id);
    }
    function save(id) {
      saved.has(id)?saved.delete(id):saved.add(id);
      const stored=write("savedGames",[...saved]);
      update();
      const hero=$("[data-hero-save]");
      if(hero && Number(hero.dataset.heroSave)===id) setBookmark(hero, games[id-1]);
      $("[data-arc-status]").textContent=stored ? (saved.has(id)?"Game saved.":"Game removed from saved games.") : "Saved collection updated for this visit.";
    }
    function setBookmark(el,g) {
      const label=(saved.has(g.id)?"Unsave ":"Save ")+g.name;
      el.setAttribute("aria-pressed", String(saved.has(g.id)));
      el.setAttribute("aria-label",label);
      el.title=label;
    }
    const spot=$(".arc-spot");
    function feature(index) {
      slide=(index+features.length)%features.length;
      const [id,blurb]=features[slide], g=games[id-1];
      const poster=id===16?"./assets/raceway/silver.webp":cover(g,art);
      spot.dataset.poster=id;
      spot.style.setProperty("--scene",`url("${new URL(poster,document.baseURI).href}")`);
      if(first){
        $(".feature-picker").hidden=true;
        $(".arc-spot-content").innerHTML=`<div class="arc-caption"><span class="arc-feature-tag">${icon("star",16)} First flight · No sign-up</span>
          <h2>Lightspeed</h2><p>Tap or press Space when HOLD turns to LAUNCH. Ten reactions shape your digital double.</p>
          <div class="arc-hero-actions"><button class="arc-play" data-start="16" data-first data-quick>${icon("play",16)} Play free</button>
          <a href="#/home/games">${icon("grid",16)} Browse games</a></div></div>`;
        return;
      }
      $(".arc-spot-content").innerHTML=`<div class="arc-caption"><span class="arc-feature-tag">${icon("star",16)} Featured game</span><h2>${esc(g.name)}</h2><p>${blurb}</p>
        <div class="arc-hero-actions"><a class="arc-play" href="#/exercise/${id}">${icon("play",17)} Play game</a>
          <button data-hero-save="${id}">${icon("bookmark",19)}</button><span>${icon("clock",15)} ${g.minutes} min</span>
        </div></div>`;
      const hero=$("[data-hero-save]");
      setBookmark(hero,g);
      hero.onclick=()=>save(id);
      for(const b of spot.querySelectorAll("[data-feature]")) b.setAttribute("aria-pressed",String(Number(b.dataset.feature)===slide));
    }
    for(const b of spot.querySelectorAll("[data-feature]")) b.onclick=()=>feature(+b.dataset.feature);
    for(const b of spot.querySelectorAll("[data-direction]")) b.onclick=()=>feature(slide+Number(b.dataset.direction));
    $(".feature-picker").onkeydown=e=>{
      if(!["ArrowRight","ArrowLeft"].includes(e.key))return;
      e.preventDefault();
      feature(slide+(e.key==="ArrowRight"?1:-1));
      $('[data-feature][aria-pressed="true"]').focus({preventScroll:true});
    };
    let touch;
    spot.addEventListener("touchstart",e=>{
      touch=!first&&e.touches.length===1&&!e.target.closest("button,a") ? e.touches[0] : null;
    },{passive:true});
    spot.addEventListener("touchend",e=>{
      if(!touch)return;
      const dx=e.changedTouches[0].clientX-touch.clientX,dy=e.changedTouches[0].clientY-touch.clientY;
      touch=null;
      if(Math.abs(dx)>48 && Math.abs(dx)>Math.abs(dy)*1.6)feature(slide+(dx<0?1:-1));
    },{passive:true});
    spot.ontouchcancel=()=>{touch=null;};
    const tabs=root.querySelectorAll("[data-shelf]");
    for(const tab of tabs)tab.onclick=()=>{
      for(const other of tabs){
        $("#shelf-"+other.dataset.shelf).hidden=tab!==other;
        other.setAttribute("aria-pressed",String(tab===other));
      }
      $(".arc-utilities").hidden=tab.dataset.shelf!=="games";
    };
    // The layout belongs to this screen, independently of the player's training history.
    const viewButtons=root.querySelectorAll("[data-view]");
    function layout(mode) {
      grid.classList.toggle("as-list",mode==="list");
      for(const b of viewButtons)b.setAttribute("aria-pressed",String(b.dataset.view===mode));
    }
    let view="grid";
    try { if(localStorage.getItem("nf.libraryLayout")==="list")view="list"; } catch {}
    layout(view);
    for(const b of viewButtons)b.onclick=()=>{
      layout(b.dataset.view);
      try {localStorage.setItem("nf.libraryLayout",b.dataset.view);} catch {}
    };
    function update(focusIndex) {
      const words=input.value.trim().toLowerCase().split(/\s+/);
      const extras=lab===-1?findExtras(input.value,rooms):[];
      const list=$("[data-other-result]");
      list.hidden=!extras.length;
      list.innerHTML=extras.map(([id,title,kind])=>`<a href="#/${id}">${icon(rooms?.[id]?"players":"network",20)}<span>${esc(title)}<small>${kind}</small></span>${icon("arrow",17)}</a>`).join("");
      const matches=ordered.filter(g=>(lab===-1 || (lab===5 ? saved.has(g.id) : g.lab===lab)) && matchesGame(g,labs[g.lab],words));
      // Load more keeps existing cards, focus targets and open details in place.
      const append=Number.isInteger(focusIndex) && focusIndex===grid.children.length;
      const cards=matches.slice(append?focusIndex:0,limit).map(g=>{
        const {action,url,badge}=gameLink(g.id,canPlay);
        const mark=gameMark(g.id),locked=badge==="Pro";
        const caption=locked?"View plans":action;
        const label=caption+(locked?" for ":" ")+esc(g.name)+(g.edition?" · "+esc(g.edition):"")+(mark?" · Pro":"");
        return `<article data-tier="${mastery.get(g.id)?.tier||0}" class="arc-game card-type-${g.lab}">
        <a href="${url}" aria-label="${label}"><div class="arc-cover"><img class="ft-cover" alt="" src="./assets/sleeves/${g.id}.webp" loading="lazy" decoding="async">${engraving(mastery.get(g.id)?.tier)}</div>
        <div class="arc-game-info"><div class="arc-meta"><span class="arc-category">${icon(labs[g.lab].icon,14)}${categories[g.lab]}</span><span class="arc-duration">${badge&&!locked?badge:g.minutes+" min"}</span></div><h3>${esc(g.name)}</h3><p>${esc(g.edition || g.ability)}</p></div>${progressCard(g)}<span class="card-play">${icon(locked?"lock":"play",18)}</span></a>
        <div class="card-back" hidden><span class="arc-category">${categories[g.lab]}</span><h3>${esc(g.name)}</h3><p>${esc(cardInstructions(g))}</p><a href="${url}" aria-label="${label}">${icon(locked?"lock":"play",13)} ${caption}</a></div>
        ${mark}
        <button class="card-flip" type="button" data-flip aria-expanded="false" title="Game details" aria-label="Show details for ${esc(g.name)}">${icon("info",17)}</button>
        <button class="arc-save" data-save="${g.id}" aria-pressed="${saved.has(g.id)}" aria-label="${saved.has(g.id)?"Unsave":"Save"} ${esc(g.name)}" title="${saved.has(g.id)?"Unsave":"Save"} game">${icon("bookmark",15)}</button></article>`;}).join("");
      if(append)grid.insertAdjacentHTML("beforeend",cards);
      else grid.innerHTML=cards;
      $("[data-more]").hidden=matches.length<=limit;
      $(".arc-empty").hidden=!!(extras.length||matches.length);
      $(".arc-empty p").textContent=lab===5 && !saved.size ? "Bookmark a game to add it to your saved collection." : "Try another search or category.";
      const total=matches.length+extras.length;
      $("[data-arc-status]").textContent=`${total} ${total===1?"game":"games"} · showing ${Math.min(matches.length,limit)+extras.length}`;
      if(Number.isInteger(focusIndex)) grid.children[focusIndex]?.querySelector("a")?.focus();
    }
    function selectLab(n) {
      lab=n;limit=batch;
      for(const button of root.querySelectorAll("[data-filter-lab]")) button.setAttribute("aria-pressed",String(Number(button.dataset.filterLab)===n));
      update();
    }
    $(".arc-filters").onclick=e=>{const btn=e.target.closest("button");if(btn)selectLab(Number(btn.dataset.filterLab));};
    grid.onclick=e=>{
      const flip=e.target.closest("[data-flip]");
      if(flip){
        const card=flip.closest(".arc-game"), back=card.querySelector(".card-back");
        const open=flip.getAttribute("aria-expanded") !== "true";
        back.hidden=!open;card.classList.toggle("is-flipped",open);
        card.querySelector(":scope > a").inert=open;
        flip.setAttribute("aria-expanded",String(open));
        flip.innerHTML=icon(open?"close":"info",17);
        flip.title=open?"Back":"Game details";
        card.scrollIntoView({block:"nearest",behavior:"instant"});
        flip.setAttribute("aria-label",(open?"Hide":"Show")+" details for "+card.querySelector("h3").textContent);
        return;
      }
      const b=e.target.closest("[data-save]");if(!b)return;
      const id=Number(b.dataset.save);
      const next=b.closest("article").nextElementSibling?.querySelector("[data-save]")?.dataset.save;
      save(id);
      (grid.querySelector(`[data-save="${id}"]`) || grid.querySelector(`[data-save="${next}"]`) || $('.arc-filters [aria-pressed="true"]')).focus();
    };
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    function clearTilt(card) {
      card.style.removeProperty("--tilt-x");card.style.removeProperty("--tilt-y");
      card.style.removeProperty("--shine-x");card.style.removeProperty("--shine-y");
    }
    grid.addEventListener("pointermove",e=>{
      const card=e.target.closest(".arc-game");
      if(!card || motion.matches || document.body.classList.contains("reduced-motion")) return;
      const rect=card.getBoundingClientRect(), x=(e.clientX-rect.left)/rect.width, y=(e.clientY-rect.top)/rect.height;
      card.style.setProperty("--tilt-x", ((.5-y)*4).toFixed(2)+"deg");
      card.style.setProperty("--tilt-y", ((x-.5)*4).toFixed(2)+"deg");
      card.style.setProperty("--shine-x",(x*100).toFixed(1)+"%");
      card.style.setProperty("--shine-y",(y*100).toFixed(1)+"%");
    });
    grid.addEventListener("pointerout",e=>{const card=e.target.closest(".arc-game");if(card&&!card.contains(e.relatedTarget))clearTilt(card);});
    grid.addEventListener("pointerup",e=>{const card=e.target.closest(".arc-game");if(card&&e.pointerType==="touch")clearTilt(card);});
    grid.addEventListener("pointercancel",e=>{const card=e.target.closest(".arc-game");if(card)clearTilt(card);});
    input.oninput=()=>{limit=batch;update();};
    $("[data-reset]").onclick=()=>{input.value="";selectLab(-1);input.focus();};
    $("[data-more]").onclick=()=>{const start=limit;limit+=batch;update(start);};
    feature(slide);update();
  }
  return {render,connect,cover,matchesGame,findExtras,gameLink};
})();
