// Picture cards: a few words open a small polaroid. Each has its own switch; with it off, or with the picture missing,
// the words stay plain text. Independent of the light below, which only hears where to look.
(() => {
  const CARDS = { mike: false, ken: false, hanoi: false };
  const INFO = {
    mike: { src: "img/mentors/mike.webp", w: 426, h: 533, alt: "Mike T.", cap: "Mike T.", wide: 210, small: 170, tilt: -2.6 },
    ken: { src: "img/mentors/ken.webp", w: 500, h: 625, alt: "Ken L.", cap: "Ken L.", wide: 210, small: 170, tilt: 2.2 },
    hanoi: { src: "img/mentors/hanoi.webp", w: 744, h: 418, alt: "Mai Khôi seated beside Barack Obama at a table with microphones", cap: "Mai Khôi, Hanoi", wide: 340, small: 420, tilt: -1.2 }
  };
  const slim = matchMedia("(max-width:899px)"), root = document.documentElement;
  let shown = null, timer = 0;
  const tell = el => dispatchEvent(new CustomEvent("card-toggle", { detail: el }));
  const later = (fn, ms) => { clearTimeout(timer); timer = setTimeout(fn, ms); };

  function close() {
    clearTimeout(timer);
    if (!shown) return;
    shown.card.classList.remove("open"); shown.word.setAttribute("aria-expanded", "false"); shown = null; tell(null);
  }

  // how far down the header, and on phones the light's band, reach: a card stays below this
  function roof() {
    const band = document.querySelector(".light-band"), nav = document.querySelector("body>nav");
    let y = nav ? nav.getBoundingClientRect().bottom : 0;
    if (slim.matches && band && band.offsetHeight) y = Math.max(y, band.getBoundingClientRect().bottom - 20);
    return Math.max(0, y);
  }
  // the box round the lines of text themselves (a paragraph's own box also holds its empty room)
  function lines(el) {
    const range = document.createRange(); range.selectNodeContents(el);
    const rc = [...range.getClientRects()];
    return { top: Math.min(...rc.map(r => r.top)), bottom: Math.max(...rc.map(r => r.bottom)) };
  }

  // clear of the whole paragraph if it fits, else clear of the sentence; never over the header or the band, never off screen
  function place(c) {
    const { card, word, info } = c, vw = root.clientWidth, vh = innerHeight, p = word.closest("p");
    const col = p.getBoundingClientRect(), line = word.getClientRects()[0], top = roof() + 8;
    let w = slim.matches ? Math.min(info.small, col.width, vw - 24) : info.wide;
    const size = () => { card.style.width = w + "px"; return card.offsetHeight; };
    let h = size(), y = null, room = 0, below = true;
    for (const block of [lines(p), lines(word.closest("[data-light]") || p)]) {
      const under = vh - 12 - (block.bottom + 14), over = block.top - 14 - top;
      if (h <= under) { y = block.bottom + 14; break; }
      if (h <= over) { y = block.top - 14 - h; break; }
      below = under >= over; room = Math.max(under, over);
    }
    if (y === null) {   // no clear room: a smaller card on the roomier side of the sentence
      const read = lines(word.closest("[data-light]") || p);
      w = Math.max(Math.min(w, info.w > info.h ? 240 : 140), Math.floor(w * room / h)); h = size();
      y = below ? read.bottom + 14 : read.top - 14 - h;
    }
    const x = Math.max(12, Math.min(line.left + line.width / 2 - w / 2, (slim.matches ? vw - 12 : col.right) - w));
    y = Math.max(top, Math.min(y, vh - h - 12));
    card.style.left = x + scrollX + "px"; card.style.top = y + scrollY + "px";
  }
  // scrolled well away, or carried into the header, the band or off the screen
  function strayed() {
    const y = parseFloat(shown.card.style.top) - scrollY;
    return Math.abs(scrollY - shown.from) > 160 || y - 6 < roof() || y + shown.card.offsetHeight + 6 > innerHeight;
  }

  function open(c, how) {
    clearTimeout(timer);
    if (shown === c) { if (how !== "hover") c.how = how; return; }
    close(); place(c);
    shown = c; c.how = how; c.from = scrollY;
    c.card.classList.add("open"); c.word.setAttribute("aria-expanded", "true"); tell(c.card);
  }

  function arm(key, word) {
    const info = INFO[key], card = document.createElement("figure"), img = new Image(), cap = document.createElement("figcaption");
    card.className = "snap"; card.id = "snap-" + key; card.style.setProperty("--tilt", info.tilt + "deg");
    img.width = info.w; img.height = info.h; img.alt = info.alt; img.src = info.src; cap.textContent = info.cap;
    card.append(img, cap); document.body.append(card);
    const c = { card, word, info };
    word.classList.add("snap-word"); word.tabIndex = 0; word.setAttribute("role", "button");
    word.setAttribute("aria-expanded", "false"); word.setAttribute("aria-controls", card.id);
    let by = "mouse";
    word.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") later(() => open(c, "hover"), 220); });
    const leave = e => { if (e.pointerType !== "mouse" || (shown && shown.how === "key")) return; later(close, 220); };
    word.addEventListener("pointerleave", leave); card.addEventListener("pointerleave", leave);
    card.addEventListener("pointerenter", () => clearTimeout(timer));
    word.addEventListener("pointerdown", e => by = e.pointerType);
    word.addEventListener("click", () => { if (by !== "mouse" && shown === c) close(); else open(c, "tap"); });
    word.addEventListener("keydown", e => { if (e.key !== "Enter" && e.key !== " ") return; e.preventDefault(); if (shown === c) close(); else open(c, "key"); });
    word.addEventListener("blur", () => { if (shown === c && c.how === "key") close(); });
  }

  for (const word of document.querySelectorAll("[data-card]")) {
    const key = word.dataset.card;
    if (!CARDS[key]) continue;
    const probe = new Image(); probe.onload = () => arm(key, word); probe.src = INFO[key].src;
  }
  addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  document.addEventListener("click", e => { if (shown && !shown.word.contains(e.target) && !shown.card.contains(e.target)) close(); });
  addEventListener("scroll", () => { if (shown && strayed()) close(); }, { passive: true });
  addEventListener("resize", close);
})();

