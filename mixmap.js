// The Mix Map, replayed: a timeline exported offline by Tulā's own analysis (tools/mask_stems.cpp --json in the tula
// repo: MapFeed band levels and pan, the masking measure at default settings) drawn as the map lays it out.
// Left to right: stereo position. Bottom to top: pitch, 40 Hz to 20 kHz. A ring marks a band the rest of the mix buries.
(() => {
  const fig = document.querySelector("[data-mixmap]");
  if (!fig) return;
  const cv = fig.querySelector("canvas"), ctx = cv.getContext("2d");
  const now = fig.querySelector(".mm-now"), bar = fig.querySelector(".mm-bar i"), btn = fig.querySelector(".mm-play"), keys = fig.querySelector(".mm-keys");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COL = ["#f2e6c9", "#e8b04a", "#e895a0", "#c58bff", "#ffb35c", "#5fb0cc", "#5fd4b4", "#9fb4ff"];
  let D = null, T = 0, playing = false, visible = false, last = 0, solo = -1, W = 0, H = 0, dpr = 1;

  const decode = s => {   // per track: 24 levels (2 dB steps), 24 pans (-9..9), 24 maskers (-2 crowded, -1 none)
    const n = D.names.length, B = D.bands, out = [];
    for (let i = 0; i < n; i++) {
      const o = i * B * 3, t = { e: [], p: [], m: [] };
      for (let b = 0; b < B; b++) { t.e.push((s.charCodeAt(o + b) - 48) * 2); t.p.push((s.charCodeAt(o + B + b) - 57) / 9); t.m.push(s.charCodeAt(o + 2 * B + b) - 50); }
      out.push(t);
    }
    return out;
  };
  const hzOf = b => D.lo * Math.pow(D.hi / D.lo, (b + 0.5) / D.bands);
  const fmt = h => h >= 1000 ? (h / 1000).toFixed(h >= 10000 ? 0 : 1) + "k" : Math.round(h) + "";
  const yOf = hz => H - 28 - (Math.log(hz / D.lo) / Math.log(D.hi / D.lo)) * (H - 52);
  const xOf = p => 54 + (p + 1) / 2 * (W - 78);

  function size() {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw() {
    if (!D) return;
    const n = D.f.length, x = T * D.fps, i0 = Math.floor(x) % n, i1 = (i0 + 1) % n, k = x - Math.floor(x);
    const a = decode(D.f[i0]), b = decode(D.f[i1]);
    ctx.clearRect(0, 0, W, H);
    ctx.font = "11px 'IBM Plex Mono', monospace"; ctx.fillStyle = "#8d8899"; ctx.strokeStyle = "#2a2733"; ctx.lineWidth = 1;
    for (const hz of [50, 100, 200, 500, 1000, 2000, 5000, 10000]) {
      const y = Math.round(yOf(hz)) + .5;
      ctx.beginPath(); ctx.moveTo(48, y); ctx.lineTo(W - 18, y); ctx.stroke(); ctx.textAlign = "right"; ctx.fillText(fmt(hz), 42, y + 4);
    }
    ctx.textAlign = "center";
    [["L", -1], ["C", 0], ["R", 1]].forEach(([s, p]) => { const xx = Math.round(xOf(p)) + .5; ctx.beginPath(); ctx.moveTo(xx, 14); ctx.lineTo(xx, H - 24); ctx.stroke(); ctx.fillText(s, xx, H - 8); });
    const pos = [];
    for (let t = 0; t < a.length; t++) {
      pos.push([]);
      for (let bb = 0; bb < D.bands; bb++) {
        const e = a[t].e[bb] + (b[t].e[bb] - a[t].e[bb]) * k, p = a[t].p[bb] + (b[t].p[bb] - a[t].p[bb]) * k;
        pos[t].push([xOf(p), yOf(hzOf(bb)), e]);
      }
    }
    const dim = t => solo >= 0 && solo !== t;
    ctx.globalCompositeOperation = "lighter";
    for (let t = 0; t < pos.length; t++)
      for (const [px, py, e] of pos[t]) {
        if (e < 6) continue;
        const r = 3 + e / 60 * 15, al = (dim(t) ? .06 : .22 + .5 * e / 60);
        const g = ctx.createRadialGradient(px, py, 0, px, py, r);
        g.addColorStop(0, COL[t] + Math.round(al * 255).toString(16).padStart(2, "0")); g.addColorStop(1, COL[t] + "00");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
      }
    ctx.globalCompositeOperation = "source-over";
    let worst = null;
    const hits = [];   // the six loudest bands one track alone buries: the calm view (crowded bands stay unmarked)
    for (let t = 0; t < pos.length; t++)
      for (let bb = 0; bb < D.bands; bb++) if (a[t].m[bb] >= 0 && pos[t][bb][2] >= 20 && !dim(t)) hits.push([pos[t][bb][2], t, bb]);
    hits.sort((x, y) => y[0] - x[0]);
    for (const [, t, bb] of hits.slice(0, 6)) {
        const m = a[t].m[bb], [px, py, e] = pos[t][bb];
        ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.setLineDash([2, 3]); ctx.beginPath(); ctx.arc(px, py, 4 + e / 60 * 13, 0, 7); ctx.stroke(); ctx.setLineDash([]);
        if (m >= 0) { const [qx, qy] = pos[m][bb]; ctx.strokeStyle = COL[m] + "88"; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(qx, qy); ctx.stroke(); }
        if (!worst || e > worst.e) worst = { t, m, bb, e };
      }
    if (now) {
      if (worst) {
        let lo = worst.bb, hi = worst.bb;
        while (lo > 0 && a[worst.t].m[lo - 1] === worst.m) lo--;
        while (hi < D.bands - 1 && a[worst.t].m[hi + 1] === worst.m) hi++;
        const band = `${fmt(D.lo * Math.pow(D.hi / D.lo, lo / D.bands))}–${fmt(D.lo * Math.pow(D.hi / D.lo, (hi + 1) / D.bands))} Hz`;
        now.textContent = `${D.names[worst.t]} buried at ${band}, ${worst.m >= 0 ? "by " + D.names[worst.m] : "crowded by several tracks"}`;
      } else now.textContent = "Nothing buried right now";
    }
    if (bar) bar.style.width = (100 * (T / (n / D.fps))) + "%";
  }

  function loop(ts) {
    if (!playing) return;
    const dt = last ? Math.min(.1, (ts - last) / 1000) : 0; last = ts;
    T = (T + dt) % (D.f.length / D.fps); draw();
    requestAnimationFrame(loop);
  }
  function setPlay(on) {
    on = on && visible && !!D;
    if (btn) { btn.textContent = wanted ? "Pause" : "Play"; btn.setAttribute("aria-pressed", String(wanted)); }
    if (on === playing) return;
    playing = on; last = 0;
    if (on) requestAnimationFrame(loop);
  }
  let wanted = !reduce;
  btn && btn.addEventListener("click", () => { wanted = !wanted; setPlay(wanted); });
  fig.querySelector(".mm-bar")?.addEventListener("click", e => { const r = e.currentTarget.getBoundingClientRect(); T = (e.clientX - r.left) / r.width * (D.f.length / D.fps); draw(); });
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; setPlay(wanted); }, { rootMargin: "100px 0px" }).observe(cv);
  document.addEventListener("visibilitychange", () => setPlay(wanted && !document.hidden));
  new ResizeObserver(() => { size(); draw(); }).observe(cv);

  fetch(fig.dataset.mixmap).then(r => r.json()).then(d => {
    D = d;
    if (keys) keys.innerHTML = D.names.map((nm, i) => `<button type="button" aria-pressed="false" style="--c:${COL[i]}">${nm}</button>`).join("");
    keys?.querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => {
      solo = solo === i ? -1 : i;
      keys.querySelectorAll("button").forEach((o, j) => o.setAttribute("aria-pressed", String(j === solo)));
      draw();
    }));
    if (reduce) T = 12;   // a still on a busy moment; Play or the bar moves it
    size(); draw(); setPlay(wanted);
  }).catch(() => { if (now) now.textContent = "The map data didn't load."; });
})();
