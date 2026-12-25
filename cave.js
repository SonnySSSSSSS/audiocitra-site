// The rooms behind the blog's falls: a fire and a drawn circle (Philosophy), a plate of sand you can sound (Science), a
// painted wall (Art). Picking a word flies the camera under it, through the parted water, into its room, in one move.
// Each topic stays an ordinary section in the page source; this file lifts it into its room, so without it (or without
// the falls) the posts read as before.
(() => {
"use strict";
const root = document.documentElement;
try {
const IDS = ["philosophy", "science", "art"];
const F = window.__falls, box = document.querySelector(".falls"), secs = IDS.map(id => document.getElementById(id));
if (!F || !F.pause || !F.plate || !box || secs.some(s => !s) || !root.classList.contains("falls-on")) return;
const cave = box.parentElement, verse = cave.querySelector(".verse"), words = [...box.querySelectorAll("button")], fcv = box.querySelector("canvas");
const reduce = matchMedia("(prefers-reduced-motion: reduce)"), tall = matchMedia("(max-width:760px),(max-aspect-ratio:1/1)");
const forced = matchMedia("(forced-colors: active)");
const still = () => reduce.matches || forced.matches || root.classList.contains("still");
const saving = () => !!(navigator.connection && navigator.connection.saveData);
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const el = (tag, cls, attrs = {}) => { const e = document.createElement(tag); if (cls) e.className = cls; for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };

// ---- one record per picture, everything in the picture's own px (night/page/glow.py reads this block, so it stays JSON) ----
// edge: where the things begin (the words stay left of it); right: what must not leave at the right; mid: the height kept
// central; foot: what stays above the fold; span: the height that must stay in view on a very wide screen
const PICS = /*PICS*/{
"philosophy": {
  "wide": {"w": 1672, "h": 941, "edge": 637, "right": 1435, "mid": 600, "foot": 890, "span": 800,
    "back": [1490, 60, 1615, 240], "fire": [915, 300, 1255, 475], "fall": [1490, 60, 1615, 240],
    "circle": {"c": [1035, 690], "l": 637, "r": 1435, "t": 496, "b": 885},
    "patches": [{"name": "left hand", "box": [885, 74, 950, 150]}, {"name": "right hand", "box": [970, 50, 1027, 119]},
      {"name": "small arcs", "box": [742, 150, 862, 212]}, {"name": "wide arcs", "box": [1085, 75, 1262, 212]}]},
  "tall": {"w": 1122, "h": 1300, "back": [990, 200, 1120, 400], "fire": [366, 440, 740, 640], "fall": [990, 200, 1120, 400],
    "circle": {"c": [503, 872], "l": 75, "r": 931, "t": 662, "b": 1082},
    "patches": [{"name": "left hand", "box": [336, 208, 408, 292]}, {"name": "right hand", "box": [425, 186, 490, 260]},
      {"name": "small arcs", "box": [186, 294, 312, 352]}, {"name": "wide arcs", "box": [564, 210, 740, 352]}]}
},
"science": {
  "wide": {"w": 1672, "h": 941, "edge": 598, "right": 1580, "mid": 505, "foot": 888, "span": 752, "grains": 46000,
    "plate": [[752, 411], [1160, 338], [1418, 550], [920, 661]],
    "back": [1540, 0, 1672, 310], "lamp": [1330, 130, 1480, 470], "fall": [1540, 0, 1672, 310]},
  "tall": {"w": 1122, "h": 1300, "grains": 20000, "plate": [[102, 567], [668, 466], [1023, 757], [333, 914]],
    "back": null, "lamp": [962, 372, 1060, 472], "fall": null}
},
"art": {
  "wide": {"w": 1672, "h": 941, "edge": 600, "right": 1660, "mid": 400, "foot": 720, "span": 800,
    "back": [600, 385, 670, 545], "lamp": [1070, 610, 1150, 716], "fall": [600, 385, 670, 545],
    "patches": [{"name": "drummer", "box": [895, 415, 1060, 590], "key": 1, "voice": "drum", "rings": [1018, 492, 55, 138, 1010, 368, 1132, 505]},
      {"name": "flute player", "box": [1330, 385, 1520, 605], "key": 1, "voice": "flute", "rings": [1338, 456, 35, 108, 1295, 358, 1412, 470]},
      {"name": "bison", "box": [1090, 75, 1310, 215], "key": 1, "voice": "note0"}, {"name": "red horse", "box": [930, 225, 1135, 380], "key": 1, "voice": "note1"},
      {"name": "big horse", "box": [1275, 185, 1585, 358], "key": 1, "voice": "note2"}, {"name": "spiral", "box": [1330, 2, 1465, 150], "key": 1, "voice": "note3"},
      {"name": "dancers", "box": [1145, 355, 1280, 515], "voice": "note4"}, {"name": "far dancers", "box": [830, 290, 920, 420], "voice": "note5"},
      {"name": "deer", "box": [775, 190, 880, 308], "voice": "note4"}, {"name": "upper deer", "box": [920, 145, 1052, 268], "voice": "note2"},
      {"name": "small deer", "box": [710, 230, 782, 308], "voice": "note5"}, {"name": "low spiral", "box": [1558, 428, 1650, 530], "voice": "note0"},
      {"name": "hands", "box": [1475, 30, 1645, 215], "voice": "note1"}, {"name": "dots", "box": [820, 10, 1145, 170], "voice": "note3"}]},
  "tall": {"w": 1122, "h": 1300, "back": [0, 540, 128, 735], "lamp": [474, 776, 586, 900], "fall": [0, 545, 72, 725],
    "patches": [{"name": "drummer", "box": [302, 578, 477, 763], "key": 1, "voice": "drum", "rings": [432, 659, 58, 146, 424, 528, 553, 673]},
      {"name": "flute player", "box": [763, 546, 965, 779], "key": 1, "voice": "flute", "rings": [772, 621, 37, 114, 726, 517, 850, 636]},
      {"name": "bison", "box": [509, 217, 742, 366], "key": 1, "voice": "note0"}, {"name": "red horse", "box": [339, 376, 556, 541], "key": 1, "voice": "note1"},
      {"name": "big horse", "box": [705, 334, 1034, 517], "key": 1, "voice": "note2"}, {"name": "spiral", "box": [763, 140, 906, 297], "key": 1, "voice": "note3"},
      {"name": "dancers", "box": [567, 514, 710, 684], "voice": "note4"}, {"name": "far dancers", "box": [233, 445, 329, 583], "voice": "note5"},
      {"name": "deer", "box": [175, 339, 286, 464], "voice": "note4"}, {"name": "upper deer", "box": [329, 292, 469, 422], "voice": "note2"},
      {"name": "small deer", "box": [106, 382, 182, 464], "voice": "note5"}, {"name": "low spiral", "box": [1005, 591, 1102, 700], "voice": "note0"},
      {"name": "hands", "box": [917, 170, 1097, 366], "voice": "note1"}, {"name": "dots", "box": [223, 148, 567, 318], "voice": "note3"}]}
}
}/*END*/;

// ---- the camera, one entry per film frame until it has passed the water: x, y, z (metres; x right, y into the rock,
// z up, the sheet at y = 0), yaw, pitch (degrees), focal length as a part of the first frame's (from night/page/shot.json) ----
const PATH = {
  philosophy: [0,-9.86,2.95,90.22,0,1,-0.009,-9.783,2.95,90.24,0,1,-0.023,-9.673,2.95,90.28,0,1,-0.044,-9.524,2.95,90.34,0,1,-0.069,-9.332,2.95,90.41,0,1,-0.102,-9.096,2.949,90.51,0,1,-0.14,-8.818,2.949,90.63,0,1,-0.184,-8.501,2.948,90.77,0,1,-0.235,-8.147,2.947,90.93,0,1,-0.291,-7.762,2.947,91.14,0,1,-0.352,-7.355,2.947,91.39,0,1,-0.418,-6.931,2.947,91.7,0,1,-0.491,-6.495,2.944,92.05,0,1,-0.57,-6.05,2.939,92.46,0,1,-0.655,-5.601,2.93,92.91,0,1,-0.748,-5.151,2.915,93.43,-0.01,1,-0.849,-4.702,2.895,94.01,-0.02,1,-0.958,-4.254,2.868,94.67,-0.03,1,-1.076,-3.807,2.832,95.45,-0.01,1,-1.2,-3.363,2.788,96.34,-0.02,1,-1.332,-2.922,2.734,97.4,-0.02,1,-1.469,-2.486,2.668,98.66,-0.02,1,-1.611,-2.056,2.592,100.18,-0.02,1,-1.757,-1.631,2.507,101.98,0,1,-1.907,-1.213,2.412,104.12,-0.01,1,-2.061,-0.806,2.303,106.67,0.05,1,-2.214,-0.41,2.181,109.61,0.11,1,-2.368,-0.025,2.052,112.89,0.19,1,-2.525,0.351,1.919,116.47,0.29,1,-2.685,0.723,1.782,120.35,0.55,0.99995,-2.865,1.092,1.638,124.82,0.96,0.99992,-3.08,1.455,1.495,130.25,1.29,0.99995,-3.321,1.804,1.359,136.34,1.59,0.99992,-3.576,2.135,1.232,142.73,1.68,0.99977],
  science: [0,-9.86,2.95,89.65,0,1,0.008,-9.782,2.95,89.63,0,1,0.019,-9.67,2.95,89.6,0,1,0.034,-9.517,2.95,89.55,0,1,0.053,-9.322,2.951,89.49,0,1,0.076,-9.084,2.952,89.41,0,1,0.104,-8.802,2.953,89.31,0,1,0.135,-8.48,2.954,89.19,0,1,0.171,-8.122,2.955,89.05,0,1,0.209,-7.733,2.955,88.9,0,1,0.25,-7.32,2.954,88.75,0,1,0.293,-6.891,2.95,88.61,0,1,0.338,-6.453,2.943,88.48,-0.01,1,0.384,-6.009,2.932,88.36,-0.03,1,0.43,-5.563,2.915,88.27,-0.05,1,0.477,-5.117,2.893,88.2,-0.1,1,0.526,-4.672,2.863,88.15,-0.19,1,0.574,-4.229,2.824,88.13,-0.33,1,0.624,-3.789,2.775,88.13,-0.54,1,0.674,-3.353,2.716,88.16,-0.84,1,0.724,-2.921,2.649,88.22,-1.24,1,0.772,-2.493,2.574,88.29,-1.73,1,0.818,-2.068,2.494,88.39,-2.32,1,0.86,-1.645,2.411,88.5,-2.99,1,0.898,-1.226,2.328,88.62,-3.72,1,0.93,-0.807,2.245,88.75,-4.5,1.0011,0.954,-0.39,2.167,88.89,-5.31,1.0035,0.971,0.029,2.095,89.03,-6.16,1.0074,0.978,0.448,2.033,89.17,-7.02,1.0125],
  art: [0,-9.86,2.95,89.43,0,1,0.012,-9.783,2.95,89.41,0,1,0.031,-9.673,2.95,89.36,0,1,0.057,-9.524,2.95,89.3,0,1,0.092,-9.332,2.95,89.21,0,1,0.135,-9.096,2.95,89.1,0,1,0.185,-8.819,2.95,88.96,0,1,0.243,-8.502,2.95,88.8,0,1,0.309,-8.15,2.95,88.6,0,1,0.381,-7.766,2.95,88.36,0,1,0.461,-7.36,2.949,88.08,0,1,0.549,-6.938,2.949,87.73,0,1,0.644,-6.503,2.947,87.33,0,1,0.747,-6.06,2.942,86.86,0,1,0.86,-5.613,2.933,86.33,0,1,0.983,-5.164,2.92,85.71,-0.01,1,1.115,-4.716,2.901,85.01,-0.02,1,1.257,-4.268,2.875,84.21,-0.02,1,1.409,-3.822,2.843,83.31,-0.01,1,1.569,-3.379,2.801,82.28,-0.01,1,1.738,-2.939,2.75,81.11,-0.01,1,1.914,-2.503,2.688,79.79,-0.01,1,2.097,-2.073,2.616,78.29,-0.01,1,2.288,-1.649,2.534,76.6,0,1,2.483,-1.232,2.443,74.73,0,1,2.684,-0.825,2.335,72.66,0.05,1,2.886,-0.429,2.215,70.44,0.11,1,3.092,-0.043,2.086,68.1,0.18,1,3.299,0.336,1.954,65.71,0.28,1,3.508,0.711,1.819,63.36,0.52,1,3.722,1.084,1.686,61.16,0.91,1,3.958,1.452,1.561,59.13,1.26,1],
};
const FRAME = { wide: { f: 1312, cx: 836, cy: 470.5 }, tall: { f: 1812.5, cx: 561, cy: 650 } };
// the upright Philosophy walk drifts sideways while the sheet is still in view (night/tall.json): picture px, per entry
const PAN = { philosophy: [0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,-0,-0,-0,-0,-0.01,-0.01,-0.03,-0.06,-0.13,-0.23,-0.42,-0.73,-1.22,-1.97,-3.09,-4.71,-6.96,-9.97,-13.88] };

// ---- sand: every grain hops at random, further where the plate moves more, so it gathers on the lines that stand still ----
// That is how the real figures form; no picture of a pattern is stored anywhere.
const FIG = [[1, 3, 1], [2, 4, 1], [3, 5, -1], [1, 5, 1], [4, 6, 1], [2, 6, -1], [5, 7, 1], [3, 7, 1]];   // plate held at its centre
const G = 256, D = 128, amps = [];
const ampOf = k => amps[k] || (amps[k] = (([m, n, s]) => {
  const c = f => Float32Array.from({ length: G }, (_, i) => Math.cos(f * Math.PI * (i + .5) / G)), cm = c(m), cn = c(n), a = new Float32Array(G * G);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) a[j * G + i] = (cm[i] * cn[j] + s * cn[i] * cm[j]) / 2;
  return a;
})(FIG[k]));
function Sand(cv, N) {
  const c = cv.getContext("2d");
  const x = new Float32Array(N), y = new Float32Array(N), z = new Float32Array(N), vz = new Float32Array(N), tone = new Float32Array(N), calm = new Float32Array(N);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // calm: how still the plate must be before this grain lies down (they differ, so the lines have width)
  for (let i = 0; i < N; i++) { x[i] = .012 + .976 * rnd(); y[i] = .012 + .976 * rnd(); tone[i] = .62 + .6 * rnd(); calm[i] = .012 + .15 * rnd() * rnd(); }
  const now = new Float32Array(G * G), sign = new Float32Array(G * G), keen = new Float32Array(G * G), crowd = new Uint16Array(D * D);
  let fig = 0, next = 0, reach = 1, mix = 1, age = 0, hold = 0, drive = 0, cap = 1e9, ring = null, air = 0, acc = 0;
  // the field of the moment, and how sharply it rises: where lines cross it lies flat, and sand there would heap into
  // a bright blot, so a grain only settles there when the plate is stiller still
  function field() {
    const a = ampOf(fig), b = ampOf(next);
    for (let k = 0; k < G * G; k++) now[k] = Math.abs(sign[k] = a[k] * (1 - mix) + b[k] * mix);
    let sum = 0, n = 0;
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const q = j * G + i, l = i ? q - 1 : q, r = i < G - 1 ? q + 1 : q, u = j ? q - G : q, d = j < G - 1 ? q + G : q;
      const gx = a[r] - a[l] + (b[r] - b[l] - a[r] + a[l]) * mix, gy = a[d] - a[u] + (b[d] - b[u] - a[d] + a[u]) * mix;
      keen[q] = Math.sqrt(gx * gx + gy * gy); if (now[q] < .1) { sum += keen[q]; n++; }
    }
    const mean = sum / (n || 1) || 1;
    let quiet = 0;
    for (let q = 0; q < G * G; q++) keen[q] = clamp(keen[q] / mean, .03, 1.35);
    for (let j = 1; j < G; j += 2) for (let i = 1; i < G; i += 2) { const q = j * G + i; if (now[q] <= .05 * keen[q]) quiet++; }
    cap = Math.ceil(N / Math.max(1, quiet));      // grains a patch of line holds before the next one rolls on
  }
  function step() {
    const dt = 1 / 60;
    age += dt;
    drive = age < hold ? Math.min(1, .5 + age * 3) : Math.max(0, 1 - (age - hold) / .8);
    if (mix < 1) { mix = Math.min(1, mix + dt / .5); field(); if (mix === 1) fig = next; }
    if (ring && (ring.t += dt) > .5) ring = null;
    const before = crowd.slice(); crowd.fill(0); air = 0;
    for (let i = 0; i < N; i++) {
      if (z[i] <= 0) {
        const I = clamp(x[i] * G | 0, 1, G - 2), J = clamp(y[i] * G | 0, 1, G - 2), q = J * G + I, a = now[q] * drive, cell = (y[i] * D | 0) * D + (x[i] * D | 0);
        if (ring) {                                      // a tap: a soft ring of hopping grains running outwards
          const dx = x[i] - ring.u, dy = y[i] - ring.v, d = Math.sqrt(dx * dx + dy * dy), R = ring.t * .55;
          if (d < .28 && Math.abs(d - R) < .03) { const p = (1 - d / .3) * .026 * (.4 + rnd()) / (d + .004); x[i] += dx * p; y[i] += dy * p; vz[i] = 22 + 26 * rnd(); z[i] = .001; }
        }
        if (z[i] <= 0 && a > calm[i] * keen[q]) {        // a hop in any direction, a little further downhill
          const th = rnd() * 6.283, r = a * .034 * reach * (.3 + rnd()), p = .19 * reach * a * drive;
          x[i] += Math.cos(th) * r - (now[q + 1] - now[q - 1]) * p; y[i] += Math.sin(th) * r - (now[q + G] - now[q - G]) * p; vz[i] = a * (.5 + rnd()) * HOP; z[i] = .001;
        } else if (z[i] <= 0 && drive > 0 && before[cell] > cap && rnd() < .8) {      // a full spot: roll on, along the still line
          const tx = sign[q - G] - sign[q + G], ty = sign[q + 1] - sign[q - 1], len = Math.sqrt(tx * tx + ty * ty), far = (rnd() - .5) * .18;
          if (len > 1e-4) { x[i] += tx / len * far; y[i] += ty / len * far; } else { x[i] += far; y[i] += (rnd() - .5) * .18; }
        } else if (z[i] <= 0) crowd[cell]++;
      }
      if (z[i] > 0) { air++; z[i] += vz[i] * dt; vz[i] -= 15 * HOP * dt; if (z[i] < 0) z[i] = 0; }
      if (x[i] < .012) x[i] = .024 - x[i]; if (x[i] > .988) x[i] = 1.976 - x[i]; if (y[i] < .012) y[i] = .024 - y[i]; if (y[i] > .988) y[i] = 1.976 - y[i];
    }
  }
  const HOP = 7;
  // ---- drawing: the unit square laid onto the plate's four corners, canvas px ----
  let M, img, lit, shade, W = 0, H = 0, dots = 1, weight = .6, off = [-1, 1], lift = 1;
  const LIGHT = new Float32Array(65 * 65);
  for (let j = 0; j <= 64; j++) for (let i = 0; i <= 64; i++) { const X = i / 64 - 1.05, Y = j / 64 - .42; LIGHT[j * 65 + i] = .42 + Math.exp(-(X * X + Y * Y) * 1.5); }   // the lamp, up and to the right
  function place(quad, w, h, unit) {                      // unit: canvas px per picture px
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = quad, dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const den = dx1 * dy2 - dx2 * dy1, g = (dx3 * dy2 - dx2 * dy3) / den, k = (dx1 * dy3 - dx3 * dy1) / den;
    M = [x1 - x0 + g * x1, x3 - x0 + k * x3, x0, y1 - y0 + g * y1, y3 - y0 + k * y3, y0, g, k];
    let area = 0; quad.forEach(([a, b], i) => { const [d, e] = quad[(i + 1) % 4]; area += a * e - d * b; });
    W = cv.width = w; H = cv.height = h; img = c.createImageData(w, h); lit = new Float32Array(w * h); shade = new Float32Array(w * h);
    // the same brightness of sand at every size and pixel density: where pixels are fine, a grain covers several
    const each = .62 * .39 * Math.abs(area / 2) / N;
    dots = clamp(Math.ceil(each / 1.6), 1, 4); weight = clamp(each / dots, .34, 1.7);
    off = [-1.2 * unit, 1 * unit]; lift = unit / .77;
  }
  // a point on screen (canvas px) back to the plate's own u, v
  function at(X, Y) {
    const [a, b, c0, d, e, f, g, h] = M, A = a - X * g, B = b - X * h, C = X - c0, E = d - Y * g, F2 = e - Y * h, K = Y - f, den = A * F2 - B * E;
    return [clamp((C * F2 - B * K) / den, 0, 1), clamp((A * K - C * E) / den, 0, 1)];
  }
  function draw() {
    if (!M) return;
    lit.fill(0); shade.fill(0);
    const [a, b, x0, d, e, y0, g, h] = M, sx = off[0], sy = off[1];
    const put = (buf, X, Y, v) => { const i = X | 0, j = Y | 0; if (i < 0 || j < 0 || i >= W - 1 || j >= H - 1) return; const fx = X - i, fy = Y - j, k = j * W + i;
      buf[k] += v * (1 - fx) * (1 - fy); buf[k + 1] += v * fx * (1 - fy); buf[k + W] += v * (1 - fx) * fy; buf[k + W + 1] += v * fx * fy; };
    for (let i = 0; i < N; i++) {
      const w = 1 / (g * x[i] + h * y[i] + 1), X = (a * x[i] + b * y[i] + x0) * w, Y = (d * x[i] + e * y[i] + y0) * w, zz = z[i] * lift;
      const v = weight * tone[i] * LIGHT[(y[i] * 64 + .5 | 0) * 65 + (x[i] * 64 + .5 | 0)];
      put(shade, X + sx * (1 + zz), Y + sy * (1 + zz), weight * .8 * dots);
      for (let n = 0; n < dots; n++) put(lit, X + (n & 1), Y - zz + (n >> 1), v);
    }
    const px = img.data;
    for (let k = 0, o4 = 0; k < W * H; k++, o4 += 4) {
      const l = lit[k], q = shade[k];
      if (l < .004 && q < .006) { px[o4 + 3] = 0; continue; }
      const s = 1 - Math.exp(-l), o = (1 - Math.exp(-q * .7)) * .78, al = s + o * (1 - s), f = s / al * (.72 + .4 * s);
      px[o4] = 246 * f; px[o4 + 1] = 216 * f; px[o4 + 2] = 160 * f; px[o4 + 3] = al * 255;
    }
    c.putImageData(img, 0, 0);
  }
  return {
    place, draw, at,
    // set the plate sounding with figure k for `sec` seconds; the sand jumps as it starts
    strike(k, sec) {
      if (mix === 1) fig = next;
      next = k; mix = 0; age = 0; hold = sec; drive = .5; field();
      reach = clamp(8 / (FIG[k][0] + FIG[k][1]), 1, 2);   // a broad figure has further to carry its sand
      for (let i = 0; i < N; i += 3) if (z[i] <= 0) { vz[i] = 8 + 16 * rnd(); z[i] = .001; }
    },
    tap(u, v) { ring = { u, v, t: 0 }; age = 0; hold = 2.6; drive = .5; },
    get busy() { return age < hold + .8 || air > 0 || !!ring; },
    get figure() { return next; },
    // advance by real time; true while there is something new to draw
    run(dt) { if (!this.busy) return false; acc = Math.min(acc + dt, .1); let n = 0; while (acc >= 1 / 60 && n < 3) { step(); acc -= 1 / 60; n++; } return n > 0; },
    step, grains: () => ({ x, y, z, n: N }),
  };
}

// ---- sound, only on the visitor's presses ----
let ac = null, sounding = null;
const BOWL = [146.8, 164.8, 196, 220, 246.9], SCALE = [196, 220, 246.9, 293.7, 329.6, 392];
// each voice is built into any audio context, so a test can render it and measure it
function voice(ctx, kind) {
  const t = ctx.currentTime, out = ctx.createGain(), env = ctx.createGain();
  env.connect(out); out.connect(ctx.destination); env.gain.setValueAtTime(0, t);
  const osc = (type, hz, to, gain, end, at = 0) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz;
    let n = o; if (gain !== 1) { n = ctx.createGain(); n.gain.value = gain; o.connect(n); } n.connect(to); o.start(t + at); o.stop(t + at + end); return o; };
  // breath and skin: a moment of noise through a filter
  const noise = (type, hz, q, to, at, len) => {
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * len), ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0, s = 11; i < d.length; i++) d[i] = (s = (s * 16807) % 2147483647) / 1073741823 - 1;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(); src.buffer = b; f.type = type; f.frequency.value = hz; f.Q.value = q; src.connect(f); f.connect(to); src.start(t + at);
  };
  const note = (at, rise, peak, fall) => { env.gain.setValueAtTime(.0001, t + at); env.gain.linearRampToValueAtTime(peak, t + at + rise); env.gain.exponentialRampToValueAtTime(.0008, t + at + fall); };
  if (kind === "bow") {
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; lp.Q.value = .2; lp.connect(env);
    const o = osc("sawtooth", 247, lp, 1, 2.1), depth = ctx.createGain(); depth.gain.value = 1.6; depth.connect(o.frequency); osc("sine", 5.2, depth, 1, 2.1);
    env.gain.linearRampToValueAtTime(.1, t + .15); env.gain.setValueAtTime(.1, t + 1.3); env.gain.linearRampToValueAtTime(0, t + 2);
  } else if (kind === "knock") {
    const o = osc("sine", 130, env, 1, .3); o.frequency.exponentialRampToValueAtTime(70, t + .18);
    env.gain.linearRampToValueAtTime(.124, t + .005); env.gain.exponentialRampToValueAtTime(.001, t + .22); env.gain.linearRampToValueAtTime(0, t + .28);
  } else if (kind.toString().startsWith("bowl")) {       // a low bowl, two tones a hair apart so it beats slowly; no click
    const hz = BOWL[+kind.slice(4) % BOWL.length];
    osc("sine", hz, env, 1, 3.6); osc("sine", hz + .9, env, .75, 3.6); osc("sine", hz * 2.76, env, .12, 2);
    env.gain.linearRampToValueAtTime(.063, t + .09); env.gain.exponentialRampToValueAtTime(.0012, t + 3.4); env.gain.linearRampToValueAtTime(0, t + 3.5);
  } else if (kind === "drum") {                          // a soft low skin drum, two beats
    for (const [at, peak] of [[0, .11], [.42, .085]]) {
      const o = osc("sine", 112, env, 1, .4, at); o.frequency.setValueAtTime(112, t + at); o.frequency.exponentialRampToValueAtTime(64, t + at + .22);
      const skin = ctx.createGain(); skin.gain.value = .16; skin.connect(env); noise("lowpass", 700, .5, skin, at, .05);
      note(at, .008, peak, .38);
    }
    env.gain.linearRampToValueAtTime(0, t + .85);
  } else if (kind === "flute") {                         // a short breathy phrase of three notes
    const air = ctx.createGain(); air.gain.value = .22; air.connect(env);
    [[0, 392], [.3, 440], [.6, 587.3]].forEach(([at, hz], i) => {
      const len = i < 2 ? .34 : .9;
      osc("sine", hz, env, 1, len, at); osc("sine", hz * 2, env, .1, len, at); noise("bandpass", hz * 2, 3, air, at, len);
      env.gain.setValueAtTime(.0001, t + at); env.gain.linearRampToValueAtTime(.097, t + at + .06); env.gain.setValueAtTime(.097, t + at + len - .18); env.gain.linearRampToValueAtTime(.0001, t + at + len - .02);
    });
    env.gain.linearRampToValueAtTime(0, t + 1.6);
  } else if (kind.toString().startsWith("note")) {       // one plucked note
    const hz = SCALE[+kind.slice(4) % SCALE.length], lp = ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = hz * 4; lp.Q.value = .3; lp.connect(env);
    osc("triangle", hz, lp, 1, 1.7); osc("sine", hz * 2.01, lp, .18, .9);
    note(0, .008, .112, 1.5); env.gain.linearRampToValueAtTime(0, t + 1.6);
  } else {
    const hz = [196, 294, 440][kind];
    osc("sine", hz, env, 1, 3.1); osc("sine", hz * 6.27, env, .055, 1.2);
    env.gain.linearRampToValueAtTime(.116, t + .005); env.gain.exponentialRampToValueAtTime(.001, t + 3); env.gain.linearRampToValueAtTime(0, t + 3.05);
  }
  return out;
}
function hush() { if (!sounding) return; const t = ac.currentTime; sounding.gain.setValueAtTime(1, t); sounding.gain.linearRampToValueAtTime(0, t + .04); sounding = null; }
function sound(kind) {
  const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  try { ac = ac || new C(); ac.resume(); hush(); sounding = voice(ac, kind); } catch {}
}

