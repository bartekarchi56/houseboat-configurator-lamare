/* =========================================================================
   Configuration PDF: cover with the exterior, then the full specification with
   order codes and prices, then the renders: exterior views, interior rooms and
   close-ups of the choices (A4, vector text).
   Images come from the live 3D model (same renderer as "Save image"), so the
   PDF always shows the visitor's own choices.
   Libraries are self-hosted in assets/vendor (jsPDF 2.5.1, qrcode-generator
   1.4.4) and loaded only when a PDF is made. Font: Inter (OFL), subset to
   Latin incl. Polish by scripts/pdf/make-fonts.py.
   ========================================================================= */
import { formatPrice } from '../engine/configurator.js';

const BASE = new URL('../../', import.meta.url).href;
const INK = [17, 17, 17], MUTED = [110, 110, 110], LINE = [228, 226, 222], SOFT = [246, 245, 242];
const A4 = { w: 210, h: 297 }, M = 18, CW = A4.w - 2 * M;

const scripts = new Map();
function loadScript(path) {
  if (!scripts.has(path)) scripts.set(path, new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = BASE + path; s.onload = resolve; s.onerror = () => reject(new Error(`Could not load ${path}`));
    document.head.appendChild(s);
  }));
  return scripts.get(path);
}
async function fontB64(file) {
  const buf = new Uint8Array(await (await fetch(BASE + 'assets/fonts/' + file)).arrayBuffer());
  let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
const hex = (c) => { const m = /^#?([0-9a-f]{6})$/i.exec(c ?? ''); if (!m) return null; const n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

/* PNG data URL → JPEG of the same size (a quarter of the bytes in the PDF) */
function toJpeg(src, quality = 0.9, maxW = Infinity) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, maxW / img.naturalWidth);
      const c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      resolve({ url: c.toDataURL('image/jpeg', quality), w: c.width, h: c.height });
    };
    img.onerror = reject; img.src = src;
  });
}

