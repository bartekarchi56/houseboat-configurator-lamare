/* =========================================================================
   First screen: all boats from the side, drawn to the same scale (brand.sideViews, scripts/side-views.js).
   It opens when the address names no boat; the brand button in the top bar brings it back.
   ========================================================================= */
import { t } from '../i18n.js';
import { formatPrice } from '../engine/configurator.js';
import { icons } from './icons.js';
import { createCompare } from './compare.js';

export function createChooser(models, brand, { onLook = () => {}, showPrices } = {}) {
  const el = document.querySelector('#chooser'), list = el.querySelector('.boats'), back = el.querySelector('.chooser-back');
  const views = brand.sideViews ?? {}, rest = () => [...document.body.children].filter((x) => x !== el && !x.matches('.topbar, .loader, script'));
  list.innerHTML = models.map((m) => {
    const v = views[m.id];
    return `<li><button type="button" class="boat" data-id="${m.id}">
      <span class="boat-view">${v ? `<img src="${v.src}" width="${v.w}" height="${v.h}" style="--w:${v.w}" alt="">` : ''}</span>
      <span class="boat-text"><strong>${m.name}</strong><span class="boat-price"></span><span class="boat-size"></span></span></button></li>`;
  }).join('');
  const buttons = [...list.querySelectorAll('.boat')];
  /* Two boats side by side, in place of the pictures */
  const title = el.querySelector('h1'), toCompare = el.querySelector('.chooser-compare'), table = el.querySelector('.compare');
  let finish = () => {}, now = null, comparing = false, plan = null;
  const compare = models.length > 1 ? createCompare(table, models, brand, { showPrices, onPick: (m, p) => { plan = p; finish(m); } }) : null;
  function setComparing(on) {
    comparing = on; list.hidden = on; table.hidden = !on; el.scrollTop = 0; el.classList.toggle('comparing', on);
    title.textContent = t(on ? 'Compare two boats' : 'Choose your houseboat');
    toCompare.innerHTML = on ? `${icons.back}<span>${t('All models')}</span>` : `${icons.compare}<span>${t('Compare two boats')}</span>`;
    if (on) compare.open(now?.model, now?.plan);
  }
  if (compare) { toCompare.hidden = false; toCompare.addEventListener('click', () => { setComparing(!comparing); if (!comparing) toCompare.focus({ preventScroll: true }); }); setComparing(false); }
  /* Sizes and prices, once the prices of the panel are in */
  function fill() {
    buttons.forEach((b, i) => {
      const m = models[i], size = m.tagline?.match(/^[\d.,]+ × [\d.,]+ m/)?.[0], area = m.tagline?.match(/\(([\d.,]+ m²)\)/)?.[1];
      b.querySelector('.boat-size').textContent = [size, area && t('house {0}', area)].filter(Boolean).join(' · ');
      b.querySelector('.boat-price').textContent = t('from {0}', formatPrice(m.basePrice, brand));
    });
    el.querySelector('.chooser-note').textContent = brand.vatNote;
    if (comparing) compare.draw();
  }
  // a boat somebody looks at for a moment is likely the next one: its files start then
  let timer = 0;
  buttons.forEach((b, i) => {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { clearTimeout(timer); timer = setTimeout(onLook, 250, models[i]); } });
    b.addEventListener('pointerleave', () => clearTimeout(timer));
  });
  /* Shows the boats; resolves to the chosen one, or null after "back" (only when a boat is open already) */
  function open(current = null, currentPlan = null) {
    now = current && { model: current, plan: currentPlan }; plan = null; if (compare) setComparing(false);
    return new Promise((done) => {
      const off = rest(); off.forEach((x) => (x.inert = true));
      buttons.forEach((b, i) => { if (models[i] === current) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); });
      back.hidden = !current; if (current) back.innerHTML = `${icons.back}<span>${t('Back to {0}', current.name)}</span>`;
      el.hidden = false; el.scrollTop = 0; document.documentElement.dataset.choosing = '';
      if (current) (buttons[models.indexOf(current)] ?? buttons[0]).focus({ preventScroll: true });
      const end = (m) => {
        clearTimeout(timer); removeEventListener('keydown', onKey); el.onclick = null;
        el.hidden = true; delete document.documentElement.dataset.choosing; off.forEach((x) => (x.inert = false)); done(m);
      };
      finish = end;
      const onKey = (e) => { if (e.key !== 'Escape' || !document.querySelector('#lang-menu').hidden) return; if (comparing) toCompare.click(); else if (current) end(null); };
      addEventListener('keydown', onKey);
      el.onclick = (e) => {
        const b = e.target.closest('.boat'); if (b) end(models[buttons.indexOf(b)]);
        else if (e.target.closest('.chooser-back')) end(null);
      };
    });
  }
  /* The floor plan picked in the comparison, for the boat open() resolved to; asked for once */
  const takePlan = () => { const p = plan; plan = null; return p; };
  return { open, fill, takePlan };
}
