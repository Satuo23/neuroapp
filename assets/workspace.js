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

    const scenes = {
      16: `<path d="M130 150L180 92 230 150" fill="#ffc871" opacity=".25"/><path d="M147 120L180 63 213 120 180 105Z" fill="url(#metal-${game.id})" stroke="#ffe2ad" stroke-width="2"/><path d="M167 99L180 75 193 99 180 94Z" fill="#e7fbff"/><path d="M172 114L180 144 188 114" fill="#ff814b"/><path d="M46 120L132 87M232 87L318 120M62 54L123 66M237 66L298 54" stroke="#ffda9b" opacity=".45" stroke-width="2"/><circle cx="180" cy="89" r="47" fill="none" stroke="#ffb64d" opacity=".45" stroke-dasharray="5 6"/>`,
      6: `<circle cx="180" cy="77" r="54" fill="#0e3439" stroke="#65e5dc" stroke-width="3"/><circle cx="180" cy="77" r="38" fill="none" stroke="#91fff1" opacity=".5"/><path d="M180 23V131M126 77H234" stroke="#91fff1" opacity=".35"/><path d="M180 77L211 35A54 54 0 0 1 234 77Z" fill="#8effe0" opacity=".24"/><g fill="#a9ffee"><circle cx="160" cy="62" r="4"/><circle cx="206" cy="99" r="4"/><circle cx="201" cy="57" r="5"/></g><rect x="148" y="93" width="12" height="12" rx="2" fill="#ffca86" transform="rotate(45 154 99)"/><path d="M90 25H130M230 129H270" stroke="#70e7d9" stroke-width="2"/>`,
      32: `<path d="M117 25H228L245 44V131H117Z" fill="url(#metal-${game.id})" stroke="#dfc3ff" stroke-width="2"/><path d="M228 25V44H245" fill="none" stroke="#e6d4ff"/><path d="M132 50H202M132 60H218M132 90H218M132 101H193M132 112H210" stroke="#dcceff" opacity=".58" stroke-width="3"/><rect x="131" y="69" width="70" height="11" fill="#e0a9ff" opacity=".7"/><circle cx="221" cy="112" r="21" fill="#24173f" stroke="#bda0ff" stroke-width="3"/><path d="M236 127l18 15" stroke="#d8bbff" stroke-width="6" stroke-linecap="round"/>`,
      29: `<path d="M143 22H217L231 40V116L214 134H146L129 116V40Z" fill="#191a38" stroke="#d7b1ff" stroke-width="3"/><path d="M145 36H215V118H145Z" fill="#523c83" stroke="#aa8ae9"/><ellipse cx="180" cy="76" rx="48" ry="18" fill="none" stroke="#f4b0ff" stroke-width="2" transform="rotate(-40 180 76)"/><ellipse cx="180" cy="76" rx="48" ry="18" fill="none" stroke="#a8a2ff" stroke-width="2" transform="rotate(40 180 76)"/><circle cx="180" cy="76" r="16" fill="#ffb4ed"/><circle cx="180" cy="76" r="8" fill="#fff5ff"/><path d="M110 58h16M110 77h16M234 58h16M234 77h16" stroke="#c7a7ff" stroke-width="3"/>`,
      17: `<circle cx="180" cy="76" r="53" fill="#2d2249" stroke="#ffd392" stroke-width="2"/><ellipse cx="180" cy="76" rx="70" ry="22" fill="none" stroke="#ffb564" stroke-width="3" transform="rotate(-20 180 76)"/><circle cx="180" cy="76" r="29" fill="url(#metal-${game.id})" stroke="#ffdfb0" stroke-width="2"/><path d="M170 61L155 76 170 91M190 61L205 76 190 91" fill="none" stroke="#fff3d7" stroke-width="5"/><circle cx="180" cy="76" r="5" fill="#fff2d4"/>`,
      18: `<path d="M123 37L180 18 237 37V119L180 141 123 119Z" fill="#2c2140" stroke="#ffc978" stroke-width="2"/><path d="M140 48L180 35 220 48V108L180 123 140 108Z" fill="url(#metal-${game.id})"/><g fill="#fff1cb" font-family="monospace" font-weight="bold" font-size="22"><text x="151" y="70">◇</text><text x="184" y="70">Δ</text><text x="151" y="100">⊕</text><text x="184" y="100">×</text></g><path d="M116 78H101M259 78H244" stroke="#ffe0a6" stroke-width="3"/>`,
      2: `<circle cx="180" cy="77" r="57" fill="#132e32" stroke="#9de6d7" stroke-width="2"/><circle cx="180" cy="77" r="44" fill="none" stroke="#9de6d7" stroke-dasharray="3 6"/><path d="M106 70h20v-9l16 16-16 16v-9h-20zM151 70h20v-9l16 16-16 16v-9h-20zM207 70h20v-9l16 16-16 16v-9h-20z" fill="#caffed"/><path d="M170 48h22M170 106h22" stroke="#ffcf9a" stroke-width="2"/>`,
      4: `<path d="M180 16L235 38V76C235 105 214 126 180 141 146 126 125 105 125 76V38Z" fill="url(#metal-${game.id})" stroke="#8affd2" stroke-width="3"/><path d="M180 32L219 48V76C219 97 206 112 180 125 154 112 141 97 141 76V48Z" fill="#123032" stroke="#6cffc6"/><rect x="165" y="70" width="30" height="25" rx="4" fill="#baffdb"/><path d="M171 70v-7a9 9 0 0 1 18 0v7" fill="none" stroke="#baffdb" stroke-width="4"/><path d="M80 62h34m132 0h34M91 91h23m132 0h23" stroke="#89f2d4" stroke-width="2"/>`
    };
    const initials = game.name.split(/\s+/).map(word=>word[0]).join("").slice(0,3).toUpperCase();
    const scene = scenes[game.id] || `<path d="M180 20L230 49V105L180 134 130 105V49Z" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="2"/><path d="M180 29L220 53V101L180 125 140 101V53Z" fill="#0c1830" opacity=".85" stroke="currentColor"/><text x="180" y="88" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif" font-size="30" font-weight="700">${initials}</text><path d="M106 77h18m112 0h18" stroke="currentColor" stroke-width="2"/>`;
    return `<svg class="card-illustration" viewBox="0 0 360 155" aria-hidden="true" focusable="false">
      <defs><linearGradient id="metal-${game.id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="var(--category)" stop-opacity=".75"/><stop offset=".5" stop-color="#37496a"/><stop offset="1" stop-color="#111c31"/></linearGradient><radialGradient id="atmos-${game.id}"><stop stop-color="var(--category)" stop-opacity=".3"/><stop offset="1" stop-color="var(--category)" stop-opacity="0"/></radialGradient></defs>
      <circle cx="180" cy="78" r="100" fill="url(#atmos-${game.id})"/>
      <g fill="none" stroke="currentColor" opacity=".22"><ellipse cx="180" cy="77" rx="125" ry="39" transform="rotate(-12 180 77)"/><circle cx="180" cy="77" r="67" stroke-dasharray="2 6"/><path d="M22 25h55M22 25v16M338 130h-55M338 130v-16"/></g>
      ${scene}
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
