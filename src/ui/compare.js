/* =========================================================================
   Two boats side by side, on the first screen: side views to the same scale, floor plans, sizes, prices.
   Everything comes from the configs, so a new price or plan shows up here by itself.
   ========================================================================= */
import { t, getLang } from '../i18n.js';
import { formatPrice } from '../engine/configurator.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (s) => parseFloat(String(s).replace(',', '.'));
/* "11.20 × 4.85 m · house 7.26 × 4.02 m (29.2 m²) · …" → what the table needs; works in every language */
export function sizesOf(m) {
  const line = m.tagline ?? '', two = [...line.matchAll(/([\d.,]+) × ([\d.,]+) m/g)], area = line.match(/\(([\d.,]+) m²\)/)?.[1];
  return { boat: two[0]?.[0], house: two[1]?.[0], length: num(two[0]?.[1]), area: num(area), areaText: area && `${area} m²`, rest: line.split(' · ').slice(2) };
}

export function createCompare(el, models, brand, { onPick, showPrices = () => true }) {
  const views = brand.sideViews ?? {}, side = [{ m: models[0], plan: null }, { m: models.at(-1), plan: null }];
  const group = (m, id) => m.groups.find((g) => g.id === id), plans = (m) => group(m, 'layout')?.options ?? [];
  const planOf = (s) => plans(s.m).find((o) => o.id === s.plan) ?? plans(s.m)[0];
  const signed = (n, text) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${text}`;
  const number = (n, digits) => Math.abs(n).toLocaleString(getLang(), { minimumFractionDigits: digits, maximumFractionDigits: digits });

  // "Modern 11 ProLine", "Modern 12 ProLine": the word all names end with is left out where room is short
  const last = models[0].name.split(' ').at(-1), short = (m) => (models.every((x) => x.name.endsWith(` ${last}`)) ? m.name.slice(0, -last.length - 1) : m.name);
  el.innerHTML = `<div class="cmp-grid">${[0, 1].map((i) => `
    <section class="cmp-boat" data-side="${i}">
      <label class="cmp-pick"><span class="sr-only">${t(i ? 'Second boat' : 'First boat')}</span><select>${models.map((m) => `<option value="${m.id}">${esc(short(m))}</option>`).join('')}</select><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 10 5 5 5-5"/></svg></label>
      <div class="cmp-view"></div>
      <div class="cmp-plan"><img alt="" decoding="async"></div>
      <div class="cmp-plans" role="group" aria-label="${t('Layout')}"></div>
      <button type="button" class="btn btn-primary cmp-go"></button>
    </section>`).join('')}</div>
    <p class="cmp-diff" aria-live="polite"></p>
    <table class="cmp-table"><thead class="sr-only"><tr><th></th><th></th><th></th></tr></thead><tbody></tbody></table>
    <p class="cmp-both"></p>`;
  const cols = [...el.querySelectorAll('.cmp-boat')];

  function price(s) { return s.m.basePrice + (showPrices() ? planOf(s)?.price ?? 0 : 0); }
  function draw() {
    const longest = Math.max(...side.map((s) => views[s.m.id]?.w ?? 1));
    side.forEach((s, i) => {
      const c = cols[i], v = views[s.m.id], p = planOf(s), list = plans(s.m), $ = (q) => c.querySelector(q);
      $('select').value = s.m.id;
      $('.cmp-view').innerHTML = v ? `<img src="${v.src}" width="${v.w}" height="${v.h}" alt="" style="width:${(100 * v.w / longest).toFixed(2)}%">` : '';
      const img = $('.cmp-plan img'); if (p?.plan && !img.src.endsWith(p.plan)) img.src = p.plan; img.alt = p ? t('Floor plan: {0}', p.name) : '';
      $('.cmp-plans').innerHTML = list.map((o) => `<button type="button" data-plan="${esc(o.id)}" aria-pressed="${o === p}">${esc(o.name)}</button>`).join('');
      $('.cmp-go').textContent = t('Configure {0}', short(s.m));
    });
    const [a, b] = side, A = sizesOf(a.m), B = sizesOf(b.m), th = el.querySelectorAll('.cmp-table th');
    side.forEach((s, i) => { th[i + 1].textContent = s.m.name; });
    const extra = (m, g, pick) => { const o = group(m, g)?.options.find(pick); return o && { name: o.name, price: o.price }; };
    const optional = (o, named) => (!o ? '–' : [named && esc(o.name.split(' · ').at(-1)), showPrices() && `<b>+${formatPrice(o.price, brand)}</b>`].filter(Boolean).join('<br>'));
    const drives = side.map((s) => extra(s.m, 'package', (o) => o.id !== 'static')), alu = side.map((s) => extra(s.m, 'floats', (o) => o.id === 'alu'));
    const rows = [
      [t('Base price with this floor plan'), ...side.map((s) => `<b class="cmp-price">${formatPrice(price(s), brand)}</b>`)],
      [t('Boat, length × width'), A.boat, B.boat],
      [t('House, length × width'), A.house, B.house],
      [t('Area inside'), A.areaText, B.areaText],
      [t('Floor plans to choose from'), ...side.map((s) => plans(s.m).length)],
      [t('Rows of floats'), ...side.map((s) => s.m.drive?.floats?.rows.length ?? '–')],
      [t('Drive package (option)'), ...drives.map((o) => optional(o, true))],
      ...(showPrices() ? [[t('Aluminium floats (option)'), ...alu.map((o) => optional(o))]] : []),
    ];
    el.querySelector('tbody').innerHTML = rows.map(([h, x, y]) => `<tr><th scope="row">${h}</th><td>${x ?? '–'}</td><td>${y ?? '–'}</td></tr>`).join('');
    const same = A.rest.filter((x) => B.rest.includes(x));
    el.querySelector('.cmp-both').textContent = a.m === b.m || !same.length ? '' : t('Both boats: {0}', same.join(' · '));
    const dl = B.length - A.length, da = B.area - A.area, dp = price(b) - price(a), diff = [];
    if (Math.abs(dl) > .001) diff.push(t('{0} m length', signed(dl, number(dl, 2))));
    if (Math.abs(da) > .001) diff.push(t('{0} m² inside', signed(da, number(da, 1))));
    if (dp) diff.push(signed(dp, formatPrice(Math.abs(dp), brand)));
    el.querySelector('.cmp-diff').innerHTML = diff.length ? `<span>${t('{0} compared with {1}', esc(short(b.m)), esc(short(a.m)))}</span> ${diff.map((d) => `<b>${d}</b>`).join(' ')}` : '';
  }
  el.addEventListener('change', (e) => {
    const i = +e.target.closest('[data-side]')?.dataset.side, m = models.find((x) => x.id === e.target.value);
    if (m) { side[i] = { m, plan: null }; draw(); }
  });
  el.addEventListener('click', (e) => {
    const s = side[+e.target.closest('[data-side]')?.dataset.side]; if (!s) return;
    const p = e.target.closest('[data-plan]');
    if (p) { s.plan = p.dataset.plan; draw(); el.querySelector(`[data-side="${side.indexOf(s)}"] [data-plan="${CSS.escape(s.plan)}"]`)?.focus({ preventScroll: true }); }
    else if (e.target.closest('.cmp-go')) onPick(s.m, planOf(s)?.id);
  });
  return {
    /* first: the boat already open, with its floor plan; next to it the next size up */
    open(first = null, plan = null) {
      if (first) { const i = models.indexOf(first); side[0] = { m: first, plan }; if (side[1].m === first) side[1] = { m: models[i + 1] ?? models[i - 1], plan: null }; }
      draw(); el.hidden = false; cols[0].querySelector('select').focus({ preventScroll: true });
    },
    draw,
  };
}
