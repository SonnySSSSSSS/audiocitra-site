// Homepage rooms: one plug-in per screen, stepped sideways with arrows, keys, swipe or the strip.
// Without JS the rooms simply stack, so every plug-in stays reachable.
(() => {
  const box = document.querySelector(".rooms"); if (!box) return;
  const rooms = [...box.querySelectorAll(".room")], n = rooms.length;
  const bar = box.querySelector(".room-bar"), pos = box.querySelector(".room-pos"), strip = box.querySelector(".room-strip");
  const peek = box.querySelector(".room-peek");
  // The counter is visual only; this hidden line tells screen readers which room is showing, by name and status.
  const say = Object.assign(document.createElement("p"), { className: "sr" }); say.setAttribute("aria-live", "polite");
  pos.removeAttribute("aria-live"); pos.setAttribute("aria-hidden", "true"); box.append(say);
  box.classList.add("js"); bar.hidden = false; peek.hidden = false;
  const name = r => r.getAttribute("aria-label");
  // What a room is, in words: its kicker without the number ("Mix utility · Out now · Free for now").
  const about = r => (r.querySelector(".room-kick")?.textContent || "").replace(/^\d+\s*·\s*/, "").split("·").map(t => t.trim()).filter(Boolean).join(", ");
  const tabs = rooms.map((r, k) => {
    const li = document.createElement("li"), b = document.createElement("button");
    b.type = "button"; b.textContent = name(r); b.style.setProperty("--c", r.style.getPropertyValue("--c"));
    b.dataset.status = r.dataset.status || "";
    if (r.dataset.status === "out") b.setAttribute("aria-label", name(r) + ", " + about(r));
    else if (r.dataset.status === "soon") b.setAttribute("aria-label", name(r) + ", not out yet");
    b.addEventListener("click", () => show(k)); li.append(b); strip.append(li); return b;
  });
  // A link names a room, or one version of it (#solid: the room with that button in its switch).
  const at = h => rooms.findIndex(r => "#" + r.id === h || [...r.querySelectorAll(".versions [data-v]")].some(b => "#" + b.dataset.v === h));
  let i = Math.max(0, at(location.hash));
  function show(k, quiet) {
    i = (k + n) % n;
    rooms.forEach((r, j) => { const on = j === i; r.classList.toggle("on", on); r.inert = !on; r.setAttribute("aria-hidden", !on); });
    tabs.forEach((b, j) => b.setAttribute("aria-current", j === i));
    const r = rooms[i], nx = rooms[(i + 1) % n];
    box.style.setProperty("--c", r.style.getPropertyValue("--c"));
    pos.textContent = i ? String(i).padStart(2, "0") + " / " + String(n - 1).padStart(2, "0") : "Home";
    say.textContent = i ? `${name(r)}: ${about(r)}. ${i} of ${n - 1}.` : "Home";
    stopSound();
    const pimg = nx.querySelector("img");
    const peekImg = peek.querySelector("img");
    peekImg.sizes = "140px"; peekImg.srcset = pimg.srcset; peekImg.src = pimg.src;
    peek.querySelector("span").textContent = name(nx);
    peek.style.setProperty("--pc", nx.style.getPropertyValue("--c"));
    peek.setAttribute("aria-label", "Next: " + name(nx));
    if (!quiet) history.replaceState(null, "", i ? "#" + r.id : location.pathname);
  }
  box.querySelector(".prev").addEventListener("click", () => show(i - 1));
  box.querySelector(".next").addEventListener("click", () => show(i + 1));
  peek.addEventListener("click", () => show(i + 1));
  // In-page links such as "Start with Tulā" point at a room.
  box.addEventListener("click", e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const k = at(a.getAttribute("href")); if (k < 0) return;
    e.preventDefault(); show(k);
  });
  // Arrow keys step the rooms only when nothing else wants them: focus on the page itself or inside the rooms.
  addEventListener("keydown", e => {
    const f = document.activeElement;
    if (e.altKey || e.ctrlKey || e.metaKey || (f && f !== document.body && !box.contains(f)) || /INPUT|TEXTAREA|SELECT/.test(f?.tagName)) return;
    if (e.key === "ArrowRight") { show(i + 1); e.preventDefault(); }
    else if (e.key === "ArrowLeft") { show(i - 1); e.preventDefault(); }
  });
  let x0 = null, y0 = 0;
  box.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  box.addEventListener("touchend", e => {
    if (x0 == null) return; const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(i + (dx < 0 ? 1 : -1));
  }, { passive: true });
  addEventListener("hashchange", () => { const k = at(location.hash); if (k >= 0) show(k, true); });
  // Hear it: a dry / processed player in each room that has a clip (audio/clips.json). Switching keeps the playhead;
  // changing room stops it.
  const ICON = { play: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9.5-5.5z" fill="currentColor"/></svg>',
    pause: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/></svg>' };
  const players = [];
  function stopSound() { players.forEach(p => p.stop()); }
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopSound(); });
  addEventListener("pagehide", stopSound);
  const hears = [...box.querySelectorAll(".room-hear[data-clip]")];
  if (hears.length) fetch("audio/clips.json?v=data7").then(r => r.ok ? r.json() : []).then(all => hears.forEach(el => {
    const c = all.find(x => x.id === el.dataset.clip); if (!c) { el.remove(); return; }
    const plug = name(el.closest(".room")) === "Home" ? c.plugin.replace("Akasa", "Ākāśa").replace("Galana", "Gālana") : name(el.closest(".room"));
    const title = c.title.replace(/\s+\S\s+/, " · ");
    el.innerHTML = `<button class="hear-play" type="button" aria-label="Play ${plug} · ${title}">${ICON.play}</button>
      <span class="hear-t"><b>Hear ${plug}</b> ${title}</span>
      <span class="seg" role="group" aria-label="Dry or ${plug}"><button type="button" aria-pressed="true" data-k="dry">Dry</button><button type="button" aria-pressed="false" data-k="wet">${plug}</button></span>
      <audio preload="none" src="audio/${c.dry}"></audio><audio preload="none" src="audio/${c.wet}"></audio>`;
    const [dry, wet] = el.querySelectorAll("audio"), btn = el.querySelector(".hear-play"); let cur = dry;
    const look = on => { btn.innerHTML = on ? ICON.pause : ICON.play; btn.setAttribute("aria-label", `${on ? "Pause" : "Play"} ${plug} · ${title}`); el.classList.toggle("playing", on); };
    const p = { stop() { dry.pause(); wet.pause(); look(false); } }; players.push(p);
    btn.addEventListener("click", () => {
      if (cur.paused) { stopSound(); dry.preload = wet.preload = "auto"; cur.play().then(() => look(true), () => look(false)); }
      else { cur.pause(); look(false); }
    });
    [dry, wet].forEach(a => a.addEventListener("ended", () => look(false)));
    el.querySelectorAll(".seg button").forEach(b => b.addEventListener("click", () => {
      const next = b.dataset.k === "wet" ? wet : dry; if (next === cur) return;
      el.querySelectorAll(".seg button").forEach(x => x.setAttribute("aria-pressed", x === b));
      const playing = !cur.paused, t = cur.currentTime; cur.pause();
      try { next.currentTime = t; } catch {}
      cur = next; if (playing) next.play().catch(() => look(false));
    }));
  })).catch(() => hears.forEach(el => el.remove()));

  show(i, true);
  // A deep link (#tula) should open the room, not scroll the page past it: the browser's own jump to the anchor comes later.
  if (i) { scrollTo(0, 0); addEventListener("load", () => { if (scrollY < 200) scrollTo(0, 0); }, { once: true }); }
  requestAnimationFrame(() => requestAnimationFrame(() => box.classList.add("ready")));
})();
