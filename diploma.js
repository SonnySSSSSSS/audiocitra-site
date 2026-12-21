const DESIGN_W = 2640;
const DESIGN_H = 2040;
const CX = DESIGN_W / 2;

const METHOD_LABELS = {
  manual: 'Manual procrastination',
  outsourced: 'Outsourced procrastination',
  ai: 'I am the AI',
};

const SERIF_STACK = '"Cormorant Garamond", "EB Garamond", "Libre Baskerville", "Palatino Linotype", Palatino, Georgia, "Times New Roman", serif';
const HAND_STACK = '"LabHand", "Segoe Script", "Apple Chancery", "Zapfino", cursive';

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeGoldGradient(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0.0, '#7B571A');
  g.addColorStop(0.18, '#B88934');
  g.addColorStop(0.38, '#EBD286');
  g.addColorStop(0.52, '#C89B41');
  g.addColorStop(0.72, '#F4E2A2');
  g.addColorStop(0.88, '#A97A28');
  g.addColorStop(1.0, '#6E4C14');
  return g;
}

function makeGoldRadial(ctx, cx, cy, r0, r1) {
  const g = ctx.createRadialGradient(cx - r1 * 0.28, cy - r1 * 0.28, r0, cx, cy, r1);
  g.addColorStop(0.0, '#FBF0C0');
  g.addColorStop(0.28, '#E2BE68');
  g.addColorStop(0.62, '#B6862D');
  g.addColorStop(0.86, '#7E5A1A');
  g.addColorStop(1.0, '#5A3E0F');
  return g;
}

function drawTrackedText(ctx, text, x, y, tracking, align = 'center') {
  if (!tracking) {
    ctx.textAlign = align;
    ctx.fillText(text, x, y);
    return;
  }
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth = widths.reduce((sum, w) => sum + w, 0) + tracking * Math.max(0, chars.length - 1);
  let cursor = x;
  if (align === 'center') cursor = x - totalWidth / 2;
  else if (align === 'right') cursor = x - totalWidth;

  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';
  for (let i = 0; i < chars.length; i++) {
    ctx.fillText(chars[i], cursor, y);
    cursor += widths[i] + tracking;
  }
  ctx.textAlign = prevAlign;
}

