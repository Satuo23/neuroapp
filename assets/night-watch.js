// Vigilance Protocol presented as a lighthouse watch. Targets, signal order and
// timing are the same as the original go / no-go task.
globalThis.NightWatch = (() => {
  function trial(c, {n, level, practice, pick, ri}) {
    const go = practice ? n === 0 : n % 5 === 1 || Math.random() < .1;
    const letter = go ? "X" : pick("ABCEFHJKMNRSTV".split(""));
    const tally = (!practice && c.memory.watch) || {caught:0, alarms:0, missed:0};
    const progress = Math.round(100 * c.index / Math.max(1, c.total - 1));
    let scene;
    return {
      prompt: "Respond only to X",
      stim: '<div class="night-watch">' +
        '<div class="watch-log"><span>Caught <em data-log="caught">' + tally.caught + '</em></span>' +
        '<span>False alarms <em data-log="alarms">' + tally.alarms + '</em></span>' +
        '<span>Missed <em data-log="missed">' + tally.missed + '</em></span></div>' +
        '<div class="watch-scope"><i aria-hidden="true"></i><strong class="watch-glyph">+</strong></div>' +
        '<div class="watch-call" aria-hidden="true"></div>' +
        '<div class="watch-night" aria-hidden="true"><span>Dusk</span><div><b style="left:' + progress + '%"></b></div><span>Dawn</span></div></div>',
      choices: ["Respond"],
      answer: go ? 0 : -1,
      auto: 1750 - level * 75,
      target: go,
      condition: go ? "Go signal" : "Withhold",
      setup(v) {
        scene = v.area.querySelector(".night-watch");
        // Only the letter changes at onset, so nothing else cues the signal.
        v.later(ri(160, 650), () => {
          scene.querySelector(".watch-glyph").textContent = letter;
          v.ready();
        });
      },
      onAnswer(ok) {
        const outcome = go ? (ok ? "caught" : "missed") : (ok ? "clear" : "alarms");
        scene.classList.add("is-" + outcome);
        scene.querySelector(".watch-call").textContent =
          {caught:"Intruder caught", missed:"It slipped past", alarms:"False alarm", clear:"All clear"}[outcome];
        if (practice || outcome === "clear") return;
        c.memory.watch = {...tally, [outcome]:tally[outcome] + 1};
        scene.querySelector('[data-log="' + outcome + '"]').textContent = tally[outcome] + 1;
      }
    };
  }
  return {trial};
})();
