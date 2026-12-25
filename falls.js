// The blog's falls: a cave mouth veiled by falling water with three words behind it. The sheet parts round the word
// you point at, then that topic opens below. One fragment shader composes the picture: rock from a still plate through a
// matte, water from a looped clip sampled at bent coordinates, the words and their lights behind it.
// The DOM buttons are the real controls; without WebGL they stay visible and work the same way.
(() => {
"use strict";
const root = document.documentElement, fail = () => root.classList.remove("falls-on");
try {
const box = document.querySelector(".falls"); if (!box) return fail();
const cv = box.querySelector("canvas"), btns = [...box.querySelectorAll("button")], IDS = ["philosophy", "science", "art"];
const topics = IDS.map(id => document.getElementById(id));
const WORDS = [
  { text: "PHILOSOPHY", weight: 600, family: "Cinzel", track: .015 },
  { text: "SCIENCE", weight: 400, family: "IBM Plex Sans", track: .15 },
  { text: "Art", weight: 400, family: "Yuji Boku", track: .02 },
];
const reduce = matchMedia("(prefers-reduced-motion: reduce)"), tall = matchMedia("(max-width:760px),(max-aspect-ratio:1/1)");
const still = () => reduce.matches || root.classList.contains("still");
const forced = matchMedia("(forced-colors: active)");
const readable = () => still() || forced.matches || box.classList.contains("no-gl");
const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(1913);
let parked = false;                                      // a room behind the water is up (cave.js): nothing here draws or plays

// ---- state: what each word is doing, independent of how it is drawn ----
let hover = -1, focus = -1, touched = -1, opened = -1, down = null;
const open = [0, 0, 0, 0], vel = [0, 0, 0, 0];          // words 0-2, and 3 for the bare pointer
const ptr = { on: false, x: 0, y: 0, sx: 0, sy: 0 };
let intro = -1, introDone = false;
const lull = root.classList.contains("first") ? 16.5 : 2;   // the water stirs over each word once the poem has settled
const aim = k => (k === opened || k === hover || k === focus || k === touched) ? 1
  : (intro - lull - k * .75 > 0 && intro - lull - k * .75 < .95) ? .55 : 0;
const stopIntro = () => { intro = -1; introDone = true; };

function sync() {
  btns.forEach((b, i) => b.setAttribute("aria-expanded", i === opened));
  if (still()) draw(); else wake();
}
function show(k, how) {                                  // how: "mouse" | "key" | "hash" | "touch"
  const changed = k !== opened;
  opened = k;
  // a room may take a topic over (cave.js, Science): it cancels this event and nothing opens below
  if (!dispatchEvent(new CustomEvent("falls:open", { cancelable: true, detail: { k, how } }))) {
    topics.forEach(t => t.classList.remove("shown", "pouring")); sync(); return;
  }
  topics.forEach((t, i) => { t.classList.toggle("shown", i === k); if (i !== k) t.classList.remove("pouring"); });
  if (k >= 0) {
    const t = topics[k];
    eager(k);
    if (changed && !still()) { t.classList.remove("pouring"); void t.offsetWidth; t.classList.add("pouring"); }
    if (how === "key") { const h = t.querySelector("h2"); h.tabIndex = -1; h.focus({ preventScroll: true }); }
    const go = () => { if (opened === k) t.scrollIntoView({ block: "start", behavior: still() || how === "hash" ? "instant" : "smooth" }); };
    if (how === "mouse" && !readable() && open[k] < .8) setTimeout(go, 600); else go();
  }
  if (how !== "hash") history.replaceState(history.state, "", k >= 0 ? "#" + IDS[k] : location.pathname + location.search);
  sync();
}
const eager = k => topics[k].querySelectorAll("img").forEach(i => i.loading = "eager");
topics.forEach(t => t.addEventListener("animationend", e => { if (e.animationName === "rise" && e.target === e.target.parentElement.lastElementChild) t.classList.remove("pouring"); }));

btns.forEach((b, k) => {
  b.addEventListener("pointerenter", e => { if (e.pointerType !== "mouse") return; stopIntro(); hover = k; eager(k); sync(); });
  b.addEventListener("pointerleave", e => { if (e.pointerType !== "mouse") return; if (hover === k) hover = -1; sync(); });
  // a touch first parts the water; only a tap on an already parted word opens it
  b.addEventListener("pointerdown", e => { down = { k, type: e.pointerType, parted: readable() || touched === k || opened === k }; stopIntro(); });
  b.addEventListener("pointercancel", () => { down = null; });
  b.addEventListener("click", e => {
    const d = e.detail && down && down.k === k ? down : null; down = null; stopIntro();
    if (d && d.type !== "mouse" && !d.parted) { touched = k; eager(k); sync(); return; }
    if (opened === k) { touched = -1; show(-1, d ? d.type : "key"); return; }
    touched = d && d.type !== "mouse" ? k : -1;
    show(k, d ? d.type : "key");
  });
  b.addEventListener("focus", () => { if (b.matches(":focus-visible")) { stopIntro(); focus = k; eager(k); sync(); } });
  b.addEventListener("blur", () => { if (focus === k) { focus = -1; sync(); } });
});

// a tap anywhere else closes a parted word (a scroll is cancelled by the browser, so it doesn't count)
let away = null;
document.addEventListener("pointerdown", e => { away = e.pointerType !== "mouse" && !e.target.closest(".falls button") ? e.pointerId : null; }, { passive: true });
document.addEventListener("pointercancel", () => { away = null; }, { passive: true });
document.addEventListener("pointerup", e => { if (e.pointerId === away && touched >= 0) { touched = -1; sync(); } away = null; }, { passive: true });

const point = e => { const r = cv.getBoundingClientRect(); ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; if (!ptr.on) { ptr.sx = ptr.x; ptr.sy = ptr.y; } ptr.on = true; };
box.addEventListener("pointermove", e => { if (e.pointerType === "mouse" || ptr.on) { point(e); wake(); } }, { passive: true });
box.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") { point(e); wake(); } }, { passive: true });
box.addEventListener("pointerleave", () => { ptr.on = false; }, { passive: true });
for (const n of ["pointerup", "pointercancel"]) box.addEventListener(n, e => { if (e.pointerType !== "mouse") ptr.on = false; }, { passive: true });

const fromHash = () => {
  const h = location.hash.slice(1), k = h === "dsp" ? 1 : IDS.indexOf(h);
  if (k >= 0) { stopIntro(); show(k, "hash"); }
};
addEventListener("hashchange", fromHash);

// ---- layout: one set of numbers for the buttons and the shader ----
let W = 0, H = 0, L = null, P = null;                     // P: where the cave plate sits, and which one
const measure = document.createElement("canvas").getContext("2d");
const fontOf = (w, px) => `${w.weight} ${px}px "${w.family}", ${w.family === "IBM Plex Sans" ? "system-ui, sans-serif" : "Georgia, serif"}`;
function emWidth(w) {
  measure.font = fontOf(w, 100);
  let x = 0; for (const c of w.text) x += measure.measureText(c).width;
  return x / 100 + w.track * (w.text.length - 1);
}
const MEDIA = {
  wide: { ext: .18, aspect: 1672 / 920, torch: [105 / 1672, 402 / 920, 1553 / 1672, 404 / 920], flame: .17, pack: [1600, 1752], far: [0, 0, 1600, 912], near: [0, 912, 1056, 600], fire: [1056, 912, 360, 440], mist: [0, 1512, 1600, 240], rope: [1416, 912, 184, 600], crop: [0.090625, 0.096591, 0.825000, 0.855114], mouth: [.11, .89, .16, .83] },
  tall: { ext: 0, aspect: 920 / 1672, torch: [55 / 920, 112 / 1672, 884 / 920, 112 / 1672], flame: .07, pack: [720, 2296], far: [0, 0, 720, 1136], near: [0, 1136, 360, 640], fire: [360, 1136, 360, 440], mist: [0, 1776, 720, 120], rope: [0, 1896, 180, 400], crop: [0.000000, 0.101562, 0.982955, 0.853125], mouth: [.07, .93, .14, .85] },
};
function layout() {
  W = box.clientWidth; H = box.clientHeight;
  if (!W || !H) return;
  // the plate fits the section's height (ceiling and floor always show) and may stretch a little to fill its width
  const name = W / H < 1.15 ? "tall" : "wide", m = MEDIA[name], stacked = name === "tall";
  const natural = H * m.aspect, pw = Math.min(Math.max(W, natural * .84), natural * (W >= 1700 ? 1.25 : 1.1));
  P = { name, m, x: (W - pw) / 2, y: 0, w: pw, h: H };
  const left = Math.max(6, P.x + m.mouth[0] * pw), right = Math.min(W - 6, P.x + m.mouth[1] * pw), MW = right - left, mid = (left + right) / 2;
  const em = WORDS.map(emWidth);
  let size, cx, cy;
  if (stacked) {
    size = [Math.min(92, MW * .9 / em[0]), Math.min(108, MW * .86 / em[1]), Math.min(170, MW * .34, H * .17)];
    cx = [mid, mid, mid]; cy = [.35 * H, .525 * H, .74 * H];
  } else {
    const rel = [1, 1.06, 1.9], f = Math.min(Math.max(130, W * .075), MW * .9 / (em[0] * rel[0] + em[1] * rel[1] + em[2] * rel[2]));
    size = rel.map(r => r * f);
    const wide = size.map((s, i) => s * em[i]), rest = MW - wide[0] - wide[1] - wide[2];
    cx = [left + rest * .28 + wide[0] / 2, left + rest * .5 + wide[0] + wide[1] / 2, left + rest * .72 + wide[0] + wide[1] + wide[2] / 2];
    cy = [.59 * H, .495 * H, .595 * H];
  }
  L = WORDS.map((w, i) => {
    const s = size[i], wide = s * em[i];
    return { s, wide, cx: cx[i], cy: cy[i], hw: wide / 2 + Math.min(s * (stacked ? .2 : i === 2 ? .2 : .34), (W - wide) / 2), hh: s * .46 };
  });
  L.forEach((o, i) => {
    const st = btns[i].style;
    st.left = o.cx + "px"; st.top = o.cy + "px"; st.width = Math.max(44, o.wide + o.s * .2) + "px"; st.height = Math.max(48, o.s * (i === 2 ? 1 : 1.15)) + "px";
    st.fontSize = o.s + "px";
  });
  // the poem hangs over the water between the ceiling and the highest word
  const y = (m.mouth[2] + (stacked ? .012 : .03)) * H, room = Math.min(...L.map(o => o.cy - o.s * .5)) - y - (stacked ? 10 : 24);
  for (const [k, v] of [["y", y], ["h", room], ["x", left + MW * .03], ["w", MW * .94]]) box.parentElement.style.setProperty("--poem-" + k, v + "px");
  // without WebGL the still is the backdrop, placed the same way
  box.style.backgroundImage = box.classList.contains("no-gl") ? `url(img/blog/falls/${name}.webp)` : "";
  box.style.backgroundSize = `${pw}px ${H}px`;
}

// ---- footage: the still plate at once, the looped clip only when the section is near and motion is welcome ----
const stills = {};
let held = false, video = null, videoFor = "", fresh = false, live = false, refused = false, near = false;
const saving = () => !!(navigator.connection && navigator.connection.saveData);
function plates(name) {
  if (stills[name]) return stills[name];
  const s = stills[name] = { plate: new Image(), poster: new Image(), back: new Image(), ready: false };
  let left = 3;
  for (const [img, file] of [[s.plate, name + "-gl"], [s.poster, name + "-poster"], [s.back, "beyond"]]) {
    img.onload = () => { if (--left === 0) { s.ready = true; upload(); if (still()) draw(); else wake(); } };
    img.onerror = () => { gl = null; fallback(true); layout(); };
    img.src = `img/blog/falls/${file}.webp`;
  }
  return s;
}
function drop() {
  for (const v of [video]) if (v) { v.pause(); v.textContent = ""; v.removeAttribute("src"); v.load(); v.remove(); }
  video = null; videoFor = ""; live = fresh = false;
}
// a looped, silent clip laid out at full size under the canvas, which hides it (not by size or opacity: iOS stalls those)
function clip(sources, onFrame) {
  const v = document.createElement("video");
  v.muted = v.defaultMuted = v.loop = v.playsInline = true; v.preload = "auto";
  v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
  v.style.cssText = "position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;pointer-events:none";
  for (const [src, type] of sources) { const s = document.createElement("source"); s.src = src; s.type = type; v.append(s); }
  if (v.requestVideoFrameCallback) { const tick = () => { onFrame(); if (v === video) v.requestVideoFrameCallback(tick); }; v.requestVideoFrameCallback(tick); }
  v.addEventListener("seeked", onFrame);
  box.insertBefore(v, hole);
  return v;
}
function footage() {
  if (!P || !gl || !near || still() || forced.matches || saving()) return;
  if (videoFor !== P.name) {
    drop(); videoFor = P.name;
    const kinds = [["mp4", "video/mp4"], ["webm", 'video/webm; codecs="vp9"']];   // H.264 first: smaller here, and cheaper to hand to the card
    video = clip(kinds.map(([ext, type]) => [`img/blog/falls/${videoFor}.${ext}`, type]), () => { fresh = true; });
  }
  play();
}
function play() {
  if (held || parked || !video || !seen || document.hidden || still()) return;
  if (!video.paused) return;
  const v = video, p = v.play();
  if (p) p.then(() => { refused = false; }, e => { if (video === v && e.name !== "AbortError") { refused = true; live = false; } });
}
const rest = () => { if (video && !video.paused) video.pause(); };
// a refused autoplay (low power) may be allowed once the visitor has touched the page
addEventListener("pointerup", () => { if (refused) play(); }, { passive: true });

// ---- drawing ----
let gl = null, prog = null, U = {}, tex = {}, scale = 1, textScale = 1, shown = "";
// The cave picture the parted water shows: under the canvas, over the raw footage, with the page's dark round it. It lies
// as the first frame of cave.js's films does: as wide as the plate, its middle on the canvas's middle.
const CAVE = { wide: [1672, 941], tall: [1122, 1300] };
const hole = document.createElement("div"), view = document.createElement("img");
hole.className = "falls-hole"; hole.setAttribute("aria-hidden", "true"); hole.hidden = true;
view.alt = ""; view.draggable = false; hole.append(view); box.insertBefore(hole, cv);
let holed = "";                                            // the format whose cave picture has arrived
view.onload = () => { holed = view.dataset.name; hole.hidden = false; if (still()) draw(); else wake(); };
view.onerror = () => { holed = ""; hole.hidden = true; };
function behind() {
  if (!P) return;
  const [pw, ph] = CAVE[P.name], h = P.w * ph / pw;
  view.style.cssText = `left:${P.x}px;top:${(H - h) / 2}px;width:${P.w}px;height:${h}px`;
  if (view.dataset.name !== P.name) { view.dataset.name = P.name; holed = ""; hole.hidden = true; view.src = `img/blog/cave/cave-${P.name}.webp`; }
}
const HN = 128, hist = new Uint8Array(HN * 4 * 4), flow = new Float32Array(4);
let t = 7.3, acc = 0, last = 0, raf = 0, seen = false, slow = 0, frames = 0, before = 0, adapting = true;
const SPEEDS = [7.4, 4.9, 2.1, 1.3];                   // features of noise per second, fine to broad

const VERT = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
const FRAG = `
uniform vec2 uRes, uCss; uniform float uPx, uSpeed, uWake, uCandle, uShiver, uTime, uVid, uScroll, uHave, uStack;
uniform sampler2D uN, uT, uH, uP, uV, uB, uS;
uniform vec4 uFar, uNear, uMist, uFlame;      // where each film sits in the packed frame
uniform vec4 uTorch, uFire; uniform float uFh, uMove, uExt, uHole;
uniform vec4 uSh[3];                          // each word's parting: reach left, reach right, tail length, this opening's seed
uniform vec3 uHt;                 // how high each word's arch may reach
uniform vec4 uO[3], uFlow, uPlate, uCrop, uMouth; uniform vec3 uSize; uniform vec4 uBk;
#define BG vec3(.047,.043,.063)
vec4 N(vec2 p){ return texture2D(uN, p); }
vec4 hist(float row, float delay){
  float i = min(delay,2.05)*60., j = floor(i), y = (row+.5)/4.;
  return mix(texture2D(uH, vec2((j+.5)/128., y)), texture2D(uH, vec2((j+1.5)/128., y)), i-j);
}
float sq(float x){ return x*x; }
float lum(vec3 c){ return dot(c, vec3(.3,.59,.11)); }
vec4 words(vec2 p){ return texture2D(uT, p/uCss); }
// where the screen point falls in the plate; the wide picture carries on past 0 and 1 by uExt with plain rock, for very wide screens
vec2 onPlate(vec2 p){ return (p-uPlate.xy)/uPlate.zw; }
float across(vec2 q){ return clamp((q.x+uExt)/(1.+2.*uExt), .0004, .9996); }
vec3 plate(vec2 q){ return texture2D(uP, vec2(across(q), clamp(q.y,.001,.998)*.5)).rgb; }          // top half: the still
float matte(vec2 q){ return texture2D(uP, vec2(across(q), .5+clamp(q.y,.002,.999)*.5)).r; }        // bottom half: where water is
float torchlight(vec2 p, vec2 b){ vec2 d = (p - b + vec2(0., uFh*.4))/(uFh*2.6); return exp(-dot(d,d)); }

float smax(float a, float b, float k){ float h = clamp(.5 + .5*(a-b)/k, 0., 1.); return mix(b, a, h) + k*h*(1.-h); }

// one of the films packed in the frame
vec3 pk(vec4 r, vec2 t){ return texture2D(uV, r.xy + clamp(t, .003, .997)*r.zw).rgb; }
// the far sheet at a screen point
vec3 film(vec2 p){
  vec2 q = onPlate(p);
  if(uVid < .5) return plate(q);
  vec2 t = (q-uCrop.xy)/uCrop.zw;
  if(uScroll > .5) t.y = fract(t.y - uTime*.55);
  return pk(uFar, t);
}


void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y)*uPx;
  float W = uCss.x, H = uCss.y, v = p.y/H;
  if(uHave < .5){ gl_FragColor = vec4(BG,1.); return; }
  float tau = sqrt((p.y+160.)/900.);                       // time of fall

  // ---- the split: cut at a lip above a word, the two halves fall on nearly straight; all change comes down at falling speed ----
  vec4 en = N(vec2(.23, tau*(7./128.)-uFlow.y));
  vec4 en2 = N(vec2(.61, tau*(19./128.)-uFlow.x));
  float tearN = N(vec2(p.x/(6.*128.)+.4, tau*(12./128.)-uFlow.x)).r - .5;
  float colN = N(vec2(p.x/(13.*128.)+.17, tau*(4./128.)-uFlow.y)).g*.7 + N(vec2(p.x/(4.*128.)+.6, tau*(9./128.)-uFlow.x)).a*.3 - .5;
  float push = 0., fold = 0., opening = 0., spill = 0., edge_ = 0., horizon = H*.6;
  // Water strikes something and goes round it: an uneven arch over the word, shoulders that carry the water off,
  // sides that swing in below to a ragged tail where the sheet joins again. sd is the distance outside that shape.
  float ry = 0.;
  float fallW = 0., sdMin = 1e4, rq = 0., rs = 100., rthick = 0., rseed = 0., rin = 0., bent = 0., back1 = 1., arch = 0., splashU = 0., splashH = 9., under = 0.;
  // falling strings are never ruled lines: everything that tears the edge snakes a little on its way down
  float wy = (p.y - uTime*uSpeed*.55)/uSize.x;
  float wig = ((N(vec2(p.x/(uSize.x*1.6*128.)+.19, wy/(2.4*128.))).g - .5)*.34 + (N(vec2(p.x/(uSize.x*.7*128.)+.63, wy/(1.1*128.))).a - .5)*.2)*uSize.x;
  float qx = p.x + wig, fil = lum(film(vec2(qx, p.y))) - .24, bandW = 0.;
  for(int i=0;i<3;i++){
    vec4 o = uO[i], sh = uSh[i]; float s = uSize.x; if(i==1) s = uSize.y; if(i==2) s = uSize.z;
    float X = p.x-o.x, Y = p.y-o.y, seed = sh.w;
    if(Y < -s*4. || X < -sh.x-s*2.6 || X > sh.y+s*2.6 || Y > sh.z+s*3.) continue;
    float late = max(0., Y+s*1.5)/uSpeed*(1. + .26*(N(vec2(p.x/(24.*128.)+float(i)*.23, .41)).g-.5));
    float a = hist(float(i), late).r*1.15, a0 = hist(float(i), 0.).r*1.15;       // what has reached this depth, and what is asked now
    if(a < .02) continue;
    float here = smoothstep(.02,.12,a), g = clamp(a, .05, 1.08);
    float hmax = i==0 ? uHt.x : i==1 ? uHt.y : uHt.z, ht = min(hmax, s*(1.25 + .35*fract(seed*3.7))), pk = (fract(seed*7.13)-.5)*.8*o.z;
    // it tears open from a point over the word
    float x = pk + (X-pk)/g, y = -ht + (Y+ht)/g;
    float t = (x-pk)/max(s, x<pk ? sh.x+pk : sh.y-pk);
    float wob = N(vec2(x/(s*1.3*128.)+seed, uTime*.22/128.+seed)).g - .5;
    float top = -ht + (ht-s*.7)*t*t*mix(1., .75, fract(seed*13.)*step(0., t)) + s*.9*sq(max(0., abs(t)-1.)) + wob*s*.9;
    if(abs(t) < .95) top = min(top, -s*.6);                                      // always clear of the letters
    // Falling water that has been turned aside has no time to close again: the gap stays open to the floor. Only where another
    // word waits below (the phone's upper two) do the drips off the arch thicken into a sheet again.
    float shut = uStack*(i<2 ? 1. : 0.);
    float odd = step(.5, fract(seed*5.3)), TL = sh.z*mix(1., mix(.62, .98, odd), shut), TR = sh.z*mix(1., mix(.98, .62, odd), shut);
    float y0 = s*mix(.42, .1, uStack), kl = clamp((y-y0)/TL, 0., 1.), kr = clamp((y-y0)/TR, 0., 1.);
    float lean = (step(.5, fract(seed*11.3))-.5)*s*(1. + 1.2*fract(seed*17.9));      // it always hangs to one side
    float fy = y - uTime*uSpeed*.45;
    float nl = N(vec2(seed+.13, fy/(s*3.1*128.))).g - .5, nr = N(vec2(seed+.57, fy/(s*2.6*128.))).g - .5;
    float inl = -sh.x*(1.-.13*kl) + lean*kl*kl*.3, inr = sh.y*(1.-.13*kr) + lean*kr*kr*.3;      // the edges draw in a little as they fall
    float xl = inl + nl*s*(.5+.5*kl);
    float xr = inr + nr*s*(.5+.5*kr);
    float ql = N(vec2(seed+.81, fy/(s*1.2*128.))).b - .5, qr = N(vec2(seed+.27, fy/(s*1.*128.))).b - .5;
    float side = max(xl-x + ql*s*.55, x-xr + qr*s*.55) + max(0., y - y0 - max(TL,TR))*.8*shut;
    vec2 corner = vec2(top-y, side) + s*1.05;
    float sd = (length(max(corner, 0.)) + min(max(corner.x, corner.y), 0.) - s*1.05)*g;
    sd = max(sd, -Y - hmax - s*.1);
    vec2 calm = vec2(top-y, max(inl-x, x-inr)) + s*1.05;                           // the flow follows this, not the torn edge
    float smooth_ = (length(max(calm, 0.)) + min(max(calm.x, calm.y), 0.) - s*1.05)*g;
    sd += clamp(fil*s*(2. + 2.2*smoothstep(-s*.3, s, y)), -s*.28, s*.42);
    // the word itself is always inside
    float loz = sqrt(sqrt(sq(sq((X+wig*.45)/(o.z + s*(.34 + .4*(N(vec2(seed+.35+step(0.,X)*.3, (p.y-uTime*uSpeed*.5)/(s*.45*128.))).b-.45) + mix(.16,.34,uStack)*(N(vec2(seed+.91+step(0.,X)*.2, (p.y-uTime*uSpeed*.7)/(s*.2*128.))).g-.5))))) + sq(sq(Y/(s*(.78 + .3*(N(vec2(p.x/(s*.3*128.)+seed, uTime*.5/128.)).g-.5)))))));
    sd = min(sd, mix(40., (loz - 1.)*s*.7, smoothstep(.75,1.,a)));
    float c = lean*(kl+kr)*(kl+kr)*.075;
    // the water is carried round: streamlines bend outwards above, then run straight down beside it
    float spent = 1. - shut*smoothstep(sh.z*.5, sh.z + s*1.6, Y);                   // on the phone it all fades out before the next word
    float tail = max(kl, kr)*shut, near_ = exp(-max(smooth_,0.)/(s*.85))*spent;
    float dx = (X - mix(pk, c, smoothstep(-ht*.4, s, Y)))/(s*1.5);
    float d = dx/sqrt(1.+dx*dx)*s*.68*near_*here*(1.-.75*tail*tail);
    push += d; bent += near_*here*(1.-tail*.7);
    float tail0 = tail;
    float ragn = N(vec2(qx/(s*.11*128.)+.3, p.y/(s*.55*128.) - uTime*(380./(s*.55))/128.)).r - .5;
    float wide_ = N(vec2(X/(s*1.1*128.)+seed, (Y - uTime*60.)/(s*1.5*128.))).a;
    float bw = s*(.22 + .62*smoothstep(.25,.75,wide_));                            // the change to air: thin here, broad there
    float open_ = here*(1. - smoothstep(-s*.03 - bw*.25, bw*.75, sd + ragn*bw*1.5));
    float finger = smoothstep(.52,.74, N(vec2(qx/(s*.13*128.)+seed, p.y/(s*1.3*128.) - uTime*(260./(s*1.3))/128.)).b);
    open_ *= 1. - finger*.85*(1.-smoothstep(s*.0, s*.55, y-top));
    float knit = N(vec2((p.x+wig*.3)/(s*.1*128.)+.77+seed, p.y/(s*1.1*128.) - uTime*(330./(s*1.1))/128.)).g;
    float beads = N(vec2((p.x+wig*.3)/(s*.17*128.)+.51, (p.y - uTime*uSpeed*.7)/(s*.26*128.))).r;
    open_ *= 1. - smoothstep(.3,1.,tail0)*smoothstep(.62-.3*tail0, .72-.2*tail0, knit);
    open_ *= 1. - shut*smoothstep(.6, 1.05, Y/sh.z + (knit-.5)*1.1);
    float rim = smoothstep(.04,.3,open_)*(1.-smoothstep(.7,.96,open_));             // only where water is already giving way
    open_ = mix(open_, smoothstep(.36,.64,beads), rim*(.55 + .3*tail0));
    // a neighbour stays behind its own water until it is asked for
    float guard = 1., own = length(max(abs(p - o.xy) - vec2(o.z, s*.48), 0.));
    for(int j=0;j<3;j++){
      if(j==i) continue;
      vec4 n = uO[j]; float ns = j==0 ? uSize.x : j==1 ? uSize.y : uSize.z;
      vec2 nq = max(abs(p - n.xy) - vec2(n.z, ns*.48), 0.);
      float nd = length(nq), k_ = min(s, ns);                                     // close to it, only what is nearer to this word opens
      guard = min(guard, max(smoothstep(ns*.1, ns*(.42 + ragn*.2), nd), smoothstep(-k_*.2, k_*.03, nd - own)));
    }
    open_ *= guard;
    open_ = max(open_, guard*here*smoothstep(.75,1.,a)*(1. - smoothstep(1., 1.14 + .1*ragn, loz)));   // never anything over the letters
    opening = max(opening, open_);
    if(open_ > .5) horizon = o.y + s*1.7;
    edge_ = max(edge_, here*exp(-sq(sd/(bw*.8))));
    if(sd < sdMin){
      sdMin = sd; rs = s; rseed = seed;
      ry = y;
      rthick = smoothstep(.15,.6,a);
      rin = rthick*spent; back1 = sign(X-c);
      fallW = here*smoothstep(-s*.3, s*.5, y)*(1.-smoothstep(s*1.8, s*3., y))*exp(-sq((side - s*.12)/(s*.42)))*(.55 + .45*step(.5, fract(seed*4.7)+step(X, c)*.5));
      splashU = (X-pk)/(s*6.) + seed; splashH = (top - y)*g/(s*.8); arch = here*smoothstep(.15,.6,a)*(1.-smoothstep(.8,1.25,abs(t)))*guard;
    }
    float fx = smoothstep(.45,1.,a);
    float bx = max(exp(-sq((X + sh.x + s*.1 + nl*s*.4)/(s*.36))), exp(-sq((X - sh.y - s*.1 - nr*s*.4)/(s*.3)))*(.6+.4*fract(seed*2.9)));
    bandW = max(bandW, bx*fx*spent*smoothstep(-s*.9, s*.3, Y)*(1.-smoothstep(sh.z+s*1.2, sh.z+s*2.9, Y)));
    under = max(under, fx*(exp(-sq((X+sh.x*.62)/(s*.7))) + exp(-sq((X-sh.y*.62)/(s*.7)))*(.5+.5*fract(seed*2.3))) - fx*.5*exp(-sq(X/(s*1.1))));
  }
  float streakN = N(vec2(p.x/(7.*128.)+.9, tau*(9./128.)-uFlow.x)).b;
  {
    // the bare pointer: a hand in the sheet. It thins the water where it is and the thinning trails down at falling speed
    float cy = hist(3., 0.).a*H, dy = p.y - cy;
    if(dy > -130.){
      float a = hist(3., max(0., dy)/uSpeed).r;
      if(a > .01){
        vec4 now = hist(3., 0.);
        float cx = (now.g*65280.+now.b*255.)/65535.*W, R = clamp(W*.036, 34., 80.), d = p.x-cx;
        float prof = dy<0. ? exp(-sq(dy/(R*.85))) : exp(-dy/(R*3.6));
        float g = exp(-sq(d/R)), dent = a*prof*g;
        opening = max(opening, dent*(.08 + .66*smoothstep(.4,.74,streakN+tearN*.55)));      // strands, never a solid hole
        push += d*.55*g*a*prof;
        fold += a*prof*exp(-sq((abs(d)-R*1.45)/(R*.55)))*.85;
      }
    }
  }

  // ---- the sheet itself ----
  float x = p.x - push;
  float spread = min(fold,1.4)*4. + 1.;
  vec3 c0 = film(vec2(x, p.y)), cl = film(vec2(x-8., p.y)), cr = film(vec2(x+8., p.y));
  float hp = lum(c0) - .5*(lum(cl)+lum(cr));
  float gate = clamp(.5 + hp*6., 0., 1.);
  vec3 water = c0;
  if(fold > .03) water = c0*.4 + .3*(film(vec2(x-spread, p.y+2.))+film(vec2(x+spread, p.y-2.)));
  float inWater = matte(onPlate(vec2(x,p.y)));
  vec2 bk = (p-uBk.xy)/uBk.zw;
  bk.x -= back1*.016*rin*exp(-sq((sdMin+rs*.2)/(rs*.22)))*(1.+2.*(N(vec2(p.x/900., p.y/(rs*.5*128.)-uTime*2./128.)).g-.5));
  bk.y = mix(bk.y, clamp(.52 + (p.y-horizon)/(H*.42), 0., 1.), uStack);                          // stacked words: the valley sits just under the parted one
  vec3 far = (texture2D(uB, bk).rgb - vec3(.26,.33,.44))*1.35 + vec3(.255,.335,.455);
  water = mix(far, water, inWater);
  // the displaced water thickens and whitens the two edges; its streaks stay upright
  float strand = N(vec2(x/(8.*128.)+.2, tau*(11./128.)-uFlow.x)).r;
  float heap = min(fold, 1.3);
  if(bandW > .02){
    vec3 heavy = film(vec2(x*1.9 + 311., p.y*.8));                                  // a second fall of filmed water laid into the first
    float vein = smoothstep(.2,.62,lum(heavy))*(.35 + .9*smoothstep(.35,.7, N(vec2(p.x/(uSize.x*.5*128.)+.4, wy/(1.7*128.))).b));
    water = 1. - (1.-water)*(1. - clamp(vec3(.46,.53,.64)*vein, 0., 1.)*bandW);
  }
  water += vec3(.08,.11,.16)*min(bent,1.)*smoothstep(.35,.75,gate*.6+strand*.4);      // water crowding round the parting
  water += vec3(.17,.21,.28)*heap*(-.05 + 1.4*smoothstep(.3,.82,strand*.65+gate*.25+colN*.4+.05));
  water += vec3(.2,.25,.33)*spill*(.15 + 1.1*smoothstep(.35,.8,strand*.5+gate*.5));

  // ---- the near layer: separate strands and drops, larger and faster, in front of the words; it parts with the sheet ----
  vec2 mo = vec2(uPlate.x + uMouth.x*uPlate.z, uMouth.z*H), ms = vec2((uMouth.y-uMouth.x)*uPlate.z, (uMouth.w-uMouth.z)*H);
  vec3 near3 = vec3(0.);
  if(uVid > .5){
    vec2 nt = (vec2(p.x-push*1.4, p.y) - mo)/(ms*vec2(1., 1.1));
    float drift = uScroll > .5 ? uTime*.8 : 0.;
    float roam = (N(vec2(p.x/(260.*128.)+.21, uTime/(7.*128.))).r - .5)*.11 + (N(vec2(p.y/(420.*128.)+.6, uTime/(4.5*128.))).a - .5)*.035;
    float live = smoothstep(.34,.6, N(vec2(p.x/(46.*128.)+.11, uTime/(5.5*128.))).g), live2 = smoothstep(.34,.6, N(vec2(p.x/(63.*128.)+.73, uTime/(8.*128.))).a);
    near3 = max((.12+.95*live)*pk(uNear, vec2(fract(nt.x + roam), fract(nt.y - drift))),
                (.05+.62*live2)*pk(uNear, vec2(fract(.61 - nt.x*1.37 + roam*1.7), fract(nt.y*.82 + .43 - drift*1.3))));
    // over the words the strands keep their old places: the veil there is measured, and must stay as readable as it was
    float onword = 0.;
    for(int i=0;i<3;i++){
      vec4 o = uO[i]; float sz = i==0 ? uSize.x : i==1 ? uSize.y : uSize.z;
      onword = max(onword, 1. - smoothstep(1., 1.35, max(abs(p.x-o.x)/(o.z + sz*.2), abs(p.y-o.y)/(sz*.8))));
    }
    if(onword > 0.) near3 = mix(near3, max(pk(uNear, vec2(fract(nt.x), fract(nt.y - drift))), .45*pk(uNear, vec2(fract(.61 - nt.x*1.37), fract(nt.y*.82 + .43 - drift*1.3)))), onword*(1.-opening));
    near3 *= matte(onPlate(p))*(1. - .78*opening*smoothstep(.55,.95,min(1.,hist(0.,0.).r*1.15+hist(1.,0.).r*1.15+hist(2.,0.).r*1.15)))*mix(1., .6, uStack)*(.45 + .9*smoothstep(.3,.72, N(vec2(p.x/(70.*128.)+.37, p.y/(300.*128.)-uFlow.z*.5)).g));   // bunched, not evenly combed
  }

  // ---- the far side: blue dusk over a misty valley ----
  vec4 m1 = N(vec2(p.x/(70.*128.)+uTime*.006, p.y/(30.*128.)+uTime*.001));
  vec3 back = max((texture2D(uB, bk).rgb - vec3(.25,.325,.43))*2.5 + vec3(.15,.215,.325), 0.) + vec3(.03,.045,.07)*smoothstep(.45,.9,m1.r)*smoothstep(.35,.75,v);
  back *= mix(vec3(1.), vec3(.6,.72,.8), uStack);                 // the narrow screen's gap is mostly sky: deeper, or it reads as more water
  // With the cave picture under the canvas (uHole), what lies beyond is that picture: here it is left black, and "see" carries
  // how much of it shows through this pixel: less for everything laid over it, unchanged by light that is only added.
  vec3 sky = back; if(uHole > .5) back = vec3(0.);

  // ---- the word nearest this pixel ----
  int k = 0; float best = 1e5, next = 1e5;
  for(int i=0;i<3;i++){
    vec4 o = uO[i];
    vec2 q = abs(p-o.xy)/vec2(o.z*1.25, o.w*4.);
    float m = max(q.x, q.y);
    if(m < best){ next = best; best = m; k = i; } else next = min(next, m);
  }
  float mine = smoothstep(0., .3, next-best);
  vec4 o = uO[0]; float size = uSize.x;
  if(k==1){ o = uO[1]; size = uSize.y; }
  if(k==2){ o = uO[2]; size = uSize.z; }
  float cov = clamp(1.-opening, 0., 1.);                     // how much sheet is in front of this very pixel
  // behind water the letters waver a little (well under a third of a stroke); uncovered they are still
  vec2 wp = p + (vec2((en2.r-.5)*.036, (en2.g-.5)*.018)*size + vec2(clamp(hp*.22, -.012, .012)*size, 0.))*cov;
  vec4 T = words(wp);
  float soft1 = (words(wp+vec2(.7,.4)).r + words(wp-vec2(.7,.4)).r + words(wp+vec2(-.4,.7)).r + words(wp-vec2(-.4,.7)).r)*.25;
  float shape = mix(T.r, soft1, .5);
  float u = clamp((wp.x-(o.x-o.z*.8))/(o.z*1.6), 0., 1.);
  vec3 hue = k==0 ? vec3(1.,.62,.24) : k==1 ? vec3(1.,.76,.34) : mix(vec3(1.,.45,.22), vec3(1.,.67,.23), smoothstep(.2,.85,u));
  float flick = 1.;
  if(k==0) flick = .9 + .2*N(vec2(wp.x/(size*.9*128.), uTime*3.3/128.)).r*uCandle;

  // the lit letters' own light: pulled into soft upright streaks below and a little above, and bleeding into the sheet
  float sx = wp.x + (N(vec2(p.x/(5.*128.), p.y/(60.*128.)-uFlow.x)).g-.5)*size*.07;
  vec3 pull = texture2D(uS, vec2(sx, p.y)/uCss).rgb;
  float column = smoothstep(.32,.74, N(vec2(p.x/(3.4*128.)+.45, p.y/(110.*128.)-uFlow.x)).a*.6 + gate*.4);
  vec3 bleed = pull*(.25+1.25*column)*mix(1., flick, mine) + hue*T.b*(.22+.22*gate)*mine*flick;
  float lit = mix(.4, 1., cov);
  water = 1. - (1.-clamp(water,0.,1.))*(1.-clamp(bleed*lit,0.,1.));
  vec3 glow = clamp(hue*T.b*.42*mine,0.,1.);
  back = 1. - (1.-back)*(1.-glow);                                // and on the mist when nothing is in front

  // ---- put the sheet in front ----
  float torn = smoothstep(.6,.86, N(vec2(mix(x,p.x,opening)/(3.*128.)+.6, tau*(6./128.)-uFlow.y)).b);
  float thin = torn*(edge_*.75 + .16*smoothstep(.55,.8,en.g+tearN*.5));
  float drop = smoothstep(.76,.93, N(vec2(p.x/(1.9*128.), p.y/(15.*128.)-uFlow.x*3.)).b) * smoothstep(.42,.68, N(vec2(p.x/(30.*128.), p.y/(60.*128.)-uFlow.y)).a + edge_*.3);
  drop *= .3 + .7*clamp(edge_*1.5 + fold, 0., 1.);                // drops fly off the torn edges, few in the middle
  thin += uStack*.16*smoothstep(.55,.82, N(vec2(p.x/(5.*128.)+.33, tau*(8./128.)-uFlow.x)).r);   // the narrow screen's gap keeps falling threads in it
  float alpha = 1. - opening*(1. - thin - drop*.75);
  water += vec3(.16,.2,.27)*drop*opening;
  vec3 col = mix(back, water, clamp(alpha,0.,1.));
  float see = uHole*(1.-clamp(alpha,0.,1.))*(1.-lum(glow));

  // the letters as you see them: broken up behind the water, or bare with nothing in front
  vec3 litCol = vec3(0.), mat = vec3(0.); float cover = 0.;
  if(best < 2.6){
    float core = smoothstep(.5,.95, T.g);
    vec3 hot = mix(hue, vec3(1.,.95,.78), .7);
    litCol = mix(mix(hue, vec3(1.,.9,.66), .3), hot, core*(.45+.7*gate));
    if(k==0) litCol *= flick*(.93+.14*gate);
    else if(k==1) litCol *= (.84+.32*N(wp/(1.7*128.)+.3).g)*(.95+.1*gate);
    else litCol *= (.9+.2*N(vec2(wp.x/(9.*128.), wp.y/(34.*128.)-uFlow.z)).r)*(.95+.1*gate);
    if(k==2) litCol = mix(litCol, vec3(1.,.78,.5), .07);
    if(k==0){
      float e = max(1.1, size*.017);
      vec2 g = vec2(words(wp+vec2(e,0.)).g-words(wp-vec2(e,0.)).g, words(wp+vec2(0.,e)).g-words(wp-vec2(0.,e)).g);
      float slope = dot(g, vec2(.8,.6));
      float grain = N(wp/(2.2*128.)).r*.55 + N(wp/(9.*128.)+.3).g*.45;
      vec2 c = (p - vec2(o.x+o.z*.75, o.y+o.w*2.4))/vec2(o.z*1.5, o.w*6.);
      float candle = uCandle*exp(-dot(c,c)*.6);
      mat = mix(vec3(.9,.72,.49), vec3(1.,.82,.5), candle)*(.74+.46*grain);
      mat += vec3(1.,.74,.45)*max(0.,slope)*1.9*candle*(.6+.8*grain);
      mat *= 1.-clamp(-slope*1.2, 0., .55);
      cover = shape;
    } else if(k==1){
      float g = max(2.1, size*.027);
      vec2 cell = floor(wp/g);
      float sand = 0., tone = 0.;
      for(int j=0;j<4;j++){
        vec2 id = cell + vec2(mod(float(j),2.), floor(float(j)/2.)) - step(fract(wp/g), vec2(.5));
        vec4 h = N((id+.5)/512.*vec2(7.,11.));
        vec4 h2 = N((id.yx+.5)/512.*vec2(13.,5.) + .37);
        vec2 at = (id+.5)*g + (vec2(h.r, h.g)-.5)*g*1.1;
        float dot_ = smoothstep(g*.84, g*.4, length(wp-at))*smoothstep(.3,.75,words(at).r);
        if(dot_ > sand){ sand = dot_; tone = h2.g; }
      }
      vec3 brass = mix(vec3(.92,.72,.36), vec3(1.,.96,.78), smoothstep(.25,.75,tone));
      mat = mix(vec3(.76,.6,.3), brass, sand);
      cover = max(sand, smoothstep(.3,.75,shape)*.78);
    } else {
      vec4 pg = N(wp/(34.*128.)+.57), pf = N(vec2(wp.x*.8+wp.y*.6, (wp.y*.8-wp.x*.6)*5.)/(9.*128.));
      vec3 pig = mix(vec3(1.,.54,.31), vec3(1.,.76,.31), smoothstep(.25,.85, u+(pg.r-.5)*.9));
      pig = mix(pig, vec3(.66,.68,1.), smoothstep(.72,.95, pg.g+(wp.y-o.y)/size*.3)*.35);
      pig *= .9+.2*pf.r + .12*(pg.b-.5);
      float e = max(1., size*.01);
      pig += vec3(.5,.55,.65)*max(0., words(wp+vec2(e,e)).g - words(wp-vec2(e,e)).g)*.55*pf.g;
      mat = pig; cover = smoothstep(.04,.7,shape)*(.9+.1*pf.b);
    }
    mat = mix(mat, litCol*(.8+.35*lum(mat)), .4);                  // uncovered, the letters still burn: nothing dims them now
    // light from the dusk wraps the edges, and the plate's grain lies over them too
    mat = mix(mat, sky*1.7, (1.-smoothstep(.45,1.,T.g))*.2);
    mat += (N(gl_FragCoord.xy/397.+uFlow.x*3.).g-.5)*.09;
    // ---- bare: nothing in front, crisp, full material ----
    vec3 bare = col; float seeB = see, seeV = see;
    if(cov < .999){
      if(k==2){
        float rx = p.x+(en2.b-.5)*10.;
        float run = max(words(vec2(rx, p.y-size*.42)).g, words(vec2(rx, p.y-size*.8)).g*.7);
        float drip = smoothstep(.46,.8, N(vec2(rx/(2.6*128.), tau*(2.5/128.)-uFlow.z)).g);
        float ran = smoothstep(0.,.3,run)*smoothstep(o.y+size*.1, o.y+size*.45, p.y)*drip*.5*(1.-smoothstep(.02,.12,T.g))*mine;
        bare = mix(bare, mix(vec3(.66,.2,.13), vec3(.66,.43,.14), u), ran); seeB *= 1.-ran;
      }
      float ring = max(smoothstep(.01,.16, T.g), smoothstep(.02,.15, T.b))*(1.-smoothstep(.75,1.,shape));
      float L_ = lum(bare), cap = k==2 ? .28 : .32;
      if(L_ > cap){ float dim = mix(1., (cap + (L_-cap)*.1)/L_, ring); bare *= dim; seeB *= dim; }
      float under_ = 1. - .34*smoothstep(.02,.45, T.b)*mine;
      bare *= under_; seeB *= under_;
      bare = mix(bare, clamp(mat*1.18+.07, 0., 1.), cover); seeB *= 1.-cover;
    }
    // ---- veiled: a light standing behind moving water ----
    vec3 veiled = col;
    if(cov > .001){
      // the water in front bends the light: by the footage's own detail, so it moves as the water falls
      float lf = lum(c0);
      float up = lum(film(vec2(x, p.y-3.))), dn = lum(film(vec2(x, p.y+3.)));
      vec2 d = vec2(clamp((lum(cr)-lum(cl))*.24, -.048, .048), clamp((dn-up)*.5, -.08, .08))*size;
      d.x += (N(vec2(p.x/(3.*128.)+.21, p.y/(26.*128.)-uFlow.x*2.)).g-.5)*size*.11;
      float calmer = k==2 ? .42 : k==1 ? .6 : .85; d *= calmer;          // the brush word's strokes slant: it bears less bending
      d *= 1. - (k==2 ? .5 : .15)*uStack;
      vec2 bp = p + d;
      float run = size*(.04 + .11*smoothstep(.25,.6,lf))*calmer;             // light drawn out along the fall
      float a0 = words(bp).r, a1 = words(bp - vec2(0., run)).r, a2 = words(bp - vec2(0., run*2.2)).r, a3 = words(bp + vec2(0., run*.6)).r;
      a0 = mix(a0, words(bp).g*1.15, .4);                              // no clean edge survives the water
      float body = max(a0, max(a1*.62, max(a2*.34, a3*.5)));
      // thick water, folds and strands crossing in front take the light away; what is taken changes as they fall
      float foldn = N(vec2(p.x/(size*.085*128.)+.53, p.y/(size*.55*128.) - uTime*(330./(size*.55))/128.)).a;
      float pass = 1. - .5*smoothstep(.22,.5,lf);
      pass *= 1. - .7*smoothstep(.5,.72,foldn)*(k==2 ? .85 : k==1 ? .8 : 1.);
      float thread = N(vec2(p.x/(size*.028*128.)+.11, p.y/(size*1.6*128.) - uTime*(210./(size*1.6))/128.)).b;
      pass *= 1. - .55*smoothstep(.56,.74,thread)*(k==2 ? .9 : k==1 ? .9 : .9);          // thin dark threads cut the light into slivers
      pass *= 1. - .35*smoothstep(.12,.5,lum(near3));
      float sliver = .72 + .62*smoothstep(.3,.75, N(vec2(p.x/(2.4*128.)+.8, p.y/(34.*128.)-uFlow.x)).b);
      vec3 emit = mix(hue, vec3(1.,.93,.7), core*.55 + (k==1 ? .56 : .3))*(.3+.82*sliver)*flick;
      if(k==1) emit *= .9+.2*N(wp/(1.7*128.)+.3).g;
      pass = mix(pass, 1., (k==2 ? .5 : .05)*uStack);            // the phone's letters are small: the water takes less of them
      float torn = N(vec2(p.x/(size*.07*128.)+.67, p.y/(size*.14*128.) - uTime*(300./(size*.14))/128.)).r;
      pass *= 1. - (k==1 ? .5 : k==2 ? .3 : .35)*smoothstep(.54,.7,torn);
      float shade = smoothstep(.02,.4, max(T.b*1.3, T.g));           // the light throws the water round it into shadow
      float lamp = body*((k==1 ? .5 : k==2 ? .3 : .54) + (k==1 ? .5 : k==2 ? .7 : .46)*pass);
      veiled = mix(col*(1. - (k==1 ? .72 : .54)*shade), clamp(emit, 0., 1.), lamp); seeV *= (1. - (k==1 ? .72 : .54)*shade)*(1.-lamp);
      // warm glow in the water round it, and the pale water itself crossing in front
      vec3 warm = clamp(hue*T.b*.2*mine, 0., 1.), pale = vec3(.45,.6,.85)*smoothstep(.22,.52,lf)*(.6 - .28*uStack)*smoothstep(.02,.4,body);
      veiled = 1. - (1.-veiled)*(1. - warm);
      veiled = 1. - (1.-veiled)*(1. - pale); seeV *= (1.-lum(warm))*(1.-lum(pale));
    }
    col = mix(bare, veiled, cov); see = mix(seeB, seeV, cov);
  }

  // strings and drops off the torn edge, spray where the water strikes
  float clear_ = 1. - smoothstep(.01,.14, words(p).g)*opening;
  if(uVid > .5 && rin > 0.){
    // strings and single drops in the air just inside, falling straight
    float inw = -sdMin/rs;
    if(inw > -.3 && inw < 1.1){
      vec3 f = pk(uNear, vec2(fract(p.x/(rs*2.7) + rseed), fract((p.y - uTime*uSpeed*.95)/(rs*5.5) + rseed*.5)));
      f = max(f, .7*pk(uNear, vec2(fract(.37 - p.x/(rs*1.9)), fract((p.y - uTime*uSpeed*.8)/(rs*4.1)))));
      vec3 str = clamp(f*vec3(.8,.92,1.05)*1.25, 0., 1.)*rin*clear_*max(1.-smoothstep(-rs*.4, rs*.2, ry), .5*smoothstep(rs*.4, rs*1.1, ry))*smoothstep(-.3,0.,inw)*(1.-smoothstep(.3,1.1,inw));
      col = 1. - (1.-col)*(1. - str); see *= 1.-lum(str);
    }
    if(splashH > -.25 && splashH < 1.){
      float jag = N(vec2(splashU*1.6+.2, uTime*3./128.)).g - .5, up = splashH + jag*.22;
      vec3 f = pk(uMist, vec2(fract(splashU*1.7), .66 - .66*max(up,0.)));                  // above the clip's solid foot
      float burst = smoothstep(.42,.7, N(vec2(splashU*.17, uTime*1.5/128.)).r)*.75 + smoothstep(.5,.72, N(vec2(splashU*.5+.6, uTime*4./128.)).a)*.4;
      vec3 spray = clamp(f*vec3(.66,.8,1.), 0., 1.)*arch*clear_*mix(1.,.6,uStack)*(.1 + burst)*smoothstep(-.12,.16,up)*1.15;
      col = 1. - (1.-col)*(1. - spray); see *= clamp(1.-lum(spray), 0., 1.);
    }
  }

  // the near strands are in front of everything in the water, and catch the words' light and the torches'
  if(uVid > .5){
    vec3 lit_ = vec3(.86,.94,1.) + hue*T.b*1.6*mine;
    vec3 front = clamp(near3*lit_*.95*clear_, 0., 1.);
    col = 1. - (1.-col)*(1. - front); see *= 1.-lum(front);
  }
  {
    float bright = smoothstep(.3,.75, lum(water) + lum(near3))*matte(onPlate(p))*(1.-opening);
    float tw = exp(-sq((p.x-uTorch.x)/(ms.x*.17)))*uFire.x + exp(-sq((p.x-uTorch.z)/(ms.x*.17)))*uFire.y;
    col += vec3(.3,.145,.035)*bright*tw;
  }

  // ---- the rock, from the still: it never moves, and the lamps touch its wet faces ----
  vec2 q = onPlate(p);
  float m = matte(q);
  float g0 = torchlight(p, uTorch.xy), g1 = torchlight(p, uTorch.zw), near_ = g0 + g1;
  if(m < .999){
    vec3 rock = plate(q);
    // the flame moves, so the light moves over the relief: lit sides of bumps brighten as it leans their way
    vec2 e = 1.7/uPlate.zw;
    vec2 rel = vec2(lum(plate(q+vec2(e.x,0.)))-lum(plate(q-vec2(e.x,0.))), lum(plate(q+vec2(0.,e.y)))-lum(plate(q-vec2(0.,e.y))));
    float drift = N(vec2(p.x/(55.*128.)+uTime*.0045, p.y/(55.*128.)-uTime*.003)).r - .5;      // paintings come and go
    rock *= mix(.98, .8, uStack) + .18*min(near_,1.) + g0*(uFire.x-1.)*1.5 + g1*(uFire.y-1.)*1.5 + drift*.45;
    rock *= 1. + clamp(dot(rel, uFire.zw)*2.8*(near_+.15), -.22, .28);
    vec3 lit = vec3(0.);
    vec4 q0 = uO[0], q1 = uO[1], q2 = uO[2];
    vec3 amber = vec3(1.,.55,.17), gold = vec3(1.,.73,.27), red = vec3(.95,.24,.1);
    lit += amber*exp(-dot((p-q0.xy)/(uSize.x*3.6),(p-q0.xy)/(uSize.x*3.6)))*.8*uCandle;
    lit += gold*exp(-dot((p-q1.xy)/(uSize.y*3.6),(p-q1.xy)/(uSize.y*3.6)))*.8;
    lit += red*exp(-dot((p-q2.xy)/(uSize.z*1.8),(p-q2.xy)/(uSize.z*1.8)))*.5;
    rock += lit*(rock*2.2 + sq(lum(rock))*3.);
    col = mix(rock, col, m); see *= m;
  }
  col += vec3(.11,.052,.012)*(g0*uFire.x+g1*uFire.y)*.7*smoothstep(.0,1.,m);      // and warms the nearest water (everywhere, or the matte's steps show)
  // the landing: mist boiling low along the floor, spray thrown on the boulders, wet rock shining at the edge
  if(uVid > .5){
    float mx = (p.x-mo.x)/ms.x, lie = N(vec2(p.x/(95.*128.)+.43, .71)).g - .5;         // where this stretch of rock stands
    float burst = smoothstep(.36,.68, N(vec2(p.x/(75.*128.)+.6, uTime/(1.4*128.))).r), still_ = smoothstep(.34,.6, N(vec2(p.x/(130.*128.)+.19, uTime/(5.*128.))).b);
    float tall_ = .5 + .28*burst*(.4 + still_);                                   // never as high as the lowest word
    float base = mo.y+ms.y + .03*H + lie*.07*H - .02*H*sq(mx*2.-1.);
    vec2 mt = vec2(mx, 1. - (base - p.y)/(.2*H*tall_) + (N(vec2(p.x/(40.*128.)+uTime*.01, .3)).g-.5)*.22);
    if(mt.y > 0. && mt.y < 1. && mt.x > -.08 && mt.x < 1.08){
      vec3 mist = max(pk(uMist, vec2(fract(mt.x), mt.y)), .7*pk(uMist, vec2(fract(.47 - mt.x*1.6), mt.y*1.15 - .12)));
      float side = smoothstep(-.08,.04,mt.x)*(1.-smoothstep(.96,1.08,mt.x));
      vec3 haze = clamp(mist*vec3(.62,.74,.92), 0., 1.)*side*mix(.42, .85, m)*(1.-.92*opening)*clamp(1.+under*.7, .35, 1.7)
            *(.3 + .6*still_ + .75*burst)*(.25+.75*smoothstep(.2,.56, N(vec2(p.x/(58.*128.)+.34, uTime/(3.*128.))).g))*smoothstep(0.,.35,mt.y)*(1.-smoothstep(.48,.86,mt.y));
      col = 1. - (1.-col)*(1. - haze); see *= clamp(1.-lum(haze), 0., 1.);
    }
    if(m < .9){
      float wet = max(matte(q - vec2(0., .022)), max(matte(q - vec2(.012, 0.)), matte(q + vec2(.012, 0.))))*(1.-m);
      if(wet > .05){
        float glit = smoothstep(.55,.85, N(vec2(p.x/(3.*128.)+uTime*.02, p.y/(3.*128.)-uTime*.11)).r);
        col += vec3(.22,.3,.42)*wet*glit*smoothstep(.04,.2,lum(col))*.8*smoothstep(.55,.8,v);
      }
    }
  }
  // the plate's own edges, then the chamber above and the page below
  float end = (q.x+uExt)/(1.+2.*uExt), edge = smoothstep(0., .08, end)*(1.-smoothstep(.92, 1., end))*smoothstep(0., .03, p.x/W)*(1.-smoothstep(.97, 1., p.x/W));
  float inside = edge*smoothstep(0., mix(.11,.035,uStack), v)*(1.-smoothstep(.87, .995, v));
  col = mix(BG, col, inside); see *= inside;
  // ---- the two torches: filmed flame added as light, a little halo, a few embers ----
  for(int i=0;i<2;i++){
    vec2 b = uTorch.xy; float I = uFire.x;
    if(i==1){ b = uTorch.zw; I = uFire.y; }
    vec2 d = p - b;
    if(abs(d.x) > uFh*1.3 || abs(d.y + uFh*.6) > uFh*1.8) continue;
    vec2 uv = vec2(d.x/(uFh*180./440.) + .5, d.y/uFh + .87);
    if(uVid > .5 && uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.){
      vec3 f = pk(uFlame, vec2((uv.x+float(i))*.5, uv.y));
      vec3 fire = max(f*.86 - .008, 0.);
      col = 1. - (1.-col)*(1.-fire); see *= clamp(1.-lum(fire), 0., 1.);
    }
    vec2 hd = vec2(d.x, d.y + uFh*.36)/(uFh*.5);
    col += vec3(.13,.055,.012)*exp(-dot(hd,hd))*I;
    for(int j=0;j<3;j++){
      float ph = fract(uTime*(.19+.05*float(j)) + float(j)*.37 + float(i)*.53);
      vec2 at = vec2(sin(ph*9. + float(j)*2.1 + float(i))*uFh*.16*ph, -uFh*(.5 + ph*1.05));
      col += vec3(1.,.52,.14)*exp(-dot(d-at,d-at)/2.4)*(1.-ph)*smoothstep(0.,.15,ph)*uMove*.75;
    }
  }
  col += (N(gl_FragCoord.xy/512.+uFlow.x).a-.5)*(3./255.);
  gl_FragColor = vec4(col, 1. - clamp(see, 0., 1.));
}
`;

function shader(type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}
function texture(unit, wrap, filter) {
  const t_ = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t_);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  return t_;
}
// smooth tiling value noise, four independent channels: 128 features across 512 texels
function noiseData() {
  const n = 512, g = 128, data = new Uint8Array(n * n * 4), lat = new Float32Array(g * g);
  for (let c = 0; c < 4; c++) {
    for (let i = 0; i < g * g; i++) lat[i] = rnd();
    for (let y = 0; y < n; y++) {
      const fy = y / 4, y0 = fy | 0, ty = (fy - y0) * (fy - y0) * (3 - 2 * (fy - y0)), r0 = y0 * g, r1 = ((y0 + 1) % g) * g;
      for (let x = 0; x < n; x++) {
        const fx = x / 4, x0 = fx | 0, tx = (fx - x0) * (fx - x0) * (3 - 2 * (fx - x0)), x1 = (x0 + 1) % g;
        const a = lat[r0 + x0] + (lat[r0 + x1] - lat[r0 + x0]) * tx, b = lat[r1 + x0] + (lat[r1 + x1] - lat[r1 + x0]) * tx;
        data[(y * n + x) * 4 + c] = (a + (b - a) * ty) * 255;
      }
    }
  }
  return data;
}
// each word once, into one picture: red = the sharp letters, green = softened (for edges and refraction), blue = a wide glow
let letters = [];                                          // where each letter is, for the contrast check
const smear = document.createElement("canvas"), art = document.createElement("canvas"), stamp = document.createElement("canvas");
function paintWords() {
  textScale = Math.min(devicePixelRatio || 1, 2, 4096 / Math.max(W, H));
  const s = textScale;
  art.width = Math.round(W * s); art.height = Math.round(H * s);
  const c = art.getContext("2d");
  c.fillStyle = "#000"; c.fillRect(0, 0, art.width, art.height); c.globalCompositeOperation = "lighter";
  letters = [];
  WORDS.forEach((w, i) => {
    const o = L[i], px = o.s * s, pad = Math.ceil(px * .45);
    stamp.width = Math.ceil(o.wide * s + pad * 2); stamp.height = Math.ceil(px * 1.5 + pad * 2);
    const k = stamp.getContext("2d");
    k.font = fontOf(w, px); k.fillStyle = "#fff"; k.textBaseline = "alphabetic";
    const m = k.measureText(w.text), base = stamp.height / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    let x = pad; for (const ch of w.text) {
      const cw = k.measureText(ch).width;
      letters.push({ word: i, ch, x: o.cx - stamp.width / s / 2 + x / s, y: o.cy - (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / s / 2, w: cw / s, h: (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / s });
      k.fillText(ch, x, base); x += cw + w.track * px;
    }
    if (i === 2) bristles(k, stamp.width, stamp.height, px);
    const left = o.cx * s - stamp.width / 2, topY = o.cy * s - stamp.height / 2, away = art.width + stamp.width + 50;
    for (const [color, blur] of [["#f00", 0], ["#0f0", px * .07], ["#00f", px * .5]]) {
      c.shadowColor = color; c.shadowBlur = blur; c.shadowOffsetX = away;
      c.drawImage(stamp, left - away, topY);
    }
  });
  c.shadowColor = "transparent"; c.globalCompositeOperation = "source-over";
  const q = Math.min(.5, 1600 / W), d = smear.getContext("2d");
  smear.width = Math.round(W * q); smear.height = Math.round(H * q);
  d.fillStyle = "#000"; d.fillRect(0, 0, smear.width, smear.height); d.globalCompositeOperation = "lighter";
  WORDS.forEach((w, i) => {
    const o = L[i], mine = letters.filter(l => l.word === i);
    d.font = fontOf(w, o.s * q); d.textBaseline = "alphabetic";
    if (i === 2) { const g = d.createLinearGradient((o.cx - o.wide / 2) * q, 0, (o.cx + o.wide / 2) * q, 0); g.addColorStop(.15, "#ff6b33"); g.addColorStop(.85, "#ffad3d"); d.fillStyle = g; }
    else d.fillStyle = i === 0 ? "#ff9e3d" : "#ffc257";
    for (let n = -5; n <= 34; n++) {
      const off = n / 30;                                   // in letter sizes: a little above, a long way below
      d.globalAlpha = .075 * (n < 0 ? Math.exp(off * 14) : Math.exp(-off * 2.3));
      for (const l of mine) d.fillText(l.ch, l.x * q, (l.y + l.h + off * o.s) * q);
    }
    d.globalAlpha = 1;
  });
  gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tex.s);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, smear);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
}
// dry-brush: thin gaps dragged along the stroke, heavier towards where the brush lifts
function bristles(k, w, h, px) {
  const r = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(31);
  k.save(); k.globalCompositeOperation = "destination-out"; k.strokeStyle = "#000"; k.lineCap = "round";
  for (let i = 0; i < 520; i++) {
    const x = r() * w, y = r() * h, len = px * (.08 + r() * .34), lift = .3 + .7 * (x / w);
    k.globalAlpha = .25 + r() * .65 * lift; k.lineWidth = Math.max(.6, px * (.003 + r() * r() * .011));
    k.beginPath(); k.moveTo(x, y); k.quadraticCurveTo(x + len * .5, y - len * .16, x + len, y - len * (.34 + r() * .2)); k.stroke();
  }
  k.restore();
}

function initGL() {
  gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl || gl.isContextLost()) { gl = null; return false; }
  const high = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision > 0;
  prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, `precision ${high ? "highp" : "mediump"} float;\n` + FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, "a"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  U = {};
  for (const n of ["uSh[0]", "uHt", "uRes", "uCss", "uPx", "uSpeed", "uCandle", "uShiver", "uTime", "uVid", "uScroll", "uHave", "uStack", "uBk", "uN", "uT", "uH", "uP", "uV", "uB", "uS", "uFar", "uNear", "uMist", "uFlame", "uTorch", "uFire", "uFh", "uMove", "uExt", "uHole", "uO[0]", "uFlow", "uPlate", "uCrop", "uMouth", "uSize"]) U[n.replace("[0]", "")] = gl.getUniformLocation(prog, n);
  tex = {};
  ["n", "t", "h", "p", "f", "v", "b", "s"].forEach((k, i) => tex[k] = texture(i, k === "n" ? gl.REPEAT : gl.CLAMP_TO_EDGE, gl.LINEAR));
  shown = ""; live = false; fresh = true;
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.n);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, noiseData());
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.h);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, HN, 4, 0, gl.RGBA, gl.UNSIGNED_BYTE, hist);
  ["uN", "uT", "uH", "uP", "", "uV", "uB", "uS"].forEach((n, i) => { if (n) gl.uniform1i(U[n], i); });
  return true;
}

