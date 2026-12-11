// Rapid Comparison presented as a cargo inspection. Scoring and difficulty match the
// original game: 4–9 characters, with at most one position changed.
globalThis.CargoInspector = (() => {
  const freighter = '<svg viewBox="0 0 600 110" preserveAspectRatio="none" aria-hidden="true">' +
    '<path class="flame" d="M46 38L2 55L46 72Z"/>' +
    '<path class="hull" d="M44 24H96L116 8H430L452 24H520Q575 34 596 55Q575 78 520 86H452L430 102H116L96 86H44Z"/>' +
    '<path class="trim" d="M52 31H510Q552 39 576 55M52 79H510Q536 76 556 68"/>' +
    '<path class="glass" d="M522 40Q555 45 570 54H522Z"/>' +
    '<g class="engine"><rect x="30" y="30" width="22" height="18" rx="3"/><rect x="30" y="62" width="22" height="18" rx="3"/></g></svg>';

  function trial(c, {level, mode, syms, pick, ri, coin}) {
    const n = Math.min(9, 3 + level),
      list = mode === "Letters" ? "ABCEFHJK" : mode === "Numbers" ? "12346789" : syms,
      one = Array.from({length:n}, () => pick(list)),
      two = [...one],
      same = coin(),
      p = ri(0, n - 1);
    if (!same) two[p] = pick([...list].filter(x => x !== one[p]));

    const chain = c.practice ? 0 : c.memory.cargoChain || 0;
    const cleared = c.practice ? 0 : c.memory.cargoCleared || 0;
    const rush = !c.practice && c.index >= c.total - 3;
    const ship = (code, name, cls) =>
      '<div class="cargo-ship ' + cls + '">' + freighter +
      '<small>' + name + '</small><div class="cargo-code" role="img" aria-label="' + name + ': ' + code.join(" ") + '">' +
      code.map(ch => '<b aria-hidden="true">' + ch + '</b>').join("") + '</div></div>';
    const pips = Array.from({length:c.total}, (_, i) => '<i class="' + (i < c.index ? "done" : i === c.index ? "now" : "") + '"></i>').join("");

    return {
      prompt: "Do the two cargo codes match?",
      choices: ["Same", "Different"],
      answer: same ? 0 : 1,
      size: n + " characters",
      feedbackMs: 1050,
      stim: '<div class="cargo' + (rush ? " rush" : "") + '" style="--n:' + n + '">' +
        '<div class="cargo-hud"><span>' + (rush ? "Final rush" : "Dock 7") + '</span><span class="cargo-chain">Chain <em>' + chain + '</em></span><span>Cleared <em>' + cleared + '</em></span></div>' +
        ship(one, "Manifest", "manifest") + ship(two, "Arrival", "arrival") +
        '<div class="cargo-stamp" hidden></div><div class="cargo-pips" aria-hidden="true">' + pips + '</div></div>',
      setup(v) {
        const labels = v.area.querySelectorAll("[data-choice] .answer-content");
        labels[0].textContent = "✓ Match · Pass";
        labels[1].textContent = "≠ Mismatch · Hold";
        v.ready();
      },
      reveal(stim, rec) {
        const scene = stim.querySelector(".cargo");
        const next = rec.correct ? chain + 1 : 0;
        if (!c.practice) {
          c.memory.cargoChain = next;
          if (rec.correct) c.memory.cargoCleared = cleared + 1;
          scene.querySelector(".cargo-chain em").textContent = next;
          scene.querySelectorAll(".cargo-hud em")[1].textContent = cleared + (rec.correct ? 1 : 0);
        }
        scene.classList.add(same ? "passed" : "held", rec.correct ? "right" : "wrong");
        if (!same) scene.querySelectorAll(".cargo-code").forEach(code => code.children[p].classList.add("fault"));
        const stamp = scene.querySelector(".cargo-stamp");
        stamp.textContent = same ? "Passed" : "Held";
        stamp.hidden = false;
        return (rec.correct ? "Good call" : "Missed it") + " · " +
          (same ? "the codes match" : "position " + (p + 1) + " differs");
      }
    };
  }
  return {trial};
})();
