// Feature loops (the Mix Map capture): load only when near, play only while on screen and the tab is visible.
// Reduced motion: no autoplay; the poster stays and the controls let the visitor play it.
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll("[data-mixmap] video").forEach(v => {
    v.muted = true;
    if (reduce) { v.controls = true; return; }
    let on = false;
    const go = () => { if (on && !document.hidden) { if (v.preload !== "auto") v.preload = "auto"; v.play()?.catch?.(() => {}); } else v.pause(); };
    new IntersectionObserver(([e]) => { on = e.isIntersecting; go(); }, { rootMargin: "100px 0px" }).observe(v);
    document.addEventListener("visibilitychange", go);
  });
})();
