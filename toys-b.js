/* Audio Citra inline lab toys (batch B): picks, plane, buttons, kick, perfect, curves, family, scope.
 * No globals other than window.acToys. Pure SVG/CSS, zero sound, zero dependencies.
 */
(() => {
  const STYLE_ID = "ac-toys-b-css";
  const SVG_NS = "http://www.w3.org/2000/svg";

  const CSS = `
.ac-tb {
  --tb-gold: var(--tula, #e8b04a);
  --tb-fg: var(--night-fg, #ece9f2);
  --tb-mute: var(--night-mute, #a6a1b2);
  --tb-green: #58f287;
  --tb-cyan: #72c8e8;
  box-sizing: border-box;
  width: 260px;
  max-width: 100%;
  max-height: 210px;
  overflow: visible;
  display: flex;
  flex-direction: column;
  background: transparent;
  font: 700 12px/1.3 'LabType', sans-serif;
  color: var(--tb-fg);
  user-select: none;
}

.ac-tb * { box-sizing: border-box; }

.ac-tb-stage {
  position: relative;
  width: 100%;
  border: 0;
  background: transparent;
  box-shadow: none;
  overflow: visible;
}

.ac-tb-punch {
  text-align: center;
  margin-top: 2px;
  font: 700 11px/1.25 'LabHand', cursive;
  color: rgba(236, 233, 242, 0.85);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.85);
}

/* --- 1. picks --- */
.ac-tb-picks svg { display: block; width: 100%; height: 132px; }
.ac-tb-pick {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  transform: translate(var(--dx, 0px), var(--dy, -18px)) rotate(var(--dr, -24deg)) scale(0.7);
  transition: transform 0.36s cubic-bezier(0.22, 1.35, 0.36, 1), opacity 0.22s ease;
}
.ac-tb-pick.in {
  opacity: 1;
  transform: translate(0, 0) rotate(var(--r, 0deg)) scale(1);
}
.ac-tb-pick.late {
  transition: transform 0.52s cubic-bezier(0.2, 1.48, 0.34, 1), opacity 0.28s ease;
}
.ac-tb-pick-bubble {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: 85% 100%;
  transform: scale(0.75) translateY(4px);
  transition: opacity 0.2s ease, transform 0.25s cubic-bezier(0.2, 1.45, 0.32, 1);
}
.ac-tb-pick-bubble.show {
  opacity: 1;
  transform: scale(1) translateY(0);
}
.ac-tb.is-reduced .ac-tb-pick {
  opacity: 1;
  transform: translate(0, 0) rotate(var(--r, 0deg)) scale(1);
  transition: none;
}
.ac-tb.is-reduced .ac-tb-pick-bubble {
  opacity: 1;
  transform: scale(1) translateY(0);
  transition: none;
}

/* --- 2. plane --- */
.ac-tb-plane svg { display: block; width: 100%; height: 132px; }
.ac-tb-plane-craft {
  transform-box: fill-box;
  transform-origin: center;
}
.ac-tb-crash-head {
  transform-box: fill-box;
  transform-origin: left center;
  transition: transform 0.28s cubic-bezier(0.2, 1.4, 0.35, 1);
}
.ac-tb-plane.crashed .ac-tb-crash-head {
  transform: rotate(5.5deg) translateY(3px);
}
.ac-tb-burst {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  transform: scale(0.4);
  transition: opacity 0.16s ease, transform 0.26s cubic-bezier(0.2, 1.5, 0.35, 1);
}
.ac-tb-plane.crashed .ac-tb-burst {
  opacity: 1;
  transform: scale(1);
}
.ac-tb-report {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
  transform: translateY(6px) rotate(-2deg);
  transition: opacity 0.26s ease 0.12s, transform 0.3s cubic-bezier(0.2, 1.3, 0.32, 1) 0.12s;
}
.ac-tb-plane.crashed .ac-tb-report {
  opacity: 1;
  transform: translateY(0) rotate(-1.5deg);
}
.ac-tb.is-reduced .ac-tb-crash-head { transform: rotate(4deg) translateY(2px); transition: none; }
.ac-tb.is-reduced .ac-tb-burst { opacity: 1; transform: scale(1); transition: none; }
.ac-tb.is-reduced .ac-tb-report { opacity: 1; transform: rotate(-1.5deg); transition: none; }

/* --- 3. buttons (bespoke 1176 silver faceplate ALL BUTTONS) --- */
.ac-tb-comp {
  position: relative;
  padding: 0;
  background: transparent;
}
.ac-1176 {
  position: relative;
  width: 100%;
  padding: 10px 10px 11px;
  border-radius: 5px;
  background:
    repeating-linear-gradient(
      90deg,
      rgba(255, 255, 255, 0.06) 0px,
      rgba(255, 255, 255, 0.06) 1px,
      rgba(0, 0, 0, 0.03) 1px,
      rgba(0, 0, 0, 0.03) 2px
    ),
    repeating-linear-gradient(
      0deg,
      rgba(255, 255, 255, 0.08) 0px,
      rgba(255, 255, 255, 0.08) 1px,
      transparent 1px,
      transparent 3px
    ),
    linear-gradient(180deg, #e7e9ec 0%, #cfd3d8 22%, #b8bec5 55%, #d6dade 88%, #9fa6ae 100%);
  border: 1.5px solid #474d54;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.85),
    inset 0 -2px 3px rgba(0, 0, 0, 0.32),
    0 10px 24px rgba(0, 0, 0, 0.55),
    0 2px 5px rgba(0, 0, 0, 0.45);
  color: #16181c;
}
.ac-1176-screw {
  position: absolute;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #f1f3f5 0%, #8c929a 65%, #4a4f55 100%);
  border: 0.8px solid #35393e;
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.6), 0 1px 1px rgba(0, 0, 0, 0.35);
}
.ac-1176-screw::after {
  content: "";
  position: absolute;
  left: 1px;
  right: 1px;
  top: 2.5px;
  height: 1px;
  background: #2f3338;
  transform: rotate(-32deg);
}
.ac-1176-screw.tl { top: 6px; left: 6px; }
.ac-1176-screw.tr { top: 6px; right: 6px; }
.ac-1176-screw.bl { bottom: 6px; left: 6px; }
.ac-1176-screw.br { bottom: 6px; right: 6px; }

.ac-1176-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px 6px;
  border-bottom: 1px solid rgba(22, 24, 28, 0.25);
  margin-bottom: 8px;
}
.ac-1176-model {
  font: 700 13px/1 'LabType', sans-serif;
  letter-spacing: 0.14em;
  color: #16181c;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.6);
}
.ac-1176-sub {
  font: 700 9.5px/1 'LabType', sans-serif;
  letter-spacing: 0.12em;
  color: #363c44;
  text-transform: uppercase;
}

.ac-1176-body {
  display: flex;
  align-items: center;
  gap: 8px;
}

/* Deep recessed mechanical key slot */
.ac-1176-ratio-block {
  flex: 0 0 112px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ac-1176-sec-lbl {
  font: 700 10px/1 'LabType', sans-serif;
  letter-spacing: 0.16em;
  color: #1f2328;
  text-align: center;
  text-shadow: 0 1px 0 rgba(255, 255, 255, 0.55);
}
.ac-tb-ratios {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 4px;
  padding: 5px;
  border-radius: 3px;
  background: linear-gradient(180deg, #090a0c 0%, #17191d 100%);
  border: 1px solid #050506;
  box-shadow:
    inset 0 3px 6px rgba(0, 0, 0, 0.92),
    0 1px 0 rgba(255, 255, 255, 0.65);
}
.ac-tb-rbtn {
  appearance: none;
  -webkit-appearance: none;
  position: relative;
  cursor: pointer;
  padding: 8px 2px 7px;
  border-radius: 2px;
  border: 1px solid #3c4046;
  background: linear-gradient(180deg, #2b2e33 0%, #15171a 52%, #0d0e10 100%);
  color: #f4f5f7;
  font: 700 12.5px/1 'LabType', sans-serif;
  letter-spacing: 0.05em;
  text-shadow: 0 -0.6px 0 rgba(0, 0, 0, 0.9), 0 0.5px 0 rgba(255, 255, 255, 0.18);
  box-shadow:
    0 5px 0 #050607,
    0 6px 8px rgba(0, 0, 0, 0.72),
    inset 0 1px 0 rgba(255, 255, 255, 0.28),
    inset 0 -1px 0 rgba(0, 0, 0, 0.7);
  transform: translateY(-2px);
  transition: transform 0.08s ease, box-shadow 0.08s ease, background 0.12s ease, border-color 0.12s ease;
}
.ac-tb-rbtn:focus-visible {
  outline: 2px solid #d97a16;
  outline-offset: 2px;
  z-index: 2;
}
.ac-tb-rbtn:active:not(.in) {
  transform: translateY(2px);
  box-shadow: 0 1px 0 #050607, inset 0 2px 4px rgba(0, 0, 0, 0.85);
}
.ac-tb-rbtn.in {
  transform: translateY(2px);
  border-color: #202328;
  background: linear-gradient(180deg, #0b0c0e 0%, #14161a 60%, #1a1d22 100%);
  color: #ffcf70;
  box-shadow:
    0 0.5px 0 #050607,
    inset 0 3px 6px rgba(0, 0, 0, 0.92),
    0 0 0 1px rgba(255, 194, 82, 0.28);
}

@keyframes ac-tb-wiggle {
  0% { transform: translate(0, 2px) rotate(0deg); }
  20% { transform: translate(-2px, 1.5px) rotate(-2deg); }
  45% { transform: translate(2.5px, 2px) rotate(2deg); }
  70% { transform: translate(-1.5px, 2px) rotate(-1deg); }
  100% { transform: translate(0, 2px) rotate(0deg); }
}
.ac-tb-rbtn.wiggle {
  animation: ac-tb-wiggle 0.28s ease-out;
}

/* Real needle VU meter bezel */
.ac-1176-vu-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ac-1176-vu {
  width: 100%;
  height: 66px;
  border-radius: 3px;
  border: 2px solid #262a2f;
  background: #1a1b1d;
  box-shadow:
    inset 0 2px 5px rgba(0, 0, 0, 0.75),
    0 1px 0 rgba(255, 255, 255, 0.65);
  overflow: hidden;
}
.ac-1176-vu svg {
  display: block;
  width: 100%;
  height: 100%;
}
.ac-1176-needle {
  transform-origin: 60px 64px;
  transform: rotate(-38deg);
  transition: transform 0.22s cubic-bezier(0.22, 1.4, 0.36, 1);
}
.ac-1176-needle.pin {
  transform: rotate(38deg);
}

.ac-tb-comp-msg {
  margin-top: 7px;
  min-height: 15px;
  padding: 2px 4px;
  border-radius: 2px;
  text-align: center;
  font: 700 10.5px/1.2 'LabHand', cursive;
  letter-spacing: 0;
  color: #1f2328;
  background: rgba(255, 255, 255, 0.28);
  border: 1px solid rgba(22, 24, 28, 0.16);
}
.ac-tb-comp-msg.win {
  color: #7c1c0b;
  background: rgba(255, 224, 150, 0.72);
  border-color: rgba(124, 28, 11, 0.35);
}

/* Bespoke hand-inked speech balloon for broken 1176 */
.ac-1176-balloon {
  position: relative;
  margin-top: 7px;
  margin-left: auto;
  margin-right: 4px;
  width: fit-content;
  max-width: 224px;
  padding: 6px 11px 7px;
  background: #fff9ec;
  color: #161412;
  border: 2.2px solid #161412;
  border-radius: 14px 12px 15px 11px / 11px 14px 10px 13px;
  box-shadow: 3px 3px 0 rgba(22, 20, 18, 0.85);
  font: 400 14px/1.15 'LabComic', cursive;
  letter-spacing: 0.04em;
  transform: rotate(-1.5deg);
  display: none;
}
.ac-1176-balloon::before {
  content: "";
  position: absolute;
  top: -9px;
  left: 28px;
  border-width: 0 7px 9px 7px;
  border-style: solid;
  border-color: transparent transparent #161412 transparent;
}
.ac-1176-balloon::after {
  content: "";
  position: absolute;
  top: -6px;
  left: 29.5px;
  border-width: 0 5.5px 7px 5.5px;
  border-style: solid;
  border-color: transparent transparent #fff9ec transparent;
}
.ac-1176-balloon.show {
  display: block;
}

.ac-tb.is-reduced .ac-tb-rbtn.wiggle { animation: none; }
.ac-tb.is-reduced .ac-1176-needle { transition: none; }

/* --- 4. kick --- */
.ac-tb-kick svg { display: block; width: 100%; height: 132px; }
.ac-tb-cone {
  transform-box: fill-box;
  transform-origin: center;
  transition: transform 0.12s cubic-bezier(0.18, 1.8, 0.3, 1);
}
.ac-tb-kick.hit .ac-tb-cone {
  transform: scale(1.13);
}
.ac-tb-bubble {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: left bottom;
  transform: scale(0.45) rotate(-8deg);
  transition: opacity 0.14s ease, transform 0.2s cubic-bezier(0.2, 1.6, 0.32, 1);
}
.ac-tb-kick.hit .ac-tb-bubble {
  opacity: 1;
  transform: scale(1) rotate(-3deg);
}
.ac-tb-txt-line {
  transition: transform 0.14s ease, opacity 0.14s ease;
}
.ac-tb-kick.hit .ac-tb-txt-line {
  transform: translateX(4px);
  opacity: 0.45;
}
.ac-tb.is-reduced .ac-tb-bubble { opacity: 1; transform: scale(1) rotate(-3deg); transition: none; }

/* --- 5. perfect --- */
.ac-tb-perf {
  padding: 10px;
  display: flex;
  align-items: center;
  gap: 12px;
  height: 132px;
}
.ac-tb-perf svg { width: 104px; height: 104px; flex: 0 0 auto; }
.ac-tb-perf-read {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ac-tb-perf-val {
  font: 700 22px/1 'LabType', sans-serif;
  color: var(--tb-fg);
  letter-spacing: 0.01em;
}
.ac-tb-perf-val.nudged { color: var(--tb-gold); }
.ac-tb-perf-note {
  font: 700 14px/1.2 'LabHand', cursive;
  color: var(--tb-fg);
  opacity: 0;
  transform: translateY(3px);
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.ac-tb-perf-note.show { opacity: 1; transform: translateY(0); }
.ac-tb-ab-stamp {
  appearance: none;
  -webkit-appearance: none;
  align-self: flex-start;
  cursor: pointer;
  margin-top: 2px;
  padding: 2px 6px;
  border-radius: 3px;
  border: 1.5px solid rgba(232, 108, 74, 0.85);
  background: rgba(232, 108, 74, 0.12);
  color: #ff9c80;
  font: 700 10.5px/1.2 'LabType', sans-serif;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  transform: rotate(-3deg) scale(0.85);
  opacity: 0;
  transition: opacity 0.22s ease, transform 0.24s cubic-bezier(0.2, 1.55, 0.32, 1), background 0.15s ease;
}
.ac-tb-ab-stamp.show {
  opacity: 1;
  transform: rotate(-3deg) scale(1);
}
.ac-tb-ab-stamp:hover {
  background: rgba(232, 108, 74, 0.24);
}
.ac-tb-ab-stamp.stamped {
  color: #ffe3d9;
  border-color: #ff7e5f;
  background: rgba(232, 80, 56, 0.28);
}
.ac-tb-perf-dial {
  transform-box: fill-box;
  transform-origin: center;
  transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}
.ac-tb.is-reduced .ac-tb-perf-dial { transition: none; }
.ac-tb.is-reduced .ac-tb-perf-note { opacity: 1; transform: none; transition: none; }
.ac-tb.is-reduced .ac-tb-ab-stamp { opacity: 1; transform: rotate(-3deg) scale(1); transition: none; }

/* --- 6. curves --- */
.ac-tb-curves svg { display: block; width: 100%; height: 132px; }
.ac-tb-curve-path {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.ac-tb-draw {
  stroke-dasharray: 260;
  stroke-dashoffset: 260;
  transition: stroke-dashoffset 0.85s cubic-bezier(0.22, 1, 0.36, 1);
}
.ac-tb-draw.in { stroke-dashoffset: 0; }
.ac-tb.is-reduced .ac-tb-draw { stroke-dashoffset: 0; transition: none; }

/* --- 7. family --- */
.ac-tb-fam-root {
  gap: 3px;
}
.ac-tb-family svg { display: block; width: 100%; height: 155px; }
.ac-tb-fam-rebel {
  transform-box: fill-box;
  transform-origin: center;
  transition: transform 0.5s cubic-bezier(0.22, 1.55, 0.35, 1);
}
.ac-tb-fam-ptr {
  transform-box: fill-box;
  transform-origin: center;
  transition: transform 0.5s cubic-bezier(0.22, 1.55, 0.35, 1);
}
.ac-tb-fam-emoji {
  font-size: 13.5px;
  font-family: "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif;
  dominant-baseline: central;
  text-anchor: middle;
  pointer-events: none;
}
.ac-tb.is-reduced .ac-tb-fam-rebel,
.ac-tb.is-reduced .ac-tb-fam-ptr { transition: none; }

/* --- 8. scope --- */
.ac-tb-scope {
  border-radius: 10px;
  background:
    radial-gradient(95% 85% at 50% 50%, rgba(88, 242, 135, 0.14), rgba(8, 20, 13, 0.94) 72%),
    #07110b;
  overflow: hidden;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.45);
}
.ac-tb-scope svg { display: block; width: 100%; height: 132px; }
.ac-tb-scope-zoom {
  transition: opacity 0.45s ease, transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
  transform-box: view-box;
  transform-origin: 130px 66px;
}
.ac-tb-scope-scrawl {
  opacity: 0;
  transform: rotate(-2deg) translateY(3px);
  transition: opacity 0.3s ease, transform 0.3s ease;
}
.ac-tb-scope-scrawl.show {
  opacity: 1;
  transform: rotate(-2deg) translateY(0);
}
.ac-tb.is-reduced .ac-tb-scope-zoom { transition: none; }
.ac-tb.is-reduced .ac-tb-scope-scrawl { opacity: 1; transform: rotate(-2deg); transition: none; }

@media (prefers-reduced-motion: reduce) {
  .ac-tb * { transition: none !important; }
}
`;

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function svgEl(tag, attrs = {}, parent = null) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    if (parent) parent.appendChild(el);
    return el;
  }

  function htmlEl(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function makeShell(host, ctx) {
    injectStyles();
    host.replaceChildren();
    const root = htmlEl("div", "ac-tb" + (ctx.reduced ? " is-reduced" : ""));
    const stage = htmlEl("div", "ac-tb-stage");
    const cap = htmlEl("div", "ac-tb-cap");
    root.append(stage);
    host.append(root);
    return { root, stage, cap };
  }

  function makeTimers(signal) {
    const tids = new Set();
    const rafs = new Set();
    const after = (ms, fn) => {
      const id = setTimeout(() => {
        tids.delete(id);
        if (!signal.aborted) fn();
      }, ms);
      tids.add(id);
      return id;
    };
    const frame = (fn) => {
      const id = requestAnimationFrame((t) => {
        rafs.delete(id);
        if (!signal.aborted) fn(t);
      });
      rafs.add(id);
      return id;
    };
    const clearAll = () => {
      for (const id of tids) clearTimeout(id);
      tids.clear();
      for (const id of rafs) cancelAnimationFrame(id);
      rafs.clear();
    };
    signal.addEventListener("abort", clearAll, { once: true });
    return { after, frame, clearAll };
  }

  /* 1. picks: 17 little guitar picks stagger into formation, one arrives late */
  function picks(host, ctx) {
    const { stage, cap } = makeShell(host, ctx, "Lahari", "17 Picks");
    stage.classList.add("ac-tb-picks");
    const svg = svgEl("svg", { viewBox: "0 0 260 132", "aria-hidden": "true" }, stage);
    const defs = svgEl("defs", {}, svg);
    const palette = [
      ["#f5c96b", "#b87a24", "#5c390c"],
      ["#e8a854", "#a35e1e", "#4d2a09"],
      ["#d97d4d", "#8e3c1f", "#40190c"],
      ["#f2efe8", "#b9b1a3", "#5c554c"],
      ["#d2a662", "#876028", "#3d2a0f"],
      ["#a89882", "#695c4d", "#302a23"],
    ];
    palette.forEach(([hi, mid, lo], pi) => {
      const g = svgEl("radialGradient", { id: `ac-pick-g-${pi}`, cx: "36%", cy: "28%", r: "78%" }, defs);
      svgEl("stop", { offset: "0%", "stop-color": hi }, g);
      svgEl("stop", { offset: "58%", "stop-color": mid }, g);
      svgEl("stop", { offset: "100%", "stop-color": lo }, g);
    });
    const bgMat = svgEl("radialGradient", { id: "ac-pick-mat", cx: "50%", cy: "45%", r: "70%" }, defs);
    svgEl("stop", { offset: "0%", "stop-color": "#201c26" }, bgMat);
    svgEl("stop", { offset: "100%", "stop-color": "#110f15" }, bgMat);
    svgEl("rect", { x: 0, y: 0, width: 260, height: 132, fill: "url(#ac-pick-mat)" }, svg);
    // Subtle desk mat hairline border
    svgEl("rect", {
      x: 6, y: 6, width: 248, height: 120, rx: 5,
      fill: "none", stroke: "rgba(232,176,74,0.12)", "stroke-width": "0.8",
      "stroke-dasharray": "3 3",
    }, svg);

    const rows = [
      { n: 6, y: 30, startX: 40, gap: 36 },
      { n: 6, y: 66, startX: 40, gap: 36 },
      { n: 5, y: 102, startX: 58, gap: 36 },
    ];
    const pickNodes = [];
    let idx = 0;

    rows.forEach((row, r) => {
      for (let c = 0; c < row.n; c++) {
        const x = row.startX + c * row.gap;
        const y = row.y;
        const isLate = idx === 16;
        const outer = svgEl("g", {
          transform: `translate(${x},${y})`,
        }, svg);
        const g = svgEl("g", {
          class: "ac-tb-pick" + (isLate ? " late" : ""),
        }, outer);
        g.style.setProperty("--dx", `${((idx % 5) - 2) * 14}px`);
        g.style.setProperty("--dy", `${isLate ? -44 : -18 - (r * 4)}px`);
        g.style.setProperty("--dr", `${isLate ? 65 : ((idx % 2 ? 1 : -1) * 28)}deg`);
        g.style.setProperty("--r", `${isLate ? 14 : ((idx % 3) - 1) * 4}deg`);

        // Contact drop shadow
        svgEl("path", {
          d: "M0,-11.5 C8,-11.5 11,-4.5 9,2.5 C7,8.5 3,11.5 0,13.5 C-3,11.5 -7,8.5 -9,2.5 C-11,-4.5 -8,-11.5 0,-11.5 Z",
          transform: "translate(0.8,2.1)",
          fill: "rgba(0,0,0,0.48)",
        }, g);
        const fillId = isLate ? "ac-pick-g-0" : `ac-pick-g-${idx % palette.length}`;
        svgEl("path", {
          d: "M0,-12 C8,-12 11,-5 9,2 C7,8 3,11 0,13 C-3,11 -7,8 -9,2 C-11,-5 -8,-12 0,-12 Z",
          fill: `url(#${fillId})`,
          stroke: isLate ? "rgba(255,224,148,0.65)" : "rgba(0,0,0,0.5)",
          "stroke-width": isLate ? "1.1" : "0.9",
        }, g);
        // Glossy top-left bevel specular highlight
        svgEl("path", {
          d: "M-6.8,-4.5 C-6.5,-8.5 -3.5,-10 0,-10 C2.2,-10 4,-9.3 5.2,-8",
          fill: "none",
          stroke: "rgba(255,255,255,0.42)",
          "stroke-width": "0.9",
          "stroke-linecap": "round",
        }, g);
        // Embossed grip dimple
        svgEl("circle", { cx: 0, cy: -5, r: 1.8, fill: "rgba(0,0,0,0.28)", stroke: "rgba(255,255,255,0.16)", "stroke-width": "0.5" }, g);
        svgEl("line", { x1: -2.8, y1: -1.6, x2: 2.8, y2: -1.6, stroke: "rgba(0,0,0,0.2)", "stroke-width": "0.65", "stroke-linecap": "round" }, g);
        pickNodes.push(g);
        idx++;
      }
    });

    // Speech bubble over the 17th (late) pick at (202, 102)
    const bubble = svgEl("g", { class: "ac-tb-pick-bubble" }, svg);
    svgEl("path", {
      d: "M124,58 L242,58 Q250,58 250,66 L250,78 Q250,86 242,86 L210,86 L202,94 L196,86 L124,86 Q116,86 116,78 L116,66 Q116,58 124,58 Z",
      fill: "#e8b04a", stroke: "#100e14", "stroke-width": "1.6",
    }, bubble);
    const bubbleText = svgEl("text", {
      x: 183, y: 76.5, "text-anchor": "middle",
      fill: "#100e14", "font-family": "'LabComic', cursive",
      "font-size": "12", "font-weight": "400", "letter-spacing": "0.04em",
    }, bubble);
    bubbleText.textContent = ctx.reduced ? "Your click’s off." : "I was in time.";

    const msg = htmlEl("span", "tb-hi", ctx.reduced ? "I was in time." : "16 in formation…");
    const tag = htmlEl("span", "tb-tag", ctx.reduced ? "17/17" : "16/17");
    cap.append(msg, tag);

    if (ctx.reduced) return;
    const t = makeTimers(ctx.signal);
    for (let i = 0; i < 16; i++) {
      t.after(45 + i * 42, () => pickNodes[i].classList.add("in"));
    }
    t.after(950, () => {
      pickNodes[16].classList.add("in");
      bubble.classList.add("show");
      msg.textContent = "I was in time.";
    });
    t.after(1550, () => {
      bubbleText.textContent = "Your click’s off.";
      tag.textContent = "17/17";
    });
  }

  /* 2. plane: paper airplane loops and crashes into little heading */
  function plane(host, ctx) {
    const { stage, cap } = makeShell(host, ctx, "Lahari", "Loop");
    stage.classList.add("ac-tb-plane");
    const svg = svgEl("svg", { viewBox: "0 0 260 132", "aria-hidden": "true" }, stage);

    // Dotted loop trail
    const pathD = "M18,98 C55,96 76,68 74,40 C72,18 42,18 42,42 C42,68 92,76 146,66";
    const trail = svgEl("path", {
      d: pathD,
      fill: "none",
      stroke: "rgba(232,176,74,0.38)",
      "stroke-width": "1.25",
      "stroke-dasharray": "3 4",
    }, svg);

    // Subtle MIX BUS rack plate target
    const head = svgEl("g", { class: "ac-tb-crash-head" }, svg);
    // Drop shadow
    svgEl("rect", {
      x: 156, y: 45, width: 92, height: 28, rx: 4,
      fill: "rgba(0,0,0,0.5)",
    }, head);
    svgEl("rect", {
      x: 154, y: 42, width: 92, height: 28, rx: 4,
      fill: "#231f2a", stroke: "rgba(232,176,74,0.62)", "stroke-width": "1.1",
    }, head);
    svgEl("rect", {
      x: 156, y: 44, width: 88, height: 24, rx: 2.5,
      fill: "none", stroke: "rgba(255,255,255,0.08)", "stroke-width": "0.7",
    }, head);
    // Tiny corner rack screws
    [[159, 47], [241, 47], [159, 65], [241, 65]].forEach(([sx, sy]) => {
      svgEl("circle", { cx: sx, cy: sy, r: 1.5, fill: "#3e3745", stroke: "rgba(0,0,0,0.65)", "stroke-width": "0.5" }, head);
      svgEl("line", { x1: sx - 0.9, y1: sy - 0.6, x2: sx + 0.9, y2: sy + 0.6, stroke: "#18141d", "stroke-width": "0.5" }, head);
    });
    // Tiny active amber LED
    svgEl("circle", { cx: 168, cy: 56, r: 2.1, fill: "#ffb84d", opacity: "0.95" }, head);
    const title = svgEl("text", {
      x: 204, y: 60, "text-anchor": "middle",
      fill: "#f2efe8", "font-family": "'LabType', sans-serif", "font-size": "12",
      "font-weight": "700", "letter-spacing": "0.12em",
    }, head);
    title.textContent = "MIX BUS";

    // Impact burst lines
    const burstOuter = svgEl("g", { transform: "translate(152,56)" }, svg);
    const burst = svgEl("g", { class: "ac-tb-burst" }, burstOuter);
    [[-12, -10, -5, -4], [-14, 0, -6, 0], [-11, 10, -5, 4], [-3, -14, -1, -6], [-2, 14, 0, 6]].forEach(
      ([x1, y1, x2, y2]) => {
        svgEl("line", {
          x1, y1, x2, y2,
          stroke: "#e8b04a", "stroke-width": "1.5", "stroke-linecap": "round",
        }, burst);
      }
    );

    // Tiny accident report card revealed after crash
    const reportOuter = svgEl("g", { transform: "translate(122,86)" }, svg);
    const report = svgEl("g", { class: "ac-tb-report" }, reportOuter);
    svgEl("rect", {
      x: 0, y: 0, width: 126, height: 34, rx: 4,
      fill: "#1e1922", stroke: "rgba(232,108,74,0.65)", "stroke-width": "1",
    }, report);
    svgEl("rect", {
      x: 0, y: 0, width: 126, height: 10, rx: 3,
      fill: "rgba(232,108,74,0.22)",
    }, report);
    const rTitle = svgEl("text", {
      x: 6, y: 8.5,
      fill: "#ff9c80", "font-family": "'LabType', sans-serif",
      "font-size": "8.5", "font-weight": "700", "letter-spacing": "0.08em",
    }, report);
    rTitle.textContent = "ACCIDENT REPORT";
    const rBody = svgEl("text", {
      x: 6, y: 25,
      fill: "#ece9f2", "font-family": "'LabHand', cursive",
      "font-size": "10.5", "font-weight": "700",
    }, report);
    rBody.textContent = "Pilot blames latency.";

    // Paper airplane with folded upper/lower facets
    const craft = svgEl("g", { class: "ac-tb-plane-craft" }, svg);
    svgEl("polygon", {
      points: "-12,-6.5 13,0 -7,0.4",
      fill: "#f5f2eb", stroke: "#100e14", "stroke-width": "0.8", "stroke-linejoin": "round",
    }, craft);
    svgEl("polygon", {
      points: "-12,6.5 13,0 -7,0.4",
      fill: "#c8c2b8", stroke: "#100e14", "stroke-width": "0.8", "stroke-linejoin": "round",
    }, craft);
    svgEl("polygon", {
      points: "-12,6.5 -7,0.4 -9.5,0",
      fill: "#8f887d", opacity: "0.75",
    }, craft);

    const msg = htmlEl("span", "tb-hi", ctx.reduced ? "Impact logged." : "Looping…");
    cap.append(msg, htmlEl("span", "tb-tag", "mix bus"));

    const totalLen = typeof trail.getTotalLength === "function" ? trail.getTotalLength() : 220;

    const placeAt = (u) => {
      if (typeof trail.getPointAtLength !== "function") {
        craft.setAttribute("transform", "translate(145,56) rotate(-8)");
        return;
      }
      const p = trail.getPointAtLength(u * totalLen);
      const p2 = trail.getPointAtLength(Math.min(1, u + 0.02) * totalLen);
      const ang = Math.atan2(p2.y - p.y, p2.x - p.x) * (180 / Math.PI);
      craft.setAttribute("transform", `translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) rotate(${ang.toFixed(1)})`);
    };

    if (ctx.reduced) {
      stage.classList.add("crashed");
      placeAt(1);
      return;
    }

    const t = makeTimers(ctx.signal);
    const dur = 1200;
    const start = performance.now();
    const tick = (now) => {
      const raw = Math.min(1, (now - start) / dur);
      const eased = raw < 0.5 ? 2 * raw * raw : 1 - Math.pow(-2 * raw + 2, 2) / 2;
      placeAt(eased);
      if (raw < 1) {
        t.frame(tick);
      } else {
        stage.classList.add("crashed");
        msg.textContent = "Impact logged.";
      }
    };
    t.frame(tick);
  }

  /* 3. buttons: bespoke 1176 silver faceplate ALL BUTTONS game */
  function buttons(host, ctx) {
    const { stage } = makeShell(host, ctx);
    stage.classList.add("ac-tb-comp");

    const panel = htmlEl("div", "ac-1176");
    ["tl", "tr", "bl", "br"].forEach((pos) => {
      panel.append(htmlEl("span", `ac-1176-screw ${pos}`));
    });

    const head = htmlEl("div", "ac-1176-head");
    head.append(htmlEl("span", "ac-1176-model", "UREKA 76"));
    head.append(htmlEl("span", "ac-1176-sub", "ALL BUTTONS"));

    const body = htmlEl("div", "ac-1176-body");

    // Left: deep slot with 4 black mechanical rectangular ratio keys
    const ratioBlock = htmlEl("div", "ac-1176-ratio-block");
    ratioBlock.append(htmlEl("div", "ac-1176-sec-lbl", "RATIO"));
    const row = htmlEl("div", "ac-tb-ratios");
    const labels = ["4:1", "8:1", "12:1", "20:1"];
    const state = [false, false, false, false];
    let clicks = 0;
    let won = false;
    let failedAttempts = 0;

    // Right: real needle VU meter
    const vuWrap = htmlEl("div", "ac-1176-vu-wrap");
    vuWrap.append(htmlEl("div", "ac-1176-sec-lbl", "VU / GR"));
    const vuBox = htmlEl("div", "ac-1176-vu");
    const vuSvg = svgEl("svg", { viewBox: "0 0 120 68", "aria-hidden": "true" }, vuBox);
    const vDefs = svgEl("defs", {}, vuSvg);
    const vBg = svgEl("radialGradient", { id: "ac-vu-bg", cx: "50%", cy: "78%", r: "78%" }, vDefs);
    svgEl("stop", { offset: "0%", "stop-color": "#ffe7a3" }, vBg);
    svgEl("stop", { offset: "65%", "stop-color": "#e5c372" }, vBg);
    svgEl("stop", { offset: "100%", "stop-color": "#a88338" }, vBg);
    svgEl("rect", { x: 0, y: 0, width: 120, height: 68, fill: "url(#ac-vu-bg)" }, vuSvg);

    // Scale arcs (black normal range + red +dB overload)
    svgEl("path", {
      d: "M16,44 A52,52 0 0,1 80,22",
      fill: "none", stroke: "#1b1814", "stroke-width": "1.6",
    }, vuSvg);
    svgEl("path", {
      d: "M80,22 A52,52 0 0,1 104,44",
      fill: "none", stroke: "#b82318", "stroke-width": "2.4",
    }, vuSvg);

    // Scale ticks and labels
    const ticks = [
      { ang: -38, lbl: "-20" },
      { ang: -24, lbl: "-10" },
      { ang: -10, lbl: "-7" },
      { ang: 4, lbl: "-3" },
      { ang: 16, lbl: "0", red: false },
      { ang: 28, lbl: "+3", red: true },
    ];
    ticks.forEach((tk) => {
      const rad = (tk.ang - 90) * (Math.PI / 180);
      const x1 = 60 + Math.cos(rad) * 40;
      const y1 = 64 + Math.sin(rad) * 40;
      const x2 = 60 + Math.cos(rad) * 46;
      const y2 = 64 + Math.sin(rad) * 46;
      svgEl("line", {
        x1, y1, x2, y2,
        stroke: tk.red ? "#b82318" : "#1b1814",
        "stroke-width": tk.ang === 16 ? "1.6" : "1.1",
      }, vuSvg);
      const tx = 60 + Math.cos(rad) * 33;
      const ty = 64 + Math.sin(rad) * 33;
      const t = svgEl("text", {
        x: tx, y: ty + 2.4, "text-anchor": "middle",
        fill: tk.red ? "#9e1c12" : "#1b1814",
        "font-family": "'LabType', sans-serif", "font-size": "7.8", "font-weight": "700",
      }, vuSvg);
      t.textContent = tk.lbl;
    });

    const vuMark = svgEl("text", {
      x: 60, y: 50, "text-anchor": "middle",
      fill: "#3a3022", "font-family": "'LabType', sans-serif", "font-size": "10", "font-weight": "700",
      "letter-spacing": "0.14em",
    }, vuSvg);
    vuMark.textContent = "VU";

    // Pivoting needle
    const needle = svgEl("g", { class: "ac-1176-needle" }, vuSvg);
    svgEl("line", {
      x1: 60, y1: 64, x2: 60, y2: 16,
      stroke: "#161412", "stroke-width": "1.6", "stroke-linecap": "round",
    }, needle);
    svgEl("circle", { cx: 60, cy: 64, r: 5.5, fill: "#1b1814" }, vuSvg);
    svgEl("circle", { cx: 60, cy: 64, r: 2.2, fill: "#5a5347" }, vuSvg);

    vuWrap.append(vuBox);

    const msg = htmlEl("div", "ac-tb-comp-msg", "Push all 4 in.");
    msg.setAttribute("aria-live", "polite");

    const balloon = htmlEl("div", "ac-1176-balloon", "Boss! the Ureka 76 is broken!");
    balloon.setAttribute("role", "status");
    balloon.setAttribute("aria-live", "polite");

    const updateNeedle = () => {
      if (won) {
        needle.classList.add("pin");
        needle.style.transform = "rotate(38deg)";
        return;
      }
      needle.classList.remove("pin");
      const count = state.filter(Boolean).length;
      const deg = -38 + count * 18;
      needle.style.transform = `rotate(${deg}deg)`;
    };

    const triggerWiggle = (btn) => {
      if (ctx.reduced) return;
      btn.classList.remove("wiggle");
      void btn.offsetWidth;
      btn.classList.add("wiggle");
    };

    const btns = labels.map((lbl, i) => {
      const b = htmlEl("button", "ac-tb-rbtn", lbl);
      b.type = "button";
      b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-label", `Ratio ${lbl}`);
      b.addEventListener("click", () => {
        if (won) {
          // Stay IN no matter what key is pressed; wiggle & fail, no reset
          failedAttempts++;
          triggerWiggle(b);
          if (failedAttempts === 1) {
            balloon.classList.add("show");
          }
          msg.textContent = "Wait.. how do we turn off all buttons?!?";
          sync();
          return;
        }
        clicks++;
        if (clicks >= 4) {
          won = true;
          state.fill(true);
          msg.classList.add("win");
          msg.textContent = "Wait.. how do we turn off all buttons?!?";
        } else {
          state[i] = true;
          const popIdx = (i + 2) % 4;
          if (popIdx !== i) state[popIdx] = false;
          msg.textContent = `${labels[popIdx]} popped back out.`;
        }
        sync();
      }, { signal: ctx.signal });
      row.append(b);
      return b;
    });

    const sync = () => {
      btns.forEach((b, i) => {
        b.classList.toggle("in", state[i]);
        b.setAttribute("aria-pressed", state[i] ? "true" : "false");
      });
      updateNeedle();
    };

    ratioBlock.append(row);
    body.append(ratioBlock, vuWrap);
    panel.append(head, body, msg);
    stage.append(panel, balloon);
  }

  /* 4. kick: little illustrated kick interrupts text with BOOM speech bubble */
  function kick(host, ctx) {
    const { stage, cap } = makeShell(host, ctx, "Laya", "Kick");
    stage.classList.add("ac-tb-kick");
    const svg = svgEl("svg", { viewBox: "0 0 260 132", "aria-hidden": "true" }, stage);

    // Polite initial sentence being interrupted
    const line1 = svgEl("text", {
      class: "ac-tb-txt-line",
      x: 108, y: 98,
      fill: "rgba(236,233,242,0.88)", "font-family": "'LabHand', cursive",
      "font-size": "12", "font-weight": "700",
    }, svg);
    line1.textContent = "Can we hear the bass";
    const line2 = svgEl("text", {
      class: "ac-tb-txt-line",
      x: 108, y: 115,
      fill: "rgba(236,233,242,0.88)", "font-family": "'LabHand', cursive",
      "font-size": "12", "font-weight": "700",
    }, svg);
    line2.textContent = "for a sec?";

    // Studio kick woofer with cast-aluminum flange, screws, surround & domed dust cap
    const kDefs = svgEl("defs", {}, svg);
    const flangeG = svgEl("radialGradient", { id: "ac-kick-flange", cx: "38%", cy: "30%", r: "70%" }, kDefs);
    svgEl("stop", { offset: "0%", "stop-color": "#453e4a" }, flangeG);
    svgEl("stop", { offset: "100%", "stop-color": "#141118" }, flangeG);
    const coneG = svgEl("radialGradient", { id: "ac-kick-cone", cx: "42%", cy: "36%", r: "65%" }, kDefs);
    svgEl("stop", { offset: "0%", "stop-color": "#342e38" }, coneG);
    svgEl("stop", { offset: "70%", "stop-color": "#19151e" }, coneG);
    svgEl("stop", { offset: "100%", "stop-color": "#0d0b10" }, coneG);
    const capG = svgEl("radialGradient", { id: "ac-kick-cap", cx: "36%", cy: "30%", r: "68%" }, kDefs);
    svgEl("stop", { offset: "0%", "stop-color": "#ffd984" }, capG);
    svgEl("stop", { offset: "55%", "stop-color": "#d99832" }, capG);
    svgEl("stop", { offset: "100%", "stop-color": "#6b430b" }, capG);

    const coneOuter = svgEl("g", { transform: "translate(54,68)" }, svg);
    const cone = svgEl("g", { class: "ac-tb-cone" }, coneOuter);
    // Drop shadow
    svgEl("circle", { cx: 0, cy: 3, r: 41, fill: "rgba(0,0,0,0.52)" }, cone);
    // Cast mounting flange
    svgEl("circle", { r: 40, fill: "url(#ac-kick-flange)", stroke: "rgba(255,255,255,0.14)", "stroke-width": "0.9" }, cone);
    // 4 flange mounting screws
    [[-26, -26], [26, -26], [-26, 26], [26, 26]].forEach(([sx, sy]) => {
      svgEl("circle", { cx: sx, cy: sy, r: 2.3, fill: "#28232d", stroke: "rgba(255,255,255,0.22)", "stroke-width": "0.6" }, cone);
      svgEl("line", { x1: sx - 1.1, y1: sy - 0.8, x2: sx + 1.1, y2: sy + 0.8, stroke: "#100d14", "stroke-width": "0.7" }, cone);
    });
    // Ribbed rubber surround
    svgEl("circle", { r: 32, fill: "#100e14", stroke: "#3a3430", "stroke-width": "2.6" }, cone);
    svgEl("circle", { r: 28.5, fill: "none", stroke: "rgba(255,255,255,0.1)", "stroke-width": "0.7" }, cone);
    // Woven cone body
    svgEl("circle", { r: 26, fill: "url(#ac-kick-cone)", stroke: "rgba(0,0,0,0.6)", "stroke-width": "0.9" }, cone);
    svgEl("circle", { r: 19, fill: "none", stroke: "rgba(232,176,74,0.16)", "stroke-width": "0.7", "stroke-dasharray": "2 2" }, cone);
    // Glossy domed gold dust cap
    svgEl("circle", { r: 11.5, fill: "url(#ac-kick-cap)", stroke: "#2b1c06", "stroke-width": "0.9" }, cone);
    svgEl("path", {
      d: "M-5.5,-4.5 A6.5,6.5 0 0,1 3.5,-6",
      fill: "none", stroke: "rgba(255,255,255,0.65)", "stroke-width": "1.2", "stroke-linecap": "round",
    }, cone);

    // BOOM speech bubble
    const bubbleOuter = svgEl("g", { transform: "translate(110,8)" }, svg);
    const bubble = svgEl("g", { class: "ac-tb-bubble" }, bubbleOuter);
    svgEl("path", {
      d: "M10,4 L112,4 Q124,4 124,16 L124,48 Q124,60 112,60 L32,60 L10,76 L18,60 L10,60 Q0,60 0,48 L0,16 Q0,4 10,4 Z",
      fill: "#e8b04a", stroke: "#100e14", "stroke-width": "2",
    }, bubble);
    const boom = svgEl("text", {
      x: 62, y: 43, "text-anchor": "middle",
      fill: "#100e14", "font-family": "'LabComic', cursive",
      "font-size": "32", "font-weight": "400", "letter-spacing": "0.06em",
    }, bubble);
    boom.textContent = "BOOM";

    const msg = htmlEl("span", "tb-hi", ctx.reduced ? "Apparently not." : "bass check…");
    cap.append(msg, htmlEl("span", "tb-tag", "transient"));

    if (ctx.reduced) return;
    const t = makeTimers(ctx.signal);
    t.after(720, () => {
      stage.classList.add("hit");
      msg.textContent = "Apparently not.";
    });
    t.after(1500, () => stage.classList.remove("hit"));
    t.after(1850, () => stage.classList.add("hit"));
  }

  /* 5. perfect: illustrated EQ knob tiny nudge +2.00 dB to +2.01 dB "Perfect." */
  function perfect(host, ctx) {
    const { stage, cap } = makeShell(host, ctx, "Samya", "EQ Trim");
    stage.classList.add("ac-tb-perf");

    const svg = svgEl("svg", { viewBox: "0 0 104 104", "aria-hidden": "true" }, stage);
    const pDefs = svgEl("defs", {}, svg);
    const pSkirt = svgEl("radialGradient", { id: "ac-perf-skirt", cx: "36%", cy: "28%", r: "72%" }, pDefs);
    svgEl("stop", { offset: "0%", "stop-color": "#4f4756" }, pSkirt);
    svgEl("stop", { offset: "65%", "stop-color": "#1e1a24" }, pSkirt);
    svgEl("stop", { offset: "100%", "stop-color": "#0d0b10" }, pSkirt);
    const pCap = svgEl("radialGradient", { id: "ac-perf-cap", cx: "38%", cy: "28%", r: "70%" }, pDefs);
    svgEl("stop", { offset: "0%", "stop-color": "#383240" }, pCap);
    svgEl("stop", { offset: "72%", "stop-color": "#1d1922" }, pCap);
    svgEl("stop", { offset: "100%", "stop-color": "#121016" }, pCap);

    // Calibrated tick marks (11 major + 10 minor)
    for (let i = 0; i < 21; i++) {
      const a = (-135 + i * 13.5) * (Math.PI / 180);
      const isMajor = i % 2 === 0;
      const isZero = i === 10;
      const x1 = 52 + Math.cos(a) * (isMajor ? 39.5 : 41.5);
      const y1 = 52 + Math.sin(a) * (isMajor ? 39.5 : 41.5);
      const x2 = 52 + Math.cos(a) * 46;
      const y2 = 52 + Math.sin(a) * 46;
      svgEl("line", {
        x1, y1, x2, y2,
        stroke: isZero ? "#e8b04a" : (isMajor ? "rgba(236,233,242,0.52)" : "rgba(236,233,242,0.18)"),
        "stroke-width": isZero ? "2" : (isMajor ? "1.1" : "0.75"),
        "stroke-linecap": "round",
      }, svg);
    }
    // Scale micro labels
    const lbl0 = svgEl("text", { x: 52, y: 10.5, "text-anchor": "middle", fill: "rgba(232,176,74,0.85)", "font-family": "'LabType', sans-serif", "font-size": "8.5", "font-weight": "700" }, svg);
    lbl0.textContent = "0";
    const lblL = svgEl("text", { x: 13, y: 92, "text-anchor": "middle", fill: "rgba(236,233,242,0.5)", "font-family": "'LabType', sans-serif", "font-size": "8.5", "font-weight": "700" }, svg);
    lblL.textContent = "-";
    const lblR = svgEl("text", { x: 91, y: 92, "text-anchor": "middle", fill: "rgba(236,233,242,0.5)", "font-family": "'LabType', sans-serif", "font-size": "8.5", "font-weight": "700" }, svg);
    lblR.textContent = "+";

    // Recessed knob well & drop shadow
    svgEl("circle", { cx: 52, cy: 52, r: 35.5, fill: "#0a080d", stroke: "rgba(255,255,255,0.08)", "stroke-width": "0.9" }, svg);
    svgEl("circle", { cx: 52, cy: 54.5, r: 31.5, fill: "rgba(0,0,0,0.6)" }, svg);

    const dial = svgEl("g", { class: "ac-tb-perf-dial" }, svg);
    // Anodized knurled skirt
    svgEl("circle", { cx: 52, cy: 52, r: 31.5, fill: "url(#ac-perf-skirt)", stroke: "rgba(232,176,74,0.34)", "stroke-width": "0.9" }, dial);
    svgEl("circle", { cx: 52, cy: 52, r: 29.8, fill: "none", stroke: "rgba(255,255,255,0.12)", "stroke-width": "1.2", "stroke-dasharray": "1.4 3.1" }, dial);
    // Inner brushed top cap
    svgEl("circle", { cx: 52, cy: 52, r: 25.5, fill: "url(#ac-perf-cap)", stroke: "rgba(0,0,0,0.5)", "stroke-width": "0.8" }, dial);
    // Top-left rim highlight arc
    svgEl("path", {
      d: "M34,39 A22,22 0 0,1 66,35",
      fill: "none", stroke: "rgba(255,255,255,0.18)", "stroke-width": "0.9", "stroke-linecap": "round",
    }, dial);
    // Recessed pointer line + luminous gold tip dot
    svgEl("line", {
      x1: 52, y1: 52, x2: 52, y2: 26,
      stroke: "#e8b04a", "stroke-width": "2.6", "stroke-linecap": "round",
    }, dial);
    svgEl("circle", { cx: 52, cy: 26, r: 1.8, fill: "#ffe29a" }, dial);

    const read = htmlEl("div", "ac-tb-perf-read");
    const val = htmlEl("div", "ac-tb-perf-val", ctx.reduced ? "+2.01 dB" : "+2.00 dB");
    const note = htmlEl("div", "ac-tb-perf-note", "Perfect.");
    const stamp = htmlEl("button", "ac-tb-ab-stamp", "Blind A/B: 0/10");
    stamp.type = "button";
    stamp.setAttribute("aria-pressed", "false");
    let stamped = false;
    const capMsg = htmlEl("span", "tb-hi", "micro-detent");
    const capTag = htmlEl("span", "tb-tag", "0.01 dB");
    stamp.addEventListener("click", () => {
      stamped = !stamped;
      stamp.classList.toggle("stamped", stamped);
      stamp.setAttribute("aria-pressed", stamped ? "true" : "false");
      if (stamped) {
        stamp.textContent = "0/10 — Shit.";
        capMsg.textContent = "Blind A/B: 0/10";
        capTag.textContent = "Shit.";
      } else {
        stamp.textContent = "Blind A/B: 0/10";
        capMsg.textContent = "micro-detent";
        capTag.textContent = "0.01 dB";
      }
    }, { signal: ctx.signal });
    read.append(val, note, stamp);
    stage.append(read);

    cap.append(capMsg, capTag);

    if (ctx.reduced) {
      dial.style.transform = "rotate(12deg)";
      val.classList.add("nudged");
      return;
    }
    const t = makeTimers(ctx.signal);
    dial.style.transform = "rotate(8deg)";
    t.after(620, () => {
      dial.style.transform = "rotate(12deg)";
      val.textContent = "+2.01 dB";
      val.classList.add("nudged");
    });
    t.after(1000, () => note.classList.add("show"));
    t.after(1520, () => stamp.classList.add("show"));
  }

  /* 6. curves: animated overlapping bass boost and cut curves leave combined response */
  function curves(host, ctx) {
    const { stage, cap } = makeShell(host, ctx, "Samya", "Illustrative");
    stage.classList.add("ac-tb-curves");
    const svg = svgEl("svg", { viewBox: "0 0 260 132", "aria-hidden": "true" }, stage);
    const cDefs = svgEl("defs", {}, svg);
    const cBg = svgEl("linearGradient", { id: "ac-crv-bg", x1: "0%", y1: "0%", x2: "0%", y2: "100%" }, cDefs);
    svgEl("stop", { offset: "0%", "stop-color": "#110f16" }, cBg);
    svgEl("stop", { offset: "100%", "stop-color": "#0b090f" }, cBg);
    const boostFill = svgEl("linearGradient", { id: "ac-crv-bf", x1: "0%", y1: "0%", x2: "0%", y2: "100%" }, cDefs);
    svgEl("stop", { offset: "0%", "stop-color": "#e8b04a", "stop-opacity": "0.28" }, boostFill);
    svgEl("stop", { offset: "100%", "stop-color": "#e8b04a", "stop-opacity": "0.0" }, boostFill);
    const cutFill = svgEl("linearGradient", { id: "ac-crv-cf", x1: "0%", y1: "100%", x2: "0%", y2: "0%" }, cDefs);
    svgEl("stop", { offset: "0%", "stop-color": "#72c8e8", "stop-opacity": "0.26" }, cutFill);
    svgEl("stop", { offset: "100%", "stop-color": "#72c8e8", "stop-opacity": "0.0" }, cutFill);

    svgEl("rect", { x: 0, y: 0, width: 260, height: 132, fill: "url(#ac-crv-bg)" }, svg);

    // Calibrated frequency grid lines
    const freqs = [[44, "50"], [88, "100"], [136, "250"], [184, "500"], [228, "1k"]];
    freqs.forEach(([x, label]) => {
      svgEl("line", {
        x1: x, y1: 14, x2: x, y2: 112,
        stroke: "rgba(236,233,242,0.06)", "stroke-width": "0.7",
      }, svg);
      const t = svgEl("text", {
        x, y: 124, "text-anchor": "middle",
        fill: "rgba(166,161,178,0.62)", "font-family": "'LabType', sans-serif", "font-size": "8.5", "font-weight": "700",
      }, svg);
      t.textContent = label;
    });

    // Horizontal dB grid + micro labels
    [[32, "+6"], [66, "0"], [100, "-6"]].forEach(([y, label]) => {
      svgEl("line", {
        x1: 24, y1: y, x2: 248, y2: y,
        stroke: y === 66 ? "rgba(236,233,242,0.24)" : "rgba(236,233,242,0.08)",
        "stroke-width": y === 66 ? "1" : "0.7",
        "stroke-dasharray": y === 66 ? "none" : "2 4",
      }, svg);
      const t = svgEl("text", {
        x: 20, y: y + 2.8, "text-anchor": "end",
        fill: y === 66 ? "rgba(236,233,242,0.58)" : "rgba(166,161,178,0.52)",
        "font-family": "'LabType', sans-serif", "font-size": "8", "font-weight": "700",
      }, svg);
      t.textContent = label;
    });

    // Subtle translucent area fills
    svgEl("path", {
      d: "M12,66 C42,66 64,22 96,24 C126,26 144,66 248,66 L248,66 L12,66 Z",
      fill: "url(#ac-crv-bf)",
    }, svg);
    svgEl("path", {
      d: "M12,66 C56,66 78,104 114,102 C148,100 170,66 248,66 L248,66 L12,66 Z",
      fill: "url(#ac-crv-cf)",
    }, svg);

    const boost = svgEl("path", {
      class: "ac-tb-curve-path ac-tb-draw",
      d: "M12,66 C42,66 64,22 96,24 C126,26 144,66 248,66",
      stroke: "#e8b04a", "stroke-width": "2", opacity: "0.92",
    }, svg);
    const cut = svgEl("path", {
      class: "ac-tb-curve-path ac-tb-draw",
      d: "M12,66 C56,66 78,104 114,102 C148,100 170,66 248,66",
      stroke: "#72c8e8", "stroke-width": "2", opacity: "0.92",
    }, svg);
    const net = svgEl("path", {
      class: "ac-tb-curve-path ac-tb-draw",
      d: "M12,66 C48,66 66,46 92,48 C112,50 118,80 140,80 C162,80 180,66 248,66",
      stroke: "#f6f4f0", "stroke-width": "2.4",
    }, svg);

    const legend = htmlEl("span", "tb-hi", ctx.reduced ? "They had a baby." : "They said they'd cancel.");
    cap.append(legend, htmlEl("span", "tb-tag", "illustrative"));

    if (ctx.reduced) return;
    const t = makeTimers(ctx.signal);
    t.after(120, () => boost.classList.add("in"));
    t.after(420, () => cut.classList.add("in"));
    t.after(880, () => {
      net.classList.add("in");
      legend.textContent = "They had a baby.";
    });
  }

  /* 7. family: 25 emoji preamp knob family portrait, one goofy rebel turns late */
  function family(host, ctx) {
    const { root, stage, cap } = makeShell(host, ctx, "Usma", "Family Portrait");
    root.classList.add("ac-tb-fam-root");
    stage.classList.add("ac-tb-family");

    const faces = [
      "😀", "😎", "🧐", "🤩", "🥳",
      "😏", "😴", "🤓", "😇", "🤔",
      "😮", "😬", "🥴", "😂", "🙄",
      "😤", "🤫", "🙃", "🤯", "🤗",
      "😭", "😡", "🤠", "🤪", "😜",
    ];
    const rebelIdx = 17; // row 3, col 2 (0-indexed) — the upside-down cousin

    const svg = svgEl("svg", {
      viewBox: "0 0 250 155",
      role: "img",
      "aria-label": "Usma family portrait of 25 round preamp knobs with 25 distinct emoji faces. 24 point politely together while one goofy upside-down cousin turns late and points askew.",
    }, stage);

    const defs = svgEl("defs", {}, svg);
    const bezelGrad = svgEl("radialGradient", { id: "ac-fam-bezel", cx: "38%", cy: "30%", r: "70%" }, defs);
    svgEl("stop", { offset: "0%", "stop-color": "#453e4e" }, bezelGrad);
    svgEl("stop", { offset: "100%", "stop-color": "#141118" }, bezelGrad);

    const rebelGrad = svgEl("radialGradient", { id: "ac-fam-rebel", cx: "38%", cy: "30%", r: "70%" }, defs);
    svgEl("stop", { offset: "0%", "stop-color": "#5c4322" }, rebelGrad);
    svgEl("stop", { offset: "100%", "stop-color": "#24190c" }, rebelGrad);

    const capGrad = svgEl("radialGradient", { id: "ac-fam-cap", cx: "40%", cy: "32%", r: "68%" }, defs);
    svgEl("stop", { offset: "0%", "stop-color": "#2f2a36" }, capGrad);
    svgEl("stop", { offset: "100%", "stop-color": "#18151d" }, capGrad);

    // Subtle portrait frame with corner rack screws
    svgEl("rect", {
      x: 3, y: 3, width: 244, height: 149, rx: 5,
      fill: "rgba(0,0,0,0.16)", stroke: "rgba(232,176,74,0.28)", "stroke-width": "0.9",
    }, svg);
    [[8, 8], [242, 8], [8, 147], [242, 147]].forEach(([sx, sy]) => {
      svgEl("circle", { cx: sx, cy: sy, r: 1.6, fill: "#3e3745", stroke: "rgba(0,0,0,0.65)", "stroke-width": "0.5" }, svg);
      svgEl("line", { x1: sx - 0.9, y1: sy - 0.6, x2: sx + 0.9, y2: sy + 0.6, stroke: "#18141d", "stroke-width": "0.5" }, svg);
    });

    let rebelKnob = null;
    let rebelPtr = null;

    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const i = r * 5 + c;
        const cx = 27 + c * 49;
        const cy = 18 + r * 29.5;
        const isRebel = i === rebelIdx;
        const poseAngle = -35 + ((i * 7) % 9) - 4;
        const finalAngle = isRebel ? (ctx.reduced ? 165 : poseAngle) : poseAngle;

        const g = svgEl("g", {
          transform: `translate(${cx},${cy})`,
          class: isRebel ? "ac-tb-fam-rebel" : "",
        }, svg);

        // Soft drop shadow
        svgEl("circle", { cx: 0, cy: 1.5, r: 13.5, fill: "rgba(0,0,0,0.45)" }, g);

        // Outer tactile skirt / knurled preamp bezel
        svgEl("circle", {
          r: 13.2,
          fill: isRebel ? "url(#ac-fam-rebel)" : "url(#ac-fam-bezel)",
          stroke: isRebel ? "#e8b04a" : "rgba(236,233,242,0.24)",
          "stroke-width": isRebel ? "1.3" : "0.9",
        }, g);

        // Subtle knurl ticks
        svgEl("circle", {
          r: 12.1,
          fill: "none",
          stroke: isRebel ? "rgba(232,176,74,0.42)" : "rgba(255,255,255,0.12)",
          "stroke-width": "0.9",
          "stroke-dasharray": "1.2 2.6",
        }, g);

        // Inner preamp cap
        svgEl("circle", {
          r: 10.2,
          fill: isRebel ? "#2b2012" : "url(#ac-fam-cap)",
          stroke: "rgba(0,0,0,0.45)",
          "stroke-width": "0.7",
        }, g);

        // Recognizable dial pointer notch on outer rim
        const ptr = svgEl("g", {
          class: isRebel ? "ac-tb-fam-ptr" : "",
          transform: `rotate(${finalAngle})`,
        }, g);
        svgEl("line", {
          x1: 0, y1: -10.2, x2: 0, y2: -14.2,
          stroke: isRebel ? "#ffcf70" : "#e8b04a",
          "stroke-width": isRebel ? "2.4" : "2",
          "stroke-linecap": "round",
        }, ptr);

        // Expressive emoji face centered on the cap
        const faceG = svgEl("g", {
          transform: isRebel && ctx.reduced ? "rotate(165)" : (isRebel ? "rotate(0)" : ""),
        }, g);
        const emoji = svgEl("text", {
          class: "ac-tb-fam-emoji",
          x: 0,
          y: 0.6,
        }, faceG);
        emoji.textContent = faces[i];

        if (isRebel) {
          rebelKnob = faceG;
          rebelPtr = ptr;
        }
      }
    }

    const msg = htmlEl("span", "tb-hi", ctx.reduced ? "24 agree. 1 doesn't." : "Say cheese…");
    cap.append(msg, htmlEl("span", "tb-tag", "25 knobs"));

    if (ctx.reduced || !rebelKnob || !rebelPtr) return;
    const t = makeTimers(ctx.signal);
    t.after(680, () => {
      rebelPtr.setAttribute("transform", "rotate(165)");
      rebelKnob.setAttribute("transform", "rotate(165)");
      msg.textContent = "24 agree. 1 doesn't.";
    });
  }

  /* 8. scope: green oscilloscope zooms into tiny bend at zero crossing */
  function scope(host, ctx) {
    const { stage, cap } = makeShell(host, ctx, "Usma", "Illustrative");
    stage.classList.add("ac-tb-scope");
    const svg = svgEl("svg", { viewBox: "0 0 260 132", "aria-hidden": "true" }, stage);

    // Calibrated phosphor graticule
    for (let x = 26; x < 260; x += 26) {
      svgEl("line", {
        x1: x, y1: 0, x2: x, y2: 132,
        stroke: x === 130 ? "rgba(88,242,135,0.28)" : "rgba(88,242,135,0.11)",
        "stroke-width": x === 130 ? "0.9" : "0.6",
      }, svg);
    }
    for (let y = 22; y < 132; y += 22) {
      svgEl("line", {
        x1: 0, y1: y, x2: 260, y2: y,
        stroke: y === 66 ? "rgba(88,242,135,0.34)" : "rgba(88,242,135,0.11)",
        "stroke-width": y === 66 ? "0.9" : "0.6",
      }, svg);
    }
    // Fine center-axis subdivision ticks
    for (let x = 13; x < 260; x += 13) {
      svgEl("line", { x1: x, y1: 63.5, x2: x, y2: 68.5, stroke: "rgba(88,242,135,0.24)", "stroke-width": "0.6" }, svg);
    }
    for (let y = 11; y < 132; y += 11) {
      svgEl("line", { x1: 127.5, y1: y, x2: 132.5, y2: y, stroke: "rgba(88,242,135,0.24)", "stroke-width": "0.6" }, svg);
    }
    // Subtle CRT curved glass corner sheen
    svgEl("path", {
      d: "M10,20 Q20,8 48,6 L112,6 Q48,14 10,44 Z",
      fill: "rgba(255,255,255,0.035)",
    }, svg);

    // Zoomable waveform group with subtle bend at zero crossing (x=130, y=66)
    const wave = svgEl("g", { class: "ac-tb-scope-zoom" }, svg);
    svgEl("path", {
      d: "M0,66 C28,12 62,12 96,42 C114,56 122,66 130,66 C138,66 144,64 150,70 C168,88 198,120 232,120 C244,120 254,102 260,66",
      fill: "none",
      stroke: "rgba(88,242,135,0.28)",
      "stroke-width": "5",
      "stroke-linecap": "round",
    }, wave);
    svgEl("path", {
      d: "M0,66 C28,12 62,12 96,42 C114,56 122,66 130,66 C138,66 144,64 150,70 C168,88 198,120 232,120 C244,120 254,102 260,66",
      fill: "none",
      stroke: "#58f287",
      "stroke-width": "1.9",
      "stroke-linecap": "round",
    }, wave);
    svgEl("circle", {
      cx: 130, cy: 66, r: 8,
      fill: "none", stroke: "#58f287", "stroke-width": "1",
      "stroke-dasharray": "2 2", opacity: "0.8",
    }, wave);

    const scrawl = svgEl("text", {
      class: "ac-tb-scope-scrawl",
      x: 130, y: 118, "text-anchor": "middle",
      fill: "#9ff5b8", "font-family": "'LabHand', cursive",
      "font-size": "13.5", "font-weight": "700", "letter-spacing": "0.01em",
    }, svg);
    scrawl.textContent = "There goes my weekend.";

    const msg = htmlEl("span", "tb-hi", ctx.reduced ? "Found it." : "Full cycle");
    cap.append(msg, htmlEl("span", "tb-tag", "illustrative"));

    if (ctx.reduced) {
      wave.style.transform = "scale(2.4)";
      return;
    }
    const t = makeTimers(ctx.signal);
    t.after(650, () => {
      wave.style.transform = "scale(2.4)";
      msg.textContent = "Found it.";
    });
    t.after(1350, () => {
      scrawl.classList.add("show");
    });
  }

  Object.assign((window.acToys ||= {}), {
    picks,
    plane,
    buttons,
    kick,
    perfect,
    curves,
    family,
    scope,
  });
})();