function drawPaper(ctx) {
  // Base warm ivory
  const bg = ctx.createRadialGradient(CX, DESIGN_H * 0.44, 180, CX, DESIGN_H * 0.5, DESIGN_W * 0.68);
  bg.addColorStop(0, '#FDFBF4');
  bg.addColorStop(0.55, '#F8F2E4');
  bg.addColorStop(1, '#EBE1C8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);

  // Subtle laid-paper grain & fine linen weave using a small cached pattern
  if (typeof document !== 'undefined') {
    const tile = document.createElement('canvas');
    tile.width = 180;
    tile.height = 180;
    const tctx = tile.getContext('2d');
    if (tctx) {
      const rand = mulberry32(262601);
      // Faint horizontal laid lines
      tctx.fillStyle = 'rgba(130, 108, 72, 0.022)';
      for (let y = 0; y < 180; y += 6) {
        tctx.fillRect(0, y, 180, 1);
      }
      // Faint vertical chain lines
      tctx.fillStyle = 'rgba(130, 108, 72, 0.018)';
      for (let x = 0; x < 180; x += 36) {
        tctx.fillRect(x, 0, 1, 180);
      }
      // Micro cotton fibers / tooth
      for (let i = 0; i < 650; i++) {
        const px = rand() * 180;
        const py = rand() * 180;
        const alpha = 0.012 + rand() * 0.022;
        tctx.fillStyle = rand() > 0.5 ? `rgba(110, 88, 52, ${alpha})` : `rgba(255, 252, 244, ${alpha * 1.4})`;
        tctx.fillRect(px, py, rand() > 0.8 ? 2 : 1, 1);
      }
      const pattern = ctx.createPattern(tile, 'repeat');
      if (pattern) {
        ctx.save();
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
        ctx.restore();
      }
    }
  }

  // Soft inner vignette frame
  const vig = ctx.createRadialGradient(CX, DESIGN_H * 0.5, DESIGN_H * 0.42, CX, DESIGN_H * 0.5, DESIGN_W * 0.64);
  vig.addColorStop(0, 'rgba(14, 26, 43, 0)');
  vig.addColorStop(1, 'rgba(92, 70, 38, 0.08)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, DESIGN_W, DESIGN_H);
}

function drawGuillocheEdge(ctx, x1, y1, x2, y2, amp, waves, strands, phaseShift, color) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const steps = Math.max(80, Math.round(len / 4));

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.15;
  for (let s = 0; s < strands; s++) {
    const phi = (s / strands) * Math.PI * 2 + phaseShift;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const w =
        Math.sin(t * Math.PI * 2 * waves + phi) * amp * 0.68 +
        Math.sin(t * Math.PI * 2 * (waves * 2) - phi * 1.5) * amp * 0.32;
      const px = x1 + dx * t + nx * w;
      const py = y1 + dy * t + ny * w;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawCornerRosette(ctx, cx, cy, r, goldGrad) {
  ctx.save();
  ctx.translate(cx, cy);

  // Subtle ivory backing so edge strands don't clash inside rosette
  ctx.beginPath();
  ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
  ctx.fillStyle = '#F7F0E0';
  ctx.fill();

  // Outer engraved midnight ring
  ctx.beginPath();
  ctx.arc(0, 0, r + 2, 0, Math.PI * 2);
  ctx.strokeStyle = '#0E1A2B';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Gold bezel ring
  ctx.beginPath();
  ctx.arc(0, 0, r - 4, 0, Math.PI * 2);
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.8;
  ctx.stroke();

  // Spirograph petals
  ctx.strokeStyle = 'rgba(14, 26, 43, 0.72)';
  ctx.lineWidth = 1.1;
  const petals = 16;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(r * 0.42, 0, r * 0.36, r * 0.14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Inner gold star burst
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    const rr = i % 2 === 0 ? r * 0.56 : r * 0.24;
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  // Center jewel
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
  ctx.fillStyle = '#0E1A2B';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2);
  ctx.fillStyle = goldGrad;
  ctx.fill();

  ctx.restore();
}

function drawBorders(ctx, goldGrad) {
  const outer = 68;
  const bandMid = 122;
  const inner = 176;

  // Outer crisp midnight frame
  ctx.strokeStyle = '#0E1A2B';
  ctx.lineWidth = 3.2;
  ctx.strokeRect(outer, outer, DESIGN_W - outer * 2, DESIGN_H - outer * 2);

  // Subtle gold double-line just inside outer frame
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.0;
  ctx.strokeRect(outer + 9, outer + 9, DESIGN_W - (outer + 9) * 2, DESIGN_H - (outer + 9) * 2);

  // Guilloche banknote band tint
  ctx.save();
  ctx.strokeStyle = 'rgba(184, 137, 52, 0.11)';
  ctx.lineWidth = 68;
  ctx.strokeRect(bandMid, bandMid, DESIGN_W - bandMid * 2, DESIGN_H - bandMid * 2);
  ctx.restore();

  // Interwoven guilloche strands on all 4 edges (midnight + burnished gold)
  const pad = 166;
  const xL = pad;
  const xR = DESIGN_W - pad;
  const yT = pad;
  const yB = DESIGN_H - pad;

  // Top & Bottom edges
  drawGuillocheEdge(ctx, xL, bandMid, xR, bandMid, 24, 24, 4, 0, 'rgba(14, 26, 43, 0.78)');
  drawGuillocheEdge(ctx, xL, bandMid, xR, bandMid, 20, 24, 3, Math.PI / 4, 'rgba(184, 137, 52, 0.85)');
  drawGuillocheEdge(ctx, xL, DESIGN_H - bandMid, xR, DESIGN_H - bandMid, 24, 24, 4, 0.2, 'rgba(14, 26, 43, 0.78)');
  drawGuillocheEdge(ctx, xL, DESIGN_H - bandMid, xR, DESIGN_H - bandMid, 20, 24, 3, Math.PI / 4 + 0.2, 'rgba(184, 137, 52, 0.85)');

  // Left & Right edges
  drawGuillocheEdge(ctx, bandMid, yT, bandMid, yB, 24, 18, 4, 0.1, 'rgba(14, 26, 43, 0.78)');
  drawGuillocheEdge(ctx, bandMid, yT, bandMid, yB, 20, 18, 3, Math.PI / 4 + 0.1, 'rgba(184, 137, 52, 0.85)');
  drawGuillocheEdge(ctx, DESIGN_W - bandMid, yT, DESIGN_W - bandMid, yB, 24, 18, 4, 0.3, 'rgba(14, 26, 43, 0.78)');
  drawGuillocheEdge(ctx, DESIGN_W - bandMid, yT, DESIGN_W - bandMid, yB, 20, 18, 3, Math.PI / 4 + 0.3, 'rgba(184, 137, 52, 0.85)');

  // Inner midnight border + gold fillet
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.0;
  ctx.strokeRect(inner - 9, inner - 9, DESIGN_W - (inner - 9) * 2, DESIGN_H - (inner - 9) * 2);

  ctx.strokeStyle = '#0E1A2B';
  ctx.lineWidth = 2.6;
  ctx.strokeRect(inner, inner, DESIGN_W - inner * 2, DESIGN_H - inner * 2);

  // Fine inner certificate rule with corner notch ornaments
  const inset = 204;
  ctx.strokeStyle = 'rgba(14, 26, 43, 0.28)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(inset, inset, DESIGN_W - inset * 2, DESIGN_H - inset * 2);

  // Corner rosettes
  const rr = 52;
  drawCornerRosette(ctx, bandMid, bandMid, rr, goldGrad);
  drawCornerRosette(ctx, DESIGN_W - bandMid, bandMid, rr, goldGrad);
  drawCornerRosette(ctx, bandMid, DESIGN_H - bandMid, rr, goldGrad);
  drawCornerRosette(ctx, DESIGN_W - bandMid, DESIGN_H - bandMid, rr, goldGrad);
}

function drawWaveformDivider(ctx, cx, y, halfWidth, peakHeight, goldGrad) {
  ctx.save();

  // Outer tapering hairlines
  const lineGrad = ctx.createLinearGradient(cx - halfWidth, y, cx + halfWidth, y);
  lineGrad.addColorStop(0, 'rgba(14, 26, 43, 0)');
  lineGrad.addColorStop(0.18, 'rgba(14, 26, 43, 0.55)');
  lineGrad.addColorStop(0.5, 'rgba(184, 137, 52, 0.95)');
  lineGrad.addColorStop(0.82, 'rgba(14, 26, 43, 0.55)');
  lineGrad.addColorStop(1, 'rgba(14, 26, 43, 0)');

  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - halfWidth, y);
  ctx.lineTo(cx - 170, y);
  ctx.moveTo(cx + 170, y);
  ctx.lineTo(cx + halfWidth, y);
  ctx.stroke();

  // Central acoustic waveform ornament
  const bars = 33;
  const spacing = 9.5;
  const startX = cx - ((bars - 1) * spacing) / 2;
  for (let i = 0; i < bars; i++) {
    const norm = (i - (bars - 1) / 2) / ((bars - 1) / 2); // -1..1
    const envelope = Math.cos(norm * Math.PI * 0.5);
    const harmonic = 0.45 + 0.55 * Math.abs(Math.sin(i * 0.92 + 0.3));
    const h = Math.max(3, peakHeight * envelope * envelope * harmonic);
    const x = startX + i * spacing;

    ctx.strokeStyle = i % 2 === 0 ? goldGrad : '#0E1A2B';
    ctx.lineWidth = Math.abs(norm) < 0.25 ? 2.6 : 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x, y + h);
    ctx.stroke();
  }

  // Tiny flanking diamonds
  for (const dir of [-1, 1]) {
    const dx = cx + dir * 184;
    ctx.fillStyle = goldGrad;
    ctx.beginPath();
    ctx.moveTo(dx, y - 5);
    ctx.lineTo(dx + 6, y);
    ctx.lineTo(dx, y + 5);
    ctx.lineTo(dx - 6, y);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawCrestEmblem(ctx, cx, cy, goldGrad) {
  ctx.save();
  ctx.translate(cx, cy);

  // Subtle winged audio-crest lines
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 1.6;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 34, 0);
    ctx.lineTo(dir * 108, 0);
    ctx.moveTo(dir * 42, -8);
    ctx.lineTo(dir * 86, -8);
    ctx.moveTo(dir * 42, 8);
    ctx.lineTo(dir * 86, 8);
    ctx.stroke();
  }

  // Outer diamond
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.lineTo(24, 0);
  ctx.lineTo(0, 24);
  ctx.lineTo(-24, 0);
  ctx.closePath();
  ctx.fillStyle = '#0E1A2B';
  ctx.fill();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Inner circle dot (mini knob reference)
  ctx.beginPath();
  ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
  ctx.fillStyle = goldGrad;
  ctx.fill();

  ctx.restore();
}

function drawMedallion(ctx, cx, cy, goldGrad) {
  const outerR = 132;
  ctx.save();
  ctx.translate(cx, cy);

  // Swallowtail ribbons behind medallion
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.rotate(dir * 0.28);
    ctx.fillStyle = '#122238';
    ctx.beginPath();
    ctx.moveTo(dir * 20, outerR * 0.45);
    ctx.lineTo(dir * 52, outerR * 1.38);
    ctx.lineTo(dir * 20, outerR * 1.24);
    ctx.lineTo(dir * -6, outerR * 1.38);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.restore();
  }

  // Soft embossed drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(14, 26, 43, 0.26)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 8;

  // Scalloped gold foil seal path
  const scallops = 36;
  ctx.beginPath();
  for (let i = 0; i <= scallops * 2; i++) {
    const a = (i / (scallops * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : outerR - 11;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = makeGoldRadial(ctx, 0, 0, 8, outerR);
  ctx.fill();
  ctx.restore();

  // Crisp engraved rim line on scallops
  ctx.strokeStyle = 'rgba(90, 62, 15, 0.65)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Inner midnight recessed plate
  ctx.beginPath();
  ctx.arc(0, 0, outerR - 22, 0, Math.PI * 2);
  ctx.fillStyle = '#0E1A2B';
  ctx.fill();
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Fine dotted beaded ring
  ctx.fillStyle = '#EED488';
  const beads = 48;
  for (let i = 0; i < beads; i++) {
    const a = (i / beads) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * (outerR - 30), Math.sin(a) * (outerR - 30), 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rotary knob radial dial scale ticks (7 o'clock to 5 o'clock sweep)
  const startA = Math.PI * 0.75;
  const endA = Math.PI * 2.25;
  const tickCount = 26;
  for (let i = 0; i <= tickCount; i++) {
    const t = i / tickCount;
    const a = startA + t * (endA - startA);
    const isMajor = i % 5 === 0 || i === tickCount;
    const rIn = isMajor ? 58 : 63;
    const rOut = isMajor ? 74 : 71;
    ctx.strokeStyle = i === tickCount ? '#FBF0C0' : 'rgba(232, 198, 108, 0.85)';
    ctx.lineWidth = isMajor ? 2.4 : 1.3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
    ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
    ctx.stroke();
  }

  // Metallic beveled knob cap
  const knobR = 49;
  ctx.beginPath();
  ctx.arc(0, -4, knobR, 0, Math.PI * 2);
  ctx.fillStyle = makeGoldRadial(ctx, 0, -4, 4, knobR);
  ctx.fill();
  ctx.strokeStyle = '#5A3E0F';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Inner brushed face
  ctx.beginPath();
  ctx.arc(0, -4, knobR - 9, 0, Math.PI * 2);
  ctx.fillStyle = '#15253C';
  ctx.fill();
  ctx.strokeStyle = 'rgba(244, 226, 162, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Knob pointer notch turned to maximum (26/26)
  const ptrA = endA;
  ctx.strokeStyle = '#FBF0C0';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(Math.cos(ptrA) * 16, -4 + Math.sin(ptrA) * 16);
  ctx.lineTo(Math.cos(ptrA) * (knobR - 11), -4 + Math.sin(ptrA) * (knobR - 11));
  ctx.stroke();

  // "26/26" engraved badge in center-bottom
  ctx.fillStyle = '#FBF0C0';
  ctx.font = `700 28px ${SERIF_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('26/26', 0, -3);

  // Micro label along lower inner rim
  ctx.fillStyle = '#E8C66C';
  ctx.font = `600 13px ${SERIF_STACK}`;
  drawTrackedText(ctx, 'HONORARY SEAL', 0, 82, 2.2, 'center');

  ctx.restore();
}

function drawSignatureBlock(ctx, cx, baselineY, goldGrad) {
  ctx.save();

  // Handwritten signature using caller-loaded LabHand font
  ctx.fillStyle = '#0E1A2B';
  ctx.font = `400 72px ${HAND_STACK}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Audio Citra', cx, baselineY - 22);

  // Custom calligraphic ink flourish under signature
  ctx.strokeStyle = '#0E1A2B';
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 210, baselineY + 8);
  ctx.bezierCurveTo(cx - 80, baselineY - 10, cx + 60, baselineY + 24, cx + 225, baselineY - 4);
  ctx.stroke();

  // Fine gold accent stroke paralleling flourish
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 175, baselineY + 14);
  ctx.quadraticCurveTo(cx + 15, baselineY + 26, cx + 190, baselineY + 4);
  ctx.stroke();

  // Printed signature caption
  ctx.fillStyle = '#0E1A2B';
  ctx.font = `700 25px ${SERIF_STACK}`;
  drawTrackedText(ctx, 'AUDIO CITRA', cx, baselineY + 52, 4.0, 'center');

  ctx.fillStyle = '#4A5869';
  ctx.font = `italic 24px ${SERIF_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText('Dean of Knobology', cx, baselineY + 84);

  ctx.restore();
}

function drawMetadataBlock(ctx, cx, baselineY, { answer, serial, date }, goldGrad) {
  const methodValue = METHOD_LABELS[answer] || 'Undisclosed';
  const methodLine = `Research method: ${methodValue}`;
  const dateText = String(date ?? '').trim() || '—';
  const serialText = String(serial ?? '').trim() || '—';

  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  // Research method line (scaled gently if long)
  let methodSize = 27;
  ctx.font = `italic ${methodSize}px ${SERIF_STACK}`;
  while (methodSize > 18 && ctx.measureText(methodLine).width > 560) {
    methodSize -= 1;
    ctx.font = `italic ${methodSize}px ${SERIF_STACK}`;
  }
  ctx.fillStyle = '#1B2D45';
  ctx.fillText(methodLine, cx, baselineY - 38);

  // Subtle gold divider rule
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 210, baselineY + 8);
  ctx.lineTo(cx + 210, baselineY + 8);
  ctx.stroke();

  // Date & Serial lines
  ctx.fillStyle = '#0E1A2B';
  ctx.font = `600 24px ${SERIF_STACK}`;
  drawTrackedText(ctx, `DATE: ${dateText}`, cx, baselineY + 50, 2.2, 'center');

  ctx.fillStyle = '#3B4A5C';
  ctx.font = `600 22px ${SERIF_STACK}`;
  drawTrackedText(ctx, `SERIAL: ${serialText}`, cx, baselineY + 84, 2.0, 'center');

  ctx.restore();
}

function fitNameFontSize(ctx, text, maxWidth) {
  let size = 122;
  const minSize = 42;
  while (size > minSize) {
    ctx.font = `italic 600 ${size}px ${SERIF_STACK}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return size;
    }
    size -= 2;
  }
  return minSize;
}

