// Section background loops (styles: site.css ".bgv"). Load and play only when near the screen and the tab is visible,
// pause off-screen; reduced motion: the poster only. --hp 0..1 makes each loop recede once its section's top passes the
// middle of the window (scroll is caught in capture, so a loop inside a scrolling panel, as the projector's, recedes too).
(() => {
  const boxes = [...document.querySelectorAll(".bgv")];
  if (!boxes.length || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const near = new Set();
  let q = false;
  const recede = () => { q = false; near.forEach(b => b.style.setProperty("--hp", Math.min(1, Math.max(0, (innerHeight / 2 - b.getBoundingClientRect().top) / innerHeight)).toFixed(3))); };
  const play = b => { const v = b.querySelector("video"); if (!v) return;
    if (near.has(b) && !document.hidden && !document.documentElement.classList.contains("still")) { v.muted = true; if (v.preload !== "auto") v.preload = "auto"; v.play()?.catch?.(() => {}); } else v.pause(); };
  const io = new IntersectionObserver(es => { es.forEach(e => { e.isIntersecting ? near.add(e.target) : near.delete(e.target); play(e.target); }); recede(); }, { rootMargin: "100px 0px" });
  boxes.forEach(b => io.observe(b));
  document.addEventListener("visibilitychange", () => boxes.forEach(play));
  addEventListener("motion-toggle", () => boxes.forEach(play));
  addEventListener("scroll", () => { if (!q) { q = true; requestAnimationFrame(recede); } }, { passive: true, capture: true });
})();
