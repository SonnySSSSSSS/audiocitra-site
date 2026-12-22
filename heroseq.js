// Front-page heroes as a pre-rendered turn: a room whose <article> carries data-heroseq="3d/hero/<name>-seq" gets, over its still,
// Cycles frames of the same Blender scene rendered at every step of the turn the live models make (seq.json: n frames from
// -turn to +turn degrees of azimuth, the middle one the still's own pose). The pointer picks the frame (as hero3d.js turns its
// model), easing back to the still's pose on leave; on touch screens it sways. The frames are rendered with the display dark;
// the live video (data-seqlive, .webm/.mp4 beside it) is added inside it (screen blend), warped by each frame's homography and
// cut by its mask (masks.webp: the display's visible part per frame, in the video's own coordinates). The still stays the
// page's image: the sequence fades in only once its rest frame has drawn, only in the room that is on, and never for reduced
// motion, without WebGL, or on a slow connection. First the rest frame loads, then the others outward from it.
// Several displays (Akasa, Lahari): data-seqlive lists their videos (space separated), seq.json has frames[i].Hs (one homography
// each) and gains, and the mask sprite carries display k in its channel k (R, G, B).
// seq.json blend "multiply" (Samya, Usma): the frames show lit dials without needles, the videos a dark needle on white.
(() => {
  const rooms = [...document.querySelectorAll(".room[data-heroseq]")]; if (!rooms.length) return;
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  const slow = () => navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || ""));
  const hover = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const state = new Map();

  const VS = "attribute vec2 a;varying vec2 u;void main(){u=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";
  const CH = ["r", "g", "b"];
  const FS = (nd, mul) => `precision highp float;varying vec2 u;uniform sampler2D F,M${CH.slice(0, nd).map((_, k) => ",V" + k).join("")};uniform vec2 S,C;
${CH.slice(0, nd).map((_, k) => `uniform mat3 H${k};uniform float G${k},K${k};`).join("")}
void main(){vec3 f=texture2D(F,u).rgb;vec3 q;vec2 w;
${CH.slice(0, nd).map((c, k) => ` q=H${k}*vec3(u*S,1.);w=q.xy/q.z;
 if(K${k}>0.&&q.z>0.&&w.x>0.&&w.x<1.&&w.y>0.&&w.y<1.){float m=texture2D(M,(C+w)/vec2(COLS,ROWS)).${nd > 1 ? c : "r"};${mul ? `f*=mix(vec3(1.),min(texture2D(V${k},w).rgb*1.01,1.),m);` : `vec3 v=texture2D(V${k},w).rgb*G${k}*m;f=1.-(1.-f)*(1.-v);`}}`).join("\n")}
 gl_FragColor=vec4(f,1.);}`;

  function tex(gl) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  const upload = (gl, t, src) => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); };
  const image = src => new Promise((ok, no) => { const i = new Image(); i.decoding = "async"; i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(i)); i.onerror = no; i.src = src; });

  // the canvas covers the still's box exactly as the still is fitted (object-fit: cover at its object-position), with its mask and filter
  function fit(room, s) {
    const img = room.querySelector(":scope > img"), cs = getComputedStyle(img);
    const rr = room.getBoundingClientRect(), ir = img.getBoundingClientRect();
    Object.assign(s.wrap.style, { left: ir.left - rr.left + "px", top: ir.top - rr.top + "px", width: ir.width + "px", height: ir.height + "px",
      maskImage: cs.maskImage, webkitMaskImage: cs.webkitMaskImage, filter: cs.filter });
    const a = s.meta.size[0] / s.meta.size[1], k = Math.max(ir.width / a, ir.height), w = k * a, h = k;
    const [px, py] = cs.objectPosition.split(" ").map(v => parseFloat(v) / 100);
    Object.assign(s.cv.style, { width: w + "px", height: h + "px", left: (ir.width - w) * (isNaN(px) ? .5 : px) + "px", top: (ir.height - h) * (isNaN(py) ? .5 : py) + "px" });
    const d = Math.min(devicePixelRatio || 1, 2), W = Math.min(s.meta.size[0], Math.round(w * d));
    if (s.cv.width !== W) { s.cv.width = W; s.cv.height = Math.round(W / a); s.dirty = true; }
  }

  async function build(room) {
    if (state.has(room)) return state.get(room);
    const base = room.dataset.heroseq, s = { ready: false, frames: [], cur: -1, pos: 0, goal: 0, dirty: true }; state.set(room, s);
    const meta = s.meta = await fetch(base + "/seq.json").then(r => r.json());
    const N = meta.n, rest = (N - 1) / 2; s.pos = s.goal = rest;
    s.wrap = document.createElement("div"); s.wrap.className = "h3d hseq"; s.wrap.setAttribute("aria-hidden", "true");
    s.cv = document.createElement("canvas"); s.wrap.append(s.cv);
    const gl = s.gl = s.cv.getContext("webgl", { alpha: false, antialias: false, premultipliedAlpha: false });
    if (!gl) { s.dead = true; return s; }
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return o; };
    const pr = s.pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); const lives = (room.dataset.seqlive || "").split(/\s+/).filter(Boolean), ND = s.nd = Math.max(1, meta.displays || 1);
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS(ND, meta.blend === "multiply").replace(/COLS/g, meta.mask.cols.toFixed(1)).replace(/ROWS/g, meta.mask.rows.toFixed(1))));
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const al = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(al); gl.vertexAttribPointer(al, 2, gl.FLOAT, false, 0, 0);
    s.U = n => gl.getUniformLocation(pr, n);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    s.tF = tex(gl); s.tM = tex(gl);
    gl.uniform1i(s.U("F"), 0); gl.uniform1i(s.U("M"), 2);
    gl.uniform2f(s.U("S"), meta.size[0], meta.size[1]);
    const unit = k => k ? 2 + k : 1;                                   // video k on texture unit 1, 3, 4
    s.vids = lives.slice(0, ND).map((src, k) => { const d = { k, src, t: tex(gl), unit: unit(k) }; gl.uniform1i(s.U("V" + k), d.unit);
      gl.uniform1f(s.U("G" + k), (meta.gains || [])[k] || meta.gain || 1); return d; });
    room.querySelector(":scope > img").after(s.wrap); fit(room, s);
    const name = i => `${base}/f_${String(i).padStart(4, "0")}.webp`;
    const [r0, mk] = await Promise.all([image(name(rest)), image(base + "/masks.webp")]);
    s.frames[rest] = r0;
    gl.activeTexture(gl.TEXTURE2); upload(gl, s.tM, mk);
    // the live displays: each its poster first (the video's own first frame), the video once it plays
    for (const d of s.vids) {
      const v = d.video = document.createElement("video"); v.muted = true; v.loop = true; v.playsInline = true; v.preload = "auto"; v.crossOrigin = "anonymous";
      v.src = d.src + (v.canPlayType('video/webm; codecs="vp9"') ? ".webm" : ".mp4");
      image(d.src + ".png").then(p => { if (!d.live) { gl.activeTexture(gl.TEXTURE0 + d.unit); upload(gl, d.t, p); d.ok = true; s.dirty = true; } }).catch(() => {});
      v.addEventListener("playing", () => { d.live = true; d.ok = true; });
    }
    s.tick = 0; s.glow = [...room.querySelectorAll(".room-dream>img")].map(im => { const g = document.createElement("canvas"); g.width = 400; g.height = Math.round(400 / meta.size[0] * meta.size[1]);
      g.className = im.className; return [im, g]; });
    const swap = s.glow; s.glow = swap.map(([, g]) => g); draw(s, true); swap.forEach(([im, g]) => im.replaceWith(g));
    s.ready = true; if (room.classList.contains("on")) on(room);
    // the rest outward from the rest frame, two at a time
    const order = []; for (let d = 1; d <= rest; d++) order.push(rest - d, rest + d);
    const next = () => { const i = order.shift(); if (i === undefined) return; image(name(i)).then(im => { s.frames[i] = im; s.dirty = true; }).catch(() => {}).then(next); };
    next(); next();
    return s;
  }

  // the loaded frame nearest the eased position
  function pick(s) {
    const t = Math.round(s.pos); if (s.frames[t]) return t;
    for (let d = 1; d < s.meta.n; d++) { const a = t - d, b = t + d; if (s.frames[a]) return a; if (s.frames[b]) return b; }
    return -1;
  }
  function draw(s, force) {
    const gl = s.gl, i = pick(s); if (i < 0) return;
    const vids = s.vids.filter(d => d.live && !d.video.paused && d.video.readyState >= 2);
    if (!force && i === s.cur && !s.dirty && !vids.length) return;
    gl.viewport(0, 0, s.cv.width, s.cv.height);
    if (i !== s.cur || s.dirty) { gl.activeTexture(gl.TEXTURE0); upload(gl, s.tF, s.frames[i]); }
    for (const d of vids) { gl.activeTexture(gl.TEXTURE0 + d.unit); upload(gl, d.t, d.video); }
    const f = s.meta.frames[i], c = s.meta.mask.cols, Hs = f.Hs || [f.H];
    for (const d of s.vids) {
      gl.uniformMatrix3fv(s.U("H" + d.k), false, Hs[d.k]);         // column-major: frame pixels -> video uv
      gl.uniform1f(s.U("K" + d.k), d.ok ? 1 : 0);
    }
    gl.uniform2f(s.U("C"), i % c, Math.floor(i / c));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    // the dream's blurred copies (film.js) follow the unit: a small copy of the frame, refreshed on every turn step and now and then for the displays
    if (i !== s.cur || force || !(s.tick = (s.tick + 1) % 4)) for (const g of s.glow) g.getContext("2d").drawImage(s.cv, 0, 0, g.width, g.height);
    s.cur = i; s.dirty = false;
  }

  let raf = 0, t0 = performance.now();
  function loop(t) {
    raf = 0;
    const room = document.querySelector(".room.on[data-heroseq]"), s = room && state.get(room);
    if (!s || !s.ready || s.dead || document.hidden) return;
    const rest = (s.meta.n - 1) / 2, step = (s.meta.n - 1) / (2 * s.meta.turn);
    const pose = room.dataset.heroseqPose;                                   // tests: a fixed turn in degrees
    if (pose !== undefined) s.goal = s.pos = rest + parseFloat(pose) * step;
    else if (!hover) s.goal = rest + Math.sin((t - t0) / 3200) * s.meta.turn * 0.4 * step;
    s.pos += (s.goal - s.pos) * 0.12; if (Math.abs(s.goal - s.pos) < 0.01) s.pos = s.goal;
    draw(s);
    raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

  function on(room) {
    const s = state.get(room); if (!s || !s.ready || s.dead || !room.classList.contains("on")) return;
    s.wrap.classList.add("live"); for (const d of s.vids) d.video.play().catch(() => {}); kick();
  }
  function off(room) {
    const s = state.get(room); if (!s || !s.wrap) return;
    s.wrap.classList.remove("live"); for (const d of s.vids || []) d.video?.pause();   // no video yet while the room is still loading
    if (s.meta) s.pos = s.goal = (s.meta.n - 1) / 2;
  }

  // pointer: the frame turned toward it (the live models' azimuth, -x * turn), back to the still's pose on leave
  rooms.forEach(room => {
    room.addEventListener("pointermove", e => {
      const s = state.get(room); if (!s || !s.ready || e.pointerType !== "mouse") return;
      const r = s.wrap.getBoundingClientRect(), x = Math.max(-1, Math.min(1, (e.clientX - r.left) / r.width * 2 - 1));
      s.goal = (s.meta.n - 1) / 2 * (1 - x); kick();                      // x = +1 is -turn, frame 0
    });
    room.addEventListener("pointerleave", () => { const s = state.get(room); if (s && s.meta) { s.goal = (s.meta.n - 1) / 2; kick(); } });
  });

  function sync() {
    if (mq.matches || slow()) { rooms.forEach(off); return; }
    rooms.forEach(room => {
      if (room.classList.contains("on")) build(room).then(() => on(room)).catch(() => {});
      else off(room);
    });
  }
  const mo = new MutationObserver(sync);
  rooms.forEach(r => mo.observe(r, { attributes: true, attributeFilter: ["class"] }));
  addEventListener("resize", () => state.forEach((s, room) => { if (s.meta && s.cv) { fit(room, s); kick(); } }));
  mq.addEventListener?.("change", sync);
  document.addEventListener("visibilitychange", () => { const r = document.querySelector(".room.on[data-heroseq]"); if (r) document.hidden ? off(r) : on(r); });
  const go = () => sync();
  document.readyState === "complete" ? setTimeout(go, 300) : addEventListener("load", () => setTimeout(go, 300), { once: true });
})();