// ---- the shell every room shares ----
const room = el("div", "nook"), back = el("button", "nook-back eyebrow", { type: "button" }), col = el("div", "nook-col"),
  view = el("div", "nook-view"), wall = el("div", "nook-wall"), pic = el("div", "nook-pic"), img = el("img", "", { alt: "", decoding: "async", draggable: "false" }),
  reel = el("div", "nook-films"), far = el("div", "nook-far", { "aria-hidden": "true" }), hint = el("p", "nook-hint eyebrow", { "aria-hidden": "true" });
back.textContent = "Back to the water";
pic.append(img, reel, far); view.append(wall, pic); room.append(back, col, view, hint); room.hidden = true;

let cur = 1, rec = null, S = 1;                            // the room, its picture's record, box px per picture px
let up = false, clock = 0, due = Infinity, cost = 0, frames = 0;
const boxOf = (e, g) => {                                  // lay e over a box of the picture; gone if the box is not in this picture
  const on = !!g && (g[0] + g[2]) / 2 > 0 && (g[0] + g[2]) / 2 < rec.w;
  e.hidden = !on; if (on) { e.style.left = g[0] * S + "px"; e.style.top = g[1] * S + "px"; e.style.width = (g[2] - g[0]) * S + "px"; e.style.height = (g[3] - g[1]) * S + "px"; }
};
const tool = (cls, label) => el("button", "nook-tool " + cls, { type: "button", "aria-label": label });
const ringed = (tag, b) => { b.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><${tag} vector-effect="non-scaling-stroke"/></svg>`; return b; };
const touched = () => { due = clock + 20; hint.classList.add("gone"); heard.add(cur); };
const heard = new Set();                                   // rooms already played: their hint stays gone

// ---- Science: the plate, the forks, the bow ----
function Science() {
  const layer = el("div", "nook-toy"), cv = el("canvas", "nook-sand", { "aria-hidden": "true" });
  const forks = ["Strike the low fork", "Strike the middle fork", "Strike the high fork"].map(l => ringed("polygon", tool("fork", l)));
  const bow = tool("bow", "Draw the bow"), plate = ringed("polygon", tool("plate", "Tap the plate"));
  layer.append(cv, plate, ...forks, bow);
  // a band is a slanted target [from, to, thickness]; m is the picture px that make 44 px on screen
  const band = (a, b, t) => ({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, w: Math.hypot(b[0] - a[0], b[1] - a[1]), h: t, rot: Math.atan2(b[1] - a[1], b[0] - a[0]) });
  const upright = ([x0, y0, x1, y1], m) => ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: Math.max(x1 - x0, m), h: y1 - y0, rot: 0 });
  const TOOLS = {
    // the forks lie close and slanted: bands along each, just narrow enough not to overlap
    // on a small screen they widen for the finger, the outer two moving away from the middle one
    wide: { forks: m => { const l = clamp(m, 72, 80), c = clamp(m, 60, 74), r = clamp(m, 52, 76), dl = (l - 72 + c - 60) / 2, dr = (r - 52 + c - 60) / 2;
        return [band([624 - dl, 590], [692 - dl, 810], l), band([710, 626], [765, 794], c), band([776 + dr, 655], [826 + dr, 784], r)]; },
      bow: m => band([748, 855], [1565, 690], clamp(m, 60, 74)) },
    // upright, the forks lie closer than a finger: they share the bench between the picture's edge (x0) and the plate,
    // parted half way between one fork and the next, each with a finger's square (m) of its own
    tall: { cells: (m, x0) => {
        const b1 = y => -7 + (y - 865) * .315, b2 = y => 96 + (y - 905) * .356, top = 860 - m;
        return [[[x0, top], [x0 + m, top], [x0 + m, 860], [b1(860), 860], [b1(1121), 1121], [x0, 1149]],
          [[x0 + m, top], [x0 + 2 * m, top], [x0 + 2 * m, 878], [b2(878), 878], [b2(1099), 1099], [b1(1121), 1121], [b1(860), 860], [x0 + m, 860]],
          [[b2(878), 878], [300, 878], [340, 930], [340, 1063], [b2(1099), 1099]]];
      },
      bow: (m, x0) => { const end = 1105 + (x0 || 0) - (x0 ? 14 : 0); return band([110, 1180], [end, 1180 - (end - 110) * .219], clamp(m, 70, 130)); } },
  };
  let sand = null, made = null, bowFig = 3, solving = 0;
  // without motion the run is computed unseen, then the finished figure is swapped in
  function solve(k) {
    const s = sand, mine = ++solving;
    s.strike(k, 3);
    const go = () => { if (mine !== solving || s !== sand) return; for (let i = 0; i < 25 && s.busy; i++) s.step(); if (s.busy) setTimeout(go); else s.draw(); };
    go();
  }
  const play = (k, sec) => { if (still()) solve(k); else { solving++; sand.strike(k, sec); } };
  // the sand's canvas: the plate's box with a little air, at device pixels
  function lay(fresh) {
    const xs = rec.plate.map(p => p[0]), ys = rec.plate.map(p => p[1]), x0 = Math.min(...xs) - 14, y0 = Math.min(...ys) - 14, w = Math.max(...xs) + 14 - x0, h = Math.max(...ys) + 14 - y0;
    cv.style.cssText = `left:${x0 * S}px;top:${y0 * S}px;width:${w * S}px;height:${h * S}px`;
    const unit = S * Math.min(devicePixelRatio || 1, 2), pw = Math.round(w * unit), ph = Math.round(h * unit);
    if (fresh || cv.width !== pw || cv.height !== ph) { sand.place(rec.plate.map(([a, b]) => [(a - x0) * unit, (b - y0) * unit]), pw, ph, unit); sand.draw(); }
  }
  forks.forEach((b, i) => b.addEventListener("click", () => { sound(i); play(i, 3); touched(); wake(); }));
  bow.addEventListener("click", () => { sound("bow"); play(bowFig, 4); bowFig = bowFig === FIG.length - 1 ? 3 : bowFig + 1; touched(); wake(); });
  plate.addEventListener("click", e => {
    const r = cv.getBoundingClientRect(), [u, v] = e.detail ? sand.at((e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height) : [.5, .5];
    sound("knock"); if (still()) solve(sand.figure); else { solving++; sand.tap(u, v); } touched(); wake();
  });
  return {
    layer, hint: "Strike a fork. Draw the bow.", films: ["lamp", "fall"],
    // a new picture record needs its own sand
    layout() {
      const fresh = made !== rec;
      if (fresh) { const fig = sand ? sand.figure : -1; made = rec; sand = Sand(cv, rec.grains); if (fig >= 0) solve(fig); }
      const put = (e, g) => { e.style.cssText = `left:${(g.x - g.w / 2) * S}px;top:${(g.y - g.h / 2) * S}px;width:${g.w * S}px;height:${g.h * S}px;rotate:${g.rot}rad`; };
      const m = 44 / S, t = TOOLS[rec.w > rec.h ? "wide" : "tall"];
      put(bow, t.bow(m, -(parseFloat(pic.style.left) || 0) / S));
      if (t.forks) t.forks(m).forEach((g, i) => { forks[i].classList.remove("cell"); put(forks[i], g); });
      else t.cells(m * 1.01, -(parseFloat(pic.style.left) || 0) / S).forEach((c, i) => {
        const x = c.map(p => p[0]), y = c.map(p => p[1]), a = Math.min(...x), b = Math.min(...y), w = Math.max(...x) - a, h = Math.max(...y) - b;
        const pct = c.map(([px, py]) => [(px - a) / w * 100, (py - b) / h * 100]), e = forks[i];
        e.style.cssText = `left:${a * S}px;top:${b * S}px;width:${w * S}px;height:${h * S}px;clip-path:polygon(${pct.map(([px, py]) => `${px}% ${py}%`).join()})`;
        e.classList.add("cell"); e.querySelector("polygon").setAttribute("points", pct.map(p => p.join()).join(" "));
      });
      const xs = rec.plate.map(p => p[0]), ys = rec.plate.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      boxOf(plate, [x0, y0, x1, y1]);
      const pct = rec.plate.map(([a, b]) => [(a - x0) / (x1 - x0) * 100, (b - y0) / (y1 - y0) * 100]);
      plate.style.clipPath = `polygon(${pct.map(([a, b]) => `${a}% ${b}%`).join()})`;
      plate.querySelector("polygon").setAttribute("points", pct.map(p => p.join()).join(" "));
      lay(fresh);
    },
    // the sand lies scattered evenly until the plate is sounded
    enter() { sand = Sand(cv, rec.grains); made = rec; lay(true); solving++; },
    arrive() { due = 1; if (still()) solve(0); },
    leave() { solving++; },
    motion() { if (still()) solve(sand.figure); },
    tick(dt) {
      if (clock >= due && !still()) {                       // on its own, silently: a new figure every nine seconds
        const first = due === 1; solving++; sand.strike(first ? 0 : (sand.figure + 1) % FIG.length, 3.2); due = clock + 9;
      }
      const t0 = performance.now();
      if (sand.run(dt)) { sand.draw(); cost = performance.now() - t0; frames++; }
    },
    state: () => ({ fig: sand && sand.figure, busy: sand && sand.busy }),
    sand: () => sand,
  };
}

// ---- the glow: the picture's own lines and pigment, brightened (night/page/glow.py), shown through a soft mask that the
// visitor's touches move about. Every line keeps its place; only its light changes ----
function Glow(id) {
  const cv = el("canvas", "nook-glow", { "aria-hidden": "true" }), c = cv.getContext("2d");
  const small = document.createElement("canvas"), sc = small.getContext("2d");
  const lamp = new Image(); let file = "", wakes = [], mask = null, dirty = false, q = 1;
  lamp.onload = () => { dirty = true; wake(); };
  const STEP = 6;                                          // picture px per mask px
  return {
    cv,
    layout() {
      const fmt = rec.w > rec.h ? "wide" : "tall", want = `img/blog/cave/${id}-${fmt}-glow.webp`;
      if (file !== want) { file = want; lamp.src = want; wakes = []; }
      q = Math.min(1, S * Math.min(devicePixelRatio || 1, 2));
      const w = Math.round(rec.w * q), h = Math.round(rec.h * q);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; dirty = true; }
      cv.style.cssText = `left:0;top:0;width:${rec.w * S}px;height:${rec.h * S}px`;
      small.width = Math.ceil(rec.w / STEP); small.height = Math.ceil(rec.h / STEP); mask = sc.createImageData(small.width, small.height);
    },
    // a wake: f(X, Y, t) gives 0..1 in picture px, box = where it can be, over after `end` seconds
    add(f, box, end) { wakes.push({ f, box, end, t: 0 }); if (wakes.length > 8) wakes.shift(); },
    clear() { wakes = []; dirty = true; this.draw(); },
    get busy() { return wakes.length > 0; },
    tick(dt) {
      if (!wakes.length && !dirty) return;
      for (const w of wakes) w.t += dt;
      wakes = wakes.filter(w => w.t < w.end);
      this.draw(); frames++;
    },
    draw() {
      if (!mask) return;
      const d = mask.data, W = small.width, H = small.height;
      d.fill(0);
      for (const w of wakes) {
        const x0 = Math.max(0, Math.floor(w.box[0] / STEP)), x1 = Math.min(W, Math.ceil(w.box[2] / STEP)), y0 = Math.max(0, Math.floor(w.box[1] / STEP)), y1 = Math.min(H, Math.ceil(w.box[3] / STEP));
        for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
          const a = w.f((i + .5) * STEP, (j + .5) * STEP, w.t) * 255, k = (j * W + i) * 4 + 3;
          if (a > d[k]) d[k] = a;
        }
      }
      sc.putImageData(mask, 0, 0);
      c.globalCompositeOperation = "source-over"; c.clearRect(0, 0, cv.width, cv.height);
      dirty = false;
      if (!wakes.length || !lamp.naturalWidth) return;
      c.drawImage(small, 0, 0, W * STEP * q, H * STEP * q);
      c.globalCompositeOperation = "source-in"; c.drawImage(lamp, 0, 0, cv.width, cv.height);
    },
    wakes: () => wakes.length,
  };
}
// up in `rise`, held until `hold`, gone `fall` later
const env = (t, rise, hold, fall) => smooth(t / rise) * (t < hold ? 1 : 1 - smooth((t - hold) / fall));
const soft = ([x0, y0, x1, y1], X, Y, m) => smooth(Math.min(X - x0 + m, x1 + m - X) / (2 * m)) * smooth(Math.min(Y - y0 + m, y1 + m - Y) / (2 * m));
const grown = ([x0, y0, x1, y1], m) => [x0 - m, y0 - m, x1 + m, y1 + m];
const patchWake = (glow, box, strength, rise, hold, fall) => glow.add((X, Y, t) => soft(box, X, Y, 14) * strength * env(t, rise, hold, fall), grown(box, 14), hold + fall);

// ---- Philosophy: the circle on the ground, the hands and arcs on the wall ----
function solve8(from, to) {                                // the projective map taking four points onto four others
  const a = [];
  from.forEach(([x, y], i) => { const [u, v] = to[i]; a.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const k = a[r][c] / a[c][c]; for (let j = c; j < 9; j++) a[r][j] -= k * a[c][j]; }
  }
  const h = a.map((r, i) => r[8] / r[i]);
  return (x, y) => { const w = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w]; };
}
function Philosophy() {
  const layer = el("div", "nook-toy"), glow = Glow("philosophy");
  const ring = ringed("ellipse", tool("circle", "Touch the circle"));
  ring.querySelector("ellipse").setAttribute("cx", 50); ring.querySelector("ellipse").setAttribute("cy", 50); ring.querySelector("ellipse").setAttribute("rx", 49); ring.querySelector("ellipse").setAttribute("ry", 49);
  const spots = [0, 1, 2, 3].map(() => el("div", "nook-spot", { "aria-hidden": "true" }));
  layer.append(glow.cv, ring, ...spots);
  let toGround = null, note = 0, idle = 0;
  // light wakes where the circle is touched and runs outwards along the lines, measured on the ground itself
  function spread(u0, v0, strength, speed, hold, fall) {
    const C = rec.circle, G = toGround;
    glow.add((X, Y, t) => {
      const [u, v] = G(X, Y), r = Math.hypot(u, v); if (r > 1.1) return 0;
      const d = Math.hypot(u - u0, v - v0), front = t * speed;
      return smooth((front - d) / .36) * strength * (t < hold ? 1 : 1 - smooth((t - hold) / fall)) * smooth((1.1 - r) / .06);
    }, [C.l - 30, C.t - 20, C.r + 30, C.b + 20], hold + fall);
  }
  const ground = (u, v) => {
    if (still()) spread(0, 0, .9, 40, 1.4, 3); else spread(u, v, 1, 1.45, 2.2, 4);
    sound("bowl" + note++ % BOWL.length); touched(); wake();
  };
  ring.addEventListener("click", e => {
    const r = pic.getBoundingClientRect();
    const [u, v] = e.detail ? toGround((e.clientX - r.left) / S, (e.clientY - r.top) / S) : [0, 0];
    ground(u, v);
  });
  spots.forEach((s, i) => s.addEventListener("click", () => {
    patchWake(glow, rec.patches[i].box, .6, .4, 1.3, 2.6); sound("bowl" + note++ % BOWL.length); touched(); wake();
  }));
  return {
    layer, hint: "Touch the circle.", films: ["fire", "fall"],
    layout() {
      const C = rec.circle, [cx, cy] = C.c;
      toGround = solve8([[C.l, cy], [C.r, cy], [cx, C.t], [cx, C.b]], [[-1, 0], [1, 0], [0, 1], [0, -1]]);
      glow.layout();
      boxOf(ring, [C.l, C.t, C.r, C.b]); ring.style.borderRadius = "50%";
      spots.forEach((s, i) => boxOf(s, rec.patches[i].box));
    },
    enter() { glow.clear(); note = 0; },
    arrive() { due = 6; },
    leave() { glow.clear(); },
    motion() { if (still()) glow.clear(); },
    tick(dt) {
      if (clock >= due && !still()) {                       // on its own: one faint glow every nine seconds
        const n = idle++; due = clock + 9;
        if (n % 3 === 2) patchWake(glow, rec.patches[(n / 3 | 0) % 4].box, .3, 1.4, 2, 2.6);
        else spread([0, -.6, .55, .1][n % 4], [0, .2, -.4, .7][n % 4], .26, .8, 2.6, 3.4);
      }
      glow.tick(dt);
    },
    state: () => ({ wakes: glow.wakes() }),
  };
}

// ---- Art: a touch on a painting lights its own pigment; at the players the painted rings light one after another ----
function Art() {
  const layer = el("div", "nook-toy"), glow = Glow("art");
  layer.append(glow.cv);
  const things = [];                                        // one target per painting; the first six are real buttons
  let idle = 0;
  function light(p, strength, rise, hold, fall) {
    patchWake(glow, p.box, strength, rise, hold, fall);
    if (!p.rings || still()) { if (p.rings) patchWake(glow, p.rings.slice(4), strength * .8, rise, hold, fall); return; }
    const [cx, cy, r0, r1, ...box] = p.rings, n = 4, each = (r1 - r0) / n;
    glow.add((X, Y, t) => {
      const r = Math.hypot(X - cx, Y - cy), i = Math.floor((r - r0) / each); if (i < -1 || i > n) return 0;
      let a = 0;
      for (let k = Math.max(0, i - 1); k <= Math.min(n - 1, i + 1); k++) {
        const near = clamp(1.3 - Math.abs(r - (r0 + (k + .5) * each)) / each * 1.3, 0, 1);
        for (let pass = 0; pass < 2; pass++) a = Math.max(a, near * env(t - .15 - pass * 1.05 - k * .2, .25, .3, .6));
      }
      return a * strength * soft(box, X, Y, 8);
    }, grown(box, 8), 3.6);
  }
  function press(i) {
    const p = rec.patches.find(q => q.name === things[i].name); if (!p) return;
    light(p, 1, .3, 1.2, 3); sound(p.voice); touched(); wake();
  }
  return {
    layer, hint: "Touch the paintings.", films: ["lamp", "fall"],
    layout() {
      glow.layout();
      rec.patches.forEach(p => {
        let t = things.find(q => q.name === p.name);
        if (!t) {
          const e = p.key ? tool("paint", "Touch the " + p.name) : el("div", "nook-spot", { "aria-hidden": "true" });
          t = { name: p.name, e }; const i = things.push(t) - 1; e.addEventListener("click", () => press(i)); layer.append(e);
        }
      });
      for (const t of things) { const p = rec.patches.find(q => q.name === t.name); boxOf(t.e, p && p.box); }
    },
    enter() { glow.clear(); },
    arrive() { due = 6; },
    leave() { glow.clear(); },
    motion() { if (still()) glow.clear(); },
    tick(dt) {
      if (clock >= due && !still()) {                       // on its own: one faint glow every nine seconds
        const seen = rec.patches.filter(p => !things.find(t => t.name === p.name).e.hidden), p = seen[(idle++ * 5 + 2) % seen.length];
        patchWake(glow, p.box, .3, 1.5, 2.2, 2.8); due = clock + 9;
      }
      glow.tick(dt);
    },
    state: () => ({ wakes: glow.wakes() }),
  };
}

const TOYS = [Philosophy(), Science(), Art()];
let toy = TOYS[1];

// ---- lift the three sections: heading and list move in, the flat pictures stay out (kept, in case something fails) ----
const lifted = secs.map(sec => {
  const home = document.createComment(sec.id), frame = sec.querySelector(".frame");
  return { sec, home, frame, frameHome: frame && frame.parentElement, heading: sec.querySelector("h2") };
});
const unlift = () => {
  for (const l of lifted) if (l.home.parentNode) { l.home.replaceWith(l.sec); if (l.frame) l.frameHome.prepend(l.frame); }
  room.remove(); cave.classList.remove("open", "inside"); box.inert = verse.inert = false;
};

// ---- layout ----
const fit = () => {
  let f = 1; col.style.setProperty("--f", f);
  while (col.scrollHeight > col.clientHeight + 1 && f > .76) col.style.setProperty("--f", f = +(f - .03).toFixed(2));
};
const format = () => tall.matches ? "tall" : "wide";
const headerH = () => { const n = document.querySelector("body>nav"); return n ? n.offsetHeight : 56; };
function layout() {
  const W = room.clientWidth; if (room.hidden || !W) return;
  const name = format(), r = PICS[IDS[cur]][name], changed = r !== rec, sci = cur === 1;
  room.classList.toggle("is-tall", name === "tall");
  if (changed) { rec = r; img.src = `img/blog/cave/${IDS[cur]}-${name}.webp`; drop(); }
  let H, left, top, colLeft = Math.max(16, (W - 1200) / 2 + 16);
  if (name === "tall") {
    S = W / r.w; H = r.h * S; top = 0;
    left = sci && W < 590 ? 50 * S : 0;                   // (the lamp's flame ends 62 picture px inside the right edge)
    view.style.height = H + "px";
    if (hint.parentElement !== room) view.after(hint);
    col.style.cssText = ""; back.style.left = "12px"; view.classList.remove("lifted");
  } else {
    H = room.clientHeight;
    // at least as high as the room; a little larger on very wide screens, never so large that what matters leaves
    S = clamp(W / r.w, H / r.h, H / r.h * Math.min(1.25, r.h / r.span));
    const edgeAt = sci ? r.edge - (clamp(44 / S, 60, 74) - 60) : r.edge;   // the low fork's target widens leftwards when small
    // the column wants room beside the things: give up some of the picture at the right edge for it
    const colMin = 330;
    left = Math.max(W - r.w * S, Math.min(colLeft + colMin + 8 - edgeAt * S, W - r.right * S));
    top = clamp(H / 2 - r.mid * S, H - r.h * S, 0);
    // on a short screen the foot of the room starts out below the fold: lift the picture so it still shows
    const shows = innerHeight - headerH() - (parseFloat(getComputedStyle(root).getPropertyValue("--soon-h")) || 0);
    const raise = clamp(top + r.foot * S - shows, 0, Math.max(0, H - shows));
    top -= raise; view.classList.toggle("lifted", top + r.h * S < H - 1);
    view.style.height = "";
    const edge = left + edgeAt * S;
    col.style.left = colLeft + "px"; col.style.width = clamp(edge - 8 - colLeft, 300, 470) + "px";
    // and keep the words above the fold
    col.style.bottom = Math.max(8, H - shows + 4) + "px";
    room.style.setProperty("--scrim", Math.round(Math.max(edge, colLeft + 330)) + "px");
    if (hint.parentElement !== col) col.append(hint);
    back.style.left = colLeft + "px";
  }
  pic.style.cssText = `left:${left}px;top:${top}px;width:${r.w * S}px;height:${r.h * S}px`;
  pic.style.setProperty("--fade", clamp(-left, 0, r.w * S) + "px");   // the part cut off at the left
  view.classList.toggle("lead", name === "wide" && left > 1);
  view.classList.toggle("shifted", name === "tall" && left > 1);
  room.classList.toggle("walled", name === "wide" && left > 1);
  wall.style.width = left + r.w * S * .22 + "px";           // very wide screens: more cave to the left of the picture
  // a title keeps clear of the calipers
  col.style.setProperty("--clear", name === "wide" && sci ? Math.max(250, left + 540 * S - colLeft + 10) + "px" : "none");
  boxOf(far, r.back);
  for (const v of clips) boxOf(v.face, r[v.dataset.k]);
  toy.layout();
  if (name === "wide") fit(); else col.style.removeProperty("--f");
}

// ---- the small films over the still picture (lamp, fire, far water) ----
let clips = [];
function drop() { for (const v of clips) { v.pause(); v.textContent = ""; v.load(); v.face.remove(); } clips = []; if (up) films(); }
function films() {
  if (!rec || clips.length || still() || saving()) return;
  const file = `${IDS[cur]}-${format()}`;
  clips = toy.films.filter(k => rec[k]).map((k, i) => {
    const v = el("video", "nook-film", { muted: "", playsinline: "", "aria-hidden": "true", "data-k": k });
    v.muted = v.loop = v.playsInline = true; v.preload = "auto"; v.tabIndex = -1;
    const s = el("source", "", { src: `img/blog/cave/${file}-${k}.mp4`, type: "video/mp4" });
    s.addEventListener("error", () => { v.face.remove(); clips = clips.filter(c => c !== v); });   // not there: the still picture stands
    // Chrome draws the whole page at half speed while two films play in it: the second one is copied onto a canvas
    v.face = v;
    if (i && v.requestVideoFrameCallback) {
      const cv = v.face = el("canvas", "nook-film", { "aria-hidden": "true" }), c = cv.getContext("2d");
      const copy = () => { if (!clips.includes(v)) return; if (cv.width !== v.videoWidth) { cv.width = v.videoWidth; cv.height = v.videoHeight; } c.drawImage(v, 0, 0); cv.classList.add("on"); v.requestVideoFrameCallback(copy); };
      v.requestVideoFrameCallback(copy);
    } else v.addEventListener("playing", () => v.classList.add("on"));
    v.append(s); reel.append(v.face); boxOf(v.face, rec[k]);
    return v;
  });
}
let seen = true;
const roll = on => { for (const v of clips) if (on && !still() && !document.hidden && seen && up) v.play().catch(() => {}); else v.pause(); };

// ---- the big films of the move: one there and one back per room and format, fetched when a word shows interest ----
const shots = {};
function shot(k, way) {
  const file = `${IDS[k]}-${format()}-${way}`;
  if (shots[file] && (up || !shots[file].dropped)) return shots[file];
  const v = shots[file] = el("video", "", { muted: "", playsinline: "", "aria-hidden": "true" });
  v.muted = v.defaultMuted = v.playsInline = true; v.preload = "auto"; v.tabIndex = -1;
  v.addEventListener("canplaythrough", () => { v.through = true; });
  v.addEventListener("error", () => { v.bad = true; });
  v.asked = performance.now(); v.src = `img/blog/cave/${file}.mp4`; v.load();
  return v;
}
// a film that would come too late: free the line for the room's picture (a later visit asks for the film again)
const abandon = v => { if (v.bad) return; v.dropped = v.bad = true; v.removeAttribute("src"); v.load(); };
const playable = v => !v.bad && !v.error && (v.through || v.readyState >= 4);
// how long a click waits for its film (the word's water is parted and alive meanwhile); and whether the line can make it:
// seconds of film fetched per second since it was asked for, carried on to the end of the wait, against what it must
// hold by then to play through without stopping
const WAIT = 1.2;
function tooSlow(v, waited) {
  const got = v.buffered.length ? v.buffered.end(v.buffered.length - 1) : 0, rate = got / ((performance.now() - v.asked) / 1000);
  return got + rate * (WAIT - waited) < (v.duration || T) * (1 - Math.min(rate, 1));
}
const moving = () => !still() && !saving() && !F.plain();
const interest = k => {
  new Image().src = `img/blog/cave/${IDS[k]}-${format()}.webp`;
  if (moving()) shot(k, "in");
};
words.forEach((w, k) => { for (const n of ["pointerenter", "pointerdown", "focus"]) w.addEventListener(n, () => interest(k)); });
// once the page is idle, the three still rooms (never the films): on a slow line the room then has its picture at once
const idle = window.requestIdleCallback || (f => setTimeout(f, 2000));
addEventListener("load", () => idle(() => { if (!saving()) for (const id of IDS) new Image().src = `img/blog/cave/${id}-${format()}.webp`; }));

// ---- the move: one clock u, seconds along the film (0 at the falls, T in the room), drives everything ----
const T = 5, LAND = T - 1.2;
let dir = 0, mode = "walk", phase = "off", u = 0, p = 0, raf = 0, last = 0, move = null, since = 0, byKey = false, held = null;
const stage = el("div", "shot", { "aria-hidden": "true" }), dark = el("div", "shot-bg"), hole = el("div", "shot-clip"), lay = el("div", "shot-film"), first = el("img", "", { alt: "", draggable: "false" });
lay.append(first); hole.append(lay); stage.append(dark, hole);

const rectOf = r => ({ x: r.left, y: r.top, w: r.width, h: r.height });
const mixRect = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) });
const meet = (a, b) => { const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y); return { x, y, w: Math.max(0, Math.min(a.x + a.w, b.x + b.w) - x), h: Math.max(0, Math.min(a.y + a.h, b.y + b.h) - y) }; };

// the camera at u: between two frames of the list, held at its last
function camera(path, t) {
  const n = path.length / 6 - 1, at = clamp(t * 24, 0, n), i = Math.min(n - 1, at | 0), k = at - i;
  const v = j => lerp(path[i * 6 + j], path[(i + 1) * 6 + j], k);
  return { x: v(0), y: v(1), z: v(2), yaw: v(3), pitch: v(4), f: v(5) };
}
function axes(c) {
  const a = c.yaw * Math.PI / 180, q = -c.pitch * Math.PI / 180;
  const fw = [Math.cos(q) * Math.cos(a), Math.cos(q) * Math.sin(a), Math.sin(q)], rt = [Math.sin(a), -Math.cos(a), 0];
  const upw = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]];
  return { fw, rt, up: upw };
}
// the sheet's plane (world X, Z, 1) onto the screen, for a camera and the place the film lies at
function toScreen(c, R, fm, pw) {
  const s = R.w / pw, f = fm.f * c.f * s, ox = R.x + (fm.cx + (c.pan || 0)) * s, oy = R.y + fm.cy * s, { fw, rt, up: v } = axes(c);
  const row = a => [a[0], a[2], -(a[0] * c.x + a[1] * c.y + a[2] * c.z)], w = row(fw), nx = row(rt), ny = row(v);
  return [w.map((q, i) => ox * q + f * nx[i]), w.map((q, i) => oy * q - f * ny[i]), w];
}
const mul = (a, b) => a.map(r => [0, 1, 2].map(j => r[0] * b[0][j] + r[1] * b[1][j] + r[2] * b[2][j]));
function inverse(m) {
  const [[a, b, c], [d, e, f], [g, h, i]] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  return [[A / det, (c * h - b * i) / det, (b * f - c * e) / det], [B / det, (a * i - c * g) / det, (c * d - a * f) / det], [C / det, (b * g - a * h) / det, (a * e - b * d) / det]];
}
const apply = (m, x, y) => { const w = m[2][0] * x + m[2][1] * y + m[2][2]; return [(m[0][0] * x + m[0][1] * y + m[0][2]) / w, (m[1][0] * x + m[1][1] * y + m[1][2]) / w, w]; };

// everything the move needs, measured once: where the film lies at the three places, the canvas, the gap, the camera's way
function measure(way) {
  const fmt = format(), [pw, ph] = [PICS.science[fmt].w, PICS.science[fmt].h], fm = FRAME[fmt];
  const vw = document.documentElement.clientWidth, vh = innerHeight;
  const floor = Math.max(0, cave.getBoundingClientRect().top + scrollY - headerH()), goal = Math.min(scrollY, floor), shift = scrollY - goal;
  // the falls' box where it will be seen: now on the way in, after the page has been put right on the way back
  const c = way > 0 ? rectOf(cave.getBoundingClientRect()) : (r => ({ x: r.left, y: r.top + shift, w: r.width, h: r.height }))(cave.getBoundingClientRect());
  const C = { x: c.x, y: c.y, w: box.clientWidth, h: box.clientHeight }, P = F.plate(), h0 = P.w * ph / pw;
  const R0 = { x: C.x + P.x, y: C.y + (C.h - h0) / 2, w: P.w, h: h0 };
  const sc = Math.max(vw / pw, vh / ph), Rc = { x: (vw - pw * sc) / 2, y: (vh - ph * sc) / 2, w: pw * sc, h: ph * sc };
  const down = way > 0 ? shift : 0, moved = r => ({ x: r.left, y: r.top + down, w: r.width, h: r.height });
  const R1 = moved(pic.getBoundingClientRect()), seenAt = meet(moved(view.getBoundingClientRect()), R1);
  const g = F.gap(cur), k = 9.86 / (fm.f * R0.w / pw), path = PATH[IDS[cur]];
  // the camera passes just under the word, inside what stays open below it
  const under = Math.min(1.15 * g.s, .85 / k, .6 * g.tail);
  const H0 = toScreen(camera(path, 0), R0, fm, pw), [gx, gz] = apply(inverse(H0), C.x + g.x, C.y + g.y + under);
  let i = 0; while (path[(i + 1) * 6 + 1] < 0) i++;
  const frac = -path[i * 6 + 1] / (path[(i + 1) * 6 + 1] - path[i * 6 + 1]), uc = (i + frac) / 24, cc = camera(path, uc);
  return { fmt, pan: fmt === "tall" && PAN[IDS[cur]], pw, fm, vw, vh, C, R0, Rc, R1, seenAt, view0: { x: 0, y: 0, w: vw, h: vh }, path, g, back0: inverse(H0), dx: gx - cc.x, dz: gz - cc.z, uc, goal,
    lead: view.classList.contains("lead") ? 22 : view.classList.contains("shifted") ? 3 : 0, foot: fmt === "tall" ? 6 : view.classList.contains("lifted") ? 8 : 0 };
}
const place = (e, r) => { e.style.left = r.x + "px"; e.style.top = r.y + "px"; e.style.width = r.w + "px"; e.style.height = r.h + "px"; };
const filmAt = t => t < LAND ? mixRect(move.R0, move.Rc, smooth(t / move.uc)) : mixRect(move.Rc, move.R1, smooth((t - LAND) / 1.2));
// the canvas as a sheet standing in the cave: what the camera of the moment makes of what was on screen at rest
function sheet(t) {
  const c = camera(move.path, t), k = smooth(t / move.uc);
  c.x += move.dx * k; c.z += move.dz * k;
  if (move.pan) { const n = move.pan.length - 1, at = clamp(t * 24, 0, n), i = Math.min(n - 1, at | 0); c.pan = lerp(move.pan[i], move.pan[i + 1], at - i); }
  const M = mul(toScreen(c, filmAt(t), move.fm, move.pw), move.back0), { C } = move;
  const m = mul(mul([[1, 0, -C.x], [0, 1, -C.y], [0, 0, 1]], M), [[1, 0, C.x], [0, 1, C.y], [0, 0, 1]]);
  const n = Math.abs(m[2][0] * C.w / 2 + m[2][1] * C.h / 2 + m[2][2]) || 1;
  return { m: m.map(r => r.map(v => v / n)), dist: -c.y };
}

// put everything where it belongs at u
function pose(t) {
  u = t; p = t / T;
  const R = filmAt(t), arrive = smooth((t - LAND) / 1.2);
  // at rest the film keeps to the falls' own box; it has the whole window as soon as the page round it has gone dark
  const clipR = t < LAND ? mixRect(meet(move.C, move.view0), move.view0, smooth(t / .35)) : mixRect(move.view0, move.seenAt, arrive);
  place(hole, clipR); place(lay, { x: R.x - clipR.x, y: R.y - clipR.y, w: R.w, h: R.h });
  // the film takes on the room's own soft edges as it comes to rest
  const side = move.lead && arrive > 0 ? `linear-gradient(90deg,#0000,#000 ${(move.lead * arrive).toFixed(2)}%)` : "";
  const floor = move.foot && arrive > 0 ? `linear-gradient(#000 ${(100 - move.foot * arrive).toFixed(2)}%,#0000)` : "";
  lay.style.webkitMaskImage = lay.style.maskImage = side; hole.style.webkitMaskImage = hole.style.maskImage = floor;
  // around the film, the page's dark; in the last stretch, the finished room
  const near = t >= LAND;
  dark.hidden = near; dark.style.opacity = dir > 0 ? smooth(t / .35) : 1;
  room.style.opacity = near ? 1 : 0;
  if (near === (dir > 0) && Math.abs(scrollY - move.goal) > 1) scrollTo({ top: move.goal, behavior: "instant" });
  show(smooth((t - (T - .5)) / .5));
  // the water
  const s = sheet(t), there = s.dist > .05;
  if (dir > 0 && !there && !move.parked) { move.parked = true; F.pause(); }
  if (dir < 0 && move.parked && t < move.uc + .6) { move.parked = false; F.resume(); }
  fcv.style.visibility = there && !move.parked ? "visible" : "hidden";
  if (there) {
    const [[a, b, c], [d, e, f], [g, h, i]] = s.m;
    fcv.style.transform = `matrix3d(${a},${d},0,${g},${b},${e},0,${h},0,0,1,0,${c},${f},0,${i})`;
    fcv.style.opacity = clamp((s.dist - .05) / .6, 0, 1);
  }
}
const show = o => { const v = o >= 1 ? "" : o; for (const e of [col, back, hint]) e.style.opacity = v; if (o >= 1) room.style.removeProperty("--lit"); else room.style.setProperty("--lit", o); };

// ---- setting off, flying, landing ----
function takeStage(way, from) {
  dir = way; move = measure(way); move.parked = way < 0;
  const file = `${IDS[cur]}-${move.fmt}`;
  first.src = way > 0 ? `img/blog/cave/cave-${move.fmt}.webp` : `img/blog/cave/${file}.webp`;
  lay.querySelectorAll("video").forEach(v => v.remove());
  const v = shot(cur, way > 0 ? "in" : "out"); v.pause(); lay.append(v);
  move.v = v; move.seen = null; move.alive = performance.now(); move.was = -1;
  stage.style.transition = ""; stage.style.opacity = 1; stage.classList.remove("gone");
  document.body.append(stage);
  root.classList.add("flying"); box.classList.add("flown"); room.classList.add("flying");   // the canvas alone rises above the film
  const C = move.C;
  fcv.style.cssText = `position:fixed;z-index:26;inset:auto;left:${C.x}px;top:${C.y}px;width:${C.w}px;height:${C.h}px;transform-origin:0 0`;
  pose(from);
  const start = way > 0 ? from : (T - from) / 2;
  if (Math.abs(v.currentTime - start) > .02) v.currentTime = start;
  if (v.requestVideoFrameCallback) { const m = move; const frame = (now, meta) => { if (move !== m || m.v !== v) return; m.seen = { t: meta.mediaTime, at: performance.now() }; v.requestVideoFrameCallback(frame); }; v.requestVideoFrameCallback(frame); }
  phase = "fly";
  const m = move, ok = v.play();
  if (ok) ok.catch(e => { if (move === m && phase === "fly" && held === null && e.name !== "AbortError") giveUp(); });
}
// where the film is, in seconds of the move
function time() {
  if (held !== null) return held;
  const v = move.v, seenAt = move.seen, now = performance.now();
  let t = seenAt ? seenAt.t + (v.paused ? 0 : Math.min((now - seenAt.at) / 1000 * v.playbackRate, 1 / 16)) : v.currentTime;
  if (v.ended) t = v.duration;
  if (v.currentTime !== move.was) { move.was = v.currentTime; move.alive = now; }
  else if (now - move.alive > 1500 && !v.ended) return null;       // stuck: don't leave the visitor hanging
  return clamp(dir > 0 ? t : T - 2 * t, 0, T);
}
// the frames of the move cannot be had: finish plainly
function giveUp() {
  if (dir > 0) { clearStage(); mode = "fade"; phase = "fade"; p = 0; show(1); room.style.opacity = 0; F.resume(); wake(); }
  else { clearStage(); F.resume(); mode = "fade"; phase = "fade"; p = 1; wake(); }
}
const restCanvas = () => { fcv.style.cssText = ""; box.classList.remove("flown"); };
function clearStage() {
  if (move && move.v) move.v.pause();
  restCanvas(); stage.remove(); root.classList.remove("flying"); room.classList.remove("flying"); move = null; held = null;
}
// the film hands over to what lies under it
function fadeStage() {
  const m = move; if (m) m.v.pause();
  restCanvas(); phase = "land"; stage.classList.add("gone"); stage.style.transition = "opacity .25s"; stage.style.opacity = 0;
  setTimeout(() => { if (move !== m) return; clearStage(); if (phase === "land") phase = up ? "in" : "off"; }, 260);
}

function arrived(fly) {
  dir = 0; p = 1; u = T; show(1); room.style.opacity = "";
  F.pause(); cave.classList.add("inside"); phase = "in";
  clock = 0; roll(true); toy.arrive();
  if (moving() && mode !== "fade") shot(cur, "out");
  if (fly) fadeStage();
}
function left(elsewhere, fly) {                           // elsewhere: another room is taking over
  dir = 0; p = 0; u = 0; up = false; roll(false); hush(); toy.leave();
  room.hidden = true; room.style.cssText = ""; show(1);
  cave.classList.remove("open", "inside"); box.inert = verse.inert = false;
  F.resume();
  if (fly) fadeStage(); else { if (move) clearStage(); phase = "off"; }
  if (elsewhere) return;
  F.close();
  words[cur].focus({ preventScroll: true });
}

// put room k up, hidden or not yet: its picture, column and toys
function furnish(k) {
  if (toy.layer.parentNode) { toy.leave(); toy.layer.remove(); }
  cur = k; toy = TOYS[k]; rec = null;
  lifted.forEach((l, i) => l.sec.classList.toggle("on", i === k));
  IDS.forEach((id, i) => room.classList.toggle("r-" + id, i === k));
  for (const v of clips) { v.pause(); v.face.remove(); } clips = [];
  pic.insertBefore(toy.layer, far); hint.textContent = toy.hint; hint.classList.toggle("gone", heard.has(k));
  col.scrollTop = 0;
}
const address = (k, how) => {                              // one history entry, so Back returns to the falls
  if (how === "hash") return;
  history.replaceState(history.state, "", location.pathname + location.search);
  history.pushState({ cave: 1 }, "", "#" + IDS[k]);
};
function enter(k, how) {
  if (up && k !== cur) {                                   // from one room straight into another
    if (move) clearStage();
    furnish(k); layout(); films(); toy.enter(); hush();
    mode = "fade"; phase = "fade"; dir = 1; p = 0; room.style.opacity = 0; F.pause(); cave.classList.add("inside"); show(1); wake();
    if (how === "key") lifted[k].heading.focus({ preventScroll: true });
    return;
  }
  if (up) { if (dir < 0) { if (move) clearStage(); arrived(false); } return; }
  if (move) clearStage();                                  // the last move's film was still fading
  interest(k);
  const g = F.gap(k), P = F.plate();
  mode = how === "hash" ? "now" : !moving() || !g || !P || P.name !== format() || !document.createElement("video").canPlayType("video/mp4") || shot(k, "in").bad ? "fade" : "walk";
  up = true; cave.classList.add("open"); room.hidden = false; room.style.opacity = 0;
  furnish(k); layout(); films(); toy.enter(); roll(false);
  box.inert = verse.inert = true; due = Infinity; byKey = how === "key";
  address(k, how);
  if (byKey) lifted[k].heading.focus({ preventScroll: true });
  since = performance.now(); u = 0; p = 0;
  if (mode === "now") arrived(false);
  else { dir = 1; phase = mode === "walk" ? "wait" : "fade"; if (mode === "walk") show(0); }
  wake();
}
function leave() {
  if (!up || dir < 0) return;
  hush(); roll(false); toy.leave(); since = performance.now();
  cave.classList.remove("inside");
  if (phase === "fly") {                                   // turned round mid-way: out, quickly
    const at = u, v = moving() ? shot(cur, "out") : null;
    clearStage();
    if (v && playable(v)) { F.resume(); takeStage(-1, at); move.v.playbackRate = 1.8; wake(); return; }
    return left(false, false);
  }
  if (phase === "wait") return left(false, false);
  if (move) clearStage();
  // if the page was scrolled far down a tall room, go back up to where the water is
  const top = cave.getBoundingClientRect().top; if (top < 0) scrollTo({ top: scrollY + top - headerH(), behavior: "instant" });
  const P = F.plate(), v = moving() && F.gap(cur) && P && P.name === format() ? shot(cur, "out") : null;
  dir = -1;
  if (v && playable(v) && !document.hidden) {
    mode = "walk"; takeStage(-1, T); move.v.playbackRate = 1;
    stage.style.opacity = 0; void stage.offsetWidth; stage.style.transition = "opacity .2s"; stage.style.opacity = 1;
  } else { mode = "fade"; phase = "fade"; p = 1; F.resume(); }
  wake();
}
// the visitor asks to go back: through history if the entry is ours, so it doesn't pile up
function goBack() {
  if (history.state && history.state.cave) history.back();
  else { history.replaceState(history.state, "", location.pathname + location.search); leave(); }
}
// a click, tap or key during the move: straight to where it is heading
function skip() {
  if (dir > 0) { if (move) { room.style.opacity = ""; arrived(true); } else arrived(false); }
  else if (dir < 0) left(false, !!move);
}
const under = () => up ? dir !== 0 : dir < 0;              // a move is on

function tick(now) {
  raf = 0;
  const dt = last ? clamp((now - last) / 1000, 0, .05) : 1 / 60; last = now;
  if (!up) return;
  if (phase === "wait") {                                  // let the water part, and the film arrive, before setting off
    const waited = (performance.now() - since) / 1000, v = shot(cur, "in");
    if (v.bad || (!playable(v) && (waited >= WAIT || (waited >= .5 && tooSlow(v, waited))))) {
      abandon(v);
      // the water stays parted until the still picture is there, but not for long
      if ((img.complete && img.naturalWidth) || waited >= 2.2) { mode = "fade"; phase = "fade"; show(1); }
    }
    else if (playable(v) && (F.openness(cur) >= .75 || waited >= .7)) takeStage(1, 0);
  } else if (phase === "fly") {
    const t = time();
    if (t === null) skip();
    else {
      pose(t);
      // the hand-over waits for the film's last picture itself, not for the clock that runs ahead of it
      const last = move.v.ended || (move.seen ? move.seen.t >= (dir > 0 ? T : T / 2) - .005 : dir > 0 ? t >= T - .005 : t <= .01);
      if (held === null && last) { if (dir > 0) arrived(true); else { pose(0); return left(false, false); } }
    }
  } else if (phase === "fade") {
    p = clamp(p + dir * dt / .25, 0, 1); room.style.opacity = p;
    if (dir > 0 && p >= 1) arrived(false);
    else if (dir < 0 && p <= 0) return left(false, false);
  } else if (!dir && seen) { clock += dt; toy.tick(dt); }
  wake();
}
function wake() { if (!raf && up && !document.hidden && (dir || seen)) raf = requestAnimationFrame(tick); }

// ---- wiring ----
let broken = false;
addEventListener("falls:open", e => {
  const { k, how } = e.detail;
  if (k < 0) { if (up) left(true, false); return; }
  if (broken) return;
  try { enter(k, how); e.preventDefault(); }              // if anything fails, the topic opens below as it always did
  catch (err) { console.warn("cave:", err.message); broken = true; up = false; if (move) clearStage(); unlift(); F.resume(); }
});
back.addEventListener("click", goBack);
far.addEventListener("click", goBack);
// during the move every click, tap and key means "get there": nothing under it may be pressed, and the page stays put
let eat = false;
// (a double click on a word must not skip: hence 500 ms before a press counts)
addEventListener("pointerdown", e => { eat = false; if (!under() || performance.now() - since < 500) return; eat = true; e.preventDefault(); e.stopPropagation(); skip(); }, true);
addEventListener("click", e => { if (eat || (under() && e.detail)) { eat = false; e.preventDefault(); e.stopPropagation(); } }, true);
for (const n of ["wheel", "touchmove"]) addEventListener(n, e => { if (under() && e.cancelable) e.preventDefault(); }, { passive: false, capture: true });
// Escape, unless a menu is open and wants it (looked at before site.js closes it)
addEventListener("keydown", e => {
  if (under()) {
    if (e.ctrlKey || e.metaKey || e.altKey || ["Shift", "Control", "Alt", "Meta"].includes(e.key)) return;
    e.preventDefault(); e.stopPropagation(); if (!e.repeat && performance.now() - since >= 250) skip(); return;
  }
  if (e.key !== "Escape" || !up || e.defaultPrevented) return;
  if (document.querySelector("dialog[open], nav .panel:not([hidden])")) return;
  e.preventDefault(); goBack();
}, true);
const roomOf = h => h === "dsp" ? 1 : IDS.indexOf(h);
const onHash = () => {
  const k = roomOf(location.hash.slice(1));
  if (up && k < 0) leave();                                // another room's address is falls.js's business: it asks above
  else if (up && dir < 0 && k === cur) enter(k, "forward");
};
addEventListener("popstate", onHash);
addEventListener("hashchange", onHash);
new ResizeObserver(() => { layout(); }).observe(room);
let size = [innerWidth, innerHeight];
addEventListener("resize", () => {
  const big = innerWidth !== size[0] || Math.abs(innerHeight - size[1]) > 120; size = [innerWidth, innerHeight];
  if (big && up && dir) skip();
  layout();
});
new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; roll(seen && !dir); last = 0; wake(); }).observe(room);
document.addEventListener("visibilitychange", () => {
  last = 0;
  if (document.hidden) { if (up && dir) skip(); roll(false); cancelAnimationFrame(raf); raf = 0; } else { roll(!dir); wake(); }
});
const motion = () => {
  if (!up) return;
  if (still()) { roll(false); if (dir) skip(); if (up) toy.motion(); }
  else { films(); roll(true); due = clock + 9; wake(); }
};
addEventListener("motion-toggle", motion);
reduce.addEventListener("change", motion);

