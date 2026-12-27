// Audio Citra shared inline lab trigger & floating toy popover controller.
// Registers no globals other than window.acToys (shared with toys-a.js / toys-b.js).
(() => {
  const toys = (window.acToys = window.acToys || {});
  const HOVER_OPEN_MS = 240;
  const LEAVE_CLOSE_MS = 360;
  const MARGIN = 8;
  const GAP = 8;
  const PYOING_ID = "spring";
  const PYOING_SRC = "audio/pyoing.mp3";
  const PYOING_COOLDOWN_MS = 3000;

  let pyoingAudio = null;
  let pyoingInFlight = false;
  let lastPyoingAt = 0;

  const isPyoing = (id) => id === PYOING_ID;

  const emitDiscovery = (id) => {
    try {
      window.dispatchEvent(new CustomEvent("ac-discovery", { detail: { id } }));
    } catch {}
  };

  const getPyoingAudio = () => {
    if (pyoingAudio) return pyoingAudio;
    if (typeof Audio !== "function") return null;
    try {
      const a = new Audio(PYOING_SRC);
      a.preload = "auto";
      pyoingAudio = a;
    } catch {
      return null;
    }
    return pyoingAudio;
  };

  const stopPyoing = () => {
    if (!pyoingAudio) return;
    try {
      pyoingAudio.pause();
      pyoingAudio.currentTime = 0;
    } catch {}
  };

  const triggerPyoing = () => {
    emitDiscovery(PYOING_ID);
    if (isDemoPlaying()) return;
    if (pyoingInFlight) return;
    if (Date.now() - lastPyoingAt < PYOING_COOLDOWN_MS) return;

    const audio = getPyoingAudio();
    if (!audio) return;

    try {
      if (!audio.paused) audio.pause();
      audio.currentTime = 0;
    } catch {}

    let res;
    try {
      res = audio.play();
    } catch {
      return;
    }

    if (res && typeof res.then === "function") {
      pyoingInFlight = true;
      res.then(
        () => {
          pyoingInFlight = false;
          if (isDemoPlaying()) {
            stopPyoing();
            return;
          }
          lastPyoingAt = Date.now();
        },
        () => {
          pyoingInFlight = false;
        }
      );
    } else {
      lastPyoingAt = Date.now();
    }
  };

  const reducedMQ = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  const isReduced = () =>
    Boolean(reducedMQ.matches) ||
    document.documentElement.classList.contains("still");

  const isDemoPlaying = () => {
    const media = document.querySelectorAll("audio, video");
    for (let i = 0; i < media.length; i++) {
      const m = media[i];
      if (!m.paused && !m.ended && !m.muted && m.readyState > 0) return true;
    }
    return Boolean(document.querySelector('.try-play[aria-pressed="true"]'));
  };

  let active = null; // { id, trigger, pop, host, ac, cleanup, parent }
  let openTimer = 0;
  let closeTimer = 0;
  let pendingTrigger = null;
  let pointerInPop = false;
  let pointerInTrigger = false;
  let lastPointerDownType = "";
  let suppressFocusOpen = null;

  const suppressFocusFor = (btn) => {
    suppressFocusOpen = btn;
    setTimeout(() => {
      if (suppressFocusOpen === btn) suppressFocusOpen = null;
    }, 0);
  };

  const clearOpenTimer = () => {
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = 0;
    }
    pendingTrigger = null;
  };

  const clearCloseTimer = () => {
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = 0;
    }
  };

  const triggerFrom = (target) => {
    if (!(target instanceof Element)) return null;
    const btn = target.closest(".lab-trigger[data-lab]");
    return btn instanceof HTMLButtonElement ? btn : null;
  };

  const positionPopover = () => {
    if (!active) return;
    const { trigger, pop } = active;
    if (!trigger.isConnected) {
      closePopover(false);
      return;
    }
    const tr = trigger.getBoundingClientRect();
    const vw = document.documentElement.clientWidth || window.innerWidth;
    const vh = document.documentElement.clientHeight || window.innerHeight;

    // If trigger scrolled completely off-screen, close cleanly.
    if (tr.bottom < -4 || tr.top > vh + 4 || tr.right < -4 || tr.left > vw + 4) {
      closePopover(false);
      return;
    }

    pop.style.left = "0px";
    pop.style.top = "0px";
    const pr = pop.getBoundingClientRect();
    const pw = pr.width || 336;
    const ph = pr.height || 160;

    // Prefer centering horizontally over trigger, clamped to viewport.
    let left = tr.left + tr.width / 2 - pw / 2;
    left = Math.max(MARGIN, Math.min(left, vw - pw - MARGIN));

    // Prefer above trigger if it fits, else below if it fits, else side with more room.
    const spaceAbove = tr.top - MARGIN - GAP;
    const spaceBelow = vh - tr.bottom - MARGIN - GAP;
    let top;
    if (spaceAbove >= ph) {
      top = tr.top - ph - GAP;
    } else if (spaceBelow >= ph) {
      top = tr.bottom + GAP;
    } else if (spaceAbove >= spaceBelow) {
      top = Math.max(MARGIN, tr.top - ph - GAP);
    } else {
      top = Math.min(vh - ph - MARGIN, tr.bottom + GAP);
    }

    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  };

  const teardownActive = () => {
    if (!active) return;
    const prev = active;
    active = null;
    try {
      prev.ac.abort();
    } catch {}
    if (typeof prev.cleanup === "function") {
      try {
        prev.cleanup();
      } catch {}
    }
    prev.host.replaceChildren();
    prev.pop.remove();
    prev.trigger.setAttribute("aria-expanded", "false");
    pointerInPop = false;
  };

  const closePopover = (restoreFocus = false) => {
    clearOpenTimer();
    clearCloseTimer();
    if (!active) return;
    const btn = active.trigger;
    const focusWasInside = active.pop.contains(document.activeElement);
    teardownActive();
    if (restoreFocus && focusWasInside && btn.isConnected) {
      suppressFocusFor(btn);
      try {
        btn.focus({ preventScroll: true });
      } catch {}
    }
  };

  const scheduleClose = () => {
    clearCloseTimer();
    closeTimer = setTimeout(() => {
      closeTimer = 0;
      if (!active) return;
      if (pointerInPop || pointerInTrigger) return;
      const ae = document.activeElement;
      if (ae && (active.pop.contains(ae) || ae === active.trigger)) return;
      closePopover(false);
    }, LEAVE_CLOSE_MS);
  };

  const openPopover = (trigger, { sound = false, keyboard = false } = {}) => {
    const id = trigger.dataset.lab;
    if (!id) return;
    const toy = toys[id];
    if (typeof toy !== "function") return;

    clearOpenTimer();
    clearCloseTimer();
    teardownActive();

    const parent = trigger.closest("dialog[open]") || document.body;
    const pop = document.createElement("div");
    pop.className = "lab-pop";
    pop.setAttribute("role", "region");
    const label = (trigger.textContent || id).trim();
    pop.setAttribute("aria-label", label);
    pop.dataset.lab = id;

    const reduced = isReduced();
    if (reduced) pop.classList.add("is-reduced");

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "lab-x";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.textContent = "\u00d7";

    const host = document.createElement("div");
    host.className = "lab-host";

    pop.append(closeBtn, host);
    parent.append(pop);

    const ac = new AbortController();
    const { signal } = ac;

    active = {
      id,
      trigger,
      pop,
      host,
      ac,
      cleanup: null,
      parent,
      ignoreFocusScroll: Boolean(keyboard),
    };
    if (keyboard) {
      const guard = active;
      requestAnimationFrame(() => {
        if (active === guard) guard.ignoreFocusScroll = false;
      });
    }
    trigger.setAttribute("aria-expanded", "true");

    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      closePopover(true);
    }, { signal });

    pop.addEventListener("pointerenter", () => {
      pointerInPop = true;
      clearCloseTimer();
    }, { signal });

    pop.addEventListener("pointerleave", () => {
      pointerInPop = false;
      scheduleClose();
    }, { signal });

    pop.addEventListener("focusin", () => {
      clearCloseTimer();
    }, { signal });

    pop.addEventListener("focusout", () => {
      scheduleClose();
    }, { signal });

    const ctx = {
      reduced,
      sound: Boolean(sound) && !isDemoPlaying(),
      canPlaySound: () => !isDemoPlaying(),
      button: trigger,
      signal,
      close: () => closePopover(true),
    };

    try {
      const ret = toy(host, ctx);
      if (typeof ret === "function" && active && active.ac === ac) {
        active.cleanup = ret;
      }
    } catch {
      closePopover(false);
      return;
    }

    positionPopover();
    if (!active || active.pop !== pop) return;
    if (reduced) {
      pop.classList.add("is-open");
    } else {
      requestAnimationFrame(() => {
        if (active && active.pop === pop) pop.classList.add("is-open");
      });
    }

    emitDiscovery(id);
  };

  // Initialize aria attributes on existing triggers without layout shift.
  const initTriggers = () => {
    let hasSpring = false;
    document.querySelectorAll(".lab-trigger[data-lab]").forEach((btn) => {
      if (!btn.hasAttribute("aria-expanded")) {
        btn.setAttribute("aria-expanded", "false");
      }
      if (isPyoing(btn.dataset.lab)) hasSpring = true;
    });
    if (hasSpring) getPyoingAudio();
  };

  // Pointer hover / leave delegation.
  document.addEventListener("pointerdown", (e) => {
    lastPointerDownType = e.pointerType || "";
    if (!active) return;
    const t = e.target;
    if (t instanceof Node && (active.pop.contains(t) || active.trigger.contains(t))) {
      return;
    }
    closePopover(false);
  }, true);

  document.addEventListener("pointerover", (e) => {
    if (e.pointerType === "touch") return;
    const btn = triggerFrom(e.target);
    if (!btn) return;
    if (isPyoing(btn.dataset.lab)) {
      closePopover(false);
      triggerPyoing();
      return;
    }
    if (active && active.trigger === btn) {
      pointerInTrigger = true;
      clearCloseTimer();
      return;
    }
    if (pendingTrigger === btn) return;
    clearOpenTimer();
    pendingTrigger = btn;
    openTimer = setTimeout(() => {
      openTimer = 0;
      const target = pendingTrigger;
      pendingTrigger = null;
      if (target && target.isConnected) {
        pointerInTrigger = true;
        openPopover(target, { sound: false });
      }
    }, HOVER_OPEN_MS);
  });

  document.addEventListener("pointerout", (e) => {
    if (e.pointerType === "touch") return;
    const btn = triggerFrom(e.target);
    if (!btn) return;
    const rel = e.relatedTarget;
    if (rel instanceof Node && btn.contains(rel)) return;
    if (pendingTrigger === btn) clearOpenTimer();
    if (active && active.trigger === btn) {
      pointerInTrigger = false;
      scheduleClose();
    }
  });

  // Keyboard focus opens visually (no sound).
  document.addEventListener("focusin", (e) => {
    const btn = triggerFrom(e.target);
    if (!btn) return;
    if (isPyoing(btn.dataset.lab)) return;
    if (suppressFocusOpen === btn) {
      suppressFocusOpen = null;
      return;
    }
    if (lastPointerDownType === "mouse" || lastPointerDownType === "touch") return;
    clearCloseTimer();
    if (active && active.trigger === btn) return;
    openPopover(btn, { sound: false, keyboard: true });
  });

  document.addEventListener("focusout", (e) => {
    const btn = triggerFrom(e.target);
    if (!btn) return;
    if (active && active.trigger === btn) scheduleClose();
  });

  // Deliberate click / Enter / Space activates (or replays) with sound allowed.
  document.addEventListener("click", (e) => {
    const btn = triggerFrom(e.target);
    if (!btn) return;
    lastPointerDownType = "";
    e.preventDefault();
    if (isPyoing(btn.dataset.lab)) {
      closePopover(false);
      triggerPyoing();
      return;
    }
    openPopover(btn, { sound: true, keyboard: e.detail === 0 });
  });

  const getFocusable = (root) =>
    Array.from(
      root.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    ).filter((el) => el.offsetParent !== null || el === document.activeElement);

  // Escape closes lab popover without closing enclosing projector dialog;
  // Tab moves from trigger into popover and returns sensibly.
  document.addEventListener("keydown", (e) => {
    lastPointerDownType = "";
    if (!active) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      closePopover(true);
      return;
    }
    if (e.key === "Tab") {
      const ae = document.activeElement;
      const focusables = getFocusable(active.pop);
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (ae === active.trigger && !e.shiftKey) {
        e.preventDefault();
        first.focus({ preventScroll: true });
      } else if (ae === first && e.shiftKey) {
        e.preventDefault();
        suppressFocusFor(active.trigger);
        active.trigger.focus({ preventScroll: true });
      } else if (ae === last && !e.shiftKey) {
        e.preventDefault();
        const btn = active.trigger;
        closePopover(false);
        if (btn.isConnected) {
          suppressFocusFor(btn);
          btn.focus({ preventScroll: true });
        }
      }
    }
  }, true);

  // Stop active toy and PYOING when an unmuted audio/video demo starts playing.
  document.addEventListener("play", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLMediaElement)) return;
    if (t.muted || t.ended) return;
    stopPyoing();
    if (active) closePopover(false);
  }, true);

  document.addEventListener("volumechange", (e) => {
    const t = e.target;
    if (!(t instanceof HTMLMediaElement)) return;
    if (!t.paused && !t.ended && !t.muted && t.readyState > 0) {
      stopPyoing();
      if (active) closePopover(false);
    }
  }, true);

  // Scroll outside the popover, resize, room/page transitions close or reposition.
  window.addEventListener("scroll", (e) => {
    if (!active) return;
    const t = e.target;
    if (t instanceof Node && active.pop.contains(t)) return;
    if (active.ignoreFocusScroll) {
      active.ignoreFocusScroll = false;
      positionPopover();
      return;
    }
    closePopover(false);
  }, { capture: true, passive: true });

  window.addEventListener("resize", () => {
    if (!active) return;
    positionPopover();
  }, { passive: true });

  window.addEventListener("proj-toggle", () => closePopover(false));
  window.addEventListener("hashchange", () => closePopover(false));
  window.addEventListener("popstate", () => closePopover(false));
  window.addEventListener("pagehide", () => closePopover(false));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) closePopover(false);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTriggers, { once: true });
  } else {
    initTriggers();
  }
})();
