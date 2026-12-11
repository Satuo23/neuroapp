import { settings } from "./data.js";
export function animateField(hero) {
  const canvas = document.createElement("canvas");
  canvas.className = "neuralfield";
  canvas.setAttribute("aria-hidden", "true");
  hero.prepend(canvas);
  const context = canvas.getContext("2d");
  if (!context) return;
  let pointer = null,
    last = 0,
    visible = true;
  hero.onpointermove = (e) => {
    const r = hero.getBoundingClientRect();
    pointer = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  hero.onpointerleave = () => (pointer = null);
  const nodes = Array.from({ length: 58 }, (_, i) => ({
    x: ((i * 97 + 7) % 103) / 103,
    y: ((i * 53 + 9) % 109) / 109,
    r: i % 9 === 0 ? 1.7 : 0.8,
  }));
  function draw(t) {
    if (!hero.isConnected) {
      observer.disconnect();
      return;
    }
    if (visible && !document.hidden && (t - last > 90 || !last)) {
      const w = hero.clientWidth,
        h = hero.clientHeight,
        dpr = Math.min(2, devicePixelRatio);
      if (
        canvas.width !== Math.round(w * dpr) ||
        canvas.height !== Math.round(h * dpr)
      ) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, w, h);
      const tm = settings.motion ? 0 : t * 0.00016;
      const points = nodes.map((n, i) => {
        const x = n.x * w + 3 * Math.sin(tm + i),
          y = n.y * h + 3 * Math.cos(tm * 0.7 + i);
        let lit = 0;
        if (pointer)
          lit = Math.max(
            0,
            1 - Math.hypot(x / w - pointer[0], y / h - pointer[1]) / 0.19,
          );
        return { x, y, lit, r: n.r };
      });
      for (let i = 0; i < points.length; i++) {
        const n = points[i];
        context.beginPath();
        context.arc(n.x, n.y, n.r + n.lit * 0.8, 0, 2 * Math.PI);
        context.fillStyle = "rgba(117,212,188," + (0.16 + n.lit * 0.4) + ")";
        context.fill();
        if (n.x < w * 0.35) continue;
        for (let j = i + 1; j < points.length; j++) {
          const m = points[j],
            d = Math.hypot(n.x - m.x, n.y - m.y);
          if (d > 85) continue;
          context.beginPath();
          context.moveTo(n.x, n.y);
          context.lineTo(m.x, m.y);
          context.strokeStyle =
            "rgba(104,205,181," + (1 - d / 85) * (0.13 + n.lit * 0.27) + ")";
          context.lineWidth = 0.65;
          context.stroke();
        }
      }
      for (const [x, y] of [
        [0.48, 0.18],
        [0.54, 0.76],
        [0.91, 0.23],
        [0.93, 0.73],
      ]) {
        context.beginPath();
        context.moveTo(w * x - 3, h * y);
        context.lineTo(w * x + 3, h * y);
        context.moveTo(w * x, h * y - 3);
        context.lineTo(w * x, h * y + 3);
        context.strokeStyle = "#8ccebd59";
        context.lineWidth = 0.6;
        context.stroke();
      }
      last = t;
    }
    if (!settings.motion && visible) requestAnimationFrame(draw);
  }
  const observer = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible) requestAnimationFrame(draw);
  });
  observer.observe(hero);
}
