// A room as a storybook scene. A room with data-story="3d/story/<name>" plays finished footage over the whole stage: the opening
// (open.*: a book's page turns and the camera goes through it), once per visit and skippable, then a seamless loop (loop.*). The real
// plug-in render is already in the footage, so nothing is layered here. poster.webp is the loop's first frame: it stands in while the
// footage loads and is all that shows for reduced motion, data saving or if playback is refused.
(() => {
  const rooms = [...document.querySelectorAll(".room[data-story]")]; if (!rooms.length) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)"), fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const lean = () => still.matches || (navigator.connection && (navigator.connection.saveData || /2g/.test(navigator.connection.effectiveType || "")));
  const seen = k => { try { return sessionStorage.getItem(k); } catch { return 1; } }, mark = k => { try { sessionStorage.setItem(k, 1); } catch {} };
  const narrow = matchMedia("(max-width:700px)"), cut = () => narrow.matches ? "-m" : "";      // phones get their own crop, centred on the unit
  const make = (tag, o) => Object.assign(document.createElement(tag), o);
  rooms.forEach(room => {
    const dir = room.dataset.story, key = "story:" + dir; let box, loop, open, skip, state = "idle";
    const film = (name, o) => {
      const v = make("video", { muted: true, playsInline: true, preload: "auto", disablePictureInPicture: true, ...o }); v.setAttribute("muted", ""); v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
      for (const [ext, type] of [["webm", 'video/webm; codecs="av01.0.08M.10"'], ["mp4", "video/mp4"]]) v.append(make("source", { src: `${dir}/${name}${cut()}.${ext}?v=s4`, type }));
      return v;
    };
    const on = () => room.classList.contains("on") && !document.hidden;
    function build() {
      box = make("div", { className: "story" }); box.append(make("img", { src: `${dir}/poster${cut()}.webp?v=s4`, alt: "" })); room.prepend(box);
      box.classList.add("live");                                       // dark at once: the room's old still never shows first
      const poster = box.firstChild; poster.addEventListener("error", () => { if (state === "still") room.classList.add("flat"); });
      if (lean()) { state = "still"; return; }
      loop = film("loop", { loop: true }); box.append(loop); loop.addEventListener("playing", () => loop.classList.add("show"), { once: true });
      if (seen(key)) { state = "loop"; return; }
      state = "open"; open = film("open", { className: "book" }); box.append(open); box.classList.add("shut"); room.classList.add("opening");
      skip = make("button", { type: "button", className: "story-skip", textContent: "Skip intro" }); room.append(skip);
      open.addEventListener("playing", () => { open.classList.add("show"); mark(key); }, { once: true });
      open.addEventListener("timeupdate", () => { if (open?.currentTime > 1) box.classList.remove("shut"); }); open.addEventListener("ended", settle); open.lastChild.addEventListener("error", settle); skip.addEventListener("click", settle);
      setTimeout(() => { if (state === "open" && on() && !open.classList.contains("show")) settle(); }, 6000);   // a slow line goes straight to the scene
    }
    function settle() {
      if (state !== "open") return; state = "loop"; box.classList.remove("shut"); const hadFocus = document.activeElement === skip;
      const gone = () => { open?.remove(); open = null; }; skip.remove(); room.classList.remove("opening");
      if (hadFocus) room.querySelector(".room-copy a")?.focus({ preventScroll: true });
      if (on()) loop.play().then(gone, gone); else gone();
    }
    function tick() {
      if (on()) { if (!box) build(); (state === "open" ? open : state === "loop" ? loop : null)?.play().catch(() => state === "open" && settle()); }
      else { open?.pause(); loop?.pause(); }
    }
    new MutationObserver(tick).observe(room, { attributes: true, attributeFilter: ["class"] }); document.addEventListener("visibilitychange", tick);
    still.addEventListener("change", () => { if (still.matches && box) { if (state === "open") settle(); loop?.pause(); loop?.classList.remove("show"); state = "still"; } });
    // the pointer leans the whole picture by a few pixels; the footage is a little larger than the stage
    if (fine) room.addEventListener("pointermove", e => { if (!box || state === "still") return; const r = room.getBoundingClientRect(); box.style.setProperty("--px", ((e.clientX - r.left) / r.width - .5).toFixed(3)); box.style.setProperty("--py", ((e.clientY - r.top) / r.height - .5).toFixed(3)); }, { passive: true });
    tick();
  });
})();