// ---- take over ----
for (const l of lifted) { l.sec.before(l.home); if (l.frame) l.frame.remove(); l.heading.tabIndex = -1; }
col.append(...secs);
box.after(room);
furnish(1);
if (F.opened() >= 0) {                                     // loaded at a room's address: the room at once, no walk
  enter(F.opened(), "hash");
  // (again a moment later: the browser's own jump to the address can come after, and would land among the posts)
  const settle = () => room.scrollIntoView({ block: "start", behavior: "instant" });
  addEventListener("load", () => { settle(); setTimeout(settle, 300); });
}
if (window.__FALLS_TEST) window.__cave = {
  state: () => ({ up, p, u, dir, mode, phase, room: IDS[cur], clock, due, cost, frames, S, ac: !!ac, clips: clips.length, ...toy.state() }),
  voice, sand: () => TOYS[1].sand(),
  offset: k => { move.dx *= k; move.dz *= k; },        // 0: the sheet just where the list's camera sees it
  // stop the move at u seconds (film and sheet), to look at it; null lets it run on
  hold: async t => {
    if (!move) return false;
    held = t; const v = move.v; v.pause(); if (t === null) return true;
    const at = dir > 0 ? t : (T - t) / 2;
    await new Promise(done => { if (Math.abs(v.currentTime - at) < .001 && !v.seeking) return done(); v.addEventListener("seeked", done, { once: true }); v.currentTime = Math.min(at, v.duration - .001); });
    pose(t); return true;
  },
  geometry: () => move && { C: move.C, R0: move.R0, Rc: move.Rc, R1: move.R1, seenAt: move.seenAt, uc: move.uc, g: move.g, matrix: sheet(u).m, dist: sheet(u).dist, film: move.v.currentTime },
};
} catch (e) { console.warn("cave:", e.message); }
})();
