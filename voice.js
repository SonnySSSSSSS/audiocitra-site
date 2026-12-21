// Interactive voice Easter eggs for index.html and tula.html.
// No global side effects, no layout shifts, no requests unless data-sample is set.
(() => {
  "use strict";

  const FOOT_LINE = "No hardware was harmed in the making of these plug-ins. My sleep schedule, however..";
  const EGG_PAGES = () => {
    const seg = (location.pathname.replace(/\/+$/, "").split("/").pop() || "index.html").toLowerCase();
    const file = seg.includes(".") ? seg : seg + ".html";
    return file === "index.html" || file === "tula.html";
  };

  const reduceMQ = matchMedia("(prefers-reduced-motion: reduce)");
  const isStill = () => reduceMQ.matches || document.documentElement.classList.contains("still");

  let stage = null;
  const stageHost = () => document.querySelector("dialog.proj[open]") || document.body;
  const syncStageParent = () => {
    if (!stage) return;
    const host = stageHost();
    if (stage.parentElement !== host) host.append(stage);
  };
  const getStage = () => {
    if (!stage) {
      stage = document.querySelector(".voice-stage") || document.createElement("div");
      stage.className = "voice-stage";
      stage.setAttribute("aria-hidden", "true");
    }
    syncStageParent();
    return stage;
  };

  const activeCleanups = new Set();
  const clearTransient = () => {
    for (const fn of [...activeCleanups]) fn();
    activeCleanups.clear();
  };

  const registerCleanup = (el, ms, extra) => {
    let done = false;
    let timer = null;
    const finish = () => {
      if (done) return;
      done = true;
      if (timer) clearTimeout(timer);
      activeCleanups.delete(finish);
      if (extra) extra();
      if (el && el.parentNode) el.remove();
    };
    activeCleanups.add(finish);
    timer = setTimeout(finish, ms);
    return finish;
  };

  const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

  const placeProp = (el, rect, estW, estH, preferAbove = true) => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 10;
    const bottomReserve = document.body.classList.contains("home") ? 72 : 14;
    let left = rect.left + rect.width / 2 - estW / 2;
    left = clamp(left, pad, vw - estW - pad);
    let top = preferAbove ? rect.top - estH - 10 : rect.bottom + 10;
    if (top < pad) top = rect.bottom + 10;
    if (top + estH > vh - bottomReserve) top = Math.max(pad, rect.top - estH - 10);
    top = clamp(top, pad, vh - estH - pad);
    el.style.left = Math.round(left) + "px";
    el.style.top = Math.round(top) + "px";
  };

  const starSvg = (fourPoint = true) =>
    fourPoint
      ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1l2.3 8.7L23 12l-8.7 2.3L12 23l-2.3-8.7L1 12l8.7-2.3z"/></svg>'
      : '<svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><circle cx="6" cy="6" r="4"/></svg>';

  const eqKnobSvg = () => `
    <svg class="voice-eq-knob" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill="#18221e" stroke="#80d8bc" stroke-width="1.2" stroke-opacity=".55"/>
      <g stroke="#d8b878" stroke-width="1.4" stroke-linecap="round" opacity=".8">
        <line x1="24" y1="5" x2="24" y2="8.5" transform="rotate(-135 24 24)"/>
        <line x1="24" y1="5" x2="24" y2="8.5" transform="rotate(-90 24 24)"/>
        <line x1="24" y1="5" x2="24" y2="8.5" transform="rotate(-45 24 24)"/>
        <line x1="24" y1="5" x2="24" y2="8.5" transform="rotate(0 24 24)"/>
        <line x1="24" y1="5" x2="24" y2="8.5" transform="rotate(45 24 24)"/>
        <line x1="24" y1="5" x2="24" y2="8.5" transform="rotate(90 24 24)"/>
        <line x1="24" y1="5" x2="24" y2="8.5" transform="rotate(135 24 24)"/>
      </g>
      <g class="voice-eq-dial">
        <circle cx="24" cy="24" r="13" fill="#232b27" stroke="#d8b878" stroke-width="1.4"/>
        <circle cx="24" cy="24" r="9" fill="#141917"/>
        <line x1="24" y1="12.5" x2="24" y2="20" stroke="#80d8bc" stroke-width="2.4" stroke-linecap="round"/>
      </g>
    </svg>`;

  const miniKnobSvg = (cls = "") => `
    <svg viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="15.5" fill="#1f1b17" stroke="#ffb35c" stroke-width="1.2" stroke-opacity=".6"/>
      <g class="${cls}">
        <circle cx="18" cy="18" r="10.5" fill="#2d261f" stroke="#d8b878" stroke-width="1.1"/>
        <line x1="18" y1="9" x2="18" y2="15" stroke="#ffb35c" stroke-width="2.2" stroke-linecap="round"/>
      </g>
    </svg>`;

  const crystalDialSvg = () => `
    <svg class="voice-crystal-dial" viewBox="0 0 44 44" aria-hidden="true">
      <defs>
        <radialGradient id="voice-citra-g" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stop-color="#fff3dc"/>
          <stop offset="48%" stop-color="#e8b04a"/>
          <stop offset="100%" stop-color="#8c621d" stop-opacity=".2"/>
        </radialGradient>
      </defs>
      <circle cx="22" cy="22" r="20" fill="#1c150c" stroke="#e8b04a" stroke-width="1.2" stroke-opacity=".8"/>
      <g class="voice-crystal-ring">
        <path d="M22 4l4 10-4-2-4 2zM40 22l-10 4 2-4-2-4zM22 40l-4-10 4 2 4-2zM4 22l10-4-2 4 2 4z" fill="#e8b04a" opacity=".88"/>
        <path d="M34.7 9.3l-5.2 9.4-1.4-2.8-2.8-1.4zM34.7 34.7l-9.4-5.2 2.8-1.4 1.4-2.8zM9.3 34.7l5.2-9.4 1.4 2.8 2.8 1.4zM9.3 9.3l9.4 5.2-2.8 1.4-1.4 2.8z" fill="#fff3dc" opacity=".7"/>
      </g>
      <circle cx="22" cy="22" r="9.5" fill="url(#voice-citra-g)" stroke="#fff3dc" stroke-width=".9"/>
      <polygon points="22,14 28,22 22,30 16,22" fill="#fff3dc" opacity=".85"/>
    </svg>`;

  // Optional audio support for Shunya data-sample (no request unless attribute is set later).
  let hasGesture = false;
  let sampleAudio = null;
  let sampleSrc = "";

  const markGesture = () => { hasGesture = true; };
  addEventListener("pointerdown", markGesture, { capture: true, passive: true });
  addEventListener("keydown", markGesture, { capture: true, passive: true });

  const anyDemoPlaying = () => {
    const audios = document.querySelectorAll("audio");
    for (const a of audios) {
      if (a !== sampleAudio && !a.paused && !a.ended) return true;
    }
    return false;
  };

  document.addEventListener("play", e => {
    if (sampleAudio && e.target !== sampleAudio && e.target?.tagName === "AUDIO") {
      try { sampleAudio.pause(); } catch {}
    }
  }, true);

  const playOptionalSample = btn => {
    const src = (btn.getAttribute("data-sample") || "").trim();
    if (!src || !hasGesture || anyDemoPlaying()) return;
    if (sampleAudio && sampleSrc === src && !sampleAudio.paused && !sampleAudio.ended) return;
    if (!sampleAudio || sampleSrc !== src) {
      sampleAudio = new Audio(src);
      sampleAudio.preload = "none";
      sampleSrc = src;
    }
    sampleAudio.volume = 0.2;
    try { sampleAudio.currentTime = 0; } catch {}
    const p = sampleAudio.play();
    if (p && typeof p.catch === "function") p.catch(() => {});
  };

  // --- Egg handlers ---
  const triggerSpace = btn => {
    playOptionalSample(btn);
    btn.classList.add("is-active");
    const rect = btn.getBoundingClientRect();
    const still = isStill();
    const root = getStage();

    if (!still) {
      const text = btn.textContent.trim();
      const cs = getComputedStyle(btn);
      for (let i = 0; i < 3; i++) {
        const g = document.createElement("span");
        g.className = "voice-space-ghost";
        g.textContent = text;
        g.style.left = Math.round(rect.left) + "px";
        g.style.top = Math.round(rect.top) + "px";
        g.style.font = cs.font;
        g.style.setProperty("--d", i * 160 + "ms");
        g.style.setProperty("--dx", (72 + i * 38) + "px");
        g.style.setProperty("--dy", (-24 - i * 16) + "px");
        root.append(g);
        registerCleanup(g, 2400 + i * 160);
      }

      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const palette = ["#ffffff", "#cfeef9", "#5fb0cc", "#ffe9b8"];
      const count = 16;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const dist = 48 + Math.random() * 96;
        const st = document.createElement("span");
        st.className = "voice-star";
        st.innerHTML = starSvg(i % 2 === 0);
        st.style.left = Math.round(cx + (Math.random() - 0.5) * rect.width * 0.6) + "px";
        st.style.top = Math.round(cy + (Math.random() - 0.5) * 10) + "px";
        st.style.setProperty("--s", (5 + Math.random() * 7).toFixed(1) + "px");
        st.style.setProperty("--sc", palette[i % palette.length]);
        st.style.setProperty("--vx", Math.round(Math.cos(angle) * dist) + "px");
        st.style.setProperty("--vy", Math.round(Math.sin(angle) * dist * 0.72) + "px");
        st.style.setProperty("--dur", (1.1 + Math.random() * 0.85).toFixed(2) + "s");
        st.style.setProperty("--d", Math.round(Math.random() * 240) + "ms");
        root.append(st);
        registerCleanup(st, 2200);
      }
    }

    const holder = document.createElement("span");
    registerCleanup(holder, still ? 1400 : 2100, () => btn.classList.remove("is-active"));
  };

  const triggerEleven = btn => {
    const rect = btn.getBoundingClientRect();
    const still = isStill();
    const el = document.createElement("div");
    el.className = "voice-prop voice-eq-pop";
    el.innerHTML = `${eqKnobSvg()}<span class="voice-eq-readout"><b>${still ? "111" : "11"}</b><small>gain</small></span>`;
    placeProp(el, rect, 118, 56, true);
    getStage().append(el);

    let raf = null;
    if (!still) {
      const numEl = el.querySelector("b");
      const start = performance.now();
      const dur = 1280;
      const tick = now => {
        const t = Math.min(1, (now - start) / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        const val = Math.round(11 + eased * 100);
        numEl.textContent = String(val);
        if (t < 1) raf = requestAnimationFrame(tick);
        else numEl.textContent = "111!";
      };
      raf = requestAnimationFrame(tick);
    }

    registerCleanup(el, still ? 1800 : 2550, () => {
      if (raf) cancelAnimationFrame(raf);
    });
  };

  const triggerPreamps = btn => {
    const rect = btn.getBoundingClientRect();
    const still = isStill();
    const el = document.createElement("div");
    el.className = "voice-prop voice-usma-note";
    el.textContent = "26?";
    placeProp(el, rect, 64, 42, true);
    getStage().append(el);
    registerCleanup(el, still ? 1700 : 2200);
  };

  const triggerClip = btn => {
    const rect = btn.getBoundingClientRect();
    const still = isStill();
    const segs = 12;
    const el = document.createElement("div");
    el.className = "voice-prop voice-clip-meter";
    el.innerHTML = `
      <div class="voice-clip-head"><span>Input</span><span class="voice-clip-led">Clip</span></div>
      <div class="voice-clip-bars">${Array.from({ length: segs }, () => '<span class="voice-clip-seg"></span>').join("")}</div>
      <div class="voice-clip-foot"><span>-18</span><span>0</span><span class="voice-clip-db">+6.4 dB</span></div>`;
    placeProp(el, rect, 152, 62, true);
    getStage().append(el);

    const bars = [...el.querySelectorAll(".voice-clip-seg")];
    const dbEl = el.querySelector(".voice-clip-db");
    const paint = level => {
      bars.forEach((b, i) => {
        b.classList.remove("is-g", "is-a", "is-r");
        if (i < level) b.classList.add(i < 6 ? "is-g" : i < 9 ? "is-a" : "is-r");
      });
    };

    // Smooth ~2.4 Hz modulation into red (well below any rapid flashing threshold).
    const levels = [10, 12, 11, 12, 12];
    const dbs = ["+2.8 dB", "+6.4 dB", "+4.1 dB", "+7.2 dB", "+8.0 dB"];
    paint(still ? 12 : levels[0]);
    if (still) dbEl.textContent = "+6.4 dB";

    let step = 0;
    const iv = still ? null : setInterval(() => {
      step = (step + 1) % levels.length;
      paint(levels[step]);
      dbEl.textContent = dbs[step];
    }, 420);

    registerCleanup(el, still ? 1800 : 2450, () => {
      if (iv) clearInterval(iv);
    });
  };

  const triggerKnob = btn => {
    const rect = btn.getBoundingClientRect();
    const still = isStill();
    const el = document.createElement("div");
    el.className = "voice-prop voice-knob-duo";
    el.innerHTML = `${miniKnobSvg("voice-knob-a")}<span class="voice-knob-extra"><span class="voice-knob-plus">+1</span>${miniKnobSvg("")}</span>`;
    placeProp(el, rect, 106, 46, true);
    getStage().append(el);
    registerCleanup(el, still ? 1700 : 2250);
  };

  const triggerBlind = btn => {
    if (btn._voiceBlindBusy) return;
    btn._voiceBlindBusy = true;
    const original = btn._voiceOriginalText || btn.textContent;
    btn._voiceOriginalText = original;

    const w = btn.getBoundingClientRect().width;
    if (w > 0) btn.style.minWidth = Math.ceil(w) + "px";

    const setWord = word => {
      btn.classList.remove("is-active");
      const span = document.createElement("span");
      span.className = "voice-blind-word";
      span.textContent = word;
      btn.textContent = "";
      btn.append(span);
      void btn.offsetWidth;
      btn.classList.add("is-active");
    };

    const timers = [];
    const restore = () => {
      timers.forEach(clearTimeout);
      btn.textContent = original;
      btn.style.minWidth = "";
      btn.classList.remove("is-active");
      btn._voiceBlindBusy = false;
      activeCleanups.delete(restore);
    };
    activeCleanups.add(restore);

    const still = isStill();
    const stepMs = still ? 750 : 880;
    setWord("Probably");
    timers.push(setTimeout(() => setWord("Possibly"), stepMs));
    timers.push(setTimeout(restore, stepMs * 2.15));
  };

  const spawnSparklesAround = (root, cx, cy, rx, ry, count) => {
    const palette = ["#fff3dc", "#ffd97d", "#e8b04a", "#d8b878"];
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const dist = 28 + Math.random() * 52;
      const sp = document.createElement("span");
      sp.className = "voice-sparkle";
      sp.innerHTML = starSvg(true);
      sp.style.left = Math.round(cx + Math.cos(a) * rx) + "px";
      sp.style.top = Math.round(cy + Math.sin(a) * ry) + "px";
      sp.style.setProperty("--s", (8 + Math.random() * 9).toFixed(1) + "px");
      sp.style.setProperty("--sc", palette[i % palette.length]);
      sp.style.setProperty("--vx", Math.round(Math.cos(a) * dist) + "px");
      sp.style.setProperty("--vy", Math.round(Math.sin(a) * dist) + "px");
      sp.style.setProperty("--dur", (0.95 + Math.random() * 0.65).toFixed(2) + "s");
      sp.style.setProperty("--d", Math.round(Math.random() * 260) + "ms");
      root.append(sp);
      registerCleanup(sp, 1950);
    }
  };

  const triggerCrystal = btn => {
    const rect = btn.getBoundingClientRect();
    const still = isStill();
    const root = getStage();

    // Always show miniature Citra crystal dial next to the text.
    const badge = document.createElement("div");
    badge.className = "voice-prop voice-crystal-badge";
    badge.innerHTML = `${crystalDialSvg()}<span class="voice-crystal-label">Citra<b>Meter</b></span>`;
    placeProp(badge, rect, 118, 50, true);
    root.append(badge);
    registerCleanup(badge, still ? 1900 : 2550);

    if (!still) {
      const br = badge.getBoundingClientRect();
      spawnSparklesAround(root, br.left + 25, br.top + br.height / 2, 16, 16, 12);

      // If the real Citra skin image is visibly on screen, sparkle around its meter too.
      const imgs = document.querySelectorAll('img[src*="citra"]');
      for (const img of imgs) {
        const r = img.getBoundingClientRect();
        if (r.width > 120 && r.height > 80 && r.bottom > 0 && r.top < window.innerHeight) {
          spawnSparklesAround(root, r.left + r.width * 0.5, r.top + r.height * 0.48, Math.min(90, r.width * 0.22), Math.min(58, r.height * 0.2), 14);
          break;
        }
      }
    }
  };

  const EGGS = {
    space: triggerSpace,
    eleven: triggerEleven,
    preamps: triggerPreamps,
    clip: triggerClip,
    knob: triggerKnob,
    blind: triggerBlind,
    crystal: triggerCrystal
  };

  const DISCOVERY_IDS = {
    space: "home-space",
    eleven: "home-eleven",
    preamps: "home-preamps",
    clip: "home-clip",
    knob: "home-knob",
    blind: "tula-blind",
    crystal: "tula-crystal"
  };

  const emitDiscovery = id => {
    if (!id) return;
    window.dispatchEvent(new CustomEvent("ac-discovery", { detail: { id } }));
  };

  // --- Wire inline triggers ---
  const wiredTriggers = new WeakSet();
  const bindTrigger = btn => {
    if (wiredTriggers.has(btn)) return;
    const key = (btn.dataset.egg || "").toLowerCase();
    if (!EGGS[key]) return;
    wiredTriggers.add(btn);

    let armed = true;
    let lastAt = 0;

    const fire = (fromClick = false) => {
      const now = Date.now();
      if (!fromClick && !armed) return;
      if (now - lastAt < 280) {
        if (fromClick && btn.hasAttribute("data-sample")) playOptionalSample(btn);
        return;
      }
      lastAt = now;
      armed = false;
      EGGS[key](btn);
      emitDiscovery(DISCOVERY_IDS[key]);
    };

    btn.addEventListener("pointerenter", e => {
      if (e.pointerType === "mouse") fire(false);
    });
    btn.addEventListener("pointerleave", e => {
      if (e.pointerType === "mouse") armed = true;
    });
    btn.addEventListener("focus", () => {
      let kv = true;
      try { kv = btn.matches(":focus-visible"); } catch {}
      if (kv) fire(false);
    });
    btn.addEventListener("blur", () => {
      armed = true;
    });
    btn.addEventListener("click", () => {
      fire(true);
    });
  };

  const scanTriggers = () => {
    document.querySelectorAll(".voice-trigger[data-egg]").forEach(bindTrigger);
  };

  // --- Footer copyright Easter egg (index.html and tula.html only) ---
  let footWired = false;
  let footNoteEl = null;
  let footCleanup = null;

  const showFootNote = trigger => {
    if (footCleanup) { footCleanup(); footCleanup = null; }
    const rect = trigger.getBoundingClientRect();
    const note = document.createElement("div");
    note.className = "voice-prop voice-foot-note";
    note.id = "voice-foot-note";
    note.setAttribute("role", "status");
    note.setAttribute("aria-live", "polite");
    note.textContent = FOOT_LINE;
    getStage().append(note);
    const nr = note.getBoundingClientRect();
    placeProp(note, rect, nr.width || 300, nr.height || 52, true);
    footNoteEl = note;
    footCleanup = registerCleanup(note, isStill() ? 3200 : 3650, () => {
      if (footNoteEl === note) footNoteEl = null;
      trigger.removeAttribute("aria-describedby");
    });
    trigger.setAttribute("aria-describedby", note.id);
  };

  const wireFooter = () => {
    if (footWired || !EGG_PAGES()) return true;
    const footer = document.querySelector("footer");
    if (!footer) return false;
    const firstSpan = footer.querySelector(".wrap > span");
    if (!firstSpan || firstSpan.querySelector("a, button")) return false;
    const label = firstSpan.textContent.trim();
    if (!label) return false;

    const btn = document.createElement("button");
    btn.type = "button";
    firstSpan.id = "voice-copyright";
    btn.className = "voice-foot-trigger";
    btn.textContent = label;
    btn.setAttribute("aria-label", label + ". Easter egg.");
    firstSpan.textContent = "";
    firstSpan.append(btn);
    footWired = true;
    if (location.hash === "#voice-copyright") {
      firstSpan.scrollIntoView({ block: "center" });
    }

    let armed = true;
    let lastAt = 0;
    const fire = (fromClick = false) => {
      const now = Date.now();
      if (!fromClick && !armed) return;
      if (now - lastAt < 280) return;
      lastAt = now;
      armed = false;
      showFootNote(btn);
      emitDiscovery("foot-copyright");
    };

    btn.addEventListener("pointerenter", e => {
      if (e.pointerType === "mouse") fire(false);
    });
    btn.addEventListener("pointerleave", e => {
      if (e.pointerType === "mouse") armed = true;
    });
    btn.addEventListener("focus", () => {
      let kv = true;
      try { kv = btn.matches(":focus-visible"); } catch {}
      if (kv) fire(false);
    });
    btn.addEventListener("blur", () => {
      armed = true;
    });
    btn.addEventListener("click", () => {
      fire(true);
    });
    return true;
  };

  const init = () => {
    if (!EGG_PAGES()) return;
    scanTriggers();
    const gotFooter = wireFooter();

    // Watch for site.js injecting footer or concurrently added triggers.
    if (!gotFooter) {
      const obs = new MutationObserver(() => {
        scanTriggers();
        if (wireFooter()) obs.disconnect();
      });
      obs.observe(document.body, { childList: true, subtree: true });
      setTimeout(() => obs.disconnect(), 10000);
    }

    // Clear floating props cleanly on room switches, dialog toggles, scroll, resize, or motion preference changes.
    addEventListener("hashchange", clearTransient);
    addEventListener("resize", clearTransient, { passive: true });
    addEventListener("scroll", clearTransient, { capture: true, passive: true });
    addEventListener("proj-toggle", () => {
      clearTransient();
      syncStageParent();
    });
    addEventListener("motion-toggle", clearTransient);
    addEventListener("pagehide", clearTransient);
    document.addEventListener("click", e => {
      if (e.target.closest?.(".room-arrow, .room-strip button, .room-peek")) clearTransient();
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
