globalThis.NeuroforgeWorkspace = (() => {
  const categories = ["Attention", "Speed", "Language", "Flexibility", "Observer"];
  const color = ["#7cd9d7", "#ffc879", "#c5acff", "#a9d78d", "#a5bff5"];
  const covers = {1:"prism", 2:"glyph", 6:"radar", 12:"wave", 14:"wave", 16:"lightspeed", 24:"cube", 42:"orbit"};
  const fields = {6:"station",16:"launch",17:"optics",18:"vault"};
  const cover = (game, art) => fields[game.id] ? "./assets/field-art/" + fields[game.id] + ".webp" : game.id === 29 ? "./assets/reactor-chamber.webp" : game.id === 32 ? "./assets/night-newsroom.webp" : covers[game.id] ? "./assets/arcade/" + covers[game.id] + ".png" : art[`game-${game.id}.webp`];
  const features = [
    [16, "lightspeed", "Watch for the signal. Hit it the instant it appears."],
    [6, "radar-wide", "Sweep the field and pick out the target hiding in the noise."],
    [24, "cube-wide", "Follow the changing rule as you sort shapes, letters, and numbers."]
  ];
  function render({games, labs, plan, sessions, all, progress, icon, esc}) {
    const done = new Set(sessions.map(s => s.game));
    const count = plan.filter(id => done.has(id)).length;
    const rows = plan.map(id => {
      const game = games[id-1];
      return `<a class="arc-plan-row" href="#/exercise/${id}"><span style="color:${color[game.lab]}">${icon(labs[game.lab].icon,19)}</span><strong>${esc(game.name)}</strong><small>${done.has(id) ? "Complete" : game.minutes+" min"}</small>${icon(done.has(id) ? "check" : "chev",15)}</a>`;
    }).join("");
    return `<div class="arc-hub">
      <header class="arc-page-title lab-welcome"><h1>Cognitive Lab</h1><p>Practise attention, listening, and flexible thinking through short games. Pick a game to explore or follow your daily programme.</p></header>
      ${progress.programme(all,plan,games,icon)}
      <section class="arc-spot" aria-label="Featured games">
        <div class="arc-spot-content" aria-live="polite"></div>
        <div class="arc-slider"><button data-slide="-1" aria-label="Previous featured game">${icon("chev",15)}</button><span class="arc-dots"></span><button data-slide="1" aria-label="Next featured game">${icon("chev",15)}</button></div>
      </section>
      <section class="arc-library" aria-labelledby="arc-library-title">
        <div class="arc-heading"><div><h2 id="arc-library-title">Game library</h2><span class="arc-count">${games.length}</span></div>
        <label class="arc-search">${icon("search",16)}<input type="search" placeholder="Search games" aria-label="Search games"></label></div>
        <div class="arc-filters" aria-label="Game filters">
        ${["All games",...categories,"Saved"].map((label,i)=>`<button data-filter-lab="${i-1}" aria-pressed="${i===0}">${i===6 ? icon("bookmark",13) : ""}${label}</button>`).join("")}</div>
        <p class="sr-only" role="status" data-arc-status></p><div class="arc-grid"></div>
        <div class="arc-empty" hidden><h3>No matching games</h3><p></p><button class="arc-line-btn" data-reset>Show all games</button></div>
        <button class="arc-line-btn arc-more" data-more>Load more games ${icon("plus",15)}</button>
      </section>
      <section class="arc-plan"><div class="arc-heading"><div><h2>Daily programme</h2><span class="arc-count">${count}/${plan.length}</span></div><a href="#/programme">View plan ${icon("arrow",15)}</a></div>${rows || '<a href="#/programme">Choose your daily games</a>'}</section>
      </div>`;
  }
  function connect(root,{games,labs,icon,esc,art,read,write,all,progress}) {
    const $ = selector=>root.querySelector(selector);
    progress.celebrate(root);
    let slide = all.length % features.length, lab = -1, limit = 6;
    const stored = read("savedGames", []);
    const saved = new Set(Array.isArray(stored) ? stored : []);
    const curated = [1,6,24,16,2,42];
    const ordered = [...curated.map(id=>games[id-1]),...games.filter(g=>!curated.includes(g.id))];
    function feature() {
      const [id,scene,blurb]=features[slide], g=games[id-1];
      $(".arc-spot").style.setProperty("--scene",`url("${new URL(fields[id] ? cover(g,art) : "./assets/arcade/"+scene+".png",document.baseURI).href}")`);
      $(".arc-spot").dataset.scene=scene;
      $(".arc-spot-content").innerHTML=`<span class="arc-feature-tag">${icon("star",13)} Featured game</span><h2>${esc(g.name)}</h2><p>${blurb}</p><div class="arc-hero-actions"><a class="arc-play" href="#/exercise/${id}">${icon("play",14)} Play game</a><span>${icon("clock",14)} ${g.minutes} min</span></div>`;
      $(".arc-dots").innerHTML=features.map((_,i)=>`<i class="${i===slide ? "current" : ""}"></i>`).join("");
    }
    for (const b of root.querySelectorAll("[data-slide]")) b.onclick=()=>{slide=(slide+Number(b.dataset.slide)+features.length)%features.length; feature();};
    const input=$(".arc-search input"),grid=$(".arc-grid");
    function update(focusIndex) {
      const words=input.value.trim().toLowerCase().split(/\s+/);
      const matches=ordered.filter(g=>(lab===-1 || (lab===5 ? saved.has(g.id) : g.lab===lab)) && words.every(w=>(g.name+" "+g.ability+" "+labs[g.lab].name).toLowerCase().includes(w)));
      grid.innerHTML=matches.slice(0,limit).map(g=>`<article class="arc-game" style="--category:${color[g.lab]}">
        <a href="#/exercise/${g.id}" aria-label="Play ${esc(g.name)}"><div class="arc-cover"><img src="${cover(g,art)}" loading="lazy" alt=""><span class="arc-duration">${icon("clock",11)} ${g.minutes} min</span></div>
        <div class="arc-game-info"><span class="arc-category"><i></i>${categories[g.lab]}</span><h3>${esc(g.name)}</h3><p>${esc(g.ability)}</p><span class="arc-launch">${icon("play",13)}</span></div>${progress.card(g,all)}</a>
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
      const b=e.target.closest("[data-save]");if(!b)return;
      const id=Number(b.dataset.save);saved.has(id)?saved.delete(id):saved.add(id);
      const stored=write("savedGames",[...saved]);
      const next=b.closest("article").nextElementSibling?.querySelector("[data-save]")?.dataset.save;
      update();
      (grid.querySelector(`[data-save="${id}"]`) || grid.querySelector(`[data-save="${next}"]`) || $('.arc-filters [aria-pressed="true"]')).focus();
      $("[data-arc-status]").textContent=stored ? (saved.has(id)?"Game saved.":"Game removed from saved games.") : "Saved collection updated for this visit.";
    };
    input.oninput=()=>{limit=6;update();};
    $("[data-reset]").onclick=()=>{input.value="";selectLab(-1);input.focus();};
    $("[data-more]").onclick=()=>{const start=limit;limit+=6;update(start);};
    feature();update();
  }
  return {render,connect,cover};
})();
