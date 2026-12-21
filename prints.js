// Two taped prints, one on top of the other (Laya, Samya: one per edition). The one behind is a button that brings it to the front.
(() => {
  document.querySelectorAll(".prints").forEach(box => {
    const swap = () => box.classList.toggle("flip"), back = () => box.querySelector(box.classList.contains("flip") ? ".print:first-child" : ".print:last-child");
    const sync = () => box.querySelectorAll(".print").forEach(p => { const b = p === back(); p.tabIndex = b ? 0 : -1; p.setAttribute("role", b ? "button" : "figure"); b ? p.setAttribute("aria-label", "Show " + p.querySelector("figcaption").textContent) : p.removeAttribute("aria-label"); });
    box.addEventListener("click", e => { if (e.target.closest(".print") === back()) { swap(); sync(); } });
    box.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target === back()) { e.preventDefault(); swap(); sync(); back().previousElementSibling?.focus?.(); } });
    sync();
  });
})();
