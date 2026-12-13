const outcomes = {
  caught: "Intruder caught",
  missed: "It slipped past",
  alarms: "False alarm",
  clear: "All clear",
};

function ledger(entries) {
  if (!entries.length) return "<li>Awaiting first signal</li>";
  return entries.map(({round, outcome}) =>
    `<li><span>${String(round).padStart(2, "0")}</span> ${outcomes[outcome]}</li>`).join("");
}

export function nightWatch(c, {pick, ri}) {
  const {index, level, practice, total, memory} = c;
  const target = practice ? index === 0 : memory.ghostSignals?.[index] ?? (index % 5 === 1 || Math.random() < .1);
  const letter = target ? "X" : pick([..."ABCEFHJKMNRSTV"]);
  const log = memory.watch ??= {caught:0, alarms:0, missed:0, recent:[]};
  const percent = Math.round(100 * index / total);
  return {
    prompt: "Respond only to X",
    choices: ["Respond"],
    answer: target ? 0 : -1,
    auto: 1750 - level * 75,
    target,
    condition: target ? "Go signal" : "Withhold",
    showControlsBeforeSignal: true,
    feedbackMs: 400,
    practiceTimeoutFeedbackMs: 750,
    stim: `<div class="night-watch"><div class="watch-water">
      <div class="watch-tallies"><span>Caught <b data-log="caught">${log.caught}</b></span>
      <span>False alarms <b data-log="alarms">${log.alarms}</b></span><span>Missed <b data-log="missed">${log.missed}</b></span></div>
      <div class="watch-scope"><i aria-hidden="true"></i><strong class="watch-glyph">+</strong></div>
      </div><div class="watch-station"><div class="watch-ledger"><small>Watch log</small>
      <ol aria-label="Recent signals">${ledger(log.recent)}</ol></div>
      <div class="watch-night"><span>Dusk</span><div role="progressbar" aria-label="Night watch"
      aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${index}" style="--night:${percent}%"><b></b></div><span>Dawn</span></div></div></div>`,
    setup(view) {
      const glyph = view.area.querySelector(".watch-glyph");
      view.later(ri(160, 650), () => {
        glyph.firstChild.data = letter;
        view.ready();
      });
    },
    reveal(stim, record) {
      const outcome = target ? (record.correct ? "caught" : "missed") : (record.correct ? "clear" : "alarms");
      if (outcome !== "clear") stim.querySelector(`[data-log="${outcome}"]`).textContent = ++log[outcome];
      log.recent.unshift({round:index + 1, outcome});
      log.recent = log.recent.slice(0, 3);
      stim.querySelector(".watch-ledger ol").innerHTML = ledger(log.recent);
      stim.querySelector(".night-watch").dataset.outcome = outcome;
      const progress = stim.querySelector('[role="progressbar"]');
      progress.setAttribute("aria-valuenow", index + 1);
      progress.style.setProperty("--night", (100 * (index + 1) / total) + "%");
      return outcomes[outcome];
    },
  };
}