/* Short reference for this exact configuration, e.g. LM-251205-7F3A */
export function reference(cfg, prefix) {
  let h = 2166136261; for (const ch of cfg.encode()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const d = new Date(), p2 = (n) => String(n).padStart(2, '0');
  return `${prefix}-${String(d.getFullYear()).slice(2)}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${(h >>> 0).toString(16).slice(-4).toUpperCase().padStart(4, '0')}`;
}

/* The chosen options in panel order: [{ section, room, group, option }] */
function chosen(cfg) {
  const out = [];
  for (const g of cfg.model.groups) {
    if (!cfg.available(g.id)) continue;
    for (const o of cfg.selectedOptions(g.id)) {
      if (g.type === 'extras' ? !cfg.available(g.id, o.id) : !cfg.isActive(g.id, o.id)) continue;
      out.push({ section: g.step === 'interior' ? 'Interior' : 'Exterior', room: g.room ?? null, group: g, option: o });
    }
  }
  // exterior first, then the interior room by room (same order as the panel's room headings)
  const at = new Map(cfg.model.groups.map((g, i) => [g, i]));
  const key = (it) => (it.section === 'Interior' ? 1e6 + (it.group._rank ?? 5e5) * 100 : 0) + at.get(it.group);
  return out.sort((a, b) => key(a) - key(b));
}

/* Views for the PDF: the model's camera presets, plus a stern three-quarter view */
function views(cfg) {
  // room views follow the choices (chosen layout), rooms it does not have are left out
  const cams = Object.fromEntries(Object.entries(cfg.model.cameras ?? {}).filter(([, c]) => !c.when || c.when(cfg)).map(([id, c]) => [id, c.view ? { ...c, ...c.view(cfg) } : c]));
  const ext = cams.exterior;
  const stern = ext && { label: 'Stern', pos: [-ext.pos[0], ext.pos[1], -ext.pos[2]], target: [-ext.target[0], ext.target[1], -ext.target[2]] };
  const pick = (id, label) => cams[id] && { id, label: label ?? cams[id].label, preset: cams[id] };
  return {
    hero: pick('exterior', 'Exterior'),
    exterior: [pick('side', 'Side'), pick('bow', 'Bow'), stern && { id: 'stern', label: 'Stern', preset: stern }].filter(Boolean),
    interior: Object.entries(cams).filter(([, c]) => c.inside && c.pdf !== false).map(([id, c]) => ({ id, label: c.label, preset: c })),
  };
}

/* Close-ups of the chosen options: the view the panel flies to when an option is picked
   (option.camera or group.camera given as { pos, target } or a function of the choices),
   for every choice that changes the 3D model. Shared views are rendered once. */
function details(cfg, items) {
  const seen = new Map(), out = [];
  for (const it of items) {
    const g = it.group, o = it.option;
    const visual = (o.show?.length > 0) || o.materials || g.type === 'material' || (g.type !== 'extras' && (o.color || o.textures));
    if (!visual || (Array.isArray(o.show) && !o.show.length && !o.materials && !o.color && !o.textures)) continue;   // e.g. "No roof terrace"
    let view = o.camera ?? g.camera;
    if (typeof view === 'function') view = view(cfg);
    if (!view || typeof view === 'string' || !view.pos) continue;   // named presets are already rendered
    const key = [...view.pos, ...view.target].map((n) => n.toFixed(2)).join(',');
    const name = o.name.split(' · ')[0];
    if (seen.has(key)) { seen.get(key).more.push(name); continue; }
    const d = { id: `detail${out.length}`, label: g.title, name, more: [], preset: view };
    seen.set(key, d); out.push(d);
    if (out.length >= 18) break;
  }
  return out;
}

/* Water plates (scripts/plates): a lake and sky rendered in Blender from each exterior PDF
   camera. Used only while the view's camera still matches the one the plate was made from. */
async function loadPlates(model) {
  try {
    const idx = await (await fetch(BASE + 'assets/plates/plates.json')).json();
    const out = {};
    if (idx.pano) {                          // 360° lake for the interior views (through the windows)
      const img = new Image(); img.src = BASE + idx.pano.file;
      out.pano = img.decode().then(() => ({ pano: img, waterY: idx.pano.waterY })).catch(() => null);
    }
    const m = idx.models?.[model.id];
    if (!m) { out.pano = await out.pano; return out; }
    const margin = Math.tan(idx.fovY * Math.PI / 360) / Math.tan(35 * Math.PI / 360);
    await Promise.all(Object.entries(m.views).map(async ([id, p]) => {
      const img = new Image(); img.src = BASE + p.file;
      try { await img.decode(); out[id] = { img, margin, waterY: m.waterY, pos: p.pos, target: p.target }; } catch { /* no plate */ }
    }));
    out.pano = await out.pano;
    return out;
  } catch { return {}; }
}
const same = (a, b) => a && b && a.every((v, i) => Math.abs(v - b[i]) < 1e-3);

/* Render every view from the live model. Restores camera, interior mode and theme. */
async function capture(stage, list, onStep, plates = {}) {
  const cam = stage.camera, ctl = stage.controls;
  const keep = { pos: cam.position.toArray(), target: ctl.target.toArray(), inside: stage.isInterior(), theme: document.documentElement.dataset.theme };
  stage.setTheme('light');                                   // printed pages: always the light studio
  const shots = {};
  try {
    for (const [i, v] of list.entries()) {
      stage.flyTo(v.preset, { instant: true }); ctl.update();
      stage.invalidate(4); await frame();
      const pl = plates[v.id], plate = v.preset.inside ? plates.pano ?? null : pl && same(pl.pos, v.preset.pos) && same(pl.target, v.preset.target) ? pl : null;
      shots[v.id] = await toJpeg(stage.snapshot(1800, { fit: v.preset.inside ? 0 : 0.84, plate }), 0.88);
      onStep?.(i + 1, list.length);
    }
  } finally {
    stage.setTheme(keep.theme);
    stage.flyTo({ pos: keep.pos, target: keep.target, inside: keep.inside }, { instant: true });
    if (keep.inside) { ctl.target.fromArray(keep.target); }
    ctl.update(); stage.invalidate(4);
  }
  return shots;
}

/* Catalogue photos used as swatches, small */
async function swatches(items) {
  const out = new Map();
  await Promise.all(items.map(async ({ option: o }) => {
    if (!o.photo || out.has(o.photo)) return;
    try { out.set(o.photo, await toJpeg(BASE + o.photo, 0.85, 96)); } catch { /* no swatch */ }
  }));
  return out;
}

export async function makeConfigurationPdf({ stage, cfg, brand, shareUrl, onProgress = () => {} }) {
  onProgress('Preparing…', 0.02);
  await Promise.all([loadScript('assets/vendor/jspdf-2.5.1.umd.min.js'), loadScript('assets/vendor/qrcode-generator-1.4.4.js')]);
  const [regular, medium, semi] = await Promise.all(['Inter-Regular.ttf', 'Inter-Medium.ttf', 'Inter-SemiBold.ttf'].map(fontB64));

  const model = cfg.model, v = views(cfg);
  const items = chosen(cfg);
  const det = details(cfg, items);
  const list = [v.hero, ...v.exterior, ...v.interior, ...det].filter(Boolean);
  const plates = await loadPlates(model);
  const shots = await capture(stage, list, (i, n) => onProgress(`Rendering view ${i} of ${n}`, 0.05 + 0.8 * (i / n)), plates);
  onProgress('Laying out the pages', 0.88);
  const sw = await swatches(items);
  const eu = brand.euMark?.en?.png ? await toJpeg(BASE + brand.euMark.en.png, 0.92).catch(() => null) : null;

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  [['Inter-Regular.ttf', 'Inter', regular], ['Inter-Medium.ttf', 'InterMedium', medium], ['Inter-SemiBold.ttf', 'InterSemi', semi]]
    .forEach(([f, name, b64]) => { doc.addFileToVFS(f, b64); doc.addFont(f, name, 'normal'); });
  const font = (name, size, color = INK) => { doc.setFont(name, 'normal'); doc.setFontSize(size); doc.setTextColor(...color); };
  const accent = hex(brand.accent) ?? [200, 169, 106];
  const ref = reference(cfg, brand.refPrefix ?? (brand.name || 'CFG').slice(0, 2).toUpperCase());
  const date = new Date().toLocaleDateString(brand.docLocale ?? 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  const url = shareUrl();
  const price = (p) => formatPrice(p, brand);
  const wordmark = (x, y, size) => { font('InterSemi', size); doc.text(brand.name.toUpperCase(), x, y, { charSpace: size * 0.09 }); };
  const image = (shot, x, y, w) => { const h = w * shot.h / shot.w; doc.addImage(shot.url, 'JPEG', x, y, w, h, undefined, 'FAST'); return h; };
  const caption = (text, x, y) => { font('InterMedium', 8, MUTED); doc.text(text.toUpperCase(), x, y, { charSpace: 0.35 }); };
  const eyebrow = (n, text, y) => {
    doc.setFillColor(...accent); doc.rect(M, y - 2.6, 6, 0.7, 'F');
    font('InterMedium', 8, MUTED); doc.text(`${n}  ${text}`.toUpperCase(), M + 9, y, { charSpace: 0.5 });
  };
  const pageTitle = (n, kicker, title) => {
    eyebrow(n, kicker, 30);
    font('InterSemi', 22); doc.text(title, M, 41);
    return 50;
  };

  /* ---------- 1 · Cover ---------- */
  wordmark(M, 22, 13);
  font('Inter', 8.5, MUTED);
  doc.text(['Configuration', ref], A4.w - M, 18.5, { align: 'right', lineHeightFactor: 1.5 });
  font('InterSemi', 30); doc.text(model.name, M, 46);
  font('Inter', 11, MUTED); doc.text(doc.splitTextToSize(model.tagline ?? '', CW), M, 54);
  let y = 63;
  if (v.hero) y += image(shots.exterior, M, y, CW) + 10;
  // key facts
  const facts = [['Approximate price', price(cfg.total), `Net of VAT. Final price confirmed by the ${brand.name} team`], ['Configuration', ref, 'Reference for your enquiry'], ['Date', date, 'Prices valid at this date']];
  const fw = CW / 3;
  facts.forEach(([k, val, sub], i) => {
    const x = M + i * fw;
    if (i) { doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(x - 4, y, x - 4, y + 19); }
    font('InterMedium', 7.5, MUTED); doc.text(k.toUpperCase(), x, y + 3, { charSpace: 0.4 });
    font(i ? 'InterMedium' : 'InterSemi', i ? 12 : 15); doc.text(val, x, y + 11);
    font('Inter', 7.5, MUTED); doc.text(doc.splitTextToSize(sub, fw - 8), x, y + 16.5);
  });
  y += 28;
  // highlights: the first exterior choices that matter
  const want = ['package', 'elevation', 'frame', 'roofterrace', 'deck', 'layout'];
  const hl = want.map((id) => items.find((it) => it.group.id === id)).filter(Boolean).slice(0, 4);
  if (hl.length && y < 238) {
    doc.setDrawColor(...LINE); doc.line(M, y, A4.w - M, y); y += 7;
    hl.forEach((it, i) => {
      const x = M + (i % 2) * (CW / 2), yy = y + Math.floor(i / 2) * 10;
      font('InterMedium', 7.5, MUTED); doc.text(it.group.title.toUpperCase(), x, yy, { charSpace: 0.35 });
      font('Inter', 9.5); doc.text(doc.splitTextToSize(it.option.name.split(' · ')[0], CW / 2 - 6)[0], x, yy + 4.6);
    });
  }
  // QR to reopen the configuration
  const qr = window.qrcode(0, 'L'); qr.addData(url); qr.make();
  const n = qr.getModuleCount(), qs = 30, cell = qs / n, qx = A4.w - M - qs, qy = A4.h - M - qs - 4;
  doc.setFillColor(...INK);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) doc.rect(qx + c * cell, qy + r * cell, cell + 0.02, cell + 0.02, 'F');
  font('InterMedium', 9); doc.text('Open this configuration online', qx - 5, qy + 9, { align: 'right' });
  font('Inter', 8, MUTED); doc.text(['Scan the code to continue designing,', 'or to share it with family and friends.'], qx - 5, qy + 14, { align: 'right', lineHeightFactor: 1.45 });

  // EU funding mark, bottom left of the cover (links to the project page)
  if (eu) {
    const eh = 10, ew = eh * eu.w / eu.h, ey = qy + 19;
    doc.addImage(eu.url, 'JPEG', M, ey, ew, eh, undefined, 'FAST');
    if (brand.euMark.href) doc.link(M, ey, ew, eh, { url: brand.euMark.href });
  }

  /* ---------- 2 · Specification (the configuration first, the renders after it) ---------- */
  doc.addPage(); y = pageTitle('01', 'Specification', 'Your configuration');
  const COL = { group: M, choice: M + 52, code: M + 136, price: A4.w - M };
  const head = () => {
    font('InterMedium', 7.5, MUTED);
    doc.text('ITEM', COL.group, y, { charSpace: 0.4 }); doc.text('CHOICE', COL.choice, y, { charSpace: 0.4 });
    doc.text('CODE', COL.code, y, { charSpace: 0.4 }); doc.text('PRICE', COL.price, y, { align: 'right', charSpace: 0.4 });
    y += 2.5; doc.setDrawColor(...INK); doc.setLineWidth(0.3); doc.line(M, y, A4.w - M, y); y += 5;
  };
  const room = (title, size = 8) => {
    if (y > A4.h - 40) { doc.addPage(); y = 26; head(); }
    font('InterSemi', size, title === 'Exterior' || title === 'Interior' ? INK : accent.map((c) => c * 0.75));
    doc.text(title.toUpperCase(), M, y + 1, { charSpace: 0.5 }); y += 5.5;
  };
  const row = (label, choice, code, p, swatch, plabel) => {
    const tx = COL.choice + (swatch ? 6.5 : 0);
    font('Inter', 9.2); const lines = doc.splitTextToSize(choice, COL.code - tx - 4);
    font('Inter', 8); const glines = doc.splitTextToSize(label, COL.choice - COL.group - 4);
    const h = Math.max(lines.length, glines.length) * 4.1 + 3.6;
    if (y + h > A4.h - 24) { doc.addPage(); y = 26; head(); }
    font('Inter', 8, MUTED); doc.text(glines, COL.group, y + 1, { lineHeightFactor: 1.4 });
    if (swatch?.img) doc.addImage(swatch.img.url, 'JPEG', COL.choice, y - 2.2, 4.6, 4.6, undefined, 'FAST');
    else if (swatch?.rgb) { doc.setFillColor(...swatch.rgb); doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.rect(COL.choice, y - 2.2, 4.6, 4.6, 'FD'); }
    font('Inter', 9.2); doc.text(lines, tx, y + 1, { lineHeightFactor: 1.4 });
    font('Inter', 8, MUTED); if (code) doc.text(String(code), COL.code, y + 1);
    if (p) { font('InterMedium', 9.2); doc.text(price(p), COL.price, y + 1, { align: 'right' }); }
    else { font('Inter', 8.5, MUTED); doc.text(plabel ?? 'Included', COL.price, y + 1, { align: 'right' }); }
    y += h; doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.line(M, y - 3, A4.w - M, y - 3); y += 1.2;
  };
  head();
  room('Model', 8);
  row('Base price', model.name, null, model.basePrice);
  let section = null, lastRoom = null;
  for (const it of items) {
    if (it.section !== section) { section = it.section; lastRoom = null; y += 3; room(section, 9); }
    if (it.room && it.room !== lastRoom) { lastRoom = it.room; room(it.room); }
    const o = it.option;
    const color = o.textures?.color ? null : hex(o.swatch ?? o.color);
    const img = o.photo ? sw.get(o.photo) : null;
    row(it.group.title, o.name, o.code, o.price || 0, img ? { img } : color && it.group.type !== 'extras' ? { rgb: color } : null, o.priceLabel);
  }
  // total
  if (y > A4.h - 62) { doc.addPage(); y = 26; }
  y += 4;
  doc.setFillColor(...SOFT); doc.rect(M, y, CW, 25, 'F');
  doc.setFillColor(...accent); doc.rect(M, y, 1.2, 25, 'F');
  font('InterSemi', 11); doc.text('Approximate total price', M + 7, y + 9.5);
  font('Inter', 8, MUTED); doc.text(`${brand.vatNote}. The ${brand.name} team will review your configuration and confirm the final price.`, M + 7, y + 15.5, { maxWidth: 118 });
  font('InterSemi', 19); doc.text(price(cfg.total), A4.w - M - 6, y + 15, { align: 'right' });
  y += 34;
  font('Inter', 7.8, MUTED);
  const note = `This document summarises configuration ${ref}, made in the ${brand.name} online configurator on ${date}. `
    + `All prices are approximate: the ${brand.name} team reviews every configuration and confirms the final price. The images are visualisations of the 3D model; `
    + 'materials, colours and details of the finished houseboat may differ slightly.';
  doc.text(doc.splitTextToSize(note, CW), M, y, { lineHeightFactor: 1.5 });


  /* ---------- 3 · Exterior ---------- */
  if (v.exterior.length) {
    doc.addPage(); y = pageTitle('02', 'Your houseboat', 'Exterior');
    const [first, ...rest] = v.exterior;
    y += image(shots[first.id], M, y, CW) + 4.5; caption(first.label, M, y); y += 7;
    const w2 = (CW - 6) / 2;
    let h2 = 0;
    rest.slice(0, 2).forEach((s, i) => { h2 = image(shots[s.id], M + i * (w2 + 6), y, w2); caption(s.label, M + i * (w2 + 6), y + h2 + 4.5); });
    y += h2 + 10;
    // the chosen exterior finishes as swatches
    const fin = items.filter((it) => it.section === 'Exterior' && it.group.type !== 'extras' && (it.option.photo ? sw.get(it.option.photo) : hex(it.option.swatch ?? it.option.color))).slice(0, 6);
    if (fin.length && y < A4.h - 45) {
      doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(M, y, A4.w - M, y); y += 6;
      font('InterMedium', 7.5, MUTED); doc.text('FINISHES', M, y, { charSpace: 0.5 }); y += 4;
      const cw = CW / 6;
      fin.forEach((it, i) => {
        const x = M + i * cw, o = it.option, img = o.photo && sw.get(o.photo);
        if (img) doc.addImage(img.url, 'JPEG', x, y, 11, 11, undefined, 'FAST');
        else { doc.setFillColor(...hex(o.swatch ?? o.color)); doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.rect(x, y, 11, 11, 'FD'); }
        font('InterMedium', 6.8, MUTED); doc.text(doc.splitTextToSize(it.group.title.toUpperCase(), cw - 3)[0], x, y + 15, { charSpace: 0.2 });
        font('Inter', 8); doc.text(doc.splitTextToSize(o.name.split(' · ')[0], cw - 3).slice(0, 2), x, y + 19, { lineHeightFactor: 1.3 });
      });
    }
  }

  /* ---------- 4 · Interior ---------- */
  if (v.interior.length) {
    const w2 = (CW - 6) / 2, h2 = w2 * 2 / 3;
    v.interior.forEach((s, i) => {
      if (i % 6 === 0) { doc.addPage(); y = pageTitle('03', 'Inside', i ? 'Interior (continued)' : 'Interior'); }
      const k = i % 6, x = M + (k % 2) * (w2 + 6), yy = y + Math.floor(k / 2) * (h2 + 12);
      // one room alone on its row spans the full width
      const alone = k % 2 === 0 && i === v.interior.length - 1 && k < 4;
      const h = image(shots[s.id], x, yy, alone ? CW : w2);
      caption(s.label, x, yy + h + 4.5);
    });
  }

  /* ---------- 5 · Your choices up close ---------- */
  if (det.length) {
    const w2 = (CW - 6) / 2, h2 = w2 * 2 / 3;
    det.forEach((s, i) => {
      if (i % 6 === 0) { doc.addPage(); y = pageTitle('04', 'Details', i ? 'Your choices up close (continued)' : 'Your choices up close'); }
      const k = i % 6, x = M + (k % 2) * (w2 + 6), yy = y + Math.floor(k / 2) * (h2 + 15);
      const h = image(shots[s.id], x, yy, w2);
      caption(s.label, x, yy + h + 4.5);
      const names = [s.name, ...s.more].join('  ·  ');
      font('Inter', 8.5); doc.text(doc.splitTextToSize(names, w2)[0], x, yy + h + 9);
    });
  }

  /* ---------- Header and footer on every page ---------- */
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    if (p > 1) {
      wordmark(M, 15, 9);
      font('Inter', 8, MUTED); doc.text(`${model.name}  ·  ${ref}`, A4.w - M, 15, { align: 'right' });
      doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(M, 18.5, A4.w - M, 18.5);
    }
    doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(M, A4.h - 12.5, A4.w - M, A4.h - 12.5);
    font('Inter', 7.5, MUTED);
    doc.text(`${brand.name}  ·  ${model.name}  ·  ${date}`, M, A4.h - 8);
    doc.text(`${p} / ${pages}`, A4.w - M, A4.h - 8, { align: 'right' });
  }
  doc.setProperties({ title: `${brand.name} ${model.name} · ${ref}`, subject: 'Houseboat configuration', creator: `${brand.name} configurator` });
  onProgress('Done', 1);
  return { blob: doc.output('blob'), filename: `${brand.name}-${model.name}-${ref}.pdf`.replace(/\s+/g, '-') };
}