function put(unit, key, source) {
  gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex[key]);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
}
function upload() {                                       // the stills for the plate in use
  if (!gl || !P || gl.isContextLost()) return;
  const s = plates(P.name);
  if (!s.ready || shown === P.name) return;
  put(3, "p", s.plate); if (videoFor !== P.name || !live) put(5, "v", s.poster);        // the poster stands in until the film runs, or for good
  put(6, "b", s.back);
  shown = P.name;
  place();
}

function resize() {
  layout();
  if (!gl || !L) return;
  const dpr = Math.min(devicePixelRatio || 1, 1.5) * scale;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  gl.viewport(0, 0, cv.width, cv.height);
  paintWords();
  plates(P.name); upload(); behind();
  if (videoFor && videoFor !== P.name) footage();
  gl.uniform2f(U.uRes, cv.width, cv.height); gl.uniform2f(U.uCss, W, H); gl.uniform1f(U.uPx, W / cv.width);
  gl.uniform3f(U.uSize, L[0].s, L[1].s, L[2].s);
  gl.uniform4f(U.uPlate, P.x, P.y, P.w, P.h);
  gl.uniform4fv(U.uCrop, P.m.crop); gl.uniform4fv(U.uMouth, P.m.mouth);
  uO.forEach((_, i) => { const o = L[i >> 2]; uO[i] = [o.cx, o.cy, o.hw, o.hh][i & 3]; });
  gl.uniform4fv(U.uO, uO);
  shapes();
  place();
  gl.uniform1f(U.uStack, P.name === "tall" ? 1 : 0);
  const tc = P.m.torch;
  gl.uniform4f(U.uTorch, P.x + tc[0] * P.w, tc[1] * H, P.x + tc[2] * P.w, tc[3] * H);
  gl.uniform1f(U.uFh, P.m.flame * H);
  const [fw, fh] = P.m.pack;
  for (const [u, r] of [["uFar", "far"], ["uNear", "near"], ["uFlame", "fire"], ["uMist", "mist"]]) {
    const [x, y, w, h] = P.m[r]; gl.uniform4f(U[u], x / fw, y / fh, w / fw, h / fh);
  } gl.uniform1f(U.uExt, P.m.ext);
  gl.uniform1f(U.uSpeed, H * .94);
}
function place() {
  if (!gl || !P) return;
  const mx = P.x + P.m.mouth[0] * P.w, my = P.m.mouth[2] * H, mw = (P.m.mouth[1] - P.m.mouth[0]) * P.w, mh = (P.m.mouth[3] - P.m.mouth[2]) * H;
  const far = plates(P.name).back, ba = far.naturalWidth ? far.naturalWidth / far.naturalHeight : 16 / 9;
  const bw = Math.max(mw, mh * ba), bh = bw / ba;           // the view beyond covers the mouth
  gl.uniform4f(U.uBk, mx + (mw - bw) / 2, my + (mh - bh) / 2, bw, bh);
}
const uO = new Float32Array(12);
// how far each word's parting may reach: not over a neighbour's letters, and on a phone not down onto the next word
const seeds = [.31, .66, .12], asked = [0, 0, 0], uSh = new Float32Array(12);
function shapes() {
  if (!gl || !L) return;
  L.forEach((o, i) => {
    const stacked = P.name === "tall", half = o.wide / 2;
    let reach = [half + o.s * (stacked ? .5 : .8), half + o.s * (stacked ? .5 : .8)];
    if (!stacked) L.forEach((n, j) => {
      if (j === i) return;
      const gap = Math.abs(n.cx - o.cx) - half - n.wide / 2, side = n.cx < o.cx ? 0 : 1;
      reach[side] = Math.min(reach[side], half + Math.max(o.s * .08, gap * .45));
    });
    const wallL = Math.max(0, P.x + P.m.mouth[0] * P.w), wallR = Math.min(W, P.x + P.m.mouth[1] * P.w), least = half + o.s * .06;
    reach = [Math.max(least, Math.min(reach[0], o.cx - wallL - o.s * .35)), Math.max(least, Math.min(reach[1], wallR - o.cx - o.s * .35))];
    const tail = stacked && i < 2 ? Math.min(o.s * 2.7, L[i + 1].cy - o.cy - L[i + 1].s * .5 - o.s * .7) : H - o.cy;      // to the floor
    uSh.set([reach[0], reach[1], Math.max(o.s * .5, tail), seeds[i]], i * 4);
  });
  gl.uniform4fv(U.uSh, uSh);
  // stacked words: an arch stops short of the word above
  gl.uniform3fv(U.uHt, L.map((o, i) => P.name === "tall" && i ? Math.max(o.s * .62, o.cy - L[i - 1].cy - L[i - 1].s * .55 - o.s * .1) : 1e4));
}

