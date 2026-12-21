import { drawDiploma } from './diploma.js';

const CSS_ID = 'ac-certificate-css';
const STORAGE_KEY = 'ac-dept-cert-meta-v1';
const CANVAS_W = 2640;
const CANVAS_H = 2040;
const PDF_W = 792; // 11 in * 72 pt/in (US Letter landscape)
const PDF_H = 612; // 8.5 in * 72 pt/in
const DEBOUNCE_MS = 60;

const CHOICES = [
  { value: 'manual', label: 'No. I wasted my own time.' },
  { value: 'outsourced', label: 'Yes. I outsourced the wasting of time.' },
  { value: 'ai', label: 'I am the AI.' }
];

const CHOICE_MAP = new Map(CHOICES.map((c) => [c.value, c.label]));
const mountedHosts = new WeakSet();
let memoryMeta = null;

function ensureStylesheet() {
  if (typeof document === 'undefined' || !document.head) return;
  const href = new URL('./certificate.css', import.meta.url).href;
  if (document.getElementById(CSS_ID)) return;
  const existing = document.querySelectorAll('link[rel="stylesheet"]');
  for (let i = 0; i < existing.length; i += 1) {
    if (existing[i].href === href) return;
  }
  const link = document.createElement('link');
  link.id = CSS_ID;
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

function generateSerial() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint8Array(6);
    crypto.getRandomValues(buf);
    for (let i = 0; i < 6; i += 1) {
      suffix += alphabet[buf[i] % alphabet.length];
    }
  } else {
    for (let i = 0; i < 6; i += 1) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
  }
  return `AC-26-${suffix}`;
}

function formatShortDate(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getOrCreateMeta() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.serial === 'string' &&
        /^AC-26-[A-Z0-9]{6}$/.test(parsed.serial) &&
        typeof parsed.date === 'string' &&
        parsed.date.length > 0 &&
        parsed.date.length <= 24
      ) {
        return { serial: parsed.serial, date: parsed.date };
      }
    }
  } catch {
    // Ignore storage errors (private mode, disabled storage, sandbox)
  }

  if (memoryMeta) return memoryMeta;

  const meta = {
    serial: generateSerial(),
    date: formatShortDate(new Date())
  };
  memoryMeta = meta;

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Non-fatal; in-memory fallback remains valid for this session
  }
  return meta;
}

function dataUrlToBytes(dataUrl) {
  const comma = dataUrl.indexOf(',');
  const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : dataUrl;
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function buildSinglePagePdf(jpegBytes, widthPx, heightPx) {
  const encoder = new TextEncoder();
  const chunks = [];
  const offsets = [0];
  let byteLength = 0;

  const pushBytes = (arr) => {
    chunks.push(arr);
    byteLength += arr.length;
  };

  const pushText = (str) => {
    pushBytes(encoder.encode(str));
  };

  const beginObj = (id) => {
    offsets[id] = byteLength;
    pushText(`${id} 0 obj\n`);
  };

  const endObj = () => {
    pushText('\nendobj\n');
  };

  // Header + binary marker
  pushBytes(encoder.encode('%PDF-1.4\n%'));
  pushBytes(new Uint8Array([0xff, 0xff, 0xff, 0xff, 0x0a]));

  // 1: Catalog
  beginObj(1);
  pushText('<< /Type /Catalog /Pages 2 0 R >>');
  endObj();

  // 2: Pages
  beginObj(2);
  pushText('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  endObj();

  // 3: Single US Letter Landscape Page
  beginObj(3);
  pushText(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PDF_W} ${PDF_H}] ` +
    '/Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>'
  );
  endObj();

  // 4: Embedded JPEG Image XObject
  beginObj(4);
  pushText(
    `<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} ` +
    `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushText('\nendstream');
  endObj();

  // 5: Page drawing content stream
  const streamContent = `q\n${PDF_W} 0 0 ${PDF_H} 0 0 cm\n/Im0 Do\nQ\n`;
  const streamBytes = encoder.encode(streamContent);
  beginObj(5);
  pushText(`<< /Length ${streamBytes.length} >>\nstream\n`);
  pushBytes(streamBytes);
  pushText('endstream');
  endObj();

  // Cross-reference table with exact byte offsets
  const xrefOffset = byteLength;
  const objCount = 6;
  pushText(`xref\n0 ${objCount}\n`);
  pushText('0000000000 65535 f \n');
  for (let i = 1; i < objCount; i += 1) {
    const off = String(offsets[i]).padStart(10, '0');
    pushText(`${off} 00000 n \n`);
  }

  pushText(`trailer\n<< /Size ${objCount} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`);

  return new Blob(chunks, { type: 'application/pdf' });
}

