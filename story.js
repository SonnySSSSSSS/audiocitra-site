// A room as a storybook scene. A room with data-story="3d/story/<name>" plays finished footage over the whole stage: the opening
// (open.*: a book's page turns and the camera goes through it), once per visit and skippable, then a seamless loop (loop.*). The real
// plug-in render is already in the footage, so nothing is layered here. poster.webp is the loop's first frame: it stands in while the
// footage loads and is all that shows for reduced motion, data saving or if playback is refused. Once the loop runs, a small corner
// button plays the opening again.
// data-event="1": a second film (event.*) that starts on the loop's first frame and ends on its last one. Now and then it takes the place
// of one pass of the loop: after 1 or 2 passes the first time, then 2 to 5. It is fetched only once the loop runs; if it is late or
// fails, the loop just carries on.
// A room with a .versions switch holds two scenes: its own, and the one its second button names (data-story). A change plays a
// finished changeover film beside the second scene (to.* there, back.* home again) over the running loop, which ends on the other loop's
// first frame. Until the clouds or leaves cover the picture it is painted through its coverage (*-matte.webp: one frame's alpha per
// cell, four to a row), so the old loop shows wherever they have not arrived: nothing is ever cross-faded. The opening belongs to the
// first scene. #<data-v> links to a version; the choice is kept in localStorage. data-lead: film frames to start past (to / back only).
// data-pairs="1" on a version button: its folder holds its own changeover films, from-<id> and to-<id>, one pair for every other version.
// data-open="1": that version has an opening of its own (open.* in its folder). data-tag: the cache tag of a folder's files.
// With more than two versions nothing is fetched ahead until a button gets the pointer, the focus or a touch.
(() => {
  const rooms = [...document.querySelectorAll(".room[data-story]")]; if (!rooms.length) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const lean = () => still.matches || document.documentElement.classList.contains("still") || (navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || "")));
  const seen = k => { try { return sessionStorage.getItem(k); } catch { return 1; } }, mark = k => { try { sessionStorage.setItem(k, 1); } catch {} };
  const narrow = matchMedia("(max-width:700px)"), cut = () => narrow.matches ? "-m" : "";      // phones get their own crop, centred on the unit
  const make = (tag, o) => Object.assign(document.createElement(tag), o);
  const warm = [];
  const touch = ctrl => {
    const i = warm.indexOf(ctrl);
    if (i > 0) warm.splice(i, 1);
    if (i !== 0) warm.unshift(ctrl);
    while (warm.length > 2) warm.pop().evict();
  };
  rooms.forEach(room => {
    const dir = room.dataset.story, key = "story:" + dir; let box, loop, open, skip, replay, size, timer, state = "idle";
    let evicted = false, resumeOpen = null, openAgain = false;
    // The versions: `want` is the one chosen (the buttons show it at once), `shown` the one on the stage.
    const sw = room.querySelector(".versions"), still0 = room.querySelector(":scope>img"), store = "version:" + room.id;
    const vers = sw ? [...sw.querySelectorAll("button[data-v]")].map((b, i) => ({ b, id: b.dataset.v, dir: b.dataset.story || dir, tag: b.dataset.tag || (b.dataset.story ? "a2" : room.dataset.tag || "s5"), pairs: b.dataset.pairs === "1", open: !i || b.dataset.open === "1", alt: b.dataset.alt || still0.alt, still: b.dataset.still, lead: (+b.dataset.lead || 0) / 24 })) : [{ dir, tag: room.dataset.tag || "s5", open: true }];
    const linked = () => vers.findIndex(v => v.id && "#" + v.id === location.hash);
    const kept = () => { try { return localStorage.getItem(store); } catch { return null; } };
    let want = Math.max(0, linked() >= 0 ? linked() : vers.findIndex(v => v.id && v.id === kept())), shown = want, change, spare, early;
    const film = (name, o, { dir, tag } = vers[shown]) => {
      const v = make("video", { muted: true, playsInline: true, preload: "auto", disablePictureInPicture: true, ...o }); v.setAttribute("muted", ""); v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
      for (const [ext, type] of [["webm", 'video/webm; codecs="av01.0.08M.10"'], ["mp4", "video/mp4"]]) v.append(make("source", { src: `${dir}/${name}${size}.${ext}?v=${tag}`, type }));
      return v;
    };
    const on = () => room.classList.contains("on") && !document.hidden;
    const drop = v => { v.remove(); v.replaceChildren(); v.load(); };                    // let go of the file
    // The event: `left` counts the loop passes before its next turn, `act` is true while it has the stage.
    let ev, act = false, dead = !room.dataset.event, left = 1 + (Math.random() * 2 | 0), last = 0, late;
    // `fn` as the film's last frame reaches the screen: the next film takes a moment to start, so waiting for "ended" would hold that frame.
    function atEnd(v, fn) {
      v.requestVideoFrameCallback?.(function seen(now, m) { if (!v.isConnected) return; if (v.duration - m.mediaTime < .06) fn(); else v.requestVideoFrameCallback(seen); });
    }
    // Called as the loop plays: count the passes, fetch the event in time, and let the loop end only when the event can take over.
    function watch(e) {
      if (!loop || (e && e.currentTarget !== loop) || !on()) return;
      const t = loop.currentTime; if (t < last - 1) left--; last = t;
      if (state !== "loop" || act || dead || lean() || !loop.classList.contains("show")) return;
      if (!ev) { if (left <= 2) fetchEvent(); }
      else if (ev.paused && ev.currentTime) ev.currentTime = 0;
      else if (loop.loop && ev.paused && !ev.seeking && ev.readyState > 2 && left <= 1 && loop.duration - t > .4) { const l = loop; l.loop = false; atEnd(l, () => takeOver(l)); }
    }
    function fetchEvent() {
      const v = ev = film("event"); box.insertBefore(v, loop.nextSibling);
      const fail = () => { if (ev !== v) return; if (act) bail(); else { dead = true; drop(v); ev = null; } };
      v.addEventListener("error", fail); v.lastChild.addEventListener("error", fail);
      v.addEventListener("ended", () => resume(v));
      v.play().then(() => { if (ev === v && !act) { v.pause(); v.currentTime = 0; } }, () => {});   // a first touch: some browsers buffer nothing until then
    }
    // Hand-overs: the next film starts underneath or on top, and the stage changes only once it is really playing.
    function takeOver(src) {
      const l = src instanceof Event ? src.currentTarget : src;
      if (!loop || (l && l !== loop)) return;
      const v = ev; if (act || loop.loop) return;                      // already handed over, or no turn was due
      if (!v || state !== "loop" || !on()) { loop.loop = true; if (on() && state === "loop") play(loop); return; }
      act = true; atEnd(v, () => resume(v));
      v.addEventListener("playing", () => { if (act && ev === v && loop) { clearTimeout(late); v.classList.add("show"); loop.pause(); loop.currentTime = last = 0; } }, { once: true });
      late = setTimeout(() => { if (on() && ev === v && !v.classList.contains("show")) bail(); }, 600);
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
    function ensureMedia(defer) {
      if (!replay) {
        replay = make("button", { type: "button", className: "story-replay", textContent: "↻ Replay intro", hidden: true });
        replay.setAttribute("aria-label", "Replay intro, " + room.getAttribute("aria-label")); room.append(replay);
        replay.addEventListener("click", () => { if (state === "loop" && !lean() && vers[shown].open && !change) { start(true); tick(); } });
      }
      if (!loop) {
        loop = loopFor(shown, defer ? { preload: "none" } : undefined); box.append(loop);
        if (room.dataset.event) { loop.addEventListener("timeupdate", watch); loop.addEventListener("ended", takeOver); }
      }
    }
    function warmLoop() {
      if (loop && loop.preload !== "auto" && on() && !lean()) { loop.preload = "auto"; loop.load(); }
    }
    function build() {
      if (linked() >= 0) { want = linked(); face(); }
      shown = want; size = cut(); box = make("div", { className: "story" }); box.append(make("img", { src: poster0(shown), alt: "" })); room.prepend(box);
      box.classList.add("live");                                       // dark at once: the room's old still never shows first
      const poster = box.firstChild;
      poster.addEventListener("error", () => {                         // a second version's own still failed: its plain render stands in
        const v = vers[shown]; if (v.still && !poster.src.endsWith(v.still)) poster.src = v.still; else if (state === "still") room.classList.add("flat");
      });
      if (lean()) { state = "still"; return; }
      const willOpen = vers[shown].open && !seen(seenKey());
      ensureMedia(willOpen);
      if (!willOpen) state = "loop"; else start(false);   // a version with an opening plays it once a visit
    }
    function seenKey() { return "story:" + vers[shown].dir; }
    function poster0(n) { return `${vers[n].dir}/poster${size}.webp?v=${vers[n].tag}`; }
    function loopFor(n, o) {
      const v = film("loop", { loop: true, ...o }, vers[n]);
      v.addEventListener("playing", () => { if (v !== loop) return; v.classList.add("show"); tools(); if (vers.length === 2) { clearTimeout(early); early = setTimeout(prefetch, 800); } });   // only once playback is known to work
      return v;
    }
    // Replay belongs to the versions with an opening, and only once their loop is known to play.
    function tools() { if (replay) replay.hidden = !(state === "loop" && vers[shown].open && want === shown && !change && loop.classList.contains("show")); }
    // One run of the opening. Everything it sets up is tied to its own video `v`, so a late event from an earlier run changes nothing.
    function start(again, resumeAt = 0) {
      const hadFocus = document.activeElement === replay, v = film("open", { className: "book" });
      openAgain = !!again; state = "open"; open = v; stopEvent(); loop.pause(); if (again && !resumeAt) loop.currentTime = 0;   // the opening ends on the loop's first frame
      box.append(v); box.classList.add("shut"); room.classList.add("opening"); replay.hidden = true;
      skip = make("button", { type: "button", className: "story-skip", textContent: "Skip intro" }); room.append(skip);
      if (hadFocus) skip.focus({ preventScroll: true });
      if (resumeAt > 0) {
        const seek = () => { if (open === v) v.currentTime = resumeAt; };
        if (v.readyState >= 1) seek(); else v.addEventListener("loadedmetadata", seek, { once: true });
      }
      const done = () => { if (open === v) settle(again); };
      const visit = seenKey(); v.addEventListener("playing", () => { if (open === v) { v.classList.add("show"); mark(visit); } }, { once: true });
      v.addEventListener("timeupdate", () => { if (open === v && v.currentTime > 1) { box.classList.remove("shut"); warmLoop(); } });
      v.addEventListener("ended", done); v.lastChild.addEventListener("error", done); skip.addEventListener("click", done);
      timer = setTimeout(() => { if (open === v && on() && !v.classList.contains("show")) done(); }, 6000);   // a slow line goes straight to the scene
    }
    function settle(again) {
      if (state !== "open") return; state = "loop"; resumeOpen = null; clearTimeout(timer); timer = null; box.classList.remove("shut");
      const v = open, hadFocus = document.activeElement === skip; open = null; v.pause();
      const gone = () => drop(v);
      skip?.remove(); skip = null; room.classList.remove("opening"); replay.hidden = !(again && vers[shown].open && want === shown && loop.classList.contains("show"));
      if (hadFocus) (replay.hidden ? room.querySelector(".room-copy a") : replay)?.focus({ preventScroll: true });
      if (on() && !lean()) { if (loop.preload !== "auto") loop.preload = "auto"; play(loop).then(gone, gone); } else gone();
    }
    function restore() {
      evicted = false;
      if (lean()) { state = "still"; return; }
      if (shown !== want) { shown = want; box.firstChild.src = poster0(shown); resumeOpen = null; }
      if (resumeOpen) {
        const { time, again } = resumeOpen; resumeOpen = null;
        ensureMedia(true); start(again, time);
      } else {
        ensureMedia(false); state = "loop";
      }
    }
    function evict() {
      if (!box || evicted) return;
      evicted = true;
      clearTimeout(early); early = null;
      clearTimeout(timer); timer = null;
      clearTimeout(late); late = null;
      if (change) { const c = change; change = null; end(c); drop(c.next); }
      unspare();
      if (ev) { const v = ev; ev = null; act = false; drop(v); }
      act = false; dead = !room.dataset.event; left = 1 + (Math.random() * 2 | 0); last = 0;
      if (open) {
        if (state === "open") resumeOpen = { time: open.currentTime || 0, again: openAgain };
        const v = open; open = null; v.pause(); drop(v);
        skip?.remove(); skip = null;
        box.classList.remove("shut"); room.classList.remove("opening");
      }
      if (loop) { const v = loop; loop = null; v.pause(); drop(v); }
      if (replay) replay.hidden = true;
      state = lean() ? "still" : "idle";
    }
    const ctrl = { evict };
    // Refused playback ends the opening, or takes the replay button away; a play() cut short by pause() is neither.
    function play(v) {
      const p = v.play();
      p.catch(e => { if (e.name === "AbortError") return; if (v === open) settle(); else if (v === ev && act) bail(); else if (v === loop && state === "loop") replay.hidden = true; });
      return p;
    }
    function tick() {
      if (on()) {
        touch(ctrl);
        if (!box) build(); else if (evicted) restore(); else if (state === "still" && !lean()) { syncMotion(); return; }
        if (state === "loop" && !act && loop && !loop.loop && loop.ended) loop.loop = true;
        const v = state === "open" ? open : state === "loop" ? (act ? ev : loop) : null;
        if (v) play(v);
      } else {
        if (change) jump();
        unspare(); clearTimeout(early); early = null; open?.pause(); loop?.pause(); ev?.pause();   // left mid-change: land on the chosen version
      }
    }
    // ---- versions -------------------------------------------------------------------------------------------------------------
    // The chosen version's marks: buttons, the still's description, memory.
    function face() {
      vers.forEach((v, i) => v.b.setAttribute("aria-pressed", i === want)); still0.alt = vers[want].alt;
    }
    function choose(n) {
      if (n < 0 || n === want) return;
      want = n; face(); try { localStorage.setItem(store, vers[n].id); } catch {}
      if (on() && (location.hash === "#" + room.id || linked() >= 0)) history.replaceState(null, "", "#" + vers[n].id);
      if (!box) return;
      if (state === "open") settle();
      go();
    }
    // The changeover from version a to version b: whose folder holds it, what it is called, and how far in it starts.
    function turnOf(a, b) {
      if (vers[b].pairs) return { at: vers[b], name: "from-" + vers[a].id, lead: 0 };
      if (vers[a].pairs) return { at: vers[a], name: "to-" + vers[b].id, lead: 0 };
      return { at: vers[b].dir !== dir ? vers[b] : vers[a], name: vers[b].dir !== dir ? "to" : "back", lead: vers[b].lead };
    }
    // One changeover's three files: the film, its coverage and the loop it ends on.
    function fetchChange(n) {
      const { at, name, lead } = turnOf(shown, n);
      return { from: shown, n, lead, turn: film(name, { className: "turn" }, at), next: loopFor(n), matte: make("img", { src: `${at.dir}/${name}-matte${size}.webp?v=${at.tag}` }) };
    }
    // Fetched ahead: with two versions, the other one, once this loop runs or the switch is reached; with more, only the one reached.
    function prefetch(n) {
      if (vers.length === 2) n = 1 - shown;
      if (!sw || n === undefined || n === shown || !box || change || state !== "loop" || !on() || lean() || (spare?.from === shown && spare.n === n)) return;
      unspare(); spare = fetchChange(n);
      box.append(spare.next, spare.turn);
      for (const v of [spare.turn, spare.next]) v.play().then(() => { if (change?.turn !== v && change?.next !== v && loop !== v) { v.pause(); v.currentTime = 0; } }, () => {});
    }
    function unspare() { if (spare) { drop(spare.turn); drop(spare.next); spare = null; } }
    function go() {
      // A film already on the stage runs to its end (then comes back here); one that has not appeared yet is simply withdrawn.
      if (change) { if (change.n === want || change.began) return; const c = change; change = null; end(c); drop(c.next); }
      tools();
      if (want === shown) { if (state === "loop" && on() && !lean()) play(loop); return; }
      if (state !== "loop" || !on() || lean() || !loop.classList.contains("show")) return jump();
      const n = want;
      if (spare?.from !== shown || spare.n !== n) { unspare(); spare = fetchChange(n); box.append(spare.next, spare.turn); }
      const c = change = { ...spare, at: 0, stuck: 0 }, v = c.turn, lead = c.lead; spare = null; tools(); box.classList.add("turning");
      const fail = () => { if (change === c) jump(); };
      v.addEventListener("error", fail); v.lastChild.addEventListener("error", fail); c.matte.addEventListener("error", fail);
      v.addEventListener("ended", () => land(c));
      v.addEventListener("playing", () => { if (change !== c || c.began) return; c.began = true; atEnd(v, () => land(c)); });
      const run = () => {
        if (change !== c) return;
        if (!v.readyState) return v.addEventListener("loadedmetadata", run, { once: true });
        if (!c.matte.complete) return c.matte.addEventListener("load", run, { once: true });
        if (!c.matte.naturalWidth) return fail();
        paint(c); v.currentTime = lead; play(v);
      };
      v.pause(); run();
      // a film that never starts, or stops on the way, gives up its turn to the still
      c.watch = setInterval(() => {
        c.stuck = v.currentTime === c.at ? c.stuck + 1 : 0; c.at = v.currentTime;
        // one still loading gets about 6 s (the old loop runs meanwhile); one that stops with its data in hand, about 1 s
        if (change === c && !c.landing && c.stuck >= (c.began && v.readyState > 2 ? 3 : 15)) fail();
      }, 400);
    }
    // Film only where its coverage is, redrawn each screen frame; once the coverage is complete the film itself takes over.
    function paint(c, t) {
      if (change !== c || c.landing) return;
      // the time of the very frame on screen where the browser can tell it, so the coverage is never a frame off
      const again = () => c.turn.requestVideoFrameCallback ? c.turn.requestVideoFrameCallback((now, f) => paint(c, f.mediaTime)) : requestAnimationFrame(() => paint(c));
      const v = c.turn, m = c.matte;
      if (v.readyState < 2) return again();
      const cv = c.paint ||= make("canvas", { className: "turn", width: Math.min(v.videoWidth, 1280) });
      if (!cv.isConnected) { cv.height = Math.round(cv.width * v.videoHeight / v.videoWidth); cv.setAttribute("aria-hidden", "true"); box.append(cv); }
      const w = m.naturalWidth / 4, h = Math.round(w * v.videoHeight / v.videoWidth), k = t === undefined ? Math.floor(v.currentTime * 24) : Math.round(t * 24);
      if (k >= Math.round(m.naturalHeight / h) * 4) { v.classList.add("show"); cv.remove(); loop.pause(); return; }   // covered: the old loop rests underneath
      const g = cv.getContext("2d");
      g.globalCompositeOperation = "copy"; g.drawImage(v, 0, 0, cv.width, cv.height);
      g.globalCompositeOperation = "destination-in"; g.drawImage(m, (k % 4) * w, Math.floor(k / 4) * h, w, h, 0, 0, cv.width, cv.height);
      again();
    }
    // Take a changeover off the stage.
    function end(c) { clearInterval(c.watch); clearTimeout(c.late); c.paint?.remove(); c.paint = null; c.matte = null; drop(c.turn); box?.classList.remove("turning"); }
    // The changeover's last frame is the new loop's first: start that loop underneath, and uncover it once it is really playing.
    function land(c) {
      if (change !== c || c.landing) return; c.landing = true; clearInterval(c.watch); c.turn.classList.add("show"); c.paint?.remove();
      const next = c.next, done = () => { if (change !== c) return; change = null; take(next, c.n); end(c); go(); prefetch(); };
      next.addEventListener("playing", done, { once: true }); c.late = setTimeout(done, 700);
      next.currentTime = 0; play(next);
    }
    // Put version n's loop on the stage.
    function take(next, n) {
      const old = loop; shown = n; loop = next; box.firstChild.src = poster0(n);
      if (!next.paused && next.readyState > 2) next.classList.add("show");   // no frame yet: the still stays until it plays
      if (old !== next) drop(old);
      tools();
    }
    // No film (still picture, a failed or stalled one, or the room was left): straight to the chosen version.
    function jump() {
      const c = change; let next = c?.next; change = null;
      if (c) end(c);
      if (shown === want) { if (next) drop(next); tools(); return; }
      if (!loop) { shown = want; box.firstChild.src = poster0(want); return; }    // reduced motion or data saving: the stills swap
      if (next && c.n !== want) { drop(next); next = null; }
      unspare(); next ||= loopFor(want);
      if (!next.isConnected) box.insertBefore(next, loop.nextSibling);
      next.classList.remove("show"); take(next, want);
      if (state === "loop" && on() && !lean()) play(loop); else { loop.pause(); }
    }
    if (sw) {
      face(); sw.hidden = false;
      vers.forEach((v, i) => {
        v.b.addEventListener("click", () => choose(i));
        for (const t of ["pointerenter", "focus", "touchstart"]) v.b.addEventListener(t, () => prefetch(i), { passive: true });
      });
      if (vers.length === 2) for (const t of ["pointerenter", "focusin"]) sw.addEventListener(t, () => prefetch());
      addEventListener("hashchange", () => choose(linked()));
    }
    function syncMotion() {
      if (lean()) {
        if (!box) return;
        clearTimeout(early); early = null;
        if (evicted) { resumeOpen = null; state = "still"; return; }
        if (state === "open") settle();
        if (change) jump();
        unspare();
        if (loop) stopEvent();
        loop?.pause(); loop?.classList.remove("show");
        if (replay) replay.hidden = true;
        state = "still";
        return;
      }
      if (state === "still" && box) {
        room.classList.remove("flat");
        if (evicted || !on()) return;
        ensureMedia();
        if (loop && loop.preload !== "auto") loop.preload = "auto";
        state = "loop";
        if (shown !== want) jump(); else tick();
      }
    }
    new MutationObserver(tick).observe(room, { attributes: true, attributeFilter: ["class"] }); document.addEventListener("visibilitychange", tick);
    still.addEventListener("change", syncMotion);
    addEventListener("motion-toggle", syncMotion);
    tick();
  });
})();