export function drawDiploma(canvas, options = {}) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const {
    name = '',
    answer = '',
    serial = '',
    date = '',
  } = options || {};

  const displayName = String(name ?? '').trim() || 'Your Name';
  const scaleX = canvas.width / DESIGN_W;
  const scaleY = canvas.height / DESIGN_H;

  ctx.save();
  ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
  ctx.clearRect(0, 0, DESIGN_W, DESIGN_H);

  const goldGrad = makeGoldGradient(ctx, 220, 120, DESIGN_W - 220, DESIGN_H - 120);

  // 1. Crisp ivory textured paper
  drawPaper(ctx);

  // 2. Ornate engraved guilloche interwoven banknote border & corner rosettes
  drawBorders(ctx, goldGrad);

  // 3. Top crest emblem
  drawCrestEmblem(ctx, CX, 276, goldGrad);

  // 4. Institutional masthead
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';

  ctx.fillStyle = '#0E1A2B';
  ctx.font = `700 44px ${SERIF_STACK}`;
  drawTrackedText(ctx, 'AUDIO CITRA', CX, 344, 14, 'center');

  ctx.fillStyle = '#7B5A1E';
  ctx.font = `600 26px ${SERIF_STACK}`;
  drawTrackedText(ctx, 'DEPARTMENT OF COMPLETELY UNNECESSARY ENGINEERING', CX, 392, 6.2, 'center');

  // 5. Upper sound waveform divider
  drawWaveformDivider(ctx, CX, 444, 860, 26, goldGrad);

  // 6. Certificate title
  ctx.fillStyle = '#4A5869';
  ctx.font = `italic 48px ${SERIF_STACK}`;
  ctx.textAlign = 'center';
  ctx.fillText('Certificate of', CX, 532);

  ctx.fillStyle = '#0E1A2B';
  ctx.font = `700 84px ${SERIF_STACK}`;
  ctx.fillText('Completely Unnecessary Engineering', CX, 628);

  // Subtle gold hairline accent below title
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(CX - 340, 668);
  ctx.lineTo(CX + 340, 668);
  ctx.stroke();

  // 7. Certification lead-in
  ctx.fillStyle = '#334357';
  ctx.font = `italic 42px ${SERIF_STACK}`;
  ctx.fillText('Audio Citra hereby certifies that', CX, 758);

  // 8. Personalized recipient name (measured to fit long names & Unicode)
  const nameSize = fitNameFontSize(ctx, displayName, 1840);
  ctx.font = `italic 600 ${nameSize}px ${SERIF_STACK}`;
  ctx.fillStyle = '#0E1A2B';
  ctx.fillText(displayName, CX, 912);

  // Burnished gold underline beneath name
  const measuredNameW = Math.min(1860, Math.max(520, ctx.measureText(displayName).width + 120));
  const ulGrad = ctx.createLinearGradient(CX - measuredNameW / 2, 944, CX + measuredNameW / 2, 944);
  ulGrad.addColorStop(0, 'rgba(184, 137, 52, 0)');
  ulGrad.addColorStop(0.15, '#B88934');
  ulGrad.addColorStop(0.5, '#EBD286');
  ulGrad.addColorStop(0.85, '#B88934');
  ulGrad.addColorStop(1, 'rgba(184, 137, 52, 0)');
  ctx.strokeStyle = ulGrad;
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(CX - measuredNameW / 2, 944);
  ctx.lineTo(CX + measuredNameW / 2, 944);
  ctx.stroke();

  // 9. Citation body
  ctx.fillStyle = '#1E2E44';
  ctx.font = `400 40px ${SERIF_STACK}`;
  ctx.fillText('has demonstrated extraordinary dedication to avoiding the completion of a mix.', CX, 1022);

  ctx.fillStyle = '#3A4A5E';
  ctx.font = `italic 36px ${SERIF_STACK}`;
  ctx.fillText('Having located all 26 Easter eggs, you are hereby awarded the honorary title of', CX, 1104);

  // 10. Honorary degree title
  ctx.fillStyle = '#0E1A2B';
  ctx.font = `700 94px ${SERIF_STACK}`;
  ctx.fillText('Doctor of Knobology, PhD', CX, 1218);

  // 11. Lower sound waveform divider
  drawWaveformDivider(ctx, CX, 1286, 760, 22, goldGrad);

  // 12. Tagline
  ctx.fillStyle = '#7B5A1E';
  ctx.font = `italic 36px ${SERIF_STACK}`;
  drawTrackedText(ctx, 'Entirely unaccredited. Absolutely deserved.', CX, 1352, 1.4, 'center');

  // 13. Bottom formal row: signature | scalloped gold medallion | method/date/serial
  drawSignatureBlock(ctx, 590, 1612, goldGrad);
  drawMedallion(ctx, CX, 1574, goldGrad);
  drawMetadataBlock(ctx, 2050, 1612, { answer, serial, date }, goldGrad);

  ctx.restore();
}
