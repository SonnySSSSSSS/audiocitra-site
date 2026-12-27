// A direct email link remains usable if scripting or the contact service fails.
(() => {
  const forms = new Map();
  for (const link of document.querySelectorAll("[data-beta]")) {
    const article = link.closest("article");
    const name = link.dataset.beta;
    const form = document.getElementById("beta-template").content.firstElementChild.cloneNode(true);
    form.id = "beta-" + article.id;
    form.hidden = true;
    form.querySelector("h2").textContent = name + " beta";
    form.querySelector(".email").href = link.href;
    article.append(form);
    link.href = "#" + form.id;
    link.setAttribute("aria-controls", form.id);
    link.setAttribute("aria-expanded", "false");
    const close = () => {
      form.hidden = true;
      link.setAttribute("aria-expanded", "false");
      history.replaceState(null, "", "#" + article.id);
      link.focus();
    };
    forms.set(form.id, () => {
      form.hidden = false;
      link.setAttribute("aria-expanded", "true");
      form.scrollIntoView({ block: "start" });
      form.elements.email.focus({ preventScroll: true });
    });
    link.addEventListener("click", e => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      if (!form.hidden) return close();
      history.replaceState(null, "", link.hash);
      forms.get(form.id)();
    });
    form.querySelector(".cancel").addEventListener("click", close);
    form.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    const submit = form.querySelector("[type=submit]");
    const status = form.querySelector("[role=status]");
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (submit.disabled) return;
      submit.disabled = true;
      status.textContent = "Sending…";
      const fields = new FormData(form);
      const message = ["Beta request · " + name, fields.get("daw") && "DAW: " + fields.get("daw"), fields.get("notes")].filter(Boolean).join("\n");
      const api = location.hostname === "audiocitra.com" || location.hostname === "www.audiocitra.com"
        ? "https://support.audiocitra.com" : "http://localhost:8787";
      try {
        const res = await fetch(api + "/v1/contact", {
          method:"POST", headers:{"Content-Type":"application/json"},
          body:JSON.stringify({ email:fields.get("email"), message, website:fields.get("website") }),
          signal:AbortSignal.timeout(15000)
        });
        if (!res.ok) throw new Error(String(res.status));
        form.reset();
        status.textContent = name + " beta request sent. Watch your inbox for a reply.";
        submit.textContent = "Request sent";
      } catch (error) {
        submit.disabled = false;
        status.textContent = error.message === "429" ? "Please try again in an hour or use email." : "Couldn’t confirm delivery. Try again or use email.";
      }
    });
  }
  const reveal = () => forms.get(location.hash.slice(1))?.();
  addEventListener("hashchange", reveal);
  addEventListener("load", () => {
    const id = location.hash.slice(1);
    const form = forms.has(id) && document.getElementById(id);
    if (form && !form.hidden && document.activeElement === document.body) {
      form.elements.email.focus({ preventScroll: true });
    }
  }, { once: true });
  reveal();
})();
