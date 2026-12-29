// A small shy light in some rooms' pictures. It only reads what rooms.js and story.js show (classes, the poster);
// nothing depends on it. Canvases exist only for rooms that have a part below, and draw only while something shows.
// To add a room: one entry in ROOMS with pics, show/peek lengths, the still moment, place() and draw().
(() => {
  const box = document.querySelector(".rooms"); if (!box || !window.ResizeObserver) return;
  // How bright: it sits close to the scene.
  const TONE = { moon: .84, rim: .55, child: .76, grain: .7, burst: .45, orb: .68, water: .82, eye: .84, spark: "255,203,128" };
  const root = document.documentElement, reduce = matchMedia("(prefers-reduced-motion: reduce)"), narrow = matchMedia("(max-width:700px)");
  const lean = () => reduce.matches || !!(navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || "")));

  // ---- core: time, grains, soft shapes, faces ------------------------------------------------------------------------
  const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, u) => a + (b - a) * u;
  const smooth = x => x * x * (3 - 2 * x), ramp = (t, a, b) => smooth(clamp((t - a) / (b - a)));
  const blink = (t, at) => 1 - clamp(1.6 - Math.abs(t - at) / .085);
  const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const grains = (n, seed, extra) => { const r = seeded(seed); return Array.from({ length: n }, (_, i) => ({ i, a: r(), b: r(), c: r(), d: r(), e: r(), ...extra?.(i, r) })); };
  const sheet = () => { const c = document.createElement("canvas"); return { c, g: c.getContext("2d") }; };
  const dots = new Map();
  function dot(rgb) {
    let d = dots.get(rgb); if (d) return d;
    d = sheet(); d.c.width = d.c.height = 32; const f = d.g.createRadialGradient(16, 16, 0, 16, 16, 16);
    [[0, 1], [.28, .82], [.55, .24], [1, 0]].forEach(([at, a]) => f.addColorStop(at, `rgba(${rgb},${a})`));
    d.g.fillStyle = f; d.g.fillRect(0, 0, 32, 32); dots.set(rgb, d.c); return d.c;
  }
  function grain(g, rgb, x, y, r, a) { if (a <= .01) return; g.globalAlpha = a > 1 ? 1 : a; g.drawImage(dot(rgb), x - r, y - r, r * 2, r * 2); }
  function glow(g, rgb, x, y, rx, ry, a) { if (a <= .005) return; g.globalAlpha = a > 1 ? 1 : a; g.drawImage(dot(rgb), x - rx, y - ry, rx * 2, ry * 2); }
  // Soft edges without filters: draw small, lay it back large.
  const pad = sheet();
  function soft(g, x, y, w, h, k, alpha, paint, grit = 0) {
    const W = Math.max(2, Math.ceil(w * k)), H = Math.max(2, Math.ceil(h * k));
    if (pad.c.width < W || pad.c.height < H) { pad.c.width = Math.max(pad.c.width, W); pad.c.height = Math.max(pad.c.height, H); }
    const p = pad.g; p.setTransform(1, 0, 0, 1, 0, 0); p.clearRect(0, 0, pad.c.width, pad.c.height);
    p.setTransform(k, 0, 0, k, -x * k, -y * k); p.globalAlpha = 1; p.lineCap = p.lineJoin = "round"; paint(p);
    if (grit) { p.globalCompositeOperation = "destination-out"; p.globalAlpha = grit; p.fillStyle = p.createPattern(noise, "repeat"); p.setTransform(1, 0, 0, 1, 0, 0); p.fillRect(0, 0, W, H); p.globalCompositeOperation = "source-over"; }
    g.globalAlpha = alpha; g.drawImage(pad.c, 0, 0, W, H, x, y, W / k, H / k); g.globalAlpha = 1;
  }
  const noise = (() => {
    const n = sheet(); n.c.width = n.c.height = 64; const d = n.g.createImageData(64, 64), r = seeded(5);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = r() ** 2 * 255;
    n.g.putImageData(d, 0, 0); return n.c;
  })();
  // An eye: open it is a soft oval, shut it is a small glad arch.
  function eye(g, x, y, rx, ry, open) {
    if (open > .2) { g.beginPath(); g.ellipse(x, y, rx, Math.max(.6, ry * open), 0, 0, TAU); g.fill(); return; }
    g.lineWidth = rx * .72; g.beginPath(); g.moveTo(x - rx * 1.2, y + ry * .22); g.quadraticCurveTo(x, y - ry * .62, x + rx * 1.2, y + ry * .22); g.stroke();
  }
  // A mouth: a tapered stroke along a curve [x0, y0, cx, cy, x1, y1].
  const along = (m, u) => { const q = 1 - u; return [q * q * m[0] + 2 * q * u * m[2] + u * u * m[4], q * q * m[1] + 2 * q * u * m[3] + u * u * m[5]]; };
  function mouth(g, m, thick) {
    for (let i = 0; i <= 22; i++) { const u = i / 22, [x, y] = along(m, u); g.beginPath(); g.arc(x, y, thick * (.34 + .66 * Math.sin(Math.PI * u)), 0, TAU); g.fill(); }
  }
  // The round light's face, as in the About film: glossy eyes with pupils that turn, lids that close over them, brows; no mouth.
  // C: { core: the pale middle, iris: soft shade round the eye, ink, glass: the low light in it }. `smile` lifts the lower lids and the brows, its lack knits the brows a little.
  function gaze(g, C, x, y, R, a, open, smile, look, tilt = 0) {
    if (a <= .01) return;
    const small = R < 24, rx = R * (small ? .24 : .205), ry = R * (small ? .38 : .345), lid = 1 - clamp(open), mood = .34 * (1 - smile);
    const lx = clamp(look[0], -1, 1), ly = clamp(look[1], -1, 1);
    glow(g, C.core, x, y, R * 1.3, R * 1.3, a * .85); glow(g, C.core, x + lx * R * .1, y + ly * R * .08, R * .95, R * .95, a * .75);
    soft(g, x - R * 1.25, y - R * 1.25, R * 2.5, R * 2.5, 2, a, p => {
      p.translate(x, y); p.rotate(tilt); p.translate(lx * R * .2, ly * R * .12);
      for (const s of [-1, 1]) {
        const ex = s * R * ((small ? .38 : .355) - .03 * lx * lx), w = rx * (1 - .1 * s * lx), h = ry * (1 - .04 * smile);
        const crease = .24 - .5 * smile;                                                    // shut and glad is an arch, shut and tired a dip
        const top = q => lerp(-1.1 + .42 * mood * (.5 + .5 * q * s) + .2 * q * q, crease + .5 * smile * q * q, lid);
        const low = q => lerp(1.1 - .5 * smile + .16 * q * q, crease + .1 + .5 * smile * q * q, lid);
        p.save(); p.translate(ex, 0); p.rotate(-s * .1 * mood);
        p.globalAlpha = 1; p.drawImage(dot(C.iris), -w * 1.75, -h * 1.45, w * 3.5, h * 2.9);   // the socket's soft shade
        if (lid < .8) {
          p.save(); p.beginPath();
          for (let i = -12; i <= 12; i++) p.lineTo(i / 12 * w * 1.05, top(i / 12) * h);
          for (let i = 12; i >= -12; i--) p.lineTo(i / 12 * w * 1.05, low(i / 12) * h);
          p.closePath(); p.clip(); p.beginPath(); p.ellipse(0, 0, w, h, 0, 0, TAU); p.clip();
          p.scale(w, h);
          const white = p.createLinearGradient(0, -1, 0, 1), iris = p.createLinearGradient(0, -.9, 0, .9);
          white.addColorStop(0, `rgb(${C.iris})`); white.addColorStop(.35, "rgb(196,186,194)"); white.addColorStop(1, "rgb(214,200,196)");
          iris.addColorStop(0, "rgb(52,46,62)"); iris.addColorStop(.45, `rgb(${C.ink})`); iris.addColorStop(1, `rgb(${C.glass})`);
          p.fillStyle = white; p.fillRect(-1.1, -1.1, 2.2, 2.2);
          p.fillStyle = iris; p.beginPath(); p.ellipse(lx * .26, ly * .2, .8, .88, 0, 0, TAU); p.fill();
          p.globalAlpha = 1; p.fillStyle = "rgb(9,5,5)"; p.beginPath(); p.ellipse(lx * .32, ly * .26, .48, .54, 0, 0, TAU); p.fill();
          // the glass: a cool window upper left, a warm lamp to the right, a thin light along the lower lid
          p.fillStyle = "rgb(238,247,255)"; p.beginPath(); p.ellipse(-.3 + lx * .07, -.4 + ly * .06, small ? .27 : .22, small ? .23 : .19, -.3, 0, TAU); p.fill();
          p.globalAlpha = .8; p.fillStyle = `rgb(${C.core})`; p.beginPath(); p.ellipse(.36 + lx * .08, .2 + ly * .08, .1, .09, 0, 0, TAU); p.fill();
          p.restore();
        }
        // the upper lid's line; shut, it is the whole eye
        p.globalAlpha = .75 + .25 * lid; p.strokeStyle = `rgb(${C.ink})`; p.lineWidth = Math.max(.8, R * lerp(.022, .062, lid));
        p.beginPath(); for (let i = -10; i <= 10; i++) { const q = i / 10, edge = -Math.sqrt(1 - q * q); p.lineTo(q * w, Math.max(edge * (1 - lid) + top(q) * lid, top(q)) * h); } p.stroke();
        p.restore();
        // a brow, fuller towards the middle
        p.globalAlpha = .9; p.fillStyle = `rgb(${C.ink})`; p.beginPath();
        const brow = v => -R * (.51 + .07 * smile - .1 * lid - .09 * v * v) + R * mood * .2 * v, thick = v => R * (small ? .052 : .04) * Math.sqrt(Math.max(0, 1 - v * v)) * (1 - .3 * v);
        for (let i = -10; i <= 10; i++) p.lineTo(ex + s * i / 10 * R * .23, brow(i / 10) - thick(i / 10));
        for (let i = 10; i >= -10; i--) p.lineTo(ex + s * i / 10 * R * .23, brow(i / 10) + thick(i / 10));
        p.fill();
      }
    });
  }
  function capsule(g, c) {
    const [ax, ay, bx, by, r0, r1] = c, an = Math.atan2(by - ay, bx - ax);
    g.beginPath(); g.arc(ax, ay, r0, an + Math.PI / 2, an - Math.PI / 2); g.arc(bx, by, r1, an - Math.PI / 2, an + Math.PI / 2); g.closePath(); g.fill();
  }

  // ---- windows other than the two the rooms were drawn for --------------------------------------------------------------
  // Words beside the picture leave only a narrow column (tablets held upright).
  const column = G => G.words > 0 && G.S[2] - G.words < 500;
  // Whether a box of the stage touches the unit's outline (poster points P.unit).
  function onUnit(G, P, x0, y0, x1, y1) {
    const poly = P.unit.map(q => G.pt(q[0], q[1]));
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 10; j++) {
      const x = lerp(x0, x1, i / 8), y = lerp(y0, y1, j / 10); let c = false;
      for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) { const [ax, ay] = poly[a], [bx, by] = poly[b]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; }
      if (c) return true;
    }
    return false;
  }
  // A phone narrower or wider than the one drawn for, where a shape can meet the side of the screen.
  const otherPhone = G => { const w = G.S[2] - G.S[0]; return G.words === 0 && w < 700 && (w < 380 || w > 400); };
  // Where something passing through would stop on a straight line, it fades out instead: `sides` are [edge, inward] pairs.
  function feather(ctx, sides) {
    for (const g of Object.values(ctx)) {
      g.save(); g.globalAlpha = 1; g.globalCompositeOperation = "destination-out";
      for (const [edge, inward] of sides) {
        const fade = g.createLinearGradient(edge, 0, inward, 0); fade.addColorStop(0, "#000"); fade.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = fade; g.fillRect(Math.min(edge, inward), -1e4, Math.abs(inward - edge), 2e4);
      }
      g.restore();
    }
  }
  const sidesOf = (x0, x1, wide = 30) => [[x0, x0 + wide], [x1, x1 - wide]];

  // ---- Lahari: the moon has a face, and the water answers -------------------------------------------------------------
  const SHADE = "42,66,82", MOONLIGHT = "232,250,255";
  const lahari = (() => {
    const specks = grains(380, 7, (i, r) => ({ part: i % 10 < 3 ? 0 : i % 10 < 6 ? 1 : 2 }));
    const stars = grains(18, 19), glints = grains(900, 23);
    const patches = [grains(54, 61), grains(54, 67)], line = grains(130, 71), strays = grains(16, 73);
    // The face in units of the moon's radius. `v` turns it about for another time.
    function face(t, peek, v, look) {
      const side = v ? -1 : 1;
      const smile = peek ? 0 : ramp(t, 3.5, 5.0) * (1 - ramp(t, 8.6, 9.4));
      let open = peek ? ramp(t, .75, 1.05) * (1 - ramp(t, 2.35, 2.6)) : ramp(t, 1.7, 2.25) * (1 - ramp(t, 8.9, 9.5));
      open *= peek ? blink(t, 1.7) : blink(t, 2.75);
      const wink = peek ? 0 : ramp(t, 7.35, 7.5) * (1 - ramp(t, 8.15, 8.35)), w = v ? 0 : 1;
      const gx = look[0] * .085, gy = look[1] * .07;
      const eyes = [-1, 1].map((s, i) => ({ x: s * .33 + gx, y: -.19 + (s * side > 0 ? -.025 : .01) + gy, open: i === w ? open * (1 - wink) : open * (1 + smile * -.14) }));
      const lift = smile * .05 * side, curl = .36 + .64 * smile;          // never a straight mouth
      const m = [-.47, .22 + lift + (1 - curl) * .06, .04 * side, .30 + curl * .38, .47, .22 - lift + (1 - curl) * .06];
      return { smile, open, eyes, m, gx, gy, side, peek };
    }
    // Where each speck settles: the eyes and the mouth.
    function home(p, f, out) {
      if (p.part < 2) { const e = f.eyes[p.part], an = p.a * TAU, q = Math.sqrt(p.b) * 1.12; out[0] = e.x + Math.cos(an) * .15 * q; out[1] = e.y + Math.sin(an) * .2 * q * Math.max(.3, e.open); }
      else { const [x, y] = along(f.m, p.a); out[0] = x + (p.b - .5) * .05; out[1] = y + (p.c - .5) * .1; }
      return out;
    }
    // The face is made of the moon's own shadow: many soft patches of uneven weight, like its dark seas drawn together.
    function shadows(g, at, f, settled) {
      const { x: X, y: Y, R } = at;
      f.eyes.forEach((e, side) => {
        const cx = X + e.x * R, cy = Y + e.y * R, open = clamp(e.open);
        glow(g, SHADE, cx, cy, R * .28, R * (.11 + .2 * open), settled * .28);
        glow(g, SHADE, cx, cy - R * .2, R * .32, R * .13, settled * .26 * open);              // the brow's shade
        for (const p of patches[side]) {
          const an = p.a * TAU, q = Math.pow(p.b, .62), u = Math.cos(an) * q, w = Math.sin(an) * q, arch = .18 - .52 * (1 - u * u) + w * .2;
          grain(g, SHADE, cx + u * R * .13 * (1.25 - .25 * open), cy + R * .17 * lerp(arch, w, open), R * (.042 + .06 * p.c * p.c), settled * (.17 + .35 * p.d) * (1 - .4 * q * q));
        }
      });
      const weight = settled * clamp(f.smile * 1.6 + (f.peek ? .6 : .42)), m = f.m.map((q, i) => (i % 2 ? Y : X) + q * R);
      for (const p of line) {
        const u = p.a, [x, y] = along(m, u), taper = Math.sin(Math.PI * u), wide = R * (.012 + .055 * taper);
        grain(g, SHADE, x + (p.b - .5) * R * .05, y + (p.c - .5) * wide * 1.7, R * (.026 + .032 * p.d + .022 * taper), weight * (.24 + .46 * p.e) * (.35 + .65 * taper));
      }
      glow(g, SHADE, X + (f.m[0] + f.m[4]) / 2 * R, Y + (f.m[3] * .5 + .15) * R, R * .46, R * .17, weight * .16);
      for (const p of strays) {                                                              // odd dapples round about, so nothing has an edge
        const near = f.eyes[p.i & 1];
        grain(g, SHADE, X + (p.i < 10 ? near.x + (p.a - .5) * .55 : (p.a - .5) * 1.05) * R, Y + (p.i < 10 ? near.y + (p.b - .5) * .55 : .24 + (p.b - .5) * .45) * R, R * (.07 + .11 * p.c), settled * (.1 + .16 * p.d));
      }
      g.globalCompositeOperation = "destination-out"; g.globalAlpha = .5;                     // mottled, never even
      const grit = g.createPattern(noise, "repeat"); grit.setTransform?.(new DOMMatrix().translate(X, Y).scale(Math.max(1.3, R / 30)));
      g.fillStyle = grit; g.fillRect(X - R * 1.15, Y - R * 1.15, R * 2.3, R * 2.3); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    }
    return {
      dur: { peek: 3.1, show: 10.4 }, still: 5.6,
      pics: {
        "": { w: 1920, h: 1080, moon: [1418, 213, 93], water: [1392, 958], unit: [[915, 522], [1612, 522], [1612, 765], [1505, 882], [915, 882]] },
        "-m": { w: 960, h: 690, moon: [595, 109, 68], water: [560, 646], unit: [[216, 336], [745, 336], [745, 530], [690, 592], [216, 592]] },
      },
      place(G, P) {
        const [cx, cy] = G.pt(P.moon[0], P.moon[1]), R = P.moon[2] * G.k;
        if (cy - R * .45 < G.S[1] || cx - R < G.words || cx + R > G.S[2]) return null;   // the face must be whole
        const hw = Math.max(46, R * 1.5), hh = Math.max(20, R * .7); let [wx, wy] = G.pt(P.water[0], P.water[1]);
        wy = Math.min(wy, G.S[3] - hh - 3); const water = wy - hh > G.pt(0, P.unit[3][1])[1] - 8 && wx - hw > G.words;
        return { x: cx, y: cy, R, zone: Math.max(44, R * 1.5), wx, wy, hw, hh, water,
          layers: [{ name: "shade", r: [cx - R * 1.15, cy - R * 1.15, cx + R * 1.15, cy + R * 1.15] }, { name: "glow", r: [cx - R * 2, cy - R * 2, cx + R * 2, cy + R * 2] },
            ...(water ? [{ name: "water", r: [wx - hw - 18, wy - hh - 12, wx + hw + 18, wy + hh + 12] }] : [])] };
      },
      // Where the moon really shows (rock and cloud cross its edge), read once from the poster.
      prepare(G, P, at, dpr) {
        const [mx, my, mr] = P.moon, n = Math.ceil(at.R * 2.3 * dpr), m = sheet(); m.c.width = m.c.height = n;
        m.g.drawImage(G.img, mx - mr * 1.15, my - mr * 1.15, mr * 2.3, mr * 2.3, 0, 0, n, n);
        const d = m.g.getImageData(0, 0, n, n), a = d.data;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const i = (y * n + x) * 4, r = Math.hypot(x - n / 2, y - n / 2) / (n / 2.3), l = (a[i] + a[i + 1] + a[i + 2]) / 3;
          a[i + 3] = 255 * ramp(l, 92, 150) * (1 - ramp(r, .9, 1.02));
        }
        m.g.putImageData(d, 0, 0); at.mask = m.c;
      },
      draw({ ctx, at, t, peek, v, look, still, end }) {
        const { x: X, y: Y, R } = at, f = face(t, peek, v, look), shade = ctx.shade, lit = ctx.glow;
        const gone = peek ? ramp(t, 2.4, end) : ramp(t, 8.5, 10.1), here = peek ? ramp(t, 0, .35) : ramp(t, 0, .5);
        const slide = p => peek ? ramp(t, .15 + p.d * .4, .75 + p.d * .4) : ramp(t, .85 + p.d * .75, 1.65 + p.d * .75);
        // the shadows: the moon's own grey, deepening where the specks settle
        const settled = still ? 1 : peek ? ramp(t, .6, 1.05) * (1 - ramp(t, 2.45, 2.9)) : ramp(t, 1.55, 2.2) * (1 - ramp(t, 8.7, 9.7));
        if (settled > 0) shadows(shade, at, f, settled * TONE.moon * (peek ? .9 : 1));
        // specks: round the rim first, then in over the face, last away
        const pos = [0, 0];
        for (const p of specks) {
          const an = p.c * TAU + t * (.16 + p.e * .2), rr = R * (.97 + p.e * p.e * .2), rx = X + Math.cos(an) * rr, ry = Y + Math.sin(an) * rr;
          home(p, f, pos); const s = slide(p), tx = X + pos[0] * R, ty = Y + pos[1] * R;
          let x = lerp(rx, tx, s), y = lerp(ry, ty, s), bend = Math.sin(Math.PI * s) * (p.b - .5) * R * .7;
          x += -Math.sin(an) * bend; y += Math.cos(an) * bend;
          const off = clamp((gone - p.a * .45) / .55);
          if (off > 0) { x += off * (R * (.5 + p.b * .9) + Math.sin(off * 6 + p.c * 9) * R * .12); y += off * off * R * (.4 + p.c * 1.3); }
          const tw = .65 + .35 * Math.sin(t * (5 + p.e * 7) + p.b * 40), edge = here * (1 - s) * tw, dark = s * (1 - off);
          if (edge > .02) { grain(lit, MOONLIGHT, x, y, 1.5 + p.a * 2.4, edge * TONE.rim * (peek ? 1.1 : 1)); if (p.i % 7 === 0) glow(lit, MOONLIGHT, x, y, 9, 9, edge * .32 * TONE.rim); }
          if (dark > .02 && settled < 1) grain(shade, SHADE, x, y, 1.1 + p.a * 1.7, dark * (.38 + .2 * tw) * (1 - settled * .6) * (p.part < 2 ? f.eyes[p.part].open * .8 + .2 : .3 + .7 * f.smile));
          if (off > 0) grain(lit, MOONLIGHT, x, y, 1.4 + p.a * 2, Math.sin(Math.PI * off) * tw * TONE.rim);
        }
        for (const p of stars) {                                                             // the glimmer along the edge
          const an = p.a * TAU, rr = R * (1 + p.b * .08), lit0 = Math.max(0, Math.sin(t * (3 + p.c * 4) + p.d * 30)) ** 6;
          const a = here * (1 - (still ? 1 : ramp(t, peek ? .8 : 1.6, peek ? 1.6 : 2.6)) * .8) * (1 - gone) * lit0 * TONE.rim, x = X + Math.cos(an) * rr, y = Y + Math.sin(an) * rr, s = 3 + p.e * 6;
          grain(lit, MOONLIGHT, x, y, 2.4 + p.e * 2, a); if (p.i % 4 === 0) { glow(lit, MOONLIGHT, x, y, s * 1.4, 1, a * .8); glow(lit, MOONLIGHT, x, y, 1, s * 1.4, a * .8); }
        }
        // catchlights: the eyes are looking
        for (const e of f.eyes) if (e.open > .5) {
          const x = X + (e.x + f.gx * .7 - .035) * R, y = Y + (e.y + f.gy * .7 - .06) * R;
          grain(lit, MOONLIGHT, x, y, R * .05, settled * .85 * TONE.moon); grain(lit, MOONLIGHT, x + R * .055, y + R * .085, R * .025, settled * .6);
        }
        // the face cannot sit where the moon does not show
        shade.globalAlpha = 1; shade.globalCompositeOperation = "destination-in"; shade.drawImage(at.mask, X - R * 1.15, Y - R * 1.15, R * 2.3, R * 2.3); shade.globalCompositeOperation = "source-over";
        if (ctx.water && !peek) reflection(ctx.water, at, t, v, look, still);
      },
    };
    // The answer on the water: the same face a moment late, upside down, only glimpsed between broken glints.
    function reflection(g, at, t, v, look, still) {
      const here = (still ? 1 : ramp(t, 5.0, 6.0) * (1 - ramp(t, 8.9, 10.2))) * TONE.water; if (here <= 0) return;
      const { wx, wy, hw, hh } = at, f = face(still ? t : t - 1.15, false, v, look), broken = still ? 0 : ramp(t, 8.8, 10.2) + (1 - ramp(t, 5.0, 6.3)) * .8;
      const curve = Array.from({ length: 17 }, (_, i) => { const q = i / 16, [x, y] = along(f.m, q); return [x * 1.12, y * 1.15, Math.sin(Math.PI * q)]; });
      // the water's own sideways waver, which glints and features share
      const sway = w => Math.sin(w * 8 + t * 3.1) * .05 + Math.sin(w * 21 - t * 4.7) * .028;
      glow(g, "70,170,148", wx, wy, hw * 1.35, hh * 1.5, here * .15);
      glow(g, "140,214,192", wx, wy, hw * 1.15, hh * 1.2, here * .42 * (1 - broken * .5));                         // the pale disc
      for (const q of glints) {
        const w = q.b * 2 - 1, u = (q.a * 2 - 1) * 1.08, far = u * u + w * w; if (far > 1.15) continue;
        const long = (5 + q.c * q.c * q.c * 17) * (hw / 105);
        const off = sway(w) + (broken ? Math.sin(w * 31 + q.d * 6) * broken * .4 : 0);
        const flick = .74 + .26 * Math.sin(t * (1.6 + q.d * 4.4) + q.c * 23), fade = (1 - ramp(far, .55, 1.15)) * (far > .55 ? .7 : 1);
        glow(g, q.e > .8 ? "216,248,234" : q.e > .4 ? "156,228,208" : "104,196,176", wx + (u + off) * hw, wy + w * hh + Math.sin(t * 2.2 + q.d * 9 + u * 5) * 1.9,
          long, (2.6 + q.d * q.e * 2.8) * Math.min(1, hw / 80), here * fade * flick * (.5 + .3 * q.e) * (1 - broken * q.c * .5));
      }
      // the face upside down: soft dark water where the features fall, wavering with the ripples
      g.globalCompositeOperation = "destination-out";
      const clear = 1 - broken * .7;
      const hole = (u, w, ru, rw, a) => glow(g, "0,0,0", wx + (u + sway(w) * 1.5) * hw, wy + w * hh, ru * hw, rw * hh, a * clear);
      for (const e of f.eyes) { const open = Math.max(.25, e.open); for (let k = -1; k <= 1; k++) hole(e.x * 1.12, -e.y * 1.4 + k * .1 * open, .25, .2 * open + .07, .95); }
      if (f.smile > .05) for (const [x, y, k] of curve) hole(x, -y, .14, .14 + .13 * k, clamp(f.smile * 2));
      for (let i = 0; i < 5; i++) hole(Math.sin(i * 7 + t * .7) * .4, -.95 + i * .46 + Math.sin(t * 1.3 + i * 2) * .06, .7, .05, .55);   // ripple troughs
      g.globalCompositeOperation = "source-over";
      g.globalAlpha = 1;
    }
  })();

  // ---- Ākāśa: a field light becomes a child with a kite -----------------------------------------------------------------
  const EMBER = "255,152,62", WARM = "255,203,128";
  const akasa = (() => {
    const FACE = { core: "255,224,176", iris: "142,66,32", ink: "44,14,8", glass: "226,98,38" };
    const swarm = grains(640, 31), shed = grains(54, 43), blooms = grains(120, 47), tail = 6;
    const T = { gather: 2.85, run: 3.75, stop: 6.55, wave: 7.25, free: 8.75 };
    // The child in units of their height: forward is +x, up is +y. Returns capsules [ax, ay, bx, by, r0, r1, far].
    function pose(phase, run, waving, t, turn) {
      const lean = lerp(.02, .27, run), legs = [], feet = [], rest = 1 - run, breath = Math.sin(t * 2.5) * .007 * rest, out = .052 * turn;
      for (const i of [1, 0]) {
        const p = phase + i * Math.PI;
        const hipA = lerp(i ? .38 : -.14, .14 + .86 * Math.sin(p), run), knee = lerp(i ? .2 : .0, .28 + 1.55 * Math.max(0, Math.cos(p)) ** 1.15, run), shin = hipA - knee;   // at rest the weight is on one leg
        const kx = Math.sin(hipA) * .2, ky = -Math.cos(hipA) * .2, ax = kx + Math.sin(shin) * .2, ay = ky - Math.cos(shin) * .2;
        legs[i] = { kx, ky, ax, ay, fx: ax + Math.cos(shin) * .075, fy: ay + Math.sin(shin) * .075 }; feet[i] = Math.min(ay - .03, legs[i].fy - .025);
      }
      const hipY = -Math.min(feet[0], feet[1]) + run * .055 * Math.abs(Math.cos(phase)) ** .8;
      const sway = rest * (.014 * Math.sin(t * 1.4) - .012), nx = Math.sin(lean) * .27 + sway, ny = hipY + Math.cos(lean) * .27 + breath, hx = nx + Math.sin(lean * .6) * .15 + turn * .022 + sway * .5, hy = ny + .14;
      const caps = [];
      const limb = (ax, ay, bx, by, r0, r1, far) => caps.push([ax, ay, bx, by, r0, r1, far]);
      const leg = i => { const l = legs[i], o = (i ? .8 : -.8) * out; limb(o, hipY, l.kx + o, hipY + l.ky, .062, .042, i); limb(l.kx + o, hipY + l.ky, l.ax + o, hipY + l.ay, .041, .027, i); limb(l.ax + o, hipY + l.ay, l.fx + o, hipY + l.fy, .032, .026, i); };
      const arm = (a, b, far) => {
        const sx = nx - .005 + (far ? -out : out), sy = ny - .045 + (far ? 0 : breath * .6), ex = sx + Math.sin(a) * .16, ey = sy - Math.cos(a) * .15, x = ex + Math.sin(b) * .14, y = ey - Math.cos(b) * .14;
        limb(sx, sy, ex, ey, .036, .028, far); limb(ex, ey, x, y, .028, .023, far); limb(x, y, x, y, .034, .034, far); return [x, y];
      };
      // far side first: it lies behind
      leg(1);
      const hand = arm(lerp(-2.1, -1.8, run), lerp(-2.65, -2.4, run), 3);                  // the hand with the string
      // scarf and hair stream behind at a run, hang at rest
      let px = nx - .02, py = ny - .01;
      for (let j = 1; j <= 6; j++) {
        const x = nx - .02 - j * lerp(.043, .08, run), y = ny - .03 - j * lerp(.03, .014, run) + Math.sin(j * 1.7 - t * lerp(6.5, 13, run)) * .026 * j * (.42 + run * .48);
        limb(px, py, x, y, .029 - j * .0038, .025 - j * .0038, 2); px = x; py = y;
      }
      px = hx - .08; py = hy + .045;
      for (let j = 1; j <= 3; j++) {
        const x = hx - .08 - j * lerp(.048, .07, run), y = hy + .045 - j * lerp(.036, .012, run) + Math.sin(j * 1.5 - t * lerp(7, 13, run)) * .019 * j * (.55 + run * .2);
        limb(px, py, x, y, .058 - j * .011, .047 - j * .011, 0); px = x; py = y;
      }
      limb(sway * .3, hipY + .01, nx, ny - .02, .064, .05, 0);                              // body
      if (turn) limb(nx - out, ny - .048, nx + out, ny - .048 + breath * .6, .036, .036, 0);
      const flap = Math.sin(phase * 2) * .015 * run;
      limb(-.015, hipY + .07, -.11 - run * .04 - out * .5, hipY - .06 + flap, .048, .03, 0);          // skirt of the tunic
      limb(.015, hipY + .07, .09 + out * .6, hipY - .065 - flap, .048, .03, 0);
      limb(nx, ny - .02, hx, hy, .032, .032, 0);
      limb(hx, hy, hx, hy, .116, .116, 0);
      if (turn) limb(hx + .05, hy + .06, hx + .05 + .09 * turn, hy - .05 + Math.sin(t * 5) * .012, .05, .02, 0);   // hair on the near side too, now the head is turned
      leg(0);
      const swing = Math.sin(t * 7.2), free = arm(lerp(lerp(.2, -.95 * Math.sin(phase + Math.PI), run), 2.08 + swing * .42, waving), lerp(lerp(.34, -.95 * Math.sin(phase + Math.PI) + 1.45, run), 2.5 + Math.sin(t * 7.2 - .9) * .68, waving), 0);   // the whole arm waves
      return { caps, hand, free, head: [hx, hy], hipY, scarf: [px, py], foot: [[legs[0].fx, hipY + legs[0].fy], [legs[1].fx, hipY + legs[1].fy]] };
    }
    // The run: how far along (0..1) and how hard they are still running.
    function running(t) {
      const u = clamp((t - T.run) / (T.stop - T.run)), k = .68;
      const s = u < k ? u : k + (u - k) - (u - k) ** 2 / (2 * (1 - k));
      return { s: s / (k + (1 - k) / 2), run: 1 - ramp(u, .66, 1) };
    }
    const BACK = .15;
    const waveAt = t => ramp(t, T.wave, T.wave + .3) * (1 - ramp(t, T.free - .12, T.free + .25));
    function scene(at, t, v) {
      const d = v ? 1 : -1, x0 = v ? at.left : at.right, x1 = v ? at.right : at.left, H = at.H;
      const { s, run } = running(t), dist = Math.abs(x1 - x0), phase = s * dist / (H * .52) * Math.PI + .6;
      const gx = lerp(x0, x1, s), gy = at.ground(gx) - H * BACK;                            // feet among the poppies behind the lid, clear of it
      const hop = v ? Math.max(0, Math.sin((t - T.wave) * 8)) * .06 * waveAt(t) : 0, turn = ramp(t, T.stop - .1, T.stop + .7);
      return { d, H, gx, gy, run, p: pose(phase, run, waveAt(t), t, turn), put: (x, y) => [gx + d * x * H, gy - (y + hop) * H], phase, dist, x0, x1 };
    }
    // The kite: a diamond on a sagging string, with a tail of bows.
    function kite(at, t, S) {
      const { d, H } = S, hand = S.put(...S.p.hand), lift = ramp(t, T.gather + .3, T.run + .7);
      const tf = Math.min(t, T.free), base = scene(at, tf, S.v);
      const bh = base.put(...base.p.hand);
      let x = bh[0] - d * H * (.62 + .12 * Math.sin(tf * 2.1)), y = Math.max(bh[1] - H * (.14 + .34 * lift) + Math.sin(tf * 3.3) * H * .06, at.top + H * .4);
      const away = Math.max(0, t - T.free); x += -d * away * H * .22 + Math.sin(away * 3) * H * .07; y -= away ** 1.5 * H * .55;
      y = Math.max(y, at.top + H * .2 * (1 - ramp(away, .2, 1.2)));
      const an = -d * .5 + Math.sin(t * 2.7) * .12, w = H * .17 * (1 - ramp(away, .3, 1.9) * .4), h = H * .25 * (1 - ramp(away, .3, 1.9) * .4);
      const rot = (u, q) => [x + u * Math.cos(an) - q * Math.sin(an), y + u * Math.sin(an) + q * Math.cos(an)];
      const pts = [rot(0, -h), rot(w, -h * .22), rot(0, h), rot(-w, -h * .22)];
      const tl = [pts[2]];
      for (let j = 1; j <= tail; j++) tl.push([pts[2][0] - d * j * H * .085 + Math.sin(j * 1.1 - t * 7) * H * .02 * j, pts[2][1] + j * H * .047 + Math.sin(j * 1.4 - t * 6) * H * .035]);
      return { x, y, pts, tl, hand, spar: [pts[0], pts[2], pts[3], pts[1]], mid: rot(0, -h * .22), away };
    }
    const body = sheet(), tiny = sheet(), small = sheet();
    // Lay the child's shape on the picture: a wide warm halo under a soft, solid core.
    function figure(g, at, S, alpha, dpr) {
      const H = S.H, x = S.gx - H, y = S.gy - H * 1.35, w = H * 2, h = H * 1.5, W = Math.ceil(w * dpr), Hh = Math.ceil(h * dpr);
      if (body.c.width !== W || body.c.height !== Hh) { body.c.width = W; body.c.height = Hh; tiny.c.width = Math.ceil(W / 9); tiny.c.height = Math.ceil(Hh / 9); small.c.width = Math.ceil(W / 1.7); small.c.height = Math.ceil(Hh / 1.7); }
      const b = body.g; b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, W, Hh); b.setTransform(dpr, 0, 0, dpr, -x * dpr, -y * dpr);
      const warmth = b.createLinearGradient(0, S.gy - H * .95, 0, S.gy);
      [[0, "255,188,108"], [.45, "252,150,70"], [.75, "230,108,46"], [1, "172,58,30"]].forEach(([at, c]) => warmth.addColorStop(at, `rgb(${c})`));
      for (const c of S.p.caps) {
        const [ax, ay] = S.put(c[0], c[1]), [bx, by] = S.put(c[2], c[3]);
        b.fillStyle = c[6] === 2 ? "rgb(246,92,44)" : warmth; b.globalAlpha = c[6] === 1 ? .8 : 1; capsule(b, [ax, ay, bx, by, c[4] * H, c[5] * H]);
      }
      const lay = (s, a) => { s.g.clearRect(0, 0, s.c.width, s.c.height); s.g.drawImage(body.c, 0, 0, s.c.width, s.c.height); g.globalAlpha = a; g.drawImage(s.c, x, y, w, h); };
      b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "destination-out"; b.globalAlpha = .5; b.fillStyle = b.createPattern(noise, "repeat"); b.fillRect(0, 0, W, Hh); b.globalCompositeOperation = "source-over"; b.globalAlpha = 1;
      lay(tiny, alpha * .68); lay(small, alpha * .7); g.globalAlpha = alpha * .4; g.drawImage(body.c, x, y, w, h);
    }
    // The little round light and its face.
    function orb(g, at, t, peek, o) {
      const { x, y, R, a, open, smile, look } = o;
      glow(g, "226,76,34", x, y, R * 2.5, R * 2.5, a * .5); glow(g, EMBER, x, y, R * 1.75, R * 1.75, a * .9);
      glow(g, "250,112,46", x, y, R * 1.3, R * 1.3, a * .9); glow(g, WARM, x - R * .1, y - R * .12, R * .95, R * .95, a * .2);
      return () => {
        if (a <= .01 || o.face <= .01) return;
        gaze(g, FACE, x, y, R, Math.min(1, o.face * a * 1.35), open, smile, look);
      };
    }
    return {
      dur: { peek: 2.9, show: 11.1 }, still: 2.45,
      pics: {
        "": { w: 1920, h: 1080, spot: [1258, 262], R: 52, H: 152, stops: [1000, 1400], top: [[806, 386], [1482, 328], [1790, 359], [1816, 368]], unit: [[806, 386], [1482, 328], [1790, 359], [1816, 368], [1816, 1080], [806, 1080]] },
        "-m": { w: 960, h: 690, spot: [640, 154], R: 36, H: 150, stops: [345, 562], top: [[217, 226], [790, 190], [892, 210]], unit: [[217, 226], [790, 190], [892, 210], [892, 690], [217, 690]] },
      },
      place(G, P) {
        const top = G.S[1];
        const line = P.top.map(q => G.pt(q[0], q[1]));
        const ground = x => { if (x <= line[0][0]) return line[0][1]; for (let i = 1; i < line.length; i++) if (x <= line[i][0]) return lerp(line[i - 1][1], line[i][1], (x - line[i - 1][0]) / (line[i][0] - line[i - 1][0])); return line[line.length - 1][1]; };
        const left = Math.max(G.pt(P.stops[0], 0)[0], G.words + Math.max(17, P.R * G.k) * 2), edge = G.S[2] - 60;
        // where the words crowd the run, it carries on further to the right
        const right = Math.min(edge, Math.max(G.pt(P.stops[1], 0)[0], left + P.H * G.k * 1.6));
        const H = Math.min(P.H * G.k, (Math.min(ground(left), ground(right)) - top) / 1.24); if (H < 40 || right - left < H * 1.2) return null;
        const R = Math.max(17, Math.min(P.R * G.k, H * .4));                                // a low field makes the light smaller too
        let [x, y] = G.pt(P.spot[0], P.spot[1]); x = clamp(x, G.words + R * 2.5, G.S[2] - R * 2.5); y = clamp(y, top + R * 1.5, ground(x) - R * 1.1);
        if (y < top + R * 1.2) return null;
        const box = [Math.max(G.words, left - H * 2.2), top, Math.min(G.S[2], right + H * 2.2), Math.max(ground(left), ground(right), y + R * 3) + H * .35];
        return { x, y, R, H, ground, left, right, top, zone: Math.max(46, R * 2.4), ...(column(G) && { fade: sidesOf(box[0], box[2]) }),
          layers: [{ name: "glow", r: box }] };
      },
      draw({ ctx, at, t, peek, v, look, still, end, dpr, shy }) {
        const g = ctx.glow, R = at.R; g.globalCompositeOperation = "source-over";
        const born = still ? 1 : ramp(t, 0, .75), gather = peek || still ? 0 : ramp(t, T.gather, T.gather + 1.3);
        const sink = peek ? ramp(t, 2.25, end) : 0;
        const ox = at.x + shy[0], oy = at.y + shy[1] + (1 - born) * R * 1.3 + sink * R * 1.2 + Math.sin(t * 2.3) * R * .07;
        const open = (peek ? ramp(t, .45, .75) * (1 - ramp(t, 2.0, 2.2)) * blink(t, 1.45) : ramp(t, .7, 1.05) * blink(t, 1.6));
        const smile = peek ? .45 + .15 * ramp(t, 1.6, 2.0) : .45 + .55 * ramp(t, 1.85, 2.5);   // never a straight mouth
        const ballA = (still ? 1 : born) * (1 - sink) * (1 - (peek || still ? 0 : ramp(t, T.gather - .05, T.gather + .55)));
        const S = peek || still ? null : scene(at, t, v); if (S) S.v = v;
        const home = S ? ramp(t, T.free + .65, T.free + 2.2) : 0;                             // back into the field
        const K = S ? kite(at, t, S) : null;
        // whole shapes under the grains
        if (S && gather > .3) figure(g, at, S, TONE.child * ramp(gather, .35, 1) * (1 - ramp(t, T.free + .55, T.free + 1.5)), dpr);
        if (K && gather > .2) {
          const a = (.12 + .88 * TONE.child) * ramp(gather, .3, 1) * (1 - ramp(t, T.free + .9, T.free + 2.0)) * (K.away > 0 ? ramp(K.y, at.top + S.H * .04, at.top + S.H * .4) : 1);
          glow(g, EMBER, K.x, K.y, S.H * .42, S.H * .42, a * .4);
          g.globalAlpha = a * .5; g.fillStyle = "rgb(255,124,58)"; g.beginPath(); K.pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill();
          g.strokeStyle = "rgb(255,214,150)"; g.lineJoin = "round"; g.globalAlpha = a * .18; g.lineWidth = S.H * .05; g.stroke(); g.globalAlpha = a * .6; g.lineWidth = Math.max(1, S.H * .01); g.stroke();
          glow(g, WARM, K.mid[0], K.mid[1], S.H * .1, S.H * .14, a * .6);
          g.globalAlpha = a * .45; g.beginPath(); g.moveTo(...K.spar[0]); g.lineTo(...K.spar[1]); g.moveTo(...K.spar[2]); g.lineTo(...K.spar[3]); g.stroke();
          g.globalAlpha = a * .75; g.beginPath(); K.tl.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke();
          g.fillStyle = "rgb(255,212,140)"; g.globalAlpha = a * .9;
          for (let j = 2; j <= tail; j += 2) { const [x, y] = K.tl[j], q = S.H * .042, s = Math.sin(t * 9 + j) * q * .4; g.beginPath(); g.moveTo(x, y); g.lineTo(x - q, y - q * .7 + s); g.lineTo(x - q, y + q * .7 + s); g.closePath(); g.moveTo(x, y); g.lineTo(x + q, y - q * .7 - s); g.lineTo(x + q, y + q * .7 - s); g.closePath(); g.fill(); }
          const held = 1 - ramp(t, T.free, T.free + .12);
          if (held > 0) { g.globalAlpha = a * held * .8; g.lineWidth = Math.max(.9, S.H * .009); g.beginPath(); g.moveTo(...K.hand); g.quadraticCurveTo(lerp(K.hand[0], K.mid[0], .62), lerp(K.hand[1], K.mid[1], .25) + Math.sin(t * 4) * S.H * .03, ...K.mid); g.stroke(); }
        }
        const faceDraw = ballA > .01 ? orb(g, at, t, peek, { x: ox, y: oy, R: R * (.45 + .55 * born) * (1 - sink * .5) * (peek ? .72 : 1), a: ballA * TONE.orb * (peek ? .86 : 1), open, smile, look, face: still ? 1 : peek ? ramp(t, .35, .65) : ramp(t, .55, .9) }) : null;
        // the grains: round, then limbs and kite, then field lights again
        g.globalCompositeOperation = "lighter";
        const caps = S?.p.caps, total = caps && caps.reduce((n, c) => (c.w = Math.hypot(c[2] - c[0], c[3] - c[1]) * (c[4] + c[5]) + (c[4] * c[4]) * 2.4, n + c.w), 0);
        let ci = 0, acc = caps ? caps[0].w / total : 0, high = 1;
        for (const p of swarm) {
          const share = p.i / swarm.length, q = p.a < .78 ? Math.sqrt(p.b) * 1.05 : 1 + p.b * p.b * .85, an = p.c * TAU + t * (p.d - .5) * 1.4;
          high = 1; let shaped = 0;
          const size = R * (peek ? .72 : 1);
          let x = ox + Math.cos(an) * q * size, y = oy + Math.sin(an) * q * size, a = (still ? 1 : born) * (1 - sink) * (.5 + .5 * Math.sin(t * (3 + p.e * 6) + p.d * 30) * .6) * TONE.grain * (peek ? .9 : 1), r = 1.1 + p.e * size * .065;
          if (!still && born < 1) { x += (1 - born) * (p.d - .5) * R * 3; y += (1 - born) * p.e * R * 2.4; }
          if (S && gather > 0) {
            const e = shaped = smooth(clamp((gather - p.d * .35) / .65));
            let tx, ty, ta, tr;
            if (p.i % 4 === 3) {                                                             // the kite's share
              const w = (p.i >> 2) % 5, u = p.b;
              const A = w < 4 ? K.pts[w] : K.tl[Math.floor(p.c * tail)], B = w < 4 ? K.pts[(w + 1) % 4] : K.tl[Math.floor(p.c * tail) + 1];
              tx = lerp(A[0], B[0], u) + (p.e - .5) * 3; ty = lerp(A[1], B[1], u) + (p.c - .5) * 3; ta = .55; tr = 1 + p.e * 1.6;
              const off = clamp((t - T.free - .55 - p.a * .5) / 1.6);
              if (off > 0) { tx += Math.cos(p.c * TAU) * off * S.H * (.25 + p.e * .8); ty += Math.sin(p.c * TAU) * off * S.H * (.2 + p.d * .5) - off * S.H * .35; ta = (1 - off * off) * (.4 + .6 * Math.abs(Math.sin(t * 8 + p.d * 40))); tr = 1.2 + p.e * 2; }
            } else {
              while (share > acc && ci < caps.length - 1) acc += caps[++ci].w / total;
              const c = caps[ci], dx = c[2] - c[0], dy = c[3] - c[1], len = Math.hypot(dx, dy);
              let lx, ly;
              if (len < .001) { const th = p.a * TAU, m = Math.sqrt(p.b) * c[4] * 1.08; lx = c[0] + Math.cos(th) * m; ly = c[1] + Math.sin(th) * m; }
              else { const u = p.a, m = (p.b * 2 - 1) * lerp(c[4], c[5], u) * 1.12; lx = c[0] + dx * u - dy / len * m; ly = c[1] + dy * u + dx / len * m; }
              [tx, ty] = S.put(lx, ly); high = clamp((S.gy - ty) / (S.H * .9)); ta = (c[6] === 1 ? .28 : .32 + .46 * p.d * p.d) * (.55 + .45 * high); tr = .9 + p.e * p.e * S.H * .017;
              tx += Math.sin(t * 7 + p.d * 50) * .7; ty += Math.cos(t * 6 + p.e * 50) * .7;
              const off = clamp((home - p.c * .45) / .55);
              if (off > 0) { tx = lerp(tx, at.x + (p.d - .5) * S.H * 3.4, off * off); ty = lerp(ty, at.ground(tx) - p.e * S.H * .26, off) - Math.sin(Math.PI * off) * S.H * .22 * p.a; ta = (1 - off) * .9 + Math.sin(Math.PI * off) * .4; tr += off; }
              else if (t > T.free + .55) ta *= 1.3;
            }
            const swirl = Math.sin(Math.PI * e) * R * (1.2 + p.e * 1.8) * (.3 + .7 * TONE.burst);
            x = lerp(x, tx, e) + Math.cos(p.c * TAU + e * 4) * swirl * .6; y = lerp(y, ty, e) + Math.sin(p.c * TAU + e * 4) * swirl * .6 - swirl * .25;
            a = lerp(a, ta * TONE.grain, e) + Math.sin(Math.PI * e) * .3 * TONE.burst * TONE.burst; r = lerp(r, tr, e);
          }
          grain(g, shaped < .5 ? (p.e > .97 ? WARM : p.e > .6 ? EMBER : "226,76,34") : high > .55 ? (p.e > .9 ? TONE.spark : p.e > .45 ? WARM : EMBER) : high > .25 ? (p.e > .7 ? WARM : EMBER) : p.e > .5 ? EMBER : "226,76,34", x, y, r * 1.5, a * lerp(.6, S ? 1 : .85, shaped));
        }
        // grains shed from the running feet, drifting down into the field
        if (S) for (const p of shed) {
          const born0 = T.run + (p.i + p.a) / shed.length * (T.stop - T.run - .35), age = (t - born0) / (.7 + p.b * .6);
          if (age <= 0 || age >= 1) continue;
          const W = scene(at, born0, v), [fx, fy] = W.put(...W.p.foot[p.i & 1]);
          grain(g, p.c > .5 ? WARM : EMBER, fx - W.d * age * W.H * (.1 + p.c * .35), Math.min(fy, W.gy) - Math.sin(age * Math.PI) * W.H * .12 * p.d + age * age * W.H * .1, 1.6 + p.e * 2.6, (1 - age) * .95 * TONE.grain);
        }
        g.globalCompositeOperation = "source-over";
        faceDraw?.();
        // the field closes round its feet: a warm pool and a few blooms in front of the ankles
        if (S) {
          const here = ramp(gather, .5, 1) * (1 - ramp(t, T.free + .6, T.free + 1.8));
          if (here > 0) {
            const H = S.H;
            glow(g, "214,70,30", S.gx, S.gy, H * .46, H * .11, here * .55);
            for (const p of blooms) {
              const x = at.left - H * .6 + p.a * (at.right - at.left + H * 1.2), close = 1 - ramp(Math.abs(x - S.gx), H * .22, H * .55);
              if (close <= 0) continue;
              const y = at.ground(x) - H * (BACK - .06 + p.b * .13 - p.b * p.b * .09), tw = .8 + .2 * Math.sin(t * 2.4 + p.d * 20);
              glow(g, p.c > .45 ? "208,52,28" : "118,26,22", x, y, 2.5 + p.c * H * .034, 1.8 + p.e * H * .022, here * close * .92 * tw);
              if (p.e > .62) grain(g, EMBER, x, y - 1, 1.6 + p.c * 1.6, here * close * tw);
            }
          }
        }
        g.globalAlpha = 1;
        if (at.fade) feather(ctx, at.fade);
      },
    };
  })();
  // ---- Śūnya: the eclipse opens like an eye and winks ------------------------------------------------------------------
  const GOLD = "255,178,96", PALE = "255,224,176", DEEP = "214,122,50";   // the corona's own colours
  const shunya = (() => {
    const FACE = { core: "255,230,190", iris: "130,76,36", ink: "36,16,6", glass: "206,116,46" };
    const lids = grains(900, 83), ball = grains(360, 97), sparks = grains(36, 101);
    // a few short rays serve as lashes, in uneven little groups and swept outwards: where on the lid, how long (in disc radii), lean
    const RAYS = [[-.8, .32, -1.9], [-.66, .5, -1.55], [-.55, .34, -1.15], [-.27, .42, -.7], [.04, .27, -.02], [.14, .38, .3], [.47, .46, 1.0], [.68, .55, 1.45], [.77, .33, 1.95]];
    // How open the lids are, and how much of the wink has come.
    function eyeAt(t, v) {
      const wink = ramp(t, 7.2, 7.38) * (1 - ramp(t, 7.88, 8.23));
      const open = ramp(t, 4.2, 5.0) * (1 - ramp(t, 8.85, 9.45)) * (1 - wink);
      return { wink, open, tilt: (v ? 1 : -1) * .1 * wink };
    }
    // The shy one: round, a face, and a way of ducking behind the dark disc.
    function shy(g, at, t, out, side, open, smile, look, a) {
      if (a <= .01 || out <= 0) return;
      const { x: X, y: Y, R, r } = at, an = side, small = r < 26, soften = small ? .55 : 1, far = lerp(R * .2, R + r * (small ? 1.12 : .7), out);
      const x = X + Math.cos(an) * far, y = Y + Math.sin(an) * far + Math.sin(t * 2.3) * r * .05;
      // a little night round it, so the face is not lost in the corona
      at.dim.globalCompositeOperation = "source-over"; glow(at.dim, "0,0,0", x, y, r * 1.55, r * 1.55, a * .6); at.dim.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
      glow(g, DEEP, x, y, r * (small ? 1.6 : 2.1), r * (small ? 1.6 : 2.1), a * .34 * soften); glow(g, GOLD, x, y, r * 1.45, r * 1.45, a * .7 * soften); glow(g, GOLD, x, y, r * 1.1, r * 1.1, a * (small ? .72 : .62)); glow(g, PALE, x - r * .05, y - r * .05, r * .9, r * .9, a * (small ? .55 : .46));
      g.globalCompositeOperation = "lighter";
      for (const p of ball) {
        if (small && p.i % 3) continue;
        const q = p.a < .8 ? Math.sqrt(p.b) * 1.04 : 1 + p.b * p.b * .7, th = p.c * TAU + t * (p.d - .5) * 1.2, tw = .6 + .4 * Math.sin(t * (3 + p.e * 5) + p.d * 30);
        grain(g, p.e > .8 ? PALE : p.e > .35 ? GOLD : DEEP, x + Math.cos(th) * q * r, y + Math.sin(th) * q * r, .6 + p.e * r * .08 + Math.min(.4, r * .012), a * tw * .52);
      }
      g.globalCompositeOperation = "source-over";
      gaze(g, FACE, x, y, r, Math.min(1, a * 1.15), open, smile, look);
      // whatever is still behind the dark disc stays unseen
      g.globalCompositeOperation = "destination-out"; g.globalAlpha = 1; g.fillStyle = "#000";
      g.beginPath(); g.arc(X, Y, R * .99, 0, TAU); g.fill(); g.globalCompositeOperation = "source-over";
    }
    return {
      dur: { show: 11.4 }, still: 6.4,
      pics: {
        "": { w: 1920, h: 1080, sun: [1525.6, 137.8, 60.7], unit: [[1105, 578], [1720, 690], [1716, 702], [1506, 962], [782, 748], [782, 740]] },
        "-m": { w: 960, h: 690, sun: [709.6, 89.8, 39.9], unit: [[426, 380], [836, 452], [834, 462], [694, 636], [222, 492], [222, 486]] },
      },
      place(G, P) {
        const [x, y] = G.pt(P.sun[0], P.sun[1]), R = P.sun[2] * G.k, E = Math.max(R, 18), r = Math.max(22, R * .76);
        if (y - E * 1.55 < G.S[1] || x - E * 2.5 < G.words || x + E * 2.5 > G.S[2]) return null;     // the whole eye or nothing
        const wide = Math.max(E * 2.8, R + r * 3), box = [x - wide, y - E * 2.2, x + wide, y + R + r * 3];
        return { x, y, R, E, r, zone: Math.max(44, E * 1.8), layers: [{ name: "shade", r: box }, { name: "glow", r: box }] };
      },
      draw({ ctx, at, t, v, look, shy: lean0, still, dpr }) {
        const { x: X, y: Y, R, E } = at, g = ctx.glow, dim = ctx.shade, f = eyeAt(t, v); at.dim = dim;
        // the shy one comes out from behind, blinks, smiles a little, and hides again
        const first = ramp(t, .35, 1.15) * (1 - ramp(t, 2.85, 3.4)), again = ramp(t, 9.55, 10.05) * (1 - ramp(t, 10.65, 11.15));
        const side = (v ? 2.45 : .7) + (again > 0 ? (v ? -.35 : .35) : 0);
        if (!still && first > 0) shy(g, at, t, first, side, ramp(t, 1.0, 1.3) * blink(t, 1.9), .42 + .5 * ramp(t, 2.1, 2.6), look, ramp(t, .35, .7) * TONE.eye);
        if (!still && again > 0) shy(g, at, t, again, side, 0, .95, look, ramp(t, 9.55, 9.85) * TONE.eye);
        // the corona's light gathers into two lids; the disc is the pupil, what stays between them the iris
        const form = still ? 1 : ramp(t, 3.15, 4.3) * (1 - ramp(t, 9.35, 10.3));
        const here = still ? 1 : ramp(t, 0, .5) * (1 - ramp(t, 10.6, 11.3));
        const open = still ? 1 : f.open, wink = still ? 0 : f.wink, tilt = still ? 0 : f.tilt;
        const glance = still ? 0 : Math.sin(Math.PI * clamp((t - 5.05) / .9)) * -1 + Math.sin(Math.PI * clamp((t - 6.1) / .9));
        const gx = clamp(glance * (v ? -1 : 1) * .8 + look[0] * .5, -1, 1);
        const W = E * 2.35, lx = X + gx * E * .13 + lean0[0] * .3, ly = Y + lean0[1] * .3, turn = tilt + gx * .035, ct = Math.cos(turn), st = Math.sin(turn);
        const at2 = (u, q) => [lx + u * ct - q * st, ly + u * st + q * ct];
        const bow = u => Math.max(0, 1 - u * u);
        // shut, the upper lid rests almost level; winking, it lies in a soft glad arch
        const shut = u => E * lerp(.1 * bow(u) + .05, .3 - .62 * bow(u), wink);
        const upper = u => lerp(shut(u), -E * (.83 * Math.pow(bow(u), .7)) + E * .06 * u * gx, open);
        const lower = u => lerp(shut(u), E * (.88 * Math.pow(bow(u), 1.05)), open);       // pushed up a little, as in a smile
        if (form > 0) {
          // where the lids cover it, the corona goes quiet
          soft(dim, X - E * 2.1, Y - E * 2.1, E * 4.2, E * 4.2, .14, form * (.86 + .08 * wink), q => {
            q.fillStyle = "#000"; q.beginPath(); q.arc(X, Y, E * 1.9, 0, TAU);
            const edge = E * 1.82 / W;                                       // the opening stays inside the darkened round
            for (let i = 0; i <= 24; i++) { const u = (-1 + i / 12) * edge, p = at2(u * W, upper(u)); i ? q.lineTo(...p) : q.moveTo(...p); }
            for (let i = 24; i >= 0; i--) { const u = (-1 + i / 12) * edge; q.lineTo(...at2(u * W, lower(u))); }
            q.closePath(); q.fill("evenodd");
          });
          // a soft catch of light on the pupil, sliding as it looks about
          const lit = form * clamp((open - .2) / .6) * TONE.eye;
          if (lit > .01) { const [cx, cy] = [X + gx * R * .46, Y - R * .36 + Math.abs(gx) * R * .07]; glow(g, GOLD, cx, cy, R * .36, R * .3, lit * .5); glow(g, PALE, cx - R * .02, cy - R * .03, R * .14, R * .12, lit * .75); }
        }
        // the lids: broad uneven wisps, strongest in the middle, gone before the corners
        for (const p of lids) {
          const up = p.i % 5 < 3, u = p.a * 2 - 1, body = Math.pow(bow(u), 1.25), e = smooth(clamp((form - p.d * .3) / .7));
          if (body < .02) continue;
          const clump = .62 + .38 * Math.sin(u * 8.3 + (up ? .6 : 2.9)) * Math.sin(u * 3.1 + 1.7);
          const out = p.b * p.b * (p.e > .76 ? .42 : .09) * E * body * clump, q = (up ? upper(u) - out : lower(u) + out * .6) + (p.c - .5) * p.c * E * .06 - (up ? .03 * E * body : 0);
          const [tx, ty] = at2(u * W + (up ? u * out * .9 : u * out * .4) + (p.c - .5) * E * .12, q);
          const an = Math.atan2(ty - Y, tx - X) + (p.d - .5) * .7 * (1 - e), rr = R * (1 + p.b * p.b * .5);
          const x = lerp(X + Math.cos(an) * rr, tx, e), y = lerp(Y + Math.sin(an) * rr, ty, e);
          const fade = up ? 1 : (1 - wink) * .7, tw = .82 + .18 * Math.sin(t * (1.6 + p.e * 3) + p.b * 40);
          const a = here * tw * lerp(.14, (up ? 1.05 : .72) * Math.min(1, body * 1.25) * clump * fade, e) * TONE.eye;
          if (p.i % 4 === 0) glow(g, p.i % 8 ? DEEP : GOLD, x, y, E * .3, E * (up ? .15 : .11), a * e * .3);
          grain(g, p.c > .86 ? PALE : p.c > .34 ? GOLD : DEEP, x, y, 1.1 + p.e * p.e * E * .07, a * (p.e > .7 ? .6 : 1));
        }
        // a few of the corona's rays for lashes: they stand up when open and fall along the arch when shut
        const grown = ramp(form, .6, 1) * here;
        if (grown > .01) soft(g, X - E * 2.8, Y - E * 2.2, E * 5.6, E * 4, .46, grown * .86 * TONE.eye, q => {
          const rise = clamp(open * 1.5);
          for (const [u, long, lean] of RAYS) {
            const [x, y] = at2(u * W * .9, upper(u * .9)), dx = lean, dy = lerp(.75, -.95, rise), n = Math.hypot(dx, dy), len = E * long * lerp(.75, 1, rise);
            const ex = x + dx / n * len, ey = y + dy / n * len, mx = x + dx / n * len * .5 - lean * len * .24, my = y + dy / n * len * .66;
            for (let k = 0; k < 5; k++) {                                                          // thinner and fainter toward the tip
              const a0 = k / 5, a1 = (k + 1) / 5, at3 = s => [(1 - s) * (1 - s) * x + 2 * s * (1 - s) * mx + s * s * ex, (1 - s) * (1 - s) * y + 2 * s * (1 - s) * my + s * s * ey];
              q.strokeStyle = "rgba(" + (k < 3 ? GOLD : DEEP) + "," + (.95 * (1 - a0 * .8)) + ")"; q.lineWidth = Math.max(.8, E * .072 * (1 - a0 * .72));
              q.beginPath(); q.moveTo(...at3(a0)); q.lineTo(...at3(a1)); q.stroke();
            }
          }
        }, .25);
        // the wink's company: a small glad curve underneath
        if (wink > .01) {
          const m = [lx - E * .74, ly + E * .9, lx + E * .02, ly + E * 1.55, lx + E * .74, ly + E * .84];
          for (const p of sparks) { const [x, y] = along(m, p.a), taper = Math.sin(Math.PI * p.a); grain(g, p.c > .75 ? PALE : GOLD, x + (p.b - .5) * 2, y + (p.d - .5) * E * .08 * taper, 1 + p.e * E * .03 + taper * E * .025, wink * (.5 + .45 * taper) * TONE.eye); }
        }
        g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
      },
    };
  })();

  // ---- Laya: the whale's breath makes a small whale of light, in either scene -----------------------------------------------
  // The calf in units of its length: forward is +x, down is +y.
  const CALF = [[.505, .02], [.49, -.045], [.43, -.1], [.33, -.14], [.19, -.158], [.02, -.138], [-.12, -.104], [-.19, -.128], [-.215, -.082], [-.31, -.048], [-.41, -.024], [-.475, -.066], [-.56, -.13], [-.535, -.035], [-.49, 0], [-.535, .035], [-.56, .12], [-.475, .068], [-.4, .026], [-.27, .06], [-.1, .122], [.09, .172], [.27, .176], [.4, .14], [.48, .085]];
  const FIN = [[.19, .09], [.11, .18], [-.01, .265], [-.09, .292], [-.04, .22], [.05, .12]];
  const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  function calf(C) {
    const swarm = grains(560, 113), shed = grains(46, 127), motes = grains(70, 131);
    const flesh = (() => { const r = seeded(137), out = []; while (out.length < swarm.length) { const x = r() * 1.06 - .56, y = r() * .42 - .15; if (inside(CALF, x, y) || inside(FIN, x, y)) out.push([x, y]); } return out; })();
    const body = sheet(), tiny = sheet(), small = sheet();
    const bez = (a, c, b, u) => { const q = 1 - u; return [q * q * a[0] + 2 * q * u * c[0] + u * u * b[0], q * q * a[1] + 2 * q * u * c[1] + u * u * b[1]]; };
    const bend = (x, y, t) => y + Math.sin(t * 7.4 - x * 5.2) * .062 * (.52 - x) ** 2;
    const SWIM = [3.9, 9.0];
    // Where the calf is at time t: a glide with one round turn in the middle of it.
    function path(at, t, d) {
      const a = d > 0 ? at.from : at.to, b = d > 0 ? at.to : at.from;
      const spot = q => {
        const u = clamp((q - SWIM[0]) / (SWIM[1] - SWIM[0])), g = u * .5 + smooth(u) * .5, w = smooth(clamp((u - .27) / .48)), an = w * TAU;
        return [lerp(a[0], b[0], g) + d * at.r * Math.sin(an), lerp(a[1], b[1], g) - at.r * (1 - Math.cos(an)) + Math.sin(u * Math.PI * 3) * at.r * .1];
      };
      const q = clamp(t, SWIM[0] + .01, SWIM[1] - .01), p = spot(t), n = spot(q + .01), o = spot(q - .01);
      const level = ramp(t, SWIM[0], SWIM[0] + .5) * (1 - ramp(t, SWIM[1] - .5, SWIM[1]));
      let an = Math.atan2(n[1] - o[1], d * (n[0] - o[0])); an *= level;
      return { x: p[0], y: p[1], an, a, b };
    }
    // A point of the calf on the picture.
    const put = (at, P, d, x, y, t) => { const lx = x * at.L, ly = bend(x, y, t) * at.L, c = Math.cos(P.an), s = Math.sin(P.an); return [P.x + d * (lx * c - ly * s), P.y + lx * s + ly * c]; };
    function outline(g, pts, t, L) {
      const q = pts.map(([x, y]) => [x * L, bend(x, y, t) * L]), n = q.length, mid = i => [(q[i % n][0] + q[(i + 1) % n][0]) / 2, (q[i % n][1] + q[(i + 1) % n][1]) / 2];
      g.beginPath(); g.moveTo(...mid(n - 1)); for (let i = 0; i < n; i++) g.quadraticCurveTo(q[i][0], q[i][1], ...mid(i)); g.closePath(); g.fill();
    }
    // The whole soft shape, with its few features.
    function whale(g, at, P, d, t, alpha, open, dpr) {
      const L = at.L, S = L * 1.7, W = Math.ceil(S * dpr);
      if (body.c.width !== W) { body.c.width = body.c.height = W; tiny.c.width = tiny.c.height = Math.ceil(W / 6); small.c.width = small.c.height = Math.ceil(W / 1.8); }
      const b = body.g; b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "source-over"; b.globalAlpha = 1; b.clearRect(0, 0, W, W);
      b.setTransform(dpr * d, 0, 0, dpr, W / 2, W / 2); b.rotate(P.an);
      const skin = b.createLinearGradient(0, -L * .15, 0, L * .17);
      C.skin.forEach(([k, c]) => skin.addColorStop(k, `rgb(${c})`));
      b.fillStyle = skin; outline(b, CALF, t, L);
      const flap = Math.sin(t * 5.1) * .045;
      const fin = FIN.map(([x, y], i) => [x - (i === 3 ? flap * .4 : 0), y + (i > 1 && i < 5 ? flap : 0)]);
      b.fillStyle = `rgb(${C.mid})`; b.globalAlpha = .95; outline(b, fin, t, L);
      b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "destination-out"; b.globalAlpha = .42; b.fillStyle = b.createPattern(noise, "repeat"); b.fillRect(0, 0, W, W);
      b.globalCompositeOperation = "source-over"; b.globalAlpha = 1;
      const x = P.x - S / 2, y = P.y - S / 2;
      const lay = (s, a) => { s.g.clearRect(0, 0, s.c.width, s.c.height); s.g.drawImage(body.c, 0, 0, s.c.width, s.c.height); g.globalAlpha = a; g.drawImage(s.c, x, y, S, S); };
      lay(tiny, alpha * C.lay[0]); lay(small, alpha * C.lay[1]); g.globalAlpha = alpha * C.lay[2]; g.drawImage(body.c, x, y, S, S);
      // the lit back, the grooves of the throat, the long line of the mouth, and one soft eye
      g.save(); g.translate(P.x, P.y); g.scale(d, 1); g.rotate(P.an); g.lineCap = "round";
      const line = (pts, w, rgb, a) => {                                       // a smooth, soft line through the points
        const q = pts.map(([x, y]) => [x * L, bend(x, y, t) * L]); g.strokeStyle = `rgb(${rgb})`; g.beginPath(); g.moveTo(...q[0]);
        for (let i = 1; i < q.length - 1; i++) g.quadraticCurveTo(q[i][0], q[i][1], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2);
        g.lineTo(...q[q.length - 1]);
        g.lineWidth = w * 2.6; g.globalAlpha = a * alpha * .28; g.stroke(); g.lineWidth = w; g.globalAlpha = a * alpha * .7; g.stroke();
      };
      line(CALF.slice(1, 7), Math.max(.8, L * .012), C.light, .5);
      for (let k = 0; k < 4; k++) line([[.47 - k * .03, .062 + k * .028], [.33, .082 + k * .027], [.17, .09 + k * .024], [.02 + k * .035, .078 + k * .019]], Math.max(.6, L * .007), C.light, .66 - k * .08);
      const ex = .29 * L, ey = bend(.29, -.012, t) * L, er = Math.max(1.1, L * .021);
      soft(g, ex - er * 3, ey - er * 3, er * 6, er * 6, .55, alpha * .6, p => { p.fillStyle = p.strokeStyle = `rgb(${C.ink})`; eye(p, ex, ey, er, er * 1.05, open); });
      if (open > .5) grain(g, C.core, ex - er * .2, ey - er * .35, er * .55, alpha * .28);
      g.restore(); g.globalAlpha = 1;
    }
    // The shy round light and its face.
    function orb(g, x, y, R, a, face, open, smile, look) {
      glow(g, C.deep, x, y, R * 2.3, R * 2.3, a * .42); glow(g, C.mid, x, y, R * 1.55, R * 1.55, a * .7);
      glow(g, C.mid, x, y, R * 1.15, R * 1.15, a * .7); glow(g, C.light, x - R * .08, y - R * .1, R * .95, R * .95, a * .34);
      return () => {
        if (a <= .01 || face <= .01) return;
        gaze(g, C.face, x, y, R, Math.min(1, face * a * 1.15), open, smile, look);
      };
    }
    return {
      dur: { show: 12.2 }, still: 5.2,
      pics: C.pics,
      place(G, P) {
        const L = Math.max(52, P.L * G.k), R = Math.max(18, P.R * G.k), from = G.pt(P.from[0], P.from[1]), to = G.pt(P.to[0], P.to[1]), blow = G.pt(P.blow[0], P.blow[1]);
        from[0] = Math.max(from[0], G.words + L * .62, G.words + R * 2.2); to[0] = Math.min(Math.max(to[0], from[0] + L * .7), G.S[2] - L * .6);
        from[0] = Math.min(from[0], Math.max(to[0] - L * .7, G.words + L * .62, G.words + R * 2.2));
        if (to[0] - from[0] < L * .55) return null;
        if (P.clear && from[0] < G.pt(P.clear[0], 0)[0] - 1) from[1] = to[1] = G.pt(0, P.clear[1])[1];   // no room beside: pass above instead
        const high = Math.min(from[1], to[1]) - G.S[1], r = Math.min(P.r * G.k, (high - L * .2) / 2, high - L * .66);   // nose and tail stay in the picture as it turns
        if (r < 9 || from[1] - R * 1.5 < G.S[1]) return null;
        blow[0] = clamp(blow[0], G.words + 8, G.S[2] - 8); blow[1] = Math.max(blow[1], G.S[1] + 6);
        const m = Math.max(L * .95, R * 2.8), xs = [from[0], to[0], blow[0]], ys = [from[1], to[1], blow[1], from[1] - 2 * r, to[1] - 2 * r];
        const box = [Math.max(G.words, Math.min(...xs) - m - r), Math.min(...ys) - m, Math.max(...xs) + m + r, Math.max(...ys) + m];
        return { x: from[0], y: from[1], R, L, r, from, to, blow, over: P.over, zone: Math.max(46, R * 2.4), ...(column(G) && { fade: sidesOf(box[0], Math.min(box[2], G.S[2])) }),
          layers: [...(C.dusk ? [{ name: "shade", r: box }] : []), { name: "glow", r: box }] };
      },
      draw({ ctx, at, t, v, look, still, dpr, shy }) {
        const g = ctx.glow, R = at.R, L = at.L, d = v ? -1 : 1, P = path(at, t, d); g.globalCompositeOperation = "source-over";
        const a0 = P.a, b0 = P.b, over = at.over;
        const ctrl = [lerp(at.blow[0], a0[0], .35), Math.min(at.blow[1], a0[1]) - R * over];
        const born = still ? 1 : ramp(t, 0, 1.15), shape = still ? 1 : ramp(t, 3.35, 4.3) * (1 - ramp(t, 8.75, 9.5));
        const gone = still ? 0 : ramp(t, 10.7, 12.0);
        const head = bez(at.blow, ctrl, a0, born), back = bez(b0, [lerp(b0[0], at.blow[0], .5), Math.min(b0[1], at.blow[1]) - R * over], at.blow, gone);
        const bob = Math.sin(t * 2.4) * R * .08;
        const first = t < 6, cx = (first ? head[0] + shy[0] : back[0] + (gone ? 0 : shy[0])), cy = (first ? head[1] + shy[1] : back[1] + (gone ? 0 : shy[1])) + bob;
        const ball = still ? 0 : first ? ramp(t, .55, 1.2) * (1 - ramp(t, 3.05, 3.75)) : ramp(t, 9.15, 9.75) * (1 - ramp(t, 10.75, 11.35));
        const face = still ? 0 : first ? ramp(t, 1.1, 1.4) * (1 - ramp(t, 2.95, 3.25)) : ramp(t, 9.55, 9.85) * (1 - ramp(t, 10.6, 10.9));
        const open = first ? ramp(t, 1.3, 1.65) * blink(t, 2.3) : 1 - ramp(t, 10.15, 10.3);
        const smile = first ? .42 + .5 * ramp(t, 2.3, 2.8) : .95;
        // a little dusk behind, where the sky is bright
        if (ctx.shade) { const k = Math.max(shape, ball * .7), x = shape > .5 ? P.x : cx, y = shape > .5 ? P.y : cy; glow(ctx.shade, C.dusk, x, y, L * .82, L * .5, k * .5); ctx.shade.globalAlpha = 1; }
        const blink2 = blink(t, 7.75);
        if (shape > 0) whale(g, at, P, d, t, shape * C.tone, blink2, dpr);
        const drawFace = ball > .01 ? orb(g, cx, cy, R * (.6 + .4 * (first ? born : 1 - gone * .5)), ball * C.tone, face, open, smile, look) : null;
        // the grains: a breath from the whale, round, the calf, round again, and back to the whale
        g.globalCompositeOperation = C.add ? "lighter" : "source-over";
        for (const p of swarm) {
          const q = p.a < .8 ? Math.sqrt(p.b) * 1.04 : 1 + p.b * p.b * .8, an = p.c * TAU + t * (p.d - .5) * 1.3, tw = .62 + .38 * Math.sin(t * (3 + p.e * 6) + p.d * 30);
          let x, y, a, size = .9 + p.e * R * .062;
          const out = still ? 0 : ramp(t, 10.55 + p.d * .5, 11.35 + p.d * .5);
          // round, somewhere along the breath
          if (t < 6) {
            const lag = still ? 1 : smooth(clamp((t - p.d * .55) / .95)), h = bez(at.blow, ctrl, a0, lag), wide = .15 + .85 * lag * lag;
            x = h[0] + shy[0] * lag + Math.cos(an) * q * R * wide + (1 - lag) * (p.e - .5) * 9; y = h[1] + shy[1] * lag + bob + Math.sin(an) * q * R * wide + (1 - lag) * (p.b - .5) * 9;
            a = ramp(t, p.d * .3, p.d * .3 + .3) * (.55 + .3 * lag);
          } else {
            const h = bez(b0, [lerp(b0[0], at.blow[0], .5), Math.min(b0[1], at.blow[1]) - R * over], at.blow, out), wide = 1 - out * .75;
            x = h[0] + shy[0] * (1 - out) + Math.cos(an) * q * R * wide * (1 + out * (p.e - .3)); y = h[1] + shy[1] * (1 - out) + bob + Math.sin(an) * q * R * wide * (1 + out * (p.e - .3));
            a = .85 * (1 - ramp(out, .6, 1));
          }
          // the calf's share
          const e = still ? 1 : smooth(clamp((ramp(t, 3.05, 4.35) - p.d * .3) / .7)) * (1 - smooth(clamp((ramp(t, 8.75, 9.8) - p.c * .3) / .7)));
          if (e > 0) {
            const f = flesh[p.i], [tx, ty] = put(at, P, d, f[0], f[1], t), swirl = Math.sin(Math.PI * e) * R * (.35 + p.e * .8);
            x = lerp(x, tx, e) + Math.cos(p.c * TAU + e * 4) * swirl * .6; y = lerp(y, ty, e) + Math.sin(p.c * TAU + e * 4) * swirl * .6;
            a = lerp(a, p.d > .62 ? .72 : .3, e); size = lerp(size, .7 + p.e * p.e * L * .019, e);
          }
          grain(g, p.e > .86 ? C.core : p.e > .5 ? C.light : p.e > .22 ? C.mid : C.deep, x, y, size * 1.45, a * tw * C.grain);
        }
        // what it leaves in its wake
        if (!still) for (const p of shed) {
          const born0 = SWIM[0] + .5 + (p.i + p.a) / shed.length * 4.4, age = (t - born0) / (.8 + p.b * .7); if (age <= 0 || age >= 1) continue;
          const Q = path(at, born0, d), [fx, fy] = put(at, Q, d, -.52, (p.c - .5) * .2, born0);
          grain(g, p.c > .5 ? C.light : C.mid, fx + (p.d - .5) * age * L * .16, fy + (p.e - .5) * age * L * .2, 1.2 + p.e * L * .022, (1 - age) * (1 - age) * .9 * C.grain);
        }
        // a last few motes where the breath came from
        if (!still && gone > 0) for (const p of motes) {
          const age = clamp((t - 11.0 - p.a * .6) / .6); if (age <= 0 || age >= 1) continue;
          grain(g, p.c > .5 ? C.light : C.mid, at.blow[0] + (p.b - .5) * R * 2.4 * age, at.blow[1] - age * R * (.3 + p.d) + (p.e - .5) * R, 1 + p.e * R * .06, Math.sin(Math.PI * age) * .7 * C.grain);
        }
        g.globalCompositeOperation = "source-over";
        drawFace?.();
        g.globalAlpha = 1;
        if (at.fade) feather(ctx, at.fade);
      },
    };
  }
  // The round light as a body that can be squashed and turned: glow, grains and face. `loose` lets the grains drift apart.
  function bulb(g, C, bits, x, y, R, a, t, { open = 1, smile = .5, look = [0, 0], face = 1, sx = 1, sy = 1, tilt = 0, loose = 0 } = {}) {
    if (a <= .01) return;
    g.save(); g.translate(x, y); g.rotate(tilt); g.scale(sx, sy); g.globalCompositeOperation = "source-over";
    const whole = a * (1 - loose);
    glow(g, C.deep, 0, 0, R * 2.3, R * 2.3, whole * .42); glow(g, C.mid, 0, 0, R * 1.55, R * 1.55, whole * .7);
    glow(g, C.mid, 0, 0, R * 1.15, R * 1.15, whole * .7); glow(g, C.light, -R * .08, -R * .1, R * .95, R * .95, whole * .36);
    for (const p of bits) {
      const q = (p.a < .8 ? Math.sqrt(p.b) * 1.04 : 1 + p.b * p.b * .7) * (1 + loose * (1 + p.e * 2)), an = p.c * TAU + t * (p.d - .5) * 1.3, tw = .62 + .38 * Math.sin(t * (3 + p.e * 6) + p.d * 30);
      grain(g, p.e > .86 ? C.core : p.e > .45 ? C.light : p.e > .2 ? C.mid : C.deep, Math.cos(an) * q * R, Math.sin(an) * q * R, (.9 + p.e * R * .062) * 1.4, a * tw * .75 * (1 - loose * .7));
    }
    if (face > .01) gaze(g, C.face, 0, 0, R, Math.min(1, face * whole * 1.15), open, smile, look);
    g.restore(); g.globalAlpha = 1;
  }
  const toward = (look, x, y) => [look[0] * .6 + x, look[1] * .6 + y];           // where the act looks, still leaning to the pointer

  // ---- Laya, Solid: the light has seen the whale leap, and tries it too --------------------------------------------------
  const leaper = (() => {
    const DUR = 13.2, bits = grains(330, 401), spray = grains(120, 409), drip = grains(46, 419), wake = grains(60, 421);
    const C = { deep: "182,86,100", mid: "242,146,84", light: "255,200,118", core: "255,240,200", face: { core: "255,236,196", iris: "146,70,74", ink: "44,14,22", glass: "222,106,84" } };
    const PUFF = ["255,206,156", "244,170,128", "206,128,118"];
    // Out of the cloud and back into it: [from, to, start, end, height in radii (0: to the top of the picture)]
    const HOPS = [[0, 1, 2.35, 3.2, 1.5], [1, 2, 3.55, 4.55, 2.7], [2, 0, 6.35, 8.75, 0]], SINK = 1.35;
    // Hidden in the cloud, looking out over it, or in the air. `up` is the height above the cloud line, in radii.
    function body(at, t) {
      for (const [i, j, t0, t1, h] of HOPS) if (t >= t0 && t < t1) {
        const u = (t - t0) / (t1 - t0), leap = !h, w = leap ? u + .055 * Math.sin(u * TAU) : u, high = leap ? at.high : h;
        return { x: lerp(at.pts[i], at.pts[j], w), up: -SINK + (high + SINK) * 4 * w * (1 - w), air: true, leap, u, rise: 1 - 2 * w };
      }
      const peep = (a, b, c, d, h) => ramp(t, a, b) * (1 - ramp(t, c, d)) * h;
      if (t < 2.35) return { x: at.pts[0], up: -SINK + peep(.35, 1.1, 2.0, 2.35, 1.62) };
      if (t < 3.55) return { x: at.pts[1], up: -SINK };
      if (t < 6.35) return { x: at.pts[2], up: -SINK + peep(4.75, 5.15, 5.95, 6.3, 1.55) };
      return { x: at.pts[0], up: -SINK + peep(9.75, 10.35, 12.3, 13.0, 1.66) + (t > 11.2 && t < 12.1 ? Math.abs(Math.sin((t - 11.2) * 10.5)) * .09 : 0) };
    }
    return {
      dur: { show: DUR }, still: 7.4,
      pics: {
        "": { w: 1920, h: 1080, pts: [992, 1062, 1132], line: 428, top: 176, R: 40, unit: [[950, 486], [1475, 441], [1708, 492], [1690, 835], [1135, 958], [967, 822]] },
        "-m": { w: 960, h: 690, pts: [322, 366, 408], line: 246, top: 84, R: 40, unit: [[311, 302], [661, 268], [818, 300], [806, 521], [435, 613], [322, 515]] },
      },
      place(G, P) {
        const R = Math.max(17, P.R * G.k), line = G.pt(0, P.line)[1], pts = P.pts.map(x => Math.min(Math.max(G.pt(x, 0)[0], G.words + R * 2.1), G.S[2] - R * 2.2));
        const top = Math.max(G.pt(0, P.top)[1], G.S[1] + R * 1.9), high = (line - top) / R;
        if (high < 3 || pts[2] - pts[0] < R * 1.2) return null;
        const box = [Math.max(G.words, pts[0] - R * 5), line - R * (high + 3), pts[2] + R * 5, line + R * 3.2];
        return { x: pts[1], y: line - R, R, pts, line, high, zone: Math.max(46, R * 2.4), layers: [{ name: "glow", r: box }] };
      },
      draw({ ctx, at, t, look, shy, still }) {
        const g = ctx.glow, R = at.R, B = still ? { x: at.pts[1], up: at.high, air: true, leap: true, u: .5, rise: 0 } : body(at, t), x = B.x + shy[0], y = at.line - B.up * R + (B.air ? 0 : shy[1] + Math.sin(t * 2.4) * R * .05);
        const out = still ? 1 : ramp(t, 0, .8) * (1 - ramp(t, 12.6, 13.1));
        const cloud = (px, py, r, a, k) => glow(g, PUFF[k], px, py, r, r * .8, a);
        // under the cloud it only shows as a warm place, moving
        const under = clamp(-B.up - .2) * out; glow(g, C.mid, x, at.line + R * .35, R * 2.1, R * .95, under * .5); glow(g, C.light, x, at.line + R * .3, R * 1.1, R * .55, under * .45);
        // the pull of cloud behind the leap
        if (!still) for (const p of wake) {
          const b0 = 6.75 + p.a * 1.2, age = (t - b0) / (.7 + p.b * .8); if (age <= 0 || age >= 1) continue;
          const Q = body(at, b0); cloud(Q.x + (p.c - .5) * R * 1.3, at.line - Q.up * R + R * .9 + age * age * R * 2.2 + (p.d - .5) * R * .5, R * (.16 + .4 * p.e) * (1 + age), Math.sin(Math.PI * Math.sqrt(age)) * .34, p.i % 3);
        }
        let tilt = 0, sx = 1, sy = 1, open = 1, smile = .5, see = look, spread = 0;
        if (B.leap) {                                                             // it leans back as the whale does, floats at the top, and lands on its back
          spread = ramp(B.u, .16, .4) * (1 - ramp(B.u, .84, .96)); tilt = lerp(.34, -.5, smooth(B.u)); const fast = Math.abs(B.rise); sy = 1 + .16 * fast * fast; sx = 1 / sy;
          open = 1 - ramp(B.u, .4, .45) * (1 - ramp(B.u, .62, .67)); smile = B.u < .67 ? .55 + .45 * ramp(B.u, .3, .45) : .05; see = toward(look, -.35, B.u < .5 ? -.7 : .8);
          if (B.u > .67) open = 1.08;
        } else if (B.air) { const f = Math.abs(B.rise); sy = 1 + .12 * f * f; sx = 1 / sy; tilt = .16 * B.rise; smile = .75; see = toward(look, .5, B.rise > 0 ? -.6 : .7); }
        else if (t < 2.35) { smile = .45; open = ramp(t, .8, 1.1) * blink(t, 1.55); see = toward(look, .8, -.75); sy = 1 - .16 * ramp(t, 1.95, 2.3); }
        else if (t < 6.35) { smile = .05; open = .72 * blink(t, 5.35); see = toward(look, -.45, -.85); }                        // now in earnest
        else {                                                                  // it comes up dazed, blinks the cloud out of its eyes, and laughs
          const laugh = ramp(t, 11.1, 11.3); open = blink(t, 10.45) * blink(t, 10.72) * blink(t, 10.99) * (1 - laugh); smile = lerp(.3, 1, ramp(t, 10.9, 11.3)); see = toward(look, .75 * ramp(t, 10.6, 10.8), -.65 * ramp(t, 10.6, 10.8)); tilt = .1 * Math.sin(t * 10.5) * laugh * (1 - ramp(t, 12.0, 12.2));
        }
        if (spread > .01) {                                                       // two long fins and a fluke, for as long as it dares
          const flap = Math.sin(t * 5.2) * .16;
          g.save(); g.translate(x, y); g.rotate(tilt); g.scale(sx, sy);
          const shape = p => {
            const f = p.createRadialGradient(0, 0, R * .5, 0, 0, R * 2.7); f.addColorStop(0, `rgba(${C.mid},.95)`); f.addColorStop(.5, `rgba(${C.light},.85)`); f.addColorStop(1, `rgba(${C.core},.6)`); p.fillStyle = f; const w = spread;
            for (const s of [-1, 1]) {
              const tx = s * R * (.8 + 1.75 * w), ty = -R * (.2 + .45 * w) + R * flap * 1.4;
              p.beginPath(); p.moveTo(s * R * .6, -R * .3); p.bezierCurveTo(s * R * (.9 + .3 * w), -R * (.3 + .5 * w), s * R * (.9 + 1.1 * w), -R * (.3 + .62 * w) + R * flap * .6, tx, ty);
              p.bezierCurveTo(s * R * (.9 + 1.2 * w), -R * .28 * w + R * flap, s * R * (.9 + .6 * w), R * .2, s * R * .6, R * .5); p.fill();
              p.beginPath(); p.moveTo(0, R * 1.5); p.bezierCurveTo(s * R * .3, R * 1.5, s * R * .8 * w, R * (1.62 - flap * .6), s * R * 1.02 * w, R * (2.14 - flap)); p.bezierCurveTo(s * R * .72 * w, R * (1.96 - flap * .7), s * R * .3, R * 1.92, 0, R * 1.78); p.fill();
            }
            p.beginPath(); p.moveTo(-R * .62, R * .6); p.bezierCurveTo(-R * .3, R * 1.0, -R * .12, R * 1.2, -R * .1, R * 1.75); p.lineTo(R * .1, R * 1.75); p.bezierCurveTo(R * .12, R * 1.2, R * .3, R * 1.0, R * .62, R * .6); p.fill();
          };
          soft(g, -R * 3, -R * 2.4, R * 6, R * 5.4, .22, spread * out * .8, shape); soft(g, -R * 3, -R * 2.4, R * 6, R * 5.4, .8, spread * out * .55, shape, .34);
          for (const p of bits) if (p.i % 2) { const s = p.i % 4 > 1 ? 1 : -1, u = p.a; if (p.c < .74) grain(g, p.e > .5 ? C.core : C.light, s * R * (.8 + 1.7 * u * spread), R * (-.12 - .5 * u * spread + flap * 1.4 * u + (p.b - .5) * .55 * (1 - u * .8)), .8 + p.e * R * .055, spread * .75); else grain(g, C.core, s * R * u * spread, R * (1.64 + .42 * u * u - flap * u + (p.b - .5) * .3 * (1 - u)), .8 + p.e * R * .05, spread * .75); }
          g.restore();
        }
        bulb(g, C, bits, x, y, R, out * .95, t, { open, smile, look: see, sx, sy, tilt });
        // the cloud closes over whatever is below its uneven edge
        if (B.up < 2.4 && !still) {
          g.globalCompositeOperation = "destination-out"; const l = at.line, w = R * 3.4;
          for (let i = -5; i <= 5; i++) glow(g, "0,0,0", x + i * R * .62, l + R * (.62 + .16 * Math.sin(i * 2.7 + x * .02)), R * .72, R * .72, .95);
          const f = g.createLinearGradient(0, l + R * .25, 0, l + R * .8); f.addColorStop(0, "rgba(0,0,0,0)"); f.addColorStop(1, "#000"); g.globalAlpha = 1; g.fillStyle = f; g.fillRect(x - w, l + R * .25, w * 2, R * 4);
          g.globalCompositeOperation = "source-over";
          glow(g, C.mid, x, l + R * .5, R * 2, R * .8, under * .42);
          const near = out * clamp(1.6 - Math.abs(B.up + .3)); for (let i = -3; i <= 3; i++) cloud(x + i * R * .5, l + R * (.42 + .13 * Math.sin(i * 2.3 + 1)), R * (.5 + .12 * Math.cos(i * 1.7)), near * .3, (i + 6) % 3);
        }
        // every way out and in throws cloud about, the last one most of all
        if (!still) for (const [i, j, t0, t1, h] of HOPS) for (const [when, px, big] of [[t0 + (t1 - t0) * (h ? .22 : .1), at.pts[i], h ? .5 : 1], [t1 - (t1 - t0) * (h ? .2 : .1), at.pts[j], h ? .62 : 1.75]]) {
          if (t < when || t > when + 2.2) continue;
          for (const p of spray) {
            if (p.i > 46 * big + 20) break;
            const age = (t - when) / (.7 + p.b * .75 * big); if (age >= 1) continue;
            const s = p.c * 2 - 1, reach = R * (big < 1 ? 1.1 : 1.75 * 1.7) * (h || big < 1 ? 1 : big < 1.5 ? .6 : 1), px1 = px + s * reach * (1.5 * Math.sqrt(age)) , py = at.line + R * .3 - (Math.sin(Math.PI * Math.min(1, age * 1.12)) * (1 - s * s * .6) * (.4 + p.d) * reach * 1.15);
            { const r = R * (.42 + .6 * p.e) * (.6 + age) * (.7 + .3 * big), a = Math.sin(Math.PI * Math.pow(age, .5)); const k = big < 1 ? .55 : 1; cloud(px1, py + r * .25, r, a * .26 * k, 2); cloud(px1, py, r * .85, a * .3 * k, p.i % 2); }
            if (p.i % 3 === 0) grain(g, C.core, px1 + (p.a - .5) * R, py - R * .2, 1 + p.e * R * .05, (1 - age) * .7);
          }
        }
        // a tuft left on its head, until the laugh shakes it off
        if (t > 9.75 && !still) {
          const off = ramp(t, 11.25, 11.9), a = 1.25 * ramp(t, 9.8, 10.2) * (1 - off), hx = x + off * R * 1.1, hy = y - R * 1.02 + off * off * R * 1.2;
          for (let i = -2; i <= 2; i++) cloud(hx + i * R * .27, hy - R * (.1 - .05 * i * i) , R * (.38 - .05 * Math.abs(i)), a * .75, i & 1 ? 1 : 0);
          for (const p of drip) { const age = (t - 11.25 - p.a * .6) / .8; if (age > 0 && age < 1) grain(g, PUFF[p.i % 3], x + (p.b * 2 - 1) * R * (.6 + age), y - R * (.9 - p.c * .4) + age * age * R * 1.4, 1 + p.e * R * .08, (1 - age) * .8); }
        }
        g.globalAlpha = 1;
      },
    };
  })();

  // ---- Laya, Outsiders: down from the lamp, a print on the wall, itself again in the water ---------------------------------
  const outsider = (() => {
    const DUR = 13.6, T = { stamp: 3.25, slide: 5.0, wet: 7.5, through: 8.35, rest: 9.7, rise: 11.8 };
    const bits = grains(300, 431), ink = grains(44, 433), bubbles = grains(40, 439), foam = grains(60, 443);
    const C = { deep: "196,100,40", mid: "240,158,72", light: "255,206,128", core: "255,240,204", face: { core: "255,236,198", iris: "134,76,36", ink: "38,18,8", glass: "210,120,44" } };
    const WET = { deep: "18,104,122", mid: "96,186,176", light: "214,232,178", core: "255,248,214", face: { core: "255,244,208", iris: "60,104,104", ink: "10,30,38", glass: "72,168,160" } };
    const PAPER = "246,208,138", INK = "24,14,10", RED = "206,28,24";
    const TOOTH = (() => { const r = seeded(449); return Array.from({ length: 16 }, () => [r(), r(), r()]); })();
    // Along the wall: the lamp's own patch, over the printed whale's head, then down its long fin.
    function slide(at, u) {
      const q = at.way, n = q.length - 1, f = clamp(u) * n, i = Math.min(n - 1, Math.floor(f)), w = f - i, p = j => q[clamp(j, 0, n)];
      return [0, 1].map(k => { const a = p(i - 1)[k], b = p(i)[k], c = p(i + 1)[k], d = p(i + 2)[k]; return b + .5 * w * (c - a + w * (2 * a - 5 * b + 4 * c - d + w * (3 * (b - c) + d - a))); });
    }
    // The light as a block print: paper, black cuts, and a red plate that never quite lines up.
    function print(g, x, y, R, a, step, tilt, open, look, sq) {
      if (a <= .01) return;
      const jog = TOOTH[step % 16];
      soft(g, x - R * 1.9, y - R * 1.9, R * 3.8, R * 3.8, 1.5, a, p => {
        p.translate(x, y); p.rotate(tilt + (jog[0] - .5) * .05); p.scale(sq, 2 - sq);
        const disc = (r, dx, dy) => { p.beginPath(); for (let i = 0; i < 26; i++) { const an = i / 26 * TAU, q = r * (1 + (TOOTH[(i + step) % 16][1] - .5) * .035); p.lineTo(dx + Math.cos(an) * q, dy + Math.sin(an) * q); } p.closePath(); p.fill(); };
        p.fillStyle = `rgb(${RED})`; disc(R * 1.03, R * (.1 + jog[1] * .04), R * (.07 + jog[2] * .04));
        for (let i = 0; i < 16; i++) {                                              // rays, cut with one stroke each
          const an = i / 16 * TAU + .1, [u, v] = TOOTH[i], r1 = R * (1.34 + u * .26), w = .05 + v * .035; p.fillStyle = `rgb(${i % 4 ? PAPER : RED})`;
          p.beginPath(); p.moveTo(Math.cos(an - w) * R * 1.15, Math.sin(an - w) * R * 1.15); p.lineTo(Math.cos(an) * r1, Math.sin(an) * r1); p.lineTo(Math.cos(an + w) * R * 1.15, Math.sin(an + w) * R * 1.15); p.fill();
        }
        p.fillStyle = `rgb(${INK})`; disc(R * 1.05, 0, 0); p.fillStyle = `rgb(${PAPER})`; disc(R * .97, 0, 0);
        p.strokeStyle = p.fillStyle = `rgb(${INK})`;
        for (let k = 0; k < 4; k++) for (let j = 0; j < 7; j++) { const an = .28 + j * .2 + k * .07, r = R * (.9 - k * .1); p.lineWidth = R * (.045 - k * .007); p.beginPath(); p.arc(0, 0, r, an, an + .13 - k * .015); p.stroke(); }
        for (const s of [-1, 1]) {
          const ex = s * R * .36 + look[0] * R * .08, ey = -R * .02 + look[1] * R * .07;
          p.lineWidth = R * .085; p.beginPath(); p.moveTo(ex - s * R * .2, -R * .5); p.lineTo(ex + s * R * .02, -R * .6); p.lineTo(ex + s * R * .23, -R * .47); p.stroke();
          if (open) {
            p.beginPath(); p.ellipse(ex, ey, R * .18, R * .3, 0, 0, TAU); p.fill(); p.fillStyle = `rgb(${PAPER})`;
            p.beginPath(); p.moveTo(ex - R * .11, ey - R * .02); p.lineTo(ex - R * .03, ey - R * .22); p.lineTo(ex + R * .03, ey - R * .03); p.fill(); p.fillRect(ex + R * .04, ey + R * .1, R * .06, R * .05); p.fillStyle = `rgb(${INK})`;
          } else { p.lineWidth = R * .1; p.beginPath(); p.moveTo(ex - R * .19, ey + R * .07); p.lineTo(ex, ey - R * .1); p.lineTo(ex + R * .19, ey + R * .07); p.stroke(); }
        }
      }, .42);
    }
    return {
      dur: { show: DUR }, still: 3.0,
      pics: {
        "": { w: 1920, h: 1080, lamp: [1094, 306], way: [[1086, 364], [1172, 384], [1244, 444], [1222, 560], [1194, 694]], line: 714, rest: [1058, 776], R: 38, unit: [[1326, 388], [1868, 388], [1868, 690], [1326, 690]] },
        "-m": { w: 960, h: 690, lamp: [407, 176], way: [[404, 214], [458, 226], [506, 268], [488, 352], [470, 440]], line: 451, rest: [396, 497], R: 42, unit: [[562, 233], [925, 233], [925, 435], [562, 435]] },
      },
      place(G, P) {
        const R = Math.max(17, P.R * G.k), at = p => { const q = G.pt(p[0], p[1]); q[0] = Math.max(q[0], G.words + R * 2.1); return q; };
        const lamp = at(P.lamp), way = P.way.map(at), rest = at(P.rest), line = G.pt(0, P.line)[1];
        if (lamp[1] - R < G.S[1] || rest[1] + R > G.S[3] || way[2][0] - way[0][0] < R * 1.2) return null;
        const xs = [lamp, rest, ...way].map(q => q[0]), box = [Math.max(G.words, Math.min(...xs) - R * 4), lamp[1] - R * 3, Math.max(...xs) + R * 5, rest[1] + R * 4];
        return { x: way[0][0], y: way[0][1], R, lamp, way, rest, line, zone: Math.max(46, R * 2.4), layers: [{ name: "glow", r: box }] };
      },
      draw({ ctx, at, t, look, shy, still }) {
        const g = ctx.glow, R = at.R, [sx0, sy0] = at.way[0], L = at.line;
        // from the lamp's mouth it swells, lets go, and hangs in its light
        if (t < T.stamp + .1) {
          const born = ramp(t, 0, .9), fall = ramp(t, .7, 1.35), press = still ? 0 : ramp(t, 2.95, T.stamp);
          const x = lerp(at.lamp[0], sx0, fall) + shy[0] * (1 - press), y = lerp(at.lamp[1], sy0, fall) + shy[1] * (1 - press) + Math.sin(t * 2.4) * R * .06 * fall - Math.sin(Math.PI * ramp(t, 2.55, 3.05)) * R * .28;
          glow(g, C.light, at.lamp[0], at.lamp[1], R * 1.3, R * .8, born * (1 - fall) * .7);
          const see = t < 1.9 ? toward(look, .1, .75) : t < 2.6 ? toward(look, .7, .35) : look;                     // it studies the whale on the wall
          bulb(g, C, bits, x, y, R * (.35 + .65 * Math.max(fall, born * .4)) * (1 + .1 * press), born * (1 - ramp(t, T.stamp, T.stamp + .1)), t, { open: ramp(t, 1.15, 1.45) * blink(t, 2.05), smile: .5 + .4 * ramp(t, 2.4, 2.7), look: see, face: ramp(t, .95, 1.25), sy: 1 + .22 * Math.sin(Math.PI * fall), sx: 1 - .1 * Math.sin(Math.PI * fall) });
        }
        if (still) return;
        const frame = Math.floor(t * 9), ts = frame / 9;                               // a print moves in steps, as if cut anew each time
        const under = ramp(t, T.wet, T.through), dive = lerp(at.way[at.way.length - 1][1], L + R * 1.8, under), tip = at.way[at.way.length - 1][0];
        if (t >= T.stamp && t < T.through) {
          const u = clamp((ts - T.slide) / (T.wet - T.slide)), e = u < .3 ? u * u / .3 * .75 : lerp(.225, 1, (u - .3) / .7), [px, py] = t < T.wet ? slide(at, e) : [tip, dive];
          const hit = clamp((t - T.stamp) / .28), sq = 1 + .16 * (1 - hit) * Math.cos(hit * 9), turn = u > 0 && u < 1 ? Math.sin(ts * 5) * .16 : 0;
          const see = t < 4.0 ? [0, 0] : t < 4.35 ? [-1, .3] : t < 4.8 ? [1, .4] : [.2, 1], open = !(ts > 3.9 && ts < 4.05 || ts > 6.1 && ts < 6.7);
          g.save(); g.beginPath(); g.rect(px - R * 4, 0, R * 8, L); g.clip();
          glow(g, C.deep, px, py, R * 2.2, R * 2.2, .34); print(g, px, py, R * .96, 1, frame, turn, open, see, sq); g.restore();
        }
        // ink thrown out where it struck the wall
        for (const p of ink) { const age = (t - T.stamp) / (.5 + p.b * .5); if (age <= 0 || age >= 1) continue; const an = p.a * TAU, r = R * (1 + 1.5 * Math.sqrt(age) * (.4 + p.c)); g.globalAlpha = (1 - age) * .9; g.fillStyle = `rgb(${p.i % 3 ? PAPER : RED})`; const s = R * (.03 + .07 * p.d); g.fillRect(sx0 + Math.cos(an) * r, sy0 + Math.sin(an) * r + age * age * R * .6, s * 1.6, s); }
        // through the surface: flat above it, alive below it
        if (t >= T.wet) {
          const go = ramp(t, T.through, T.rest), up = ramp(t, T.rise, DUR - .5), sway = Math.sin(t * 1.5) * R * .1 * go;
          const x = lerp(tip, at.rest[0], go) + sway + shy[0] * go, y = lerp(dive, at.rest[1], go) + Math.sin(Math.PI * go) * R * .5 + Math.sin(t * 1.9) * R * .07 * go + shy[1] * go - up * (at.rest[1] - L + R * .4);
          const life = 1 - ramp(t, DUR - .95, DUR - .1), glad = ramp(t, 11.0, 11.2);
          g.save(); g.beginPath(); g.rect(x - R * 6, L, R * 12, R * 9); g.clip();
          glow(g, WET.deep, x, y, R * 3.4, R * 2.8, .6 * life);
          bulb(g, WET, bits, x, y, R, .96 * life, t, { open: blink(t, 8.75) * blink(t, 10.2) * (1 - glad), smile: .5 + .5 * ramp(t, 10.5, 11.1), look: t < T.rest ? toward(look, -.6 * go, .3) : toward(look, .45, .85), tilt: -.24 * Math.sin(Math.PI * go) + Math.sin(t * 1.7) * .04 * go, sx: 1 + .035 * Math.sin(t * 3.1), sy: 1 - .035 * Math.sin(t * 3.1), loose: up * .55, face: 1 - ramp(t, DUR - 1.2, DUR - .8) });
          g.lineWidth = Math.max(.7, R * .035);
          for (const p of bubbles) {
            const b0 = T.wet + .25 + p.a * 5.0, age = (t - b0) / (.9 + p.b * .8); if (age <= 0 || age >= 1) continue;
            const go0 = ramp(b0, T.through, T.rest), bx = lerp(tip, at.rest[0], go0) + (p.c - .5) * R * 2 + Math.sin(age * 9 + p.d * 9) * R * .1, by = lerp(L + R * 1.6, at.rest[1], go0) + R * .7 - age * R * 2.6, r = R * (.05 + .11 * p.e);
            g.globalAlpha = Math.sin(Math.PI * age) * .75; g.strokeStyle = `rgb(${WET.light})`; g.beginPath(); g.arc(bx, by, r, 0, TAU); g.stroke(); grain(g, WET.core, bx - r * .35, by - r * .4, Math.max(1, r * .55), Math.sin(Math.PI * age) * .9);
          }
          g.restore();
        }
        // rings on the water, going in and going home; then the lamp is a little brighter
        for (const [when, rx] of [[T.wet, tip], [T.wet + .45, tip], [DUR - 1.5, at.rest[0]], [DUR - 1.15, at.rest[0]]]) {
          const age = (t - when) / 1.5; if (age <= 0 || age >= 1) continue;
          for (const s of [-1, 1]) for (const p of foam) { const r = R * (.5 + 3.4 * Math.sqrt(age)), an = p.a * Math.PI; grain(g, p.e > .5 ? C.core : C.light, rx + s * Math.cos(an * .5) * r, L + Math.sin(an) * R * .16 * (1 + age) + (p.b - .5) * 2, 1 + p.e * R * .05, (1 - age) * .6); }
          glow(g, C.light, rx, L + R * .05, R * (1 + 3 * age), R * .3, (1 - age) * .55);
        }
        const home = Math.sin(Math.PI * ramp(t, DUR - .9, DUR)); glow(g, C.light, at.lamp[0], at.lamp[1] + R * .4, R * 2.6, R * 1.7, home * .5); glow(g, C.core, at.lamp[0], at.lamp[1], R * .9, R * .5, home * .7);
        g.globalAlpha = 1;
      },
    };
  })();

  // ---- Samya, Precision: the cold draws it out into six even arms, and the low sun lets it go -----------------------------
  const flake = (() => {
    const DUR = 13.6, T = { cold: 2.7, arms: 3.5, each: .42, turn: 6.5, sun: 8.7, thaw: 9.6 };
    const bits = grains(330, 457), rime = grains(150, 461), ray = grains(90, 463), drops = grains(36, 467);
    const WARM = { deep: "174,88,22", mid: "236,152,60", light: "255,200,116", core: "255,238,204", face: { core: "255,236,200", iris: "134,72,30", ink: "38,16,6", glass: "214,112,40" } };
    const COLD = { deep: "70,112,176", mid: "146,186,236", light: "208,228,255", core: "250,253,255", face: { core: "236,246,255", iris: "72,108,152", ink: "16,30,50", glass: "118,172,226" } };
    const TWIGS = [[.4, .5], [.62, .4], [.82, .22]];                           // where on the arm, how long
    const settle = u => { const w = clamp(u); return w >= 1 ? 1 : 1 - Math.pow(1 - w, 3) * Math.cos(w * 7); };
    return {
      dur: { show: DUR }, still: 1.8,
      pics: {
        "": { w: 1920, h: 1080, at: [1338, 276], sun: [1726, 372], R: 42, unit: [[1000, 416], [1045, 405], [1605, 405], [1672, 412], [1670, 712], [1575, 756], [1000, 748]] },
        "-m": { w: 960, h: 690, at: [478, 196], sun: [806, 284], R: 44, unit: [[202, 314], [245, 307], [718, 307], [757, 313], [755, 558], [672, 596], [202, 590]] },
      },
      place(G, P) {
        const R = Math.max(16, P.R * G.k), reach = R * 2.65, mid = G.pt(P.at[0], P.at[1]), sun = G.pt(P.sun[0], P.sun[1]);
        mid[0] = clamp(mid[0], G.words + reach + 6, G.S[2] - reach - 6); mid[1] = Math.max(mid[1], G.S[1] + reach);
        if (G.S[2] - G.words < reach * 2.4 || mid[1] + R * 1.2 > G.pt(0, P.unit[1][1])[1]) return null;
        const box = [Math.max(G.words, mid[0] - R * 6), mid[1] - R * 5, Math.max(sun[0], mid[0]) + R * 5, Math.max(sun[1], mid[1]) + R * 5];
        return { x: mid[0], y: mid[1], R, sun, floor: G.pt(0, P.unit[1][1])[1], zone: Math.max(46, R * 2.4), layers: [{ name: "shade", r: box }, { name: "glow", r: box }] };
      },
      draw({ ctx, at, t, look, shy, still }) {
        const g = ctx.glow, dim = ctx.shade, R = at.R, born = still ? 1 : ramp(t, 0, 1.1), gone = still ? 0 : ramp(t, 12.3, DUR - .1);
        const cold = still ? 0 : ramp(t, T.cold, T.arms + .5) * (1 - ramp(t, T.sun + .3, T.thaw + .6)), shiver = still ? 0 : ramp(t, T.cold - .1, T.cold + .15) * (1 - ramp(t, T.arms - .1, T.arms + .2));
        const x = lerp(at.x + shy[0] * (1 - cold), at.sun[0], gone * gone) + Math.sin(t * 46) * R * .035 * shiver, y = lerp(at.y + shy[1] * (1 - cold), at.sun[1], gone * gone) + Math.sin(t * 2.4) * R * .07 * (1 - cold) - Math.sin(Math.PI * gone) * R * .8, size = 1 - gone * .72;
        const whole = born * (1 - ramp(gone, .8, 1)), sunny = still ? 0 : ramp(t, T.sun, T.thaw) * (1 - ramp(t, 11.3, 12.2));
        glow(dim, "0,0,0", x, y, R * 3.6 * size, R * 3.2 * size, whole * (.3 + .32 * cold)); glow(dim, "0,0,0", x, y, R * 2, R * 2, whole * .3 * cold); dim.globalAlpha = 1;
        // the ray: it leaves the sun and finds the flake
        if (sunny > .01) {
          const reach = ramp(t, T.sun, T.sun + .7), dx = x - at.sun[0], dy = y - at.sun[1], d = Math.hypot(dx, dy) || 1, nx = -dy / d, ny = dx / d;
          const f = g.createLinearGradient(at.sun[0], at.sun[1], x, y); f.addColorStop(0, "rgba(255,226,160,.85)"); f.addColorStop(clamp(reach, .02, .98), "rgba(255,206,128,.45)"); f.addColorStop(1, reach >= 1 ? "rgba(255,206,128,.4)" : "rgba(255,206,128,0)");
          soft(g, Math.min(x, at.sun[0]) - R * 2, Math.min(y, at.sun[1]) - R * 2, Math.abs(dx) + R * 4, Math.abs(dy) + R * 4, .16, sunny * .85, p => {      // a few uneven shafts, like the scene's own
            p.fillStyle = f; for (const [a, b, k] of [[-1.25, -.75, .5], [-.8, -.1, .8], [-.35, .5, 1], [.3, .8, .7], [.95, 1.2, .4]]) { p.globalAlpha = k * (.6 + .12 * Math.sin(t * 1.3 + a * 5)); p.beginPath(); p.moveTo(at.sun[0], at.sun[1]); p.lineTo(x + nx * R * a, y + ny * R * a); p.lineTo(x + nx * R * b, y + ny * R * b); p.fill(); }
          });
          for (const p of ray) { const u = (p.a + t * (.12 + p.b * .16)) % 1; if (u > reach) continue; grain(g, p.e > .6 ? WARM.core : WARM.light, at.sun[0] + dx * u + nx * (p.c - .5) * R * 2.4 * u, at.sun[1] + dy * u + ny * (p.c - .5) * R * 2.4 * u, .8 + p.e * R * .045, sunny * Math.sin(Math.PI * u) * .8); }
          glow(g, WARM.core, at.sun[0], at.sun[1], R * 1.3, R * 1.3, sunny * .5);
        }
        // the arms, one after the other, each like the last; then two sixths of a turn, by the clock
        const turn = still ? 0 : (settle((t - T.turn) / .8) + settle((t - T.turn - 1.05) / .8)) * Math.PI / 3, spark = (t - T.turn + .45) / .75, inner = R * .98;
        let growing = -1;
        if (!still) for (let k = 0; k < 6; k++) {
          const grow = smooth(clamp((t - T.arms - k * T.each) / (T.each * 1.25))); if (grow > 0 && grow < .8) growing = k;
          const an = -Math.PI / 2 + k * Math.PI / 3 + turn, facing = Math.cos(an - Math.atan2(at.sun[1] - at.y, at.sun[0] - at.x));     // the side nearest the sun warms and melts first
          const gold = ramp(t, T.sun + .5 - facing * .3, T.thaw + .2 - facing * .35), melt = ramp(t, T.thaw + .35 - facing * .35, T.thaw + 1.5 - facing * .4), len = R * 1.5 * grow * (1 - melt);
          if (len < 1) continue;
          const ux = Math.cos(an), uy = Math.sin(an), pt = (r, s = 0) => [x + ux * (inner + r) - uy * s, y + uy * (inner + r) + ux * s], a = 1 - melt * .6, full = R * 1.5;
          const lines = [[pt(-R * .12), pt(len)]];
          for (const [w, h] of TWIGS) { const own = clamp((len / full - w) / .18); if (own > 0) for (const s of [-1, 1]) lines.push([pt(full * w), pt(full * w + full * h * own * .5, s * full * h * own * .866)]); }
          const tip = clamp((len / full - .9) * 10);
          g.lineCap = "round"; g.lineJoin = "round";
          for (const [rgb, w, al] of [["96,150,226", .26, .22], ["150,196,250", .12, .5], ["250,253,255", .05, 1]]) for (const [tone, part] of [[rgb, 1 - gold], [w > .2 ? "214,112,30" : w > .1 ? "255,190,96" : "255,244,214", gold]]) {
            if (part < .02) continue; g.globalAlpha = al * a * part; g.strokeStyle = `rgb(${tone})`; g.lineWidth = Math.max(w > .1 ? 1.6 : .9, R * w);
            g.beginPath(); for (const [p, q] of lines) { g.moveTo(...p); g.lineTo(...q); }
            if (tip > 0) { const c = full, r = R * .13 * tip; g.moveTo(...pt(c - r)); g.lineTo(...pt(c, r * .7)); g.lineTo(...pt(c + r, 0)); g.lineTo(...pt(c, -r * .7)); g.closePath(); }
            g.stroke();
          }
          if (grow < 1) glow(g, COLD.core, ...pt(len), R * .3, R * .3, .9);                                        // where the frost is just now
          const s = 1 - Math.abs(spark * 7 - k - .5) * 1.1; if (s > 0) { const q = pt(full + R * .05); glow(g, COLD.core, ...q, R * .5, R * .07, s); glow(g, COLD.core, ...q, R * .07, R * .5, s); glow(g, COLD.core, ...q, R * .25, R * .25, s * .8); }
          // what melts falls as drops
          if (melt > .05) for (const p of drops) { if (p.i % 6 !== k) continue; const age = (t - (T.thaw + .5 - facing * .35 + p.a * .9)) / (.65 + p.b * .3); if (age <= 0 || age >= 1) continue; const q = pt(full * (.2 + p.c * .7) * (1 - p.a * .7), (p.d - .5) * R * .5), py = q[1] + age * age * R * 3; if (py < at.floor) { glow(g, WARM.light, q[0], py, R * .055 + 1, R * (.1 + .12 * age) + 1, 1 - age * .5); } }
        }
        // the light itself, with frost over it while it is held
        const dread = shiver, follow = growing >= 0 ? [Math.cos(-Math.PI / 2 + growing * Math.PI / 3) * .95, Math.sin(-Math.PI / 2 + growing * Math.PI / 3) * .95] : null;
        const bliss = still ? 0 : ramp(t, T.thaw - .1, T.thaw + .15) * (1 - ramp(t, 10.95, 11.15)), last = ramp(t, 12.15, 12.3);
        const see = follow ? toward(look, ...follow) : t > T.sun && t < 11 ? toward(look, .75, .3) : t > 11.3 ? toward(look, .75, .25) : dread > .3 ? [0, -.5] : look;
        const mood = still ? .9 : dread > .01 ? lerp(.7, 0, dread) : t < T.arms ? .45 + .4 * ramp(t, 1.6, 2.1) : t < T.turn - .5 ? .35 : .85, wide = 1 + .06 * bliss * Math.sin(t * 4);
        const O = { open: ramp(t, .9, 1.2) * blink(t, 1.9) * blink(t, 6.2) * (1 - bliss) * (1 - last) * (1 - .3 * dread), smile: mood, look: see, face: still ? 1 : ramp(t, .7, 1.0) * (1 - ramp(gone, .45, .75)), sx: wide, sy: 2 - wide, loose: gone * .35 };
        if (still) O.open = 1;
        glow(g, WARM.light, x, y, R * 2.1 * size, R * 2.1 * size, whole * .5 * (1 - cold)); glow(g, WARM.core, x, y, R * 1.3 * size, R * 1.3 * size, whole * .5 * (1 - cold));
        bulb(g, WARM, bits, x, y, R * (.5 + .5 * born) * size, whole, t, O);
        if (cold > .01) {
          bulb(g, COLD, bits, x, y, R, cold * .97, t * .12, O);
          g.lineJoin = "round";                                                 // a thin six-sided plate round the face
          for (const [w, al, rgb] of [[.13, .35, "150,196,250"], [.045, .95, "250,253,255"]]) { g.globalAlpha = al * cold; g.strokeStyle = `rgb(${rgb})`; g.lineWidth = Math.max(.9, R * w); g.beginPath(); for (let k = 0; k < 6; k++) { const an = turn + (k + .5) * Math.PI / 3; g.lineTo(x + Math.cos(an) * R * 1.1, y + Math.sin(an) * R * 1.1); } g.closePath(); g.stroke(); }
          for (const p of rime) { const an = p.a * TAU, r = R * (1.05 + p.b * p.b * 1.5), tw = Math.max(0, Math.sin(t * (1.5 + p.c * 3) + p.d * 30)); grain(g, p.e > .5 ? COLD.core : COLD.light, x + Math.cos(an) * r, y + Math.sin(an) * r + ((t * .1 + p.d) % 1 - .5) * R * .5, .7 + p.e * R * .035, cold * tw * .8); }
        }
        g.globalAlpha = 1;
      },
    };
  })();

  // The three scenes: a blue whale asleep in a night sky, a pale one leaping out of clouds at dusk, a printed one on a wall.
  const laya = (() => {
    const tube = calf({
      add: true, dusk: "86,100,148", tone: .86, grain: .55, lay: [.62, .6, .2],
      deep: "52,104,206", mid: "98,164,250", light: "170,214,255", core: "226,242,255", ink: "10,30,72", face: { core: "226,242,255", iris: "44,84,160", ink: "8,18,48", glass: "62,128,224" },
      skin: [[0, "92,142,214"], [.34, "58,108,196"], [.62, "84,150,236"], [1, "164,216,255"]],
      pics: {
        "": { w: 1920, h: 1080, blow: [1660, 84], from: [1225, 345], to: [1590, 338], r: 48, R: 44, L: 182, over: 2.2, unit: [[930, 484], [985, 470], [1400, 433], [1660, 488], [1728, 490], [1712, 832], [1130, 962], [1082, 950], [935, 830]] },
        "-m": { w: 960, h: 690, blow: [830, 45], from: [478, 188], to: [770, 184], r: 30, R: 36, L: 140, over: 1.4, unit: [[297, 294], [333, 286], [615, 263], [800, 296], [831, 300], [822, 520], [432, 610], [398, 600], [297, 520]] },
      },
    });
    tube.key = "laya:tube"; leaper.key = "laya:solid"; outsider.key = "laya:outsiders";                    // each scene keeps its own time
    return { version: src => /laya-outsiders\//.test(src) ? outsider : /laya-solid\//.test(src) ? leaper : tube };
  })();

  // ---- Usma: somebody waits under an umbrella, in the rain below the lantern ------------------------------------------
  const usma = (() => {
    const swarm = grains(1250, 149), rain = grains(26, 151), flung = grains(48, 157), motes = grains(30, 163), glint = grains(340, 167);
    const HONEY = "255,188,104", LAMP = "255,226,170", RUST = "196,100,44", FACE = { core: "255,234,192", iris: "136,76,36", ink: "40,18,8", glass: "212,116,40" };
    const DUR = 12.8, T = { gather: 3.0, up: 4.7, reach: 6.3, spin: 8.6, go: 10.3 };
    const bump = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));
    // In units of their height: forward is +x, up is +y from the ground. Capsules [ax, ay, bx, by, r0, r1, far].
    function pose(t) {
      const up = bump(t, T.up, T.up + .55, 5.95, T.reach + .1), reach = bump(t, T.reach, T.reach + .55, 8.0, T.spin), spin = bump(t, T.spin, T.spin + .35, 9.7, T.go);
      const shift = lerp(-1, 1, bump(t, 4.35, 5.0, 7.9, 8.7)), sway = shift * .042 + Math.sin(t * 1.3) * .006, breath = Math.sin(t * 2.3) * .005;
      const caps = [], limb = (ax, ay, bx, by, r0, r1, far) => caps.push([ax, ay, bx, by, r0, r1, far]);
      const leg = (foot, far, loose) => { const kx = lerp(sway, foot, .5) + loose * .085, hx = sway + (far ? -.022 : .022); limb(hx, .5, kx, .275, .05, .034, far); limb(kx, .275, foot, .045, .032, .022, far); limb(foot, .02, foot + .055, .014, .022, .016, far); };
      const lean = -.02 * up + .025 * reach, chest = sway * .6 + lean, sy = .745 + breath;
      leg(-.055, 1, Math.max(0, shift));
      const arm = (sx, ex, ey, hx, hy, far) => { limb(sx, sy, ex, ey, .037, .028, far); limb(ex, ey, hx, hy, .027, .018, far); limb(hx, hy, hx, hy, .022, .022, far); };
      // the free hand: down by the side, then held out, palm up
      const hx = lerp(-.045, .34, reach), hy = lerp(.43, .66, reach);
      arm(chest - .02, lerp(-.075, .17, reach), lerp(.595, .61, reach), hx, hy, 1);
      if (reach > .05) limb(hx, hy - .006, hx + .055 * reach, hy - .002, .018, .012, 1);
      leg(.06, 0, Math.max(0, -shift));
      limb(sway, .5, chest, sy - .02, .078, .072, 0);
      limb(sway - .03, .54, sway - .06 - Math.sin(t * 1.9) * .006, .33, .062, .04, 0);          // the long coat
      limb(sway + .03, .54, sway + .055 + Math.sin(t * 1.9 + 1) * .006, .34, .058, .036, 0);
      const hdx = chest + .012 - .045 * up + .02 * reach, hdy = .897 + breath + .012 * up - .012 * reach;
      limb(chest, sy, hdx, hdy - .045, .032, .03, 0);
      limb(hdx, hdy, hdx + .006, hdy, .08, .08, 0);
      limb(hdx - .05 - .004 * up, hdy - .002 - .045 * up, hdx - .072, hdy - .045 - .055 * up, .044, .024, 0);       // hair, gathered low as the chin lifts
      const grip = [chest + .148 - .014 * up, .66 + breath + .012 * up];
      arm(chest + .02, chest + .058, .582, grip[0], grip[1], 0);
      // the umbrella: tipped back to look up, spun between the fingers
      const tilt = -.06 + .4 * up - .12 * reach + Math.sin(t * 1.1) * .02 + spin * Math.sin(t * 7) * .17;
      const turn = t * .25 + spin * (t - T.spin) * 6.5;
      return { caps, grip, tilt, turn, spin, up, reach, hand: [hx + .03 * reach, hy + .02], head: [hdx, hdy] };
    }
    // Points of the umbrella, turned about the hand: (u across, q up from the grip).
    const brolly = (p, u, q) => { const c = Math.cos(p.tilt), s = Math.sin(p.tilt); return [p.grip[0] + u * c - q * s - .045 * (q / .55), p.grip[1] + u * s + q * c]; };
    const WIDE = .42, RIM = .4, TOP = .63;                                       // half width, rim height and crown, from the grip
    const dome = a => [Math.cos(a) * WIDE, RIM + Math.sin(a) ** .9 * (TOP - RIM)];
    const body = sheet(), tiny = sheet(), small = sheet();
    function figure(g, at, p, put, alpha, dpr) {
      const H = at.H, x = at.gx - H, y = at.gy - H * 1.45, w = H * 2, h = H * 1.5, W = Math.ceil(w * dpr), Hh = Math.ceil(h * dpr);
      if (body.c.width !== W || body.c.height !== Hh) { body.c.width = W; body.c.height = Hh; tiny.c.width = Math.ceil(W / 8); tiny.c.height = Math.ceil(Hh / 8); small.c.width = Math.ceil(W / 1.7); small.c.height = Math.ceil(Hh / 1.7); }
      const b = body.g; b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "source-over"; b.globalAlpha = 1; b.clearRect(0, 0, W, Hh); b.setTransform(dpr, 0, 0, dpr, -x * dpr, -y * dpr);
      const warm = b.createLinearGradient(0, at.gy - H, 0, at.gy);
      [[0, "255,210,138"], [.4, "244,164,82"], [.75, "206,112,50"], [1, "150,72,34"]].forEach(([k, c]) => warm.addColorStop(k, `rgb(${c})`));
      for (const c of p.caps) { const [ax, ay] = put(c[0], c[1]), [bx, by] = put(c[2], c[3]); b.fillStyle = warm; b.globalAlpha = c[6] ? .72 : 1; capsule(b, [ax, ay, bx, by, c[4] * H, c[5] * H]); }
      // shadowed toward the front and the ground, the falls behind lighting the back and the shoulders
      b.globalCompositeOperation = "source-atop"; b.globalAlpha = 1;
      const back = put(-.12, 0)[0], front = put(.12, 0)[0], side = b.createLinearGradient(back, 0, front, 0);
      side.addColorStop(0, "rgba(255,226,160,.85)"); side.addColorStop(.3, "rgba(255,180,96,0)"); side.addColorStop(.55, "rgba(120,48,18,.34)"); side.addColorStop(1, "rgba(150,66,24,.5)");
      b.fillStyle = side; b.fillRect(x, y, w, h); b.globalCompositeOperation = "source-over";
      // the canopy: thin, the light behind it showing through, brighter along its edge
      const U = (u, q) => put(...brolly(p, u, q)), canopy = () => {
        b.beginPath(); b.moveTo(...U(-WIDE, RIM));
        for (let i = 1; i <= 20; i++) b.lineTo(...U(...dome(Math.PI - i / 20 * Math.PI)));
        for (let k = 5; k >= 0; k--) { const u0 = -WIDE + k / 6 * WIDE * 2, u1 = u0 + WIDE / 3; b.quadraticCurveTo(...U((u0 + u1) / 2, RIM + .045), ...U(u0, RIM)); }
        b.closePath();
      };
      const silk = b.createLinearGradient(0, U(0, TOP)[1], 0, U(0, RIM)[1]);
      silk.addColorStop(0, "rgba(255,202,126,.8)"); silk.addColorStop(1, "rgba(190,96,40,.5)");
      b.globalAlpha = 1; b.fillStyle = silk; canopy(); b.fill();
      b.lineCap = "round"; b.lineJoin = "round";
      for (let k = 0; k < 8; k += 2) {
        const a0 = (p.turn + k * TAU / 8) % TAU, a1 = a0 + TAU / 8; if (Math.sin(a0) < 0 || Math.sin(a1) < 0 || a1 > Math.PI) continue;
        b.fillStyle = "rgba(150,62,22,.42)"; b.beginPath(); b.moveTo(...U(0, TOP));
        for (const [an, from] of [[a0, 1], [a1, -1]]) for (let i = 1; i <= 6; i++) { const q = from > 0 ? i / 6 : 1 - i / 6 + 1 / 6; b.lineTo(...U(Math.cos(an) * WIDE * q, lerp(TOP, RIM, q * q))); }
        b.closePath(); b.fill();
      }
      const stroke = (pts, wide, style) => { b.strokeStyle = style; b.lineWidth = Math.max(.8, wide * H); b.beginPath(); pts.forEach((q, i) => i ? b.lineTo(...q) : b.moveTo(...q)); b.stroke(); };
      for (let k = 0; k < 8; k++) {                                              // ribs, sweeping round as it spins
        const a = (p.turn + k * TAU / 8) % TAU; if (Math.sin(a) < -.15) continue;
        const u = Math.cos(a) * WIDE, pts = []; for (let i = 0; i <= 8; i++) { const s = i / 8; pts.push(U(u * s, lerp(TOP, RIM, s * s))); }
        stroke(pts, .008, "rgba(255,226,170,.75)");
      }
      stroke(Array.from({ length: 21 }, (_, i) => U(...dome(i / 20 * Math.PI))), .016, "rgba(255,232,186,.95)");
      stroke([U(0, TOP), U(0, TOP + .06)], .014, "rgb(255,220,160)");
      stroke([U(0, -.02), U(0, TOP)], .02, "rgb(255,206,132)");
      stroke([U(0, -.02), U(.006, -.06), U(.034, -.066)], .016, "rgb(236,166,90)");
      b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "destination-out"; b.globalAlpha = .62; const grit = b.createPattern(noise, "repeat"); grit.setTransform?.(new DOMMatrix().scale(1.7 * dpr)); b.fillStyle = grit; b.fillRect(0, 0, W, Hh);
      b.globalCompositeOperation = "source-over"; b.globalAlpha = 1;
      const lay = (s, a) => { s.g.clearRect(0, 0, s.c.width, s.c.height); s.g.drawImage(body.c, 0, 0, s.c.width, s.c.height); g.globalAlpha = a; g.drawImage(s.c, x, y, w, h); };
      lay(tiny, alpha * .66); lay(small, alpha * .34); g.globalAlpha = alpha * .16; g.drawImage(body.c, x, y, w, h);
      // the wet boards hold them, upside down and broken into ripples
      const rows = 26, deep = H * .7, t = p.t;
      for (let i = 0; i < rows; i++) {
        const d = i / rows * deep, sh = Math.ceil(deep / rows * dpr), sy = Math.round((at.gy - y - (d + deep / rows)) * dpr);
        if (sy < 0) break;
        g.globalAlpha = alpha * .3 * (1 - i / rows) * (i % 4 === 3 ? .35 : 1);
        g.drawImage(small.c, 0, sy / 1.7, small.c.width, sh / 1.7, x + Math.sin(i * 1.7 + t * 3.2) * H * .012 * (1 + i / 8), at.gy + d, w, deep / rows + .6);
      }
      g.globalAlpha = 1;
    }
    function orb(g, x, y, R, a, face, open, smile, look) {
      glow(g, RUST, x, y, R * 2.4, R * 2.4, a * .42); glow(g, "232,142,60", x, y, R * 1.6, R * 1.6, a * .7);
      glow(g, HONEY, x, y, R * 1.15, R * 1.15, a * .66); glow(g, LAMP, x - R * .08, y - R * .1, R * .9, R * .9, a * .3);
      return () => {
        if (a <= .01 || face <= .01) return;
        gaze(g, FACE, x, y, R, Math.min(1, face * a * 1.15), open, smile, look);
      };
    }
    return {
      dur: { show: DUR }, still: 5.6,
      pics: {
        "": { w: 1920, h: 1080, lamp: [1746, 168], feet: [1808, 800], H: 214, R: 38, edge: 1672, unit: [[895, 586], [1096, 424], [1112, 432], [1632, 505], [1670, 506], [1670, 772], [1524, 976], [1496, 990], [948, 890]] },
        "-m": { w: 960, h: 690, lamp: [846, 108], feet: [857, 604], H: 176, R: 28, edge: 794, unit: [[277, 392], [420, 281], [756, 334], [795, 336], [795, 512], [690, 655], [670, 662], [318, 590]] },
      },
      place(G, P) {
        let H = P.H * G.k, R = Math.max(17, P.R * G.k), [gx, gy] = G.pt(P.feet[0], P.feet[1]);
        const low = G.pt(P.edge, 0)[0] + H * .3, high = G.S[2] - H * .42;
        const beside = high >= low && H >= 48;                              // beside the unit, the whole figure, or nothing
        if (beside) { gx = clamp(gx, low, high); gy = Math.min(gy, G.S[3] - 4); }
        if (!beside || gy - H * 1.42 < G.S[1] || gx - H * .6 < G.words) {
          // a narrow column has no room beside the unit: smaller, on the wet floor below it
          if (!column(G)) return null;
          for (H = 116; H >= 70; H -= 2) { gx = G.S[2] - H * .74; gy = G.S[3] - H * .24; if (gx - H * .6 >= G.words && !onUnit(G, P, gx - H * .45, gy - H * 1.42, gx + H * .45, gy)) break; }
          if (H < 70) return null;
          R = Math.max(17, Math.min(R, H * .24));
        } else if (otherPhone(G) && gx > G.S[2] - H * .74) {                 // the umbrella stays on the screen and off the unit
          H = Math.min(H, (G.S[2] - G.pt(P.edge, 0)[0]) / 1.04); gx = G.S[2] - H * .74;
        }
        const lamp = G.pt(P.lamp[0], P.lamp[1]); lamp[0] = clamp(lamp[0], G.words + R * 2, G.S[2] - R * 2); lamp[1] = Math.max(lamp[1], G.S[1] + R);
        const x = gx, y = gy - H * .56;
        return { x, y, R, H, gx, gy, lamp, close: gx - G.pt(P.edge, 0)[0] < H * .46, zone: Math.max(46, R * 2.4),
          layers: [{ name: "glow", r: [Math.min(gx - H, lamp[0] - R * 3), Math.min(lamp[1] - R * 3, gy - H * 1.5), Math.max(gx + H, lamp[0] + R * 3), gy + H * .75] }] };
      },
      draw({ ctx, at, t, v, look, still, dpr, shy }) {
        const g = ctx.glow, { R, H } = at, d = v || at.close ? 1 : -1, p = pose(t); p.t = t; g.globalCompositeOperation = "source-over";
        const put = (x, y) => [at.gx + d * x * H, at.gy - y * H];
        // the round light comes down from the lantern, and goes back up into it
        const born = still ? 1 : ramp(t, 0, 1.3), gone = still ? 0 : ramp(t, T.go + 1.45, DUR - .15);
        const way = k => { const q = 1 - k, cx = at.x - R * 2.2, cy = lerp(at.lamp[1], at.y, .45); return [q * q * at.lamp[0] + 2 * q * k * cx + k * k * at.x, q * q * at.lamp[1] + 2 * q * k * cy + k * k * at.y]; };
        const first = t < 6, c = way(first ? born : 1 - gone), bob = Math.sin(t * 2.4) * R * .08;
        const cx = c[0] + shy[0] * (first ? born : 1 - gone), cy = c[1] + shy[1] * (first ? born : 1 - gone) + bob;
        const ball = still ? 0 : first ? ramp(t, .1, .9) * (1 - ramp(t, T.gather, T.gather + .7)) : ramp(t, T.go + .35, T.go + 1.0) * (1 - ramp(t, DUR - .6, DUR - .05));
        const face = still ? 0 : first ? ramp(t, 1.15, 1.45) * (1 - ramp(t, T.gather - .1, T.gather + .2)) : ramp(t, T.go + .85, T.go + 1.1) * (1 - ramp(t, DUR - .75, DUR - .45));
        const open = first ? ramp(t, 1.3, 1.65) * blink(t, 2.3) : 1 - ramp(t, T.go + 1.45, T.go + 1.6);
        const smile = first ? .42 + .5 * ramp(t, 2.3, 2.75) : .95;
        const here = still ? 1 : ramp(t, T.gather + .45, T.gather + 1.25) * (1 - ramp(t, T.go, T.go + .75));
        if (here > 0) figure(g, at, p, put, here * .92, dpr);
        const faceDraw = ball > .01 ? orb(g, cx, cy, R * (.6 + .4 * (first ? born : 1 - gone * .5)), ball * .86, face, open, smile, look) : null;
        const skull = p.caps.find(c => c[4] === .08);                        // the head gets grains of its own
        // the grains: round, then the figure and the umbrella, then round again
        for (const s of swarm) {
          const q = s.a < .8 ? Math.sqrt(s.b) * 1.04 : 1 + s.b * s.b * .8, an = s.c * TAU + t * (s.d - .5) * 1.3, tw = .62 + .38 * Math.sin(t * (3 + s.e * 6) + s.d * 30);
          let x = cx + Math.cos(an) * q * R, y = cy + Math.sin(an) * q * R, size = .9 + s.e * R * .062;
          let a = (still ? 0 : first ? ramp(t, s.d * .5, s.d * .5 + .5) : 1 - ramp(t, DUR - .75 + s.d * .2, DUR - .1)) * .7;
          const e = still ? 1 : smooth(clamp((ramp(t, T.gather, T.gather + 1.35) - s.d * .3) / .7)) * (1 - smooth(clamp((ramp(t, T.go, T.go + 1.2) - s.c * .3) / .7)));
          if (e > 0) {
            let tx, ty, ta = s.d > .7 ? 1 : s.d > .3 ? .75 : .42;
            if (s.i % 4 === 3) {                                                             // the umbrella's share
              if (s.e < .5) { [tx, ty] = put(...brolly(p, ...dome(s.a * Math.PI))); ta += .1; }
              else { const a2 = (p.turn + (s.i % 8) * TAU / 8) % TAU, k = s.b; [tx, ty] = put(...brolly(p, Math.cos(a2) * WIDE * k, lerp(TOP, RIM, k * k))); ta *= Math.sin(a2) < -.15 ? 0 : 1; }
            } else {
              const cap = s.i % 9 === 1 ? skull : p.caps[Math.floor(s.a * p.caps.length)], u = s.b, dx = cap[2] - cap[0], dy = cap[3] - cap[1], len = Math.hypot(dx, dy), th = s.c * TAU, m = (s.e * 2 - 1);
              const r = lerp(cap[4], cap[5], u);
              [tx, ty] = len < .01 ? put(cap[0] + Math.cos(th) * r * Math.sqrt(u), cap[1] + Math.sin(th) * r * Math.sqrt(u)) : put(cap[0] + dx * u - dy / len * r * m, cap[1] + dy * u + dx / len * r * m);
              ta *= cap[6] ? .6 : 1;
            }
            const swirl = Math.sin(Math.PI * e) * R * (.5 + s.e);
            x = lerp(x, tx + Math.sin(t * 6 + s.d * 50) * 1.1, e) + Math.cos(s.c * TAU + e * 4) * swirl * .6; y = lerp(y, ty, e) + Math.sin(s.c * TAU + e * 4) * swirl * .6;
            a = lerp(a, ta, e); size = lerp(size, .7 + s.e * s.e * H * .019, e);
          }
          grain(g, s.e > .86 ? LAMP : s.e > .45 ? HONEY : s.e > .2 ? "232,142,60" : RUST, x, y, size * 1.4, a * tw * .8);
        }
        if (here > 0) {
          // rain breaking on the canopy and dripping from its points
          for (const r of rain) {
            const age = (t * (1.3 + r.b) + r.a) % 1;
            if (r.i < 16) { const [x, y] = put(...brolly(p, ...dome(.25 + r.c * (Math.PI - .5)))); grain(g, LAMP, x + (r.d - .5) * age * H * .09, y - Math.sin(age * Math.PI) * H * .035 * (.4 + r.e), 1 + r.e * H * .006, here * (1 - age) * .85); }
            else { const k = r.i % 7, [x, y] = put(...brolly(p, -WIDE + k / 6 * WIDE * 2, RIM)); grain(g, HONEY, x, y + age * age * H * .42, 1.1 + H * .005, here * Math.sin(Math.PI * age) * .7); }
          }
          // flung off the rim as it spins
          if (p.spin > .02) for (const f of flung) {
            const age = ((t - T.spin) * 1.7 + f.a) % 1, a = f.b * TAU, side = Math.cos(a), [x, y] = put(...brolly(p, side * WIDE, RIM + .02));
            grain(g, f.c > .5 ? LAMP : HONEY, x + d * side * age * H * .24, y - age * H * .05 + age * age * H * .28 + Math.sin(a) * H * .025, 1 + f.e * H * .007, here * p.spin * (1 - age) * .9);
          }
          // one drop, caught
          const fall = clamp((t - 6.95) / .6), [hx, hy] = put(...p.hand);
          if (fall > 0 && fall < 1) { const y = lerp(hy - H * .62, hy, fall * fall); glow(g, LAMP, hx, y, H * .012 + 1, H * .03 + 2, .95); glow(g, HONEY, hx, y - H * .035, H * .008 + 1, H * .045, .45); }
          const splash = clamp((t - 7.55) / .8);
          if (t > 7.55) {
            glow(g, LAMP, hx, hy, H * .045, H * .034, (1 - ramp(t, 8.0, 8.5)) * p.reach * .85);
            if (splash < 1) for (let i = 0; i < 9; i++) { const a = -Math.PI * (.08 + i / 9 * .86); grain(g, LAMP, hx + Math.cos(a) * splash * H * .09, hy + Math.sin(a) * splash * H * .1 + splash * splash * H * .08, 1.2 + H * .006, (1 - splash) * .95); }
          }
        }
        if (here > 0) {
          g.globalCompositeOperation = "lighter";
          for (const s of glint) {
            const cap = s.i % 8 === 0 ? skull : p.caps[s.i % p.caps.length], dx = cap[2] - cap[0], dy = cap[3] - cap[1], len = Math.hypot(dx, dy), r = lerp(cap[4], cap[5], s.a) * (.9 + .25 * s.c), side = s.d > .5 ? 1 : -1;
            const [x, y] = len < .01 ? put(cap[0] + Math.cos(s.b * TAU) * r, cap[1] + Math.sin(s.b * TAU) * r) : put(cap[0] + dx * s.a - dy / len * r * side, cap[1] + dy * s.a + dx / len * r * side);
            grain(g, s.e > .6 ? LAMP : HONEY, x + Math.sin(t * 2 + s.d * 40) * 1.2, y + Math.cos(t * 1.7 + s.b * 40) * 1.2, .8 + s.e * H * .008, here * Math.max(0, Math.sin(t * (1.5 + s.c * 3) + s.b * 30)) * .75 * (cap[6] ? .4 : 1));
          }
          g.globalCompositeOperation = "source-over";
        }
        // a few motes left drifting where they stood
        if (!still) for (const m of motes) {
          const age = clamp((t - T.go - .15 - m.a * .7) / 1.3); if (age <= 0 || age >= 1) continue;
          grain(g, m.c > .5 ? HONEY : RUST, at.gx + (m.b - .5) * H * .6, at.gy - H * (.15 + m.d * .8) - age * H * .12, 1.2 + m.e * H * .007, Math.sin(Math.PI * age) * .6);
        }
        faceDraw?.();
        g.globalAlpha = 1;
      },
    };
  })();

  // ---- Samya: leaves of the two trees become two birds, in either scene ----------------------------------------------------
  const samya = (() => {
    const swarm = grains(520, 181), dust = grains(230, 191), sparks = grains(40, 193);
    const DUR = 12.6;
    // The bird in units of its length: forward is +x, down is +y.
    const BODY = [[.55, -.045], [.45, -.085], [.39, -.158], [.29, -.172], [.2, -.125], [.08, -.112], [-.08, -.078], [-.24, -.035], [-.24, .028], [-.07, .1], [.1, .132], [.24, .1], [.34, .038], [.44, -.004]];
    const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const flesh = (() => { const r = seeded(197), out = []; while (out.length < 80) { const x = r() * .8 - .26, y = r() * .32 - .18; if (inside(BODY, x, y)) out.push([x, y]); } return out; })();
    // Its feathers are leaves: [root x, y, tip x, y, half width, layer] with the wing at height h (-1 down .. 1 up).
    function feathers(h, h2) {
      const out = [];
      const wing = (h, far) => {
        const sx = far ? .14 : .08, sy = far ? -.085 : -.045, n = far ? 6 : 8, size = far ? .86 : 1;
        for (let k = 0; k < n; k++) {
          const u = k / (n - 1), rx = sx - .07 * u - .015 * (1 - u), ry = sy - h * .2 * u;
          let dx = lerp(-1, -.42, u), dy = lerp(.22, -h * 1.5, u); const m = Math.hypot(dx, dy) || 1, len = lerp(.27, .56, Math.sin(u * 2.1)) * size * (.82 + .18 * Math.abs(h));
          out.push([rx, ry, rx + dx / m * len, ry + dy / m * len, len * .17, far ? 0 : 2]);
        }
      };
      wing(h2, true);
      for (const [a, len] of [[-.24, .4], [.04, .48], [.31, .38]]) out.push([-.17, 0, -.17 - Math.cos(a) * len, Math.sin(a) * len + h * .02, len * .14, 1]);
      wing(h, false);
      return out;
    }
    const COUNT = feathers(0, 0).length;
    // One leaf: two soft curves and a faint midrib.
    function leaf(g, ax, ay, bx, by, w, fill, rib, a) {
      if (a <= .01) return;
      const mx = (ax + bx) / 2, my = (ay + by) / 2, n = Math.hypot(bx - ax, by - ay) || 1, px = -(by - ay) / n * w * 1.7, py = (bx - ax) / n * w * 1.7;
      g.globalAlpha = a > 1 ? 1 : a; g.fillStyle = `rgb(${fill})`;
      g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(mx + px, my + py, bx, by); g.quadraticCurveTo(mx - px * .75, my - py * .75, ax, ay); g.fill();
      g.globalAlpha = a > 1 ? .8 : a * .8; g.strokeStyle = `rgb(${rib})`; g.lineWidth = Math.max(.6, w * .14);
      g.beginPath(); g.moveTo(ax, ay); g.quadraticCurveTo(mx + px * .08, my + py * .08, lerp(ax, bx, .86), lerp(ay, by, .86)); g.stroke();
    }

    function scene(C) {
      const lots = [0, 1].map(i => grains(COUNT + 12, 199 + i * 12));
      // Where bird i is at time t. 0 comes from the left tree, 1 from the right; `dir` turns the flight about.
      function flight(at, t, i, dir) {
        const s = i ? 1 : -1, L = at.L, [mx, my] = at.meet, orbit = at.orbit;
        const from = [mx + s * L * 1.12, my - L * (i ? .24 : .08)], near = [mx + s * L * .56, my - (i ? L * .02 : 0)];
        let x, y, face = -s, depth = 0, scale = 1;
        if (t < 5.0) [x, y] = from;
        else if (t < 6.35) { const u = smooth((t - 5) / 1.35); x = lerp(from[0], near[0], u); y = lerp(from[1], near[1], u) - Math.sin(Math.PI * u) * L * .16; }
        else if (t < 7.15) { const u = Math.sin(Math.PI * (t - 6.35) / .8); x = near[0] - s * L * .06 * u; y = near[1]; }
        else if (t < 9.15) {
          const u = (t - 7.15) / 2, a = TAU * (u * .5 + smooth(u) * .5), th = (i ? 0 : Math.PI) + dir * a, wide = Math.pow(Math.sin(Math.PI * u), .6);
          const rr = lerp(L * .56, orbit, wide);
          x = mx + rr * Math.cos(th); y = lerp(near[1], my, wide) + orbit * .34 * Math.sin(th) * wide;
          depth = Math.sin(th) * wide; scale = 1 + depth * .14;
          face = -s * (1 - 2 * ramp(a, Math.PI - .45, Math.PI + .45) + 2 * ramp(a, TAU - .45, TAU + .2));
        } else {
          const u = smooth(clamp((t - 9.15) / 1.65)), [ex, ey] = at.exit;
          x = lerp(near[0], ex - dir * L * (i === (dir > 0 ? 1 : 0) ? -.08 : .5), u) - dir * Math.sin(Math.PI * u) * L * .25;
          y = lerp(near[1], ey + (i === (dir > 0 ? 1 : 0) ? 0 : L * .26), Math.pow(u, 1.25));
          face = lerp(-s, dir, ramp(t, 9.15, 9.6)); scale = 1 - u * .2;
        }
        return { x, y: y + Math.sin(t * 9 + i * 2.1) * L * .022, face: (face < 0 ? -1 : 1) * Math.max(.32, Math.abs(face)), depth, scale };
      }
      // A point of the bird on the picture.
      const putter = (B, L) => (x, y) => { const c = Math.cos(B.pitch), s = Math.sin(B.pitch); return [B.x + B.face * L * B.scale * (x * c - y * s), B.y + L * B.scale * (x * s + y * c)]; };
      function state(at, t, i, dir) {
        const B = flight(at, t, i, dir), a = flight(at, t - .08, i, dir), b = flight(at, t + .08, i, dir);
        B.pitch = clamp(Math.atan2(b.y - a.y, Math.abs(b.x - a.x) + at.L * .12) * .55, -.5, .5) + .14 * Math.sin(Math.PI * ramp(t, 6.3, 7.2));
        B.h = Math.sin(t * 9 + i * 2.1) * .78 + .16; B.h2 = Math.sin(t * 9 + i * 2.1 - .5) * .78 + .2;
        return B;
      }
      // The body, soft, then its one small eye.
      function body(g, at, B, T, alpha, t) {
        if (alpha <= .01) return;
        const L = at.L, put = putter(B, L), R = L * .95 * B.scale;
        const shape = p => {
          const q = BODY.map(v => put(...v)), n = q.length, mid = i => [(q[i % n][0] + q[(i + 1) % n][0]) / 2, (q[i % n][1] + q[(i + 1) % n][1]) / 2];
          const f = p.createLinearGradient(B.x, B.y - L * .18, B.x, B.y + L * .15);
          f.addColorStop(0, `rgb(${T.core})`); f.addColorStop(.42, `rgb(${T.light})`); f.addColorStop(1, `rgb(${T.deep})`);
          p.fillStyle = f; p.beginPath(); p.moveTo(...mid(n - 1)); for (let i = 0; i < n; i++) p.quadraticCurveTo(q[i][0], q[i][1], ...mid(i)); p.closePath(); p.fill();
        };
        soft(g, B.x - R, B.y - R, R * 2, R * 2, .2, alpha * .75, shape);
        soft(g, B.x - R, B.y - R, R * 2, R * 2, .85, alpha * .56, shape, .42);
      }
      function eyeOf(g, at, B, T, alpha, t) {
        const L = at.L * B.scale, [x, y] = putter(B, at.L)(.375, -.085), r = Math.max(1.1, L * .03), glad = ramp(t, 6.45, 6.62) * (1 - ramp(t, 6.95, 7.1));
        g.globalAlpha = alpha * .85 * clamp((Math.abs(B.face) - .35) * 3); g.fillStyle = g.strokeStyle = `rgb(${T.ink})`; eye(g, x, y, r, r * 1.1, 1 - glad);
        if (glad < .5) grain(g, T.core, x - r * .25, y - r * .35, r * .6, alpha * .7);
      }
      // The shy round light: half of each tree's colour, and its face.
      function orb(g, x, y, R, a, face, open, smile, look) {
        if (a <= .01) return;
        const [A, B] = C.birds;
        glow(g, A.deep, x - R * .4, y, R * 2, R * 2, a * .42); glow(g, B.deep, x + R * .4, y, R * 2, R * 2, a * .42);
        glow(g, A.mid, x - R * .15, y, R * 1.35, R * 1.35, a * .72); glow(g, B.mid, x + R * .3, y, R * 1.2, R * 1.2, a * .46);
        const dim = R < 28 ? .7 : 1;
        glow(g, A.light, x, y, R * 1.1, R * 1.1, a * .7 * dim); glow(g, A.core, x - R * .08, y - R * .1, R * .85, R * .85, a * .42 * dim);
        if (face <= .01) return;
        gaze(g, A.face, x, y, R, Math.min(1, face * a * 1.15), open, smile, look);
      }
      return {
        dur: { show: DUR }, still: 6.7,
        pics: C.pics,
        place(G, P) {
          // in a narrow column the whole act is drawn smaller, so that nothing runs into the words
          const narrowed = column(G), s = narrowed ? Math.min(1, (G.S[2] - G.words) / 4.6 / (P.L * G.k)) : 1;
          const L = Math.max(52, P.L * G.k * s), R = Math.max(22, P.R * G.k * s), meet = G.pt(P.meet[0], P.meet[1]);
          const orbit = Math.max(L * .82, P.orbit * G.k * s), side = L * 1.75;
          if (G.S[2] - G.words < side * 2) return null;
          meet[0] = clamp(meet[0], G.words + side, G.S[2] - side);
          if (meet[1] - orbit * .34 - L * .7 < G.S[1]) return null;
          const crown = P.crown.map(([x, y, rx, ry]) => { const p = G.pt(x, y), w = rx * G.k * s, clear = narrowed ? w + L * .14 : w * .6; return [clamp(p[0], G.words + clear, G.S[2] - clear), Math.max(p[1], G.S[1] + ry * G.k * .5), w, ry * G.k * s]; });
          const exit = G.pt(P.exit[0], P.exit[1]); exit[0] = clamp(exit[0], G.words + side, G.S[2] - side); exit[1] = Math.max(exit[1], G.S[1] + R * 1.7);
          const xs = [meet[0] - side - L, meet[0] + side + L, ...crown.map(c => c[0] - c[2] - 20), ...crown.map(c => c[0] + c[2] + 20)];
          const ys = [meet[1] - L * 1.4, meet[1] + L * 1.4, exit[1] - R * 3, ...crown.map(c => c[1] - c[3] - 20), ...crown.map(c => c[1] + c[3] + 20)];
          const box = [Math.max(G.words, Math.min(...xs)), Math.max(G.S[1], Math.min(...ys)), Math.min(G.S[2], Math.max(...xs)), Math.min(G.S[3], Math.max(...ys))];
          return { x: meet[0], y: meet[1] + L * (L < 62 ? -.2 : .16), R, L, orbit, meet, exit, crown, zone: Math.max(46, R * 2.4), ...(narrowed && { fade: sidesOf(box[0], box[2]) }), layers: [{ name: "shade", r: box }, { name: "glow", r: box }] };
        },
        draw({ ctx, at, t, v, look, shy, still, dpr }) {
          const g = ctx.glow, dim = ctx.shade, { R, L } = at, dir = v ? -1 : 1;
          g.globalCompositeOperation = "source-over"; g.lineCap = "round";
          const born = still ? 1 : ramp(t, 0, 1.1), bob = Math.sin(t * 2.4) * R * .08;
          const ox = at.x + shy[0], oy = at.y + shy[1] + bob + (1 - born) * R * 1.2;
          const birds = [0, 1].map(i => ({ i, T: C.birds[i], B: state(at, t, i, dir) }));
          // and the last one, high up, content
          const [ex, ey] = at.exit, last = still ? 0 : ramp(t, 10.7, 11.25) * (1 - ramp(t, 11.85, 12.45)), ly = ey + bob - ramp(t, 11.6, 12.5) * R * .7;
          // the first round light
          const ball = still ? 0 : ramp(t, .2, 1.0) * (1 - ramp(t, 3.0, 3.6));
          if (ball > .01) glow(dim, "0,0,0", ox, oy, R * 2.6, R * 2.6, ball * C.dusk * .9);
          // its grains: round, then away to the two trees
          for (const p of swarm) {
            const q = p.a < .8 ? Math.sqrt(p.b) * 1.04 : 1 + p.b * p.b * .8, an = p.c * TAU + t * (p.d - .5) * 1.3, tw = .62 + .38 * Math.sin(t * (3 + p.e * 6) + p.d * 30);
            const T = C.birds[p.i & 1], c = at.crown[p.i & 1], go = still ? 1 : smooth(clamp((ramp(t, 3.0, 4.35) - p.d * .3) / .7));
            let x = ox + Math.cos(an) * q * R, y = oy + Math.sin(an) * q * R, a = (still ? 0 : ramp(t, p.d * .5, p.d * .5 + .5)) * .7;
            if (go > 0) {
              const tx = c[0] + (p.a * 2 - 1) * c[2], ty = c[1] + (p.e * 2 - 1) * c[3], bow = Math.sin(Math.PI * go);
              x = lerp(x, tx, go) + Math.cos(p.c * TAU) * bow * R; y = lerp(y, ty, go) - bow * R * (.6 + p.b);
              a = .7 * (1 - ramp(go, .65, 1));
            }
            grain(g, p.e > .86 ? T.core : p.e > .45 ? T.light : p.e > .2 ? T.mid : T.deep, x, y, (.9 + p.e * R * .062) * 1.4, a * tw);
          }
          orb(g, ox, oy, R * (.6 + .4 * born), ball * .92, still ? 0 : ramp(t, 1.05, 1.4) * (1 - ramp(t, 2.8, 3.1)), ramp(t, 1.3, 1.65) * blink(t, 2.3), .42 + .5 * ramp(t, 2.35, 2.75), look);
          // the birds, the farther one first
          birds.sort((a, b) => a.B.depth - b.B.depth);
          for (const { i, T, B } of birds) {
            const whole = still ? 1 : ramp(t, 4.55, 5.5) * (1 - ramp(t, 10.55, 11.05)), put = putter(B, L), shown = feathers(B.h, B.h2), crown = at.crown[i];
            const lit = 1 + B.depth * .1;
            if (whole > .01) { glow(dim, "0,0,0", B.x, B.y, L * .85 * B.scale, L * .62 * B.scale, whole * C.dusk * (L < 62 ? 1.3 : 1)); glow(g, T.deep, B.x, B.y, L * .8 * B.scale, L * .55 * B.scale, whole * .3); }
            // the leaves: out of the crown, into wings and tail, and at last up into the light
            const paint = lots[i].map((p, k) => {
              const own = k < COUNT, f = own ? shown[k] : null;
              const born0 = still ? 1 : ramp(t, 3.25 + p.d * .75, 3.75 + p.d * .75);
              const e = still ? 1 : smooth(clamp((ramp(t, 3.85, 5.45) - p.d * .35) / .65)), back = still ? 0 : smooth(clamp((ramp(t, 10.5 + i * .04, 11.35) - p.c * .3) / .7));
              const fall = still ? 0 : t - 3.3;
              const cx = crown[0] + (p.a * 2 - 1) * crown[2] + Math.sin(t * 2.6 + p.c * 9) * L * .07, cy = crown[1] + (p.b * 2 - 1) * crown[3] + Math.max(0, fall) * L * .06 * p.e;
              const spin = p.e * TAU + t * (p.d > .5 ? 1 : -1) * (1 + p.c * 1.6), len = L * (.13 + .08 * p.c);
              let ax = cx - Math.cos(spin) * len / 2, ay = cy - Math.sin(spin) * len * .32, bx = cx + Math.cos(spin) * len / 2, by = cy + Math.sin(spin) * len * .32, w = len * .2, a = born0 * .9;
              if (own) {
                if (e > 0) {
                  const [rx, ry] = put(f[0], f[1]), [tx, ty] = put(f[2], f[3]), bow = Math.sin(Math.PI * e), sw = bow * L * .3 * (p.e - .5), lift = -bow * L * .28 * p.b;
                  ax = lerp(ax, rx, e) + sw; ay = lerp(ay, ry, e) + lift; bx = lerp(bx, tx, e) + sw; by = lerp(by, ty, e) + lift; w = lerp(w, f[4] * L * B.scale, e);
                  a = lerp(a, f[5] === 0 ? .46 : f[5] === 1 ? .66 : .72, e);
                }
              } else a *= (1 - ramp(t, 5.0 + p.a, 6.0 + p.a)) * (still ? 0 : 1);       // a few stray ones keep falling
              if (back > 0) {
                const bow = Math.sin(Math.PI * back), hx = ex + Math.cos(p.c * TAU) * R * p.b, hy = ly + Math.sin(p.c * TAU) * R * p.b;
                ax = lerp(ax, hx, back) + bow * (p.e - .5) * L * .5; bx = lerp(bx, hx, back) + bow * (p.e - .5) * L * .5; ay = lerp(ay, hy, back); by = lerp(by, hy, back); w *= 1 - back * .7; a *= 1 - ramp(back, .6, 1);
              }
              return [ax, ay, bx, by, w, a, own ? f[5] : 3, p];
            });
            const draw = list => { for (const [ax, ay, bx, by, w, a, layer, p] of list) { glow(g, T.mid, (ax + bx) / 2, (ay + by) / 2, w * 2.6, w * 2.6, a * .22); leaf(g, ax, ay, bx, by, w, layer === 0 ? T.deep : p.e > .66 ? T.light : T.mid, T.core, a * lit * .84); } };
            draw(paint.filter(x => x[6] < 2));
            body(g, at, B, T, whole * .97, t);
            draw(paint.filter(x => x[6] >= 2));
            // grains: along the leaves and over the body
            const gathered = still ? 1 : ramp(t, 4.2, 5.4) * (1 - ramp(t, 10.5, 11.2));
            if (gathered > .01) for (const p of dust) {
              const tw = .55 + .45 * Math.sin(t * (2.5 + p.e * 5) + p.d * 30);
              let x, y, a = gathered;
              if (p.i < 140) { const l = paint[p.i % COUNT], u = .12 + p.a * .88, side = (p.b - .5) * l[4] * 1.5 * Math.sin(Math.PI * u), nx = -(l[3] - l[1]), ny = l[2] - l[0], n = Math.hypot(nx, ny) || 1; x = lerp(l[0], l[2], u) + nx / n * side; y = lerp(l[1], l[3], u) + ny / n * side; a *= l[5] * (.45 + .55 * u); }
              else { const f = flesh[p.i % flesh.length]; [x, y] = put(f[0] + (p.a - .5) * .03, f[1] + (p.b - .5) * .03); a *= .72 * whole; }
              grain(g, p.e > .82 ? T.core : p.e > .4 ? T.light : T.mid, x, y, .7 + p.e * p.e * L * .022, a * tw * .9);
            }
            if (whole > .5) eyeOf(g, at, B, T, whole, t);
            // motes left where they flew
            if (!still) for (const p of sparks) {
              if ((p.i & 1) !== i) continue;
              const born1 = 5.1 + p.a * 5.2, age = (t - born1) / (.7 + p.b * .7); if (age <= 0 || age >= 1) continue;
              const Q = flight(at, born1, i, dir);
              grain(g, p.c > .5 ? T.light : T.mid, Q.x + (p.d - .5) * L * .5, Q.y + (p.e - .5) * L * .25 + age * age * L * .35, 1 + p.e * L * .02, (1 - age) * .75);
            }
          }
          // where their heads meet
          const kiss = still ? 1 : Math.sin(Math.PI * ramp(t, 6.3, 7.25));
          if (kiss > .02) {
            const x = at.meet[0], y = at.meet[1] - L * .07;
            glow(g, C.birds[0].light, x, y, L * .2, L * .2, kiss * .45); glow(g, C.birds[1].core, x, y, L * .09, L * .09, kiss * .7);
          }
          if (last > .01) glow(dim, "0,0,0", ex, ly, R * 2.6, R * 2.6, last * C.dusk * .4);
          orb(g, ex, ly, R * (.9 - .25 * ramp(t, 11.7, 12.45)), last * .9, ramp(t, 10.95, 11.2) * (1 - ramp(t, 11.8, 12.1)), 0, .95, look);
          dim.globalAlpha = 1; g.globalAlpha = 1;
          if (at.fade) feather(ctx, at.fade);
        },
      };
    }
    // The two scenes: a gold tree and a silver one in a dark wood, and an amber one and a frosted one in a misty forest.
    const tone = scene({
      dusk: .62,
      birds: [{ deep: "184,116,34", mid: "236,172,70", light: "255,210,128", core: "255,240,200", ink: "84,46,8", face: { core: "255,240,206", iris: "128,84,32", ink: "36,20,6", glass: "206,136,44" } }, { deep: "120,142,148", mid: "176,194,198", light: "214,228,232", core: "248,252,255", ink: "40,54,62" }],
      pics: {
        "": { w: 1920, h: 1080, meet: [1385, 310], orbit: 130, L: 140, R: 46, exit: [1390, 125], crown: [[1200, 250, 110, 80], [1560, 235, 100, 80]], unit: [[1010, 427], [1040, 405], [1270, 400], [1365, 388], [1610, 398], [1662, 416], [1662, 720], [1610, 765], [1010, 765]] },
        "-m": { w: 960, h: 690, meet: [482, 214], orbit: 96, L: 108, R: 34, exit: [482, 80], crown: [[300, 200, 80, 55], [680, 190, 80, 55]], unit: [[210, 324], [236, 306], [420, 298], [500, 290], [700, 298], [750, 315], [750, 555], [705, 598], [210, 598]] },
      },
    });
    tone.key = "samya:tone"; flake.key = "samya:precision";                    // each scene keeps its own time
    return { version: src => /samya-precision\//.test(src) ? flake : tone };
  })();

  // ---- Spanda: a little conductor of light calls small fireworks over the city ----------------------------------------------
  const spanda = (() => {
    const DUR = 12.7, T = { gather: 2.9, go: 10.7 };
    const HONEY = "255,186,92", LAMP = "255,228,172", AMBER = "232,140,50", RUST = "186,92,34", FLAME = "255,166,62", BRIGHT = "255,204,118", DEEPGOLD = "214,112,30", FACE = { core: "255,234,192", iris: "138,78,30", ink: "40,18,6", glass: "218,122,36" };
    const swarm = grains(1100, 211), glint = grains(240, 223), sparks = grains(70, 227), motes = grains(26, 229), shed = grains(96, 233);
    // Where the hands are, from the feet, in units of the height: [time, baton hand x, y, shaping hand x, y]. The right leads.
    const HANDS = [[3.6, .21, .64, -.08, .42], [4.2, .27, .72, -.2, .56], [4.55, .22, .65, -.23, .6], [4.95, .13, .95, -.3, .62], [5.3, .4, .56, -.27, .72],
      [5.75, .08, .72, -.33, .6], [6.05, .03, .98, -.26, .6], [6.4, .02, .54, -.36, .66], [6.85, .26, .72, -.21, .55], [7.15, .17, 1.01, -.3, .58], [7.5, .44, .73, -.16, .68],
      [7.95, .04, .64, -.32, .8], [8.55, .2, 1.07, -.31, .56], [8.95, .36, 1.0, -.2, .52], [9.35, .24, .64, -.33, .66], [9.9, .1, .4, -.3, .55], [10.45, .1, .41, -.29, .56], [11.2, .11, .4, -.05, .6]];
    // Each downbeat is answered a moment later, in the sky: [time, which of the places, size]
    const SHOTS = [[5.35, 0, .8], [6.45, 1, .85], [7.55, 2, .9], [8.95, 3, 1], [9.1, 0, .7], [9.25, 2, .75]];
    function hands(t) {
      let i = 0; while (i < HANDS.length - 2 && t > HANDS[i + 1][0]) i++;
      const a = HANDS[i], b = HANDS[i + 1], p = HANDS[i - 1] || a, n = HANDS[i + 2] || b, u = clamp((t - a[0]) / (b[0] - a[0]));
      return [1, 2, 3, 4].map(k => { const m0 = (b[k] - p[k]) * .42, m1 = (n[k] - a[k]) * .42, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[k] + (u3 - u2) * m1; });
    }
    const bez = (a, c, b, u) => { const q = 1 - u; return [q * q * a[0] + 2 * q * u * c[0] + u * u * b[0], q * q * a[1] + 2 * q * u * c[1] + u * u * b[1]]; };
    // One flowing figure, seen from behind: a long coat, soft arms without joints, and at the end a bow in profile.
    function pose(t) {
      const bow = ramp(t, 9.45, 10.0) * (1 - ramp(t, 10.4, 10.85)), live = ramp(t, 3.7, 4.3) * (1 - ramp(t, 9.3, 9.8));
      const now = hands(t), late = hands(t - .16), later = hands(t - .34);
      const flow = clamp((late[0] - later[0]) * 1.5 + (late[2] - later[2]) * .6, -.14, .14), stir = clamp(Math.hypot(now[0] - late[0], now[1] - late[1]) * 3);
      const turn = clamp((late[0] - .19) * .9 + (late[2] + .27) * .35, -.22, .24) * live, rise = (late[1] - .74) * live;
      const hip = [turn * .16 - bow * .075 + Math.sin(t * 1.4) * .006, .43 + rise * .03 - bow * .012];
      const lean = turn * .55 * (1 - bow) + bow * .64, bend = -turn * .09 + bow * .075;
      const along = (len, side = 0, a = lean) => [hip[0] + Math.sin(a) * len + Math.cos(a) * side, hip[1] + Math.cos(a) * len - Math.sin(a) * side];
      const chest = along(.2, bend, lean * .85), neck = along(.315 + rise * .012);
      const tilt = (now[1] - now[3]) * .3 * (1 - bow), broad = .098 * (1 - bow * .55);
      const shoulder = s => { const p = along(.27, s * broad); return [p[0], p[1] + s * tilt * .09]; };
      const nod = lean * .9 + turn * .4 + bow * 1.3, chin = clamp(rise, -.2, .3) * .05 * (1 - bow);
      const head = [neck[0] + Math.sin(nod) * .085, neck[1] + Math.cos(nod) * .085 + chin];
      return { bow, live, now, flow, stir, turn, hip, lean, chest, neck, head, nod, shoulder, t };
    }
    // The coat's two tails: each a curve from the waist to a tip that swings after the gesture, and lifts in the bow.
    function tails(p) {
      return [-1, 1].map(s => {
        const swing = -p.flow * .95 + Math.sin(p.t * 3.3 + s * 1.3) * (.006 + p.stir * .012), spread = .048 + p.stir * .016;
        const tip = [lerp(p.hip[0] + s * spread + swing, p.hip[0] - .17 - (s > 0 ? .05 : 0), p.bow), lerp(.15 + p.stir * .035 * (1 + s * p.flow * 6), s > 0 ? .3 : .21, p.bow)];
        const mid = [lerp(p.hip[0] + s * .068 + swing * .25, p.hip[0] - .13, p.bow), lerp(.31, s > 0 ? .44 : .35, p.bow)];
        return { s, tip, mid, root: [p.hip[0] + s * .022, p.hip[1] + .05] };
      });
    }
    // A hand and its arm as one bending line: shoulder, a soft elbow, wrist.
    function arm(p, s) {
      const sh = p.shoulder(s), t = p.t, shaping = s < 0 ? p.live : 0;
      let hx = p.now[s > 0 ? 0 : 2] + p.hip[0] * .5 + Math.sin(t * 4.3) * .026 * shaping, hy = p.now[s > 0 ? 1 : 3] + Math.cos(t * 4.3) * .02 * shaping;
      hx = lerp(hx, s > 0 ? p.hip[0] + .15 : p.hip[0] - .17, p.bow); hy = lerp(hy, s > 0 ? p.hip[1] - .02 : p.hip[1] + .17, p.bow);
      let dx = hx - sh[0], dy = hy - sh[1]; const far = Math.hypot(dx, dy) || .01, d = Math.min(.34, far), k = d / far;
      dx *= k; dy *= k; const out = Math.sqrt(Math.max(.0012, .18 * .18 - d * d / 4)), nx = -dy / d, ny = dx / d, flip = nx * s - ny * (s > 0 ? .9 : .55) > 0 ? 1 : -1;
      const h = [sh[0] + dx, sh[1] + dy], c = [sh[0] + dx / 2 + nx * out * flip * 1.45, sh[1] + dy / 2 + ny * out * flip * 1.45];
      return { sh, c, h };
    }
    function baton(p) {
      const a = arm(p, 1), dir = Math.atan2(a.h[1] - a.c[1], a.h[0] - a.c[0]), t = p.t, tap = Math.sin(t * 26) * .35 * ramp(t, 4.45, 4.55) * (1 - ramp(t, 4.8, 4.9));
      const aim = lerp(lerp(dir, Math.PI / 2, .22), -.5, p.bow) + tap;
      return { hand: a.h, tip: [a.h[0] + Math.cos(aim) * .24, a.h[1] + Math.sin(aim) * .24] };
    }
    // The whole figure as overlapping tapered pieces [ax, ay, bx, by, r0, r1, soft]: they run into one another, so no joint shows.
    function pieces(p) {
      const caps = [], limb = (a, b, r0, r1, faint = 0) => caps.push([a[0], a[1], b[0], b[1], r0, r1, faint]);
      const curve = (a, c, b, r0, r1, n, faint) => { let from = a; for (let i = 1; i <= n; i++) { const to = bez(a, c, b, i / n); limb(from, to, lerp(r0, r1, (i - 1) / n), lerp(r0, r1, i / n), faint); from = to; } };
      for (const s of [-1, 1]) curve([p.hip[0] + s * .022, p.hip[1]], [s * .03 + p.hip[0] * .4, .22], [s * .02, .008], .033 + p.bow * .008, .013 + p.bow * .006, 4, 1);
      curve(p.hip, p.chest, p.neck, .052, .046, 5);
      curve([p.hip[0], p.hip[1] - .01], p.chest, p.shoulder(-1), .05, .044, 4); curve([p.hip[0], p.hip[1] - .01], p.chest, p.shoulder(1), .05, .044, 4);
      curve(p.shoulder(-1), [p.neck[0], p.neck[1] - .012], p.shoulder(1), .042, .042, 4);
      for (const q of tails(p)) curve(q.root, q.mid, q.tip, .05, .008, 5);
      limb(p.neck, p.head, .034, .03);
      limb(p.head, [p.head[0] + Math.sin(p.nod) * .016, p.head[1] + Math.cos(p.nod) * .016], .062, .056);
      // a tuft of hair that goes on moving after the head has
      const flick = -p.flow * .42 + Math.sin(p.t * 5.1) * (.004 + p.stir * .007), short = 1 - p.bow * .75;
      for (const [dx, up, len] of [[-.04, .024, .026], [-.022, .048, .03], [.002, .056, .032], [.024, .046, .026], [.04, .022, .022]]) {
        const root = [p.head[0] + dx * .7 + Math.sin(p.nod) * up * .6, p.head[1] + Math.cos(p.nod) * up * .8];
        curve(root, [root[0] + dx * .4 * short + flick * .4, root[1] + len * .7 * short], [root[0] + dx * .9 * short + flick * 1.4, root[1] + len * .5 * short + Math.abs(flick) * .2], .012, .002, 3);
      }
      for (const s of [-1, 1]) {
        const a = arm(p, s); curve(a.sh, a.c, a.h, .037, .013, 5);
        const dir = Math.atan2(a.h[1] - a.c[1], a.h[0] - a.c[0]) + (s < 0 ? Math.sin(p.t * 4.3 + 1) * .5 * p.live : 0);
        limb(a.h, [a.h[0] + Math.cos(dir) * .03, a.h[1] + Math.sin(dir) * .03], .019, .013);
        if (s < 0) for (const fan of [-.75, .05, .7]) limb([a.h[0] + Math.cos(dir) * .02, a.h[1] + Math.sin(dir) * .02], [a.h[0] + Math.cos(dir + fan) * .062, a.h[1] + Math.sin(dir + fan) * .062], .008, .0035);
      }
      return caps;
    }
    const body = sheet(), tiny = sheet(), small = sheet();
    function figure(g, at, p, caps, put, alpha, dpr) {
      const H = at.H, x = at.gx - H * .8, y = at.gy - H * 1.3, w = H * 1.6, h = H * 1.5, W = Math.ceil(w * dpr), Hh = Math.ceil(h * dpr);
      if (body.c.width !== W || body.c.height !== Hh) { body.c.width = W; body.c.height = Hh; tiny.c.width = Math.ceil(W / 6); tiny.c.height = Math.ceil(Hh / 6); small.c.width = Math.ceil(W / 1.6); small.c.height = Math.ceil(Hh / 1.6); }
      const b = body.g; b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "source-over"; b.globalAlpha = 1; b.clearRect(0, 0, W, Hh); b.setTransform(dpr, 0, 0, dpr, -x * dpr, -y * dpr);
      const warm = b.createLinearGradient(0, at.gy - H, 0, at.gy);
      [[0, "255,216,142"], [.45, "248,170,78"], [.75, "214,118,46"], [1, "150,72,30"]].forEach(([k, c]) => warm.addColorStop(k, `rgb(${c})`));
      b.fillStyle = warm;
      for (const c of caps) { const [ax, ay] = put(c[0], c[1]), [bx, by] = put(c[2], c[3]); capsule(b, [ax, ay, bx, by, c[4] * H, c[5] * H]); }
      // the waist of the coat is one cloth between the two tails
      const [l, r] = tails(p), at2 = q => put(q[0], q[1]);
      b.beginPath(); b.moveTo(...at2([p.hip[0] - .05, p.hip[1] + .06])); b.quadraticCurveTo(...at2(l.mid), ...at2(bez(l.root, l.mid, l.tip, .9)));
      b.quadraticCurveTo(...at2([p.hip[0] - p.flow * .8, lerp(.23, .36, p.bow)]), ...at2(bez(r.root, r.mid, r.tip, .9))); b.quadraticCurveTo(...at2(r.mid), ...at2([p.hip[0] + .05, p.hip[1] + .06])); b.closePath(); b.fill();
      // thinner towards the feet; the great fan on the tower lights the side that faces it
      b.globalCompositeOperation = "destination-in";
      const fade = b.createLinearGradient(0, at.gy - H * .42, 0, at.gy + H * .02); fade.addColorStop(0, "rgba(0,0,0,1)"); fade.addColorStop(1, `rgba(0,0,0,${.34 + .4 * p.bow})`); b.fillStyle = fade; b.fillRect(x, y, w, h);
      b.globalCompositeOperation = "source-atop";
      const side = b.createLinearGradient(put(-.18, 0)[0], 0, put(.18, 0)[0], 0);
      side.addColorStop(0, "rgba(96,40,12,.4)"); side.addColorStop(.48, "rgba(120,48,18,.1)"); side.addColorStop(1, "rgba(255,226,150,.75)");
      b.fillStyle = side; b.fillRect(x, y, w, h); b.globalCompositeOperation = "source-over";
      b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "destination-out"; b.globalAlpha = .42; const grit = b.createPattern(noise, "repeat"); grit.setTransform?.(new DOMMatrix().scale(1.5 * dpr)); b.fillStyle = grit; b.fillRect(0, 0, W, Hh);
      b.globalCompositeOperation = "source-over"; b.globalAlpha = 1;
      const lay = (s, a) => { s.g.clearRect(0, 0, s.c.width, s.c.height); s.g.drawImage(body.c, 0, 0, s.c.width, s.c.height); g.globalAlpha = a; g.drawImage(s.c, x, y, w, h); };
      lay(tiny, alpha * .72); lay(small, alpha * .56); g.globalAlpha = alpha * .24; g.drawImage(body.c, x, y, w, h); g.globalAlpha = 1;
    }
    function orb(g, x, y, R, a, face, open, smile, look) {
      glow(g, RUST, x, y, R * 2.4, R * 2.4, a * .42); glow(g, AMBER, x, y, R * 1.6, R * 1.6, a * .7);
      glow(g, HONEY, x, y, R * 1.15, R * 1.15, a * .66); glow(g, LAMP, x - R * .08, y - R * .1, R * .9, R * .9, a * .3);
      return () => {
        if (a <= .01 || face <= .01) return;
        gaze(g, FACE, x, y, R, Math.min(1, face * a * 1.15), open, smile, look);
      };
    }
    // A small firework of soft grains: it opens, hangs, and sifts down.
    function burst(g, x, y, R, age, seed) {
      if (age <= 0 || age >= 1.7) return;
      const open = .45 + .55 * (1 - Math.pow(1 - clamp(age / .75), 3)), fade = (1 - ramp(age, .55, 1.7)) * ramp(age, 0, .22);
      glow(g, DEEPGOLD, x, y + age * R * .1, R * .95, R * .95, (1 - ramp(age, .25, .9)) * ramp(age, .05, .45) * .4);
      glow(g, BRIGHT, x, y, R * .2, R * .2, (1 - ramp(age, 0, .18)) * .3);
      for (const p of sparks) {
        const an = (p.i / sparks.length + seed * .137) * TAU + p.a * .25, far = R * (p.i % 3 ? .82 + p.b * .2 : .38 + p.b * .25);
        for (let k = 0; k < 4; k++) {
          const o = clamp(open - k * .06), px = x + Math.cos(an) * far * o, py = y + Math.sin(an) * far * o * .94 + age * age * R * (.12 + p.c * .1);
          const tw = .7 + .3 * Math.sin(age * (14 + p.d * 12) + p.e * 30);
          grain(g, k ? DEEPGOLD : p.e > .6 ? BRIGHT : FLAME, px, py, Math.max(1, R * (.04 - k * .007)) * (.7 + p.d * .6), fade * tw * (k ? .5 - k * .1 : .95));
        }
      }
    }
    return {
      dur: { show: DUR }, still: 7.3,
      pics: {
        "": { w: 1920, h: 1080, stand: [1035, 345], H: 232, R: 40, sky: [[1190, 120], [930, 205], [1190, 300], [965, 100]], burst: 105, unit: [[930, 462], [1740, 428], [1767, 466], [1767, 773], [932, 773]] },
        "-m": { w: 960, h: 690, stand: [268, 262], H: 178, R: 30, sky: [[405, 140], [180, 175], [430, 232], [215, 100]], burst: 70, unit: [[184, 364], [820, 336], [840, 368], [840, 606], [184, 606]] },
      },
      place(G, P) {
        let H = P.H * G.k, R = Math.max(17, P.R * G.k), [gx, gy] = G.pt(P.stand[0], P.stand[1]); const B = P.burst * G.k;
        if (gy - H * 1.14 < G.S[1] || gx - H * .5 < G.words || gx + H * .6 > G.S[2]) {
          // a narrow column: smaller, further right on the same skyline
          if (!column(G)) return null;
          for (H = 120; H >= 76; H -= 2) { gx = G.S[2] - H * .66; if (gx - H * .5 >= G.words && gy - H * 1.14 >= G.S[1] && !onUnit(G, P, gx - H * .4, gy - H * 1.1, gx + H * .4, gy)) break; }
          if (H < 76) return null;
          R = Math.max(17, Math.min(R, H * .23));
        }
        const sky = P.sky.map(q => { const s = G.pt(q[0], q[1]); return [clamp(s[0], G.words + B * .9, G.S[2] - B * 1.1), Math.max(s[1], G.S[1] + B * .9)]; });
        const x = gx, y = gy - H * .62, xs = [gx - H * .9, gx + H * .9, ...sky.flatMap(s => [s[0] - B * 1.2, s[0] + B * 1.2])], ys = [gy - H * 1.3, gy + H * .25, ...sky.flatMap(s => [s[1] - B * 1.2, s[1] + B * 1.45])];
        return { x, y, R, H, B, gx, gy, sky, zone: Math.max(46, R * 2.4), layers: [{ name: "glow", r: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }] };
      },
      draw({ ctx, at, t, v, look, still, dpr, shy }) {
        const g = ctx.glow, { R, H } = at, now = still ? 7.3 : t, p = pose(now), caps = pieces(p); g.globalCompositeOperation = "source-over";
        const put = (x, y) => [at.gx + x * H, at.gy - y * H];
        const born = still ? 1 : ramp(t, 0, 1.0), leave = still ? 0 : ramp(t, T.go + 1.25, DUR - .1);
        const first = t < 6, bob = Math.sin(t * 2.4) * R * .08;
        const cx = at.x + shy[0] + (1 - born) * R * .9 + leave * R * 1.4, cy = at.y + shy[1] + bob + (1 - born) * R * 1.2 - leave * R * .7;
        const ball = still ? 0 : first ? ramp(t, .05, .8) * (1 - ramp(t, T.gather, T.gather + .7)) : ramp(t, T.go + .3, T.go + .9) * (1 - ramp(t, DUR - .6, DUR - .05));
        const face = still ? 0 : first ? ramp(t, .9, 1.2) * (1 - ramp(t, T.gather - .1, T.gather + .2)) : ramp(t, T.go + .7, T.go + .95) * (1 - ramp(t, DUR - .7, DUR - .4));
        const open = first ? ramp(t, 1.05, 1.4) * blink(t, 2.05) : 1 - ramp(t, T.go + 1.15, T.go + 1.3);
        const smile = first ? .4 + .5 * ramp(t, 2.15, 2.6) : .95;
        const here = still ? 1 : ramp(t, T.gather + .45, T.gather + 1.15) * (1 - ramp(t, T.go, T.go + .7));
        if (!still) SHOTS.forEach(([when, k, size], i) => { const s = at.sky[v ? k ^ 1 : k]; burst(g, s[0], s[1], at.B * size, t - when, i); });
        if (here > 0) figure(g, at, p, caps, put, here * .95, dpr);
        const faceDraw = ball > .01 ? orb(g, cx, cy, R * (.6 + .4 * born) * (1 - leave * .35), ball * .88, face, open, smile, look) : null;
        const total = caps.reduce((n, c) => (c.w = (Math.hypot(c[2] - c[0], c[3] - c[1]) + (c[4] + c[5]) * .5) * (c[4] + c[5]) * (c[6] ? .6 : 1), n + c.w), 0);
        let ci = 0, acc = caps[0].w / total;
        for (const s of swarm) {
          const share = (s.i + .5) / swarm.length; while (share > acc && ci < caps.length - 1) acc += caps[++ci].w / total;
          const q = s.a < .8 ? Math.sqrt(s.b) * 1.04 : 1 + s.b * s.b * .8, an = s.c * TAU + t * (s.d - .5) * 1.3, tw = .62 + .38 * Math.sin(t * (3 + s.e * 6) + s.d * 30);
          let x = cx + Math.cos(an) * q * R, y = cy + Math.sin(an) * q * R, size = .9 + s.e * R * .062;
          let a = (still ? 0 : first ? ramp(t, s.d * .4, s.d * .4 + .45) : 1 - ramp(t, DUR - .7 + s.d * .2, DUR - .1)) * .7;
          const e = still ? 1 : smooth(clamp((ramp(t, T.gather, T.gather + 1.25) - s.d * .3) / .7)) * (1 - smooth(clamp((ramp(t, T.go, T.go + 1.1) - s.c * .3) / .7)));
          if (e > 0) {
            const c = caps[ci], u = s.a, dx = c[2] - c[0], dy = c[3] - c[1], len = Math.hypot(dx, dy) || 1, m = s.b * 2 - 1, r = lerp(c[4], c[5], u) * 1.08;
            const low = 1 - clamp((c[1] + dy * u) / .45), loose = low * low * .05 + (s.e > .94 ? .03 : 0);          // coming apart into grains below
            const [tx, ty] = put(c[0] + dx * u - dy / len * r * m + Math.sin(s.d * 71) * loose, c[1] + dy * u + dx / len * r * m + Math.cos(s.c * 53) * loose);
            const swirl = Math.sin(Math.PI * e) * R * (.5 + s.e);
            x = lerp(x, tx + Math.sin(t * 6 + s.d * 50) * .8, e) + Math.cos(s.c * TAU + e * 4) * swirl * .6; y = lerp(y, ty, e) + Math.sin(s.c * TAU + e * 4) * swirl * .6;
            a = lerp(a, (s.d > .7 ? .9 : s.d > .3 ? .62 : .36) * (1 - low * .25), e); size = lerp(size, .6 + s.e * s.e * H * .012, e);
          }
          grain(g, s.e > .86 ? LAMP : s.e > .45 ? HONEY : s.e > .2 ? AMBER : RUST, x, y, size * 1.4, a * tw * .85);
        }
        // grains the coat's tails leave behind as they swing
        if (here > 0 && !still) {
          const past = Array.from({ length: 8 }, (_, k) => tails(pose(t - .06 - k * .11)));
          for (const s of shed) {
            const k = s.i % 8, q = past[k][s.i & 16 ? 1 : 0], age = (k + s.a) / 8, [x, y] = put(...bez(q.root, q.mid, q.tip, .8 + s.b * .2));
            grain(g, s.c > .6 ? HONEY : s.c > .25 ? AMBER : RUST, x + (s.d - .5) * H * .08 * (.3 + age), y + (s.e - .5) * H * .05 + age * age * H * .13, .9 + s.e * H * .009, here * (1 - age) * .75);
          }
        }
        if (here > 0) {
          // the baton, and the stroke it leaves in the air
          g.globalCompositeOperation = "lighter";
          if (!still) {
            const path = Array.from({ length: 20 }, (_, k) => put(...baton(pose(t - k * .02)).tip));
            for (let k = 18; k > 0; k--) {
              const [x, y] = path[k], [x0, y0] = path[k + 1], fast = clamp(Math.hypot(x - x0, y - y0) / (H * .024));
              for (let j = 0; j < 5; j++) { const u = j / 5; grain(g, k < 7 ? LAMP : HONEY, lerp(x, x0, u), lerp(y, y0, u), H * .016 * (1 - k / 24), here * fast * (1 - k / 19) * .5); }
            }
          }
          const rod = baton(p);
          const [hx, hy] = put(...rod.hand), [tx, ty] = put(...rod.tip);
          for (let i = 0; i <= 16; i++) { const u = i / 16; grain(g, LAMP, lerp(hx, tx, u), lerp(hy, ty, u), 1 + H * .006 * (1 - u * .4), here * .66); }
          glow(g, LAMP, tx, ty, H * .05, H * .05, here * .85); grain(g, LAMP, tx, ty, 1.6 + H * .011, here);
          for (const s of glint) {
            const c = caps[s.i % caps.length], dx = c[2] - c[0], dy = c[3] - c[1], len = Math.hypot(dx, dy), r = lerp(c[4], c[5], s.a) * (.9 + .25 * s.c), side = s.d > .5 ? 1 : -1;
            const [x, y] = len < .01 ? put(c[0] + Math.cos(s.b * TAU) * r, c[1] + Math.sin(s.b * TAU) * r) : put(c[0] + dx * s.a - dy / len * r * side, c[1] + dy * s.a + dx / len * r * side);
            grain(g, s.e > .6 ? LAMP : HONEY, x + Math.sin(t * 2 + s.d * 40), y + Math.cos(t * 1.7 + s.b * 40), .7 + s.e * H * .008, here * Math.max(0, Math.sin(t * (1.5 + s.c * 3) + s.b * 30)) * .6 * (c[6] ? .2 : 1));
          }
          g.globalCompositeOperation = "source-over";
        }
        if (!still) for (const m of motes) {
          const age = clamp((t - T.go - .1 - m.a * .6) / 1.2); if (age <= 0 || age >= 1) continue;
          grain(g, m.c > .5 ? HONEY : RUST, at.gx + (m.b - .5) * H * .5, at.gy - H * (.1 + m.d * .8) - age * H * .12, 1.2 + m.e * H * .007, Math.sin(Math.PI * age) * .6);
        }
        faceDraw?.();
        g.globalAlpha = 1;
      },
    };
  })();

  // ---- Tulā: the ringed planet peeks, its ring tips into a grin, and a moth of light calls on it ---------------------------
  const tula = (() => {
    const DUR = 12.2;
    const CREAM = "255,232,188", GOLD = "255,196,108", TAN = "214,164,96", BROWN = "62,34,16";
    const ringDust = grains(520, 241), swarm = grains(420, 251), fluff = grains(150, 257), trail = grains(90, 263), air = grains(40, 269);
    // The planet's face. `look` leans the eyes.
    function face(g, at, t, a, open, smile, mouthA, look) {
      if (a <= .01) return;
      const { x: X, y: Y, R } = at, small = R < 34, ex = small ? .34 : .31, rx = R * (small ? .14 : .115), ry = R * (small ? .21 : .175), y = Y - R * .3;
      glow(g, "255,208,140", X, Y - R * .14, R * .98, R * .86, a * (small ? .5 : .38));
      for (const s of [-1, 1]) glow(g, "120,70,34", X + s * R * ex + look[0] * R * .07, y + look[1] * R * .05, rx * 2.1, ry * 1.7, a * .42 * clamp(open + .3));
      const features = grow => p => {
        p.fillStyle = p.strokeStyle = grow ? "rgb(128,78,38)" : `rgb(${BROWN})`;
        for (const s of [-1, 1]) eye(p, X + s * R * ex + look[0] * R * .07, y + look[1] * R * .05, rx + R * grow, ry + R * grow, open);
        if (mouthA > .02) { p.globalAlpha = mouthA; mouth(p, [X - R * .24, Y + R * .14, X + R * .01, Y + R * (.16 + smile * .22), X + R * .24, Y + R * (.13 - smile * .03)], R * (.038 + grow)); p.globalAlpha = 1; }
      };
      soft(g, X - R, Y - R, R * 2, R * 2, .3, a * .6, features(.04), .25);
      soft(g, X - R, Y - R, R * 2, R * 2, .62, a * .9, features(0), .34);
      if (small) soft(g, X - R, Y - R, R * 2, R * 2, .9, a * .7, features(0), .2);
      if (open > .5) for (const s of [-1, 1]) grain(g, CREAM, X + s * R * ex + look[0] * R * .12 - rx * .25, y - ry * .38 + look[1] * R * .08, Math.max(1.2, rx * .5), a * .95);
    }
    // The painted ring is the only ring. Each frame it is lifted off the film (what lies behind it is rebuilt from the
    // pixels just above and below) and laid back bent. Unbent, the two add up to the film again, so nothing jumps.
    const bent = sheet(), lift = { c: document.createElement("canvas") };
    // How far the bent ring has dropped at u (-1 left end, 1 right end), in desktop picture pixels: middle down, ends curled up.
    // `load` is what the visitor's weight adds, most where it sits (PERCH_U).
    let load = 0;
    const PERCH_K = .9;
    let PERCH_U = -.67, PERCH = Math.acos(PERCH_U / PERCH_K);
    const drop = (u, g) => g * (19 - 45 * (.55 * u * u + .45 * u * u * u * u)) + load * Math.exp(-(((u - PERCH_U) / .42) ** 2));
    const slim = g => 1 - .13 * g;
    // A point of the ring (th round it, k out from the planet's centre) as it lies when bent by g, in room pixels.
    function spot(at, th, k, g) {
      const [cx, cy, a, b, tilt] = at.band, x = Math.cos(th) * k * a, u = clamp(x / a, -1.08, 1.08);
      return at.pt(cx + x * slim(g), cy + x * tilt + Math.sin(th) * k * b + drop(u, g) * at.unit_);
    }
    // Which pixels the ring covers, and which four pixels stand in for each of them. Once per start.
    function cutting(P) {
      const [cx, cy, a, b, tilt] = P.band, [ox, oy, R] = P.disc, z = b / 18.8;
      const x0 = Math.floor(cx - a - 16 * z), y0 = Math.floor(cy - 80 * z), W = Math.ceil(a * 2 + 32 * z), H = Math.ceil(158 * z), n = W * H;
      const M = new Float32Array(n), from = new Int32Array(n * 4), part = new Float32Array(n * 4), disc = new Float32Array(n);
      const index = (x, y) => clamp(Math.round(y - y0), 0, H - 1) * W + clamp(Math.round(x - x0), 0, W - 1);
      for (let j = 0, i = 0; j < H; j++) for (let ix = 0; ix < W; ix++, i++) {
        const x = x0 + ix, y = y0 + j, line = cy + (x - cx) * tilt, X = (x - cx) / (a + 4 * z);
        const c = disc[i] = clamp(R - Math.hypot(x - ox, y - oy) + .5);
        if (Math.abs(X) >= 1) continue;
        const half = (b + 3.5 * z) * Math.sqrt(1 - X * X) + 1.5 * z;
        [false, true].forEach((planet, side) => {          // in the sky the whole oval goes; on the planet only the near arc
          const share = planet ? c : 1 - c; if (share <= 0) return;
          const top = planet ? line + 2.5 * z : line - half, low = line + Math.max(half, 4.5 * z), h = low - top;
          const m = clamp((y - top) / (2.5 * z) + 1) * clamp((low - y) / (2.5 * z) + 1); if (m <= 0) return;
          const t = smooth(clamp((y - top) / h));
          [2 * top - y - 1.5 * z, 2 * low - y + 1.5 * z].forEach((sy, q) => {
            let sx = x; const dy = sy - oy, w = Math.abs(dy) < R ? Math.sqrt(R * R - dy * dy) : 0;
            if (planet) sx = ox + clamp((x - ox) / Math.max(1, Math.sqrt(Math.max(0, R * R - (y - oy) ** 2))), -.96, .96) * w;          // as far out on the globe as the pixel it stands in for
            else if (Math.abs(x - ox) < w + 2) sx = ox + (x < ox ? -1 : 1) * (w + 2);
            from[i * 4 + side * 2 + q] = index(sx, sy); part[i * 4 + side * 2 + q] = share * m * (q ? t : 1 - t);
          });
          M[i] += share * m;
        });
      }
      return { x0, y0, W, H, z, M, from, part, disc, ring: new Float32Array(n * 4), under: new Float32Array(n * 3), out: new ImageData(W, H) };
    }
    // Lay the ring, bent by g, over what lies behind it. `src` is the film (or the still picture).
    function bend(P, c, src, g) {
      const { x0, y0, W, H, z, M, from, part, disc, ring, under, out } = c, [cx, cy, a, , tilt] = P.band, [ox, , R] = P.disc;
      if (lift.c.width !== W || lift.c.height !== H) { lift.c.width = bent.c.width = W; lift.c.height = bent.c.height = H; }
      lift.g ||= lift.c.getContext("2d", { willReadFrequently: true });
      const k = (src.videoWidth || src.naturalWidth) / P.w;
      lift.g.drawImage(src, x0 * k, y0 * k, W * k, H * k, 0, 0, W, H);
      const C = lift.g.getImageData(0, 0, W, H).data, D = out.data;
      // the ring as colour and cover, and the picture without it
      for (let i = 0, n = W * H; i < n; i++) {
        const m = M[i], p = i * 4;
        if (!m) { ring[p] = ring[p + 1] = ring[p + 2] = ring[p + 3] = 0; continue; }
        let al = 0;
        for (let ch = 0; ch < 3; ch++) {
          let v = C[p + ch] * (1 - m);
          for (let q = 0; q < 4; q++) if (part[p + q]) v += part[p + q] * C[from[p + q] * 4 + ch];
          const d = C[p + ch] - v; under[i * 3 + ch] = v;
          al = Math.max(al, Math.abs(d) / 46, d > 0 ? d / (256 - v) : -d / (v + 1));
        }
        al = Math.min(1, al); ring[p + 3] = al;
        for (let ch = 0; ch < 3; ch++) ring[p + ch] = C[p + ch] - (1 - al) * under[i * 3 + ch];
      }
      const s = slim(g), sz = 1 / z, warm = .55 * g, more = .3 * g, px = [0, 0, 0, 0];
      for (let j = 0, i = 0; j < H; j++) for (let ix = 0; ix < W; ix++, i++) {
        const x = x0 + ix, y = y0 + j, p = i * 4, xs = cx + (x - cx) / s, u = clamp((xs - cx) / a, -1.08, 1.08), off = drop(u, g) * z;
        const fx = xs - x0, fy = y - off - y0, inside = disc[i];
        px[0] = px[1] = px[2] = px[3] = 0;
        if (fx >= 0 && fy >= 0 && fx < W - 1 && fy < H - 1) {
          const lx = fx | 0, ly = fy | 0, tx = fx - lx, ty = fy - ly, q = (ly * W + lx) * 4;
          for (let ch = 0; ch < 4; ch++) px[ch] = (ring[q + ch] * (1 - tx) + ring[q + 4 + ch] * tx) * (1 - ty) + (ring[q + W * 4 + ch] * (1 - tx) + ring[q + W * 4 + 4 + ch] * tx) * ty;
        }
        if (inside && px[3]) {                                  // the far arc stays behind the planet
          const hide = 1 - inside * smooth(clamp(.5 - (y - off - (cy + (xs - cx) * tilt)) * sz / 4));
          px[0] *= hide; px[1] *= hide; px[2] *= hide; px[3] *= hide;
        }
        if (inside && px[3]) {                                  // the dim parts lifted off the sky would sit on the globe as a dark block
          const moved = inside * (1 - disc[clamp(Math.round(fy), 0, H - 1) * W + clamp(Math.round(fx), 0, W - 1)]);
          if (moved) { const keep = 1 - moved * (1 - smooth(clamp(((px[0] * .3 + px[1] * .55 + px[2] * .15) / px[3] - 55) / 75))); px[0] *= keep; px[1] *= keep; px[2] *= keep; px[3] *= keep; }
        }
        if (px[3] && g > 0) {                                   // near-black crumbs of the lifting would travel with it as specks
          const keep = 1 - ramp(g, 0, .12) * (1 - smooth(clamp(((px[0] * .3 + px[1] * .55 + px[2] * .15) / px[3] - 10) / 28)));
          px[0] *= keep; px[1] *= keep; px[2] *= keep; px[3] *= keep;
        }
        if (px[3] > 0 && g > 0) {                               // it warms to gold as it bends
          const lum = (px[0] * .3 + px[1] * .55 + px[2] * .15) / px[3], gold = Math.min(1.5, lum / 150) * px[3];
          px[0] = lerp(px[0], 255 * gold, warm); px[1] = lerp(px[1], 196 * gold, warm); px[2] = lerp(px[2], 108 * gold, warm);
          const grow = Math.min(1 / px[3], 1 + more); px[0] *= grow; px[1] *= grow; px[2] *= grow; px[3] *= grow;
        }
        // the soft shadow it lays on the planet, just under the near arc
        let shade = 0;
        if (inside && g > 0) {
          const low = cy + (xs - cx) * tilt + off + (18.8 * z) * Math.sqrt(Math.max(0, 1 - u * u)), d = (y - low - 7 * z) / (7 * z);
          if (d > -2.5 && d < 2.5) shade = .5 * g * inside * Math.exp(-d * d) * clamp((R - Math.abs(x - ox)) / (10 * z));
        }
        const m = M[i], below = 1 - px[3], alpha = 1 - below * (1 - m) * (1 - shade);
        if (alpha <= .002) { D[p + 3] = 0; continue; }
        // what has to be painted over the film to reach: ring over (shadow over (rebuilt picture))
        const keep = below * (1 - shade) * (1 - m);
        for (let ch = 0; ch < 3; ch++) {
          const base = m ? under[i * 3 + ch] : C[p + ch];
          const want = px[ch] + below * (base * (1 - shade) + (ch === 0 ? 46 : ch === 1 ? 27 : 14) * shade);
          D[p + ch] = (want - keep * C[p + ch]) / alpha;
        }
        D[p + 3] = 255 * alpha;
      }
      bent.g.putImageData(out, 0, 0);
      return bent.c;
    }
    // The light that lives in the ring: it rides on the near arc wherever that is.
    function ring(g, at, t, grin, a, jolt) {
      if (a <= .01) return;
      const { x: X, y: Y, R } = at, inPlanet = (x, y) => (x - X) ** 2 + (y - Y) ** 2 < R * R * .98;
      const arc = (p, from, to, k) => { p.beginPath(); for (let i = 0; i <= 36; i++) { const [x, y] = spot(at, lerp(from, to, i / 36), k, grin); i ? p.lineTo(x, y) : p.moveTo(x, y); } p.stroke(); };
      const low = spot(at, Math.PI / 2, 1, grin)[1], high = spot(at, 0, 1, grin)[1], box = [X - at.rx - R * .4, high - R * .6, at.rx * 2 + R * .8, low - high + R * 1.2];
      soft(g, ...box, .32, a * (.14 + .34 * grin), p => { p.strokeStyle = `rgb(${GOLD})`; p.lineWidth = R * .17; arc(p, .03, Math.PI - .03, .82); });
      soft(g, ...box, .9, a * (.1 + .3 * grin), p => {
        p.strokeStyle = `rgb(${CREAM})`;
        for (let i = 0; i < 24; i++) { const u = (i + .5) / 24, w = Math.sin(Math.PI * u); p.lineWidth = Math.max(.8, R * (.015 + .06 * w * w)); arc(p, u * Math.PI - .09, u * Math.PI + .09, .8); }
      }, .2);
      for (const d of ringDust) {
        const th = d.i % 3 ? d.a * TAU + t * .05 : .08 + d.a * (Math.PI - .16), k = d.b < .6 ? .92 + (d.c - .5) * .12 : .72 + (d.c - .5) * .1, [x, y] = spot(at, th, k, grin), back = Math.sin(th) < 0;
        if (back && inPlanet(x, y)) continue;
        const tw = .65 + .35 * Math.sin(t * (2 + d.e * 5) + d.d * 30), corner = Math.abs(Math.cos(th));
        const hop = Math.abs(Math.cos(th) * k - PERCH_U) < .4 ? jolt * d.e * R * .08 : 0;               // shaken loose by the landing
        grain(g, d.e > .8 ? CREAM : d.e > .3 ? GOLD : TAN, x, y - hop + (d.d - .5) * R * .05, .7 + d.e * R * .03, a * tw * (back ? .3 : .85 - corner * corner * .25) * (.45 + .55 * grin));
      }
      for (const s of [-1, 1]) { const [x, y] = spot(at, s > 0 ? .02 : Math.PI - .02, .97, grin); glow(g, GOLD, x, y, R * .26, R * .2, a * grin * .5); grain(g, CREAM, x, y, R * .055, a * grin * .85); }
    }
    // The visitor: a third moth of the scene's own kind, smaller, seen from the side. Its sheet is cut from the left moth's
    // film (cells 0-2 at rest with 9 and 10 half-way between them, 3-8 one wingbeat, 11 wings raised). Points are in cell pixels, the moth facing right.
    const SHEET = { src: "3d/story/tula/visitor.webp?v=1", cols: 4, w: 190, h: 180, feet: [109, 145], body: [118, 122], span: 174 };
    const LEGS = [[[122, 128], [126, 137], [123, 145], [127, 147]], [[108, 133], [112, 142], [106, 150], [110, 152]], [[97, 140], [96, 148], [90, 153], [94, 156]]];
    const TOUCH = 6.62, LEAVE = 8.92, TURN = LEAVE + .42, STIR = [0, 9, 1, 10, 2];
    const cell = sheet();
    let art = null, dots = null, sizes = [];      // the sheet, points on the resting moth, and the sheet again at half and quarter size
    function summon() {
      if (art) return;
      const img = art = new Image(); img.src = SHEET.src;
      img.decode().then(() => {
        const c = document.createElement("canvas"); c.width = SHEET.w; c.height = SHEET.h;
        const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
        const d = g.getImageData(0, 0, SHEET.w, SHEET.h).data, all = [];
        for (let y = 0; y < SHEET.h; y += 2) for (let x = 0; x < SHEET.w; x += 2) if (d[(y * SHEET.w + x) * 4 + 3] > 120) all.push([x, y]);
        // smaller copies, each made from the one before: drawn far below its size in one step the fur and veins would shimmer
        // warmed a little more golden than the two that live here, once, then halved: drawn far below its size in one
        // step the fur and veins would shimmer
        sizes = [];
        for (let i = 0; i < 3; i++) {
          const from = sizes[i - 1] || img, small = document.createElement("canvas"); small.width = i ? from.width >> 1 : img.width; small.height = i ? from.height >> 1 : img.height;
          const h = small.getContext("2d"); h.imageSmoothingQuality = "high"; h.drawImage(from, 0, 0, small.width, small.height);
          if (!i) { h.globalCompositeOperation = "source-atop"; h.globalAlpha = .13; h.fillStyle = "rgb(255,184,72)"; h.fillRect(0, 0, small.width, small.height); }
          sizes.push(small);
        }
        dots = all.length ? all : null;
      }).catch(() => { art = null; });
    }
    // What the ring carries at time s (desktop picture pixels): it gives, swings back once, rests; a spring when it is let go.
    function weight(s) {
      if (s < TOUCH) return 0;
      let w;
      if (s < LEAVE) { const u = s - TOUCH; w = 5 * (1 - Math.exp(-u / .07)) + 6 * Math.exp(-u / .3) * Math.sin(TAU * u / .62) + 3 * ramp(s, LEAVE - .2, LEAVE); }
      else { const u = s - LEAVE; w = 8 * Math.exp(-u / .06) - 6 * Math.exp(-u / .3) * Math.sin(TAU * u / .55); }
      return w * (1 - ramp(s, 9.8, 10.05));
    }
    const jolting = s => [TOUCH, LEAVE].reduce((j, at) => { const u = s - at; return u > 0 && u < .9 ? j + Math.exp(-u / .2) * Math.abs(Math.sin(TAU * u / .36)) : j; }, 0);
    // How the moth is placed: its feet at (x, y), scaled, tipped nose down by `tilt`, mirrored by `face` once it turns away.
    function pose(at, x, y, scale, tilt, face) {
      const c = Math.cos(tilt), n = Math.sin(tilt);
      return { x, y, scale, tilt, face, map: ([u, v]) => { const a = (u - SHEET.feet[0]) * scale, b = (v - SHEET.feet[1]) * scale; return [x + face * (a * c - b * n), y + a * n + b * c]; } };
    }
    // Two neighbouring frames mixed by f; composed again only when the picture changes.
    function frame(i, j, f, shown) {
      const level = shown < .3 ? 2 : shown < .6 ? 1 : 0, mix = Math.round(f * 12) / 12, key = [i, j, mix, level].join();
      if (cell.key === key) return;
      const src = sizes[level], w = SHEET.w / (1 << level), h = SHEET.h / (1 << level), { cols } = SHEET, g = cell.g;
      if (cell.c.width !== Math.ceil(w)) { cell.c.width = Math.ceil(w); cell.c.height = Math.ceil(h); }
      cell.key = key; cell.w = w;
      g.globalCompositeOperation = "source-over"; g.clearRect(0, 0, cell.c.width, cell.c.height);
      g.globalAlpha = 1 - mix; g.drawImage(src, i % cols * w, Math.floor(i / cols) * h, w, h, 0, 0, w, h);
      if (mix > 0) { g.globalCompositeOperation = "lighter"; g.globalAlpha = mix; g.drawImage(src, j % cols * w, Math.floor(j / cols) * h, w, h, 0, 0, w, h); }
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    }
    function creature(g, p, t, a, settled) {
      if (a <= .01) return;
      const [bx, by] = p.map(SHEET.body), w = SHEET.span * p.scale;
      glow(g, GOLD, bx, by, w * .7, w * .6, a * .24);
      g.save(); g.translate(p.x, p.y); g.scale(p.face, 1); g.rotate(p.tilt);
      const up = SHEET.w * p.scale / cell.w, box = [-SHEET.feet[0] * p.scale, -SHEET.feet[1] * p.scale, cell.c.width * up, cell.c.height * up];
      g.globalAlpha = a * .98; g.drawImage(cell.c, ...box);
      g.globalCompositeOperation = "lighter"; g.globalAlpha = a * .15; g.drawImage(cell.c, ...box);
      g.restore(); g.globalAlpha = 1;
      if (settled > .01) {                                          // sitting: its legs are lined in, or they are lost against the lit ring
        g.lineCap = g.lineJoin = "round";
        for (const [color, wide] of [["rgb(84,42,14)", 3.4], ["rgb(255,206,128)", 1.2]]) {
          g.strokeStyle = color; g.lineWidth = Math.max(.7, wide * p.scale); g.globalAlpha = a * settled * .9;
          for (const leg of LEGS) { g.beginPath(); leg.forEach((q, i) => i ? g.lineTo(...p.map(q)) : g.moveTo(...p.map(q))); g.stroke(); }
        }
        g.globalAlpha = 1;
      }
      for (const d of fluff) {                                     // a few grains in the fur and along the wings
        const [x, y] = p.map(dots[Math.floor(d.a * dots.length)]);
        grain(g, d.e > .7 ? CREAM : GOLD, x, y, .5 + d.e * w * .012, a * Math.max(0, Math.sin(t * (2 + d.c * 4) + d.d * 30)) * .7);
      }
    }
    // Where its feet are: in from the upper left, down onto the ring's left arm, and away again.
    function flight(at, t) {
      const p = path(at, t);
      if (at.ceil != null) { const free = 1 - ramp(t, TOUCH - .5, TOUCH) * (1 - ramp(t, LEAVE, LEAVE + .5)); p[1] += free * 8 * Math.log1p(Math.exp((at.ceil - p[1]) / 8)); }
      return p;
    }
    function path(at, t) {
      const { R } = at, perch = spot(at, PERCH, PERCH_K, at.can ? 1 : 0);
      const bez = (a, b, c, d, u) => { const p = 1 - u; return [0, 1].map(i => p * p * p * a[i] + 3 * p * p * u * b[i] + 3 * p * u * u * c[i] + u * u * u * d[i]); };
      const from = [at.x - R * 3.9, at.y - R * 1.0];
      if (t < LEAVE) { const u = 1 - Math.pow(1 - clamp((t - 4.5) / (TOUCH - 4.5)), 2); return bez(from, [from[0] + R * 1.1, from[1] + R * 1.7], [perch[0] - R * .7, perch[1] - R * 1.1], perch, u); }
      const u = smooth(clamp((t - LEAVE) / 1.6)); return bez(perch, [perch[0] - R * .2, perch[1] - R * 1.1], [perch[0] - R * 1.8, perch[1] - R * .3], [at.x - R * 3.5, at.y - R * 1.25], u);
    }
    // The visit at time s: a ball of grains, the grains gathering into the moth, the moth, and back.
    function visit(g, at, s, still, dpr) {
      const born = still ? 1 : ramp(s, 4.4, 4.9), end = still ? 0 : ramp(s, 10.4, 10.95), a = born * (1 - end);
      if (a <= .01) return;
      // to turn for home it comes apart into its grains, and gathers again facing the other way
      const turning = still ? 0 : smooth(clamp(1 - Math.abs(s - TURN) / .19));
      const form = (still ? 1 : ramp(s, 5.0, 5.8) * (1 - ramp(s, 9.95, 10.45))) * (1 - .72 * turning);
      const settled = ramp(s, TOUCH - .2, TOUCH + .05) * (1 - ramp(s, LEAVE, LEAVE + .2));
      const [fx, fy] = flight(at, s), bob = (1 - settled) * (1 - ramp(s, TOUCH - .35, TOUCH) * (1 - ramp(s, LEAVE, LEAVE + .3))) * Math.sin(s * 8.5) * at.w * .05;
      const q0 = spot(at, PERCH + .12, PERCH_K, at.can ? 1 : 0), q1 = spot(at, PERCH - .12, PERCH_K, at.can ? 1 : 0);
      const perched = Math.atan2(q1[1] - q0[1], q1[0] - q0[0]) - .09, flying = s < LEAVE ? .1 + .07 * Math.sin(s * 3.1) : -.08;
      const face = s < TURN ? 1 : -1;
      const p = pose(at, fx, fy + bob, at.w / SHEET.span * (.55 + .45 * Math.max(form, turning)), lerp(flying, perched, settled), face), shown = p.scale * dpr;
      // which frames: wings beating in the air, raised to land and to push off, stirring slowly while it sits
      if (s >= TOUCH && s < LEAVE - .12) { const u = 2 - 2 * Math.cos((s - TOUCH - .2) * TAU / 1.3 * ramp(s, TOUCH, TOUCH + .25)), k = Math.min(3, Math.floor(u)); frame(STIR[k], STIR[k + 1], u - k, shown); }
      else if ((s > TOUCH - .12 && s < TOUCH) || (s >= LEAVE - .12 && s < LEAVE + .04)) frame(11, 11, 0, shown);
      else { const k = 3 + Math.floor(s * 34) % 6; frame(k, k, 0, shown); }
      const [bx, by] = p.map(SHEET.body), ball = at.w * .8;
      if (form < .99) { const k = (1 - form) * a; glow(g, TAN, bx, by, ball * 1.1, ball * 1.1, k * .5); glow(g, GOLD, bx, by, ball * .62, ball * .62, k * .85); glow(g, CREAM, bx, by, ball * .4, ball * .4, k * .6); }
      creature(g, p, s, a * smooth(clamp((form - .3) / .65)), settled);
      for (const d of swarm) {
        const an = d.a * TAU + s * (d.b - .5) * 1.6, q = Math.sqrt(d.c) * (d.d > .85 ? 1.7 : 1), e = smooth(clamp((form - d.d * .3) / .7));
        if (e >= .999) continue;
        const [tx, ty] = p.map(dots[Math.floor(d.e * dots.length)]);
        grain(g, d.e > .8 ? CREAM : d.e > .35 ? GOLD : TAN, lerp(bx + Math.cos(an) * q * ball * .5, tx, e), lerp(by + Math.sin(an) * q * ball * .5, ty, e), .6 + d.e * at.w * .022, a * lerp(.75, .5, e) * (1 - ramp(e, .75, 1)) * (.6 + .4 * Math.sin(s * (3 + d.c * 5) + d.b * 30)));
      }
    }
    return {
      dur: { show: DUR }, still: 7.4,
      pics: {
        "": { w: 1920, h: 1080, sat: [1466, 209, 72], disc: [1459.9, 210, 70.9], band: [1466.3, 214, 186.5, 18.8, -.0322], unit: [[1052, 418], [1120, 395], [1476, 393], [1590, 428], [1586, 806], [1118, 868], [1052, 816]] },
        "-m": { w: 960, h: 690, sat: [610, 91, 50], disc: [614.8, 89.5, 53.5], band: [619.7, 92.6, 139.9, 14.1, -.0322], unit: [[306, 248], [356, 232], [686, 230], [710, 250], [708, 524], [360, 578], [312, 544]] },
      },
      place(G, P) {
        const [x, y] = G.pt(P.sat[0], P.sat[1]), R = P.sat[2] * G.k, rx = P.band[2] * G.k;
        if (y - R * .55 < G.S[1] || x - R * 2.6 < G.words || x + R * 2.2 > G.S[2]) return null;    // the eyes and the grin must be there
        // the visitor's width, kept small enough to sit on the ring under the top of a cropped window
        const w = Math.min(clamp(R * 1.12, 29, 86), Math.max(29, (y + R * .2 - G.S[1]) / .8));
        // ...and it flies below the top edge of the picture, so that nothing of it is cut off flat
        const ceil = G.S[1] + w * 1.15;
        const [cx, cy, a, th] = [P.band[0], P.band[1], P.band[2], P.band[3] / 18.8], lo = G.pt(cx - a - 16 * th, cy - 80 * th), hi = G.pt(cx + a + 16 * th, cy + 78 * th);
        return { x, y, R, rx, w, band: P.band, unit_: th, pt: G.pt, ...(ceil != null && { ceil }), zone: Math.max(46, R * 1.6),
          layers: [{ name: "lifted", r: [lo[0], lo[1], hi[0], hi[1]] }, { name: "glow", r: [x - R * 5.6, y - R * 2.8, x + rx + R * .6, y + R * 2.2] }] };
      },
      prepare(G, P, at) {
        at.P = P; at.img = G.img; at.k = G.k; at.cut = cutting(P); at.can = true;
        // on a phone it sits a little further in, so that the ring's left end still shows past its wings
        PERCH_U = at.w < 40 ? -.62 : -.67; PERCH = Math.acos(PERCH_U / PERCH_K);
        summon();                                      // the visitor's frames: fetched only now that a performance starts
      },
      draw({ ctx, at, t, v, look, still, dpr, shy }) {
        const g = ctx.glow, { x: X, y: Y, R, P, cut } = at; g.globalCompositeOperation = "source-over";
        const s = still ? 7.4 : t;
        const grin = ramp(s, 3.0, 4.4) * (1 - ramp(s, 10.1, 11.3)), show = ramp(s, 2.7, 3.2) * (1 - ramp(s, 11.0, 11.6));
        const faceA = ramp(s, .35, 1.0) * (1 - ramp(s, 11.2, 11.9));
        const glad = ramp(s, 4.2, 4.35) * (1 - ramp(s, 4.95, 5.15)) + ramp(s, 7.0, 7.15) * (1 - ramp(s, 7.8, 8.0));       // eyes shut in delight
        const open = ramp(s, .8, 1.15) * blink(s, 2.3) * blink(s, 9.6) * (1 - glad) * (1 - ramp(s, 11.0, 11.2));
        // the visitor comes if its frames are ready when it is due
        if (still || (at.guest == null && s >= 4.4)) at.guest = !!dots;
        const guest = at.guest === true;
        // on a small screen the same give would hardly show: it is never less than a few screen pixels
        load = guest ? weight(s) * Math.max(1, 5 / (8 * at.unit_ * at.k)) : 0;
        const m = guest ? flight(at, s) : [X, Y];
        // when something else takes the stage the bent ring and all on it go at once, never seen over the painted one
        ctx.lifted.canvas.style.transition = ctx.glow.canvas.style.transition = still ? "" : "none";
        // shy at first: a glance aside and back; later the eyes follow the visitor
        const aside = ramp(s, 1.2, 1.5) * (1 - ramp(s, 2.0, 2.2)), watch = guest ? ramp(s, 4.9, 5.4) * (1 - ramp(s, 10.2, 10.6)) : 0;
        const gaze = [look[0] + aside * (v ? -1 : 1) * -.9 + watch * clamp((m[0] - X) / (R * 2.2), -1, .6), look[1] + aside * .5 + watch * clamp((m[1] - at.w * .3 - Y) / (R * 1.5), -1, 1)];
        const lean = { ...at, x: X + shy[0] * .25, y: Y + shy[1] * .25 };
        // the ring bends; it is drawn under the face and the light
        const bending = at.can ? grin * (1 + .025 * Math.sin(s * 2.1)) : 0;
        if (bending > 0) {
          const room = at.img.closest(".room"), film = at.img.parentElement.querySelector(":scope>video.show");
          try {
            const pic = bend(P, cut, film && film.readyState > 1 ? film : at.img, bending), [px, py] = at.pt(cut.x0, cut.y0), under = ctx.lifted, alpha = ramp(grin, 0, .015);
            const lay = () => { under.globalAlpha = alpha; under.drawImage(pic, px, py, cut.W * at.k, cut.H * at.k); under.globalAlpha = 1; };
            lay();
            // This is the picture itself, not light laid on it, so it also runs on under the see-through Replay button (or
            // the painted ring would still show there): that one rectangle is painted again after the shared clearing.
            const b = room.querySelector(":scope>.story-replay");
            if (b && !b.hidden && b.offsetWidth) queueMicrotask(() => {
              under.save(); under.beginPath(); under.rect(b.offsetLeft - 2, b.offsetTop - 2, b.offsetWidth + 4, b.offsetHeight + 4); under.clip(); under.globalCompositeOperation = "source-over"; lay(); under.restore();
            });
          } catch { at.can = false; }                          // the picture cannot be read: the ring stays as painted
        }
        face(g, lean, s, faceA, open, ramp(s, 2.1, 2.8), ramp(s, 1.6, 2.2) * (1 - ramp(s, 3.0, 3.6)), gaze);
        ring(g, at, s, bending, show, guest && !still ? jolting(s) : 0);
        if (guest) visit(g, at, s, still, dpr);
        if (!still) {
          // dust left along its way
          for (const p of trail) {
            const born0 = 4.6 + p.a * 5.7, age = (s - born0) / (.6 + p.b * .7); if (age <= 0 || age >= 1 || (born0 > 6.5 && born0 < LEAVE) || !guest) continue;
            const [x, y] = flight(at, born0);
            grain(g, p.c > .6 ? CREAM : GOLD, x + (p.d - .5) * at.w * .5, y - at.w * .25 + (p.e - .5) * at.w * .4 + age * at.w * .35, .7 + p.e * at.w * .022, (1 - age) * .65);
          }
          // a few slow motes about the planet
          for (const p of air) {
            const age = (s * .12 + p.a) % 1, an = p.b * TAU, far = R * (1.15 + p.c * .9);
            grain(g, GOLD, X + Math.cos(an) * far, Y + Math.sin(an) * far * .5 - age * R * .3, .8 + p.e * 1.4, faceA * Math.sin(Math.PI * age) * .5);
          }
        }
        g.globalAlpha = 1;
      },
    };
  })();

  // ---- Home: a paper plane of light goes past the airship outside the window ----------------------------------------------
  const home = (() => {
    const DUR = 11.8, T = { gather: 2.9, fly: 3.7, loop: 5.5, out: 7.1, land: 9.3 };
    const HONEY = "255,190,104", LAMP = "255,232,190", AMBER = "232,142,62", RUST = "176,92,42", FACE = { core: "255,238,206", iris: "134,84,44", ink: "38,18,10", glass: "206,118,44" };
    const swarm = grains(520, 271), glint = grains(120, 277), tail = grains(520, 281), motes = grains(30, 283);
    // The airship crosses the window once in each pass of the loop film: its middle, in poster pixels, at film time s.
    const shipAt = (P, s) => { const u = (((s + 2.5) % 9) + 9) % 9; return P.ship[0] - P.ship[1] * (u < 4.75 ? u : u - 9); };
    // The plane's middle at time t, in poster pixels: a glide, one loop beside the airship, a wobble, and away to rest.
    function way(at, t) {
      const { P, lx } = at, [bx, by] = P.born, ly = P.loop[0], r = P.loop[1], [fx, fy] = P.end;
      if (t <= T.fly) return [bx, by];
      if (t < T.loop) {
        const u = (t - T.fly) / (T.loop - T.fly), e = u * u * (1.6 - .6 * u), q = 1 - e;
        const c1 = [bx + (lx - bx) * .34, by + r * .9], c2 = [lx - (lx - bx) * .3, ly + r];
        return [q * q * q * bx + 3 * q * q * e * c1[0] + 3 * q * e * e * c2[0] + e * e * e * lx, q * q * q * by + 3 * q * q * e * c1[1] + 3 * q * e * e * c2[1] + e * e * e * (ly + r)];
      }
      if (t < T.out) { const u = (t - T.loop) / (T.out - T.loop), an = u * TAU; return [lx + Math.sin(an) * r + u * r * .7, ly + Math.cos(an) * r]; }
      const u = clamp((t - T.out) / (T.land - T.out)), e = 1 - Math.pow(1 - u, 1.15), q = 1 - e, x0 = lx + r * .7;
      const c1 = [x0 + (fx - x0) * .4, ly + r * 1.08], c2 = [fx - (fx - x0) * .3, fy + r * .25];
      return [q * q * q * x0 + 3 * q * q * e * c1[0] + 3 * q * e * e * c2[0] + e * e * e * fx,
        q * q * q * (ly + r) + 3 * q * q * e * c1[1] + 3 * q * e * e * c2[1] + e * e * e * fy + Math.sin(u * 13) * r * .12 * Math.sin(Math.PI * u)];
    }
    const paper = sheet(), tiny = sheet();
    // A folded dart seen a little from above, nose forward: far wing, keel, near wing.
    const FAR = [[.55, 0], [-.45, -.34], [-.25, -.035]], KEEL = [[.55, 0], [-.25, -.035], [-.33, .16]], NEAR = [[.55, 0], [-.52, .25], [-.25, -.035]];
    function plane(g, x, y, L, an, wob, a, dpr) {
      if (a <= .01) return;
      const size = L * 1.7, N = Math.ceil(size * dpr);
      if (paper.c.width !== N) { paper.c.width = paper.c.height = N; tiny.c.width = tiny.c.height = Math.ceil(N / 6); }
      const b = paper.g; b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "source-over"; b.globalAlpha = 1; b.clearRect(0, 0, N, N);
      b.setTransform(dpr, 0, 0, dpr, N / 2, N / 2); b.rotate(an); b.lineJoin = b.lineCap = "round";
      const pt = ([u, v]) => [u * L, v * L * (1 + wob)];
      const face = (poly, c0, c1) => { const f = b.createLinearGradient(.55 * L, 0, -.45 * L, poly[1][1] * L); f.addColorStop(0, c0); f.addColorStop(1, c1); b.fillStyle = f; b.beginPath(); poly.forEach((p, i) => i ? b.lineTo(...pt(p)) : b.moveTo(...pt(p))); b.closePath(); b.fill(); };
      face(FAR, "rgba(244,196,128,.82)", "rgba(206,120,54,.55)");
      face(KEEL, "rgba(176,94,40,.95)", "rgba(104,48,20,.8)");
      face(NEAR, "rgba(255,244,212,1)", "rgba(255,186,100,.52)");
      b.strokeStyle = "rgba(255,236,190,.75)"; b.lineWidth = Math.max(.8, L * .014);
      for (const [p, q] of [[FAR[0], FAR[1]], [NEAR[0], NEAR[1]], [NEAR[0], NEAR[2]]]) { b.beginPath(); b.moveTo(...pt(p)); b.lineTo(...pt(q)); b.stroke(); }
      b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "destination-out"; b.globalAlpha = .55; b.fillStyle = b.createPattern(noise, "repeat"); b.fillRect(0, 0, N, N); b.globalCompositeOperation = "source-over"; b.globalAlpha = 1;
      tiny.g.clearRect(0, 0, tiny.c.width, tiny.c.height); tiny.g.drawImage(paper.c, 0, 0, tiny.c.width, tiny.c.height);
      g.globalAlpha = a * .92; g.drawImage(tiny.c, x - size / 2, y - size / 2, size, size);
      g.globalAlpha = a * .66; g.drawImage(paper.c, x - size / 2, y - size / 2, size, size); g.globalAlpha = 1;
    }
    function orb(g, x, y, R, a, face, open, smile, look) {
      glow(g, RUST, x, y, R * 2.4, R * 2.4, a * .42); glow(g, AMBER, x, y, R * 1.6, R * 1.6, a * .7);
      glow(g, HONEY, x, y, R * 1.15, R * 1.15, a * .66); glow(g, LAMP, x - R * .08, y - R * .1, R * .9, R * .9, a * .3);
      return () => {
        if (a <= .01 || face <= .01) return;
        gaze(g, FACE, x, y, R, face * a, open, smile, look);
      };
    }
    return {
      dur: { show: DUR }, still: 4.6,
      pics: {
        // ship: middle 2.5 s before the film's start and its speed to the left; loop: [middle height, radius]; bars: the window's uprights and top
        "": { w: 1920, h: 1080, born: [1110, 238], end: [1590, 335], loop: [262, 68], reach: [1470, 1500], L: 132, R: 40, ship: [1634, 168],
          unit: [[1157, 460], [1306, 455], [1318, 405], [1474, 403], [1494, 455], [1655, 458], [1655, 720], [1157, 702]],
          bars: [[[1362, 0], [1440, 0], [1400, 130], [1372, 270], [1360, 472], [1280, 472], [1298, 300], [1325, 130]], [[993, 118], [1006, 126], [968, 200], [950, 300], [934, 484], [872, 484], [890, 300], [920, 180], [950, 128]], [[700, 0], [1328, 0], [993, 122], [700, 240]], [[1650, 196], [1682, 155], [1750, 118], [1760, 72], [1800, 52], [1868, 0], [1920, 0], [1920, 500], [1840, 500], [1862, 330], [1905, 280], [1862, 258], [1762, 240]]] },
        "-m": { w: 960, h: 690, born: [371, 146], end: [720, 216], loop: [163, 38], reach: [633, 647], L: 92, R: 28, ship: [752, 122],
          unit: [[405, 307], [513, 304], [522, 267], [636, 266], [650, 304], [767, 306], [767, 496], [405, 483]],
          bars: [[[554, -27], [611, -27], [582, 67], [561, 169], [553, 316], [495, 316], [508, 191], [527, 67]], [[286, 59], [295, 64], [268, 118], [255, 191], [243, 325], [198, 325], [211, 191], [233, 104], [255, 66]], [[73, -27], [529, -27], [286, 61], [73, 147]], [[764, 115], [787, 85], [836, 59], [844, 25], [873, 11], [922, -27], [960, -27], [960, 336], [902, 336], [918, 213], [949, 176], [918, 160], [845, 147]]] },
      },
      place(G, P) {
        const L = P.L * G.k, R = Math.max(17, P.R * G.k), [x, y] = G.pt(P.born[0], P.born[1]), end = G.pt(P.end[0], P.end[1]);
        if (x - R * 2 < G.words || end[0] + R * 1.6 > G.S[2] || y - R * 3 < G.S[1]) return null;
        const a = G.pt(P.born[0] - P.R * 3, 40), b = G.pt(P.end[0] + P.R * 3, P.loop[0] + P.loop[1] * 2.6);
        const right = otherPhone(G) ? G.S[2] : b[0];                        // the leaving light has the screen's full width there
        return { x, y, R, L, zone: Math.max(46, R * 2.4), layers: [{ name: "shade", r: [a[0], a[1], right, b[1]] }, { name: "glow", r: [a[0], a[1], right, b[1]] }] };
      },
      // Where the airship will be at the loop, read once from the film's own clock.
      prepare(G, P, at) {
        const film = G.img.parentElement.querySelector(":scope>video.show"), s0 = film ? film.currentTime : 0;
        const meet = shipAt(P, s0 + (T.loop + T.out) / 2);
        at.P = P; at.lx = clamp(meet, P.reach[0], P.reach[1]);        // nearer the ship when it is near, and always clear of the upright
        at.pt = G.pt;
      },
      draw({ ctx, at, t, v, look, still, dpr, shy }) {
        const g = ctx.glow, { R, L, P } = at, s = still ? 4.6 : t; g.globalCompositeOperation = "source-over";
        const pos = q => { const w = way(at, q); return at.pt(w[0], w[1]); };
        const born = still ? 1 : ramp(t, 0, 1.0), leave = still ? 0 : ramp(t, T.land + 1.45, DUR - .1);
        const form = still ? 1 : ramp(t, T.gather + .2, T.fly + .25) * (1 - ramp(t, T.land - .45, T.land + .35));
        const here = pos(s), ahead = pos(s + .03), before = pos(s - .03);
        const flying = ramp(s, T.fly, T.fly + .3) * (1 - ramp(s, T.land - .5, T.land));
        let heading = Math.atan2(ahead[1] - before[1], ahead[0] - before[0] || 1e-3);
        if (s <= T.fly + .03 || s >= T.land - .03) heading = 0;
        if (s > T.out) heading = lerp(heading, clamp(heading, -.42, .42), ramp(s, T.out, T.out + .45));      // gliding in: no steep pitching
        const an = lerp(v ? -.1 : -.06, heading, flying) + Math.sin(s * 5.2) * .05;
        const bob = Math.sin(t * 2.4) * R * .08 * (1 - flying);
        const cx = here[0] + shy[0] * (1 - form) + (1 - born) * R * .8 + leave * R * 1.4, cy = here[1] + shy[1] * (1 - form) + bob + (1 - born) * R * 1.1 - leave * R * 1.5;
        // the trail it has drawn, fading behind it
        if (!still) {
          g.globalCompositeOperation = "lighter";
          for (const p of tail) {
            const age = p.a * p.a * .5 + p.a * .7, q = t - age; if (q < T.fly + .15 || q > T.land - .2 || age > 1.2) continue;
            const [x, y] = pos(q), [x2, y2] = pos(q - .03), n = Math.hypot(x - x2, y - y2) || 1, fade = Math.pow(1 - age / 1.2, 1.4), wide = (p.b - .5) * L * (.04 + age * .2);
            const bx = x - (x - x2) / n * L * .34, by = y - (y - y2) / n * L * .34;
            const going = clamp(n / (L * .045));            // none where it hardly moves, or it would knot up
            grain(g, p.c > .8 ? LAMP : p.c > .35 ? HONEY : AMBER, bx - (y - y2) / n * wide, by + (x - x2) / n * wide + age * age * L * .1, .8 + p.d * L * .022, going * fade * (.5 + .5 * Math.sin(t * (3 + p.e * 5) + p.b * 30)) * .85);
            if (p.i % 9 === 0) glow(g, AMBER, bx, by, L * .09, L * .09, going * fade * .16);
          }
          g.globalCompositeOperation = "source-over";
        }
        const first = t < 6, ball = still ? 0 : first ? ramp(t, .05, .8) * (1 - ramp(t, T.gather, T.gather + .6)) : ramp(t, T.land + .15, T.land + .7) * (1 - ramp(t, DUR - .55, DUR - .05));
        const face = still ? 0 : first ? ramp(t, .9, 1.2) * (1 - ramp(t, T.gather - .1, T.gather + .2)) : ramp(t, T.land + .5, T.land + .75) * (1 - ramp(t, DUR - .65, DUR - .35));
        const open = first ? ramp(t, 1.05, 1.4) * blink(t, 2.05) : 1 - ramp(t, T.land + 1.3, T.land + 1.45);
        const smile = first ? .4 + .5 * ramp(t, 2.15, 2.6) : .95;
        const dim = ctx.shade; dim.globalCompositeOperation = "source-over";
        if (ball > .01) { glow(dim, "4,8,18", cx, cy, R * 2.1, R * 2.1, ball * .62); dim.globalAlpha = 1; }
        const faceDraw = ball > .01 ? orb(g, cx, cy, R * (.6 + .4 * born) * (1 - leave * .35), ball * .88, face, open, smile, look) : null;
        const wob = Math.sin(s * 9) * .07;
        if (form > .05) { glow(g, AMBER, cx, cy, L * .8, L * .55, form * .34); plane(g, cx, cy, L * (.55 + .45 * form), an, wob, ramp(form, .25, 1), dpr); }
        // the grains: round, then folded into the plane, then round again
        const c = Math.cos(an), n = Math.sin(an);
        for (const p of swarm) {
          const q = p.a < .8 ? Math.sqrt(p.b) * 1.04 : 1 + p.b * p.b * .8, th = p.c * TAU + t * (p.d - .5) * 1.3, tw = .62 + .38 * Math.sin(t * (3 + p.e * 6) + p.d * 30);
          let x = cx + Math.cos(th) * q * R, y = cy + Math.sin(th) * q * R, size = .9 + p.e * R * .06;
          let a = (still ? 0 : first ? ramp(t, p.d * .4, p.d * .4 + .45) : ramp(t, T.land - .4, T.land) * (1 - ramp(t, DUR - .65 + p.d * .2, DUR - .1))) * .7;
          const e = still ? 1 : smooth(clamp((ramp(t, T.gather, T.fly) - p.d * .3) / .7)) * (1 - smooth(clamp((ramp(t, T.land - .45, T.land + .45) - p.c * .3) / .7)));
          if (e > 0) {
            const tri = p.i % 5 < 3 ? NEAR : p.i % 5 < 4 ? FAR : KEEL, edge = p.i % 3 === 0;
            let u = p.a, w = p.b; if (u + w > 1) { u = 1 - u; w = 1 - w; } if (edge) w = 1 - u;
            const lx = (tri[0][0] + (tri[1][0] - tri[0][0]) * u + (tri[2][0] - tri[0][0]) * w) * L, ly = (tri[0][1] + (tri[1][1] - tri[0][1]) * u + (tri[2][1] - tri[0][1]) * w) * L * (1 + wob);
            const swirl = Math.sin(Math.PI * e) * R * (.3 + p.e * .8);
            x = lerp(x, cx + lx * c - ly * n, e) + Math.cos(p.c * TAU + e * 4) * swirl * .6; y = lerp(y, cy + lx * n + ly * c, e) + Math.sin(p.c * TAU + e * 4) * swirl * .6;
            a = lerp(a, (edge ? .72 : .66) * (tri === KEEL ? .45 : tri === FAR ? .7 : 1), e); size = lerp(size, .6 + p.e * p.e * L * .018, e);
          }
          grain(g, p.e > .86 ? LAMP : p.e > .45 ? HONEY : p.e > .2 ? AMBER : RUST, x, y, size * 1.3, a * tw * .85);
        }
        if (form > .7) for (const p of glint) {
          const u = p.a, edge = p.i % 3, to = edge === 0 ? NEAR[1] : edge === 1 ? FAR[1] : NEAR[2], lx = lerp(NEAR[0][0], to[0], u) * L, ly = lerp(NEAR[0][1], to[1], u) * L * (1 + wob);
          grain(g, LAMP, cx + lx * c - ly * n, cy + lx * n + ly * c, .7 + p.e * L * .016, ramp(form, .7, 1) * Math.max(0, Math.sin(t * (2 + p.c * 4) + p.b * 30)) * .8);
        }
        if (!still) for (const m of motes) {
          const age = clamp((t - T.land - 1.0 - m.a * .5) / .9); if (age <= 0 || age >= 1) continue;
          grain(g, m.c > .5 ? HONEY : AMBER, cx + (m.b - .5) * R * 2.6, cy + (m.d - .5) * R * 1.8 + age * R * .5, 1 + m.e * 1.8, Math.sin(Math.PI * age) * .6);
        }
        faceDraw?.();
        // outside the glass: the window's frame stays in front of it
        g.globalAlpha = 1; g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000";
        for (const bar of P.bars) { g.beginPath(); bar.forEach((q, i) => { const [x, y] = at.pt(q[0], q[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.fill(); }
        g.globalCompositeOperation = "source-over";
      },
    };
  })();

  // ---- Agni: sparks from the pour become a dancer ----------------------------------------------------------------------------
  const agni = (() => {
    const swarm = grains(900, 211), dust = grains(150, 223), shed = grains(170, 227), rising = grains(150, 263), ash = grains(40, 229);
    const DUR = 12.8, T = { gather: 3.45, dance: 4.3, turn: 6.15, end: 10.35 };
    const CORE = "255,230,178", LIGHT = "255,188,96", MID = "248,134,44", DEEP = "214,76,26", FACE = { core: "255,232,190", iris: "150,62,24", ink: "44,14,4", glass: "232,96,28" };
    // The dance, as moments: [time, left hand, right hand, crouch, lean, head tilt, weight (hip aside), shoulder tilt].
    // Units of height, up is +y, +z is toward us. No moment is the same on both sides.
    const KEYS = [
      [3.6, [-.03, .6, .17], [.1, .54, .15], .09, -.01, .03, .025, -.01],
      [4.5, [-.07, .73, .18], [.08, .6, .17], .06, -.015, .038, .04, -.02],
      [5.35, [-.27, .55, .07], [.2, 1.04, .02], .005, .0, .035, -.062, .045],
      [6.15, [-.24, 1.0, .02], [.19, .5, .15], .02, .02, -.04, .055, -.038],
      [7.05, [-.03, .71, .17], [.3, .98, 0], .0, -.01, .02, -.025, .03],
      [8.05, [-.19, 1.06, .02], [.31, .46, .08], .015, .02, -.038, .05, -.042],
      [8.8, [-.3, .5, -.08], [.31, 1.07, .06], .045, .045, .048, -.05, .042],
      [9.65, [-.17, .84, .1], [.03, 1.14, .02], .0, -.03, .035, -.045, .028],
      [10.5, [-.33, .7, .12], [.13, .5, .16], .07, .02, -.035, .04, -.025],
      [11.2, [-.1, .54, .16], [.12, .64, .15], .1, .01, .03, .025, -.012],
    ];
    // A smooth road through the moments.
    function at3(t) {
      let i = 0; while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
      const a = KEYS[Math.max(0, i - 1)], b = KEYS[i], c = KEYS[i + 1], d = KEYS[Math.min(KEYS.length - 1, i + 2)];
      const u = clamp((t - b[0]) / (c[0] - b[0])), u2 = u * u, u3 = u2 * u;
      const road = (p0, p1, p2, p3) => { const m1 = (p2 - p0) / 2 * .8, m2 = (p3 - p1) / 2 * .8; return (2 * u3 - 3 * u2 + 1) * p1 + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2 + (u3 - u2) * m2; };
      const vec = k => [0, 1, 2].map(j => road(a[k][j], b[k][j], c[k][j], d[k][j])), one = k => road(a[k], b[k], c[k], d[k]);
      return { left: vec(1), right: vec(2), crouch: one(3), lean: one(4), tilt: one(5), hip: one(6), slope: one(7) };
    }
    // Everything about them at time t, in units of height on the picture's plane: [x, y (up), depth].
    function pose(t) {
      const k = at3(t); k.right = at3(t - .16).right;                                        // one hand follows a moment behind
      const u = clamp((t - T.turn) / 2.2), turn = TAU * smooth(smooth(u) * .45 + u * .55), flare = ramp(t, T.turn, T.turn + .85) * (1 - ramp(t, 7.95, 9.3));
      const c = Math.cos(turn), s = Math.sin(turn), rot = p => [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c];
      const waist = .53 - k.crouch, breath = Math.sin(t * 2.6) * .004, drift = Math.sin(t * 2.05) * .008, hip = k.hip + drift;
      // the line of the body: hips to one side, ribs to the other, the head over them again
      const low = rot([hip, waist, 0]), mid = rot([hip * .42 + k.lean * .3, waist + .085, k.crouch * .3]), chest = rot([-hip * .42 + k.lean * .85, waist + .175 + breath, k.crouch * .5]);
      const neck = rot([-hip * .3 + k.lean * 1.2, waist + .252 + breath, k.crouch * .9]);
      const head = rot([-hip * .3 + k.lean * 1.5 + k.tilt * 1.35, waist + .33 - Math.abs(k.tilt) * .25 + breath, k.crouch * 1.25]);
      const arm = (hand, side) => {
        const sh = rot([-hip * .34 + side * .083 + k.lean, waist + .222 + side * k.slope + breath, k.crouch * .5]), w = rot([hand[0] * .92 + k.lean * .5, hand[1] - k.crouch * .35, hand[2]]);
        const half = [(sh[0] + w[0]) / 2, (sh[1] + w[1]) / 2, (sh[2] + w[2]) / 2], high = clamp((hand[1] - .7) / .35);
        const out = rot([side * (.035 + .045 * clamp(Math.abs(hand[0]) / .3)), lerp(-.075, -.03, high) * (side > 0 ? .7 : 1), -.015]);
        const el = [half[0] + out[0], half[1] + out[1], half[2] + out[2]];
        const ctl = [el[0] * 2 - half[0], el[1] * 2 - half[1], el[2]];                         // the curve goes through the elbow: no corner
        const d = [w[0] - ctl[0], w[1] - ctl[1]], n = Math.hypot(d[0], d[1]) || 1, flex = .035 * Math.sin(t * 2.7 + side * 1.9);
        return { sh, ctl, w, tip: [w[0] + d[0] / n * .05 - d[1] / n * flex * side, w[1] + d[1] / n * .05 + d[0] / n * flex * side + .016, w[2]], z: w[2] };
      };
      return { turn, flare, low, mid, chest, neck, head, tilt: k.tilt, slope: k.slope, hip, arms: [arm(k.left, -1), arm(k.right, 1)] };
    }
    const bezier = (a, c, b, u) => { const q = 1 - u; return [q * q * a[0] + 2 * q * u * c[0] + u * u * b[0], q * q * a[1] + 2 * q * u * c[1] + u * u * b[1]]; };
    // The skirt is flame: tongues of uneven length round the hips. [start, bend, tip, depth] of tongue k.
    const TONGUES = 13;
    function tongue(p, k, t) {
      const h = (k * .618) % 1, g = (k * .381 + .2) % 1, an = p.turn + k / TONGUES * TAU + (h - .5) * .35, cx = Math.cos(an), z = Math.sin(an);
      const lead = Math.max(0, Math.cos(an - p.turn * .5 - 2.2)), wide = p.flare * (.1 + .2 * lead + .05 * Math.sin(k * 2.3 + t * 3));
      const reach = .085 + .085 * g + wide, trail = -p.hip * 1.4 - p.flare * .07 * z, lick = Math.sin(t * 4.6 + k * 2.1) * (.018 + .012 * h);
      const from = [p.low[0] + cx * .042, p.low[1] + .015];
      const tip = [p.low[0] * .25 + trail + cx * reach + lick, .015 + .14 * h * h + p.flare * (.04 + .2 * lead * lead) + Math.sin(t * 3.3 + k) * .012];
      const bend = [lerp(from[0], tip[0], .25) + p.low[0] * .2 + cx * .012, lerp(from[1], tip[1], .62)];
      return { from, bend, tip, z, h };
    }
    function alongTongue(p, k, u, side, t) {
      const f = tongue(p, k, t), a = bezier(f.from, f.bend, f.tip, u), wide = (.012 + .044 * Math.sin(Math.PI * Math.min(1, u * .9 + .08))) * (1 - u * u);
      return [a[0] + side * wide, a[1], f.z];
    }
    const body = sheet(), tiny = sheet(), small = sheet();
    function figure(g, p, put, H, gx, gy, alpha, dpr, t, dir) {
      const x = gx - H, y = gy - H * 1.42, w = H * 2, h = H * 1.55, W = Math.ceil(w * dpr), Hh = Math.ceil(h * dpr);
      if (body.c.width !== W || body.c.height !== Hh) { body.c.width = W; body.c.height = Hh; tiny.c.width = Math.ceil(W / 8); tiny.c.height = Math.ceil(Hh / 8); small.c.width = Math.ceil(W / 1.7); small.c.height = Math.ceil(Hh / 1.7); }
      const b = body.g; b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "source-over"; b.globalAlpha = 1; b.clearRect(0, 0, W, Hh); b.setTransform(dpr, 0, 0, dpr, -x * dpr, -y * dpr);
      const warm = b.createLinearGradient(0, gy - H * 1.05, 0, gy);
      [[0, CORE], [.3, LIGHT], [.62, MID], [1, DEEP]].forEach(([k, c]) => warm.addColorStop(k, `rgb(${c})`));
      b.lineCap = "round"; b.lineJoin = "round";
      // a tapered limb along a curve
      const limb = (a, c, e, r0, r1, a0) => {
        const L = [], R = [];
        for (let i = 0; i <= 14; i++) {
          const u = i / 14, q = bezier(a, c, e, u), n = bezier(a, c, e, Math.min(1, u + .04)), m = bezier(a, c, e, Math.max(0, u - .04)), dx = n[0] - m[0], dy = n[1] - m[1], d = Math.hypot(dx, dy) || 1, r = lerp(r0, r1, u);
          L.push(put([q[0] - dy / d * r, q[1] + dx / d * r])); R.push(put([q[0] + dy / d * r, q[1] - dx / d * r]));
        }
        b.globalAlpha = a0; b.beginPath(); L.forEach((q, i) => i ? b.lineTo(...q) : b.moveTo(...q)); R.reverse().forEach(q => b.lineTo(...q)); b.closePath(); b.fill();
      };
      const armOf = (a, a0) => {
        limb(a.sh, a.ctl, a.w, .031, .0115, a0);
        limb(a.w, [(a.w[0] + a.tip[0]) / 2 - .008, (a.w[1] + a.tip[1]) / 2 + .012], a.tip, .016, .003, a0);     // the hand, open and curved
      };
      b.fillStyle = warm;
      for (const a of p.arms) if (a.z < -.02) armOf(a, .62);
      // the flames of the skirt, the far ones first; each fades out before it ends, so there is no hem
      const flames = Array.from({ length: TONGUES }, (_, k) => tongue(p, k, t)).sort((a, c) => a.z - c.z);
      for (const f of flames) {
        const A = put(f.from), C = put(f.bend), B = put(f.tip), dx = B[0] - A[0], dy = B[1] - A[1], n = Math.hypot(dx, dy) || 1, wx = -dy / n * H * (.05 + .02 * f.h + .02 * p.flare), wy = dx / n * H * (.05 + .02 * f.h + .02 * p.flare);
        const fire = b.createLinearGradient(A[0], A[1], B[0], B[1]), a = .34 + .26 * clamp(f.z + .6);
        fire.addColorStop(0, `rgba(${LIGHT},${a + .2})`); fire.addColorStop(.45, `rgba(${MID},${a})`); fire.addColorStop(.78, `rgba(${DEEP},${a * .55})`); fire.addColorStop(1, `rgba(${DEEP},0)`);
        b.fillStyle = fire; b.globalAlpha = 1; b.beginPath(); b.moveTo(...A); b.quadraticCurveTo(C[0] + wx, C[1] + wy, B[0], B[1]); b.quadraticCurveTo(C[0] - wx, C[1] - wy, A[0], A[1]); b.fill();
        if (f.z > .1) { b.strokeStyle = fire; b.lineWidth = Math.max(.8, H * .009); b.beginPath(); b.moveTo(...A); b.quadraticCurveTo(C[0] + wx * .35, C[1] + wy * .35, lerp(A[0], B[0], .86), lerp(A[1], B[1], .86)); b.stroke(); }
      }
      // the body along its curve, then neck and head (no features)
      const narrow = .6 + .4 * Math.abs(Math.cos(p.turn));
      b.fillStyle = warm; b.globalAlpha = .96;
      const lean = (q, w, sl) => [[q[0] - w * narrow, q[1] - sl], [q[0] + w * narrow, q[1] + sl]];
      const hips = lean(p.low, .056, -p.slope * .6), ribs = lean(p.mid, .027, 0), bust = lean(p.chest, .048, p.slope * .5), shoulders = lean([p.neck[0], p.neck[1] - .028], .083, p.slope);
      const torso = [[p.low[0], p.low[1] - .07], hips[0], ribs[0], bust[0], shoulders[0], [p.neck[0] - .017, p.neck[1] + .008], [p.neck[0] + .017, p.neck[1] + .008], shoulders[1], bust[1], ribs[1], hips[1]].map(put);
      const N = torso.length, mids = i => [(torso[i % N][0] + torso[(i + 1) % N][0]) / 2, (torso[i % N][1] + torso[(i + 1) % N][1]) / 2];
      b.beginPath(); b.moveTo(...mids(N - 1)); for (let i = 0; i < N; i++) b.quadraticCurveTo(torso[i][0], torso[i][1], ...mids(i)); b.closePath(); b.fill();
      limb(p.neck, [(p.neck[0] + p.head[0]) / 2 - p.tilt * .2, (p.neck[1] + p.head[1]) / 2], p.head, .02, .02, .95);
      const [hx, hy] = put(p.head);
      b.beginPath(); b.ellipse(hx, hy, H * .044, H * .057, dir * p.tilt * 7, 0, TAU); b.fill();
      const [bx, by] = put([p.head[0] - Math.cos(p.turn) * .042 - p.tilt * .35, p.head[1] + .018]);
      b.beginPath(); b.arc(bx, by, H * .03, 0, TAU); b.fill();
      for (const a of p.arms) if (a.z >= -.02) armOf(a, .95);
      b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "destination-out"; b.globalAlpha = .5; const grit = b.createPattern(noise, "repeat"); grit.setTransform?.(new DOMMatrix().scale(1.5 * dpr)); b.fillStyle = grit; b.fillRect(0, 0, W, Hh);
      b.globalCompositeOperation = "source-over"; b.globalAlpha = 1;
      const lay = (s, a) => { s.g.clearRect(0, 0, s.c.width, s.c.height); s.g.drawImage(body.c, 0, 0, s.c.width, s.c.height); g.globalAlpha = a; g.drawImage(s.c, x, y, w, h); };
      lay(tiny, alpha * .7); lay(small, alpha * .48); g.globalAlpha = alpha * .34; g.drawImage(body.c, x, y, w, h);
      g.globalAlpha = 1;
    }
    function orb(g, x, y, R, a, face, open, smile, look) {
      if (a <= .01) return;
      const low = R < 28 ? .72 : 1;
      glow(g, DEEP, x, y, R * 2.3, R * 2.3, a * .42); glow(g, MID, x, y, R * 1.55, R * 1.55, a * .72);
      glow(g, MID, x, y, R * 1.15, R * 1.15, a * .72); glow(g, LIGHT, x - R * .06, y - R * .08, R * .95, R * .95, a * .56 * low);
      if (face <= .01) return;
      gaze(g, FACE, x, y, R, Math.min(1, face * a * 1.15), open, smile, look);
    }
    return {
      dur: { show: DUR }, still: 5.5,
      pics: {
        // the wave is the pour: the sparks jump out of it, and the dance is on the bench beside the unit. The phone crop is 1308:940:612:60.
        "": { w: 1920, h: 1080, pour: [905, 560], feet: [815, 862], H: 280, R: 40, unit: [[962, 497], [1130, 482], [1385, 478], [1690, 512], [1698, 600], [1698, 780], [1675, 852], [1132, 915], [962, 808]] },
        "-m": { w: 960, h: 690, pour: [215, 367], feet: [149, 589], H: 205, R: 34, unit: [[257, 321], [380, 310], [567, 307], [791, 332], [797, 396], [797, 529], [780, 581], [382, 627], [257, 549]] },
      },
      place(G, P) {
        let H = Math.max(84, P.H * G.k), [gx, gy] = G.pt(P.feet[0], P.feet[1]); const R = Math.max(22, P.R * G.k);
        // between the words and the unit: smaller where it is narrow, so that no hand goes behind the unit
        const edge = Math.min(...P.unit.map(q => G.pt(q[0], q[1])[0])), beside = gx < edge;
        if (beside) { let h = H; while (h > 84 && edge - Math.max(gx, G.words + h * .46) < h * .5) h -= 2; if (h > 84) H = h; }
        const low = G.words + H * .46, high = Math.min(G.S[2] - H * .46, beside ? Math.max(low, edge - H * .5) : 1e9); if (G.S[2] - H * .46 < low) return null;
        gx = clamp(gx, low, high); gy = Math.min(gy, G.S[3] - H * .08);
        if (gy - H * 1.2 < G.S[1]) return null;
        // where the crop puts the unit over that spot, the dancer goes below it, as large as shows whole, or not at all
        if (onUnit(G, P, gx, gy - H * .6, gx, gy - H * .6)) {
          for (H = Math.min(H, 180); H >= 84; H -= 4) { gx = G.S[2] - H * .5; gy = G.S[3] - H * .08; if (gx - H * .46 >= G.words && !onUnit(G, P, gx - H * .34, gy - H * 1.12, gx + H * .34, gy)) break; }
          if (H < 84) return null;
        }
        const pour = G.pt(P.pour[0], P.pour[1]); pour[0] = clamp(pour[0], G.words + 6, G.S[2] - 6); pour[1] = Math.max(pour[1], G.S[1] + 6);
        const x = gx, y = gy - H * .6;
        const box = [Math.max(G.words, Math.min(gx - H, pour[0] - R * 2)), Math.max(G.S[1], Math.min(gy - H * 1.45, pour[1] - H * .6)), Math.min(G.S[2], Math.max(gx + H, pour[0] + R * 2)), Math.min(G.S[3], gy + H * .2)];
        return { x, y, R, H, gx, gy, pour, top: G.S[1] + 8, zone: Math.max(46, R * 2.4), layers: [{ name: "shade", r: box }, { name: "glow", r: box }] };
      },
      draw({ ctx, at, t, v, look, shy, still, dpr }) {
        const g = ctx.glow, dim = ctx.shade, { R, H, gx, gy, pour } = at, dir = 1;   // one way round: mirrored, an arm would reach behind the unit
        g.globalCompositeOperation = "source-over";
        const p = pose(t), put = q => [gx + dir * q[0] * H, gy - q[1] * H];
        const born = still ? 1 : ramp(t, .15, 1.35), gone = still ? 0 : ramp(t, DUR - 1.0, DUR - .1);
        const bob = Math.sin(t * 2.4) * R * .08;
        // the road between the pour and the place of the round light
        const way = k => { const q = 1 - k, cx = lerp(pour[0], at.x, .55), cy = Math.max(at.top, Math.min(pour[1], at.y) - H * .5); return [q * q * pour[0] + 2 * q * k * cx + k * k * at.x, q * q * pour[1] + 2 * q * k * cy + k * k * at.y]; };
        const first = t < 7, ox = at.x + shy[0], oy = at.y + shy[1] + bob;
        const ball = still ? 0 : first ? ramp(t, .7, 1.4) * (1 - ramp(t, T.gather, T.gather + .6)) : ramp(t, T.end + .45, T.end + 1.0) * (1 - ramp(t, DUR - 1.0, DUR - .5));
        const face = still ? 0 : first ? ramp(t, 1.3, 1.65) * (1 - ramp(t, T.gather - .15, T.gather + .15)) : ramp(t, T.end + .75, T.end + 1.0) * (1 - ramp(t, DUR - 1.1, DUR - .85));
        const open = first ? ramp(t, 1.5, 1.85) * blink(t, 2.55) : 1 - ramp(t, T.end + 1.05, T.end + 1.2);
        const smile = first ? .42 + .5 * ramp(t, 2.6, 3.0) : .95;
        const here = still ? 1 : ramp(t, T.gather + .35, T.gather + 1.05) * (1 - ramp(t, T.end + .1, T.end + .8));
        // a little dusk round them, and their light on the stone
        const veil = Math.max(here, ball * .8);
        if (veil > .01) { glow(dim, "0,0,0", gx, gy - H * .6, H * .62, H * .75, veil * .34); dim.globalAlpha = 1; glow(g, DEEP, gx - H * .05, gy - H * .08, H * .36, H * .2, veil * .24); glow(g, DEEP, gx + H * .1, gy - H * .02, H * .22, H * .12, veil * .16); }
        // streaming behind the hands: ribbons of fire
        if (here > .01) {
          g.lineCap = "round";
          for (let a = 0; a < 2; a++) {
            const trail = Array.from({ length: 10 }, (_, i) => put(pose(t - i * .042).arms[a].tip));
            for (let i = 0; i < 9; i++) {
              const u = i / 9; g.strokeStyle = `rgb(${u < .4 ? MID : DEEP})`; g.globalAlpha = here * (1 - u) * .13; g.lineWidth = Math.max(1, H * .055 * (1 - u * .7));
              g.beginPath(); g.moveTo(...trail[i]); g.lineTo(...trail[i + 1]); g.stroke();
              for (let k = 0; k < 4; k++) {                                              // loose embers, never a line
                const f = (k + .5) / 4, j = i * 4 + k + a * 40, x = lerp(trail[i][0], trail[i + 1][0], f), y = lerp(trail[i][1], trail[i + 1][1], f);
                grain(g, k % 2 ? LIGHT : MID, x + Math.sin(j * 7.1 + t * 4) * H * .03 * (u + .2), y + Math.cos(j * 4.3 + t * 5) * H * .03 * (u + .2) + u * u * H * .05, H * .006 + 1.1 * (1 - u), here * (1 - u) * .7);
              }
            }
          }
          g.globalAlpha = 1;
          // a long light veil from the far shoulder
          const tail = Array.from({ length: 13 }, (_, i) => { const q = pose(t - i * .085), s = put(q.neck), u = i / 12; return [s[0] - dir * Math.cos(q.turn) * u * H * .3 + Math.sin(t * 3.2 - i * .6) * H * .03 * u, s[1] + u * u * H * .36 + Math.sin(t * 4.1 - i * .8) * H * .022 * u - q.flare * u * H * .2]; });
          for (const [wide, al] of [[.075, .13], [.034, .24], [.011, .4]]) for (let i = 0; i < 12; i++) {
            const u = i / 12; g.strokeStyle = `rgb(${u < .45 ? LIGHT : MID})`; g.globalAlpha = here * al * (1 - u); g.lineWidth = Math.max(.8, H * wide * Math.sin(Math.PI * (u * .82 + .09)));
            g.beginPath(); g.moveTo(...tail[i]); g.lineTo(...tail[i + 1]); g.stroke();
          }
          g.globalAlpha = 1;
          figure(g, p, put, H, gx, gy, here * .84, dpr, t, dir);
        }
        // the sparks: out of the pour, round, the dancer, round again, and home to the pour
        g.globalCompositeOperation = "lighter";
        for (const s of swarm) {
          const q = s.a < .8 ? Math.sqrt(s.b) * 1.04 : 1 + s.b * s.b * .8, an = s.c * TAU + t * (s.d - .5) * 1.3, tw = .6 + .4 * Math.sin(t * (3 + s.e * 7) + s.d * 30);
          let x = ox + Math.cos(an) * q * R, y = oy + Math.sin(an) * q * R, size = .8 + s.e * R * .058, a = .68;
          if (!still && t < 2) {
            const k = smooth(clamp((t - s.d * .55) / 1.05)), [wx, wy] = way(k), loose = Math.sin(Math.PI * k);
            x = lerp(wx, x, k * k) + (s.c - .5) * loose * R * 1.6; y = lerp(wy, y, k * k) + (s.e - .5) * loose * R * 1.6; a = ramp(t, s.d * .55, s.d * .55 + .2) * .8;
          }
          const e = still ? 1 : smooth(clamp((ramp(t, T.gather, T.gather + 1.2) - s.d * .3) / .7)) * (1 - smooth(clamp((ramp(t, T.end, T.end + 1.0) - s.c * .3) / .7)));
          if (e > 0) {
            let tx, ty, ta, tr = .6 + s.e * s.e * H * .012;
            const part = s.i % 20;
            if (part < 9) { const vv = Math.pow(s.a, .7), q3 = alongTongue(p, s.i % TONGUES, vv, (s.c - .5) * 1.7, t); [tx, ty] = put(q3); ta = (q3[2] < 0 ? .3 : .45 + .35 * s.d) * (1 - vv * vv * .6); }
            else if (part < 12) { const u = s.a, c0 = u < .5 ? bezier(p.low, [p.mid[0], p.mid[1] - .02], p.mid, u * 2) : bezier(p.mid, p.chest, p.neck, u * 2 - 1); [tx, ty] = put([c0[0] + (s.b - .5) * (.05 + .1 * u * (1.4 - u)), c0[1]]); ta = .5 + .3 * s.d; }
            else if (part < 14) { const th = s.c * TAU, m = Math.sqrt(s.a); [tx, ty] = put([p.head[0] + Math.cos(th) * m * .048, p.head[1] + Math.sin(th) * m * .058]); ta = .55 + .3 * s.d; }
            else { const arm = p.arms[part & 1], u = s.a, pt = bezier(arm.sh, arm.ctl, arm.w, u), r = lerp(.028, .012, u); [tx, ty] = put([pt[0] + (s.b - .5) * r * 2, pt[1] + (s.c - .5) * r * 2]); ta = (arm.z < -.02 ? .35 : .6) + .3 * s.d * u; }
            const swirl = Math.sin(Math.PI * e) * R * (.5 + s.e * 1.2);
            x = lerp(x, tx + Math.sin(t * 6 + s.d * 50) * .8, e) + Math.cos(s.c * TAU + e * 4) * swirl * .6; y = lerp(y, ty + Math.cos(t * 5 + s.e * 40) * .8, e) + Math.sin(s.c * TAU + e * 4) * swirl * .6 - swirl * .4;
            a = lerp(a, ta * .82, e); size = lerp(size, tr, e);
          }
          if (!still && gone > 0) {
            const k = smooth(clamp((gone - s.d * .35) / .65)), [wx, wy] = way(1 - k), loose = Math.sin(Math.PI * k);
            x = lerp(x, wx, k) + (s.c - .5) * loose * R * 2; y = lerp(y, wy, k) + (s.e - .5) * loose * R * 2; a *= 1 - ramp(k, .7, 1);
          }
          if (still ? false : t < s.d * .55) continue;
          grain(g, s.e > .9 ? CORE : s.e > .55 ? LIGHT : s.e > .22 ? MID : DEEP, x, y, size * 1.45, a * tw);
        }
        if (here > .01) for (const s of dust) {                                                // slow glints held in the form
          const arm = p.arms[s.i & 1], tw = Math.max(0, Math.sin(t * (1.6 + s.c * 3) + s.b * 30));
          const q3 = s.i % 3 === 0 ? put(bezier(arm.sh, arm.ctl, arm.w, s.a)) : put(alongTongue(p, s.i % TONGUES, .2 + s.a * .6, (s.c - .5), t));
          grain(g, CORE, q3[0], q3[1], .8 + s.e * H * .007, here * tw * .4);
        }
        // the ends of the flames break into sparks that rise
        if (here > .01) for (const s of rising) {
          const age = (t * (.5 + s.b * .5) + s.a) % 1, f = tongue(p, s.i % TONGUES, t), q = bezier(f.from, f.bend, f.tip, .68 + s.c * .34), [fx, fy] = put(q);
          grain(g, s.d > .7 ? LIGHT : s.d > .25 ? MID : DEEP, fx + Math.sin(age * 5 + s.e * 20) * H * .03 * age + (s.e - .5) * H * .03, fy - age * H * (.1 + .2 * s.e) + H * .015, .8 + (1 - age) * H * .009 * (.4 + s.d), here * Math.sin(Math.PI * Math.min(1, age * 1.25)) * .9);
        }
        // sparks trailing from the hands
        if (!still) for (const s of shed) {
          const born0 = T.dance + .5 + (s.i + s.a) / shed.length * (T.end - T.dance - .6), age = (t - born0) / (.6 + s.b * .8); if (age <= 0 || age >= 1) continue;
          const a0 = pose(born0).arms[s.i & 1], [fx, fy] = put(a0.tip), prev = put(pose(born0 - .1).arms[s.i & 1].tip);
          grain(g, s.c > .7 ? CORE : s.c > .3 ? LIGHT : MID, fx + (fx - prev[0]) * age * 1.4 + (s.d - .5) * age * H * .14, fy + (fy - prev[1]) * age * 1.4 - Math.sin(age * Math.PI) * H * .05 * s.e + age * age * H * .24, .8 + s.e * H * .007, (1 - age) * .9);
        }
        // embers where they stood
        if (!still) for (const s of ash) {
          const age = clamp((t - T.end - .2 - s.a * .8) / 1.4); if (age <= 0 || age >= 1) continue;
          grain(g, s.c > .5 ? MID : DEEP, gx + (s.b - .5) * H * .55, gy - H * (.05 + s.d * .5) - age * H * .28, .9 + s.e * H * .007, Math.sin(Math.PI * age) * .65);
        }
        g.globalCompositeOperation = "source-over";
        orb(g, ox, oy, R * (first ? .65 + .35 * born : 1 - gone * .4), ball * .94, face, open, smile, look);
        g.globalAlpha = 1;
      },
    };
  })();

  // ---- Galana: falling sand draws an open hand ------------------------------------------------------------------------------
  const galana = (() => {
    const swarm = grains(1500, 233), wristfall = grains(190, 239), motes = grains(60, 241), heap = grains(190, 251), stream = grains(120, 253);
    const DUR = 12.8, T = { pour: 3.35, drawn: 5.5, spill: 9.55 };
    const CORE = "255,238,196", LIGHT = "250,192,102", MID = "222,132,58", DEEP = "146,70,40", FACE = { core: "255,238,204", iris: "134,74,42", ink: "40,18,8", glass: "208,112,54" }, ROSE = "236,120,128", SKY = "146,188,240";
    const SAND = ["255,206,84", "250,176,64", "240,122,48", "255,226,140"];
    // The hand in units of its length, palm up and seen a little from above, fingers toward +x, down is +y.
    // Each finger: root, heading, three bone lengths, the relaxed turn at each joint (minus curls up), width at root and tip, share of a beckon.
    const FINGERS = [
      { root: [.05, -.09], head: -.2, bones: [.19, .14, .115], rest: [.02, -.13, -.17], wide: [.043, .02], beck: .9 },
      { root: [.085, -.034], head: -.06, bones: [.21, .155, .12], rest: [-.04, -.24, -.3], wide: [.045, .021], beck: 1 },
      { root: [.075, .028], head: .09, bones: [.19, .145, .115], rest: [-.03, -.36, -.42], wide: [.043, .02], beck: 1 },
      { root: [.035, .083], head: .27, bones: [.145, .11, .095], rest: [-.08, -.4, -.48], wide: [.037, .018], beck: .9 },
      { root: [-.19, -.05], head: -1.16, bones: [.12, .11, .09], rest: [0, .42, .34], wide: [.064, .022], beck: .2 },     // thumb
    ];
    const PALM = [[-.4, -.058], [-.27, -.098], [-.13, -.128], [.02, -.128], [.12, -.09], [.135, -.02], [.12, .05], [.07, .112], [-.05, .132], [-.17, .136], [-.28, .1], [-.4, .066]];
    const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if (a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const palmAt = (() => { const r = seeded(257), out = []; while (out.length < 420) { const x = r() * .56 - .4, y = r() * .28 - .14; if (inside(PALM, x, y)) out.push([x, y]); } return out; })();
    // One unhurried beckon near the end, each finger a moment behind the next.
    const curl = (t, i) => .05 * Math.sin(t * 1.7 + i * .8) + .62 * Math.sin(Math.PI * clamp((t - i * .1 - 7.9) / 1.3)) ** 2;
    // The joints of finger i at time t.
    let seen = NaN, kept = [];
    function bones(t, i) {
      if (t !== seen) { seen = t; kept = []; }
      return kept[i] || (kept[i] = jointsOf(t, i));
    }
    function jointsOf(t, i) {
      const f = FINGERS[i], c = curl(t, i) * f.beck, pts = [f.root];
      let a = f.head, p = f.root;
      f.bones.forEach((len, k) => { a += f.rest[k] - c * [.18, .42, .4][k] * (i === 4 ? -.6 : 1); const short = 1 - c * .08 * k; p = [p[0] + Math.cos(a) * len * short, p[1] + Math.sin(a) * len * short]; pts.push(p); });
      return pts;
    }
    // A smooth line through the joints: place and side direction at u.
    function along(pts, u) {
      const at = v => {
        const s = clamp(v) * 3, i = Math.min(2, Math.floor(s)), w = s - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(3, i + 2)];
        return [0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * w + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * w * w + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * w * w * w));
      };
      const q = at(u), n = at(Math.min(1, u + .03)), m = at(Math.max(0, u - .03)), dx = n[0] - m[0], dy = n[1] - m[1], d = Math.hypot(dx, dy) || 1;
      return { q, t: [dx / d, dy / d], side: [-dy / d, dx / d] };
    }
    const width = (f, u) => lerp(f.wide[0], f.wide[1], Math.pow(u, .7)) * (1 + .07 * Math.max(0, Math.cos(u * TAU * 1.5)) * (u > .15 && u < .85 ? 1 : 0));
    // The whole hand tips about the wrist; a positive turn lowers the fingers.
    const tipped = (p, a) => { const c = Math.cos(a), s = Math.sin(a), x = p[0] + .24; return [c * x - s * p[1] - .24, s * x + c * p[1]]; };
    const body = sheet(), tiny = sheet(), small = sheet();
    // The soft shape under the sand. `from`..`to` is the stretch of it that exists (the sand draws it, later takes it).
    function hand(g, x, y, L, t, lean, alpha, from, to, dpr) {
      const w = L * 1.9, h = L * 1.3, x0 = x - w / 2, y0 = y - h * .52, W = Math.ceil(w * dpr), H = Math.ceil(h * dpr);
      if (body.c.width !== W || body.c.height !== H) { body.c.width = W; body.c.height = H; tiny.c.width = Math.ceil(W / 6); tiny.c.height = Math.ceil(H / 6); small.c.width = Math.ceil(W / 1.6); small.c.height = Math.ceil(H / 1.6); }
      const b = body.g; b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "source-over"; b.globalAlpha = 1; b.clearRect(0, 0, W, H);
      b.setTransform(dpr, 0, 0, dpr, (x - x0) * dpr, (y - y0) * dpr); b.scale(L, L); b.translate(-.24, 0); b.rotate(lean); b.translate(.24, 0); b.lineCap = "round"; b.lineJoin = "round";
      const soften = (cx, cy, rx, ry, rgb, a) => { b.save(); b.translate(cx, cy); b.scale(rx, ry); const gr = b.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); b.fillStyle = gr; b.beginPath(); b.arc(0, 0, 1, 0, TAU); b.fill(); b.restore(); };
      const finger = (i, a) => {
        const pts = bones(t, i), f = FINGERS[i], up = [], down = [], N = 18;
        for (let k = 0; k <= N; k++) { const u = k / N, m = along(pts, u), r = width(f, u); up.push([m.q[0] - m.side[0] * r, m.q[1] - m.side[1] * r]); down.push([m.q[0] + m.side[0] * r, m.q[1] + m.side[1] * r]); }
        const end = along(pts, 1), r = f.wide[1], root = pts[0], tip = pts[3];
        const flesh = b.createLinearGradient(root[0], root[1], tip[0], tip[1]);
        flesh.addColorStop(0, `rgba(${MID},1)`); flesh.addColorStop(.55, `rgba(${LIGHT},1)`); flesh.addColorStop(1, `rgba(${CORE},1)`);
        b.globalAlpha = a; b.fillStyle = flesh; b.beginPath(); up.forEach((q, k) => k ? b.lineTo(...q) : b.moveTo(...q));
        b.quadraticCurveTo(end.q[0] + end.t[0] * r * 2.1, end.q[1] + end.t[1] * r * 2.1, ...down[N]); down.slice().reverse().forEach(q => b.lineTo(...q)); b.closePath(); b.fill();
        b.globalAlpha = 1;
        for (let k = 3; k <= N; k += 2) { const m = along(pts, k / N), rr = width(f, k / N); soften(m.q[0] + m.side[0] * rr * .45, m.q[1] + m.side[1] * rr * .45, rr * 1.1, rr * .75, DEEP, .3); soften(m.q[0] - m.side[0] * rr * .35, m.q[1] - m.side[1] * rr * .35, rr * .9, rr * .6, CORE, .22); }
      };
      finger(4, .92);
      finger(0, .84);
      // the palm: a soft shallow cup, two low mounds round it
      const skin = b.createLinearGradient(0, -.14, 0, .15);
      [[0, LIGHT], [.45, MID], [1, DEEP]].forEach(([k, c]) => skin.addColorStop(k, `rgb(${c})`));
      b.globalAlpha = 1; b.fillStyle = skin;
      const mid = i => [(PALM[i % PALM.length][0] + PALM[(i + 1) % PALM.length][0]) / 2, (PALM[i % PALM.length][1] + PALM[(i + 1) % PALM.length][1]) / 2];
      b.beginPath(); b.moveTo(...mid(PALM.length - 1)); PALM.forEach((q, i) => b.quadraticCurveTo(q[0], q[1], ...mid(i))); b.closePath(); b.fill();
      soften(-.17, -.062, .15, .075, CORE, .62); soften(-.15, .1, .17, .05, LIGHT, .55); soften(.075, .005, .06, .12, LIGHT, .55);
      soften(-.055, .015, .14, .075, DEEP, .8);
      for (let i = 1; i < 4; i++) finger(i, .9 + i * .03);
      // grit, then keep only the stretch that exists
      b.setTransform(1, 0, 0, 1, 0, 0); b.globalCompositeOperation = "destination-out"; b.globalAlpha = .5; const grit = b.createPattern(noise, "repeat"); grit.setTransform?.(new DOMMatrix().scale(1.4 * dpr)); b.fillStyle = grit; b.fillRect(0, 0, W, H);
      b.globalAlpha = 1; b.globalCompositeOperation = "destination-in";
      const s = u => clamp((u + .9) / 2.1), span = b.createLinearGradient((x - .9 * L - x0) * dpr, 0, (x + 1.2 * L - x0) * dpr, 0), whole = to >= 1.2;
      // the wrist is never whole: it is falling sand
      const stops = [[0, 0], [s(Math.max(-.37, from)), 0], [s(Math.max(-.37, from) + .25), 1], [s(to - .3), 1], [s(to), whole ? 1 : 0], [1, whole ? 1 : 0]];
      let last = 0; for (const [k, a] of stops) { last = Math.max(last, k); span.addColorStop(last, `rgba(0,0,0,${a})`); }
      b.fillStyle = span; b.fillRect(0, 0, W, H); b.globalCompositeOperation = "source-over";
      const lay = (c, a) => { c.g.clearRect(0, 0, c.c.width, c.c.height); c.g.drawImage(body.c, 0, 0, c.c.width, c.c.height); g.globalAlpha = a; g.drawImage(c.c, x0, y0, w, h); };
      lay(tiny, alpha * .28); lay(small, alpha * .7); g.globalAlpha = alpha * .4; g.drawImage(body.c, x0, y0, w, h);
      g.globalAlpha = 1;
    }
    // Where a grain of the hand lies, in its units; returns its weight.
    function home(p, t, out) {
      const part = p.i % 20, wrist = x => clamp((x + .36) / .2);
      if (part < 8) { const q = palmAt[p.i % palmAt.length]; out[0] = q[0]; out[1] = q[1]; return (Math.abs(q[1]) > .08 ? .55 : .1 + .22 * p.d) * wrist(q[0]); }
      const i = part < 18 ? Math.floor((part - 8) / 2) : 4, f = FINGERS[i], m = along(bones(t, i), p.a), edge = p.b < .45;
      const off = (edge ? (p.c < .65 ? -1 : 1) * (.8 + p.b * .4) : p.c * 2 - 1) * width(f, p.a);
      out[0] = m.q[0] + m.side[0] * off; out[1] = m.q[1] + m.side[1] * off;
      return (edge ? (p.c < .65 ? .36 : .24) : .14 + .24 * p.d) * wrist(out[0]);
    }
    function orb(g, x, y, R, a, face, open, smile, look) {
      if (a <= .01) return;
      const low = R < 28 ? .72 : 1;
      glow(g, DEEP, x, y, R * 2.3, R * 2.3, a * .42); glow(g, MID, x, y, R * 1.55, R * 1.55, a * .7);
      glow(g, LIGHT, x, y, R * 1.15, R * 1.15, a * .66); glow(g, CORE, x - R * .06, y - R * .08, R * .9, R * .9, a * .3 * low);
      if (face <= .01) return;
      gaze(g, FACE, x, y, R, Math.min(1, face * a * 1.15), open, smile, look);
    }
    return {
      dur: { show: DUR }, still: 6.6,
      pics: {
        "": { w: 1920, h: 1080, sky: [1190, 215], hand: [1068, 392], L: 210, R: 40, unit: [[944, 518], [1045, 512], [1140, 460], [1215, 420], [1280, 455], [1500, 440], [1550, 462], [1778, 478], [1778, 770], [1600, 862], [1596, 915], [1515, 955], [955, 874], [930, 835], [930, 600]] },
        "-m": { w: 960, h: 690, sky: [505, 118], hand: [235, 252], L: 180, R: 38, unit: [[298, 326], [370, 322], [490, 262], [560, 292], [688, 272], [866, 300], [864, 500], [746, 568], [742, 605], [710, 622], [312, 575], [298, 420]] },
      },
      place(G, P) {
        const L = Math.max(82, P.L * G.k), R = Math.max(21, P.R * G.k), [x, y0] = G.pt(P.hand[0], P.hand[1]);
        const low = G.words + L * .84, high = G.S[2] - L * .8; if (high < low) return null;
        const hx = clamp(x, low, high), y = Math.max(y0, G.S[1] + L * .52); if (y + L * .2 > G.S[3]) return null;
        const sky = G.pt(P.sky[0], P.sky[1]); sky[0] = clamp(sky[0], G.words + R * 2, G.S[2] - R * 2); sky[1] = Math.max(sky[1], G.S[1] + 6);
        const box = [Math.max(G.words, hx - L * 1.05), Math.max(G.S[1], Math.min(sky[1], y - L * 1.1) - R), Math.min(G.S[2], Math.max(hx + L * 1.05, sky[0] + R * 2)), Math.min(G.S[3], y + L * 1.05)];
        return { x: hx, y: y - L * .12, R, L, hx, hy: y, sky, top: G.S[1] + 4, zone: Math.max(46, R * 2.4), layers: [{ name: "shade", r: box }, { name: "glow", r: box }] };
      },
      draw({ ctx, at, t, v, look, shy, still, dpr }) {
        const g = ctx.glow, dim = ctx.shade, { R, L, hx, hy, sky } = at;                    // the hand always opens away from the words
        g.globalCompositeOperation = "source-over";
        const born = still ? 1 : ramp(t, .2, 1.4), bob = Math.sin(t * 2.4) * R * .08;
        const ox = at.x + shy[0], oy = at.y + shy[1] + bob;
        const first = t < 7;
        const ball = still ? 0 : first ? ramp(t, .75, 1.4) * (1 - ramp(t, T.pour, T.pour + .55)) : ramp(t, 10.35, 10.95) * (1 - ramp(t, DUR - .9, DUR - .45));
        const face = still ? 0 : first ? ramp(t, 1.3, 1.65) * (1 - ramp(t, T.pour - .15, T.pour + .15)) : ramp(t, 10.75, 11.0) * (1 - ramp(t, DUR - 1.05, DUR - .8));
        const open = first ? ramp(t, 1.5, 1.85) * blink(t, 2.5) : 1 - ramp(t, 11.3, 11.45);
        const smile = first ? .42 + .5 * ramp(t, 2.6, 3.0) : .95;
        // the stretch of the hand that exists: drawn from the wrist out, run out from the fingertips back
        const to = still ? 1.2 : t < T.spill ? lerp(-.4, 1.2, ramp(t, 3.85, T.drawn)) : lerp(1.2, -.4, ramp(t, T.spill + .85, 11.0));
        const lean = still ? 0 : .46 * ramp(t, T.spill - .2, T.spill + .55) + .025 * Math.sin(t * 1.3);
        const here = still ? 1 : ramp(t, 3.85, 4.3) * (1 - ramp(t, 10.7, 11.05));
        if (here > .01) {
          glow(dim, "0,0,0", hx, hy - L * .06, L * .85, L * .55, here * .3); dim.globalAlpha = 1;
          glow(g, DEEP, hx + L * .06, hy - L * .05, L * .66, L * .36, here * .34 * clamp((to + .3) / 1.4));
          hand(g, hx, hy, L, t, lean, here * .78, -.9, to, dpr);
        }
        // the sand: out of the roof, round, down into the shape of the hand, and away
        const pos = [0, 0];
        for (const p of swarm) {
          const weight = home(p, t, pos), turned = tipped(pos, lean), tx = hx + turned[0] * L, ty = hy + turned[1] * L, order = clamp((pos[0] + .36) / 1.0);
          const q = p.a < .8 ? Math.sqrt(p.b) * 1.04 : 1 + p.b * p.b * .8, an = p.c * TAU + t * (p.d - .5) * 1.3, tw = .68 + .32 * Math.sin(t * (2 + p.e * 6) + p.d * 30);
          const rgb = p.e > .97 ? (p.i & 1 ? ROSE : SKY) : p.e > .84 ? CORE : p.e > .46 ? LIGHT : p.e > .2 ? MID : DEEP;
          let x = ox + Math.cos(an) * q * R, y = oy + Math.sin(an) * q * R, a = p.i < 620 ? .7 : 0, size = .8 + p.e * R * .055;
          if (!still && t < 2.2) {                                             // a thin fall from above gathers into the round light
            const k = clamp((t - p.d * .8) / .95), fall = k * k;
            const sx = sky[0] + (p.a - .5) * 5, mx = lerp(sx, ox, smooth(k)) + (p.c - .5) * Math.sin(Math.PI * k) * R * .5;
            x = lerp(mx, x, smooth(clamp((k - .7) / .3))); y = lerp(lerp(sky[1], oy, fall), y, smooth(clamp((k - .7) / .3))); a *= k > 0 ? clamp(k * 4) : 0;
            if (k > 0 && k < 1) size *= .8;
          }
          // poured into the hand
          const e = still ? 1 : clamp((t - 3.45 - order * 1.35 - p.d * .25) / .75);
          if (e > 0) {
            const fromX = p.i < 620 ? x : tx + (p.b - .5) * L * .12, fromY = p.i < 620 ? y : ty - L * (.45 + p.c * .5);
            const k = smooth(e);
            x = lerp(fromX, tx + Math.sin(t * 5 + p.d * 50) * .5, k); y = lerp(fromY, ty + Math.cos(t * 4 + p.e * 50) * .5, e * e * (2 - e * e));
            a = lerp(p.i < 620 ? a : 0, weight, clamp(e * 1.6)); size = lerp(size, .65 + p.e * p.e * L * .012, k);
          }
          // and run out of it
          const off = still ? 0 : clamp((t - T.spill - .8 - (1 - order) * .45 - p.a * .25) / .8);
          if (off > 0) {
            x += (p.c - .35) * off * L * .2; y += off * off * L * (.55 + p.b * .5); a *= (1 - off) * (1 - off * .4);
          }
          grain(g, rgb, x, y, size * 1.45, a * tw);
        }
        // the wrist is sand that keeps falling away
        if (here > .02) for (const p of wristfall) {
          const age = (t * (.55 + p.b * .35) + p.a) % 1, from = tipped([-.36 + p.c * p.c * .22, (p.d - .5) * .17], lean);
          grain(g, p.e > .8 ? CORE : p.e > .4 ? LIGHT : p.e > .15 ? MID : DEEP, hx + from[0] * L - age * L * .06 + Math.sin(age * 6 + p.d * 30) * L * .008, hy + from[1] * L + age * age * L * (.3 + .3 * p.c), .7 + p.e * L * .009 * (1 - age * .5), here * (1 - age) * .85 * ramp(t, 4.0, 4.5));
        }
        // a thin stream of the room's own sand runs into the palm
        const HEAP = [-.05, .012], fill = still ? 1 : ramp(t, 5.55, 8.6);
        const spot = tipped(HEAP, lean), px = hx + spot[0] * L, py = hy + spot[1] * L, top = Math.max(at.top - hy, -L * .95) + hy;
        const flow = still ? 0 : ramp(t, 5.55, 6.1) * (1 - ramp(t, 8.45, 8.95));
        if (flow > .01) {
          const fade = g.createLinearGradient(0, top, 0, py);
          fade.addColorStop(0, `rgba(${SAND[1]},0)`); fade.addColorStop(.35, `rgba(${SAND[1]},${.42 * flow})`); fade.addColorStop(1, `rgba(${SAND[0]},${.8 * flow})`);
          g.strokeStyle = fade; g.lineCap = "round";
          for (const [wide, a] of [[.04, .3], [.012, .85]]) { g.globalAlpha = a; g.lineWidth = Math.max(1, L * wide); g.beginPath(); g.moveTo(px, top); for (let k = 1; k <= 14; k++) { const f = k / 14; g.lineTo(px + Math.sin(f * 5 - t * 2.2) * L * .012 * (1 - f * .6), lerp(top, py - L * .05 * fill, f)); } g.stroke(); }
          g.globalAlpha = 1;
          glow(g, CORE, px, py - L * .06 * fill, L * .05, L * .035, flow * .8);
        }
        if (!still && t > 5.0 && t < 9.9) for (const p of stream) {
          const age = (t * 1.25 + p.a) % 1, born2 = t - age / 1.25; if (born2 < 5.05 || born2 > 8.45) continue;
          const fall = age * (.45 + .55 * age), y = lerp(top, py - L * .04 * fill, fall);
          grain(g, SAND[p.i % SAND.length], px + Math.sin(fall * 5 - t * 2.2) * L * .012 * (1 - fall * .6) + (p.b - .5) * L * .035, y, 1 + p.c * L * .012, ramp(age, 0, .3) * (.55 + .45 * p.d));
        }
        // and gathers there as a small warm heap, which the tipped hand lets run through its fingers
        const gone = still ? 0 : ramp(t, T.spill + .1, T.spill + 1.0), heat = fill * (1 - gone);
        if (heat > .01) {
          glow(dim, "0,0,0", px, py - L * .02, L * .2, L * .1, heat * .35); dim.globalAlpha = 1;
          const tall = L * .13 * fill;
          // a soft mound, leaning with the hand; the grains give it its shape
          g.save(); g.translate(px, py); g.rotate(lean);
          glow(g, SAND[2], 0, -tall * .12, L * .15 * Math.sqrt(fill), L * .045, heat * .7); glow(g, SAND[0], 0, -tall * .42, L * .085 * Math.sqrt(fill), L * .05 * fill + 1, heat * .65);
          g.restore();
          glow(g, MID, px, py - tall * .3, L * .22, L * .14, heat * .45); glow(g, CORE, px, py - tall * .65, L * .045, L * .035, heat * .6);
        }
        // thin falls of it between the fingers
        const pour = still ? 0 : ramp(t, T.spill, T.spill + .45) * (1 - ramp(t, 10.7, 11.1));
        if (pour > .01) for (const p of swarm) {
          if (p.i >= 330) break;
          const gap = p.i % 3, age = (t * (1.25 + p.b * .2) + p.a) % 1, from = tipped([[.2, .235, .19][gap] + (p.c - .5) * .05, [-.066, -.002, .058][gap]], lean);
          grain(g, p.e > .8 ? CORE : SAND[p.i % SAND.length], hx + from[0] * L + age * L * .03 + (p.d - .5) * L * .022 * (1 + age), hy + from[1] * L + age * (.2 + .8 * age) * L * .52, 1.3 + p.e * L * .014 * (1 - age * .4), pour * (1 - age * age * age));
        }
        if (fill > .01) for (const p of heap) {
          if (p.d > fill * 1.05) continue;
          const side = p.a * 2 - 1, q = tipped([HEAP[0] + side * .13 * Math.sqrt(fill), HEAP[1] + (p.b - .5) * .035 - p.c * (1 - side * side) * .085 * fill], lean);
          let x = hx + q[0] * L, y = hy + q[1] * L, a = .85;
          const run = still ? 0 : clamp((t - T.spill - (1 - p.a) * .35 - p.d * .25) / .95);
          if (run > 0) { const slide = smooth(clamp(run / .5)), drop = Math.max(0, run - .35) / .65; x += slide * L * (.14 + .16 * p.e) * (1 - side * .35); y += slide * L * .1 + drop * drop * L * .55; a *= 1 - drop * drop; }
          grain(g, p.e > .75 ? CORE : SAND[p.i % SAND.length], x, y, 1 + p.e * L * .013, a * (.75 + .25 * Math.sin(t * 3 + p.b * 40)));
        }
        // the round light goes back up into the roof
        const up = still ? 0 : ramp(t, DUR - .95, DUR - .05);
        if (up > 0) for (const p of motes) {
          const k = smooth(clamp((up - p.d * .35) / .65)); if (k <= 0 || k >= 1) continue;
          grain(g, p.c > .5 ? CORE : LIGHT, lerp(ox + (p.a - .5) * R * 1.6, sky[0] + (p.a - .5) * 6, k), lerp(oy + (p.b - .5) * R * 1.6, sky[1], k), 1 + p.e * R * .05, Math.sin(Math.PI * k) * .85);
        }
        orb(g, ox, oy, R * (first ? .6 + .4 * born : 1 - .3 * ramp(t, DUR - .9, DUR - .4)), ball * .94, face, open, smile, look);
        g.globalAlpha = 1;
      },
    };
  })();

  const ROOMS = { lahari, akasa, shunya, laya, usma, samya, spanda, tula, home, agni, galana };

  // ---- between rooms and at the end: what ties the rooms together ----------------------------------------------------------
  // Which rooms have performed in this tab, and whether the ending at Home has begun.
  const SEEN = "light:rooms", PAIR = "light:pair", seenRooms = new Set(); let paired = false;
  try { for (const id of JSON.parse(sessionStorage.getItem(SEEN) || "[]")) seenRooms.add(id); paired = !!sessionStorage.getItem(PAIR); } catch {}
  const saw = id => { seenRooms.add(id); try { sessionStorage.setItem(SEEN, JSON.stringify([...seenRooms])); } catch {} };

  // A second light comes to the first at Home; they circle each other and settle side by side in the window.
  const meet = (() => {
    const MEET = 14, DUSK = "4,8,18";
    // the lamps' own light: warm honey, and a pale peach cream only a breath rosier
    const A = { out: "184,100,42", mid: "226,138,60", near: "246,172,90", lamp: "255,214,156", face: { core: "255,236,202", iris: "134,84,44", ink: "38,18,10", glass: "206,118,44" } };
    const B = { out: "184,110,72", mid: "224,148,104", near: "244,184,142", lamp: "255,224,198", face: { core: "255,234,218", iris: "140,84,66", ink: "44,20,16", glass: "206,112,72" } };
    const bits = [grains(720, 311), grains(600, 313)];
    const slow = (t, at) => blink(at + (t - at) / 2.4, at);                                   // a slow blink
    const bez = (p, u) => { const q = 1 - u; return [0, 1].map(i => q * q * q * p[0][i] + 3 * q * q * u * p[1][i] + 3 * q * u * u * p[2][i] + u * u * u * p[3][i]); };
    const mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
    const bump = (t, a, b) => Math.sin(Math.PI * clamp((t - a) / (b - a)));
    // Where the two are at time t, in units of the first one's radius from the middle of their place.
    const FINAL = .75, DROP = .22;
    function path(t) {
      const near = [-2.05, 0], far = [2.0, .05];
      let a = t < 3.2 ? bez([[-3.4, 1.5], [-3.9, .1], [-3, -.6], near], smooth(clamp(t / 3.2))) : near;
      let b = [5, -.45];
      if (t >= 3.3) b = mix([5, -.45], [2.8, -.08], ramp(t, 3.3, 4.5));
      if (t >= 4.7) b = mix([2.8, -.08], [3.35, .08], ramp(t, 4.7, 5.25));                      // shy: draws back a little
      if (t >= 5.35) b = mix([3.35, .08], far, ramp(t, 5.35, 6.4));
      a = [a[0], a[1] - .3 * bump(t, 4.75, 5.2)];                                              // a small start on noticing
      if (t > 6.6) {
        const u = clamp((t - 6.6) / 5.2), e = smooth(u), an = e * TAU, r = lerp(2.02, FINAL, ramp(u, .1, 1)), h = Math.sin(Math.PI * u);
        const x = Math.cos(an) * r, y = Math.sin(an) * h * 1.05;
        a = [-x, -y]; b = [x, y + DROP * e];
      }
      if (t > 11.8) { const k = ramp(t, 11.8, 13.4); a = [-FINAL + .02 * k, 0]; b = [FINAL - .02 * k, DROP]; }
      return [a, b];
    }
    // One round light, built like the other rooms' shy light: a loose ball of grains round a soft core, soft features.
    function lamp(g, C, p, o) {
      const { x, y, R, a, face, open, smile, look, tilt, t } = o; if (a <= .01) return;
      glow(g, C.out, x, y, R * 1.8, R * 1.8, a * .28); glow(g, C.mid, x, y, R * 1.45, R * 1.45, a * .66);
      glow(g, C.near, x, y, R * 1.12, R * 1.12, a * .64); glow(g, C.lamp, x - R * .1, y - R * .12, R * .8, R * .8, a * .2);
      g.globalCompositeOperation = "lighter";
      for (const m of p) {
        const q = m.a < .8 ? Math.sqrt(m.b) * 1.05 : 1 + m.b * m.b * .6, th = m.c * TAU + t * (m.d - .5) * .7, tw = .5 + .5 * Math.sin(t * (1.6 + m.e * 3) + m.d * 30) * .6;
        grain(g, m.e > .93 ? C.lamp : m.e > .6 ? C.near : m.e > .25 ? C.mid : C.out, x + Math.cos(th) * q * R, y + Math.sin(th) * q * R, (R < 26 ? .8 : 1.3) + m.e * R * .09, a * tw * (R < 26 ? .38 : .46));
      }
      g.globalCompositeOperation = "source-over";
      return () => {
      if (face <= .01) return;
      gaze(g, C.face, x, y, R, Math.min(1, face * a * 1.15), open, smile, look, tilt);
      };
    }
    function draw({ ctx, at, t }) {
      const g = ctx["glow pair"], dim = ctx["shade pair"], { x: X, y: Y, R, RB } = at; g.globalCompositeOperation = "source-over";
      const rest = t >= MEET, q = Math.max(0, t - MEET), [pa, pb] = path(Math.min(t, MEET));
      const home_in = ramp(t, 11.3, 13.6);                                      // down to the window's sill
      const put = p => [X + p[0] * R, Y + (p[1] + at.sink * home_in) * R];
      let [ax, ay] = put(pa), [bx, by] = put(pb);
      // depth while they circle
      const turn = t > 6.6 && t < 11.8 ? Math.sin(smooth((t - 6.6) / 5.2) * TAU) * Math.sin(Math.PI * (t - 6.6) / 5.2) : 0;
      const breathA = Math.sin(t * 1.45), breathB = Math.sin(t * 1.45 - 1.1), settled = ramp(t, 11.8, 13.4);
      const ra = R * (.3 + .7 * ramp(t, 0, 3)) * (1 - .1 * turn) * (1 + .022 * breathA);
      const rb = RB * (.55 + .45 * ramp(t, 3.3, 5.8)) * (1 + .1 * turn) * (1 + .025 * breathB);
      ay += breathA * R * .035; by += breathB * R * .035;
      const to = (x0, y0, x1, y1) => { const d = Math.hypot(x1 - x0, y1 - y0) || 1; return [(x1 - x0) / d, (y1 - y0) / d]; };
      const seeA = to(ax, ay, bx, by), seeB = to(bx, by, ax, ay);
      let lookA, lookB, openA, openB, smileA, smileB;
      if (!rest) {
        lookA = t < 3.2 ? [.6, -.35] : t < 3.6 ? mix([.6, -.35], [-.8, 0], ramp(t, 3.2, 3.6)) : mix([-.8, 0], seeA, ramp(t, 4.15, 4.5));
        lookA = mix(lookA, [.3, .05], settled);
        lookB = mix([-.5, .2], seeB, ramp(t, 4.3, 4.65));
        lookB = mix(lookB, [.55, .85], ramp(t, 4.9, 5.15));                                      // looks away, then back
        lookB = mix(lookB, seeB, ramp(t, 5.9, 6.3));
        lookB = mix(lookB, [-.3, .05], settled);
        openA = ramp(t, 2.7, 3.0) * blink(t, 4.62) * blink(t, 8.9) * slow(t, 13.1);
        openB = ramp(t, 4.0, 4.35) * (1 - .5 * ramp(t, 4.9, 5.1) * (1 - ramp(t, 6.0, 6.4))) * blink(t, 5.75) * blink(t, 9.7) * slow(t, 13.3);
        smileA = .22 + .35 * ramp(t, 5.9, 6.4) + .38 * settled; smileB = .12 + .3 * ramp(t, 6.3, 6.9) + .48 * settled;
      } else {
        const glance = (every, from, long) => { const p = (q + every - from) % every; return ramp(p, 0, .3) * (1 - ramp(p, long, long + .35)); };
        const gA = glance(11, 4, 1.5), gB = Math.max(glance(11, 4.55, 1.3), glance(17, 12, 1.4));
        lookA = mix([.3, .05], [1, .15], gA); lookB = mix([-.3, .05], [-1, -.1], gB);
        const now_and_then = (every, from) => slow((q + every - from) % every, .6);
        openA = now_and_then(6.1, 2.6) * slow(q, 11.4); openB = now_and_then(7.7, 4.6) * slow(q, 11.6);
        smileA = .95; smileB = .9 + .1 * gB;
      }
      // the faint way they have just come
      if (t > .15 && t < 12.6) {
        g.globalCompositeOperation = "lighter";
        for (let n = 1; n <= 22; n++) {
          const was = t - n * .045, fade = 1 - n / 23; if (was < 0) break;
          const [wa, wb] = path(was), m = bits[0][n], m2 = bits[1][n];
          const moved = (u, v, since) => clamp(Math.hypot(u[0] - v[0], u[1] - v[1]) * R * 2) * since;
          const ga = moved(wa, path(Math.max(0, was - .05))[0], 1), gb = moved(wb, path(Math.max(0, was - .05))[1], ramp(was, 3.4, 4));
          grain(g, A.near, X + wa[0] * R + (m.a - .5) * R * .6, Y + (wa[1] + at.sink * ramp(was, 11.3, 13.6)) * R + (m.b - .5) * R * .6, 1 + m.c * R * .09, fade * fade * ga * .5);
          grain(g, B.mid, X + wb[0] * R + (m2.a - .5) * R * .5, Y + (wb[1] + at.sink * ramp(was, 11.3, 13.6)) * R + (m2.b - .5) * R * .5, 1 + m2.c * RB * .09, fade * fade * gb * .45);
        }
        g.globalCompositeOperation = "source-over";
      }
      // their light on the sill they come to rest on
      glow(g, A.mid, ax, ay + ra * 1.1, ra * 1.9, ra * .34, home_in * home_in * .62); glow(g, B.mid, bx, by + rb * 1.1, rb * 1.9, rb * .34, home_in * home_in * .54);
      // a soft patch of night behind them, so the city does not swallow them
      const nearA = ramp(t, .2, 1.8), nearB = ramp(t, 3.3, 5);
      glow(dim, DUSK, ax, ay - ra * .15, ra * 3, ra * 2.6, .78 * nearA); glow(dim, DUSK, bx, by - rb * .15, rb * 3, rb * 2.6, .78 * nearB);
      glow(dim, DUSK, (ax + bx) / 2, (ay + by) / 2 - ra * .1, ra * 3.6, ra * 2.5, .45 * nearA * nearB);
      dim.globalAlpha = 1;
      const first = [A, bits[0], { x: ax, y: ay, R: ra, a: .84 * ramp(t, 0, 1.1) * (1 + .04 * breathA), face: ramp(t, 2.6, 3.0), open: openA, smile: smileA, look: lookA, tilt: .24 * settled, t }];
      const second = [B, bits[1], { x: bx, y: by, R: rb, a: .82 * ramp(t, 3.3, 4.6) * (1 + .045 * breathB), face: ramp(t, 3.9, 4.35), open: openB, smile: smileB, look: lookB, tilt: -.27 * settled, t: t + 40 }];
      for (const face of (turn > 0 ? [first, second] : [second, first]).map(([C, p, o]) => lamp(g, C, p, o))) face?.();
      // never over the window's frame
      for (const c of [g, dim]) {
        c.globalAlpha = 1; c.globalCompositeOperation = "destination-out"; c.fillStyle = "#000";
        for (const bar of at.bars) { c.beginPath(); bar.forEach((v, i) => { const [x, y] = at.pt(v[0], v[1]); i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); c.fill(); }
        c.globalCompositeOperation = "source-over";
      }
      if (at.fade) feather(ctx, at.fade);
    }
    // Where they meet: over the city in the right-hand pane, under the airship's way. `sink`: from there down to the sill.
    const spot = { "": { at: [1560, 318], R: 44, sink: 1.88 }, "-m": { at: [675, 190], R: 44, sink: 1.28 } };
    function layers(x, y, x0, y0, x1, y1, R) { const r = [x + x0 * R, y + y0 * R, x + x1 * R, y + y1 * R]; return [{ name: "shade pair", r }, { name: "glow pair", r }]; }
    function place(G, P) {
      // a narrow column: the two are drawn smaller and further inward, so that their circling stays on the screen
      const narrowed = column(G);
      let [x, y] = G.pt(P.meet.at[0], P.meet.at[1]); const R = Math.max(18, P.meet.R * G.k * (narrowed ? .84 : 1)), RB = R * .83;
      if (narrowed) x = Math.min(x, G.S[2] - 3.5 * R);
      if (x - 2.5 * R < G.words || x + 2.3 * R > G.S[2] || y - 2.2 * R < G.S[1]) return null;
      const sink = P.meet.sink * P.meet.R * G.k / R, rest = y + sink * R; if (rest + 1.6 * R > G.S[3]) return null;
      return { x, y, R, RB, sink, zone: 0, bars: P.bars, pt: G.pt, ...(narrowed && { fade: [[G.S[2], G.S[2] - 34]] }), layers: layers(x, y, -5.8, -3.8, 6.4, sink + 3.2, R), small: layers(x, rest, -3.7, -3, 3.7, 2.4, R) };
    }
    const pics = {}; for (const k in spot) pics[k] = { ...home.pics[k], meet: spot[k] };
    return { key: "home", MEET, dur: { show: MEET }, still: MEET, pics, place, draw };
  })();

  // The settled pair stays at Home: a few small pictures a second, and only while that picture is at rest.
  let pair = null, tender = 0;
  const atHome = () => onRoom()?.id === "home";
  function pairStart(room, level) {
    const s = prepare(room, meet); if (!s) return false;
    pairDrop();
    const dpr = Math.min(1.5, devicePixelRatio || 1), ctx = {}, used = [];
    let after = room.querySelector(":scope>.story");
    for (const [i, { name, r }] of s.at.small.entries()) {
      const c = document.createElement("canvas"); c.className = "egg-pair"; c.setAttribute("aria-hidden", "true");
      const l = Math.floor(Math.max(r[0], s.G.S[0])), t = Math.floor(Math.max(r[1], s.G.S[1])), w = Math.max(1, Math.ceil(Math.min(r[2], s.G.S[2]) - l)), h = Math.max(1, Math.ceil(Math.min(r[3], s.G.S[3]) - t));
      Object.assign(c.style, { position: "absolute", pointerEvents: "none", mixBlendMode: i ? "normal" : "multiply", left: l + "px", top: t + "px", width: w + "px", height: h + "px", opacity: level });
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      after.after(c); after = c;
      const g = c.getContext("2d"); ctx[name] = g; used.push({ c, g, l, t });
    }
    pair = { room, kind: "pair", ...s, ctx, used, dpr, still: false, v: 0, t: meet.MEET, dur: meet.MEET, level, since: performance.now(), then: performance.now(), poly: s.P.unit.map(q => s.G.pt(q[0], q[1])) };
    paint(0, pair); pairTick();
    return true;
  }
  function pairDrop() {
    clearTimeout(tender); tender = 0; const p = pair; pair = null;
    p?.used.forEach(u => { u.c.remove(); u.c.width = u.c.height = 0; });
  }
  // Fades are counted here: in softly after an absence, out softly when something else takes the picture.
  function pairTick() {
    clearTimeout(tender); const p = pair; if (!p) return;
    if (lean() || document.hidden || root.classList.contains("still")) return pairDrop();
    const t = performance.now(), dt = Math.min(.2, (t - p.then) / 1000), ok = free(p.room) && !now; p.then = t;
    if (!atHome()) {                                                                         // left: they fade with their room, then go
      p.left ||= t; if (t - p.left > 500) return pairDrop();
      return void (tender = setTimeout(pairTick, 84));
    }
    p.left = 0;
    p.level = clamp(p.level + (ok ? dt / .9 : -dt / .45));
    if (!ok && !p.level) return pairDrop();
    p.used.forEach(u => u.c.style.opacity = p.level);
    p.t = meet.MEET + (t - p.since) / 1000; paint(0, p);
    tender = setTimeout(pairTick, 84);
  }

  // Changing rooms: a small light goes ahead, the way the visitor is going. It never holds the change up.
  const LIGHT = { home: "255,190,104", tula: "255,196,108", spanda: "255,186,92", akasa: "255,152,62", galana: "255,196,124", agni: "255,132,56",
    shunya: "255,178,96", lahari: "214,246,255", laya: "170,214,255", usma: "255,188,104", samya: "244,180,82" };
  const sparks = grains(15, 331), WAIT = .22, FLY = .7;                // s: the rooms cross-fade first, then it goes
  let dart = null;
  function dartEnd() { const d = dart; dart = null; if (!d) return; cancelAnimationFrame(d.raf); d.c.remove(); d.c.width = d.c.height = 0; }
  function dartOff() { return !seenRooms.size || lean() || document.hidden || root.classList.contains("still"); }
  function dartGo(from, to) {
    dartEnd(); if (dartOff() || [from, to].some(r => ROOMS[r.id] && !partOf(r))) return;       // none over a scene without a light, coming or going
    const all = [...box.querySelectorAll(".room")], i = all.indexOf(from), j = all.indexOf(to), n = all.length; if (i < 0 || j < 0 || i === j) return;
    const way = (j - i + n) % n === 1 ? 1 : (i - j + n) % n === 1 ? -1 : j > i ? 1 : -1;
    const copy = to.querySelector(".room-copy"), story = to.querySelector(":scope>.story");
    const left = !narrow.matches && copy ? copy.offsetLeft + copy.offsetWidth : 0, wide = to.clientWidth - left;
    const top = story ? story.offsetTop : 0, tall = story?.offsetHeight || to.clientHeight * .6; if (wide < 200) return;
    const length = Math.min(wide * .56, 460), mid = left + wide * .48, x0 = mid - way * length / 2, x1 = mid + way * length / 2, y = top + tall * (narrow.matches ? .25 : .18), rise = tall * .06;
    const l = Math.floor(Math.min(x0, x1) - 36), t = Math.floor(y - rise - 36), w = Math.ceil(length + 72), h = Math.ceil(rise + 72), dpr = Math.min(1.5, devicePixelRatio || 1);
    const c = document.createElement("canvas"); c.className = "egg-dart"; c.setAttribute("aria-hidden", "true");
    Object.assign(c.style, { position: "absolute", pointerEvents: "none", zIndex: 1, left: to.offsetLeft + to.clientLeft + l + "px", top: to.offsetTop + to.clientTop + t + "px", width: w + "px", height: h + "px" });
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); box.append(c);
    let units = null, boxes = null;
    const rgb = (to.id === "laya" && /laya-solid\//.test(story?.querySelector(":scope>img")?.getAttribute("src") || "")) ? "255,190,112" : LIGHT[to.id] || "255,200,130";
    const d = dart = { c, g: c.getContext("2d"), raf: 0, age: 0, last: 0 };
    const at = u => [x0 - l + (x1 - x0) * u, y - t - Math.sin(Math.PI * u) * rise];
    const go = u => 1 - Math.pow(1 - clamp(u), 1.6);
    // kept off the units, the words, buttons and links of both rooms; read when it first shows, so late buttons count too
    function keepOff() {
      units = []; boxes = []; const base = c.getBoundingClientRect();
      for (const room of [from, to]) {
        const part = partOf(room), got = part && geometry(room, part);
        if (got) units.push(got.P.unit.map(q => got.G.pt(q[0], q[1])).map(([px, py]) => [px - l, py - t]));
        for (const e of room.querySelectorAll("button,a,.room-copy>*,.versions,.room-hear")) { const r = e.getBoundingClientRect(); if (r.width && r.height) boxes.push([r.left - base.left - 4, r.top - base.top - 4, r.width + 8, r.height + 8]); }
      }
    }
    function dartTick(ts) {
      if (dart !== d) return; if (dartOff()) return dartEnd();
      d.age += d.last ? Math.min(.05, (ts - d.last) / 1000) : 0; d.last = ts;
      const s = (d.age - WAIT) / FLY, g = d.g; if (s >= 1.3) return dartEnd();
      d.raf = requestAnimationFrame(dartTick);
      if (s <= 0) return;
      if (!units) keepOff();
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const here = ramp(s, 0, .14) * (1 - ramp(s, .8, 1.08)), [hx, hy] = at(go(s));
      glow(g, rgb, hx, hy, 21, 21, here * .42); glow(g, rgb, hx, hy, 10.5, 10.5, here); glow(g, "255,246,226", hx, hy, 6, 6, here);
      for (let k = 1; k <= 9; k++) {                                                         // a soft streak right behind the head
        const when = s - k * .014; if (when < 0 || when > 1) continue; const [px, py] = at(go(when)); glow(g, rgb, px, py, 9 - k * .6, 7 - k * .5, here * .34 * (1 - k / 10));
      }
      for (const p of sparks) {                                                              // the tail, along the way it came
        const age = (p.i + 1) / sparks.length, when = s - .025 - age * .36 - (p.a - .5) * .03; if (when < 0 || when > 1) continue;
        const [px, py] = at(go(when));
        grain(g, rgb, px + (p.b - .5) * 8, py + (p.c - .5) * (5 + age * 12), 5 - age * 3.4 + p.d * p.d * 2.4, (1 - age * .72) * (1 - ramp(s, .92, 1.28)) * (.8 + .2 * p.e));
      }
      g.globalAlpha = 1; g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000";
      for (const poly of units) { g.beginPath(); poly.forEach((p, k) => k ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); }
      for (const r of boxes) g.fillRect(...r);
      g.globalCompositeOperation = "source-over";
    }
    d.raf = requestAnimationFrame(dartTick);
  }

  // Every room that can hold its light has shown it. A room with no part, or no place for it at this size, does not count.
  const allSeen = () => [...box.querySelectorAll(".room")].every(room => {
    if (!ROOMS[room.id] || seenRooms.has(room.id)) return true;
    const part = partOf(room), got = part && geometry(room, part);
    if (!part) return true;                                                                  // a scene with no light of its own
    return got ? !part.place(got.G, got.P) : false;
  });
  let arrived = true;                                                                        // Home has not been at rest since it was last left
  let held = 0;                                                                              // s: where the ending was when the picture was taken from it
  // Home's own special case. True when it has taken Home over, so the usual performance stays away.
  function home_end(room, rested, t) {
    if (room.id !== "home") return false;
    if (paired) {
      if (pair || now) return true; if (!prepare(room, meet)) return false;
      if (rested < 600) return true;
      if (!held) pairStart(room, 0);
      else if (start(room, "meet", null, meet)) {                                              // taken up again a moment before, fading in
        now.t = Math.max(0, held - 1); held = 0; paint(0);
        now.used.forEach(u => u.c.classList.add("calm")); void now.used[0].c.offsetWidth; now.used.forEach(u => u.c.classList.add("in"));
      }
      return true;
    }
    if (!allSeen() || !prepare(room, meet)) return false;
    if (!arrived && t < (due.home ?? 0)) return false;
    if (!now && rested >= SETTLE && start(room, "meet", null, meet)) { paired = true; arrived = false; try { sessionStorage.setItem(PAIR, 1); } catch {} }
    return true;
  }

  // ---- the shared stage: where, when, and when not -----------------------------------------------------------------------
  const stages = new Map(), pointer = { x: -1e5, y: -1e5 };
  const SETTLE = 2500, AGAIN = 300000, UNEVEN = 30000;                                  // ms: rest before a performance, time between two, give or take
  let now = null, raf = 0, last = 0, idle = 0, calm = 0, due = {}, shows = {}, look = [0, 0], shyness = [0, 0], resting = "";
  const onRoom = () => box.querySelector(".room.on");
  // Nothing while the picture is not at rest: an opening, a changeover or an event film has the stage.
  function free(room) {
    const story = room.querySelector(":scope>.story");
    if (!story || !room.classList.contains("on") || document.hidden || root.classList.contains("still") || room.classList.contains("flat")) return false;
    if (room.classList.contains("opening") || !story.classList.contains("live") || story.classList.contains("shut") || story.classList.contains("turning")) return false;
    const playing = story.querySelectorAll(":scope>video.show:not(.book):not(.turn)").length;
    return lean() ? true : playing === 1;
  }
  // The picture's own mapping: poster pixels to pixels of the room.
  function geometry(room, part) {
    const story = room.querySelector(":scope>.story"), img = story?.querySelector(":scope>img");
    const m = img && /poster(-m)?\.webp/.exec(img.getAttribute("src") || ""), P = m && part.pics[m[1] || ""];
    if (!P || !img.complete || !img.naturalWidth) return null;
    const W = img.offsetWidth, H = img.offsetHeight; if (!W || !H) return null;
    const k = Math.max(W / P.w, H / P.h), pos = getComputedStyle(img).objectPosition.split(" ").map(parseFloat);
    const X = story.offsetLeft + img.offsetLeft, Y = story.offsetTop + img.offsetTop, ox = X + (W - P.w * k) * pos[0] / 100, oy = Y + (H - P.h * k) * pos[1] / 100;
    const copy = room.querySelector(".room-copy"), beside = !narrow.matches && copy;
    const S = [Math.max(X, story.offsetLeft), Math.max(Y, story.offsetTop), Math.min(X + W, story.offsetLeft + story.offsetWidth), Math.min(Y + H, story.offsetTop + story.offsetHeight)];
    const words = Math.max(S[0], beside ? copy.offsetLeft + copy.offsetWidth : 0);
    return { P, G: { img, k, S, words, pt: (x, y) => [ox + x * k, oy + y * k] } };
  }
  // A room with two scenes: the one on show.
  function partOf(room) {
    const part = ROOMS[room.id];
    // before the room is built, the pressed button names the scene to come
    return part?.version ? part.version(room.querySelector(":scope>.story>img")?.getAttribute("src") || (room.querySelector('.versions [aria-pressed="true"]')?.dataset.story || "") + "/") : part;
  }
  const keyOf = room => partOf(room)?.key || room.id;
  function prepare(room, part = partOf(room)) {
    if (!part) return null;
    const got = geometry(room, part); if (!got) return null;
    const at = part.place(got.G, got.P); if (!at) return null;
    return { part, at, ...got };
  }
  function start(room, kind, frozen, part) {
    if (!free(room)) return false;
    const s = prepare(room, part); if (!s) return false;
    stop(false);
    const dpr = Math.min(1.5, devicePixelRatio || 1), still = lean(), key = s.part.key || room.id, n = shows[key] || 0;
    let cv = stages.get(room); if (!cv) stages.set(room, cv = {});
    const ctx = {}, used = [];
    let after = room.querySelector(":scope>.story");
    for (const { name, r } of s.at.layers) {
      const c = cv[name] || (cv[name] = document.createElement("canvas"));
      c.className = "ember " + name; c.setAttribute("aria-hidden", "true");
      const l = Math.floor(Math.max(r[0], s.G.S[0])), t = Math.floor(Math.max(r[1], s.G.S[1])), w = Math.max(1, Math.ceil(Math.min(r[2], s.G.S[2]) - l)), h = Math.max(1, Math.ceil(Math.min(r[3], s.G.S[3]) - t));
      Object.assign(c.style, { left: l + "px", top: t + "px", width: w + "px", height: h + "px" });
      c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      after.after(c); after = c;
      const g = c.getContext("2d", name === "glow" ? undefined : { alpha: true }); ctx[name] = g; used.push({ c, g, l, t });
    }
    s.part.prepare?.(s.G, s.P, s.at, dpr);
    const poly = s.P.unit.map(q => s.G.pt(q[0], q[1]));
    now = { room, kind, ...s, ctx, used, dpr, still, v: n & 1, t: still ? s.part.still : frozen ?? 0, frozen: frozen != null, poly, dur: s.part.dur[kind === "peek" ? "peek" : "show"], words: s.G.words };
    look = [0, 0]; shyness = [0, 0]; last = 0;
    if (kind === "show" && !still) { saw(room.id); if (room.id === "home") arrived = false; shows[key] = n + 1; due[key] = performance.now() + AGAIN + (Math.random() * 2 - 1) * UNEVEN; }
    paint(0);
    if (still) {                                                                              // no movement: the smiling face fades in and out
      used.forEach(u => u.c.classList.add("calm")); void used[0].c.offsetWidth; used.forEach(u => u.c.classList.add("in"));
      now.out = setTimeout(() => { used.forEach(u => u.c.classList.remove("in")); now.out = setTimeout(() => stop(false), 700); }, 3600);
    } else if (!raf) raf = requestAnimationFrame(emberTick);
    return true;
  }
  function paint(dt, a = now) {
    const at = a.at;
    // gaze follows the pointer a little; near, the light leans shyly away
    const dx = pointer.x - at.x, dy = pointer.y - at.y, far = Math.hypot(dx, dy), watching = a.kind === "show" && far < 1e4;
    const want = watching ? [dx / Math.max(far, 160), dy / Math.max(far, 160)] : [0, 0];
    const shy = watching && far < at.zone * 1.4 ? (1 - far / (at.zone * 1.4)) * at.R * .45 / Math.max(far, 1) : 0;
    const k = 1 - Math.exp(-dt * 6);
    look = look.map((v, i) => lerp(v, want[i], k)); shyness = shyness.map((v, i) => lerp(v, -[dx, dy][i] * shy, k));
    for (const u of a.used) { u.g.setTransform(1, 0, 0, 1, 0, 0); u.g.globalAlpha = 1; u.g.globalCompositeOperation = "source-over"; u.g.clearRect(0, 0, u.c.width, u.c.height); u.g.setTransform(a.dpr, 0, 0, a.dpr, -u.l * a.dpr, -u.t * a.dpr); }
    a.part.draw({ ctx: a.ctx, at, t: a.t, peek: a.kind === "peek", v: a.v, look, shy: shyness, still: a.still, end: a.dur, dpr: a.dpr });
    // never over the unit (or what else the part names), the words or the button
    const copy = a.room.querySelector(".room-copy"), b = a.room.querySelector(":scope>.story-replay");
    for (const u of a.used) {
      const g = u.g; g.globalAlpha = 1; g.globalCompositeOperation = "destination-out"; g.fillStyle = "#000";
      for (const poly of [a.poly, ...a.at.also || []]) { g.beginPath(); poly.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fill(); }
      if (copy && !narrow.matches) g.fillRect(copy.offsetLeft, copy.offsetTop, copy.offsetWidth, copy.offsetHeight);
      if (b && !b.hidden && b.offsetWidth) g.fillRect(b.offsetLeft - 2, b.offsetTop - 2, b.offsetWidth + 4, b.offsetHeight + 4);
      g.globalCompositeOperation = "source-over";
    }
  }
  function emberTick(ts) {
    raf = 0; const a = now; if (!a || a.still) return;
    const dt = last ? Math.min(.1, (ts - last) / 1000) : 0; last = ts;
    if (!free(a.room)) return stop(true);
    if (!a.frozen) a.t += dt;
    if (a.t >= a.dur) { if (a.kind === "meet") pairStart(a.room, 1); return stop(false); }   // the pair takes over where the ending leaves off
    paint(dt); raf = requestAnimationFrame(emberTick);
  }
  // `cut`: something else has the stage, so go now, softly.
  function stop(cut) {
    const a = now; if (!a) return; now = null; clearTimeout(a.out);
    if (a.kind === "meet" && a.t < a.dur && onRoom() === a.room) held = a.t;                  // still at Home: it goes on afterwards
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (a.kind !== "peek") { calm = 0; arm(); }
    const gone = () => { if (now?.room === a.room) return; a.used.forEach(u => { u.c.remove(); u.c.width = u.c.height = 0; }); };
    if (cut && !document.hidden) { a.used.forEach(u => u.c.classList.add("gone")); setTimeout(gone, 260); }
    else a.used.forEach(u => { u.c.remove(); u.c.width = u.c.height = 0; });
  }

  // Each room performs once when its picture first comes to rest, then again about every five minutes while it is on show.
  // Once begun it counts, even if the visitor leaves half way. Nothing the visitor does starts it.
  function arm(wait = 1000) {
    clearTimeout(idle); idle = 0; const room = onRoom(); if (!room || !ROOMS[room.id] || lean() || document.hidden) return;
    idle = setTimeout(() => {
      const t = performance.now(), key = keyOf(room);
      if (now || !free(room) || key !== resting) { calm = 0; resting = key; if (room.id === "home" && !now) arrived = true; }
      else { calm ||= t; if (!home_end(room, t - calm, t) && t - calm >= SETTLE && t >= (due[key] ?? 0)) start(room, "show"); }
      arm();
    }, wait);
  }
  function where(room, e) { const r = room.getBoundingClientRect(); return [e.clientX - r.left - room.clientLeft + room.scrollLeft, e.clientY - r.top - room.clientTop + room.scrollTop]; }
  for (const room of box.querySelectorAll(".room")) {
    if (!ROOMS[room.id]) continue;
    room.addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      [pointer.x, pointer.y] = where(room, e);
    }, { passive: true });
    room.addEventListener("pointerleave", () => { pointer.x = pointer.y = -1e5; });
  }
  // also when the scene under it was swapped for another version's
  const check = () => { if (now && (!free(now.room) || (ROOMS[now.room.id].version && partOf(now.room) !== now.part))) stop(true); };
  let shown = null;
  function changed() {
    check(); const room = onRoom();
    if (room === shown) return;
    if (shown && room) dartGo(shown, room);
    if (room?.id === "home") arrived = true; else held = 0;                                 // left: it counts as seen
    shown = room; calm = 0; pointer.x = pointer.y = -1e5; arm();
  }
  new MutationObserver(changed).observe(box, { subtree: true, attributes: true, attributeFilter: ["class", "src"] });
  new MutationObserver(() => { check(); if (root.classList.contains("still")) { pairDrop(); dartEnd(); } arm(); }).observe(root, { attributes: true, attributeFilter: ["class"] });
  new ResizeObserver(() => { if (now) stop(true); pairDrop(); dartEnd(); }).observe(box);
  document.addEventListener("visibilitychange", () => { if (document.hidden) { stop(false); pairDrop(); dartEnd(); clearTimeout(idle); idle = 0; } else arm(); });
  reduce.addEventListener("change", () => { stop(true); pairDrop(); dartEnd(); arm(); });
  changed();
})();
