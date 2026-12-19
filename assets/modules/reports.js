import { esc } from "./data.js";
import { vocab, glossary } from "./content.js";
import { metrics } from "./metrics.js";
const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const percent = (a) =>
  a.length ? Math.round((100 * a.filter(Boolean).length) / a.length) : null;
function bars(title, items, unit, max, detail = "") {
  const valid = items.filter((x) => Number.isFinite(x[1]));
  if (!valid.length) return "";
  const peak = max || Math.max(...valid.map((x) => x[1]), 1);
  return (
    '<div class="report-block"><h3>' +
    title +
    '</h3><div class="reportbars">' +
    valid
      .map(
        ([label, value]) =>
          "<div><small>" +
          esc(label) +
          '</small><span><i style="width:' +
          Math.max(1, (100 * value) / peak) +
          '%"></i></span><b>' +
          Math.round(value) +
          unit +
          "</b></div>",
      )
      .join("") +
    "</div>" +
    (detail ? '<p class="note">' + detail + "</p>" : "") +
    "</div>"
  );
}
function chunks(ts) {
  const slices = Array.from({ length: Math.min(ts.length, 4) }, () => []);
  if (!slices.length) return slices;
  ts.forEach((t, i) =>
    slices[
      Math.min(slices.length - 1, Math.floor((i * slices.length) / ts.length))
    ].push(t),
  );
  return slices;
}
export function extraReport(g, s) {
  const ts = s.trials;
  const msec = (a) =>
    mean(a.filter((t) => t.correct && Number.isFinite(t.rt)).map((t) => t.rt));
  let html = "";
  const chapter = {11:"Aurora Sound",26:"Sky Ferry",34:"Skyline Studio",39:"Lantern Archive"}[g.id];
  if (chapter && (chapter===s.mode || chapter===s.variant)) {
    const tasks=[...new Set(ts.map(t=>t.condition).filter(Boolean))];
    html+=bars(chapter+" · accuracy by task",tasks.map(task=>{
      const attempts=ts.filter(t=>t.condition===task && typeof t.correct==="boolean");
      return [task+" (n="+attempts.length+")",percent(attempts.map(t=>t.correct))];
    }),"%",100,"Accuracy on the challenges you answered in this session.");
  }
  const correctTimes = ts
    .filter((t) => t.correct && Number.isFinite(t.rt))
    .map((t) => t.rt)
    .sort((a, b) => a - b);
  if ([3, 4, 8, 9, 18, 25, 26].includes(g.id)) {
    const blocks = chunks(ts);
    html += bars(
      "Accuracy across the session",
      blocks.map((block, i) => [
        "Block " + (i + 1),
        percent(block.map((t) => t.correct)),
      ]),
      "%",
      100,
      "Consecutive blocks contain similar numbers of trials. Compare accuracy alongside response time.",
    );
    if (g.id === 18)
      html += bars(
        "Decoding speed across blocks",
        blocks.map((a, i) => ["Block " + (i + 1), msec(a)]),
        " ms",
      );
  }
  if (g.id === 30) {
    const domains = [...new Set(ts.map(t => t.condition).filter(Boolean))];
    html += bars("Semantic accuracy by domain", domains.map(d => {
      const scored = ts.filter(t => t.condition === d && typeof t.correct === "boolean");
      return [d + " (n=" + scored.length + ")", percent(scored.map(t => t.correct))];
    }), "%", 100, "Descriptive accuracy on the concepts encountered in this session.");
  }
  if (g.id === 16 && correctTimes.length) {
    const lo = correctTimes[0],
      hi = correctTimes.at(-1),
      step = Math.max(1, Math.ceil((hi - lo + 1) / 5));
    const bins = Array.from(
      { length: Math.min(5, Math.floor((hi - lo) / step) + 1) },
      (_, i) => [
        String(lo + i * step) + "–" + String(lo + (i + 1) * step - 1) + " ms",
        0,
      ],
    );
    correctTimes.forEach((v) => bins[Math.floor((v - lo) / step)][1]++);
    html += bars("Response-time distribution", bins, " trials");
    html +=
      '<p class="note">' +
      ts.filter((t) => t.note === "Anticipation").length +
      " anticipations · " +
      ts.filter((t) => t.note === "Delayed response").length +
      " responses over 1,500 ms.</p>";
  }
  if (g.id === 17)
    html += bars(
      "Decision time by number of alternatives",
      [...new Set(ts.map(t => parseInt(t.condition)).filter(Number.isFinite))].sort((a,b) => a-b).map((n) => [
        n + " choices",
        msec(ts.filter((t) => t.condition === n + " alternatives")),
      ]),
      " ms",
    );
  if (g.id === 21) {
    const lags = [1, 2, 3, 5].map((n) => {
      const valid = ts.filter((t) => t.lag === n && t.firstCorrect);
      return [
        "Lag " + n + " (n=" + valid.length + ")",
        percent(valid.map((t) => t.secondCorrect)),
      ];
    });
    html +=
      bars(
        "Attentional-blink curve",
        lags,
        "%",
        100,
        "Second-target recognition is conditional on correct first-target recognition. Lags with no eligible trials are omitted.",
      ) ||
      '<p class="note">The blink curve requires trials with a correctly reported first target.</p>';
  }
  if (g.id === 6) {
    const sizes = [...new Set(ts.map((t) => t.size))].sort(
      (a, b) => parseInt(a) - parseInt(b),
    );
    html += bars(
      "Search time by set size",
      sizes.map((k) => [k, msec(ts.filter((t) => t.size === k))]),
      " ms",
    );
  }
  if (g.id === 10) {
    for (const scope of ["Global", "Local"]) {
      const inc = msec(
          ts.filter((t) => t.condition === scope + " · Incongruent"),
        ),
        con = msec(ts.filter((t) => t.condition === scope + " · Congruent"));
      if (inc !== null && con !== null)
        html +=
          '<p class="note">' +
          scope +
          " interference cost · " +
          Math.round(inc - con) +
          " ms.</p>";
    }
  }
  if (g.id === 25) {
    const revised = ts.filter((t) => t.condition === "Revised rule");
    html +=
      '<p class="note">' +
      ts.filter((t) => t.perseverative).length +
      " errors consistent with the previous rule across " +
      revised.length +
      " post-change trials.</p>";
  }
  if (g.id === 26 && s.mode !== "Sky Ferry") {
    const rev = ts.filter((t) => t.condition === "After reversal"),
      i = rev.findIndex((t) => t.correct);
    html +=
      '<p class="note">' +
      (i >= 0
        ? "First correct choice after reversal on trial " + (i + 1) + "."
        : "No correct choice recorded after reversal.") +
      "</p>";
  }
  if (g.id === 27) {
    for (const key of ["visualCorrect", "audioCorrect"]) {
      const name = key === "visualCorrect" ? "Visual" : "Auditory",
        base = ts.filter((t) => t.condition === name + " only"),
        both = ts.filter((t) => t.condition === "Combined");
      const single = percent(base.map((t) => t.correct)),
        dual = percent(both.map((t) => t[key]));
      if (single !== null && dual !== null)
        html +=
          '<p class="note">' +
          name +
          " accuracy cost · " +
          (single - dual) +
          " percentage points from single to combined trials.</p>";
    }
    html +=
      '<p class="note">The combined response uses four alternatives, so its timing includes additional response-selection demands.</p>';
  }
  if (g.id === 28) {
    if (s.mode !== "Parallax") {
      return '<p class="note">This saved reflection comes from the original Perspective Engine. Your writing is in the trial record. It has no accuracy score.</p>';
    }
    const tips = [
      ["Sightlines", "Trace a straight line from the observer to each object. Check what blocks the view."],
      ["Orientation", "Face the same direction as the observer before deciding which side is left."],
      ["Last seen", "Follow the object up to the last moment the observer could see it. Ignore later moves they missed."],
    ];
    const parts = [];
    let missed = 0, hint = "";
    for (const [name, tip] of tips) {
      const rounds = ts.filter(t => t.condition === name && typeof t.correct === "boolean");
      if (!rounds.length) continue;
      const hits = rounds.filter(t => t.correct).length;
      parts.push([`${name} · ${hits}/${rounds.length}`, 100 * hits / rounds.length]);
      if (rounds.length - hits > missed) {
        missed = rounds.length - hits;
        hint = tip;
      }
    }
    html += bars("Perspective taking · correct by task", parts, "%", 100, hint);
  }
  if (g.id === 40 && s.mode === "The Return") {
    const parts = [], lures = [];
    let hint = "", mostMissed = 0, timing = "";
    for (const [task, tip] of [
      ["Hold", "Follow the first marked koi through each crossing."],
      ["Widen", "Watch the whole pond for two ripples from the same koi."],
      ["Switch", "When the second koi lights up, follow it to the end."],
      ["Return", "Keep the first koi as your target even when the second one lights up."],
    ]) {
      const rounds = ts.filter(t => t.condition === task && typeof t.correct === "boolean");
      if (!rounds.length) continue;
      const hits = rounds.filter(t => t.correct).length;
      parts.push([`${task} · ${hits}/${rounds.length}`, 100 * hits / rounds.length]);
      if (rounds.length - hits > mostMissed) {
        mostMissed = rounds.length - hits;
        hint = tip;
      }
      if (task === "Switch" || task === "Return") {
        const known = rounds.filter(t => typeof t.decoy === "boolean");
        const caught = known.filter(t => !t.correct && t.decoy).length;
        if (known.length) lures.push(`${task} ${caught}/${known.length}`);
      }
      if (task === "Return") {
        const {median} = metrics(rounds);
        timing = median === null ? "No timed correct Return selections." :
          `Median correct Return selection · ${median} ms from when the koi stopped.`;
      }
    }
    html += bars("The Return · correct by task", parts, "%", 100, hint);
    if (timing) html += '<p class="note">' + timing + "</p>";
    if (lures.length) html += '<p class="note">Lure errors · ' + lures.join(" · ") +
      ". A lure error means you chose the other marked koi.</p>";
  }
  if ([23, 33].includes(g.id)) {
    const read = ts.reduce((a, t) => a + (t.readMs || 0), 0),
      words = ts.reduce((a, t) => a + (t.words || 0), 0);
    if (read > 0)
      html +=
        '<p class="note">Reading pace · ' +
        Math.round((60000 * words) / read) +
        " words/min. Interpret pace together with comprehension.</p>";
    const missed = ts.filter((t) => t.correct === false),
      tips = {
        "Literal comprehension":
          "Return to the stated observation before drawing conclusions.",
        Inference:
          "Check that the conclusion stays within the scope of the evidence.",
        "Causal reasoning":
          "Identify the proposed mechanism and a competing explanation.",
        "Critical evaluation":
          "Look for an uncontrolled variable or missing observation.",
        "Practical application":
          "Choose a new test that separates the competing explanations.",
      };
    if (missed.length) {
      html +=
        '<div class="report-block"><h3>Reading feedback</h3>' +
        [...new Set(missed.map((t) => t.question))]
          .map(
            (q) =>
              "<p><b>" +
              esc(q) +
              "</b> · " +
              esc(
                tips[q] ||
                  "Separate the main claim, its evidence and incidental detail.",
              ) +
              "</p>",
          )
          .join("") +
        "</div>";
    }
  }
  const terms = [
    ...new Set(
      ts.filter((t) => t.correct === false && t.word).map((t) => t.word),
    ),
  ];
  if (terms.length)
    html +=
      '<div class="report-block"><h3>Vocabulary for review</h3>' +
      terms
        .map((w) => {
          const entry = [...vocab, ...glossary].find((a) => a[0] === w);
          return entry
            ? "<p><b>" + esc(w) + "</b> · " + esc(entry[2]) + ".</p>"
            : "";
        })
        .join("") +
      '<a class="small-link" href="#/exercise/39">Open Vocabulary Memory System →</a></div>';
  if (g.id === 31 && s.variant === "On Air") {
    const sets = new Map();
    for (const t of ts) {
      if (!sets.has(t.set)) sets.set(t.set, {name:t.condition, words:[]});
      if (t.correct) sets.get(t.set).words.push(t.response);
    }
    html += "<h3>Words on air</h3>" + [...sets.values()].map(({name,words}) =>
      "<p><b>" + esc(name) + "</b> · " + (words.map(w=>esc(w)).join(", ") || "No matches") + "</p>").join("");
  } else if (g.id === 31)
    ts.forEach((t) => {
      html +=
        '<p class="note">' +
        esc(t.wordCount ?? 0) +
        " validated words · " +
        esc(t.repetitions ?? 0) +
        " repetitions" +
        (s.mode === "Semantic categories"
          ? " · " +
            esc(t.clusters ?? 0) +
            " category clusters · " +
            esc(t.switches ?? 0) +
            " category switches"
          : "") +
        ".</p>";
    });
  if (g.id === 35) {
    const keys = ["Meaning", "Grammar", "Naturalness", "Vocabulary", "Nuance"];
    html += bars(
      "Translation self-assessment",
      keys.map((k) => [
        k,
        mean(ts.filter((t) => t.rubric).map((t) => t.rubric[k])),
      ]),
      " / 5",
      5,
      "Ratings are your own comparisons with the reference translation.",
    );
  }
  if (s.colourCues && globalThis.NeuroforgeProgress.letterCues(s))
    html += '<p class="note">Letter cues were enabled for this session.</p>';
  return html;
}
