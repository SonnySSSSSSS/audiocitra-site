// Feature loops (the Mix Map capture): load only when near, play only while on screen and the tab is visible.
// Reduced motion: no autoplay; the poster stays and the controls let the visitor play it.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("[data-mixmap] video").forEach(v => {
    v.muted = true;
    if (reduce) { if (!v.closest(".mm-hero")) v.controls = true; return; }
    let on = false, held = null;   // held: null follows the site-wide Pause motion, true / false is this video's own button
    const hero = !!v.closest(".mm-hero"), root = document.documentElement;
    const paused = () => held === true || (held === null && root.classList.contains("still"));
    // the hero loop rests while the projector screen is up; the feature loop gets its own pause button
    const go = () => { if (on && !document.hidden && !paused() && !(hero && root.classList.contains("proj-open"))) { if (v.preload !== "auto") v.preload = "auto"; v.play()?.catch?.(() => {}); } else v.pause(); };
    new IntersectionObserver(([e]) => { on = e.isIntersecting; go(); }, { rootMargin: "100px 0px" }).observe(v);
    document.addEventListener("visibilitychange", go);
    addEventListener("motion-toggle", go); addEventListener("proj-toggle", go);
    if (!hero) {
      const b = document.createElement("button"); b.type = "button"; b.className = "mm-pause";
      const look = () => { const p = paused(); b.textContent = p ? "Play" : "Pause"; b.setAttribute("aria-label", (p ? "Play" : "Pause") + " the Mix Map video"); };
      b.addEventListener("click", () => { held = !paused(); look(); go(); });
      addEventListener("motion-toggle", () => { held = null; look(); go(); }); look();
      v.after(b);
    }
  });
})();
// the hero loop recedes as the page scrolls past the first screen (--hp 0..1), as atrumlab.com's product heroes do
(() => {
  const h = document.querySelector(".mm-hero");
  if (!h || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let q = false;
  const set = () => { q = false; h.style.setProperty("--hp", Math.min(1, Math.max(0, scrollY / innerHeight)).toFixed(3)); };
  addEventListener("scroll", () => { if (!q) { q = true; requestAnimationFrame(set); } }, { passive: true });
  set();
})();
