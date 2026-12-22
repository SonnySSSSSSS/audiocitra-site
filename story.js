// A room as a storybook scene. A room with data-story="3d/story/<name>" plays finished footage over the whole stage: the opening
// (open.*: a book's page turns and the camera goes through it), once per visit and skippable, then a seamless loop (loop.*). The real
// plug-in render is already in the footage, so nothing is layered here. poster.webp is the loop's first frame: it stands in while the
// footage loads and is all that shows for reduced motion, data saving or if playback is refused. Once the loop runs, a small corner
// button plays the opening again.
(() => {
  const rooms = [...document.querySelectorAll(".room[data-story]")]; if (!rooms.length) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const lean = () => still.matches || (navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || "")));
  const seen = k => { try { return sessionStorage.getItem(k); } catch { return 1; } }, mark = k => { try { sessionStorage.setItem(k, 1); } catch {} };
  const narrow = matchMedia("(max-width:700px)"), cut = () => narrow.matches ? "-m" : "";      // phones get their own crop, centred on the unit
  const make = (tag, o) => Object.assign(document.createElement(tag), o);
  rooms.forEach(room => {
    const dir = room.dataset.story, key = "story:" + dir; let box, loop, open, skip, replay, size, timer, state = "idle";
    const film = (name, o) => {
      const v = make("video", { muted: true, playsInline: true, preload: "auto", disablePictureInPicture: true, ...o }); v.setAttribute("muted", ""); v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
      for (const [ext, type] of [["webm", 'video/webm; codecs="av01.0.08M.10"'], ["mp4", "video/mp4"]]) v.append(make("source", { src: `${dir}/${name}${size}.${ext}?v=s4`, type }));
      return v;
    };
    const on = () => room.classList.contains("on") && !document.hidden;
    function build() {
      size = cut(); box = make("div", { className: "story" }); box.append(make("img", { src: `${dir}/poster${size}.webp?v=s4`, alt: "" })); room.prepend(box);
      box.classList.add("live");                                       // dark at once: the room's old still never shows first
      const poster = box.firstChild; poster.addEventListener("error", () => { if (state === "still") room.classList.add("flat"); });
      if (lean()) { state = "still"; return; }
      replay = make("button", { type: "button", className: "story-replay", textContent: "↻ Replay intro", hidden: true });
      replay.setAttribute("aria-label", "Replay intro, " + room.getAttribute("aria-label")); room.append(replay);
      replay.addEventListener("click", () => { if (state === "loop" && !lean()) { start(true); tick(); } });
      loop = film("loop", { loop: true }); box.append(loop);
      loop.addEventListener("playing", () => { loop.classList.add("show"); if (state === "loop") replay.hidden = false; });   // only once playback is known to work
      if (seen(key)) state = "loop"; else start(false);
    }
    // One run of the opening. Everything it sets up is tied to its own video `v`, so a late event from an earlier run changes nothing.
    function start(again) {
      const hadFocus = document.activeElement === replay, v = film("open", { className: "book" });
      state = "open"; open = v; loop.pause(); if (again) loop.currentTime = 0;           // the opening ends on the loop's first frame
      box.append(v); box.classList.add("shut"); room.classList.add("opening"); replay.hidden = true;
      skip = make("button", { type: "button", className: "story-skip", textContent: "Skip intro" }); room.append(skip);
      if (hadFocus) skip.focus({ preventScroll: true });
      const done = () => { if (open === v) settle(again); };
      v.addEventListener("playing", () => { v.classList.add("show"); mark(key); }, { once: true });
      v.addEventListener("timeupdate", () => { if (open === v && v.currentTime > 1) box.classList.remove("shut"); });
      v.addEventListener("ended", done); v.lastChild.addEventListener("error", done); skip.addEventListener("click", done);
      timer = setTimeout(() => { if (on() && !v.classList.contains("show")) done(); }, 6000);   // a slow line goes straight to the scene
    }
    function settle(again) {
      if (state !== "open") return; state = "loop"; clearTimeout(timer); box.classList.remove("shut");
      const v = open, hadFocus = document.activeElement === skip; open = null; v.pause();
      const gone = () => { v.remove(); v.replaceChildren(); v.load(); };                 // let go of the file
      skip.remove(); room.classList.remove("opening"); replay.hidden = !(again && loop.classList.contains("show"));
      if (hadFocus) (replay.hidden ? room.querySelector(".room-copy a") : replay)?.focus({ preventScroll: true });
      if (on()) play(loop).then(gone, gone); else gone();
    }
    // Refused playback ends the opening, or takes the replay button away; a play() cut short by pause() is neither.
    function play(v) {
      const p = v.play();
      p.catch(e => { if (e.name === "AbortError") return; if (v === open) settle(); else if (v === loop && state === "loop") replay.hidden = true; });
      return p;
    }
    function tick() {
      if (on()) { if (!box) build(); const v = state === "open" ? open : state === "loop" ? loop : null; if (v) play(v); }
      else { open?.pause(); loop?.pause(); }
    }
    new MutationObserver(tick).observe(room, { attributes: true, attributeFilter: ["class"] }); document.addEventListener("visibilitychange", tick);
    still.addEventListener("change", () => { if (still.matches && box) { if (state === "open") settle(); loop?.pause(); loop?.classList.remove("show"); replay?.remove(); state = "still"; } });
    tick();
  });
})();
