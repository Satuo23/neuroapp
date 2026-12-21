globalThis.NeuroforgeWorkspace = (() => {
  const categories = ["Attention", "Speed", "Language", "Flexibility", "Observer"];
  const covers = {
    1:"arcade/prism.png", 2:"expeditions/focus.svg", 8:"expeditions/reset.svg", 6:"field-art/station.webp",
    12:"arcade/wave.png", 14:"arcade/wave.png", 16:"raceway/poster.webp",
    17:"field-art/optics.webp", 18:"field-art/vault.webp", 24:"arcade/cube.png",
    29:"reactor-chamber.webp", 32:"night-newsroom.webp", 42:"arcade/orbit.png"
  };
  const cover = (game,art) => covers[game.id] ? "./assets/" + covers[game.id] : art[`game-${game.id}.webp`];
  function cardPalette(id) {
    // Distinct pairs are stable across filtering and sorting.
    const hue = Math.round(((id - 1) * 137.508 + 188) % 360);
    const second = Math.round((hue + 55 + ((id * 37) % 90)) % 360);
    return {primary:`hsl(${hue} 62% 76%)`, secondary:`hsl(${second} 58% 72%)`};
  }
  function cardArt(game, inSession = false) {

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
    const line = 'fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
    const frame = `<rect x="118" y="30" width="124" height="94" rx="12" fill="url(#metal-${game.id})" stroke="currentColor" stroke-opacity=".75" stroke-width="2"/><rect x="127" y="39" width="106" height="76" rx="7" fill="#10192e" stroke="currentColor" stroke-opacity=".35"/>`;
    const text = (value,x,y,size=25) => `<text x="${x}" y="${y}" text-anchor="middle" fill="currentColor" stroke="none" font-family="sans-serif" font-weight="700" font-size="${size}">${value}</text>`;
    const symbols = {
      1: `${frame}${inSession ? '<path d="M150 77h26l8-19 7 30 7-11h12" stroke="currentColor" stroke-width="4" fill="none"/>' : text("BLUE",180,86,29)}<path d="M141 97h78" stroke="#ffb884" stroke-width="4"/><circle cx="224" cy="46" r="7" fill="#ffab75"/>`,
      3: `<path d="M159 127l7-64h28l7 64z" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="2"/><path d="M156 63h48l-8-16h-32zM170 47V34h20v13" ${line}/><path d="M196 54L275 20v68z" fill="currentColor" opacity=".18"/><path d="M112 127q15-9 30 0t30 0t30 0t30 0" ${line}/><circle cx="127" cy="33" r="10" fill="currentColor" opacity=".65"/>`,
      5: `<circle cx="180" cy="77" r="53" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="2"/><circle cx="180" cy="77" r="7" fill="#fff"/><path d="M180 30v20M180 104v20M133 77h20M207 77h20" ${line}/><path d="M208 45l8 8-8 8-8-8z" fill="#ffcf91"/><circle cx="151" cy="99" r="4" fill="currentColor"/>`,
      7: `<ellipse cx="180" cy="77" rx="71" ry="43" fill="url(#metal-${game.id})" stroke="currentColor" opacity=".7"/><path d="M124 72q35-50 71 1t42-7M136 110q56-65 91 2" ${line} opacity=".55"/><g fill="#d7fff4"><circle cx="147" cy="56" r="9"/><circle cx="208" cy="92" r="9"/><circle cx="215" cy="49" r="6"/><circle cx="158" cy="103" r="6"/></g>`,
      8: `${frame}<path d="M137 81h20l8-19 13 38 12-25h17M201 52l13 0v13" ${line}/><circle cx="210" cy="87" r="9" fill="#e1fff5"/>`,
      9: `<circle cx="180" cy="77" r="52" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="2"/><circle cx="180" cy="77" r="38" fill="#10182c" stroke="currentColor" stroke-dasharray="5 5"/><path d="M180 46v31l20 13" ${line}/><circle cx="180" cy="77" r="5" fill="#eafff8"/>`,
      10: `${frame}${inSession ? '<circle cx="180" cy="77" r="13" fill="none" stroke="currentColor" stroke-width="4"/>' : text("H",180,96,55)}<path d="M143 52v15M143 52h15M217 52h-15M217 52v15M143 102V87M143 102h15M217 102h-15M217 102V87" ${line}/>`,
      11: `<path d="M150 73a30 30 0 0 1 60 0v22M143 73v20h14V73zM203 73v20h14V73z" ${line}/><path d="M112 66q-12 11 0 22M248 66q12 11 0 22M99 56q-20 21 0 42M261 56q20 21 0 42" ${line} opacity=".65"/><circle cx="180" cy="79" r="11" fill="currentColor"/>`,
      12: `${frame}<path d="M135 81h9l5-22 9 43 10-55 10 44 8-23 6 13h30" ${line}/><circle cx="168" cy="47" r="5" fill="#fff3cf"/>`,
      13: `<path d="M130 105a50 50 0 0 1 100 0M145 105a35 35 0 0 1 70 0M161 105a19 19 0 0 1 38 0" ${line}/><circle cx="180" cy="105" r="7" fill="#e7fff8"/><circle cx="210" cy="61" r="6" fill="#ffcd91"/>`,
      14: `${frame}<path d="M139 94V77M153 94V59M167 94V69M181 94V46M195 94V74M209 94V57M223 94V80" ${line}/><path d="M137 101h88" stroke="currentColor" opacity=".5"/>`,
      15: `<path d="M111 57q24-20 48 0t48 0t48 0M111 77q24-20 48 0t48 0t48 0M111 97q24-20 48 0t48 0t48 0" ${line} opacity=".8"/><path d="M167 108l29-62" stroke="#fff" stroke-width="5"/>`,
      19: `${frame}<rect x="137" y="55" width="36" height="42" rx="3" fill="none" stroke="currentColor" stroke-width="3"/><rect x="187" y="55" width="36" height="42" rx="3" fill="none" stroke="currentColor" stroke-width="3"/><path d="M145 65h20m-20 10h20m-20 10h20m30-20h20m-20 10h20" ${line}/><path d="M195 85h20" stroke="#ffd096" stroke-width="4"/>`,
      20: `${frame}<path d="M145 53h24v24h-24zM190 53h24v24h-24zM145 85h24v20h-24zM190 85h24v20h-24z" ${line}/><circle cx="202" cy="95" r="5" fill="#fff"/>`,
      21: `<path d="M152 27h56M152 127h56M157 30q0 30 23 45 23-15 23-45M157 124q0-30 23-45 23 15 23 45" ${line}/><path d="M165 43h30l-15 22zM165 114h30l-15-23z" fill="currentColor" opacity=".7"/><circle cx="180" cy="78" r="4" fill="#fff"/>`,
      22: `${frame}${text("+",157,69,28)}${text("−",203,69,28)}${text("×",157,100,28)}${text("÷",203,100,28)}<path d="M180 48v59M140 76h80" ${line} opacity=".36"/>`,
      23: `<path d="M125 40h110l-46 44v35l-18 10V84z" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="3"/><path d="M144 50h72M155 60h50M167 70h26" ${line}/><circle cx="180" cy="101" r="5" fill="#fff"/>`,
      24: `<path d="M180 25l49 26v50l-49 27-49-27V51z" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="3"/><path d="M131 51l49 27 49-27M180 78v50" ${line}/><path d="M152 49l28-14 29 14-29 15z" fill="#e3fff4" opacity=".7"/>`,
      25: `<path d="M180 25l54 23-54 24-54-24zM126 72l54 24 54-24M126 96l54 24 54-24" ${line}/><path d="M180 25l54 23-54 24-54-24z" fill="url(#metal-${game.id})"/>`,
      26: `<circle cx="180" cy="77" r="45" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="2"/><path d="M151 68a30 30 0 0 1 53-10l6 8M209 86a30 30 0 0 1-53 10l-6-8M199 65h12V53M161 89h-12v12" ${line}/>`,
      27: `${frame}<circle cx="157" cy="77" r="17" fill="none" stroke="currentColor" stroke-width="3"/><path d="M185 78h7l5-14 6 27 7-20 5 7h8" ${line}/><path d="M180 43v67" stroke="currentColor" opacity=".35"/>`,
      28: `<path d="M119 77q61-66 122 0-61 66-122 0z" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="3"/><circle cx="180" cy="77" r="27" fill="#101a2d" stroke="currentColor" stroke-width="3"/><circle cx="180" cy="77" r="11" fill="#fff"/>`,
      30: `<path d="M135 55l41-19 44 25-14 48-56 4-15-58 71 54-30-73-26 77 70-52" ${line} opacity=".7"/><g fill="#f6eaff"><circle cx="135" cy="55" r="7"/><circle cx="176" cy="36" r="8"/><circle cx="220" cy="61" r="6"/><circle cx="206" cy="109" r="8"/><circle cx="150" cy="113" r="6"/></g>`,
      31: `${frame}<path d="M143 60h46M143 73h70M143 86h57M143 99h35" ${line}/><path d="M200 91l12 0 8 8-8 8h-12z" fill="currentColor"/>`,
      33: `<path d="M180 47q-24-17-50-11v66q26-6 50 11 24-17 50-11V36q-26-6-50 11z" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="3"/><path d="M180 47v66M141 53q19-2 29 7M141 67q19-2 29 7M190 60q12-9 28-7M190 74q12-9 28-7" ${line}/>`,
      34: `<g fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="2"><rect x="112" y="49" width="42" height="54" rx="5"/><rect x="159" y="35" width="42" height="68" rx="5"/><rect x="206" y="49" width="42" height="54" rx="5"/></g>${text("A",133,84)}${text("B",180,78)}${text("C",227,84)}`,
      35: `<path d="M133 60h83M204 48l12 12-12 12M227 96h-83M156 84l-12 12 12 12" ${line}/>${text("A",126,99,20)}${text("文",235,68,22)}`,
      36: `<path d="M116 77h13l6-21 9 43 10-51 10 45 8-25 7 9h16M215 57v40M204 67v20M226 67v20M237 72v10" ${line}/><circle cx="180" cy="77" r="49" fill="none" stroke="currentColor" opacity=".3"/>`,
      37: `<path d="M123 42h114l-39 38v33l-18 13-18-13V80z" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="3"/><circle cx="180" cy="92" r="10" fill="#f4e7ff"/><path d="M145 55h70M155 65h50" ${line}/>`,
      38: `<path d="M180 35v76M126 111h108M145 43l35-10 35 10M145 43l-20 38h40zM215 43l-20 38h40z" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="3"/><circle cx="180" cy="35" r="6" fill="#fff"/>`,
      39: `<rect x="130" y="35" width="86" height="69" rx="7" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="2"/><path d="M142 49h60M142 61h43M142 73h52M142 85h34" ${line}/><rect x="145" y="105" width="80" height="9" rx="3" fill="currentColor" opacity=".65"/><rect x="160" y="117" width="68" height="8" rx="3" fill="currentColor" opacity=".4"/>`,
      40: `<circle cx="180" cy="77" r="52" fill="url(#metal-${game.id})" stroke="currentColor" opacity=".7"/><path d="M133 77q47-45 94 0-47 45-94 0z" fill="#111a30" stroke="currentColor" stroke-width="3"/><circle cx="180" cy="77" r="18" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="180" cy="77" r="7" fill="#fff"/>`,
      41: `${frame}<path d="M140 49h20v20h-20zM171 49h20v20h-20zM202 49h20v20h-20zM140 80h20v20h-20zM171 80h20v20h-20zM202 80h20v20h-20z" ${line}/><circle cx="212" cy="90" r="4" fill="#fff"/>`,
      42: `<path d="M180 35v83M137 118h86M126 53h108M145 53l-22 46h44zM215 53l-22 46h44z" fill="url(#metal-${game.id})" stroke="currentColor" stroke-width="3"/><circle cx="180" cy="35" r="7" fill="#fff"/>`
    };
    const scene = scenes[game.id] || symbols[game.id] || frame;
    return `<svg class="card-illustration" viewBox="0 0 360 155" aria-hidden="true" focusable="false">
      <defs><linearGradient id="metal-${game.id}" x1="0" y1="0" x2="1" y2="1"><stop stop-color="var(--card-primary)" stop-opacity=".75"/><stop offset=".5" stop-color="var(--card-secondary)" stop-opacity=".52"/><stop offset="1" stop-color="#111c31"/></linearGradient><radialGradient id="atmos-${game.id}"><stop stop-color="var(--card-primary)" stop-opacity=".3"/><stop offset="1" stop-color="var(--card-primary)" stop-opacity="0"/></radialGradient></defs>
      <circle cx="180" cy="78" r="100" fill="url(#atmos-${game.id})"/>
      <g fill="none" stroke="currentColor" opacity=".22"><ellipse cx="180" cy="77" rx="125" ry="39" transform="rotate(-12 180 77)"/><circle cx="180" cy="77" r="67" stroke-dasharray="2 6"/><path d="M22 25h55M22 25v16M338 130h-55M338 130v-16"/></g>
      <g fill="var(--card-secondary)" opacity=".78">
        <circle cx="${38 + game.id * 17 % 65}" cy="${27 + game.id * 11 % 87}" r="2"/>
        <circle cx="${260 + game.id * 13 % 58}" cy="${28 + game.id * 19 % 91}" r="2.5"/>
        <path d="M${57 + game.id % 20} 111h12m-6-6v12M${287 - game.id % 20} 43h12m-6-6v12" stroke="var(--card-secondary)" stroke-width="1.5"/>
      </g>
      ${scene}
    </svg>`;
  }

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
  function render({games, activeGames=games, plan, all, progress, icon, esc, finish, resume, extra, events, duels="",first,offer}) {
    const other=`<a class="arc-other" href="#/other">
      <img src="./assets/other/portrait.webp" width="48" height="48" alt="">
      <span><b>The Other You</b>Meet your digital double</span>
      <strong>Enter ${icon("chev",16)}</strong></a>`;
    const selectors = features.map(([id],i) =>
      `<button type="button" aria-label="Feature ${esc(games[id-1].name)}" title="${esc(games[id-1].name)}" data-feature="${i}" aria-pressed="false"></button>`
    ).join("");
    return `<div data-finish="${finish}" class="arc-hub studio-home ${resume?"ft-continuing":""} ${all.length?"returning":""}">
      <h1 class="sr-only">Cereora Cognitive Lab</h1>
      ${first?"":other}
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
        ${first?"":`<section class="studio-programme" aria-label="Daily programme">
          ${progress.programme(all,plan,games,icon,true)}</section>`}
      </div>
      ${first?other:""}
      ${offer?`<a class="arc-offer" href="#/membership">${icon("star",15)} ${esc(offer)} ${icon("chev",14)}</a>`:""}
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
        <div data-other-result hidden>${other}</div><div class="arc-grid"></div>
        <div class="arc-empty" hidden><h3>No matching games</h3><p></p><button class="arc-line-btn" data-reset>Show all games</button></div>
        <button class="arc-line-btn arc-more" data-more>Load more games ${icon("plus",15)}</button></div>
      </section>
      ${extra}
      <footer class="arc-footer"><div><b><img src="./assets/arcade/mark.svg" alt="" width="25" height="25">Cereora</b><p>Short games for focus, speed and language skills.</p></div>
        <a href="#/profile">Player profile</a><a href="#/history">Training history</a><a href="#/settings">Settings</a>
      </footer>
      </div>`;
  }
  function matchesGame(game,lab,words) {
    const text=[game.name,game.edition,game.ability,lab.name,...game.modes].join(" ").toLowerCase();
    return words.every(w=>text.includes(w));
  }
  function connect(root,{canPlay,mastery,games,activeGames=games,labs,icon,esc,art,read,write,all,progress,first}) {
    const $ = selector=>root.querySelector(selector);
    progress.celebrate(root);
    const batch=8;
    let slide = all.length % features.length, lab = -1, limit = batch;
    const stored = read("savedGames", []);
    const saved = new Set(Array.isArray(stored) ? stored : []);
    const curated = [6,32,17,4,16,29,2,18];
    const ordered = [...curated.map(id=>games[id-1]),...activeGames.filter(g=>!curated.includes(g.id))];
    const input=$(".arc-search input"),grid=$(".arc-grid");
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
        $(".arc-spot-content").innerHTML=`<div class="arc-caption"><span class="arc-feature-tag">First flight · Free · No sign-up</span>
          <h2>Lightspeed</h2><p>Test your reflexes in ten launches. Tap or press Space when HOLD changes to LAUNCH. Your results shape your digital double.</p>
          <div class="arc-hero-actions"><button class="arc-play" data-start="16" data-first data-quick>${icon("play",16)} Play free</button>
          <a href="#/home/games">Browse games</a></div></div>`;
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
      const other=lab===-1 && words.some(w=>w.length>=3 && w!=="the") &&
        words.every(w=>"the other you digital double doppelgänger doppelganger omega paradox stage 2".includes(w));
      $("[data-other-result]").hidden=!other;
      const matches=ordered.filter(g=>(lab===-1 || (lab===5 ? saved.has(g.id) : g.lab===lab)) && matchesGame(g,labs[g.lab],words));
      grid.innerHTML=matches.slice(0,limit).map(g=>{
        return `<article data-tier="${mastery.get(g.id)?.tier||0}" class="arc-game card-type-${g.lab}">
        <a href="#/exercise/${g.id}" aria-label="Play ${esc(g.name)}${g.edition?" · "+esc(g.edition):""}"><div class="arc-cover"><img class="ft-cover" alt="" src="./assets/sleeves/${g.id}.webp" loading="lazy" decoding="async">${engraving(mastery.get(g.id)?.tier)}</div>
        <div class="arc-game-info"><div class="arc-meta"><span class="arc-category">${icon(labs[g.lab].icon,14)}${categories[g.lab]}</span><span class="arc-duration">${g.minutes} min</span></div><h3>${esc(g.name)}</h3><p>${esc(g.edition || g.ability)}</p></div>${progress.card(g,all,mastery.get(g.id)?.tier)}<span class="card-play">${canPlay(g.id)?icon("play",18):g.id===20?"Try":"Pro"}</span></a>
        <div class="card-back" hidden><span class="arc-category">${categories[g.lab]}</span><h3>${esc(g.name)}</h3><p>${esc(g.how)}</p><a href="#/exercise/${g.id}" aria-label="Play ${esc(g.name)}">${icon("play",13)} Play</a></div>
        <button class="card-flip" type="button" data-flip aria-expanded="false" title="Game details" aria-label="Show details for ${esc(g.name)}">${icon("info",17)}</button>
        <button class="arc-save" data-save="${g.id}" aria-pressed="${saved.has(g.id)}" aria-label="${saved.has(g.id)?"Unsave":"Save"} ${esc(g.name)}" title="${saved.has(g.id)?"Unsave":"Save"} game">${icon("bookmark",15)}</button></article>`;}).join("");
      $("[data-more]").hidden=matches.length<=limit;
      $(".arc-empty").hidden=other||!!matches.length;
      $(".arc-empty p").textContent=lab===5 && !saved.size ? "Bookmark a game to add it to your saved collection." : "Try another search or category.";
      const total=matches.length+Number(other);
      $("[data-arc-status]").textContent=`${total} ${total===1?"game":"games"} · showing ${Math.min(matches.length,limit)+Number(other)}`;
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
  return {render,connect,cover,cardArt,cardPalette,matchesGame};
})();
