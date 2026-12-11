globalThis.NeuroforgeWorkspace = (() => {
  const categories = ["Attention", "Speed", "Language", "Flexibility", "Observer"];
  const color = ["#7cd9d7", "#ffc879", "#c5acff", "#a9d78d", "#a5bff5"];
  const covers = {
    1:"arcade/prism.png", 2:"flanker/observatory.webp", 6:"field-art/station.webp",
    12:"arcade/wave.png", 14:"arcade/wave.png", 16:"raceway/poster.webp",
    17:"field-art/optics.webp", 18:"field-art/vault.webp", 24:"arcade/cube.png",
    29:"reactor-chamber.webp", 32:"night-newsroom.webp", 42:"arcade/orbit.png"
  };
  const cover = (game,art) => covers[game.id] ? "./assets/" + covers[game.id] : art[`game-${game.id}.webp`];
  const thumbnail = (game, art, width) => covers[game.id]
    ? `./assets/thumbnails/${game.id}-${width}.webp`
    : cover(game, art);
  function cardArt(game) {
    const motifs = [
      '<circle r="29"/><circle r="15"/><path d="M-42 0H42M0-42V42"/>',
      '<path d="M-48 0h20l12-20L0 0 16-20 28 0h20M-48 0l16 16M48 0L32 16"/><circle r="10"/>',
      '<path d="M-40 24L0-35 40 24zM-25 24L0-14 25 24z"/><circle cy="8" r="5"/>',
      '<rect x="-32" y="-32" width="64" height="64" rx="10" transform="rotate(45)"/><path d="M-20 0H20M0-20V20"/><circle r="28"/>',
      '<path d="M-40 12Q-20-35 0 12T40 12M-40-10Q-20 37 0-10T40-10"/><circle r="7"/>',
      '<path d="M-36-22H36V22H-36zM-22-9H22M-22 3H12M-22 15H2"/><circle cx="25" cy="12" r="5"/>',
      '<path d="M0-39L34-20V20L0 39-34 20V-20zM0-39V39M-34-20L34 20M34-20L-34 20"/>',
      '<circle r="30"/><path d="M-45 0h90M0-45v90M-26-26l52 52M26-26l-52 52"/><circle r="9"/>'
    ];
    const motif = motifs[(game.id - 1) % motifs.length];
    const angle = (game.id * 37) % 180;
    return `<svg class="card-illustration" viewBox="0 0 300 150" aria-hidden="true" focusable="false">
      <defs><linearGradient id="card-grad-${game.id}" x2="1" y2="1"><stop stop-color="var(--category)" stop-opacity=".48"/><stop offset="1" stop-color="var(--category)" stop-opacity="0"/></linearGradient></defs>
      <circle cx="150" cy="75" r="70" fill="url(#card-grad-${game.id})" opacity=".35"/>
      <g transform="translate(150 75)" fill="none" stroke="currentColor"><circle r="64" opacity=".18" stroke-dasharray="2 7"/><ellipse rx="88" ry="34" transform="rotate(${angle})" opacity=".34"/><g class="card-motif" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${motif}</g></g>
      <path d="M16 20h36M16 20v18M284 130h-36M284 130v-18" fill="none" stroke="currentColor" opacity=".45"/>
    </svg>`;
  }
  const features = [
    [16, "Launch on the signal. Race from the cloud deck to orbit in ten reactions."],
    [32, "Work the night desk. Find the meaning, check the evidence, and send your story to print."],
    [29, "Power the reactor with synonyms, opposites, and words in context."]
  ];
  function render({games, labs, plan, sessions, all, progress, icon, esc, art}) {
    const done = new Set(sessions.map(s => s.game));
    const rows = plan.map(id => {
      const game = games[id-1];
      return `<a class="arc-plan-row" href="#/exercise/${id}"><span class="plan-icon">${icon(done.has(id)?"check":labs[game.lab].icon,16)}</span><strong>${esc(game.name)}</strong><small>${done.has(id)?"Complete":game.minutes+" min"}</small>${icon("chev",12)}</a>`;
    }).join("");
    const selectors = features.map(([id],i) => {
      const game=games[id-1];
      return `<button type="button" data-feature="${i}" aria-pressed="false"><img alt="" src="${thumbnail(game,art,80)}"><span>${esc(game.name)}</span></button>`;
    }).join("");
    return `<div class="arc-hub studio-home ${all.length?"returning":""}">
      <header class="arc-page-title lab-welcome"><h1>Cognitive Lab</h1><p>Train attention, speed, and language with short daily games.</p></header>
      <div class="studio-lead">
        <section class="studio-feature" aria-label="Featured games">
          <div class="arc-spot"><div class="arc-spot-content" aria-live="polite"></div></div>
          <div class="feature-picker" aria-label="Select a featured game">${selectors}</div>
        </section>
        <section class="studio-programme" aria-label="Daily programme">
          ${progress.programme(all,plan,games,icon)}
          <div class="plan-list">${rows}</div>
          <a class="plan-edit" href="#/programme">Edit programme ${icon("arrow",14)}</a>
        </section>
      </div>
      <section class="arc-library" aria-labelledby="arc-library-title">
        <div class="arc-heading"><div><h2 id="arc-library-title">Game library</h2><span class="arc-count">${games.length}</span></div>
        <label class="arc-search">${icon("search",16)}<input type="search" placeholder="Search games" aria-label="Search games"></label></div>
        <div class="arc-filters" aria-label="Game filters">
        ${["All games",...categories,"Saved"].map((label,i)=>`<button data-filter-lab="${i-1}" aria-pressed="${i===0}">${i===6 ? icon("bookmark",13) : ""}${label}</button>`).join("")}</div>
        <p class="sr-only" role="status" data-arc-status></p><div class="arc-grid"></div>
        <div class="arc-empty" hidden><h3>No matching games</h3><p></p><button class="arc-line-btn" data-reset>Show all games</button></div>
        <button class="arc-line-btn arc-more" data-more>Load more games ${icon("plus",15)}</button>
      </section>
      </div>`;
  }
  function connect(root,{games,labs,icon,esc,art,read,write,all,progress}) {
    const $ = selector=>root.querySelector(selector);
    progress.celebrate(root);
    let slide = all.length % features.length, lab = -1, limit = 6;
    const stored = read("savedGames", []);
    const saved = new Set(Array.isArray(stored) ? stored : []);
    const curated = [16,6,32,29,17,18];
    const ordered = [...curated.map(id=>games[id-1]),...games.filter(g=>!curated.includes(g.id))];
    function feature() {
      const [id,blurb]=features[slide], g=games[id-1];
      $(".arc-spot").style.setProperty("--scene",`url("${new URL(cover(g,art),document.baseURI).href}")`);
      $(".arc-spot-content").innerHTML=`<span class="arc-feature-tag">${icon("star",13)} Featured game</span><h2>${esc(g.name)}</h2><p>${blurb}</p><div class="arc-hero-actions"><a class="arc-play" href="#/exercise/${id}">${icon("play",14)} Play game</a><span>${icon("clock",14)} ${g.minutes} min</span></div>`;
      for(const button of root.querySelectorAll("[data-feature]")) button.setAttribute("aria-pressed",String(Number(button.dataset.feature)===slide));
    }
    for(const button of root.querySelectorAll("[data-feature]")) button.onclick=()=>{slide=Number(button.dataset.feature);feature();};
    const input=$(".arc-search input"),grid=$(".arc-grid");
    function update(focusIndex) {
      const words=input.value.trim().toLowerCase().split(/\s+/);
      const matches=ordered.filter(g=>(lab===-1 || (lab===5 ? saved.has(g.id) : g.lab===lab)) && words.every(w=>(g.name+" "+g.ability+" "+labs[g.lab].name).toLowerCase().includes(w)));
      grid.innerHTML=matches.slice(0,limit).map(g=>`<article class="arc-game card-type-${g.lab}" style="--category:${color[g.lab]}">
        <a href="#/exercise/${g.id}" aria-label="Play ${esc(g.name)}"><div class="arc-cover">${cardArt(g)}<span class="arc-duration">${icon("clock",11)} ${g.minutes} min</span></div>
        <div class="arc-game-info"><span class="arc-category"><i></i>${categories[g.lab]}</span><h3>${esc(g.name)}</h3><p>${esc(g.ability)}</p><span class="arc-launch">${icon("play",13)}</span></div>${progress.card(g,all)}</a>
        <div class="card-back" hidden><span class="arc-category">${categories[g.lab]}</span><h3>${esc(g.name)}</h3><p>${esc(g.ability)}</p><span class="card-back-time">${g.minutes} min</span><a href="#/exercise/${g.id}">Play game →</a></div>
        <button class="card-flip" type="button" data-flip aria-expanded="false" aria-label="Show details for ${esc(g.name)}">Details ↻</button>
        <button class="arc-save" data-save="${g.id}" aria-pressed="${saved.has(g.id)}" aria-label="${saved.has(g.id)?"Unsave":"Save"} ${esc(g.name)}" title="${saved.has(g.id)?"Unsave":"Save"} game">${icon("bookmark",15)}</button></article>`).join("");
      $("[data-more]").hidden=matches.length<=limit;
      $(".arc-empty").hidden=!!matches.length;
      $(".arc-empty p").textContent=lab===5 && !saved.size ? "Bookmark a game to add it to your saved collection." : "Try another search or category.";
      $("[data-arc-status]").textContent=`${matches.length} games · showing ${Math.min(matches.length,limit)}`;
      if(Number.isInteger(focusIndex)) grid.children[focusIndex]?.querySelector("a")?.focus();
    }
    function selectLab(n) {
      lab=n;limit=6;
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
        flip.setAttribute("aria-expanded",String(open));
        flip.textContent=open?"Back ↺":"Details ↻";
        flip.setAttribute("aria-label",(open?"Hide":"Show")+" details for "+card.querySelector("h3").textContent);
        return;
      }
      const b=e.target.closest("[data-save]");if(!b)return;
      const id=Number(b.dataset.save);saved.has(id)?saved.delete(id):saved.add(id);
      const stored=write("savedGames",[...saved]);
      const next=b.closest("article").nextElementSibling?.querySelector("[data-save]")?.dataset.save;
      update();
      (grid.querySelector(`[data-save="${id}"]`) || grid.querySelector(`[data-save="${next}"]`) || $('.arc-filters [aria-pressed="true"]')).focus();
      $("[data-arc-status]").textContent=stored ? (saved.has(id)?"Game saved.":"Game removed from saved games.") : "Saved collection updated for this visit.";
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
      card.style.setProperty("--tilt-x", ((.5-y)*8).toFixed(2)+"deg");
      card.style.setProperty("--tilt-y", ((x-.5)*8).toFixed(2)+"deg");
      card.style.setProperty("--shine-x",(x*100).toFixed(1)+"%");
      card.style.setProperty("--shine-y",(y*100).toFixed(1)+"%");
    });
    grid.addEventListener("pointerout",e=>{const card=e.target.closest(".arc-game");if(card&&!card.contains(e.relatedTarget))clearTilt(card);});
    grid.addEventListener("pointerup",e=>{const card=e.target.closest(".arc-game");if(card&&e.pointerType==="touch")clearTilt(card);});
    grid.addEventListener("pointercancel",e=>{const card=e.target.closest(".arc-game");if(card)clearTilt(card);});
    input.oninput=()=>{limit=6;update();};
    $("[data-reset]").onclick=()=>{input.value="";selectLab(-1);input.focus();};
    $("[data-more]").onclick=()=>{const start=limit;limit+=6;update(start);};
    feature();update();
  }
  return {render,connect,cover};
})();
