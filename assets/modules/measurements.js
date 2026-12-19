import {esc} from "./data.js";
import {metrics} from "./metrics.js";

export function metricDetails(g, s) {
  const m=metrics(s.trials);
  let rows = [
    m.n ? ["Scored responses", m.n] : ["Unscored responses", s.trials.length],
    ["Time in session", Math.round(s.seconds) + " s"],
  ];
  if (m.sd !== null) rows.push(["Response variability (SD)", m.sd + " ms"]);
  const ts = s.trials;
  const avg = (a) =>
    a.length ? a.reduce((v, t) => v + t.rt, 0) / a.length : null;
  const group = (key) => [...new Set(ts.map((t) => t[key]).filter(Boolean))];
  const dimensions=["condition", "ruleType", "location", "size"];
  if (![26,30].includes(g.id)) dimensions.push("question");
  dimensions.forEach((key) =>
    group(key).forEach((k) => {
      const list = ts.filter((t) => t[key] === k),
        met = metrics(list);
      if (!met.n) return;
      rows.push([
        k,
        (met.accuracy === null ? "" : met.accuracy + "%") +
          (met.median === null ? "" : " · " + met.median + " ms"),
      ]);
    }),
  );
  [
    ["condition", "Incongruent", "Congruent", "Interference cost"],
    ["ruleType", "Switch", "Repeat", "Switch cost"],
    ["condition", "Combined", "Visual only", "Dual-task RT cost"],
    ["condition", "Resumption", "Ongoing", "Resumption cost"],
    ["ruleType", "Repeat", "Single rule", "Mixing cost"],
  ].forEach(([key, a, b, title]) => {
    const x = avg(ts.filter((t) => t[key] === a && t.correct && t.rt != null)),
      y = avg(ts.filter((t) => t[key] === b && t.correct && t.rt != null));
    if (x !== null && y !== null) rows.push([title, Math.round(x - y) + " ms"]);
  });
  const signals=ts.filter(t=>typeof t.target==="boolean" && typeof t.correct==="boolean");
  if (signals.length) {
    const a = signals.filter((t) => t.target===true),
      b = signals.filter((t) => t.target === false);
    const hits = a.filter((t) => t.correct).length,
      fa = b.filter((t) => !t.correct).length;
    rows.push(
      ["Hits / misses", hits + " / " + (a.length - hits)],
      ["False alarms", fa],
    );
    if (a.length && b.length) {
      const z = (p) => {
        const sign = p < 0.5 ? -1 : 1,
          t = Math.sqrt(-2 * Math.log(Math.min(p, 1 - p)));
        return (
          sign *
          (t -
            (2.515517 + 0.802853 * t + 0.010328 * t * t) /
              (1 + 1.432788 * t + 0.189269 * t * t + 0.001308 * t * t * t))
        );
      };
      rows.push([
        "Sensitivity (corrected d′)",
        (
          z((hits + 0.5) / (a.length + 1)) - z((fa + 0.5) / (b.length + 1))
        ).toFixed(2),
      ]);
    }
  }
  if (g.id === 5 && ts.some((t) => t.location))
    rows.push(["View condition", "Fixation unverified"]);
  if (g.id === 18)
    rows.push([
      "Correct substitutions / min",
      (
        (ts.filter((t) => t.correct).length * 60) /
        Math.max(1, s.seconds)
      ).toFixed(1),
    ]);
  if (ts.some((t) => t.readMs))
    rows.push([
      "Reading time",
      (ts.reduce((a, t) => a + (t.readMs || 0), 0) / 1000).toFixed(1) + " s",
    ]);
  return (
    '<div class="measurements">' +
    rows
      .map(
        ([k, v]) =>
          "<div><small>" + esc(k) + "</small><b>" + esc(v) + "</b></div>",
      )
      .join("") +
    "</div>"
  );
}