// history: column 0 is now, each column one sixtieth of a second further back
function record() {
  for (let row = 0; row < 4; row++) {
    const a = row * HN * 4;
    hist.copyWithin(a + 4, a, a + (HN - 1) * 4);
    hist[a] = Math.round(Math.max(0, Math.min(1, open[row] / (row < 3 ? 1.15 : 1))) * 255);
  }
  const a = 3 * HN * 4, x = Math.round(Math.max(0, Math.min(1, ptr.sx / W)) * 65535);
  hist[a + 1] = x >> 8; hist[a + 2] = x & 255; hist[a + 3] = Math.round(Math.max(0, Math.min(1, ptr.sy / H)) * 255);
}
function step(dt) {
  if (intro >= 0) { intro += dt; if (intro > lull + 3) stopIntro(); }
  for (let k = 0; k < 4; k++) {
    const to = k < 3 ? aim(k) : ptr.on && hover < 0 ? 1 : 0;
    const w = k === 3 ? (to > open[k] ? 14 : 5) : to > open[k] ? 7.6 : 4.7;                  // critically damped: about 0.6 s to part, 1 s to close
    if (k < 3) { if (to && !asked[k] && open[k] < .25) { seeds[k] = Math.random(); shapes(); } asked[k] = to; }     // never the same parting twice
    vel[k] += (w * w * (to - open[k]) - 2 * w * (k < 3 && to > open[k] ? .74 : 1) * vel[k]) * dt;       // opening overshoots a little
    open[k] += vel[k] * dt;
  }
  const f = 1 - Math.exp(-dt * 14);
  ptr.sx += (ptr.x - ptr.sx) * f * .6; ptr.sy += (ptr.y - ptr.sy) * f;
}
function settle() {                                       // the still frame: the sheet whole, parted only at the word in use
  for (let row = 0; row < 4; row++) for (let i = 0; i < HN; i++) hist.set(row < 3 && aim(row) === 1 ? [222, 0, 0, 255] : [0, 0, 0, 0], (row * HN + i) * 4);
}

