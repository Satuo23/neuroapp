(() => {
  // Particle burst on correct answers. Purely decorative: it runs only after
  // a response has been recorded, so it never overlaps a timed stimulus.
  const reduced = () =>
    document.body.classList.contains("reduced-motion") ||
    document.body.classList.contains("high-contrast") ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  let canvas, ctx, parts = [], running = false;
  function ensure() {
    if (canvas && canvas.isConnected) return;
    canvas = document.createElement("canvas");
    canvas.id = "nf-fx";
    canvas.setAttribute("aria-hidden", "true");
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
  }
  function burst(x, y, color, n = 34) {
    if (reduced()) return;
    ensure();
    if (!ctx) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2,
        v = 1.4 + Math.random() * 3.6;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2, life: 1, r: 1 + Math.random() * 2.2, color });
    }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }
  function tick() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = innerWidth, h = innerHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = w * dpr; canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalCompositeOperation = "lighter";
    parts = parts.filter((p) => (p.life -= 0.022) > 0);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vx *= 0.96; p.vy = p.vy * 0.96 + 0.06;
      ctx.globalAlpha = p.life * p.life;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * (0.6 + p.life * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (parts.length) requestAnimationFrame(tick);
    else { running = false; ctx.clearRect(0, 0, w, h); }
  }
  const accentOf = (el) => {
    const host = el.closest(".exercise-screen");
    const c = host && getComputedStyle(host).getPropertyValue("--exercise-accent").trim();
    return c || "#6ae8c1";
  };
  const centre = (el) => {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  new MutationObserver((records) => {
    for (const m of records) {
      if (m.type === "attributes") {
        const el = m.target;
        if (el.classList?.contains("answer-hit") && !el.dataset.fx) {
          el.dataset.fx = "1";
          const [x, y] = centre(el);
          burst(x, y, accentOf(el), 26);
        }
      } else {
        for (const node of m.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.matches(".exercise-screen") && running) {
            // Clear the previous hit before the next timed signal is painted.
            parts.length = 0;
            ctx.clearRect(0, 0, innerWidth, innerHeight);
          }
          const fb = node.matches?.(".feedback.correct") ? node : node.querySelector?.(".feedback.correct");
          if (fb) {
            const icon = fb.querySelector(".icon") || fb;
            requestAnimationFrame(() => {
              if (!icon.isConnected) return;
              const [x, y] = centre(icon);
              burst(x, y, "#6ae8c1", 40);
            });
          }
        }
      }
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
})();