// About page: a small living light of golden grains travels beside the words and acts them out, a moment to each
// paragraph. Nothing depends on it: the page is
// whole without it, and html.lit (which arms every hidden or dimmed state) is added here and taken away on any error.
// To add a scene: one entry in SCENES, then data-light="name" on the words in about.html. data-light="name:1" is a
// later moment of the same scene: the things on stage stay and change, nothing scatters.
// Look and helpers follow ember.js (not loaded here).
(() => {
  const main = document.getElementById("main"), portrait = document.querySelector(".portrait"), beat = document.querySelector(".beat");
  if (!main || !portrait || !beat || !window.requestAnimationFrame) return;
  const root = document.documentElement, reduce = matchMedia("(prefers-reduced-motion: reduce)"), slim = matchMedia("(max-width:899px)");
  const quiet = () => reduce.matches || root.classList.contains("still");   // the system setting, or the footer's Pause motion

  // ---- small helpers ----------------------------------------------------------------------------------------------
  const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, lerp = (a, b, u) => a + (b - a) * u;
  const smooth = x => x * x * (3 - 2 * x), ramp = (t, a, b) => smooth(clamp((t - a) / (b - a)));
  const blink = (t, at) => 1 - clamp(1.6 - Math.abs(t - at) / .085);
  const blinks = t => blink((t + .9) % 4.3, 2.1) * blink((t + .9) % 9.7, 6.4);
  const seeded = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const sheet = (w = 0, h = w) => { const c = document.createElement("canvas"); if (w) { c.width = w; c.height = h; } return { c, g: c.getContext("2d") }; };
  const dots = new Map();
  function dot(rgb) {
    let d = dots.get(rgb); if (d) return d;
    d = sheet(32); const f = d.g.createRadialGradient(16, 16, 0, 16, 16, 16);
    [[0, 1], [.28, .82], [.55, .24], [1, 0]].forEach(([at, a]) => f.addColorStop(at, `rgba(${rgb},${a})`));
    d.g.fillStyle = f; d.g.fillRect(0, 0, 32, 32); dots.set(rgb, d.c); return d.c;
  }
  function grain(g, rgb, x, y, r, a) { if (a <= .012) return; g.globalAlpha = a > 1 ? 1 : a; g.drawImage(dot(rgb), x - r, y - r, r * 2, r * 2); }
  function glow(g, rgb, x, y, rx, ry, a) { if (a <= .005) return; g.globalAlpha = a > 1 ? 1 : a; g.drawImage(dot(rgb), x - rx, y - ry, rx * 2, ry * 2); }
  // Soft edges without filters: draw small, lay it back large.
  const pad = sheet(8);
  function soft(g, x, y, w, h, k, alpha, paint) {
    if (alpha <= .01) return;
    const W = Math.max(2, Math.ceil(w * k)), H = Math.max(2, Math.ceil(h * k));
    if (pad.c.width < W || pad.c.height < H) { pad.c.width = Math.max(pad.c.width, W); pad.c.height = Math.max(pad.c.height, H); }
    const p = pad.g; p.setTransform(1, 0, 0, 1, 0, 0); p.clearRect(0, 0, pad.c.width, pad.c.height);
    p.setTransform(k, 0, 0, k, -x * k, -y * k); p.lineCap = p.lineJoin = "round"; paint(p);
    g.globalAlpha = alpha; g.drawImage(pad.c, 0, 0, W, H, x, y, W / k, H / k); g.globalAlpha = 1;
  }

  // Two characters, two palettes: the owner's light is warm gold, AI is moon white.
  const GOLD = ["226,76,34", "255,152,62", "255,203,128", "255,240,208"];
  const COOL = ["96,150,220", "160,205,255", "208,236,255", "240,252,255"];
  const PALE = "#ffe2a8", AMBER = "#ffa84a", EMBER_ = "#c2451a", GAP = "#2a0d05";   // costume paints
  // AI's cool white, a plain sheet, and the one dusty pink (the slip): ember, amber, pale
  const PALS = { cool: [COOL[0], COOL[1], COOL[2]], plain: ["150,120,110", "214,190,170", "244,228,208"], pink: ["196,104,134", "232,146,172", "255,200,216"] };
  const tone = (p, e) => p[e > .93 ? 3 : e > .55 ? 2 : e > .2 ? 1 : 0];
  // The soft solid body under the grains of a ball.
  const disc = (() => {
    const d = sheet(128), f = d.g.createRadialGradient(64, 60, 0, 64, 64, 62);
    [[0, "rgba(255,186,104,1)"], [.55, "rgba(247,134,56,.95)"], [.82, "rgba(222,92,36,.7)"], [1, "rgba(190,60,28,0)"]].forEach(([at, c]) => f.addColorStop(at, c));
    d.g.fillStyle = f; d.g.fillRect(0, 0, 128, 128); return d.c;
  })();

  // ---- shapes: painted once, then sampled into points ---------------------------------------------------------------
  // A shape is painted in a box of -half..half units; its sprite is the solid core, its points are the grains.
  const SHAPES = {
    groucho: { half: 2.25, paint(g) {
      for (const s of [-1, 1]) {
        line(g, PALE, .05, () => g.arc(s * .37, -.14, .37, 0, TAU));
        line(g, AMBER, .05, () => { g.moveTo(s * .7, -.2); g.lineTo(s * 1.08, -.34); });
        line(g, AMBER, .07, () => { g.moveTo(s * .08, -.68); g.quadraticCurveTo(s * .4, -.84, s * .76, -.56); });
      }
      g.fillStyle = AMBER; nose(g); g.fill(); line(g, PALE, .07, () => nose(g, true));
      line(g, PALE, .11, () => tache(g, true));
    }, gap(g) {
      for (const s of [-1, 1]) {
        line(g, GAP, .13, () => g.arc(s * .37, -.14, .28, 0, TAU));
        line(g, GAP, .17, () => { g.moveTo(s * .09, -.55); g.quadraticCurveTo(s * .38, -.69, s * .72, -.45); });
      }
      line(g, GAP, .09, () => { g.moveTo(-.1, -.19); g.quadraticCurveTo(0, -.28, .1, -.19); });
      g.fillStyle = GAP; tache(g); g.fill();
    } },
    fox: { half: 2.25, dim: 1, paint(g) {
      const both = f => { for (const s of [-1, 1]) { g.save(); g.scale(s, 1); f(); g.restore(); } };
      g.fillStyle = EMBER_; foxHead(g); g.fill(); line(g, AMBER, .07, () => foxHead(g, true));
      both(() => {
        g.fillStyle = EMBER_; ear(g); g.fill(); line(g, AMBER, .08, () => ear(g, true));
        g.fillStyle = PALE; g.beginPath(); g.moveTo(.54, -.82); g.quadraticCurveTo(.66, -1.22, .9, -1.44); g.quadraticCurveTo(.98, -1.06, .86, -.7); g.fill();
        g.fillStyle = AMBER; g.beginPath(); g.ellipse(.34, -.15, .3, .24, -.28, 0, TAU); g.fill();
        g.fillStyle = PALE; g.beginPath(); g.moveTo(.05, .24); g.quadraticCurveTo(.5, .06, 1.3, .15); g.quadraticCurveTo(.95, .22, .9, .2); g.quadraticCurveTo(.94, .37, 1.04, .45); g.quadraticCurveTo(.5, .48, .22, .66); g.lineTo(0, .82); g.fill();
      });
    }, gap(g) {
      g.fillStyle = GAP; g.beginPath(); g.ellipse(0, .74, .17, .125, 0, 0, TAU); g.fill();
    } },
    tophat: { half: 2.25, paint(g) {
      const crown = () => { g.moveTo(-.55, -.76); g.lineTo(-.63, -1.76); g.quadraticCurveTo(0, -1.9, .63, -1.76); g.lineTo(.55, -.76); g.closePath(); };
      g.fillStyle = EMBER_; g.beginPath(); crown(); g.fill(); line(g, AMBER, .09, crown);
      g.fillStyle = AMBER; g.beginPath(); g.ellipse(0, -.72, 1.04, .15, 0, 0, TAU); g.fill(); line(g, PALE, .06, () => g.ellipse(0, -.72, 1.04, .15, 0, 0, TAU));
      line(g, PALE, .05, () => { g.moveTo(-.57, -1.16); g.quadraticCurveTo(0, -1.06, .57, -1.16); });
      line(g, PALE, .09, () => g.arc(.34, -.14, .31, 0, TAU));
      line(g, AMBER, .045, () => { g.moveTo(.63, .02); g.bezierCurveTo(.95, .3, .66, .66, .82, 1.02); });
      g.fillStyle = AMBER; for (const s of [-1, 1]) { const tie = () => { g.moveTo(0, .9); g.lineTo(s * .46, .72); g.lineTo(s * .46, 1.1); g.closePath(); }; g.beginPath(); tie(); g.fill(); line(g, PALE, .05, tie); }
    }, gap(g) {
      g.fillStyle = GAP; g.beginPath(); g.moveTo(-.57, -1.11); g.quadraticCurveTo(0, -1.01, .57, -1.11); g.lineTo(.55, -.87); g.quadraticCurveTo(0, -.77, -.55, -.87); g.fill();
      line(g, GAP, .055, () => g.arc(.34, -.14, .235, 0, TAU));
      g.beginPath(); g.arc(0, .9, .085, 0, TAU); g.fill();
    } },
    crown: { half: 2.25, paint(g) {
      const c = () => { g.moveTo(-.74, -.64); g.lineTo(-1.0, -1.6); g.lineTo(-.47, -1.16); g.lineTo(0, -1.84); g.lineTo(.47, -1.16); g.lineTo(1.0, -1.6); g.lineTo(.74, -.64); g.quadraticCurveTo(0, -.88, -.74, -.64); g.closePath(); };
      g.fillStyle = AMBER; g.beginPath(); c(); g.fill(); line(g, PALE, .09, c);
      g.fillStyle = PALE; for (const [x, y] of [[-1.01, -1.65], [0, -1.9], [1.01, -1.65]]) { g.beginPath(); g.arc(x, y, .13, 0, TAU); g.fill(); }
    }, gap(g) {
      g.fillStyle = GAP; for (const [x, y, r] of [[0, -1.12, .13], [-.46, -.98, .085], [.46, -.98, .085]]) { g.beginPath(); g.ellipse(x, y, r, r * 1.2, 0, 0, TAU); g.fill(); }
      line(g, GAP, .05, () => { g.moveTo(-.64, -.82); g.quadraticCurveTo(0, -1.0, .64, -.82); });
    } },
    mirror: { half: 1.45, tones: true, paint(g) {
      line(g, PALE, .075, () => g.ellipse(0, -.22, .7, .98, 0, 0, TAU)); line(g, AMBER, .04, () => g.ellipse(0, -.22, .8, 1.08, 0, 0, TAU));
      line(g, AMBER, .08, () => { g.moveTo(-.5, .7); g.lineTo(-.72, 1.3); g.moveTo(.5, .7); g.lineTo(.72, 1.3); });
      line(g, AMBER, .06, () => { g.moveTo(-.56, .9); g.lineTo(.56, .9); });
      line(g, EMBER_, .05, () => { g.moveTo(-.46, -.62); g.quadraticCurveTo(-.34, -.9, -.1, -1.02); });
    } },
    mic: { half: 1.45, tones: true, paint(g) {
      g.fillStyle = AMBER; capsule(g); g.fill(); line(g, PALE, .07, () => capsule(g, true));
      line(g, AMBER, .07, () => { g.moveTo(-.4, -.62); g.bezierCurveTo(-.46, .04, .46, .04, .4, -.62); });
      line(g, PALE, .09, () => { g.moveTo(0, -.14); g.lineTo(0, 1.2); });
      g.fillStyle = AMBER; g.beginPath(); g.ellipse(0, 1.26, .52, .1, 0, 0, TAU); g.fill(); line(g, PALE, .05, () => g.ellipse(0, 1.26, .52, .1, 0, 0, TAU));
    }, gap(g) {
      for (const y of [-1.08, -.92, -.76, -.6]) line(g, GAP, .045, () => { g.moveTo(-.22, y); g.lineTo(.22, y); });
    } },
    // a cone of light: its point is at the middle of the box, so it can swing and narrow about the lamp
    cone: { half: 2.45, tones: true, paint(g) {
      g.fillStyle = EMBER_; g.beginPath(); g.moveTo(-.1, 0); g.lineTo(.1, 0); g.lineTo(.82, 2); g.quadraticCurveTo(0, 2.12, -.82, 2); g.fill();
      line(g, AMBER, .03, () => { g.moveTo(-.1, 0); g.lineTo(-.82, 2); g.moveTo(.1, 0); g.lineTo(.82, 2); });
      line(g, PALE, .04, () => g.ellipse(0, 1.97, .72, .09, 0, 0, TAU));
    }, body(g) { g.fillStyle = "#e08a3c"; g.beginPath(); g.moveTo(-.1, 0); g.lineTo(.1, 0); g.lineTo(.82, 2); g.quadraticCurveTo(0, 2.12, -.82, 2); g.fill(); } },
    lamp: { half: 1.3, tones: true, paint(g) {   // points down its own +y
      const can = () => { g.moveTo(-.4, -.7); g.lineTo(.4, -.7); g.lineTo(.68, .5); g.lineTo(-.68, .5); g.closePath(); };
      g.fillStyle = AMBER; g.beginPath(); can(); g.fill(); line(g, PALE, .12, can);
      line(g, PALE, .14, () => { g.moveTo(-.68, .56); g.lineTo(.68, .56); });
    } },
    coin: { half: 1.15, tones: true, paint(g) {
      g.fillStyle = AMBER; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); line(g, PALE, .14, () => g.arc(0, 0, .96, 0, TAU)); line(g, PALE, .06, () => g.arc(0, 0, .68, 0, TAU));
    }, gap(g) { line(g, GAP, .17, () => { g.moveTo(0, -.4); g.lineTo(0, .4); }); } },
    moth: { half: 1.5, tones: true, paint(g) {
      for (const s of [-1, 1]) {
        const top = () => { g.moveTo(s * .08, -.22); g.bezierCurveTo(s * .5, -1.05, s * 1.3, -1.0, s * 1.28, -.5); g.bezierCurveTo(s * 1.25, -.1, s * .6, .04, s * .08, .02); };
        const low = () => { g.moveTo(s * .08, .08); g.bezierCurveTo(s * .7, .1, s * 1.0, .5, s * .78, .78); g.bezierCurveTo(s * .55, 1.0, s * .18, .72, s * .08, .34); };
        g.fillStyle = AMBER; g.beginPath(); top(); g.fill(); g.fillStyle = EMBER_; g.beginPath(); low(); g.fill(); line(g, PALE, .06, top); line(g, AMBER, .06, low);
        line(g, PALE, .05, () => { g.moveTo(s * .05, -.55); g.quadraticCurveTo(s * .2, -1.0, s * .46, -1.12); });
      }
      line(g, PALE, .17, () => { g.moveTo(0, -.45); g.lineTo(0, .55); });
    }, gap(g) { for (const s of [-1, 1]) { g.fillStyle = GAP; g.beginPath(); g.arc(s * .8, -.55, .13, 0, TAU); g.fill(); } } },
    belt: { half: 2.1, tones: true, paint(g) {
      line(g, PALE, .06, () => { g.moveTo(-1.8, -.2); g.lineTo(1.8, -.2); }); line(g, AMBER, .05, () => { g.moveTo(-1.8, .2); g.lineTo(1.8, .2); });
      for (const x of [-1.8, -.9, 0, .9, 1.8]) line(g, AMBER, .05, () => g.arc(x, 0, .19, 0, TAU));
      line(g, EMBER_, .07, () => { for (const x of [-1.35, 1.35]) { g.moveTo(x, .2); g.lineTo(x, .75); } });
    } },
    // the same box, three fronts: stripes, dots, waves
    box0: carton(g => { for (const x of [-.5, -.05, .4]) line(g, PALE, .11, () => { g.moveTo(x, .62); g.lineTo(x + .25, -.22); }); }),
    box1: carton(g => { g.fillStyle = PALE; for (const x of [-.45, 0, .45]) for (const y of [-.05, .42]) { g.beginPath(); g.arc(x, y, .12, 0, TAU); g.fill(); } }),
    box2: carton(g => { for (const y of [-.1, .2, .5]) line(g, PALE, .09, () => { g.moveTo(-.62, y); g.bezierCurveTo(-.3, y - .24, -.1, y + .24, .2, y); g.bezierCurveTo(.4, y - .16, .5, y, .62, y - .05); }); }),
    mine: { half: 1.35, tones: true, paint(g) {
      const front = () => g.rect(-1.15, -.75, 2.3, 1.5);
      g.fillStyle = EMBER_; g.beginPath(); front(); g.fill(); line(g, PALE, .08, front);
      line(g, PALE, .07, () => g.rect(-.55, -.6, 1.1, .64)); line(g, AMBER, .03, () => g.arc(0, -.08, .42, Math.PI * 1.22, Math.PI * 1.78));
      for (const x of [-.55, .55]) { g.fillStyle = AMBER; g.beginPath(); g.arc(x, .4, .24, 0, TAU); g.fill(); line(g, PALE, .06, () => g.arc(x, .4, .24, 0, TAU)); }
    }, gap(g) {
      for (const x of [-.55, .55]) line(g, GAP, .07, () => { g.moveTo(x, .4); g.lineTo(x + x * .2, .24); });
    } },
    square: { half: 1.45, tones: true, paint(g) { line(g, PALE, .06, () => g.rect(-.8, -.8, 1.6, 1.6)); } },
    unit: { half: 1.45, tones: true, paint(g) {
      const front = () => g.rect(-1.15, -.55, 1.9, 1.3), top = () => { g.moveTo(-1.15, -.55); g.lineTo(-.75, -.95); g.lineTo(1.15, -.95); g.lineTo(.75, -.55); g.closePath(); },
        side = () => { g.moveTo(.75, -.55); g.lineTo(1.15, -.95); g.lineTo(1.15, .35); g.lineTo(.75, .75); g.closePath(); };
      g.fillStyle = EMBER_; g.beginPath(); front(); g.fill(); g.fillStyle = AMBER; g.beginPath(); top(); g.fill(); g.fillStyle = EMBER_; g.beginPath(); side(); g.fill();
      line(g, PALE, .06, front); line(g, PALE, .05, top); line(g, AMBER, .05, side);
      line(g, PALE, .06, () => g.rect(-.92, -.38, 1.06, .66)); line(g, AMBER, .03, () => g.arc(-.39, .14, .42, Math.PI * 1.25, Math.PI * 1.75));
      for (const x of [-.7, -.2]) { g.fillStyle = PALE; g.beginPath(); g.arc(x, .5, .13, 0, TAU); g.fill(); }
      line(g, PALE, .07, () => g.arc(.95, -.02, .16, 0, TAU));
    }, gap(g) {
      g.fillStyle = GAP; g.beginPath(); g.arc(.95, -.02, .09, 0, TAU); g.fill();
    } },
    needle: { half: 1.15, tones: true, paint(g) { line(g, PALE, .09, () => { g.moveTo(0, 0); g.lineTo(0, -1); }); g.fillStyle = AMBER; g.beginPath(); g.arc(0, 0, .12, 0, TAU); g.fill(); } },
    jack: { half: 2.0, tones: true, paint(g) {   // tip at the left, at -1.6
      line(g, PALE, .11, () => { g.moveTo(-1.55, 0); g.lineTo(-.8, 0); });
      g.fillStyle = AMBER; g.beginPath(); g.arc(-1.55, 0, .13, 0, TAU); g.fill();
      g.beginPath(); g.rect(-.8, -.27, .85, .54); g.fill(); line(g, PALE, .07, () => g.rect(-.8, -.27, .85, .54));
      line(g, AMBER, .1, () => { g.moveTo(.05, 0); g.bezierCurveTo(.7, 0, .7, .8, 1.2, .8); g.bezierCurveTo(1.55, .8, 1.7, .55, 1.9, .5); });
    }, gap(g) { line(g, GAP, .06, () => { g.moveTo(-1.3, -.09); g.lineTo(-1.3, .09); g.moveTo(-1.05, -.09); g.lineTo(-1.05, .09); }); } },
    caret: { half: 1.25, tones: true, paint(g) {
      line(g, PALE, .13, () => { g.moveTo(0, -1); g.lineTo(0, 1); }); line(g, PALE, .1, () => { g.moveTo(-.27, -1.04); g.lineTo(.27, -1.04); g.moveTo(-.27, 1.04); g.lineTo(.27, 1.04); });
    } },
    sheetback: { half: 1.25, tones: true, paint(g) { g.fillStyle = EMBER_; leaf(g); g.fill(); line(g, PALE, .045, () => leaf(g, true)); },
      body(g) { g.fillStyle = "#cdbda6"; leaf(g); g.fill(); } },
    slip: { half: 1.25, tones: true, paint(g) { g.fillStyle = EMBER_; leaf(g); g.fill(); line(g, PALE, .045, () => leaf(g, true)); },
      body(g) { g.fillStyle = "#e79ab4"; leaf(g); g.fill(); },
      gap(g) {
        g.globalAlpha = .55; for (const [y, w] of [[-.74, .9], [-.56, 1.15], [-.38, .7], [.52, 1.1], [.7, .95], [.88, .6]]) line(g, "#571c30", .045, () => { g.moveTo(-.6, y); g.lineTo(-.6 + w, y); });
        g.globalAlpha = 1; g.save(); g.translate(0, .07); g.rotate(-.2);
        line(g, "#5a1028", .055, () => g.rect(-.68, -.27, 1.36, .54));
        g.scale(.01, .01); g.fillStyle = g.strokeStyle = "#5a1028"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = '700 44px "IBM Plex Sans", Arial, sans-serif'; g.lineWidth = 2; g.lineJoin = "round";
        g.strokeText("FIRED", 0, 2, 118); g.fillText("FIRED", 0, 2, 118); g.restore();
      } },
    A: { half: 1, edge: .45, font: true, paint(g) { letter(g, "A"); } },
    I: { half: 1, edge: .45, font: true, paint(g) { letter(g, "I"); } }
  };
  function carton(front) {
    return { half: 1.2, tones: true, paint(g) {
      const box = () => g.rect(-.85, -.5, 1.7, 1.25), lid = () => { g.moveTo(-.85, -.5); g.lineTo(-.65, -.85); g.lineTo(.65, -.85); g.lineTo(.85, -.5); g.closePath(); };
      g.fillStyle = EMBER_; g.beginPath(); box(); g.fill(); line(g, AMBER, .08, box); line(g, AMBER, .07, lid); front(g);
    } };
  }
  function capsule(g, open) { if (!open) g.beginPath(); g.moveTo(-.29, -1.02); g.arc(0, -1.02, .29, Math.PI, 0); g.lineTo(.29, -.48); g.arc(0, -.48, .29, 0, Math.PI); g.closePath(); }
  function leaf(g, open) { if (!open) g.beginPath(); g.moveTo(-.8, -1.05); g.lineTo(.52, -1.05); g.lineTo(.8, -.77); g.lineTo(.8, 1.08); g.lineTo(-.8, 1.08); g.closePath(); }
  function line(g, style, width, path) { g.strokeStyle = style; g.lineWidth = width; g.beginPath(); path(); g.stroke(); }
  function nose(g, open) { if (!open) g.beginPath(); g.moveTo(-.07, -.16); g.bezierCurveTo(-.06, .04, -.32, .14, -.22, .3); g.bezierCurveTo(-.12, .43, .12, .43, .22, .3); g.bezierCurveTo(.32, .14, .06, .04, .07, -.16); }
  function tache(g, open) {
    if (!open) g.beginPath(); g.moveTo(0, .38);
    g.bezierCurveTo(.2, .28, .44, .33, .56, .5); g.bezierCurveTo(.66, .62, .82, .58, .9, .44); g.bezierCurveTo(.92, .8, .48, .9, .28, .7); g.bezierCurveTo(.18, .62, .08, .61, 0, .64);
    g.bezierCurveTo(-.08, .61, -.18, .62, -.28, .7); g.bezierCurveTo(-.48, .9, -.92, .8, -.9, .44); g.bezierCurveTo(-.82, .58, -.66, .62, -.56, .5); g.bezierCurveTo(-.44, .33, -.2, .28, 0, .38);
  }
  function foxHead(g, open) {
    if (!open) g.beginPath(); g.moveTo(0, -.84); g.bezierCurveTo(.42, -.88, .84, -.72, 1.02, -.44); g.quadraticCurveTo(1.08, -.02, 1.4, .14); g.quadraticCurveTo(1.0, .24, .92, .2); g.quadraticCurveTo(.96, .38, 1.1, .48); g.quadraticCurveTo(.5, .52, .22, .68); g.lineTo(0, .86);
    g.lineTo(-.22, .68); g.quadraticCurveTo(-.5, .52, -1.1, .48); g.quadraticCurveTo(-.96, .38, -.92, .2); g.quadraticCurveTo(-1.0, .24, -1.4, .14); g.quadraticCurveTo(-1.08, -.02, -1.02, -.44); g.bezierCurveTo(-.84, -.72, -.42, -.88, 0, -.84);
  }
  function ear(g, open) { if (!open) g.beginPath(); g.moveTo(.3, -.76); g.quadraticCurveTo(.5, -1.42, .96, -1.76); g.quadraticCurveTo(1.2, -1.12, 1.0, -.5); }
  function letter(g, ch) {
    g.fillStyle = g.strokeStyle = "#cfe8ff"; g.textAlign = "center"; g.textBaseline = "alphabetic";
    g.save(); g.scale(.01, .01); g.font = '400 205px "IM Fell Double Pica", Georgia, serif'; g.lineWidth = 6.5; g.lineJoin = "miter"; g.strokeText(ch, 0, 64); g.fillText(ch, 0, 64); g.restore();   // hairlines thickened so the A reads
  }
  const made = new Map();
  // Points are laid where the painting is: densest and brightest along its edges, sparse inside dim parts, none in its gaps.
  function shape(name) {
    let s = made.get(name); if (s) return s;
    const def = SHAPES[name], N = 360, canvas = draw => {
      const c = sheet(N); c.g.setTransform(N / 2 / def.half, 0, 0, N / 2 / def.half, N / 2, N / 2); c.g.lineCap = c.g.lineJoin = "round"; draw(c.g); return c;
    };
    const big = canvas(g => def.paint(g)), dark = def.gap && canvas(g => def.gap(g)), body = def.body ? canvas(g => def.body(g)) : big, toned = def.gap || def.tones;
    const d = big.g.getImageData(0, 0, N, N).data, h = dark && dark.g.getImageData(0, 0, N, N).data;
    // 0 nothing, 1 ember, 2 amber, 3 pale
    const kind = (x, y) => { if (x < 0 || y < 0 || x >= N || y >= N) return 0; const i = (y * N + x) * 4; return d[i + 3] <= 110 || (h && h[i + 3] > 90) ? 0 : toned ? (d[i + 1] > 200 ? 3 : d[i + 1] > 120 ? 2 : 1) : 2; };
    const all = [], cum = [], rim = []; let sum = 0;
    for (let y = 0; y < N; y += 2) for (let x = 0; x < N; x += 2) {
      const k = kind(x, y); if (!k) continue;
      const edge = kind(x - 4, y) !== k || kind(x + 4, y) !== k || kind(x, y - 4) !== k || kind(x, y + 4) !== k;
      if (edge) rim.push(x, y);
      sum += toned ? (edge ? 1 : [0, .1, .24, .6][k]) : (edge ? 1 : .3); all.push([x, y, k, edge]); cum.push(sum);
    }
    const r = seeded(name.length * 97 + name.charCodeAt(0)), picked = [];
    for (let i = 0; i < 1000; i++) {
      const at = r() * sum; let lo = 0, hi = cum.length - 1; while (lo < hi) { const m = lo + hi >> 1; if (cum[m] < at) lo = m + 1; else hi = m; }
      const [x, y, k, edge] = all[lo], ux = (x / N * 2 - 1) * def.half, uy = (y / N * 2 - 1) * def.half;
      picked.push({ x: ux, y: uy, k, edge, a: Math.atan2(uy, ux) + Math.hypot(ux, uy) * .01 });
    }
    picked.sort((p, q) => p.a - q.a);   // by direction, so one shape flows into the next by short ways
    const pts = new Float32Array(2000), kinds = new Uint8Array(1000), edges = new Uint8Array(1000), trace = new Float32Array(2000);
    picked.forEach((p, i) => { pts[i * 2] = p.x; pts[i * 2 + 1] = p.y; kinds[i] = p.k; edges[i] = p.edge ? 1 : 0; });
    for (let i = 0; i < 1000 && rim.length; i++) { const j = Math.floor(i / 1000 * rim.length / 2) * 2; trace[i * 2] = (rim[j] / N * 2 - 1) * def.half; trace[i * 2 + 1] = (rim[j + 1] / N * 2 - 1) * def.half; }
    const small = (src, n) => { const c = sheet(n); c.g.drawImage(src, 0, 0, n, n); return c.c; };
    // shrunk, then laid down many times a little apart, so the body has no edge and no blocks (done once, not per frame)
    const soft3 = src => {
      const a = small(src, 60), c = sheet(180); c.g.globalCompositeOperation = "lighter"; c.g.globalAlpha = 1 / 25;
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) c.g.drawImage(a, i * 3, j * 3, 180, 180);
      return c.c;
    };
    s = { sprite: small(body.c, 90), halo: soft3(body.c), gap: dark && dark.c, gapSoft: dark && small(dark.c, 110), pts, kinds, edges, trace, half: def.half, dim: def.dim || 0 };
    made.set(name, s); return s;
  }

  // ---- scenes -----------------------------------------------------------------------------------------------------
  // frame(t, L) returns the bodies on stage at t seconds. L: cx, cy, S (half the stage's size), the portrait's box.
  //   ball:  { x, y, R, a, share, face }         shape: { shape, x, y, R (units), rot, a, share, cool, over, from, u, drift }
  const face = f => ({ gx: 0, gy: 0, open: 1, brow: 0, browA: 0, smile: .35, grin: 0, tilt: 0, up: 0, skew: 0, ...f });
  const ball = (x, y, R, share, f, more) => ({ x, y, R, share, a: 1, face: f && face(f), ...more });
  const prop = (shape, x, y, R, share, more) => ({ shape, x, y, R, share, a: 1, rot: 0, over: true, ...more });
  const breathe = (t, k = 1) => Math.sin(t * 1.6) * .014 * k;
  // where the small steady star sits: high on the stage, the same place in every later scene
  const starAt = L => slim.matches ? { x: L.cx + Math.min(L.S * 1.3, W * .42), y: L.navB + 18 } : { x: L.cx + L.S * 1.04, y: L.navB + 62 };
  const RISE = 8.5;   // seconds into the quiet moment when the star is in its place
  const COSTUMES = ["groucho", "fox", "tophat", "crown"];
  const perch = (L, up) => {   // behind the portrait's top edge; `up` is how far the centre stands above it, in radii
    const R = L.portrait.w * (slim.matches ? .27 : .3);
    return { x: L.portrait.x + L.portrait.w * .66, y: Math.max(L.portrait.y - R * up, L.navB + R * 1.5), R };   // never into the header
  };
  const SCENES = {
    peek: { still: 3.2, hide: true, frame(t, L) {
      const up = -1.25 + 1.45 * ramp(t, .7, 1.9) - .3 * ramp(t, 3.6, 4.1) * (1 - ramp(t, 5.0, 5.6));
      const b = perch(L, up), look = ramp(t, 2.9, 3.3) * (1 - ramp(t, 4.4, 4.8));
      return [{ ...b, share: 1, a: ramp(t, 0, .9), face: face({ gx: -.5 * (1 - look) * ramp(t, 1.9, 2.3) + .8 * look, gy: .5 * look, open: blink(t, 2.45) * blink((t + 2) % 4.6, 1.3), brow: .5, browA: .55, smile: .28 }) }];
    } },
    grin: { still: 2, hide: true, frame(t, L) {
      const b = perch(L, .2 + .55 * ramp(t, 0, .8) + Math.sin(t * 2.2) * .03);
      return [{ ...b, share: 1, a: 1, face: face({ open: t < .5 ? 1 : .12 + .88 * ramp(t, 2.0, 2.3) * blinks(t), smile: .9, grin: ramp(t, .25, .7), brow: .25 }) }];
    } },
    calm: { still: 1, frame(t, L) {
      const S = L.S;
      return [{ x: L.cx, y: L.cy + Math.sin(t * 1.1) * S * .025, R: S * .36 * (1 + Math.sin(t * 1.7) * .012), a: 1, share: 1,
        face: face({ gx: -.45 + .2 * Math.sin(t * .5), gy: .1, open: blinks(t), smile: .42 }) }];
    } },
    doubt: { still: 1.1, frame(t, L) {
      // a slow look to one side, hold, over to the other, hold; now and then a small shiver
      const S = L.S, u = (t + .5) % 4, side = -1 + 2 * ramp(u, 1.4, 2.0) - 2 * ramp(u, 3.4, 4) * 1, shiver = ramp(u, .7, .8) * (1 - ramp(u, 1.15, 1.35)) + ramp(u, 2.6, 2.7) * (1 - ramp(u, 3.05, 3.25));
      return [{ x: L.cx + side * S * .05 + Math.sin(t * 34) * S * .011 * shiver, y: L.cy + S * .08, R: S * .29, a: 1, share: .75,
        face: face({ gx: side * 1.6, gy: .1, turn: side, open: blink(u, 1.2) * blink(u, 3.1), brow: 1, browA: 1.3, smile: -.5 }) }];
    } },
    masks: { still: .9, frame(t, L) {
      const S = L.S, R = S * .46, every = 1.9, k = Math.floor(t / every), u = k ? clamp((t - k * every) / .7) : 1;
      const x = L.cx + Math.sin(t * 1.3) * S * .012, y = L.cy + S * .17 + Math.sin(t * 1.9) * S * .014;
      const name = COSTUMES[k % 4], old = k ? COSTUMES[(k + 3) % 4] : name, rot = Math.sin(t * 2.3) * .035;
      const dim = lerp(shape(old).dim, shape(name).dim, smooth(u)), worn = name === "groucho" ? u : old === "groucho" ? 1 - u : 0;   // the glasses bring their own brows
      return [{ x, y, R, a: 1, share: .4, dim, face: face({ gx: Math.sin(t * 1.7) * .35, gy: .05, open: blinks(t), brow: .9 * (1 - worn), browA: name === "fox" ? .4 : .9, smile: -.4 }) },
        { shape: name, from: old, u, x, y, R, rot, a: 1, share: .6, over: true }];
    } },
    // the watcher for the heading that turns into grains (the cursor itself is made of the heading)
    watch: { still: 2, frame(t, L, k = 1) {
      const S = L.S, c = smooth(clamp(k));
      return [{ x: L.cx - S * (.36 + .2 * c), y: L.cy + S * (.34 + .04 * c), R: S * (.34 - .08 * c), a: 1, share: .8,
        face: face({ gx: lerp(-.9, 1, ramp(k, 0, .5)), gy: lerp(-.1, -.55, c), open: blinks(t) * (1 + .18 * c), brow: c, browA: .25, smile: lerp(.3, -.2, c), tilt: -.28 * c }) }];
    } },
    noi: { still: 2.8, frame(t, L) {
      // the "I" tries to gather itself, holds, and comes apart again, about every seven seconds
      const S = L.S, u = (t + 1.5) % 7, gone = .06 + .94 * (u < 1.8 ? 1 - ramp(u, 0, 1.8) : ramp(u, 3.3, 5.3)), breathe = 1 + Math.sin(t * 1.4) * .012;
      return [{ x: L.cx + S * .46, y: L.cy + S * (.7 + .07 * gone) + Math.sin(t * 1.3) * S * .008, R: S * .24, a: 1, share: .24,
          face: face({ gx: .1, gy: lerp(-1.3, .9, gone), turn: 0, open: blinks(t) * (1.18 - .28 * gone), brow: .25 + .7 * gone, browA: gone, smile: lerp(.6, -.45, gone) }) },
        { shape: "A", x: L.cx - S * .3, y: L.cy - S * .2, R: S * .86 * breathe, a: 1, share: .48, cool: true },
        { shape: "I", x: L.cx + S * .46, y: L.cy - S * .2, R: S * .86 * breathe, a: 1, share: .28, cool: true, drift: gone }];
    } },
    // ---- paragraph moments. frame(t, L, k, st): k eases toward the moment's number, st.pt is seconds since it began
    pep: { still: 6, frame(t, L) {
      const S = L.S, copy = ramp(t, 2.8, 4.6), mx = L.cx + S * .42, shy = 1 - copy, shiver = ramp(t, .6, .8) * (1 - ramp(t, 2.4, 2.9));
      const nod = Math.sin(Math.max(0, t - 1.2) * 5) * ramp(t, 1.2, 1.5) * (1 - ramp(t, 2.6, 3));
      const up = ramp(t, .8, 1.8);
      return [
        ball(L.cx - S * .66 + Math.sin(t * 31) * S * .009 * shiver, L.cy + S * (.3 - .08 * copy), S * .3, .4,
          { gx: lerp(.9, 1, copy), gy: lerp(.35, -.5, copy), turn: .9, up: copy, open: blinks(t) * (1 + .1 * copy), brow: lerp(1, .3, copy), browA: lerp(1.2, -.3, copy), smile: lerp(-.45, .75, copy), tilt: lerp(.12, -.08, copy) },
          { sy: lerp(.88, 1.1, copy) + breathe(t), sx: lerp(1.08, .96, copy), dim: .22 * shy }),
        ball(mx, L.cy - S * (.14 + .08 * up) + nod * S * .025, S * .25, .22,
          { gx: -1, gy: -.3, turn: -.9, up, open: blink(t, 2.2) * blinks(t + 2), brow: .45, browA: -.35, smile: lerp(.2, .9, up), tilt: .08 * up }, { sy: 1 + .08 * up, dim: .12 }),
        prop("mirror", mx, L.cy + S * .06, S * .66, .38)];
    } },
    friends: { still: 12, rate: .5, frame(t, L, k, st) {
      const S = L.S, c = smooth(clamp(k)), pt = st.ph ? st.pt : 0, rise = c < .999 && st.ph ? 0 : smooth(clamp((pt - 3.4) / (RISE - 3.4))), star = starAt(L);
      const gift = (1 - c) * ramp(t, 1, 1.6), glad = ramp(t, 1.5, 7), big = S * .33, side = Math.sin(t * 1.25 * (1 - c));
      // moment 0: one either side, passing on grains. moment 1: all three in a row, quiet; then one rises to be a star
      const lx = L.cx + lerp(-.8, -.52, c) * S, rx0 = L.cx + lerp(.8, .5, c) * S, floor = L.cy + S * .28;
      const rx = lerp(rx0, star.x, rise), ry = lerp(floor - S * lerp(.14, .02, c), star.y, rise), rr = lerp(big * lerp(1, .84, c), S * .035, rise);
      const slow = lerp(1, .5, c), still = ramp(pt, 1.2, 3), looking = ramp(pt, 4.2, 6) * c;
      const me = ball(L.cx + S * lerp(0, -.02, c), lerp(L.cy + S * .42, floor + S * .02, c), S * lerp(.2 + .035 * glad, .25, c), .4,
        { gx: lerp(side * 1.3, .9 * looking, c), gy: lerp(-.9, -1.5 * looking, c), turn: lerp(side * .5, .45 * looking, c), up: looking * .8, open: blinks(t * slow) * lerp(1.2, 1 - .12 * still, c), brow: lerp(.5, .25, c), browA: .3, smile: lerp(.35 + .3 * glad, .25 + .35 * looking, c) },
        { sy: lerp(1, 1 + .09 * still, c) + breathe(t * slow), sx: lerp(1, 1 - .05 * still, c), dim: (1 - c) * .3 * (1 - glad) });
      const out = [me,
        ball(lx, floor - S * lerp(.14, .02, c) + breathe(t * slow) * S, big * lerp(1, .84, c), .3, null, { hi: 1, sy: 1 + .05 * c }),
        ball(rx, ry + breathe(t * slow + 2) * S * (1 - rise), rr, .3, null, { hi: 1, sy: 1 + .05 * c * (1 - rise), a: 1 - ramp(pt, RISE - .9, RISE) * c })];
      out.motes = [];
      if (gift > .01) for (let i = 0; i < 40; i++) {
        const from = i % 2 ? out[1] : out[2], u = ((t * .42 + i * .173) % 1), e = smooth(u), v = 1 - e;
        const mx = (from.x + me.x) / 2, my = Math.min(from.y, me.y) - S * (.34 + .16 * ((i * 7) % 5) / 5);
        out.motes.push([v * v * from.x + 2 * v * e * mx + e * e * me.x, v * v * from.y + 2 * v * e * my + e * e * me.y, S * (.022 + .01 * (i % 3)), gift * Math.sin(Math.PI * u) * .95, GOLD[2 + i % 2]]);
      }
      return out;
    } },
    mic: { still: 6, rate: .45, frame(t, L, k) {
      // 0 the microphone in its light; 1 the light closes and goes out; 2 lit again, and we are the one holding the lamp
      const S = L.S, off = smooth(clamp(k)), back = smooth(clamp(k - 1)), dark = off * (1 - back), mx = L.cx + S * .3, head = L.cy - S * .14;
      const bx = L.cx - S * lerp(.78, .74, back), by = L.cy + S * (.52 + .08 * dark - .1 * back), lx = bx + S * .12 * back, ly = by - S * .5;
      const ax = lerp(mx, lx, back), ay = lerp(L.cy - S * .9, ly, back), angle = -Math.atan2(mx - ax, head - ay + S * .06), reach = Math.hypot(mx - ax, head - ay);
      const lit = 1 - .9 * dark, len = lerp(S * .9, reach * .72, back), wob = Math.sin(t * 7) * .012 * back;
      return [
        ball(bx, by, S * .2, .28, { gx: lerp(1.2, 1, back), gy: lerp(-.8, -.35, back), turn: .7, open: blinks(t) * (1 - .12 * dark), brow: lerp(.2, .8, dark) * (1 - back) + .3 * back, browA: lerp(.2, 1, dark) * (1 - back), smile: lerp(.45, -.4, dark) * (1 - back) + .6 * back, up: .3 * (1 - dark) },
          { sy: lerp(1, .9, dark) + breathe(t), dim: .25 * dark }),
        prop("cone", ax, ay, len * lerp(1, .9, back), .22, { rot: angle + wob, sx: lerp(1, .1, dark), a: lit, soft: 1.15 }),
        prop("mic", mx, L.cy + S * .1, S * .56, .38, { a: 1 - .68 * dark }),
        prop("lamp", ax, ay - S * .02, S * .13, .12, { rot: angle + wob, a: lerp(.8 - .5 * dark, 1, back) }),
        // two small arms of light up to the lamp
        prop("needle", bx - S * .07, by - S * .13, S * .3, .03, { rot: .32, a: ramp(back, .65, 1) }),
        prop("needle", bx + S * .2, by - S * .13, S * .3, .03, { rot: -.12, a: ramp(back, .65, 1) })];
    } },
    coin: { still: 1.4, frame(t, L) {
      const S = L.S, turn = ramp(t, 2.3, 3.0), off = ramp(t, 3.2, 5.2), shrug = ramp(t, 4.9, 5.5), hop = Math.sin(Math.PI * clamp((t - 4.9) / .9));
      const cx = L.cx + S * .5 + S * .75 * off + Math.sin(t * 9) * S * .07 * off, cy = L.cy - S * .05 - S * .85 * off + Math.cos(t * 7) * S * .06 * off;
      const wide = ramp(t, .5, 1) * (1 - shrug), spin = turn < .5 ? Math.max(.12, Math.abs(Math.cos(t * 4.2))) : .55 + .45 * Math.abs(Math.sin(t * 13));
      return [
        ball(L.cx - S * .42, L.cy + S * (.22 - .05 * hop), S * .36, .5,
          { gx: lerp(1.3, .2, shrug), gy: lerp(-.1, -.9 * off, ramp(t, 3, 3.6)) * (1 - shrug), turn: .5 * (1 - shrug), open: blinks(t) * (1 + .3 * wide), brow: .3 + .6 * wide + .4 * shrug, browA: .5 * shrug, smile: lerp(0, .75, shrug), skew: shrug, tilt: .17 * shrug },
          { sy: 1 - .07 * hop + breathe(t), sx: 1 + .07 * hop }),
        prop(turn < .001 ? "coin" : "moth", cx, cy, S * lerp(.36, .3, turn), .5, { from: "coin", u: turn, sx: spin, a: 1 - ramp(t, 4.5, 5.3), rot: .3 * off })];
    } },
    belt: { still: 7, rate: .8, frame(t, L, k) {
      const S = L.S, own = smooth(clamp(k)), bored = ramp(t, 1.5, 9), gap = S * .92, run = t * S * .34;
      const out = [null, prop("belt", L.cx, L.cy + S * .55, S * .6, .16, { a: 1 - own })];
      let watched = L.cx + S;
      for (let i = 0; i < 3; i++) {
        const along = ((i * gap - run) % (gap * 3) + gap * 3) % (gap * 3), x = L.cx - gap * 1.5 + along, turns = Math.floor((run - i * gap) / (gap * 3));
        const edge = ramp(along, 0, gap * .35) * (1 - ramp(along, gap * 2.65, gap * 3));
        out.push(prop("box" + ((i + turns * 2 + 30000) % 3), x, L.cy + S * .24, S * .27, .1, { a: edge * (1 - own), soft: .9, rich: 1.45 }));
        if (Math.abs(x - L.cx) < Math.abs(watched - L.cx)) watched = x;
      }
      // its own: one box, two knobs, a meter
      const mx = L.cx + S * .26, my = L.cy + S * .16, yawn = (1 - own) * ramp(t % 6, 3.6, 4.1) * (1 - ramp(t % 6, 4.8, 5.2)) * bored;
      out.push(prop("mine", mx, my, S * .66, .2, { a: own, soft: .8, rich: 1.9 }));
      out.push(prop("needle", mx, my - S * .05, S * .27, .07, { rot: -.3 + .33 * Math.sin(t * 1.3) + .1 * Math.sin(t * 4.1), a: ramp(own, .6, 1), soft: 2 }));
      out[0] = ball(lerp(L.cx - S * .2, L.cx - S * .82, own), lerp(L.cy - S * (.5 - .14 * bored), L.cy + S * .3, own), S * lerp(.28, .26, own), .3,
        { gx: lerp(clamp((watched - L.cx) / S * 1.6, -1.2, 1.2), 1, own), gy: lerp(.9, .1, own), turn: .7 * own, up: own,
          open: lerp((1 - .74 * bored) * blinks(t) * (1 - .8 * yawn), blinks(t), own), brow: lerp(.15, .5, own), browA: lerp(.4, -.3, own), smile: lerp(lerp(.1, -.22, bored) * (1 - yawn), .85, own), tilt: lerp(.14 * bored, -.1, own) },
        { sy: lerp(1 - .14 * bored, 1.09, own) + breathe(t), sx: lerp(1 + .1 * bored, .97, own), dim: .25 * bored * (1 - own) });
      return out;
    } },
    flat: { still: 7, rate: .8, frame(t, L, k, st) {
      const S = L.S, plug = smooth(clamp(k)), pt = st.ph ? st.pt : 0, deep = Math.max(ramp(t, 3.2, 4.8), st.ph ? ramp(st.pt, 0, 1) : 0), x = L.cx - S * .02, y = L.cy + S * .06, R = S * .52;
      // two pokes; the second one turns it
      const poke = Math.max(0, Math.sin(Math.PI * clamp((t - 1) / .7))) + Math.max(0, Math.sin(Math.PI * clamp((t - 2.6) / .7)));
      const insert = st.ph ? ramp(pt, 1, 2.2) * plug : 0, live = st.ph ? ramp(pt, 2.3, 2.8) * plug : 0;
      const sock = x + R * .95, sy = y - R * .02, jx = sock + R * (lerp(1.5, .08, insert) + .66) ;
      const swing = live * (Math.sin(pt * 6) * Math.exp(-(pt - 2.3) * .5) * .8 + .25 * Math.sin(pt * 2.3) + .35);
      const fed = 1 - live, bounce = live * Math.abs(Math.sin(pt * 3.2)) * Math.exp(-(pt - 2.3) * .25);
      return [
        ball(L.cx - S * lerp(.9, .84, deep) + poke * S * .25, L.cy + S * (.34 - .1 * bounce), S * .27, .34,
          { gx: 1.2, gy: lerp(-.1, -.4, live), turn: .7, open: blinks(t) * lerp(1 - .1 * fed, 1, live), up: live, brow: .9 * fed + .3 * live, browA: -1.1 * fed * (1 - .6 * deep) + .3 * deep * fed, smile: lerp(-.55, .9, live), grin: live },
          { sy: 1 + breathe(t) + .06 * live, rot: 0 }),
        prop(deep < .001 ? "square" : "unit", x + poke * S * .03, y, R * (1 + .02 * poke), .44, { from: "square", u: deep, sx: (1 - .55 * Math.sin(Math.PI * deep)) * (1 - .06 * poke), rot: poke * .03 * (1 - deep), dim: .2 * fed, soft: .8, rich: 1.5 }),
        prop("needle", x - R * .39, y + R * .13, R * .38, .07, { rot: -1.05 + 1.5 * swing, a: deep, soft: 2 }),
        prop("jack", jx, sy, R * .42, .17, { a: plug * ramp(pt, 0, .6) })];
    } },
    slip: { still: 9, once: 8.5, frame(t, L) {
      const S = L.S, come = ramp(t, .1, 1.3), flip = ramp(t, 1.4, 2.7), read = ramp(t, 2.8, 3.3) * (1 - ramp(t, 4.6, 5)), sink = ramp(t, 4.6, 6), brave = ramp(t, 6.8, 7.6);
      const px = L.cx + S * .14, py = L.cy - S * .03, R = S * .76, front = flip >= .5, face_ = Math.abs(Math.cos(Math.PI * flip));
      const shove = Math.sin(Math.PI * clamp((t - 1.2) / .9));
      const cursorX = lerp(px + S * 1.3, px + R * .98, come) - shove * R * .5 + ramp(t, 2.3, 3) * S * .12;
      return [
        ball(L.cx - S * .86, L.cy + S * (.08 + .5 * sink - .08 * brave), S * .27, .34,
          { gx: lerp(1.2, .7, brave) + .35 * read * Math.sin(t * 7), gy: lerp(.1, .8, sink) - .7 * brave, turn: lerp(.7, .4, brave), open: blinks(t) * (1 + .15 * read) * (1 - .5 * sink * (1 - brave)),
            brow: lerp(.2, 1, ramp(t, 3, 4.4)), browA: lerp(.3, 1.3, sink) * (1 - .85 * brave), smile: lerp(lerp(.3, 0, read), -.55, sink) + 1.45 * brave, grin: .5 * brave, skew: brave, tilt: .16 * sink * (1 - brave) - .08 * brave },
          { sy: 1 - .14 * sink + .09 * brave + breathe(t), sx: 1 + .08 * sink - .05 * brave, dim: .46 * sink - .26 * brave }),
        prop(front ? "slip" : "sheetback", px, py + S * .02 * shove, R, .5, { sx: Math.max(.05, face_), rot: lerp(.2, -.035, flip), pal: front ? "pink" : "plain", ink: front ? ramp(flip, .5, .75) : 0, soft: front ? 2.1 : 1.7 }),
        prop("caret", cursorX, py - S * .1, S * .55, .16, { over: false, cool: true, rot: -.3 * shove })];
    } },
    gone: { still: 1, frame(t, L) { return [{ x: L.cx, y: L.cy, R: L.S * .4, a: 0, share: 1 }]; } }
  };

  // ---- the page -----------------------------------------------------------------------------------------------------
  const cv = document.createElement("canvas"); cv.className = "light-cv"; cv.setAttribute("aria-hidden", "true");
  const band = document.createElement("div"); band.className = "light-band"; band.setAttribute("aria-hidden", "true");
  const g = cv.getContext("2d"), nav = document.querySelector("body>nav"), head = beat.querySelector(".head"), h2 = head.querySelector("h2");
  if (!g) return;
  const blocks = [...main.querySelectorAll(".hero h1, .hero p, .prose p, .head, .credits li")].filter(e => e !== head);
  let W = 0, H = 0, dpr = 1, places = [], sizes = null, L = null, cues = [], N = 0, P = [], raf = 0, dead = false;

  function build(n) {
    N = n; const r = seeded(29);
    P = Array.from({ length: N }, (_, i) => ({ i, a: r(), b: r(), c: r(), d: r(), e: r(), slot: i, k: 0, x: 0, y: 0, r: 0, al: 0, col: GOLD[1], f: null }));
  }
  function measure() {
    W = innerWidth; H = innerHeight; dpr = Math.min(1.5, devicePixelRatio || 1);
    const cw = Math.round(W * dpr), ch = Math.round(cv.clientHeight * dpr || H * dpr);
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    const want = slim.matches ? 650 : 1300; if (want !== N) build(want);
    const sy = -main.getBoundingClientRect().top;
    // cues in document order; a block with no cue of its own rests as the calm face
    cues = [];
    for (const el of main.querySelectorAll("[data-light], .prose p, .beat, #sources")) {
      if (!el.matches("[data-light]") && el.querySelector("[data-light]")) {
        const first = el.querySelector("[data-light]");
        if (first.getClientRects()[0]?.top - el.getBoundingClientRect().top < 12) continue;
      }
      const rc = el.getClientRects()[0]; if (!rc) continue;
      const [scene, ph] = (el.id === "sources" ? "gone" : el.dataset.light || "calm").split(":");
      cues.push({ el, top: rc.top + sy, scene, ph: +ph || 0, story: !!el.closest(".story"), hero: !!el.closest(".hero") });
    }
    cues.sort((a, b) => a.top - b.top);
    // moments that share a paragraph are each given their own stretch of scrolling
    for (let i = 1; i < cues.length; i++) if (cues[i].story && cues[i - 1].story && cues[i].el.closest("p") && cues[i].el.closest("p") === cues[i - 1].el.closest("p")) cues[i].top = Math.max(cues[i].top, cues[i - 1].top + H * (slim.matches ? .26 : .32));
    starFrom = cues.findIndex(c => c.scene === "friends" && c.ph === 1); if (starFrom < 0) starFrom = 1e9;
    places = blocks.map(el => { const r = el.getBoundingClientRect(); return { el, top: r.top + sy, bottom: r.bottom + sy, floor: el.matches(".hero h1, .hero p, .head, .credits li") ? .72 : .6 }; });
    const hs = getComputedStyle(head), wrap = head.closest(".wrap");
    sizes = { wrap, pad: parseFloat(getComputedStyle(wrap).paddingRight), mb: parseFloat(hs.marginBottom), top: parseFloat(hs.top) || 0, travel: 0 };
    sizes.travel = beat.offsetHeight - head.offsetHeight - sizes.mb;
    type = null;
  }
  // the stage, the portrait and the reading line, as they are now
  function layout() {
    if (innerWidth !== W || innerHeight !== H) measure();   // a frame can run before the delayed remeasure after a resize
    const navB = Math.max(0, nav ? nav.getBoundingClientRect().bottom : 56), s = slim.matches;
    const pr = portrait.getBoundingClientRect(), pw = portrait.offsetWidth, ph = portrait.offsetHeight;
    const port = { x: pr.left + pr.width / 2 - pw / 2, y: pr.top + pr.height / 2 - ph / 2, w: pw, h: ph };
    let cx, cy, S, line;
    if (s) {
      const bh = band.offsetHeight > 60 ? band.offsetHeight - 26 : H * .3;   // the band can be unstyled for a frame at the 899 / 900 switch
      cx = W / 2; S = Math.min(bh * .48, W * .44); cy = navB + bh * .52; line = navB + bh + 34;
      band.style.top = navB + "px";
    } else {
      const rc = sizes.wrap.getBoundingClientRect(), sw = sizes.pad - 32; cx = rc.right - sw / 2; S = Math.max(60, Math.min(sw * .46, (H - navB) * .42, 270));
      cy = navB + (H - navB) * .5;
      cy = clamp(port.y + port.h + S * .9, cy, H - S * .85);   // never on the portrait
      line = H * .58;
    }
    // at the very top the reading line starts at the title, so the page opens on the peek
    const base = main.getBoundingClientRect().top + scrollY, first = cues[0] ? base + cues[0].top + 24 : line;
    line = lerp(s ? first : Math.min(first, line), line, clamp(scrollY / (s ? 200 : 620)));
    return { cx, cy, S, line, navB, portrait: port };
  }

  // ---- the heading that turns into grains (works on any element's own rendered letters) -----------------------------
  // Returns glyphs placed exactly where the browser set them (relative to the element) and grain points on their ink.
  function typeToGrains(el, count) {
    const box = el.getBoundingClientRect(), range = document.createRange(), glyphs = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node; (node = walk.nextNode());) {
      const cs = getComputedStyle(node.parentElement), font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`, rgb = cs.color.match(/\d+/g).slice(0, 3).join(",");
      for (let i = 0; i < node.length; i++) {
        const ch = node.data[i]; if (!ch.trim()) continue;
        range.setStart(node, i); range.setEnd(node, i + 1);
        const r = range.getClientRects()[0]; if (!r || !r.width) continue;
        glyphs.push({ ch, font, rgb, x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height, size: parseFloat(cs.fontSize) });
      }
    }
    const pts = [], r = seeded(83);
    for (const q of glyphs) {   // one small bitmap per letter
      const m = Math.ceil(q.size * .35), w = Math.ceil(q.w + m * 2), h = Math.ceil(q.h + m * 2), s = sheet(Math.ceil(w * dpr), Math.ceil(h * dpr));
      s.g.setTransform(dpr, 0, 0, dpr, 0, 0); s.g.font = q.font; s.g.fillStyle = `rgb(${q.rgb})`; s.g.textBaseline = "alphabetic";
      const asc = s.g.measureText("Hg").fontBoundingBoxAscent; s.g.fillText(q.ch, m, m + asc);
      q.m = m; q.asc = asc;
      const d = s.g.getImageData(0, 0, s.c.width, s.c.height).data, ink = [];
      for (let y = 0; y < s.c.height; y += 2) for (let x = 0; x < s.c.width; x += 2) if (d[(y * s.c.width + x) * 4 + 3] > 120) ink.push(x, y);
      q.ink = ink;
    }
    const total = glyphs.reduce((n, q) => n + q.ink.length, 0) || 1;
    glyphs.forEach((q, k) => {
      const n = Math.round(count * q.ink.length / total);
      for (let j = 0; j < n; j++) {
        const at = Math.floor(r() * q.ink.length / 2) * 2;
        pts.push({ k, x: q.x - q.m + q.ink[at] / dpr, y: q.y - q.m + q.ink[at + 1] / dpr, rgb: q.rgb, a: r(), b: r(), c: r(), d: r(), e: r() });
      }
    });
    glyphs.forEach(q => delete q.ink);
    const wide = box.width || 1; glyphs.forEach(q => q.order = clamp((q.x / wide) * .7 + (q.y / (box.height || 1)) * .3));
    return { glyphs, pts, w: box.width, h: box.height };
  }
  // Draw the type at (ox, oy), coming apart by u (0 = whole type, 1 = all gathered). `to(p, out)` gives each grain its place.
  function drawType(T, ox, oy, u, to, look) {
    const out = [0, 0];
    g.globalCompositeOperation = "source-over";
    for (const q of T.glyphs) {
      const gone = ramp(u, q.order * .3, q.order * .3 + .1);
      // written with the same letters on whole device pixels, as the page does: no jump, no softening at the swap
      if (gone < 1) { g.globalAlpha = 1 - gone; g.font = q.font; g.fillStyle = `rgb(${q.rgb})`; g.textBaseline = "alphabetic"; g.fillText(q.ch, ox + q.x, Math.round((oy + q.y + q.asc) * dpr) / dpr); }
    }
    g.globalCompositeOperation = "lighter";
    for (const p of T.pts) {
      const q = T.glyphs[p.k], lift = ramp(u, q.order * .3, q.order * .3 + .1); if (lift <= 0) continue;
      const e = smooth(clamp((u - q.order * .3 - .03 - p.a * .12) / .52));
      to(p, out);
      const sx = ox + p.x, sy = oy + p.y, arc = Math.sin(Math.PI * e);
      const x = lerp(sx, out[0], e) + arc * (Math.cos(p.c * TAU + e * 5) * 34 * p.d) + Math.sin(u * 40 + p.e * 30) * 1.2 * lift * (1 - e);
      const y = lerp(sy, out[1], e) - arc * (40 + 90 * p.b) + Math.sin(p.c * TAU + e * 5) * 30 * p.d * arc + Math.cos(u * 34 + p.d * 30) * 1.2 * lift * (1 - e);
      const rgb = e < .3 ? p.rgb : e < .55 ? "214,226,240" : tone(COOL, p.e);
      grain(g, rgb, x, y, lerp(1.5 + p.e * 1.1, look.r(p), e) + arc * p.e * 1.6, lift * lerp(.95, look.a(p), e));
    }
  }
  let type = null, curA = 0;
  const tmp2 = [0, 0];
  const curBox = () => ({ x: L.cx + L.S * .24, y: L.cy - L.S * .06, w: L.S * .15, h: L.S * 1.34 });
  function cursorAt(p, out) { const c = curBox(); out[0] = c.x + (p.b < .7 ? (p.c - .5) * c.w : (p.c - .5) * c.w * 2.1 * p.d); out[1] = c.y + (p.e - .5) * c.h; }
  function cursor(a, lit) {
    const c = curBox(), S = L.S; g.globalCompositeOperation = "source-over";
    glow(g, "90,150,235", c.x, c.y, S * .42, S * .95, a * .3 * lit); glow(g, "190,226,255", c.x, c.y, c.w * 1.1, c.h * .6, a * .5 * lit);
    g.globalAlpha = a * .5 * lit; g.fillStyle = "rgb(214,238,255)"; g.fillRect(c.x - c.w * .3, c.y - c.h * .48, c.w * .6, c.h * .96);
  }

  // ---- drawing ------------------------------------------------------------------------------------------------------
  const cum = [];
  function spread(bodies) { let c = 0; const sum = bodies.reduce((n, b) => n + b.share, 0); cum.length = 0; for (const b of bodies) cum.push(c += b.share / sum); }
  // where slot number `slot` belongs at time t: writes out.x, y, r, al, col, over
  function place(bodies, slot, t, out) {
    const p = P[slot], share = (slot + .5) / N;
    let k = 0; while (k < cum.length - 1 && share > cum[k]) k++;
    const b = bodies[k];
    out.k = k;
    if (!b.shape) {
      const R = b.R * (1 - (b.dim || 0) * .4), q = p.a < .8 ? Math.sqrt(p.b) * 1.03 : 1.02 + p.b * p.b * .62, an = p.c * TAU + t * (p.d - .5) * .9;
      out.x = b.x + Math.cos(an) * q * R * (b.sx || 1); out.y = b.y + Math.sin(an) * q * R * (b.sy || 1);
      out.r = (1.1 + p.e * p.e * p.e * R * .062 + R * .008) * (q > 1 ? .8 : 1);
      out.al = b.a * (1 - (b.dim || 0) * .6) * (q > 1.02 ? .42 : .3 + .34 * p.d) * (.84 + .16 * Math.sin(t * (1.6 + p.e * 2.4) + p.d * 30));
      out.col = tone(GOLD, p.e * .75 + (q < .6 ? .24 : 0) + (b.hi ? .2 : 0));
      return;
    }
    const s = shape(b.shape);
    const n = slot * 389 % 997; let x = s.pts[n * 2], y = s.pts[n * 2 + 1], kind = s.kinds[n], edge = s.edges[n];
    if (b.from && b.u < 1) {   // one costume flows into the next
      const s0 = shape(b.from), e = smooth(clamp((b.u - p.d * .3) / .7)), arc = Math.sin(Math.PI * e);
      x = lerp(s0.pts[n * 2], x, e) + arc * Math.cos(p.c * TAU) * .22; y = lerp(s0.pts[n * 2 + 1], y, e) + arc * Math.sin(p.c * TAU) * .22;
      if (e < .5) { kind = s0.kinds[n]; edge = s0.edges[n]; }
    }
    const traced = b.drift !== undefined && p.d < .22;
    if (traced) { x = s.trace[n * 2]; y = s.trace[n * 2 + 1]; }
    const unit = b.R / (b.over ? 1 : s.half), cos = Math.cos(b.rot || 0), sin = Math.sin(b.rot || 0);
    if (b.sx !== undefined) x *= b.sx;
    out.x = b.x + (x * cos - y * sin) * unit; out.y = b.y + (x * sin + y * cos) * unit;
    const tw = .88 + .12 * Math.sin(t * (1.4 + p.e * 2) + p.d * 30);
    if (b.over) {
      const rich = b.rich || 1;
      out.r = (1 + (edge ? .2 : 0) + p.e * p.e * b.R * .02) * rich;
      out.al = b.a * (edge ? .6 + .3 * p.d : [0, .28, .46, .78][kind]) * tw * rich;
      out.col = b.pal ? PALS[b.pal][p.e > .7 && kind < 3 ? kind : kind - 1]
        : kind === 3 ? (p.e > .7 ? "255,214,140" : GOLD[2]) : kind === 2 ? (edge && p.e > .6 ? "255,214,140" : GOLD[p.e > .5 ? 2 : 1]) : GOLD[p.e > .6 ? 1 : 0];
    } else {
      out.r = 1.2 + p.e * p.e * b.R * .019;
      out.al = b.a * (.36 + .42 * p.d) * tw;
      out.col = b.cool ? tone(COOL, p.e) : tone(GOLD, .55 + p.e * .45);
    }
    out.x += Math.sin(t * 1.7 + p.d * 40) * .9; out.y += Math.cos(t * 1.5 + p.e * 40) * .9;
    if (b.drift) {
      if (traced) { out.al = lerp(out.al, .46 * b.a, b.drift); out.r *= 1 - .25 * b.drift; return; }   // the faint shape of what is missing
      const d = smooth(clamp((b.drift - p.a * .45) / .55));
      out.x += d * (b.R * (.2 + p.e * .55) + Math.sin(t + p.d * 9) * 14 * d); out.y -= d * b.R * (.05 + p.c * .7 - p.b * .2);
      out.al *= 1 - d; out.r *= 1 - d * .3;
    }
  }
  // the solid light under the grains; `a[k]` is how much of body k has its grains with it
  function under(bodies, a) {
    for (let k = 0; k < bodies.length; k++) {
      const b = bodies[k], al = b.a * a[k]; if (al <= .01) continue;
      g.globalCompositeOperation = "source-over";
      if (!b.shape) {
        const R = b.R * (1 - (b.dim || 0) * .4), v = al * (1 - (b.dim || 0) * .8), x = 0, y = 0;
        g.save(); g.translate(b.x, b.y); g.scale(b.sx || 1, b.sy || 1);
        glow(g, "214,72,32", x, y, R * 2.1, R * 2.1, v * .34); glow(g, GOLD[1], x, y, R * 1.55, R * 1.55, v * .36);
        g.globalAlpha = v * .78; g.drawImage(disc, x - R * 1.08, y - R * 1.08, R * 2.16, R * 2.16);
        glow(g, GOLD[2], x - R * .14, y - R * .2, R * .9, R * .9, v * .22); if (b.hi) glow(g, GOLD[3], x, y, R * 1.05, R * 1.05, v * .28);
        g.restore();
      } else if (b.over) {   // a costume's soft body, as faint as the light it is made of
        const u = b.u ?? 1;
        for (const [name, w] of [[b.from, u < 1 ? 1 - ramp(u, 0, .5) : 0], [b.shape, u < 1 ? ramp(u, .6, 1) : 1]]) {
          if (w <= .01) continue;
          const s = shape(name), R = b.R * s.half;
          g.save(); g.translate(b.x, b.y); g.rotate(b.rot || 0); g.scale(b.sx ?? 1, 1);
          g.globalAlpha = clamp(al * w * .3 * (b.soft || 1)); g.drawImage(s.halo, -R * 1.03, -R * 1.03, R * 2.06, R * 2.06);
          g.globalAlpha = clamp(al * w * .035 * (b.soft || 1) ** 3); g.drawImage(s.sprite, -R, -R, R * 2, R * 2); g.restore();
        }
      } else {
        const s = shape(b.shape), R = b.R, v = al * (1 - (b.drift || 0));
        glow(g, "90,150,230", b.x, b.y, R * .85, R * .95, v * .16);
        g.globalAlpha = v * .17; g.drawImage(s.halo, b.x - R * 1.03, b.y - R * 1.03, R * 2.06, R * 2.06);
        g.globalAlpha = v * .025; g.drawImage(s.sprite, b.x - R, b.y - R, R * 2, R * 2);
      }
    }
  }
  function faces(bodies, a) {
    for (let n = 0; n < bodies.length; n++) {
      const b = bodies[n]; if (b.shape || !b.face || b.a * a[n] <= .02) continue;
      const f = b.face, R = b.R, al = b.a * a[n], k = clamp(130 / (R * 2.8), .22, .75);
      g.save(); g.translate(b.x + (f.turn || 0) * R * .19, b.y - f.up * R * .14); g.rotate(f.tilt); g.scale(b.sx || 1, b.sy || 1); g.globalCompositeOperation = "source-over";
      const features = grow => p => {
        p.fillStyle = p.strokeStyle = grow ? "rgb(170,66,28)" : "rgb(74,20,10)";
        const lx = f.gx * R * .11, ly = f.gy * R * .09;
        for (const s of [-1, 1]) {
          const ex = s * R * .32 + lx, ey = -R * .14 + ly;
          p.beginPath();
          if (f.open > .2) { p.ellipse(ex, ey, R * (.105 + grow), Math.max(1, R * (.165 + grow) * Math.min(1.2, f.open)), 0, 0, TAU); p.fill(); }
          else { p.lineWidth = R * (.075 + grow); p.moveTo(ex - R * .15, ey + R * .045); p.quadraticCurveTo(ex, ey - R * .13, ex + R * .15, ey + R * .045); p.stroke(); }
          if (f.brow > .03) {   // inner end up: worry
            const by = ey - R * .27 - R * .03 * f.brow;
            p.globalAlpha = clamp(f.brow); p.lineWidth = R * (.064 + grow); p.beginPath(); p.moveTo(ex - s * R * .12, by - f.browA * R * .075); p.quadraticCurveTo(ex, by - R * .04, ex + s * R * .13, by + f.browA * R * .055); p.stroke(); p.globalAlpha = 1;
          }
        }
        const my = R * .29 + ly * .5, mx = lx * .7, sm = f.smile;
        if (f.grin > .02) {   // open and glad
          const w = R * (.3 + .1 * f.grin) + R * grow, deep = R * (.08 + .26 * f.grin) + R * grow;
          p.beginPath(); p.moveTo(mx - w, my - R * .05); p.quadraticCurveTo(mx, my + R * .04, mx + w, my - R * .05); p.bezierCurveTo(mx + w * .7, my + deep * 1.2, mx - w * .7, my + deep * 1.2, mx - w, my - R * .05); p.fill();
          return;
        }
        // between a smile and a frown it goes round, never straight
        const round = 1 - ramp(Math.abs(sm), .06, .24);
        if (round > 0) { p.globalAlpha = round; p.beginPath(); p.ellipse(mx, my + R * .03, R * (.07 + grow), R * (.085 + grow), 0, 0, TAU); p.fill(); }
        if (round < 1) {
          const w = R * .27, endY = my - sm * R * .07, cy = my + sm * R * .2;
          p.globalAlpha = 1 - round;
          for (let i = 0; i <= 18; i++) { const u = i / 18, v = 1 - u, x = mx - w * v * v + w * u * u, y = endY * (v * v + u * u) + cy * 2 * u * v - f.skew * R * .17 * (u - .5); p.beginPath(); p.arc(x, y, R * (.045 + grow) * (.4 + .6 * Math.sin(Math.PI * u)), 0, TAU); p.fill(); }
        }
        p.globalAlpha = 1;
      };
      soft(g, -R * 1.2, -R * 1.2, R * 2.4, R * 2.4, k * .5, al * .6, features(.03));
      soft(g, -R * 1.2, -R * 1.2, R * 2.4, R * 2.4, k * 1.4, al * .96, features(0));
      if (f.open > .5) for (const s of [-1, 1]) grain(g, GOLD[3], s * R * .32 + f.gx * R * .14 - R * .03, -R * .2 + f.gy * R * .12, R * .06, al * .85);
      g.restore();
    }
  }
  // the dark gaps in a costume: frames, moustache, hat band. Soft-edged, like the eyes.
  function gaps(bodies, a) {
    for (let n = 0; n < bodies.length; n++) {
      const b = bodies[n]; if (!b.over) continue;
      const u = b.u ?? 1;
      for (const [name, w] of [[b.from, u < 1 ? 1 - ramp(u, 0, .45) : 0], [b.shape, u < 1 ? ramp(u, .55, 1) : 1]]) {
        const al = w * b.a * a[n]; if (al <= .01) continue;
        const s = shape(name), R = b.R * s.half;
        if (!s.gap) continue;
        g.save(); g.translate(b.x, b.y); g.rotate(b.rot || 0); g.scale(b.sx ?? 1, 1); g.globalCompositeOperation = "source-over";
        if (b.ink !== undefined) { g.globalAlpha = al * b.ink * .97; g.drawImage(s.gap, -R, -R, R * 2, R * 2); g.restore(); continue; }   // printed words stay crisp
        g.globalAlpha = al * .7; g.drawImage(s.gapSoft, -R * 1.008, -R * 1.008, R * 2.016, R * 2.016);
        g.globalAlpha = al * .64; g.drawImage(s.gap, -R, -R, R * 2, R * 2); g.restore();
      }
    }
  }

  // ---- what is on now ---------------------------------------------------------------------------------------------
  let now = { name: "", since: 0, cue: null, k: 1, ph: 0, phAt: 0 }, at = 0, starA = 0, starFrom = 1e9, prev = null, gazeAt = null, gazeW = 0, gazeX = 0, gazeY = 0, morphAt = -9, clock = 0, last = 0, stream = [], lastY = scrollY, watchSince = 0;
  const tmp = {}, from = [];
  const MORPH = 1.15;
  const seen = new Set();
  const state = () => ({ ph: now.ph, pt: clock - now.phAt });
  // words lend a few grains to what is on stage
  function lend(cue, t, jumped) {
    stream = [];
    if (!cue || !cue.el.matches("[data-light]") || jumped || quiet() || cue.scene === "grin" || cue.scene === "peek") return;
    const rects = [...cue.el.getClientRects()].filter(r => r.bottom > L.navB && r.top < H);
    if (!rects.length) return;
    const r = seeded(Math.floor(t * 1000)), all = rects.reduce((n, q) => n + q.width, 0);
    for (let i = 0; i < 54; i++) {
      let at = r() * all, q = rects[0]; for (const rc of rects) { q = rc; if (at <= rc.width) break; at -= rc.width; }
      stream.push({ x: q.left + clamp(at, 0, q.width), dy: q.top + q.height * (.2 + r() * .6) + scrollY, slot: Math.floor(r() * N), a: r(), b: r(), e: r(), t });
    }
  }
  // a new scene. `back`: reached from below (or a story already told), so it is found as it ended, not played again
  function change(cue, name, t, jumped, ph, back) {
    const old = now.name, same = SCENES[old]?.hide && SCENES[name].hide;   // still behind the portrait: no scattering
    const settled = (back && !SCENES[name].hide && name !== "masks" && name !== "noi") || seen.has(name);
    prev = old ? now : null; now = { name, since: settled ? t - 40 : same && name === "peek" ? t - 2.2 : t, cue, k: name === "watch" ? 0 : ph, ph, phAt: settled ? t - 40 : t };
    if (cue && cue.el.matches("[data-light]") && old && !quiet()) warm(cue.el);
    if (!old) return;
    if (same) { prev = null; morphAt = -9; stream = []; P.forEach(p => p.f = null); return; }
    morphAt = t;
    // pair grains with places by the direction they lie in, so paths stay short
    const bodies = SCENES[name].frame(clock - now.since, L, now.k, state()); spread(bodies);
    const goal = P.map((_, i) => { const o = {}; place(bodies, i, 0, o); return [o.x, o.y, i]; });
    const sort = list => { const mx = list.reduce((n, q) => n + q[0], 0) / list.length, my = list.reduce((n, q) => n + q[1], 0) / list.length; return list.map(q => [Math.atan2(q[1] - my, q[0] - mx) + Math.hypot(q[0] - mx, q[1] - my) * 1e-5, q[2]]).sort((a, b) => a[0] - b[0]); };
    const here = sort(P.map((p, i) => [p.x, p.y, i])), there = sort(goal);
    here.forEach(([, i], j) => { const p = P[i]; p.slot = there[j][1]; p.f = { x: p.x, y: p.y, r: p.r, al: p.al, col: p.col, k: p.k }; });
    lend(cue, t, jumped);
  }
  const warmed = new Map();
  function warm(el) { if (el.matches("h1,em")) return; el.classList.add("warm"); clearTimeout(warmed.get(el)); warmed.set(el, setTimeout(() => el.classList.remove("warm"), 1900)); }

  // the heading beat: how far the scroll has carried it
  function beatState() {
    const b = beat.getBoundingClientRect(), travel = sizes.travel;
    const p = travel > 40 ? clamp((sizes.top - b.top) / travel) : b.top < L.line ? .5 : 0;
    return { p, on: b.top < L.line && b.bottom > L.navB + 80, top: b.top };
  }

  function dim() {
    const sy = -main.getBoundingClientRect().top, mid = L.line - 40 + sy, reach = H * .22;
    for (const q of places) {
      if (q.bottom < sy - 200 || q.top > sy + H + 200) continue;
      const d = q.top > mid ? q.top - mid : q.bottom < mid ? mid - q.bottom : 0;
      const o = (1 - (1 - q.floor) * clamp((d - H * .08) / reach)).toFixed(2);
      if (q.el.dataset.o !== o) q.el.style.opacity = q.el.dataset.o = o;
    }
  }

  function frame(stamp) {
    const t = stamp / 1000, dt = Math.min(.05, t - last || .016); last = t; clock += dt;
    const s = slim.matches, still = quiet();
    L = layout();
    const jumped = Math.abs(scrollY - lastY) > H * .9; lastY = scrollY;
    // the active cue: the last whose top has passed the reading line. Going back needs a little more, so that a few
    // pixels of scrolling to and fro never restart a scene
    const was = at = Math.min(at, cues.length - 1);
    const base = main.getBoundingClientRect().top;
    while (at < cues.length - 1 && base + cues[at + 1].top <= L.line) at++;
    while (at > 0 && base + cues[at].top > L.line + (scrollY < 4 ? 0 : cues[at].hero ? 8 : 30)) at--;
    const cue = cues[at], back = at < was;
    const B = beatState();
    let name = cue ? cue.scene : "calm";
    if (s && (name === "peek" || name === "grin") && L.portrait.y < L.navB - L.portrait.h * .25) name = "calm";
    // the heading performs between p = .16 and .9; the light only watches
    const P0 = .18, P1 = .46, P2 = .58, P3 = .8;
    const u = still ? 0 : B.on ? ramp(B.p, P0, P1) === 0 ? 0 : B.p < P2 ? clamp((B.p - P0) / (P1 - P0)) : 1 - clamp((B.p - P2) / (P3 - P2)) : 0;
    const watching = B.on && cue && cue.el === beat && (still || (B.p > P0 && B.p < P3));
    if (watching) name = "watch";
    const ph = watching ? 0 : cue.ph;
    if (name !== now.name) change(watching ? null : cue, name, clock, jumped, ph, back);
    else if (ph !== now.ph) {   // the next moment of the same scene: nothing scatters, the things on stage change
      if (still) { prev = now; morphAt = clock; now = { ...now }; P.forEach(p => p.f = null); }
      now.ph = ph; now.phAt = back ? clock - 40 : clock;
      if (cue.el.matches("[data-light]") && !still) warm(cue.el);
      lend(cue, clock, jumped);
    }
    now.cue = cue;
    if (watching) now.k = still ? 1 : clamp((u - .25) / .75);
    else if (name !== "watch") now.k = still || jumped ? now.ph : now.k + clamp(now.ph - now.k, -dt * (SCENES[now.name].rate || 1), dt * (SCENES[now.name].rate || 1));
    if (SCENES[now.name].once && clock - now.since > SCENES[now.name].once) seen.add(now.name);
    dim();

    const sceneT = still ? SCENES[now.name].still : clock - now.since;
    const bodies = SCENES[now.name].frame(sceneT, L, now.k, still ? { ph: now.ph, pt: 40 } : state());
    // while a card is open the small light looks at it
    const look = gazeAt ? 1 : 0;
    gazeW = still ? look : gazeW + clamp(look - gazeW, -dt * 3, dt * 3);
    if (gazeAt) { const q = gazeAt.getBoundingClientRect(); gazeX = q.left + q.width / 2; gazeY = q.top + q.height / 2; }
    if (gazeW > 0) for (const b of bodies) {
      const f = b.face; if (!f || b.shape) continue;
      const dx = gazeX - b.x, dy = gazeY - b.y, d = Math.hypot(dx, dy) || 1, u = smooth(gazeW);
      f.gx = lerp(f.gx, 1.3 * dx / d, u); f.gy = lerp(f.gy, 1.3 * dy / d, u); f.turn = lerp(f.turn || 0, .8 * dx / d, u);
    }
    const m = still ? clamp((clock - morphAt) / .8) : clamp((clock - morphAt) / MORPH);
    // the leaving picture stays where it was last drawn, which is where its grains set out from
    const old = prev && m < 1 ? prev.bodies || null : null;
    now.bodies = bodies;

    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (s) {
      const on = now.name === "peek" || now.name === "grin" || now.name === "gone" ? 0 : 1;
      const a = +band.dataset.a || 0, na = a + clamp(on - a, -dt * 2.5, dt * 2.5); band.style.opacity = band.dataset.a = jumped ? on : na;
    }

    if (still) {   // no flying: two pictures, one fading into the other
      for (const [list, a] of [[old, 1 - m], [bodies, old ? m : 1]]) {
        if (!list) continue; const w = list.map(() => a); spread(list); under(list, w);
        g.globalCompositeOperation = "lighter";
        for (let i = 0; i < N; i++) { place(list, i, 3, tmp); grain(g, tmp.col, tmp.x, tmp.y, tmp.r * 1.5, tmp.al * a); }
        faces(list, w); gaps(list, w);
      }
    } else {
      // where every grain is now; how many of each body's grains are near it (new), and still near where they were (old)
      const near = bodies.map(() => 0), count = bodies.map(() => 0), was = old ? old.map(() => 0) : null, had = old ? old.map(() => 0) : null, reach = L.S * .42;
      spread(bodies);
      for (let i = 0; i < N; i++) {
        const p = P[i]; place(bodies, p.slot, sceneT, tmp);
        let { x, y, r, al, col } = tmp;
        const k = tmp.k, f = p.f, e = f && !jumped ? smooth(clamp((clock - morphAt - p.d * .28) / (MORPH - .28))) : 1;
        if (e < 1) {
          const arc = Math.sin(Math.PI * e), swirl = arc * L.S * (.04 + .12 * p.e);
          x = lerp(f.x, x, e) + Math.cos(p.c * TAU + e * 4) * swirl; y = lerp(f.y, y, e) + Math.sin(p.c * TAU + e * 4) * swirl - swirl * .4;
          r = lerp(f.r, r, e); al = lerp(f.al, al, e) + arc * .12; if (e < .5) col = f.col;
        }
        count[k]++; near[k] += e < 1 ? clamp(1.25 - Math.hypot(x - tmp.x, y - tmp.y) / reach) : 1;
        if (old && f && f.k < had.length) { had[f.k]++; was[f.k] += e < 1 ? clamp(1.25 - Math.hypot(x - f.x, y - f.y) / reach) : 0; }
        p.x = x; p.y = y; p.r = r; p.al = al; p.col = col; if (e >= .5) p.k = k;
      }
      const mix = smooth(m), wNew = near.map((v, k) => old ? (count[k] ? (v / count[k]) ** 3 : 0) * mix : 1);
      const wOld = old && was.map((v, k) => (had[k] ? (v / had[k]) ** 3 : 0) * (1 - mix));
      if (old) under(old, wOld);
      under(bodies, wNew);
      g.globalCompositeOperation = "lighter";
      for (const p of P) grain(g, p.col, p.x, p.y, p.r * 1.5, p.al);
      if (old) { faces(old, wOld); gaps(old, wOld); }
      faces(bodies, wNew); gaps(bodies, wNew);
    }

    // small things in flight (what the two pass on)
    if (bodies.motes) { g.globalCompositeOperation = "lighter"; const w = clamp(m); for (const [x, y, r, a, col] of bodies.motes) grain(g, col, x, y, r * 2.2, a * w); }

    // the star: there from the quiet moment on, tiny and still, drawn apart from the grains
    const want = at < starFrom ? 0 : now.name !== "friends" ? 1 : still ? 1 : now.ph === 1 && now.k > .999 ? ramp(clock - now.phAt, RISE - .9, RISE) : 0;
    starA = still || jumped ? want : starA + clamp(want - starA, -dt * 1.5, dt * 1.5);
    if (starA > .01 && !(s && now.name === "gone")) {
      const q = starAt(L); g.globalCompositeOperation = "lighter";
      glow(g, GOLD[1], q.x, q.y, 15, 15, starA * .3); glow(g, GOLD[2], q.x, q.y, 7.5, 7.5, starA * .75); grain(g, GOLD[3], q.x, q.y, 4.2, starA); grain(g, GOLD[3], q.x, q.y, 2.4, starA);
    }

    // grains from the words
    for (const q of stream) {
      const e = clamp((clock - q.t - q.a * .25) / .9); if (e <= 0 || e >= 1) continue;
      const to = P[q.slot % N], k = smooth(e), sy = q.dy - scrollY;
      const mx = lerp(q.x, to.x, .5) + (q.b - .5) * 90, my = Math.min(sy, to.y) - 40 - q.b * 80, v = 1 - k;
      grain(g, tone(GOLD, .4 + q.e * .6), v * v * q.x + 2 * v * k * mx + k * k * to.x, v * v * sy + 2 * v * k * my + k * k * to.y, 2.5 + q.e * 3.5, Math.sin(Math.PI * clamp(e * .92 + .04)) * .8);
    }

    // the heading: whole, or in grains on their way to being a cursor, or on their way home
    const hide = u > 0 && B.on;
    if (still) {   // the heading stays put; the cursor just fades in beside the watcher
      curA += clamp((watching ? 1 : 0) - curA, -dt * 1.6, dt * 1.6);
      if (curA > 0) { cursor(curA, 1); g.globalCompositeOperation = "lighter"; const r = seeded(83); for (let i = 0; i < 700; i++) { const p = { b: r(), c: r(), d: r(), e: r() }; cursorAt(p, tmp2); grain(g, tone(COOL, r()), tmp2[0], tmp2[1], (1.4 + p.d * p.d * 3.2) * 1.5, (.3 + .5 * r()) * curA); } }
    } else if (hide) {
      if (!type) type = typeToGrains(h2, s ? 900 : 1500);
      const hb = h2.getBoundingClientRect(), lit = u < 1 ? 1 : .3 + .7 * smooth(clamp(.5 + Math.cos(clock * TAU / 1.25) * 1.5));
      cursor(ramp(u, .55, 1), lit);
      drawType(type, hb.left, hb.top, u, cursorAt, { r: p => 1.4 + p.d * p.d * 3.2, a: p => (.3 + .5 * p.a) * lit });
    }
    const o = hide ? "0" : ""; if (h2.style.opacity !== o) h2.style.opacity = o;

    // behind the portrait: whatever falls inside it is hidden by it
    if (!(s && +band.dataset.a > .5) && (now.name === "peek" || now.name === "grin" || (prev && m < .6 && (prev.name === "peek" || prev.name === "grin")) || (L.portrait.y + L.portrait.h > L.navB && !s))) {
      const q = L.portrait; g.save(); g.translate(q.x + q.w / 2, q.y + q.h / 2); g.rotate(-2.2 * Math.PI / 180); g.globalCompositeOperation = "destination-out"; g.globalAlpha = 1; g.fillStyle = "#000"; g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h); g.restore();
    }
    g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
    // nothing left to move: stop until the next scroll
    return m >= 1 && gazeW === look && !stream.some(q => clock - q.t < 1.3) && ((now.name === "gone" && starA === want) || (still && (curA <= 0 || curA >= 1)));
  }

  function lightTick(stamp) {
    raf = 0; if (dead || document.hidden) return;
    try { if (!frame(stamp)) wake(); } catch (e) { fail(e); }
  }
  function wake() { if (!raf && !dead) raf = requestAnimationFrame(lightTick); }
  function fail(e) {
    dead = true; cancelAnimationFrame(raf); root.classList.remove("lit"); h2.style.opacity = ""; blocks.forEach(el => el.style.opacity = ""); cv.remove(); band.remove();
    console.warn("about light off:", e);
  }

  const lettered = () => ["A", "I", "slip"].forEach(n => made.delete(n));
  let again = 0;
  const remeasure = () => { clearTimeout(again); again = setTimeout(() => { if (dead) return; try { measure(); wake(); } catch (e) { fail(e); } }, 60); };
  try {
    document.body.append(cv, band);
    root.classList.add("lit");
    measure();
    L = layout();
    addEventListener("scroll", wake, { passive: true });
    addEventListener("card-toggle", e => { gazeAt = e.detail; wake(); });
    addEventListener("resize", remeasure);
    document.addEventListener("visibilitychange", () => { last = 0; wake(); });
    new ResizeObserver(remeasure).observe(main);
    reduce.addEventListener("change", remeasure);
    addEventListener("motion-toggle", remeasure);
    // the letters are sampled again once the real font is here
    Promise.all([document.fonts.load('400 60px "IM Fell Double Pica"'), document.fonts.load('italic 400 60px "IM Fell Double Pica"'), document.fonts.load('700 44px "IBM Plex Sans"'), document.fonts.ready]).catch(() => {}).then(() => { lettered(); remeasure(); });
    document.fonts.addEventListener("loadingdone", () => { lettered(); remeasure(); });
    wake();
  } catch (e) { fail(e); }
})();
