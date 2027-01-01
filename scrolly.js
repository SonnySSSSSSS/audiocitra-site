// Scroll story: a [data-scrolly="folder"] section whose stage is pinned while rendered frames follow the scroll through
// several chapters, with beats of words. 3d/scroll/<folder>/story.json names the chapters (frames, focus box) and their stops:
// [beat, frame] pairs, each a complete scene. tools/scroll_video.py packs them: a sharp still for every stop, and the pictures
// between two stops as H.264, decoded here a dozen at a time so a move runs backwards as well as forwards. A browser that
// cannot decode it, or a move that has not arrived yet, gets a dissolve from still to still. The film rests only on stops: a small
// push either way starts it towards the next one and it always gets there. Scrolling is never blocked; once film and reader are
// still, the page is quietly put back on the stop's own place, so each push starts from the same groove. Without this script,
// with motion off or on data saver, each chapter is a still with its words.
(() => {
  const root = document.documentElement, reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const net = navigator.connection, thin = () => !!(net && (net.saveData || /2g/.test(net.effectiveType)));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const PUSH = 24, IDLE = 160;   // px off a stop that starts the next move; ms without scrolling that count as still
  const FPS = 22, SHORT = .75, LONG = 2.6, FAR = 3;   // pace between stops, seconds at least and at most; further than FAR stops is a cut

  function player(sec) {
    const $ = s => sec.querySelector(s), $$ = s => [...sec.querySelectorAll(s)];
    const stage = $(".sc-stage"), cv = $("canvas");
    // Safari can return an accelerated context that cannot draw on a virtual Mac.
    // Probe a disposable surface so a readback never changes the film's normal path.
    let ctx = null, software = false;
    try {
      const probe = document.createElement("canvas").getContext("2d");
      probe.fillRect(0, 0, 1, 1);
      probe.getImageData(0, 0, 1, 1);
    } catch (e) { software = e?.name === "InvalidStateError"; }
    try {
      ctx = software ? cv.getContext("2d", { willReadFrequently: true }) : cv.getContext("2d");
      if (software) ctx.getImageData(0, 0, 1, 1);
    } catch { ctx = null; }
    // The still pictures are asked for only when the stills are what is shown, and then only as they come into view.
    const stills = () => $$("img[data-src]").forEach(i => { i.loading = "lazy"; i.src = i.dataset.src; i.removeAttribute("data-src"); });
    if (!ctx || !self.createImageBitmap) return void stills();
    const base = `3d/scroll/${sec.dataset.scrolly}/`;
    // Tulā only: the Mix Map screen and Listen's counter. A story without them simply leaves them out of its page.
    const map = $(".sc-map"), clip = map?.querySelector("video");
    const fig = $(".sc-fig"), num = fig?.querySelector(".sc-num"), unit = fig?.querySelector(".sc-unit"), label = fig?.querySelector(".sc-lab");
    const links = $$(".sc-nav a[data-go]"), fins = $$("[data-fin]"), texts = $$(".sc-ch");
    // Measured charts, each for its own stops (data-beats). Curve "two" can start on the first curve and bend into its readings
    // with the film, on the way to stop data-bend; or run through the readings in between (data-via) by itself once it is shown.
    const charts = $$(".sc-chart").map(el => {
      const two = el.querySelector(".two polyline"), read = e => e.getAttribute("points").trim().split(" ").map(p => p.split(",").map(Number));
      const c = { el, id: el.closest(".sc-ch").dataset.ch, beats: el.dataset.beats.split(" "), cuts: el.dataset.cuts?.split(" "), now: 1, run: 0 };
      if (two?.dataset.via || el.dataset.bend) {
        c.two = two; c.b = read(two);
        c.keys = two.dataset.via ? two.dataset.via.split(";").map(k => k.split(" ").map(Number)) : [read(el.querySelector(".one polyline")).map(p => p[1])];
        c.keys.push(c.b.map(p => p[1]));
      }
      return c;
    });
    const bend = (c, q) => {
      if (!c.two || q === c.now) return;
      c.now = q;
      const n = c.keys.length - 1, k = Math.min(n - 1, Math.floor(q * n)), f = q * n - k, A = c.keys[k], B = c.keys[k + 1];
      c.two.setAttribute("points", c.b.map(([x, y], i) => `${x},${q === 1 ? y : (A[i] + (B[i] - A[i]) * f).toFixed(2)}`).join(" "));
    };
    const play = (c, go) => {
      if (!c.two?.dataset.via) return;
      cancelAnimationFrame(c.run); bend(c, 0);
      if (!go) return;
      const t0 = performance.now() + 900, step = t => { const q = clamp((t - t0) / 2600); bend(c, q * q * (3 - 2 * q)); if (q < 1) c.run = requestAnimationFrame(step); };
      c.run = requestAnimationFrame(step);
    };
    $$(".sc-beat").forEach(b => b.querySelectorAll(".ln").forEach((l, i) => l.style.setProperty("--i", i)));

    let story = null, ch = [], stops = [], secs = [], gap = 1, all = [];
    let target = 0, move = null, raw = null, entering = false, still = true, idle = 0, touching = false;   // raw: the page's place, in stops
    let set = "", geo = null, line = null, gen = 0, loading = -1, cur = 0, at = 0, jumped = false;
    let requests;   // cancel outstanding downloads when switching between portrait and wide
    const files = new Map(), busy = new Set(), failed = new Set();   // "s3" the still of stop 3, "m3" the move from it to the next
    // On iPhone Safari the bitmap conversion of each video frame can block
    // painting. Other decoders can stall if their output buffers are retained.
    let direct = sec.hasAttribute("data-direct-frames") && /iPhone/.test(navigator.userAgent)
      && navigator.vendor === "Apple Computer, Inc." && !!self.VideoFrame;
    const bits = new Map(), pending = new Set();   // decoded pictures, keyed by place in the whole story
    let index = null, units = [], video = true, dec = null, deco = null, working = null, done = new Set(), retries = 0, dir = 1;   // units: runs of a dozen
    let near = false, raf = 0, drawn = -1, fresh = true, saved = null, backingDpr = 0;
    let scrolled = scrollY > 0;   // no frame is fetched until the reader has moved (or landed further down)
    const state = sec.scrollyState = { u: 0, shown: 0, stop: 0, chapter: "", frame: 0, beat: "", drawn: "", loaded: 0, decoded: 0, focus: null, box: null };
    const on = () => sec.classList.contains("sc-on");
    const navH = () => parseFloat(getComputedStyle(stage).top) || 0;
    const chapterOf = g => { let k = 0; while (k + 1 < ch.length && g >= ch[k + 1].off) k++; return k; };

    // Fit, in the 2048x1152 frame's own pixels. One base placing shared by all cuts, so a cut never moves the picture; inside
    // a chapter it eases to that chapter's own placing, which keeps its focus box in view. The unit is x 1125-1695, y 430-930.
    function fit() {
      const cw = stage.clientWidth, chh = stage.clientHeight, stack = cw / chh < 1.1, phone = stack && innerWidth < 700;
      const row = parseFloat(getComputedStyle(sec).getPropertyValue("--navrow")) || 44;
      sec.classList.toggle("sc-stack", stack);
      // The upright track is a fixed 860-pixel window. Keep the top of the
      // instrument and the front edge of the set together on shorter phones.
      // Reserve the tallest caption (including its chart) once. Advancing
      // through the story must not resize the canvas or move the nav.
      const caption = stack ? Math.max(0, ...$$(".sc-text").map(el => el.offsetHeight)) : 0;
      const available = Math.max(1, chh - row - caption - 22);
      // On a nearly square tablet, covering the stage at full height can
      // push a wide shot right across its caption. Centre a shorter canvas.
      const ph = stack ? Math.floor(Math.min(chh * .62, available, cw * 1152 / 860)) : Math.min(chh, Math.round(cw / 1.5));
      const inset = stack ? 0 : Math.round((chh - ph) / 2);
      cv.style.top = inset + "px";
      const place = s => stack
        ? { s, x: cw / 2 - 1410 * s, y: (ph - 1152 * s) / 2 }
        : { s, x: 2048 * s > cw ? Math.max(cw - 2048 * s, Math.min(0, cw * .95 - 1695 * s)) : cw - 2048 * s, y: clamp(ph * .92 - 930 * s, ph - 1152 * s, 0) };
      // wide: the unit never takes more than 60% of the height; a wider window then shows page colour on the left
      const upright = Math.min(cw / 860, ph / 1064);
      const base = place(stack ? upright : Math.max(ph / 1152, Math.min(cw / 2048, ph * .6 / 500)));
      const own = c => {
        const [, y0, , y1] = c.focus;
        // Keep a common scale through the portrait cuts, with only a small vertical reframe.
        const g = place(stack ? base.s : Math.max(ph / 1152, Math.min(base.s, ph / (y1 - y0))));
        // and slide left when the box runs off a picture that is wider than the window
        if (!stack && 2048 * g.s > cw) g.x = Math.max(cw - 2048 * g.s, Math.min(g.x, cw - c.focus[2] * g.s));
        const lo = ph - y1 * g.s, hi = -y0 * g.s;
        g.y = clamp(lo <= hi ? clamp(g.y, lo, hi) : (lo + hi) / 2, ph - 1152 * g.s, 0);
        return g;
      };
      const compact = !stack && (cw < 800 || cw < chh * 1.55);
      const left = Math.round(clamp(cw * (compact ? .04 : .07), 20, 170));
      sec.style.setProperty("--ph", ph + "px");
      sec.style.setProperty("--x", left + "px");
      const fits = ch.map(own);
      texts.forEach((t, k) => {
        const room = Math.min(base.x + ch[k].focus[0] * base.s, fits[k].x + ch[k].focus[0] * fits[k].s) - left - (compact ? 16 : 32);
        t.style.setProperty("--col", Math.round(Math.min(660, cw * .46, room)) + "px");
      });
      const dpr = Math.min(2, devicePixelRatio || 1);
      geo = { cw, chh, ph, row, stack, inset, dpr, base, fits, ...base };
      // a beat whose own picture reaches further left than the chapter's box says so ("clear", an x in the frame)
      for (const b of all) {
        if (b.clear == null) continue;
        const k = b.ch, edge = Math.min(base.x + b.clear * base.s, fits[k].x + b.clear * fits[k].s) - left - 12;
        b.el.style.maxWidth = stack ? "" : Math.round(Math.max(184, edge)) + "px";
        b.el.style.setProperty("--clear", Math.round(Math.max(184, edge)) + "px");
      }
      drawn = -1;
      // A short phone would leave over a tenth of the canvas empty even
      // at the tallest picture allowed by the caption. Use the surrounding
      // set from the wide take there. Base this on the stage, so a webfont
      // wrapping differently can't make us download two tracks.
      const lightweight = net?.effectiveType === "3g" || navigator.deviceMemory <= 2;
      const want = phone && (cw / chh < .56 || lightweight) ? "m" : "d";
      if (want !== set) {
        // The two tracks reuse frame numbers. A pending portrait still must
        // never block its landscape replacement, even on the very first beat.
        gen++; set = want;
        requests?.abort(); requests = new AbortController();
        drop(); files.clear(); busy.clear(); failed.clear(); pending.clear();
        index = null; units = []; retries = 0;
        state.loaded = 0; state.drawn = ""; state.video = video = false;
        if (near) load();
      }
    }

    // Where the picture sits in chapter k: its own placing, easing to the shared one (w = 0) at a cut.
    function frame(k, w) {
      w *= w * (3 - 2 * w);
      const { base, fits } = geo;
      for (const key of ["s", "x", "y"]) {
        const v = base[key] + (fits[k][key] - base[key]) * w;
        if (v !== geo[key]) { geo[key] = v; drawn = -1; }
      }
      // The Mix Map screen: inside x 1000-1960, y 480-1020, cut to what is visible; on a phone the picture area's lower part.
      if (!map || ch[k].id !== "mixmap") return;
      const { s, x, y, cw, ph, row, stack } = geo, shape = 480 / 456;
      const l = stack ? 16 : Math.max(8, x + 1000 * s), r = stack ? cw - 16 : Math.min(cw - 16, x + 1960 * s);
      const t = Math.max(8, y + 480 * s), b = Math.min(y + 1020 * s, stack ? ph - 6 : ph - row - 8);
      let h = b - t, wide = h * shape;
      if (wide > r - l) { wide = r - l; h = wide / shape; }
      const box = [l + (r - l - wide) / 2, geo.inset + b - h, wide, h].map(Math.round);
      if (String(box) !== String(state.box)) Object.assign(map.style, { left: box[0] + "px", top: box[1] + "px", width: box[2] + "px", height: box[3] + "px" });
      state.box = box;
    }

    // The next file to fetch: the scene shown and the ones either side with their moves, then further ahead, then every
    // chapter's first scene, so a jump has its picture. Moves are fetched only when they can be played.
    function next() {
      const n = stops.length, i = target, want = [`s${i}`, `s${Math.round(state.shown)}`, `s${i + 1}`, `s${i + 2}`, `m${i}`, `s${i + 3}`, `s${i + 4}`, `s${i - 1}`, `m${i + 1}`, `m${i - 1}`, `s${i + 5}`, `m${i + 2}`, `m${i + 3}`];
      for (const c of ch) want.push(`s${c.first}`);
      return want.find(q => {
        const k = +q.slice(1);
        return k >= 0 && k < n && !files.has(q) && !busy.has(q) && !failed.has(q) && (q[0] === "s" || (video && index.moves[k]?.length));
      });
    }
    async function load() {
      if (!set || !story || !scrolled || !near || loading === gen) return;
      if (document.readyState !== "complete") return void addEventListener("load", load, { once: true });   // after the page itself
      const mine = loading = gen, from = `${base}${set}/`, v = `?v=${story.v}`;
      const { signal } = requests;
      if (fig && !line) fetch(`${base}${ch[0].folder}/timeline.json`).then(r => r.json()).then(j => { line = j; kick(); }).catch(() => {});
      if (!index) {
        const j = await fetch(from + "index.json" + v, { signal }).then(r => r.json()).catch(() => null);
        if (mine !== gen) return;
        index = j || { moves: [] };
        await prepare(mine);
        if (mine !== gen) return;
      }
      const worker = async () => {
        while (near && on() && mine === gen) {
          const q = next();
          if (!q) return;
          busy.add(q);
          try {
            const r = await fetch(from + q[0] + q.slice(1).padStart(2, "0") + (q[0] === "s" ? ".webp" : ".bin") + v, { signal });
            const b = r.ok ? await (q[0] === "s" ? r.blob() : r.arrayBuffer()) : null;
            if (mine === gen) { if (b) { files.set(q, b); state.loaded = files.size; kick(); } else failed.add(q); }
          } catch { if (mine === gen) failed.add(q); }
          if (mine === gen) busy.delete(q);
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      if (loading === mine) loading = -1;
      if (mine === gen && near && on() && next()) load();   // left and came back, or moved on, while finishing
    }
    // Can this browser play the moves? Then cut each into its runs: every run starts with a key picture.
    async function prepare(mine) {
      if (software || !self.VideoDecoder || !index.moves.length) return;
      deco = { codec: index.codec, codedWidth: index.w, codedHeight: index.h, description: Uint8Array.from(atob(index.desc), c => c.charCodeAt(0)) };
      let supported = false;
      try { supported = (await VideoDecoder.isConfigSupported(deco)).supported; } catch { }
      if (mine !== gen) return;
      video = supported;
      units = [];
      index.moves.forEach((m, i) => {
        let at = 0, u = null;
        for (const [size, k, key] of m) {
          if (key) units.push(u = { move: i, a: stops[i].g + 1 + k, b: 0, list: [] });
          u.list.push([at, size, stops[i].g + 1 + k, key]);
          u.b = Math.max(u.b, stops[i].g + 1 + k);
          at += size;
        }
      });
      state.video = video;
    }

    const shot = async (src, g, mine) => {
      // The same unavailable graphics backend can return empty ImageBitmaps.
      // Use decoded WebP images and the existing dissolve on these systems.
      let bm;
      if (software) {
        bm = new Image();
        const url = URL.createObjectURL(src);
        try { bm.src = url; await bm.decode(); }
        finally { URL.revokeObjectURL(url); }
      } else bm = await createImageBitmap(src);
      if (mine === gen && near && on() && wanted.has(g)) { bits.get(g)?.close?.(); bits.set(g, bm); kick(); } else bm.close?.();
    };
    // Decoded pictures are big, so only these are kept: the stills round the reader, the run being shown, two ahead, one behind.
    let wanted = new Set();
    function decode() {
      if (!index) return;
      if (target !== state.shown) dir = Math.sign(target - state.shown);
      const lo = Math.floor(state.shown), hi = Math.ceil(state.shown), hold = [...new Set([lo, hi, target, target + 1, target - 1])].filter(i => stops[i] && files.has("s" + i));
      const mid = dir > 0 ? units.findIndex(u => u.b >= at) : units.findLastIndex(u => u.a <= at);
      const nearby = direct ? [mid, mid + dir, mid - dir] : [mid, mid + dir, mid + 2 * dir, mid - dir];
      const runs = !video || mid < 0 ? [] : nearby.map(k => units[k]).filter(u => u && files.has("m" + u.move));
      wanted = new Set(hold.map(i => stops[i].g));
      for (const u of runs) for (let g = u.a; g <= u.b; g++) wanted.add(g);
      for (const [g, bm] of bits) if (!wanted.has(g)) { bm.close?.(); bits.delete(g); }
      for (const u of done) if (!runs.includes(u)) done.delete(u);
      for (const i of hold) {
        const g = stops[i].g, mine = gen;
        if (bits.has(g) || pending.has(g)) continue;
        pending.add(g);
        shot(files.get("s" + i), g, mine)
          .catch(() => { if (mine === gen) failed.add("s" + i); })
          .finally(() => { if (mine === gen) pending.delete(g); });
      }
      const u = runs.find(q => !done.has(q));
      if (u && !working) run(u);
      state.decoded = bits.size;
    }
    function closeDecoder() {
      const owner = dec;
      dec = null;
      working = null;
      if (owner && owner.state !== "closed") try { owner.close(); } catch { }
    }
    // A constrained decoder may need its output buffers back before flush
    // can finish. Retry with bitmaps for the rest of this page visit.
    function useBitmaps() {
      direct = false;
      for (const [g, frame] of bits) {
        if (frame instanceof VideoFrame) { frame.close(); bits.delete(g); }
      }
      done.clear();
      drawn = -1;
      closeDecoder();
      kick();
    }
    // One independently decodable run. The cache owns direct frames until
    // eviction. The bitmap path releases each frame immediately after copying.
    async function run(u) {
      const mine = gen, data = files.get("m" + u.move), copies = [];
      const job = working = {};
      let watchdog;
      try {
        if (!dec || dec.state === "closed") {
          const owner = new VideoDecoder({ output: f => owner.take(f), error: () => { } });
          dec = owner;
          dec.configure(deco);
        }
        const decoder = dec;
        if (direct) {
          // Count only time without output. A slow group can still be healthy.
          const watch = () => {
            clearTimeout(watchdog);
            watchdog = setTimeout(() => { if (working === job) useBitmaps(); }, 1500);
          };
          watch();
          decoder.take = f => {
            const g = f.timestamp;
            if (working !== job) { f.close(); return; }
            watch();
            if (mine !== gen || !near || !on() || !wanted.has(g)) { f.close(); return; }
            bits.get(g)?.close?.();
            bits.set(g, f);
            kick();
          };
        } else decoder.take = f => copies.push(shot(f, f.timestamp, mine).finally(() => f.close()));
        for (const [at, size, g, key] of u.list) dec.decode(new EncodedVideoChunk({ type: key ? "key" : "delta", timestamp: g, data: new Uint8Array(data, at, size) }));
        await dec.flush();
        await Promise.all(copies);
        if (mine === gen && dec === decoder) done.add(u);
      } catch {
        if (working !== job) return;
        if (direct && dec && mine === gen) useBitmaps();
        else {
          closeDecoder();
          if (mine === gen && near && ++retries > 3) { video = state.video = false; }   // from here on: dissolves
        }
      } finally {
        clearTimeout(watchdog);
        if (working === job) working = null;
        kick();
      }
    }
    function drop() {
      bits.forEach(b => b.close?.()); bits.clear(); done.clear(); wanted.clear();
      closeDecoder(); state.decoded = 0; drawn = -1;
    }

    // The nearest decoded picture of this move; with none of its own yet, its two stills dissolve. Nothing at all: the old
    // picture stays, never a gap.
    function paint() {
      const u = state.shown, A = stops[Math.floor(u)].g, B = stops[Math.ceil(u)].g;
      let best = -1, over = -1, mix = 0;
      for (const g of bits.keys()) if (g >= A && g <= B && (best < 0 || Math.abs(g - at) < Math.abs(best - at))) best = g;
      if (best < 0) return;
      if (at > A && at < B && (best === A || best === B) && Math.abs(best - at) > 2 && bits.has(A) && bits.has(B)) { best = A; over = B; mix = u - Math.floor(u); mix *= mix * (3 - 2 * mix); }
      const now = over < 0 ? best : best + mix;
      if (now === drawn) return;
      drawn = now;
      const c = ch[chapterOf(best)];
      state.drawn = over < 0 ? `${c.id}:${best - c.off}` : "dissolve";
      const { cw, ph, dpr, s, x, y } = geo;
      // Even a same-size assignment clears the canvas. Keep the old picture
      // through reflow and resize only when we can draw its replacement.
      const width = Math.round(cw * dpr), height = Math.round(ph * dpr);
      const resized = cv.width !== width || cv.height !== height;
      if (cv.width !== width) cv.width = width;
      if (cv.height !== height) cv.height = height;
      if (resized || backingDpr !== dpr) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        backingDpr = dpr;
      }
      ctx.clearRect(0, 0, cw, ph);
      const put = g => set === "m" ? ctx.drawImage(bits.get(g), x + 980 * s, y, 860 * s, 1152 * s) : ctx.drawImage(bits.get(g), x, y, 2048 * s, 1152 * s);
      try { put(best); }
      catch (error) {
        if (!direct || !(bits.get(best) instanceof VideoFrame)) throw error;
        useBitmaps();
        return paint();
      }
      if (over >= 0) { ctx.globalAlpha = mix; put(over); ctx.globalAlpha = 1; }
      // Black blends to the page colour. Soften any exposed side of the
      // image without shading the outer sockets of a full-width phone shot.
      const feather = (edge, dx) => {
        const g = ctx.createLinearGradient(edge, 0, edge + dx, 0);
        g.addColorStop(0, "#000"); g.addColorStop(1, "#0000");
        ctx.fillStyle = g; ctx.fillRect(edge - Math.sign(dx), 0, dx + Math.sign(dx), ph);
      };
      if (set === "m") {
        const edge = x + 980 * s;
        if (edge >= .5) {
          const width = Math.min(edge * 1.5, 96 * s);
          feather(edge, width);
          feather(cw - edge, -width);
        }
      } else {
        if (x > 0) feather(x, 260 * s);
        if (x + 2048 * s < cw - .5) feather(x + 2048 * s, -120 * s);
      }
    }

    // Place u in the story, in stops: which chapter, which of its frames, and how far from the cut (1 = not near one).
    function find(u) {
      const i = Math.min(stops.length - 1, Math.floor(u)), q = u - i, a = stops[i], b = stops[i + 1];
      if (!b || !q) return [a.ch, a.f, 1];
      if (a.ch === b.ch) return [a.ch, Math.round(a.f + (b.f - a.f) * q), 1];
      const out = ch[a.ch].frames - 1 - a.f, g = q * (out + 1 + b.f);
      return g <= out + .5 ? [a.ch, a.f + Math.min(out, Math.round(g)), 1 - clamp(g / (out || 1))] : [b.ch, clamp(Math.round(g - out - 1), 0, b.f), clamp((g - out - 1) / (b.f || 1))];
    }

    let playing = false;
    function film(show) {
      if (!map) return;
      const visibility = show ? "in" : "";
      if (map.dataset.s !== visibility) map.dataset.s = visibility;
      const play = show && !document.hidden && !root.classList.contains("proj-open");
      if (play === playing) return;
      playing = play;
      if (!play) return void clip.pause();
      if (!clip.src) { clip.poster = clip.dataset.poster; clip.src = clip.dataset.video; clip.muted = true; }
      clip.play()?.catch?.(() => {});
    }

    // At a stop everything comes from the stop alone, so the same stop always reads and looks the same. On the way, the old
    // words leave at once and the new ones arrive with their picture.
    function show(u, seen) {
      const [k, f, w] = find(u), c = ch[k], lo = stops[Math.floor(u)], hi = stops[Math.ceil(u)];
      let now = null;
      if (lo.el === hi.el) now = lo;
      else if (Math.abs(u - target) < .45) now = stops[target];
      else if (Math.abs(u - Math.round(u)) < .1) now = stops[Math.round(u)];
      const beat = seen && now ? now.beat : null;
      // every beat in story order: those before the current place have left upward, those after wait below
      for (const b of all) {
        const s = seen && now && b.el === now.el ? "in" : seen && b.last < u ? "out" : "";
        if (b.el.dataset.s !== s) b.el.dataset.s = s;
      }
      for (const q of charts) {
        const i = now ? stops.indexOf(now) : -1, s = seen && (u >= q.first && u <= q.last || i >= q.first && i <= q.last) ? "in" : seen && q.last < u ? "out" : "";
        if (q.el.dataset.s !== s) { q.el.dataset.s = s; play(q, s === "in"); }
        if (s === "in" && i >= q.first && i <= q.last) {
          if (q.cuts) q.el.style.setProperty("--to", q.cuts[i - q.first] + "%");
          q.el.querySelectorAll("[data-at]").forEach(e => e.classList.toggle("on", e.dataset.at === now.beat));
        }
        if (q.at < 0) continue;
        const p = clamp(u - q.at + 1);
        q.el.classList.toggle("moved", p > 0);
        q.el.classList.toggle("bent", p > .88);
        bend(q, p);
      }
      state.chapter = c.id; state.frame = f; state.beat = beat || "";
      if (k !== cur) { cur = k; let at = k; while (at > 0 && links[at]?.hidden) at--; links.forEach((a, i) => i === at ? a.setAttribute("aria-current", "step") : a.removeAttribute("aria-current")); load(); }
      at = c.off + f;
      frame(k, w);
      const { s, x, y } = geo;
      state.focus = [x + c.focus[0] * s, geo.inset + y + c.focus[1] * s, x + c.focus[2] * s, geo.inset + y + c.focus[3] * s].map(Math.round);
      film(c.id === "mixmap" && beat === "map");
      if (c.finishes) {
        let name = c.finishes[0][0];
        for (const [n, a] of c.finishes) if (f >= a) name = n;
        fins.forEach(e => e.classList.toggle("lit", e.dataset.fin === name));
      }
      if (!fig) return;
      // Listen's counter; the figure leaves with its chapter
      const lf = k ? ch[0].frames - 1 : f, tl = line ? Math.round(lf * (line.set.length - 1) / (ch[0].frames - 1)) : 0;
      const sets = line ? line.set[tl] : 0;
      const phase = beat === "b" || beat === "c" ? "in" : k ? "out" : "";
      if (fig.dataset.s !== phase) fig.dataset.s = phase;
      const counting = sets === 0;
      // Replacing even unchanged text wakes the page-wide child-list observer.
      const value = !line ? "" : counting ? line.listen[tl].toFixed(1) : String(sets);
      const suffix = counting ? "s" : "", status = counting ? "listening" : "set";
      if (num.textContent !== value) num.textContent = value;
      if (unit.textContent !== suffix) unit.textContent = suffix;
      if (label.textContent !== status) label.textContent = status;
      sec.classList.toggle("sc-done", !!line && sets >= line.set.at(-1));
    }

    // A pending animation frame or idle timer can run after the stage has
    // resized but before ResizeObserver restores our stop. Reading a scroll
    // delta across those two layouts would turn a rotation into a large push.
    const resizing = () => geo && (stage.clientWidth !== geo.cw || stage.clientHeight !== geo.chh);
    const top = () => (navH() - sec.getBoundingClientRect().top) / (stage.offsetHeight * gap);
    const iphone = /iPhone/.test(navigator.userAgent);
    let centering = false;
    const goto = (i, ease = false) => {
      centering = ease;
      if (ease) {
        // A browser can cancel a smooth scroll before its first scroll event.
        clearTimeout(idle);
        idle = setTimeout(quiet, 1000);
      }
      scrollTo({ top: scrollY + (i - top()) * stage.offsetHeight * gap, behavior: ease ? "smooth" : "instant" });
      raw = top();
    };

    // Which stop the reader has pushed for. Coming in from outside, the first stop met is shown before any push counts.
    function steer() {
      const last = stops.length - 1, px = stage.offsetHeight * gap, now = top(), was = raw ?? now, d = (now - was) * px;
      raw = now;
      // Ignore only progress towards the stop we already selected. A reversal
      // or a push beyond it belongs to the reader, even without a touch event.
      if (centering) {
        if (Math.abs(now - target) * px <= 1.5) { centering = false; return; }
        if ((was - target) * (now - target) >= 0 && Math.abs(now - target) <= Math.abs(was - target)) return;
        centering = false;
      }
      if (Math.abs(d) < .5) return;
      if (d > 0 ? was * px < -2 : (was - last) * px > 2) entering = true;
      const push = entering ? 0 : PUSH / px;
      if (d > 0) target = Math.max(target, clamp(Math.floor(now + (entering ? .002 : 1 - push)), 0, last));
      else target = Math.min(target, clamp(Math.ceil(now - (entering ? .002 : 1 - push)), 0, last));
    }
    // Film and reader both still: back into the groove. The stage is pinned, so nothing on screen moves.
    function settle() {
      const last = stops.length - 1, px = stage.offsetHeight * gap;
      if (!still || touching || move || !on() || !near || root.classList.contains("proj-open")) return;
      raw = top();
      if (raw * px < -2 || (raw - last) * px > 2) return;
      entering = false;
      // An instant jump can discard the entire sticky page on iPhone.
      // Ease only the invisible correction, after the artwork has settled.
      const distance = Math.abs(raw - target) * px;
      if (distance > 1.5 && !centering) goto(target, iphone && distance > 24);
    }
    const quiet = () => {
      clearTimeout(idle);
      if (touching) return;
      // A cancelled correction may stop short without a touch event. Release
      // it on idle rather than restarting it repeatedly against the reader.
      if (centering) { centering = false; still = false; return; }
      still = true;
      if (story && on() && !resizing()) { steer(); kick(); settle(); }
    };

    // From where the film is, at the speed it has, to the target: no start from standstill when a push comes mid-move.
    function advance(t) {
      const from = state.shown;
      if (fresh || jumped || Math.abs(target - from) > FAR) { state.shown = target; move = null; fresh = jumped = false; return; }
      if (from === target) { move = null; return; }
      if (!move || move.to !== target) {
        let v = move ? move.v : 0, D = 0;
        for (let i = Math.floor(Math.min(from, target)); i < Math.max(from, target); i++) D += secs[i] * (Math.min(i + 1, Math.max(from, target)) - Math.max(i, Math.min(from, target)));
        D = clamp(Math.abs(target - from) > 1.2 ? D * .7 : D, .35, 3);
        if (v * (target - from) <= 0) v = 0; else D = Math.min(D, 2.8 * (target - from) / v);
        move = { from, to: target, t, D, v0: v, v };
      }
      const { to, D, v0 } = move, q = clamp((t - move.t) / 1000 / D), m = v0 * D, d = to - move.from;
      move.v = (m * (1 - 4 * q + 3 * q * q) + 6 * d * (q - q * q)) / D;
      state.shown = move.from + m * (q - 2 * q * q + q * q * q) + d * q * q * (3 - 2 * q);
      if (q >= 1) { state.shown = to; move = null; }
    }

    function tick(t) {
      raf = 0;
      if (!on() || !story || !near || document.hidden || root.classList.contains("proj-open")) { centering = false; move = null; if (story) film(false); return; }
      if (resizing()) return;   // the observer schedules the next tick
      const r = sec.getBoundingClientRect();
      if (fresh || jumped) { raw = top(); target = clamp(Math.round(raw), 0, stops.length - 1); entering = false; } else steer();
      state.u = raw; state.stop = target;
      advance(t);
      show(state.shown, r.top < innerHeight * .5);
      if (story && scrolled) load();
      decode();
      if (r.bottom > 0 && r.top < innerHeight) paint(); else film(false);
      if (move) raf = requestAnimationFrame(tick); else settle();
    }
    const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

    // Pinned player or stills. On a switch the reader keeps their chapter.
    function mode() {
      const want = !reduce.matches && !root.classList.contains("still") && !thin();
      if (!want) { centering = false; stills(); }
      if (want === on() || (want && !story)) return;
      const mid = innerHeight / 2, r = sec.getBoundingClientRect(), after = sec.nextElementSibling;
      const inside = r.top < mid && r.bottom > mid, past = r.bottom <= mid, was = past ? after.getBoundingClientRect().top : 0;
      let k = 0;
      if (inside && !want) { k = cur; saved = { k, i: target }; }
      else if (inside) texts.forEach((t, i) => { if (t.getBoundingClientRect().top < mid) k = i; });
      root.style.overflowAnchor = "none";
      sec.classList.toggle("sc-on", want);
      if (want) { fit(); fresh = true; move = null; }
      else { drop(); film(false); charts.forEach(c => { cancelAnimationFrame(c.run); bend(c, 1); }); sec.classList.remove("sc-stack", "sc-done"); if (fig) { num.textContent = line ? line.set.at(-1) : "80"; unit.textContent = ""; label.textContent = "set"; } }
      if (past) scrollBy({ top: after.getBoundingClientRect().top - was, behavior: "instant" });
      else if (inside && !want) texts[k].scrollIntoView({ block: "start", behavior: "instant" });
      else if (inside) {
        goto(saved && saved.k === k ? saved.i : ch[k].first);
      }
      requestAnimationFrame(() => root.style.overflowAnchor = "");
      if (want) { if (near) load(); kick(); }
    }

    // Chapter links and Skip: an instant move, so nothing in between is played through.
    $$(".sc-nav a").forEach(a => a.addEventListener("click", e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      const t = sec.querySelector(a.getAttribute("href"));
      if (!t) return;
      e.preventDefault();
      centering = false;
      jumped = true;
      t.scrollIntoView({ block: "start", behavior: "instant" });
      if (a.classList.contains("sc-skip")) t.focus({ preventScroll: true });
      history.replaceState(history.state, "", a.getAttribute("href"));
      kick();
    }));

    function ready(j) {
      story = j;
      // A reader may already have scrolled into the story while its manifest
      // was in flight, before the scroll listener below was installed.
      scrolled ||= scrollY > 0;
      let off = 0;
      gap = matchMedia("(pointer: coarse)").matches ? j.gap_touch : j.gap;   // a hard flick travels further than a wheel: one scene each
      ch = j.chapters.map((c, k) => {
        const o = { ...c, first: stops.length, off };
        for (const [beat, f] of c.stops) {
          const el = texts[k].querySelector(`[data-beat="${beat}"]`), i = stops.length;
          stops.push({ ch: k, beat, f, g: off + f, el });
          if (!el) continue;
          const same = all.find(b => b.el === el);
          if (same) same.last = i; else all.push({ ch: k, id: beat, clear: c.clear?.[beat], last: i, el });
        }
        off += c.frames;
        return o;
      });
      for (const q of charts) {
        q.ch = ch.findIndex(c => c.id === q.id);
        q.first = stops.findIndex(s => s.ch === q.ch && s.beat === q.beats[0]);
        q.last = stops.findLastIndex(s => s.ch === q.ch && s.beat === q.beats.at(-1));
        q.at = stops.findIndex(s => s.ch === q.ch && s.beat === q.el.dataset.bend);
      }
      secs = stops.slice(1).map((b, i) => {
        if (j.secs) return j.secs[i];   // the pace the moves were made for, however many pictures they have
        const a = stops[i], n = a.ch === b.ch ? b.f - a.f : ch[a.ch].frames - a.f + b.f;
        return clamp(n / FPS, SHORT, LONG);
      });
      sec.style.setProperty("--len", ((stops.length - 1) * gap + 1).toFixed(2));
      ch.forEach(c => { const a = sec.querySelector(`#story-${c.id}`); if (a) a.style.top = `calc(var(--view) * ${(c.first * gap).toFixed(3)})`; });
      links[0]?.setAttribute("aria-current", "step");
      new IntersectionObserver(es => {
        near = es[es.length - 1].isIntersecting;
        if (near && on()) {
          // A turn can happen after the first request but before our first animation frame.
          fresh = true; raw = resizing() ? null : top();
          load(); kick();
        } else if (!near) { centering = false; raw = null; drop(); film(false); }
      }, { rootMargin: "150% 0px" }).observe(sec);
      // a new window size moves every stop on the page: the reader keeps theirs
      const resize = new ResizeObserver(() => {
        if (!on()) return;
        const edge = 4 / (geo.chh * gap); // a few CSS pixels of rounding at either end of the old layout
        const inside = raw != null && raw > -edge && raw < stops.length - 1 + edge;
        fit();
        if (inside && !fresh) goto(target);
        else if (inside && Math.abs(raw - Math.round(raw)) <= edge) goto(Math.round(raw));
        else raw = null;
        kick();
      });
      resize.observe(stage);
      // A webfont can change line wrapping after the first layout.
      $$(".sc-text").forEach(el => resize.observe(el));
      addEventListener("scroll", () => {
        if (near && fresh && on() && !resizing()) raw = top();
        if (!scrolled) { scrolled = true; load(); }
        still = false;
        clearTimeout(idle);
        idle = setTimeout(quiet, IDLE);
        kick();
      }, { passive: true });
      addEventListener("touchstart", () => {
        touching = true;
        if (centering) {
          centering = false;
          scrollTo({ top: scrollY, behavior: "instant" });
          raw = top();
        }
      }, { passive: true });
      for (const n of ["touchend", "touchcancel"]) addEventListener(n, e => { touching = e.touches.length > 0; clearTimeout(idle); idle = setTimeout(quiet, IDLE); }, { passive: true });
      addEventListener("proj-toggle", kick);
      addEventListener("motion-toggle", mode);
      reduce.addEventListener("change", mode);
      net?.addEventListener?.("change", mode);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
          film(false);
          if (direct) drop();
        }
        kick();
      });
      if (on()) { fit(); kick(); } else mode();
      // arrived on a link to a chapter: the marks have only now been put in their places
      if (on() && location.hash.startsWith("#story-")) sec.querySelector(location.hash)?.scrollIntoView({ block: "start", behavior: "instant" });
    }

    // pinned from the start (at the stylesheet's height), so the page does not change length under the reader
    if (!reduce.matches && !root.classList.contains("still") && !thin()) sec.classList.add("sc-on"); else stills();
    fetch(base + "story.json", { cache: "no-cache" }).then(r => r.json()).then(ready).catch(() => { sec.classList.remove("sc-on"); stills(); });
  }
  document.querySelectorAll("[data-scrolly]").forEach(player);
})();