let drawnAt = -1, uploads = 0;
function draw() {
  if (parked || !gl || !L || gl.isContextLost()) return;
  const calm = still(), time = calm ? 7.3 : t;
  if (calm) settle();
  const clip = !calm && video && videoFor === shown;
  if (clip && video.readyState >= 2 && (fresh || !video.requestVideoFrameCallback && video.currentTime !== drawnAt)) {
    put(5, "v", video); fresh = false; live = true; drawnAt = video.currentTime; uploads++;
  }
  gl.uniform1f(U.uHave, shown && shown === P.name ? 1 : 0);
  gl.uniform1f(U.uVid, shown && shown === P.name ? 1 : 0);
  gl.uniform1f(U.uScroll, !calm && (refused || saving()) ? 1 : 0);
  gl.uniform1f(U.uTime, time % 1000);
  gl.uniform1f(U.uHole, holed === P.name ? 1 : 0);
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.h);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, HN, 4, gl.RGBA, gl.UNSIGNED_BYTE, hist);
  for (let i = 0; i < 4; i++) flow[i] = (time * SPEEDS[i] / 128) % 1;
  gl.uniform4fv(U.uFlow, flow);
  gl.uniform1f(U.uCandle, .9 + .07 * Math.sin(time * 5.3) * Math.sin(time * 1.7) + .05 * Math.sin(time * 11.9 + Math.sin(time * 3.1)));
  // torchlight: slow and uneven, nothing quicker than about one and a half swings a second
  const w = (a, b) => calm ? 0 : Math.sin(time * a + b);
  gl.uniform4f(U.uFire, 1 + .09 * w(2.3, 0) + .06 * w(5.1, 1.7) + .035 * w(9.1, .4), 1 + .09 * w(2.0, 2.6) + .06 * w(4.6, .2) + .035 * w(8.3, 3.1),
    .6 * w(1.9, 0) + .4 * w(6.3, 2), .6 * w(2.9, 1) + .4 * w(7.7, 0));
  gl.uniform1f(U.uMove, calm ? 0 : 1);
  gl.uniform1f(U.uShiver, (time * 31) % (Math.PI * 20));
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (shown === P.name) box.classList.remove("dark");
}
function frame(now) {
  raf = 0;
  if (!running()) return;
  const dt = last ? Math.min(.05, Math.max(0, (now - last) / 1000)) : 1 / 60;
  // if frames keep coming late, draw fewer pixels
  if (adapting && last && now - last < 250) {
    slow += now - last;
    if (++frames === 90) {
      const mean = slow / frames; slow = frames = 0;
      if (before && mean > before * .9) { scale /= .8; adapting = false; resize(); }
      else if (mean > 23 && scale > .55) { before = mean; scale *= .8; resize(); }
      else before = 0;
    }
  }
  last = now; t += dt; acc += dt;
  while (acc >= 1 / 60) { step(1 / 60); record(); acc -= 1 / 60; }
  draw();
  raf = requestAnimationFrame(frame);
}
const running = () => !parked && gl && seen && !document.hidden && !still();
function wake() { play(); if (!raf && running()) { last = 0; raf = requestAnimationFrame(frame); } }

