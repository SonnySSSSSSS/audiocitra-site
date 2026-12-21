(() => {
  'use strict';

  const STORAGE_KEY = 'ac_dept_discoveries_v1';
  const UNLOCK_THRESHOLD = 3;

  const ITEMS = [
    { id: 'receipt', page: 'spanda', plugin: 'Spanda', href: 'spanda.html#parts', title: 'Thermal Receipt', hint: 'Spanda · Parts · Ever go shopping for just one thing?' },
    { id: 'windows', page: 'spanda', plugin: 'Spanda', href: 'spanda.html#walkthrough', title: 'Little Windows', hint: 'Spanda · Walkthrough · Way too many open panes.' },
    { id: 'spring', page: 'akasa', plugin: 'Ākāśa', href: 'akasa.html', title: 'Spring Tank', hint: 'Ākāśa · Intro · The loudest onomatopoeia in the room.' },
    { id: 'freeze', page: 'akasa', plugin: 'Ākāśa', href: 'akasa.html', title: 'Deep Freeze', hint: 'Ākāśa · Photo caption · A chilly one-word control.' },
    { id: 'math', page: 'galana', plugin: 'Gālana', href: 'galana.html#features', title: 'Filter Math', hint: 'Gālana · Features · A bold claim about doing the math.' },
    { id: 'undo', page: 'galana', plugin: 'Gālana', href: 'galana.html', title: 'Time Machine', hint: 'Gālana · Photo caption · Second thoughts in one word.' },
    { id: 'thermostat', page: 'agni', plugin: 'Agni', href: 'agni.html#features', title: 'Dad’s Meter', hint: 'Agni · Features · Dad watching the meter like a hawk.' },
    { id: 'fax', page: 'agni', plugin: 'Agni', href: 'agni.html#features', title: 'Possessed Pedal', hint: 'Agni · Features · A guitar pedal that sounds haunted.' },
    { id: 'distance', page: 'shunya', plugin: 'Shunya', href: 'shunya.html#listen', title: 'Distance Meter', hint: 'Shunya · Listen · A suspiciously long walk.' },
    { id: 'tula', page: 'shunya', plugin: 'Shunya', href: 'shunya.html#features', title: 'Balance Scale', hint: 'Shunya · Features · Mild impatience with its sibling.' },
    { id: 'picks', page: 'lahari', plugin: 'Lahari', href: 'lahari.html', title: 'Lost Picks', hint: 'Lahari · Intro · Seventeen slightly unsteady friends.' },
    { id: 'plane', page: 'lahari', plugin: 'Lahari', href: 'lahari.html#features', title: 'Paper Plane', hint: 'Lahari · Features · Something noisy on approach.' },
    { id: 'buttons', page: 'laya', plugin: 'Laya', href: 'laya.html', title: 'Spare Buttons', hint: 'Laya · Intro · A shouted demand for every switch.' },
    { id: 'kick', page: 'laya', plugin: 'Laya', href: 'laya.html', title: 'Kick Thump', hint: 'Laya · Detector · What a rowdy kick gets called.' },
    { id: 'perfect', page: 'samya', plugin: 'Samya', href: 'samya.html', title: 'Almost Perfect', hint: 'Samya · Intro · One smug little word of approval.' },
    { id: 'curves', page: 'samya', plugin: 'Samya', href: 'samya.html#measurements', title: 'Brass Curves', hint: 'Samya · Boost & cut · A classic EQ doubt.' },
    { id: 'family', page: 'usma', plugin: 'Usma', href: 'usma.html', title: 'Family Tree', hint: 'Usma · Intro · Unflattering gossip about the relatives.' },
    { id: 'scope', page: 'usma', plugin: 'Usma', href: 'usma.html', title: 'Pocket Scope', hint: 'Usma · Lab · An invitation to return to the bench.' },
    { id: 'home-knob', page: 'index', plugin: 'Home', href: 'index.html#galana', title: 'One More Knob', hint: 'Home · Gālana · When a filter gets a little too ambitious.' },
    { id: 'home-clip', page: 'index', plugin: 'Home', href: 'index.html#agni', title: 'Red Light', hint: 'Home · Agni · That little warning light you’re told to avoid.' },
    { id: 'home-space', page: 'index', plugin: 'Home', href: 'index.html#shunya', title: 'Empty Space', hint: 'Home · Shunya · Six clean reverbs and a lot of room.' },
    { id: 'home-eleven', page: 'index', plugin: 'Home', href: 'index.html#samya', title: 'Turn It Up', hint: 'Home · Samya · Going way past the usual dial.' },
    { id: 'home-preamps', page: 'index', plugin: 'Home', href: 'index.html#usma', title: 'Twenty-Five?', hint: 'Home · Usma · Counting preamps gets out of hand fast.' },
    { id: 'tula-blind', page: 'tula', plugin: 'Tulā', href: 'tula.html#features', title: 'Blind Guess', hint: 'Tulā · Features · Are you sure it really sounds better?' },
    { id: 'tula-crystal', page: 'tula', plugin: 'Tulā', href: 'tula.html#skins', title: 'Citra Crystal', hint: 'Tulā · Skins · Why a free meter has ray-traced gems.' },
    { id: 'foot-copyright', page: 'tula', plugin: 'Footer', href: 'tula.html#voice-copyright', title: 'Sleep Schedule', hint: 'Home or Tulā · Footer · Check the copyright line at the bottom.' }
  ];

  const VALID_IDS = new Set(ITEMS.map(item => item.id));

  const ICONS = {
    receipt: '<path d="M11 7h14v22l-2.3-1.8L20.3 29 18 27.2 15.7 29l-2.4-1.8L11 29z"/><line x1="14" y1="12" x2="22" y2="12"/><line x1="14" y1="16" x2="22" y2="16"/><line x1="14" y1="20" x2="19" y2="20"/>',
    windows: '<rect x="7" y="8" width="22" height="20" rx="1.5"/><line x1="18" y1="8" x2="18" y2="28"/><line x1="7" y1="18" x2="29" y2="18"/><circle cx="13" cy="13" r="1"/>',
    spring: '<path d="M7 18h3l2-6 3 12 3-12 3 12 3-12 2 6h3"/>',
    freeze: '<line x1="18" y1="6" x2="18" y2="30"/><line x1="6" y1="18" x2="30" y2="18"/><line x1="9.5" y1="9.5" x2="26.5" y2="26.5"/><line x1="26.5" y1="9.5" x2="9.5" y2="26.5"/><circle cx="18" cy="18" r="3.5"/>',
    math: '<path d="M25 10h-11l7 8-7 8h11"/><circle cx="11" cy="12" r="1"/>',
    undo: '<path d="M13 13H8V8"/><path d="M8.5 13A10 10 0 1 1 8 20"/>',
    thermostat: '<circle cx="18" cy="18" r="10"/><path d="M18 18l5-5"/><path d="M12 25l1.5-1.5M24 25l-1.5-1.5M18 8v2.5"/>',
    fax: '<rect x="10" y="7" width="16" height="22" rx="2"/><line x1="7" y1="15" x2="10" y2="15"/><line x1="26" y1="15" x2="29" y2="15"/><circle cx="14" cy="11.5" r="1.4"/><circle cx="18" cy="11.5" r="1.4"/><circle cx="22" cy="11.5" r="1.4"/><circle cx="18" cy="16.5" r="0.8" fill="currentColor" stroke="none"/><circle cx="18" cy="23.5" r="3.2"/>',
    distance: '<line x1="7" y1="22" x2="29" y2="22"/><line x1="7" y1="16" x2="7" y2="25"/><line x1="29" y1="16" x2="29" y2="25"/><path d="M12 18l-3 4 3 4M24 18l3 4-3 4"/><line x1="18" y1="18" x2="18" y2="22"/>',
    tula: '<line x1="18" y1="8" x2="18" y2="28"/><line x1="12" y1="28" x2="24" y2="28"/><line x1="9" y1="12" x2="27" y2="12"/><path d="M9 12l-3.5 8h7zM27 12l-3.5 8h7z"/>',
    picks: '<path d="M18 7c5.5 0 9 3.5 9 7.8 0 6-6.2 12-9 14.2-2.8-2.2-9-8.2-9-14.2C9 10.5 12.5 7 18 7z"/><path d="M13 13c1.5-1.5 3.5-2 5-2"/>',
    plane: '<path d="M6 18L30 8l-6 21-6.5-7L6 18z"/><path d="M30 8L17.5 22l-.5 6"/>',
    buttons: '<rect x="7" y="10" width="22" height="16" rx="3"/><circle cx="13" cy="18" r="2.6"/><circle cx="23" cy="18" r="2.6"/><line x1="18" y1="14" x2="18" y2="22"/>',
    kick: '<circle cx="18" cy="18" r="10"/><circle cx="18" cy="18" r="4"/><line x1="18" y1="8" x2="18" y2="10"/><line x1="18" y1="26" x2="18" y2="28"/>',
    perfect: '<circle cx="18" cy="18" r="9"/><path d="M13.5 18.5l3 3 6.5-7"/>',
    curves: '<path d="M6 25c5-14 10-14 12-7s7 7 12-9"/><line x1="6" y1="27" x2="30" y2="27"/>',
    family: '<circle cx="18" cy="10" r="3"/><circle cx="10" cy="24" r="3"/><circle cx="18" cy="24" r="3"/><circle cx="26" cy="24" r="3"/><path d="M18 13v5M10 21v-3h16v3"/>',
    scope: '<rect x="6" y="9" width="24" height="18" rx="2"/><path d="M9 18c2-6 4 6 6 0s4-6 6 0 4 5 6-1"/>',
    'home-knob': '<circle cx="14" cy="18" r="7"/><line x1="14" y1="12" x2="14" y2="16"/><path d="M24 14v8M20 18h8"/>',
    'home-clip': '<rect x="8" y="13" width="20" height="10" rx="2"/><line x1="12" y1="16" x2="12" y2="20"/><line x1="16" y1="16" x2="16" y2="20"/><line x1="20" y1="16" x2="20" y2="20"/><circle cx="24" cy="18" r="2" fill="currentColor" stroke="none"/>',
    'home-space': '<path d="M18 7l2.2 6.8L27 16l-6.8 2.2L18 25l-2.2-6.8L9 16l6.8-2.2z"/><circle cx="26" cy="9" r="1.4"/><circle cx="10" cy="25" r="1.2"/>',
    'home-eleven': '<circle cx="18" cy="18" r="10"/><line x1="18" y1="18" x2="23" y2="11"/><path d="M12 23h12"/>',
    'home-preamps': '<rect x="8" y="9" width="9" height="18" rx="1.5"/><rect x="19" y="9" width="9" height="18" rx="1.5"/><circle cx="12.5" cy="15" r="1.5"/><circle cx="23.5" cy="15" r="1.5"/><line x1="11" y1="22" x2="14" y2="22"/><line x1="22" y1="22" x2="25" y2="22"/>',
    'tula-blind': '<path d="M6 18c3.2-5 7.4-7.5 12-7.5S26.8 13 30 18c-3.2 5-7.4 7.5-12 7.5S9.2 23 6 18z"/><circle cx="18" cy="18" r="3"/><line x1="8" y1="28" x2="28" y2="8"/>',
    'tula-crystal': '<polygon points="18,6 28,16 18,30 8,16"/><line x1="8" y1="16" x2="28" y2="16"/><line x1="18" y1="6" x2="18" y2="30"/>',
    'foot-copyright': '<path d="M24 14a8 8 0 1 0 0 8"/><circle cx="18" cy="18" r="11"/>'
  };

  let memorySet = new Set();
  let handleEl = null;
  let dialogEl = null;
  let toastEl = null;
  let toastTimer = null;
  let pendingCompleteToast = false;
  let openerEl = null;
  let awardState = 'idle'; // 'idle' | 'loading' | 'mounted' | 'error'
  let awardHostEl = null;

  const isPreviewCert = (() => {
    try {
      const host = window.location.hostname;
      if (host !== '127.0.0.1' && host !== 'localhost') return false;
      const path = window.location.pathname || '';
      if (!/\/workshop\.html$/i.test(path) && path !== 'workshop.html') return false;
      const params = new URLSearchParams(window.location.search);
      return params.get('preview') === 'certificate';
    } catch {
      return false;
    }
  })();

  function loadFound() {
    if (isPreviewCert) return new Set(VALID_IDS);
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return new Set(memorySet);
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return new Set(memorySet);
      const clean = new Set();
      for (const id of parsed) {
        if (typeof id === 'string' && VALID_IDS.has(id)) clean.add(id);
      }
      memorySet = clean;
      return new Set(clean);
    } catch {
      return new Set(memorySet);
    }
  }

  function saveFound(set) {
    if (isPreviewCert) return new Set(VALID_IDS);
    const clean = new Set();
    for (const id of set) {
      if (typeof id === 'string' && VALID_IDS.has(id)) clean.add(id);
    }
    memorySet = clean;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([...clean]));
    } catch {
      // localStorage unavailable; keep in-memory state only
    }
    return clean;
  }

  function injectStyles() {
    if (document.getElementById('ac-dept-styles')) return;
    const style = document.createElement('style');
    style.id = 'ac-dept-styles';
    style.textContent = `
      .ac-dept-handle {
        position: fixed;
        left: 16px;
        bottom: 16px;
        z-index: 880;
        display: inline-flex;
        align-items: center;
        gap: 8px;
        min-height: 40px;
        padding: 7px 14px 7px 11px;
        border: 1px solid #b89146;
        border-radius: 3px;
        background:
          repeating-linear-gradient(90deg, rgba(255,215,130,0.03) 0 2px, transparent 2px 6px),
          linear-gradient(180deg, #2d2115 0%, #19120c 100%);
        color: #e8cc8c;
        box-shadow:
          0 6px 18px rgba(0,0,0,0.55),
          inset 0 1px 0 rgba(255,232,175,0.28),
          inset 0 -1px 0 rgba(0,0,0,0.65);
        font: 500 12px/1 var(--mono, ui-monospace, SFMono-Regular, Menlo, monospace);
        letter-spacing: 0.06em;
        text-transform: uppercase;
        cursor: pointer;
        transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
      }
      .ac-dept-handle[hidden] { display: none !important; }
      html.proj-open .ac-dept-handle { display: none !important; }
      body:has(.ac-dept-handle:not([hidden])) footer { padding-bottom: max(84px, calc(74px + env(safe-area-inset-bottom))); }
      .ac-dept-handle:hover {
        border-color: #e8c675;
        transform: translateY(-1px);
        box-shadow:
          0 9px 22px rgba(0,0,0,0.62),
          inset 0 1px 0 rgba(255,238,195,0.38),
          inset 0 -1px 0 rgba(0,0,0,0.7);
      }
      .ac-dept-handle:focus-visible {
        outline: 2px solid #f2d99b;
        outline-offset: 3px;
      }
      .ac-dept-handle svg {
        width: 18px;
        height: 18px;
        flex: 0 0 auto;
        stroke: #e2be70;
        fill: none;
        stroke-width: 1.5;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .ac-dept-toast {
        position: fixed;
        left: 16px;
        bottom: 66px;
        z-index: 890;
        max-width: min(320px, calc(100vw - 32px));
        padding: 10px 14px;
        border: 1px solid #b89146;
        border-radius: 3px;
        background: linear-gradient(180deg, #241911 0%, #140e09 100%);
        color: #f0dba6;
        box-shadow: 0 8px 24px rgba(0,0,0,0.65);
        font: 400 13px/1.4 var(--sans, system-ui, -apple-system, sans-serif);
        opacity: 0;
        transform: translateY(8px);
        pointer-events: none;
        transition: opacity 220ms ease, transform 220ms ease;
      }
      .ac-dept-toast.is-open {
        opacity: 1;
        transform: translateY(0);
      }
      .ac-dept-dialog {
        width: min(920px, calc(100vw - 24px));
        max-height: min(88vh, 840px);
        max-height: min(88dvh, 840px);
        margin: auto;
        padding: 0;
        border: 1px solid #9c7938;
        border-radius: 6px;
        background:
          repeating-linear-gradient(92deg, rgba(255,212,140,0.018) 0 1px, transparent 1px 11px),
          radial-gradient(circle at 50% 0%, #2a1e14 0%, #16100b 52%, #0e0a07 100%);
        color: #ece1cb;
        box-shadow:
          0 28px 80px rgba(0,0,0,0.82),
          inset 0 0 0 1px rgba(240,210,145,0.16),
          inset 0 1px 0 rgba(255,232,175,0.22);
        overflow: hidden;
      }
      .ac-dept-dialog::backdrop {
        background: rgba(6, 4, 3, 0.78);
        backdrop-filter: blur(3px);
      }
      .ac-dept-shell {
        display: flex;
        flex-direction: column;
        max-height: min(88vh, 840px);
        max-height: min(88dvh, 840px);
      }
      .ac-dept-head {
        flex: 0 0 auto;
        position: sticky;
        top: 0;
        z-index: 2;
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 16px;
        padding: 20px 24px 16px;
        border-bottom: 1px solid rgba(184,145,70,0.34);
        background: linear-gradient(180deg, rgba(50,36,23,0.96) 0%, rgba(20,14,9,0.94) 100%);
      }
      .ac-dept-eyebrow {
        margin: 0 0 4px;
        font: 500 11px/1.2 var(--mono, ui-monospace, SFMono-Regular, Menlo, monospace);
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: #cfa95d;
      }
      .ac-dept-title {
        margin: 0;
        font: 500 clamp(20px, 3vw, 28px)/1.18 var(--display, Georgia, "Times New Roman", serif);
        color: #f4e6c4;
        letter-spacing: 0.01em;
      }
      .ac-dept-close {
        flex: 0 0 auto;
        width: 38px;
        height: 38px;
        display: inline-grid;
        place-items: center;
        border: 1px solid rgba(196,158,82,0.5);
        border-radius: 3px;
        background: rgba(20,14,9,0.65);
        color: #ebd094;
        font: 400 18px/1 var(--sans, system-ui, sans-serif);
        cursor: pointer;
      }
      .ac-dept-close:hover { border-color: #f0d38d; color: #fff2d1; }
      .ac-dept-close:focus-visible { outline: 2px solid #f2d99b; outline-offset: 2px; }
      .ac-dept-body {
        flex: 1 1 auto;
        min-height: 0;
        padding: 18px 24px 24px;
        overflow-y: auto;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
      }
      .ac-dept-note {
        margin: 0 0 14px;
        max-width: 62ch;
        font: 400 15px/1.55 var(--sans, system-ui, -apple-system, sans-serif);
        color: #ded1b8;
      }
      .ac-dept-progress-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        margin-bottom: 10px;
        font: 500 12px/1.2 var(--mono, ui-monospace, SFMono-Regular, Menlo, monospace);
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: #d6b267;
      }
      .ac-dept-bar {
        height: 5px;
        width: 100%;
        border-radius: 999px;
        background: rgba(255,220,150,0.1);
        overflow: hidden;
        margin-bottom: 18px;
        border: 1px solid rgba(184,145,70,0.22);
      }
      .ac-dept-bar > i {
        display: block;
        height: 100%;
        width: 0;
        background: linear-gradient(90deg, #9a742e 0%, #e6c373 55%, #f5dfb0 100%);
        transition: width 260ms ease;
      }
      .ac-dept-award-host {
        margin: 0 0 14px;
      }
      .ac-dept-award-host[hidden] { display: none !important; }
      .ac-dept-award-status {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
        flex-wrap: wrap;
        padding: 12px 16px;
        border: 1px dashed rgba(212,175,95,0.48);
        border-radius: 4px;
        background: rgba(24,17,12,0.72);
        color: #d6c39c;
        font: 400 13px/1.4 var(--sans, system-ui, -apple-system, sans-serif);
        text-align: center;
      }
      .ac-dept-award-retry {
        padding: 5px 12px;
        border: 1px solid #b89146;
        border-radius: 3px;
        background: linear-gradient(180deg, #322416 0%, #1b130c 100%);
        color: #f0dba6;
        font: 500 12px/1.2 var(--mono, ui-monospace, SFMono-Regular, Menlo, monospace);
        letter-spacing: 0.04em;
        cursor: pointer;
      }
      .ac-dept-award-retry:hover { border-color: #f0d38d; color: #fff2d1; }
      .ac-dept-award-retry:focus-visible { outline: 2px solid #f2d99b; outline-offset: 2px; }
      .ac-dept-complete {
        margin: 0 0 18px;
        padding: 12px 16px;
        border: 1px solid #d4af5f;
        border-radius: 4px;
        background: linear-gradient(90deg, rgba(160,120,44,0.22), rgba(214,174,88,0.12), rgba(160,120,44,0.22));
        color: #f8e9c1;
        font: 500 15px/1.45 var(--display, Georgia, serif);
        text-align: center;
      }
      .ac-dept-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
        gap: 12px;
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .ac-dept-card {
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 7px;
        padding: 14px 10px 12px;
        border-radius: 4px;
        border: 1px solid rgba(184,145,70,0.22);
        background: linear-gradient(180deg, rgba(28,20,14,0.86) 0%, rgba(15,11,8,0.92) 100%);
        box-shadow: inset 0 1px 0 rgba(255,228,170,0.06);
      }
      .ac-dept-card.is-found {
        border-color: rgba(216,178,94,0.62);
        background: linear-gradient(180deg, rgba(48,35,21,0.9) 0%, rgba(22,16,11,0.96) 100%);
        box-shadow:
          0 4px 14px rgba(0,0,0,0.35),
          inset 0 1px 0 rgba(255,232,176,0.18);
      }
      .ac-dept-token {
        width: 52px;
        height: 52px;
        display: grid;
        place-items: center;
        border-radius: 50%;
        border: 1px solid rgba(184,145,70,0.26);
        background: radial-gradient(circle at 35% 30%, #2b2016 0%, #120d09 75%);
      }
      .ac-dept-card.is-found .ac-dept-token {
        border-color: #d9b566;
        background: radial-gradient(circle at 32% 28%, #4c371c 0%, #1e150c 72%);
        box-shadow: inset 0 0 12px rgba(235,198,112,0.22);
      }
      .ac-dept-token svg {
        width: 32px;
        height: 32px;
        fill: none;
        stroke: #e7c477;
        stroke-width: 1.5;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
      .ac-dept-card:not(.is-found) .ac-dept-token {
        border-style: dashed;
        border-color: rgba(184,145,70,0.28);
      }
      .ac-dept-card:not(.is-found) .ac-dept-token svg {
        stroke: rgba(196,162,96,0.36);
      }
      .ac-dept-name {
        margin: 0;
        font: 500 13px/1.25 var(--display, Georgia, serif);
        color: #f2e4c2;
      }
      .ac-dept-card:not(.is-found) .ac-dept-name {
        color: #9e8d70;
        letter-spacing: 0.08em;
      }
      .ac-dept-hint {
        margin: 0;
        font: 400 11.5px/1.38 var(--sans, system-ui, sans-serif);
        color: #a99b82;
        flex: 1 1 auto;
      }
      .ac-dept-link {
        font: 500 11px/1.2 var(--mono, ui-monospace, SFMono-Regular, Menlo, monospace);
        letter-spacing: 0.05em;
        color: #d9b66c;
        text-decoration: none;
        border-bottom: 1px solid rgba(217,182,108,0.35);
        padding-bottom: 1px;
      }
      .ac-dept-link:hover { color: #f6dfaa; border-bottom-color: #f6dfaa; }
      .ac-dept-link:focus-visible { outline: 2px solid #f2d99b; outline-offset: 2px; }
      .ac-dept-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        margin-top: 18px;
        padding-top: 12px;
        border-top: 1px solid rgba(184,145,70,0.22);
        font: 400 12px/1.3 var(--mono, ui-monospace, SFMono-Regular, Menlo, monospace);
        color: #9e8e74;
      }
      @media (max-width: 560px) {
        .ac-dept-handle { left: 10px; bottom: max(10px, env(safe-area-inset-bottom)); padding: 7px 11px 7px 9px; font-size: 11px; }
        .ac-dept-toast { left: 10px; bottom: 58px; }
        .ac-dept-head { padding: 14px 14px 12px; gap: 12px; }
        .ac-dept-close { min-width: 44px; min-height: 44px; }
        .ac-dept-body { padding: 14px 16px 20px; }
        .ac-dept-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
      }
      @media (prefers-reduced-motion: reduce) {
        .ac-dept-handle,
        .ac-dept-toast,
        .ac-dept-bar > i {
          transition: none !important;
        }
      }
    `;
    document.head.append(style);
  }

  function ensureToast() {
    if (toastEl) return toastEl;
    toastEl = document.createElement('div');
    toastEl.className = 'ac-dept-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.append(toastEl);
    return toastEl;
  }

  function showToastMessage(msg, duration = 4500) {
    const el = ensureToast();
    el.textContent = msg;
    el.classList.add('is-open');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.classList.remove('is-open');
    }, duration);
  }

  function showUnlockToast() {
    showToastMessage('Brass drawer unlocked · Department of Completely Unnecessary Engineering');
  }

  function showCompleteToast() {
    showToastMessage('All ' + ITEMS.length + ' oddities found! Open the Drawer for your award.', 5500);
  }

  function ensureHandle() {
    if (handleEl) return handleEl;
    handleEl = document.createElement('button');
    handleEl.type = 'button';
    handleEl.className = 'ac-dept-handle';
    handleEl.hidden = true;
    handleEl.setAttribute('aria-label', 'Open Department of Completely Unnecessary Engineering drawer');
    handleEl.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<rect x="3" y="6" width="18" height="12" rx="2"/>' +
      '<path d="M8 12h8"/>' +
      '<circle cx="12" cy="12" r="1.4"/>' +
      '</svg>' +
      '<span class="ac-dept-handle-label">Drawer</span>';
    handleEl.addEventListener('click', () => openDrawer());
    document.body.append(handleEl);
    return handleEl;
  }

  function isProjectorOpen() {
    return document.documentElement.classList.contains('proj-open');
  }

  function ensureDialog() {
    if (dialogEl) return dialogEl;
    dialogEl = document.createElement('dialog');
    dialogEl.className = 'ac-dept-dialog';
    dialogEl.setAttribute('aria-labelledby', 'ac-dept-title');
    dialogEl.innerHTML =
      '<div class="ac-dept-shell">' +
      '  <header class="ac-dept-head">' +
      '    <div>' +
      '      <p class="ac-dept-eyebrow">Hidden Archive · ' + ITEMS.length + ' Oddities</p>' +
      '      <h2 id="ac-dept-title" class="ac-dept-title">Department of Completely Unnecessary Engineering</h2>' +
      '    </div>' +
      '    <button type="button" class="ac-dept-close" aria-label="Close drawer">✕</button>' +
      '  </header>' +
      '  <div class="ac-dept-body">' +
      '    <p class="ac-dept-note">You found it! This is where I keep all the things I was doing when I was supposed to be finishing Spanda.</p>' +
      '    <div class="ac-dept-progress-row">' +
      '      <span data-ac-dept-count>0 / ' + ITEMS.length + ' discovered</span>' +
      '      <span data-ac-dept-status>Keep poking around</span>' +
      '    </div>' +
      '    <div class="ac-dept-bar" aria-hidden="true"><i data-ac-dept-fill></i></div>' +
      '    <div class="ac-dept-award-host" data-ac-dept-award hidden></div>' +
      '    <p class="ac-dept-complete" data-ac-dept-complete hidden>You\'ve found absolutely everything. Seriously? Go finish your mix. ❤️</p>' +
      '    <ul class="ac-dept-grid" data-ac-dept-grid></ul>' +
      '    <footer class="ac-dept-foot">' +
      '      <span>Saved locally in this browser.</span>' +
      '      <a class="ac-dept-link" href="workshop.html">Back to the workshop ↗</a>' +
      '    </footer>' +
      '  </div>' +
      '</div>';

    dialogEl.querySelector('.ac-dept-close').addEventListener('click', () => {
      if (dialogEl.open) dialogEl.close();
    });
    dialogEl.addEventListener('click', e => {
      if (e.target === dialogEl) {
        dialogEl.close();
        return;
      }
      if (e.target.closest && e.target.closest('.ac-dept-link')) {
        if (dialogEl.open) dialogEl.close();
      }
    });
    dialogEl.addEventListener('close', () => {
      const target = openerEl && openerEl.isConnected ? openerEl : handleEl;
      openerEl = null;
      if (target && !target.hidden) target.focus({ preventScroll: true });
    });

    document.body.append(dialogEl);
    return dialogEl;
  }

  function mountAwardIfNeeded(count) {
    if (!dialogEl) return;
    const host = dialogEl.querySelector('[data-ac-dept-award]');
    if (!host) return;
    awardHostEl = host;

    const complete = count === ITEMS.length;
    host.hidden = !complete;
    if (!complete) return;

    // Defer import until the drawer is actually open and all items are collected.
    if (!dialogEl.open) return;

    // Idempotent: do not replace form or re-import while loading or after mount.
    if (awardState === 'loading' || awardState === 'mounted') return;

    awardState = 'loading';
    host.innerHTML = '<div class="ac-dept-award-status">Loading certificate…</div>';

    import('./certificate.js')
      .then(m => {
        if (!awardHostEl || awardHostEl !== host) return;
        if (typeof m.mountCertificate !== 'function') {
          throw new Error('mountCertificate missing');
        }
        host.textContent = '';
        m.mountCertificate(host);
        awardState = 'mounted';
      })
      .catch(() => {
        if (!awardHostEl || awardHostEl !== host) return;
        awardState = 'error';
        host.innerHTML =
          '<div class="ac-dept-award-status">' +
          '<span>Could not load your certificate.</span>' +
          '<button type="button" class="ac-dept-award-retry">Retry</button>' +
          '</div>';
        const btn = host.querySelector('.ac-dept-award-retry');
        if (btn) {
          btn.addEventListener('click', () => {
            awardState = 'idle';
            mountAwardIfNeeded(loadFound().size);
          }, { once: true });
        }
      });
  }

  function render() {
    const found = loadFound();
    const count = found.size;
    const unlocked = count >= UNLOCK_THRESHOLD;

    const handle = ensureHandle();
    handle.hidden = !unlocked || isProjectorOpen();
    const label = handle.querySelector('.ac-dept-handle-label');
    if (label) label.textContent = `Drawer · ${count}/${ITEMS.length}`;

    if (!dialogEl) return;

    const countEl = dialogEl.querySelector('[data-ac-dept-count]');
    const statusEl = dialogEl.querySelector('[data-ac-dept-status]');
    const fillEl = dialogEl.querySelector('[data-ac-dept-fill]');
    const completeEl = dialogEl.querySelector('[data-ac-dept-complete]');
    const gridEl = dialogEl.querySelector('[data-ac-dept-grid]');

    if (countEl) countEl.textContent = `${count} / ${ITEMS.length} discovered`;
    if (statusEl) statusEl.textContent = count === ITEMS.length ? 'Archive complete' : `${ITEMS.length - count} still hidden`;
    if (fillEl) fillEl.style.width = `${Math.round((count / ITEMS.length) * 100)}%`;
    if (completeEl) completeEl.hidden = count !== ITEMS.length;
    mountAwardIfNeeded(count);

    if (gridEl) {
      const frag = document.createDocumentFragment();
      for (const item of ITEMS) {
        const isFound = found.has(item.id);
        const li = document.createElement('li');
        li.className = 'ac-dept-card' + (isFound ? ' is-found' : '');

        const token = document.createElement('div');
        token.className = 'ac-dept-token';
        token.setAttribute('aria-hidden', 'true');
        token.innerHTML = isFound
          ? `<svg viewBox="0 0 36 36">${ICONS[item.id] || ''}</svg>`
          : '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="10" stroke-dasharray="3 3"/><path d="M15.5 14.5a2.7 2.7 0 1 1 4.2 2.2c-1 .7-1.7 1.2-1.7 2.5"/><circle cx="18" cy="23.5" r="0.8" fill="currentColor" stroke="none"/></svg>';

        const name = document.createElement('h3');
        name.className = 'ac-dept-name';
        name.textContent = isFound ? item.title : 'Undiscovered';

        const hint = document.createElement('p');
        hint.className = 'ac-dept-hint';
        hint.textContent = isFound ? item.plugin : item.hint;

        const link = document.createElement('a');
        link.className = 'ac-dept-link';
        let linkHref = item.href;
        try {
          const target = new URL(item.href, location.href);
          if (target.hash && target.pathname === location.pathname) {
            linkHref = target.hash;
          }
        } catch {}
        link.href = linkHref;
        link.textContent = isFound ? `Visit ${item.plugin} ↗` : `Go to ${item.plugin} ↗`;

        li.append(token, name, hint, link);
        frag.append(li);
      }
      gridEl.replaceChildren(frag);
    }
  }

  function openDrawer() {
    const dlg = ensureDialog();
    const wasOpen = dlg.open;
    if (!wasOpen) {
      openerEl = document.activeElement;
      if (typeof dlg.showModal === 'function') dlg.showModal();
      else dlg.setAttribute('open', '');
    }
    render();
    if (!wasOpen && loadFound().size === ITEMS.length) {
      const body = dlg.querySelector('.ac-dept-body');
      if (body) body.scrollTop = 0;
    }
  }

  function recordDiscovery(id) {
    if (isPreviewCert) return;
    if (typeof id !== 'string' || !VALID_IDS.has(id)) return;
    const before = loadFound();
    const wasCount = before.size;
    if (before.has(id)) {
      render();
      return;
    }
    before.add(id);
    saveFound(before);
    render();
    if (wasCount < UNLOCK_THRESHOLD && before.size >= UNLOCK_THRESHOLD) {
      showUnlockToast();
    } else if (wasCount < ITEMS.length && before.size === ITEMS.length) {
      if (isProjectorOpen()) {
        pendingCompleteToast = true;
      } else {
        showCompleteToast();
      }
    }
  }

  function init() {
    injectStyles();
    ensureHandle();
    render();

    if (isPreviewCert) {
      openDrawer();
      return;
    }

    window.addEventListener('ac-discovery', e => {
      const id = e && e.detail && e.detail.id;
      recordDiscovery(id);
    });

    window.addEventListener('storage', e => {
      if (e.key === STORAGE_KEY || e.key === null) {
        render();
      }
    });

    window.addEventListener('proj-toggle', () => {
      render();
      if (pendingCompleteToast && !isProjectorOpen()) {
        pendingCompleteToast = false;
        showCompleteToast();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
