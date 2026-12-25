/* =========================================================================
   UI — renders the option panel from config and keeps it in sync.
   ========================================================================= */
import { SHEET, TOUCH } from './viewport.js';
import { icons } from './icons.js';
import { formatPrice } from '../engine/configurator.js';
import { Spring } from '../engine/spring.js';
import { reference } from './pdf.js';
import { sendInquiry } from './inquiry.js';

/* Price difference label: "+2 400 €", "−8 900 €", or "Included" */
export const delta = (p, brand, zero = 'Included') =>
  !p ? zero : `${p > 0 ? '+' : '−'}${formatPrice(Math.abs(p), brand)}`;
// Option price text: a price, or its label (e.g. a catalogue upgrade priced on request)
const optPrice = (o, brand, zero) => (!o.price && o.priceLabel ? o.priceLabel : delta(o.price, brand, zero));

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Toasts (status / completion / warning feedback) ---------- */
export function toast(msg, ms = 2600, action = null) {
  const host = document.querySelector('.toasts');
  const el = document.createElement('div');
  el.className = 'toast glass-heavy'; el.setAttribute('role', 'status');
  const close = () => { if (el.classList.contains('out')) return; el.classList.add('out'); el.addEventListener('animationend', () => el.remove(), { once: true }); };
  if (action) {
    // message with one button, e.g. "Choose Victron"
    el.classList.add('toast-action');
    el.innerHTML = `<span>${esc(msg)}</span><button type="button" class="btn toast-btn">${esc(action.label)}</button>`;
    el.querySelector('button').addEventListener('click', () => { close(); action.run(); });
  } else el.textContent = msg;
  host.appendChild(el);
  setTimeout(close, ms);
}

/* ---------- Segmented control with sliding thumb ---------- */
export function segmented(container, items, current, onPick, label) {
  container.classList.add('seg', 'glass');
  container.setAttribute('role', 'radiogroup');
  container.setAttribute('aria-label', label);
  container.innerHTML = `<span class="seg-thumb"></span>` +
    items.map((i) => `<button type="button" data-id="${esc(i.id)}" aria-pressed="${i.id === current}">${i.icon ?? ''}${esc(i.label)}</button>`).join('');
  const thumb = container.querySelector('.seg-thumb');
  const place = () => {
    const b = container.querySelector('[aria-pressed="true"]');
    thumb.style.opacity = b ? 1 : 0;
    if (b) { thumb.style.width = `${b.offsetWidth}px`; thumb.style.transform = `translateX(${b.offsetLeft}px)`; }
  };
  // a row wider than its box scrolls: keep the chosen button in view, and let a mouse wheel scroll it sideways
  const reveal = (smooth) => {
    const b = container.querySelector('[aria-pressed="true"]');
    if (b && container.scrollWidth > container.clientWidth + 1)
      container.scrollTo({ left: b.offsetLeft - (container.clientWidth - b.offsetWidth) / 2, behavior: smooth ? 'smooth' : 'auto' });
  };
  // the soft edge shows only on a side where more buttons follow
  const edges = () => {
    const rest = container.scrollWidth - container.clientWidth - container.scrollLeft;
    container.classList.toggle('more-left', container.scrollLeft > 4); container.classList.toggle('more-right', rest > 4);
  };
  container.addEventListener('scroll', edges, { passive: true });
  container.addEventListener('wheel', (e) => {
    if (container.scrollWidth <= container.clientWidth + 1 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    container.scrollLeft += e.deltaY; e.preventDefault();
  }, { passive: false });
  // drag to scroll (finger or mouse); a drag never counts as a tap on the button under it
  let drag = null, dragged = false;
  container.addEventListener('pointerdown', (e) => {
    if (container.scrollWidth <= container.clientWidth + 1 || e.button > 0) return;
    e.stopPropagation();                         // the bottom sheet must not start its own drag here
    drag = { id: e.pointerId, x: e.clientX, left: container.scrollLeft, moved: false, v: 0, t: e.timeStamp, lx: e.clientX };
    dragged = false;
  });
  container.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved) { if (Math.abs(dx) < 6) return; drag.moved = true; container.setPointerCapture(e.pointerId); }
    container.scrollLeft = drag.left - dx;
    const dt = Math.max(e.timeStamp - drag.t, 1); drag.v = (e.clientX - drag.lx) / dt; drag.t = e.timeStamp; drag.lx = e.clientX;
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.moved) return;
    dragged = true;
    let v = -d.v * 16;                           // px per frame, glides to a stop
    const glide = () => { if (Math.abs(v) < 0.5) return; container.scrollLeft += v; v *= 0.92; requestAnimationFrame(glide); };
    requestAnimationFrame(glide);
  };
  container.addEventListener('pointerup', end);
  container.addEventListener('pointercancel', end);
  container.addEventListener('click', (e) => { if (dragged) { dragged = false; e.stopPropagation(); e.preventDefault(); } }, true);
  const set = (id) => { container.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id))); place(); reveal(true); };
  container.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (!b.dataset.action) set(b.dataset.id);
    onPick(b.dataset.id);
  });
  new ResizeObserver(() => { place(); reveal(false); edges(); }).observe(container);
  requestAnimationFrame(() => { place(); reveal(false); edges(); });
  return { set };
}