function fallback(on) { box.classList.toggle("no-gl", on); if (on) { drop(); box.classList.remove("dark"); } }
function start() {
  try { fallback(!initGL()); } catch (e) { console.warn("falls:", e.message); gl = null; fallback(true); }
  resize(); footage();
  if (still()) draw(); else wake();
}
cv.addEventListener("webglcontextlost", e => { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; fallback(true); layout(); });
cv.addEventListener("webglcontextrestored", start);

new ResizeObserver(() => {
  if (box.clientWidth === W && box.clientHeight === H) return;
  resize(); if (still()) draw();
}).observe(box);
new IntersectionObserver(es => {
  const e = es[es.length - 1];
  seen = e.intersectionRatio > 0;                        // a section merely touching the fold counts as "intersecting"
  if (seen && !introDone && intro < 0 && e.intersectionRatio >= .55 && !still()) intro = 0;
  if (seen) { wake(); if (still()) draw(); } else rest();
}, { threshold: [0, .01, .55, .8] }).observe(box);
new IntersectionObserver(es => { near = es[es.length - 1].isIntersecting; if (near) footage(); }, { rootMargin: "600px 0px" }).observe(box);
document.addEventListener("visibilitychange", () => { if (document.hidden) rest(); else wake(); });
const motion = () => { cancelAnimationFrame(raf); raf = 0; stopIntro(); hist.fill(0); open.fill(0); vel.fill(0); if (still()) { rest(); draw(); } else { footage(); wake(); } };
addEventListener("motion-toggle", motion);
reduce.addEventListener("change", motion);

