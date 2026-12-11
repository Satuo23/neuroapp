const med = (arr) => {
  const a = [...arr].sort((a, b) => a - b);
  return a.length ? (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2 : null;
};
export function metrics(ts) {
  const scored = ts.filter((t) => typeof t.correct === "boolean"),
    rts = scored
      .filter((t) => t.correct && Number.isFinite(t.rt))
      .map((t) => t.rt),
    avg = rts.reduce((a, b) => a + b, 0) / Math.max(1, rts.length);
  return {
    n: scored.length,
    accuracy: scored.length
      ? Math.round(
          (100 * scored.filter((t) => t.correct).length) / scored.length,
        )
      : null,
    median: rts.length ? Math.round(med(rts)) : null,
    sd:
      rts.length > 1
        ? Math.round(
            Math.sqrt(
              rts.reduce((a, b) => a + (b - avg) ** 2, 0) / (rts.length - 1),
            ),
          )
        : null,
  };
}
export function renderChart(ts) {
  const vals = ts
    .map((t, i) => ({ i: i + 1, rt: t.rt, ok: t.correct }))
    .filter((t) => t.ok && Number.isFinite(t.rt));
  if (!vals.length)
    return '<p class="note">No correct timed responses in this selection.</p>';
  const w = 740,
    h = 141,
    pad = 39,
    max = Math.max(
      100,
      Math.ceil(Math.max(...vals.map((v) => v.rt)) / 100) * 100,
    ),
    x = (i) => pad + ((i - 1) * (w - pad - 12)) / Math.max(1, ts.length - 1),
    y = (rt) => h - 22 - ((h - 38) * rt) / max,
    pts = vals.map((v) => x(v.i).toFixed(1) + "," + y(v.rt).toFixed(1));
  return (
    '<div class="chart"><svg viewBox="0 0 ' +
    w +
    " " +
    h +
    '" role="img" aria-label="Correct response times by trial"><g>' +
    [0, 0.5, 1]
      .map(
        (v) =>
          '<path d="M' +
          pad +
          " " +
          y(v * max) +
          "H" +
          (w - 10) +
          '" stroke="#28323b" stroke-dasharray="3 5"/><text x="' +
          (pad - 6) +
          '" y="' +
          (y(v * max) + 3) +
          '" text-anchor="end">' +
          Math.round(v * max) +
          "</text>",
      )
      .join("") +
    '</g><polygon points="' +
    pad +
    "," +
    (h - 22) +
    " " +
    pts.join(" ") +
    " " +
    x(vals.at(-1).i) +
    "," +
    (h - 22) +
    '" fill="#65dcb710"/><polyline points="' +
    pts.join(" ") +
    '" fill="none" stroke="#76dfbf" stroke-width="2"/>' +
    vals
      .filter((_, i) => i % Math.max(1, Math.floor(vals.length / 50)) === 0)
      .map(
        (v) =>
          '<circle cx="' +
          x(v.i) +
          '" cy="' +
          y(v.rt) +
          '" r="3" fill="#8eefcd"><title>Trial ' +
          v.i +
          " · " +
          Math.round(v.rt) +
          " ms</title></circle>",
      )
      .join("") +
    '<text x="' +
    pad +
    '" y="' +
    (h - 4) +
    '">Trial 1</text><text x="' +
    (w - 12) +
    '" y="' +
    (h - 4) +
    '" text-anchor="end">Trial ' +
    ts.length +
    "</text></svg></div>"
  );
}