/* ---------- Option panel ---------- */
export function renderPanel(panelBody, cfg, brand, handlers) {
  const model = cfg.model;
  let lastRoom = null; const firstOfStep = new Set();
  panelBody.innerHTML = model.groups.map((g) => {
    let inner = '';
    // Room name once above the first group of each room (interior)
    let roomHead = '';
    if (g.room && g.room !== lastRoom) {
      const first = !firstOfStep.has(g.step); firstOfStep.add(g.step);
      roomHead = `<h2 class="room-head${first ? ' room-first' : ''}"${g.step ? ` data-step="${esc(g.step)}"` : ''}>${esc(g.room)}</h2>`;
    }
    lastRoom = g.room ?? lastRoom;
    if (g.type === 'variant' && g.display === 'swatches') {
      // Variant shown as round picture icons: o.icon = image URL, o.none = crossed circle
      inner = `<div class="swatches" role="radiogroup" aria-label="${esc(g.title)}">` + g.options.map((o) => `
        <button type="button" class="swatch${o.none ? ' swatch-none' : ''}" role="radio" data-g="${g.id}" data-o="${o.id}"
          ${o.icon ? `style="background-image:url('${esc(o.icon)}');background-size:cover;background-position:center"` : ''}
          aria-label="${esc(o.name)}, ${optPrice(o, brand, 'included')}" title="${esc(o.name)}${o.price || o.priceLabel ? ' · ' + esc(optPrice(o, brand)) : ''}"></button>`).join('') + `</div>`;
    } else if (g.type === 'material') {
      inner = `<div class="swatches" role="radiogroup" aria-label="${esc(g.title)}">` + g.options.map((o) => `
        <button type="button" class="swatch" role="radio" data-g="${g.id}" data-o="${o.id}"
          style="--sw:${esc(o.textures?.color ? (o.color ?? '#ffffff') : (o.swatch ?? o.color))}"
          ${o.photo ? `data-photo="${esc(o.photo)}"` : o.textures?.color ? `data-img="${esc(o.textures.color)}"`
            : o.textures ? `data-grooves="${Math.round(o.textures.rotation ?? 0) % 180 === 90 ? 'h' : 'v'}"`
            : (o.pattern || (o.swatch && o.map !== 'none') ? 'data-texture' : '')}
          aria-label="${esc(o.name)}, ${optPrice(o, brand, 'included')}" title="${esc(o.name)}${o.price || o.priceLabel ? ' · ' + esc(optPrice(o, brand)) : ''}"></button>`).join('') + `</div>`;
    } else if (g.type === 'variant') {
      inner = `<div class="options" role="radiogroup" aria-label="${esc(g.title)}">` + g.options.map((o) => `
        <button type="button" class="opt" role="radio" data-g="${g.id}" data-o="${o.id}">
          ${o.plan ? `<img class="opt-plan" src="${esc(o.plan)}" alt="Floor plan: ${esc(o.name)}" loading="lazy" width="1000" height="428">` : ''}
          <span class="opt-name">${esc(o.name)}</span>
          <span class="opt-price">${esc(optPrice(o, brand))}</span>
          ${o.desc ? `<span class="opt-desc">${esc(o.desc)}</span>` : ''}
        </button>`).join('') + `</div>`;
    } else {
      // Long lists stay calm: first few visible, the rest behind "Show all"
      const LIMIT = g.collapseAfter ?? 5;
      const extra = (o) => `
        <button type="button" class="opt" data-g="${g.id}" data-o="${o.id}" aria-pressed="false">
          <span class="opt-row"><span class="check">${icons.check}</span><span class="opt-name">${esc(o.name)}</span></span>
          <span class="opt-price">${o.price ? '+' + formatPrice(o.price, brand) : esc(o.priceLabel ?? 'On request')}</span>
          ${o.desc ? `<span class="opt-desc">${esc(o.desc)}</span>` : ''}
          ${o.note ? `<span class="opt-note">${esc(o.note)}</span>` : ''}
        </button>`;
      const head = g.options.slice(0, LIMIT), rest = g.options.slice(LIMIT);
      inner = `<div class="options">${head.map(extra).join('')}</div>` + (rest.length ? `
        <div class="options more" id="more-${g.id}" hidden>${rest.map(extra).join('')}</div>
        <button type="button" class="btn btn-glass more-btn" data-action="more" data-target="more-${g.id}" aria-expanded="false" aria-controls="more-${g.id}">Show all ${g.options.length}</button>` : '');
    }
    return `${roomHead}<section class="group" aria-labelledby="g-${g.id}"${g.step ? ` data-step="${esc(g.step)}"` : ''}>
      <div class="group-head"><h3 class="group-title" id="g-${g.id}">${esc(g.title)}</h3><span class="group-value" data-value="${g.id}"></span></div>
      <p class="group-needs" data-needs="${g.id}" hidden></p>
      ${g.desc ? `<p class="group-desc">${esc(g.desc)}</p>` : ''}
      ${inner}
    </section>`;
  }).join('');

  // Textured swatches show the pattern tinted by the colour
  panelBody.querySelectorAll('.swatch[data-texture]').forEach((s) => {
    s.style.backgroundImage = `repeating-linear-gradient(90deg, rgba(0,0,0,.18) 0 1px, transparent 1px 7px), linear-gradient(var(--sw), var(--sw))`;
  });
  // Relief-only materials (e.g. anthracite siding): plain colour with boards in the same
  // direction as on the boat — horizontal when the texture is turned 90°
  panelBody.querySelectorAll('.swatch[data-grooves]').forEach((s) => {
    const angle = s.dataset.grooves === 'h' ? '180deg' : '90deg';
    s.style.backgroundImage = `repeating-linear-gradient(${angle}, rgba(255,255,255,.07) 0 1px, rgba(0,0,0,.45) 1px 2.5px, transparent 2.5px 9px), linear-gradient(var(--sw), var(--sw))`;
  });
  // Catalogue photo (e.g. the La Mare catalogue decor) shown as it is
  panelBody.querySelectorAll('.swatch[data-photo]').forEach((s) => {
    s.style.backgroundImage = `url("${s.dataset.photo}")`;
    s.style.backgroundSize = 'cover';
    s.style.backgroundPosition = 'center';
  });
  // Real material photo in the circle, tinted exactly like the 3D surface (multiply)
  panelBody.querySelectorAll('.swatch[data-img]').forEach((s) => {
    s.style.backgroundImage = `url("${s.dataset.img}")`;
    s.style.backgroundSize = '260%';
    s.style.backgroundPosition = 'center';
    s.style.backgroundColor = 'var(--sw)';
    s.style.backgroundBlendMode = 'multiply';
  });

  panelBody.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.action === 'interior') return handlers.onInterior();
    if (b.dataset.action === 'more') {
      const box = panelBody.querySelector(`#${b.dataset.target}`);
      const open = box.hidden;
      box.hidden = !open;
      b.setAttribute('aria-expanded', String(open));
      b.textContent = open ? 'Show fewer' : `Show all ${box.parentElement.querySelectorAll('.opt').length}`;
      return;
    }
    if (b.dataset.g && b.getAttribute('aria-disabled') === 'true') return handlers.onLocked?.(b.dataset.g, b.dataset.o);
    if (b.dataset.g) handlers.onSelect(b.dataset.g, b.dataset.o);
  });

  // Arrow-key navigation inside radio groups
  panelBody.addEventListener('keydown', (e) => {
    const b = e.target.closest('[role="radio"]'); if (!b || !['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.key)) return;
    const all = [...b.parentElement.querySelectorAll('[role="radio"]')];
    const i = all.indexOf(b) + (['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : -1);
    const next = all[(i + all.length) % all.length];
    e.preventDefault(); next.focus(); next.click();
  });

  function sync() {
    for (const g of model.groups) {
      const sel = cfg.selectedOptions(g.id);
      // `when`: groups and options that don't apply to this configuration stay visible but greyed,
      // with what to choose first (a click explains it and offers to make that choice)
      const sec = panelBody.querySelector(`#g-${g.id}`)?.closest('.group');
      const gNeeds = cfg.needs(g.id);
      sec?.classList.toggle('is-locked', !!gNeeds);
      // a follow-up choice (e.g. the colour of the chosen blinds) only appears once it applies
      sec?.classList.toggle('is-off', !!gNeeds && !!g.followUp);
      const needsEl = panelBody.querySelector(`[data-needs="${g.id}"]`);
      if (needsEl) { needsEl.hidden = !gNeeds; needsEl.textContent = gNeeds ? cfg.explain(gNeeds) : ''; }
      panelBody.querySelectorAll(`[data-g="${g.id}"]`).forEach((b) => {
        const need = cfg.needs(g.id, b.dataset.o);
        b.setAttribute('aria-disabled', String(!!need));
        b.classList.toggle('is-locked', !!need);
        if (need) b.dataset.need = cfg.explain(need); else delete b.dataset.need;
        const t = b.querySelector('.opt-lock');
        if (need && !gNeeds && b.classList.contains('opt')) {
          if (!t) b.insertAdjacentHTML('beforeend', `<span class="opt-lock"></span>`);
          b.querySelector('.opt-lock').textContent = b.dataset.need;
        } else t?.remove();
      });
      panelBody.querySelectorAll(`[data-g="${g.id}"]`).forEach((b) => {
        const on = !gNeeds && (g.type === 'extras' ? cfg.isSelected(g.id, b.dataset.o) : cfg.isActive(g.id, b.dataset.o));
        if (g.type === 'extras') b.setAttribute('aria-pressed', String(on));
        else { b.setAttribute('aria-checked', String(on)); b.tabIndex = on ? 0 : -1; }
      });
      const v = panelBody.querySelector(`[data-value="${g.id}"]`);
      if (gNeeds) v.textContent = '';
      else if (g.type === 'extras') v.textContent = sel.filter((o) => cfg.available(g.id, o.id)).length ? `${sel.filter((o) => cfg.available(g.id, o.id)).length} selected` : 'None';
      else if (!cfg.isActive(g.id, sel[0].id)) v.textContent = 'None';
      else v.textContent = `${sel[0].name}${sel[0].price ? ' · ' + delta(sel[0].price, brand) : ''}`;
    }
  }
  sync();
  return { sync };
}

/* ---------- Animated price (spring count) ---------- */
export function priceTicker(el, brand) {
  const s = new Spring(0, { damping: 1, response: 0.5 });
  let raf = 0, first = true;
  return (value) => {
    if (first || matchMedia('(prefers-reduced-motion: reduce)').matches) { s.value = s.target = value; el.textContent = formatPrice(value, brand); first = false; return; }
    s.target = value; cancelAnimationFrame(raf);
    let last = performance.now();
    const loop = (now) => {
      s.step(Math.min((now - last) / 1000, 1 / 30)); last = now;
      el.textContent = formatPrice(Math.round(s.value), brand);
      if (!s.settled) raf = requestAnimationFrame(loop); else el.textContent = formatPrice(value, brand);
    };
    raf = requestAnimationFrame(loop);
  };
}

/* ---------- Quote modal ---------- */
export function openQuote(cfg, brand, { snapshot, shareUrl }) {
  const prev = document.activeElement;
  const root = document.createElement('div');
  root.className = 'modal-root';
  const lines = cfg.lines();
  root.innerHTML = `
    <div class="scrim"></div>
    <div class="modal glass-heavy" role="dialog" aria-modal="true" aria-labelledby="q-title">
      <button class="icon-btn close" aria-label="Close">${icons.close}</button>
      <h2 id="q-title">Request a quote</h2>
      <p class="sub">${esc(cfg.model.name)} · your configuration is attached.</p>
      <details class="summary-more"${TOUCH.matches || SHEET.matches ? '' : ' open'}><summary>Your choices (${lines.length})</summary>
      <ul class="summary">
        ${lines.map((l) => `<li><span class="k">${esc(l.group)}</span><span class="v">${esc(l.name)}${l.price && l.group !== 'Model' ? ` · ${delta(l.price, brand)}` : ''}</span></li>`).join('')}
      </ul></details>
      <ul class="summary">
        <li class="total"><span>Total</span><span>${formatPrice(cfg.total, brand)}</span></li>
      </ul>
      <form novalidate>
        <div class="field-row">
          <div class="field"><label for="q-name">Name</label><input id="q-name" name="name" autocomplete="name" required></div>
          <div class="field"><label for="q-phone">Phone</label><input id="q-phone" name="phone" type="tel" autocomplete="tel"></div>
        </div>
        <div class="field"><label for="q-email">E-mail</label><input id="q-email" name="email" type="email" autocomplete="email" required></div>
        <div class="field"><label for="q-place">Location (optional)</label><input id="q-place" name="place" autocomplete="address-level2" placeholder="Town, marina or lake"></div>
        <input name="_honey" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" style="display:none">
        <div class="field"><label for="q-msg">Message (optional)</label><textarea id="q-msg" name="message" rows="3" placeholder="Timing, questions…"></textarea></div>
        <button class="btn btn-primary btn-block" type="submit">Send request</button>
        <p class="form-note">${esc(brand.vatNote)}. Prices are indicative until confirmed by ${esc(brand.name)}.${brand.privacy ? ` Your details are used only to prepare the quote. <a href="${esc(brand.privacy)}" target="_blank" rel="noopener" style="color:inherit">Privacy policy</a>` : ''}</p>
      </form>
    </div>`;
  document.body.appendChild(root);
  const close = () => { root.remove(); removeEventListener('keydown', onKey); prev?.focus?.(); };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'Tab') {   // focus trap
      const f = [...root.querySelectorAll('button, summary, input:not([tabindex="-1"]), textarea')];
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
      else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
    }
  };
  addEventListener('keydown', onKey);
  root.querySelector('.scrim').addEventListener('click', close);
  root.querySelector('.close').addEventListener('click', close);
  // on touch screens the keyboard would cover the form before it is seen
  root.querySelector(TOUCH.matches ? '.close' : '#q-name').focus({ preventScroll: true });

  root.querySelector('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    if (!data.name?.trim() || !/^\S+@\S+\.\S+$/.test(data.email || '')) {
      form.querySelectorAll('[required]').forEach((i) => { if (!i.value.trim() || (i.type === 'email' && !/^\S+@\S+\.\S+$/.test(i.value))) i.setAttribute('aria-invalid', 'true'); });
      toast('Please enter your name and a valid e-mail');
      return;
    }
    const link = shareUrl(), ref = reference(cfg, brand.refPrefix ?? brand.name.slice(0, 2).toUpperCase());
    if (data._honey) { toast('Request sent'); close(); return; }   // filled only by bots
    const byMail = () => {
      const body = [`Name: ${data.name}`, `E-mail: ${data.email}`, `Phone: ${data.phone || '-'}`, `Location: ${data.place || '-'}`, `Reference: ${ref}`, '',
        ...lines.map((l) => `${l.group}: ${l.name}`), `Total: ${formatPrice(cfg.total, brand)}`, '', `Configuration link: ${link}`, '', data.message || ''].join('\n');
      location.href = `mailto:${brand.quoteEmail}?subject=${encodeURIComponent(`Quote request: ${cfg.model.name} (${ref})`)}&body=${encodeURIComponent(body)}`;
    };
    const btn = form.querySelector('[type="submit"]');
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      if (brand.inquiry) {
        const r = await sendInquiry({ cfg, brand, data, ref, link });
        if (!r.saved && !r.mailed) throw new Error('not sent');
      } else if (brand.quoteEndpoint) {
        const r = await fetch(brand.quoteEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
          ...data, brand: brand.id, model: cfg.model.id, reference: ref, total: cfg.total, currency: brand.currency, configuration: lines, link }) });
        if (!r.ok) throw new Error(r.status);
      } else { byMail(); close(); toast('Opening your e-mail app…'); return; }
      close();
      toast(`Request sent. Your reference: ${ref}`, 7000);
    } catch {
      btn.disabled = false; btn.textContent = 'Send request';
      toast('Couldn’t send the request', 12000, { label: 'Send by e-mail', run: byMail });
    }
  });
}