// fonts arrive on their own time: measure and paint again when they do
const fonts = () => Promise.all(WORDS.map(w => document.fonts.load(fontOf(w, 100), w.text))).catch(() => {});
let had = "";
const refont = () => { const now = WORDS.map(w => emWidth(w).toFixed(3)).join(); if (now !== had) { had = now; resize(); if (still()) draw(); } };
document.fonts.addEventListener("loadingdone", refont);
addEventListener("load", () => fonts().then(refont));
fonts().then(refont);

// the poem has been heard once its last line stands
const poem = document.querySelector(".breath.three");
if (poem && root.classList.contains("first")) poem.addEventListener("animationend", () => {
  root.classList.remove("first"); try { localStorage.setItem("ac-poem", "1"); } catch {}
}, { once: true });
box.classList.add("dark");                                // the cave comes out of the dark when its picture is ready

// what a room behind the water needs from here
window.__falls = {
  pause() { parked = true; cancelAnimationFrame(raf); raf = 0; rest(); },
  resume() { parked = false; resize(); draw(); wake(); },
  close() { opened = touched = -1; hover = focus = -1; sync(); },
  opened: () => opened,
  openness: k => readable() ? 1 : open[k],
  plain: () => box.classList.contains("no-gl"),           // no water to walk through
  // the parted water round a word, in the section's px: its middle, width, letter size, and how far down it stays open
  gap: k => L ? { x: L[k].cx, y: L[k].cy, w: L[k].hw * 2, s: L[k].s, tail: uSh[k * 4 + 2] || H - L[k].cy } : null,
  plate: () => P ? { name: P.name, x: P.x, w: P.w } : null,
};
if (window.__FALLS_TEST) {                                // only the test scripts set this, before the page's own scripts
  window.__fallsMedia = () => ({ plate: shown, video: video && videoFor, time: video && video.currentTime, paused: !video || video.paused, live, refused, uploads });
  window.__fallsTest = {
    state: () => ({ P: { x: P.x, w: P.w, h: P.h, name: P.name }, L: L.map(o => ({ s: o.s, cx: o.cx, cy: o.cy, hw: o.hw, wide: o.wide })), open: open.slice() }),
    atlas: () => ({ url: art.toDataURL(), scale: textScale, boxes: letters }),
    seed: v => { seeds.fill(v); shapes(); },
    hold: sec => { held = true; video.pause(); video.currentTime = sec; },
  };
}
start();
fromHash();
addEventListener("load", () => { if (opened >= 0) topics[opened].scrollIntoView({ block: "start", behavior: "instant" }); });
} catch (e) { console.warn("falls:", e.message); fail(); }
})();
