// Feature loops (the Mix Map capture, the section backgrounds): load only when near, play only while on screen and the tab is visible.
// Reduced motion: no autoplay; the poster stays (background loops) or the controls let the visitor play it (the Mix Map card).
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("[data-mixmap] video").forEach(v => {
    v.muted = true;
    if (reduce) { if (!v.closest(".mm-hero,.mm-bg")) v.controls = true; return; }
    let on = false;
    const go = () => { if (on && !document.hidden) { if (v.preload !== "auto") v.preload = "auto"; v.play()?.catch?.(() => {}); } else v.pause(); };
    new IntersectionObserver(([e]) => { on = e.isIntersecting; go(); }, { rootMargin: "100px 0px" }).observe(v);
    document.addEventListener("visibilitychange", go);
  });
})();
// background loops recede as they scroll away (--hp 0..1), as atrumlab.com's product heroes do: the hero from the first
// screen on, a section's loop from when its top passes the middle of the window; only those near the screen are updated
(() => {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const els = [...document.querySelectorAll(".mm-hero,[data-recede]")];
  if (!els.length) return;
  const near = new Set();
  const hp = el => el.classList.contains("mm-hero") ? scrollY / innerHeight : (innerHeight / 2 - el.getBoundingClientRect().top) / innerHeight;
  let q = false;
  const set = () => { q = false; near.forEach(el => el.style.setProperty("--hp", Math.min(1, Math.max(0, hp(el))).toFixed(3))); };
  const io = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? near.add(e.target) : near.delete(e.target)); set(); }, { rootMargin: "100px 0px" });
  els.forEach(el => io.observe(el));
  addEventListener("scroll", () => { if (!q) { q = true; requestAnimationFrame(set); } }, { passive: true, capture: true });   // capture: the projector's screen scrolls inside
})();