function makeFilename(serial) {
  const safe = String(serial || 'AC-26').replace(/[^A-Za-z0-9_-]/g, '');
  return `Audio-Citra-Certificate-${safe}.pdf`;
}

function buildAltText(name, answer, serial, date) {
  const displayName = name ? name : 'your name';
  const choiceLabel = CHOICE_MAP.get(answer);
  const method = choiceLabel ? ` Method: ${choiceLabel}` : '';
  return `Audio Citra Department certificate preview for ${displayName}. Serial ${serial}, issued ${date}.${method}`;
}

let instanceSeq = 0;

export function mountCertificate(host) {
  if (!host || mountedHosts.has(host)) return;
  mountedHosts.add(host);
  ensureStylesheet();

  instanceSeq += 1;
  const uid = `ac-cert-${instanceSeq}`;
  const meta = getOrCreateMeta();
  const state = {
    name: '',
    answer: '',
    serial: meta.serial,
    date: meta.date
  };

  // Root container
  const root = document.createElement('section');
  root.className = 'ac-cert';
  root.setAttribute('aria-labelledby', `${uid}-title`);

  // Corner registration ticks
  ['tl', 'tr', 'bl', 'br'].forEach((pos) => {
    const tick = document.createElement('span');
    tick.className = `ac-cert-tick ac-cert-tick--${pos}`;
    tick.setAttribute('aria-hidden', 'true');
    root.appendChild(tick);
  });

  // Header
  const head = document.createElement('header');
  head.className = 'ac-cert-head';

  const eyebrow = document.createElement('p');
  eyebrow.className = 'ac-cert-eyebrow';
  const eyebrowLabel = document.createElement('span');
  eyebrowLabel.textContent = 'Department Registry · 26 / 26';
  const serialBadge = document.createElement('span');
  serialBadge.className = 'ac-cert-serial';
  serialBadge.textContent = `${state.serial} · ${state.date}`;
  eyebrow.append(eyebrowLabel, serialBadge);

  const title = document.createElement('h2');
  title.id = `${uid}-title`;
  title.className = 'ac-cert-title';
  title.textContent = 'Holy shit. You actually found them all.';

  const sub = document.createElement('p');
  sub.className = 'ac-cert-sub';
  sub.textContent = 'Put your name on it. Hang it where your gold record was supposed to go.';

  head.append(eyebrow, title, sub);

  // Main layout
  const layout = document.createElement('div');
  layout.className = 'ac-cert-layout';

  // Canvas preview
  const previewWrap = document.createElement('div');
  previewWrap.className = 'ac-cert-preview-wrap';

  const frame = document.createElement('div');
  frame.className = 'ac-cert-frame';

  const canvas = document.createElement('canvas');
  canvas.className = 'ac-cert-canvas';
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', buildAltText(state.name, state.answer, state.serial, state.date));
  frame.appendChild(canvas);

  const metaBar = document.createElement('div');
  metaBar.className = 'ac-cert-meta-bar';
  const metaLeft = document.createElement('span');
  metaLeft.textContent = '11 × 8.5 in · Landscape';
  const metaRight = document.createElement('span');
  metaRight.textContent = 'Private · Local only';
  metaBar.append(metaLeft, metaRight);

  previewWrap.append(frame, metaBar);

  // Controls form
  const form = document.createElement('form');
  form.className = 'ac-cert-form';
  form.noValidate = true;

  // Name field
  const nameField = document.createElement('div');
  nameField.className = 'ac-cert-field';

  const nameLabel = document.createElement('label');
  nameLabel.className = 'ac-cert-label';
  nameLabel.htmlFor = `${uid}-name`;
  nameLabel.textContent = 'Name on certificate';

  const nameInput = document.createElement('input');
  nameInput.id = `${uid}-name`;
  nameInput.className = 'ac-cert-input';
  nameInput.type = 'text';
  nameInput.name = 'name';
  nameInput.autocomplete = 'off';
  nameInput.spellcheck = false;
  nameInput.maxLength = 64;
  nameInput.placeholder = 'Your name or handle';
  nameInput.required = true;

  nameField.append(nameLabel, nameInput);

  // Fieldset with 3 custom radios
  const fieldset = document.createElement('fieldset');
  fieldset.className = 'ac-cert-fieldset';

  const legend = document.createElement('legend');
  legend.className = 'ac-cert-legend';
  legend.textContent = 'Did you use AI to find these?';
  fieldset.appendChild(legend);

  CHOICES.forEach((choice) => {
    const label = document.createElement('label');
    label.className = 'ac-cert-choice';

    const radio = document.createElement('input');
    radio.className = 'ac-cert-radio';
    radio.type = 'radio';
    radio.name = `${uid}-ai`;
    radio.value = choice.value;

    const mark = document.createElement('span');
    mark.className = 'ac-cert-mark';
    mark.setAttribute('aria-hidden', 'true');

    const text = document.createElement('span');
    text.className = 'ac-cert-choice-text';
    text.textContent = choice.label;

    label.append(radio, mark, text);
    fieldset.appendChild(label);
  });

  // Actions
  const actions = document.createElement('div');
  actions.className = 'ac-cert-actions';

  const downloadBtn = document.createElement('button');
  downloadBtn.type = 'submit';
  downloadBtn.className = 'ac-cert-download';
  downloadBtn.textContent = 'Download PDF';
  downloadBtn.disabled = true;

  const note = document.createElement('p');
  note.className = 'ac-cert-note';
  note.textContent = 'Nothing is sent anywhere. Only your serial and date stay in this browser.';

  actions.append(downloadBtn, note);
  form.append(nameField, fieldset, actions);
  layout.append(previewWrap, form);
  root.append(head, layout);
  host.appendChild(root);

  // Debounced rendering
  let timerId = 0;

  function renderNow() {
    if (timerId) {
      window.clearTimeout(timerId);
      timerId = 0;
    }
    const cleanName = state.name.trim();
    drawDiploma(canvas, {
      name: cleanName,
      answer: state.answer,
      serial: state.serial,
      date: state.date
    });
    canvas.setAttribute('aria-label', buildAltText(cleanName, state.answer, state.serial, state.date));
  }

  function scheduleRender() {
    if (timerId) window.clearTimeout(timerId);
    timerId = window.setTimeout(renderNow, DEBOUNCE_MS);
  }

  function updateControls() {
    const valid = state.name.trim().length > 0 && CHOICE_MAP.has(state.answer);
    downloadBtn.disabled = !valid;
  }

  nameInput.addEventListener('input', () => {
    state.name = nameInput.value;
    updateControls();
    scheduleRender();
  });

  fieldset.addEventListener('change', (ev) => {
    const target = ev.target;
    if (target && target.type === 'radio' && CHOICE_MAP.has(target.value)) {
      state.answer = target.value;
      updateControls();
      renderNow();
    }
  });

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    state.name = nameInput.value;
    updateControls();
    if (downloadBtn.disabled) return;

    // Flush any pending debounced redraw before exporting
    renderNow();

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    const jpegBytes = dataUrlToBytes(dataUrl);
    const pdfBlob = buildSinglePagePdf(jpegBytes, canvas.width, canvas.height);
    const url = URL.createObjectURL(pdfBlob);

    const a = document.createElement('a');
    a.href = url;
    a.download = makeFilename(state.serial);
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  });

  // Initial synchronous draw
  renderNow();

  // Rerender when LabHand font finishes loading
  if (typeof document !== 'undefined' && document.fonts) {
    let rerenderedForFont = false;
    const onFontReady = () => {
      if (rerenderedForFont) return;
      rerenderedForFont = true;
      renderNow();
    };
    if (typeof document.fonts.load === 'function') {
      document.fonts.load('700 48px "LabHand"').then(onFontReady).catch(() => {});
    }
    if (document.fonts.ready && typeof document.fonts.ready.then === 'function') {
      document.fonts.ready.then(() => renderNow()).catch(() => {});
    }
  }
}
