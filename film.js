{
// The dream look shared by Home's rooms and the taped prints (styles in site.css, "dream"): the picture's edges melt out of focus, its blacks
// go milky, its highlights bloom, light leaks in the plug-in's colour, and out-of-focus lights float around the edges, clear of the unit in the
// middle and scattered anew on every visit.
const dreamLayers = img => {
  const div = name => Object.assign(document.createElement("div"), { className: name }), rnd = (a, b) => a + Math.random() * (b - a);
  const copy = name => { if (!img) return []; const c = img.cloneNode(); c.className = name; c.alt = ""; for (const a of ["id", "style", "fetchpriority"]) c.removeAttribute(a); return [c]; };
  const bokeh = div("film-bokeh");
  for (let k = 0; k < 11; k++) {
    const b = document.createElement("i"), side = k % 4, edge = rnd(-4, 13), along = rnd(2, 98), size = rnd(4, 13);
    const x = side === 0 ? edge : side === 1 ? 100 - edge : along, y = side === 2 ? edge : side === 3 ? 100 - edge : along;
    b.style.cssText = `left:${x}%;top:${y}%;width:${size}%;opacity:${rnd(.14, .42)}`;
    if (k % 3 === 0) b.className = "tinted";
    bokeh.append(b);
  }
  return [...copy("film-soft"), div("film-lift"), ...copy("film-halo"), div("film-leak"), div("film-rays"), div("film-vig"), bokeh];
};

// Shared dust scheduler respecting saved html.still, motion-toggle, visibilitychange, and dynamic prefers-reduced-motion.
const createDustScheduler = (onSize, onFrame, onClear) => {
  const reducedMQ = matchMedia("(prefers-reduced-motion: reduce)");
  let raf = null;
  let last = 0;

  const shouldRun = () =>
    !document.hidden &&
    !reducedMQ.matches &&
    !document.documentElement.classList.contains("still");

  const tick = (t) => {
    const dt = Math.min(50, t - last);
    last = t;
    onFrame(t, dt);
    if (raf !== null) raf = requestAnimationFrame(tick);
  };

  const sync = () => {
    if (shouldRun()) {
      if (raf !== null) return;
      onSize();
      last = performance.now();
      raf = requestAnimationFrame(tick);
    } else if (raf !== null) {
      cancelAnimationFrame(raf);
      raf = null;
      onClear();
    }
  };

  addEventListener("resize", () => {
    if (raf !== null) onSize();
  });
  document.addEventListener("visibilitychange", sync);
  if (typeof reducedMQ.addEventListener === "function") {
    reducedMQ.addEventListener("change", sync);
  } else if (typeof reducedMQ.addListener === "function") {
    reducedMQ.addListener(sync);
  }
  window.addEventListener("motion-toggle", sync);

  sync();
};

// Film look for the homepage rooms (styles in site.css, "Film look"). Adds each room's dream layers and tint, one overlay for the stage,
// and the dust: soft specks drifting on a canvas, the near ones out of focus, one now and then catching the light.
// The dust pauses with the tab, html.still, motion-toggle, and dynamic prefers-reduced-motion.
(() => {
  const box = document.querySelector(".rooms"); if (!box) return;
  for (const r of box.querySelectorAll(".room")) {
    const img = r.querySelector(":scope > img"); if (!img) continue;
    // under the words, over the picture; heroseq.js swaps the two blurred copies for canvases that follow the turning unit
    const dream = document.createElement("div"); dream.className = "room-dream"; dream.setAttribute("aria-hidden", "true"); dream.append(...dreamLayers(img));
    const tint = document.createElement("div"); tint.className = "film-tint";
    img.after(dream, tint);
  }
  const film = document.createElement("div"); film.className = "film"; film.setAttribute("aria-hidden", "true");
  film.innerHTML = '<div class="film-lift"></div><div class="film-rays"></div><canvas class="film-dust"></canvas><div class="film-grain"></div><div class="film-flicker"></div><div class="film-vig"></div>';
  const bar = box.querySelector(".room-bar"); box.insertBefore(film, bar);
  const cv = film.querySelector("canvas"), cx = cv.getContext("2d");
  let P = [], W = 0, H = 0, dpr = 1;
  function size() {
    dpr = 1; W = cv.width = film.clientWidth * dpr; H = cv.height = film.clientHeight * dpr;
    const n = Math.round((innerWidth < 700 ? 20 : 50) * Math.min(1, film.clientWidth * film.clientHeight / 1.2e6 + 0.4));
    while (P.length < n) P.push({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() ** 2 * 3.2, vx: (Math.random() - 0.5) * 4e-5,
      vy: -2e-5 - Math.random() * 6e-5, ph: Math.random() * 6.28, tw: 0.3 + Math.random() * 0.9, glint: 0 });
    P.length = n;
  }
  function frame(t, dt) {
    cx.clearRect(0, 0, W, H);
    for (const p of P) {
      p.x += p.vx * dt + Math.sin(t / 3000 + p.ph) * 2e-5 * dt; p.y += p.vy * dt;
      if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
      if (p.x < -0.02) p.x = 1.02; else if (p.x > 1.02) p.x = -0.02;
      if (p.glint <= 0 && Math.random() < 4e-4 * dt / 16) p.glint = 1;
      p.glint = Math.max(0, p.glint - dt / 900);
      const near = p.r > 2.6, a = Math.min(1, (0.18 + 0.22 * Math.sin(t / 1000 * p.tw + p.ph) ** 2) * 0.8 + p.glint * 0.4);
      const R = p.r * dpr * (near ? 1.8 : 1) * 2, X = p.x * W, Y = p.y * H;
      const g = cx.createRadialGradient(X, Y, 0, X, Y, R);
      g.addColorStop(0, `rgba(255,244,222,${a})`); g.addColorStop(near ? 0.25 : 0.45, `rgba(255,244,222,${a * 0.35})`); g.addColorStop(1, "rgba(255,244,222,0)");
      cx.fillStyle = g; cx.beginPath(); cx.arc(X, Y, R, 0, 6.29); cx.fill();
    }
  }
  function clear() {
    cx.clearRect(0, 0, W, H);
  }
  createDustScheduler(size, frame, clear);
})();

// The rest of the site gets the same look as the homepage rooms. The page gets grain, flicker, a soft vignette and dust
// drifting across the whole window, prints included. A taped print is a dream of the picture:
// its highlights bloom, its edges melt out of focus, light leaks in the plug-in's colour, and soft bokeh drifts through (styles in site.css).
(() => {
  if (document.querySelector(".rooms")) return;
  const page = document.createElement("div"); page.className = "page-film"; page.setAttribute("aria-hidden", "true");
  page.innerHTML = '<div class="film-grain"></div><div class="film-flicker"></div><div class="film-vig"></div><canvas class="film-dust"></canvas>';
  document.body.append(page);
  const layers = [{ host: page, cv: page.querySelector("canvas"), dense: 34 }];
  document.querySelectorAll(".plate.photo").forEach(print => {
    const img = print.querySelector("img");
    const film = document.createElement("div"); film.className = "print-film"; film.setAttribute("aria-hidden", "true");
    film.append(...dreamLayers(img));
    print.append(film);
  });
  for (const L of layers) {
    L.cx = L.cv.getContext("2d"); L.P = [];
  }
  function size() {
    const dpr = 1;
    for (const L of layers) {
      L.dpr = dpr; L.W = L.cv.width = L.host.clientWidth * dpr; L.H = L.cv.height = L.host.clientHeight * dpr;
      const n = Math.round((innerWidth < 700 ? L.dense * 0.4 : L.dense) * Math.min(1, L.host.clientWidth * L.host.clientHeight / 1.2e6 + 0.4));
      while (L.P.length < n) L.P.push({ x: Math.random(), y: Math.random(), r: 0.6 + Math.random() ** 2 * 3.2, vx: (Math.random() - 0.5) * 4e-5,
        vy: -2e-5 - Math.random() * 6e-5, ph: Math.random() * 6.28, tw: 0.3 + Math.random() * 0.9, glint: 0 });
      L.P.length = n;
    }
  }
  function frame(t, dt) {
    for (const L of layers) {
      const { cx, W, H, dpr } = L; cx.clearRect(0, 0, W, H);
      for (const p of L.P) {
        p.x += p.vx * dt + Math.sin(t / 3000 + p.ph) * 2e-5 * dt; p.y += p.vy * dt;
        if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); }
        if (p.x < -0.02) p.x = 1.02; else if (p.x > 1.02) p.x = -0.02;
        if (p.glint <= 0 && Math.random() < 4e-4 * dt / 16) p.glint = 1;
        p.glint = Math.max(0, p.glint - dt / 900);
        const near = p.r > 2.6, a = Math.min(1, (0.18 + 0.22 * Math.sin(t / 1000 * p.tw + p.ph) ** 2) * 0.8 + p.glint * 0.4);
        const R = p.r * dpr * (near ? 1.8 : 1) * 2, X = p.x * W, Y = p.y * H, g = cx.createRadialGradient(X, Y, 0, X, Y, R);
        g.addColorStop(0, `rgba(255,244,222,${a})`); g.addColorStop(near ? 0.25 : 0.45, `rgba(255,244,222,${a * 0.35})`); g.addColorStop(1, "rgba(255,244,222,0)");
        cx.fillStyle = g; cx.beginPath(); cx.arc(X, Y, R, 0, 6.29); cx.fill();
      }
    }
  }
  function clear() {
    for (const L of layers) L.cx.clearRect(0, 0, L.W, L.H);
  }
  createDustScheduler(size, frame, clear);
})();
}
