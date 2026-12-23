// A room as a storybook scene. A room with data-story="3d/story/<name>" plays finished footage over the whole stage: the opening
// (open.*: a book's page turns and the camera goes through it), once per visit and skippable, then a seamless loop (loop.*). The real
// plug-in render is already in the footage, so nothing is layered here. poster.webp is the loop's first frame: it stands in while the
// footage loads and is all that shows for reduced motion, data saving or if playback is refused. Once the loop runs, a small corner
// button plays the opening again.
// data-event="1": a second film (event.*) that starts on the loop's first frame and ends on its last one. Now and then it takes the place
// of one pass of the loop: after 1 or 2 passes the first time, then 2 to 5. It is fetched only once the loop runs; if it is late or
// fails, the loop just carries on.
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
    const drop = v => { v.remove(); v.replaceChildren(); v.load(); };                    // let go of the file
    // The event: `left` counts the loop passes before its next turn, `act` is true while it has the stage.
    let ev, act = false, dead = !room.dataset.event, left = 1 + (Math.random() * 2 | 0), last = 0, late;
    // `fn` as the film's last frame reaches the screen: the next film takes a moment to start, so waiting for "ended" would hold that frame.
    function atEnd(v, fn) {
      v.requestVideoFrameCallback?.(function seen(now, m) { if (v.duration - m.mediaTime < .06) fn(); else v.requestVideoFrameCallback(seen); });
    }
    // Called as the loop plays: count the passes, fetch the event in time, and let the loop end only when the event can take over.
    function watch() {
      const t = loop.currentTime; if (t < last - 1) left--; last = t;
      if (state !== "loop" || act || dead || lean() || !loop.classList.contains("show")) return;
      if (!ev) { if (left <= 2) fetchEvent(); }
      else if (ev.paused && ev.currentTime) ev.currentTime = 0;
      else if (loop.loop && ev.paused && !ev.seeking && ev.readyState > 2 && left <= 1 && loop.duration - t > .4) { loop.loop = false; atEnd(loop, takeOver); }
    }
    function fetchEvent() {
      const v = ev = film("event"); box.insertBefore(v, loop.nextSibling);
      const fail = () => { if (ev !== v) return; if (act) bail(); else { dead = true; drop(v); ev = null; } };
      v.addEventListener("error", fail); v.lastChild.addEventListener("error", fail);
      v.addEventListener("ended", () => resume(v));
      v.play().then(() => { if (ev === v && !act) { v.pause(); v.currentTime = 0; } }, () => {});   // a first touch: some browsers buffer nothing until then
    }
    // Hand-overs: the next film starts underneath or on top, and the stage changes only once it is really playing.
    function takeOver() {
      const v = ev; if (act || loop.loop) return;                      // already handed over, or no turn was due
      if (!v || state !== "loop") { loop.loop = true; play(loop); return; }
      act = true; atEnd(v, () => resume(v));
      v.addEventListener("playing", () => { if (act && ev === v) { clearTimeout(late); v.classList.add("show"); loop.pause(); loop.currentTime = last = 0; } }, { once: true });
      late = setTimeout(() => { if (on() && !v.classList.contains("show")) bail(); }, 600);
      play(v);
    }
    function resume(v) {
      if (!act || ev !== v) return;
      act = false; left = 2 + (Math.random() * 4 | 0); loop.loop = true;
      loop.addEventListener("playing", () => { if (!act) stow(v); }, { once: true });
      play(loop);
    }
    // Off the stage; phones let the file go, elsewhere it waits on its first frame for the next turn.
    function stow(v) {
      v.classList.remove("show"); v.pause();
      if (narrow.matches || dead) { drop(v); if (ev === v) ev = null; } else v.currentTime = 0;
    }
    function stopEvent() { clearTimeout(late); act = false; loop.loop = true; last = 0; if (ev) stow(ev); }
    function bail() { dead = true; stopEvent(); if (on() && state === "loop") play(loop); }   // one bad start: no more events this visit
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
      if (room.dataset.event) { loop.addEventListener("timeupdate", watch); loop.addEventListener("ended", takeOver); }
      if (seen(key)) state = "loop"; else start(false);
    }
    // One run of the opening. Everything it sets up is tied to its own video `v`, so a late event from an earlier run changes nothing.
    function start(again) {
      const hadFocus = document.activeElement === replay, v = film("open", { className: "book" });
      state = "open"; open = v; stopEvent(); loop.pause(); if (again) loop.currentTime = 0;   // the opening ends on the loop's first frame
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
      const gone = () => drop(v);
      skip.remove(); room.classList.remove("opening"); replay.hidden = !(again && loop.classList.contains("show"));
      if (hadFocus) (replay.hidden ? room.querySelector(".room-copy a") : replay)?.focus({ preventScroll: true });
      if (on()) play(loop).then(gone, gone); else gone();
    }
    // Refused playback ends the opening, or takes the replay button away; a play() cut short by pause() is neither.
    function play(v) {
      const p = v.play();
      p.catch(e => { if (e.name === "AbortError") return; if (v === open) settle(); else if (v === ev && act) bail(); else if (v === loop && state === "loop") replay.hidden = true; });
      return p;
    }
    function tick() {
      if (on()) { if (!box) build(); const v = state === "open" ? open : state === "loop" ? (act ? ev : loop) : null; if (v) play(v); }
      else { open?.pause(); loop?.pause(); ev?.pause(); }
    }
    new MutationObserver(tick).observe(room, { attributes: true, attributeFilter: ["class"] }); document.addEventListener("visibilitychange", tick);
    still.addEventListener("change", () => { if (still.matches && box) { if (state === "open") settle(); if (loop) stopEvent(); loop?.pause(); loop?.classList.remove("show"); replay?.remove(); state = "still"; } });
    tick();
  });
})();
