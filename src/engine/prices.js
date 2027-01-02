/* =========================================================================
   Price changes made in the lamare.pl panel (tab Cennik, site_settings.price_overrides), so the 3D
   configurator shows the same prices as the website the moment they are changed:
     base[siteModel], price[key], hidden[key], name[key] { pl, en, de }, added[siteModel | '*'] [{ code, cat, pl, en, de, desc, price }]
     key = siteModel|category|code   (same rules as price-ovr.js on the website)
   The last answer is kept in the browser: without a connection the last known prices are used,
   and without those the price list in config/prices-<brand>.js.
   ========================================================================= */
const KEEP = 'configurator.prices';
const GROUP_OF = { energy: 'energy', floating: 'boat', exterior: 'living', walls: 'living', layout: 'living', heating: 'climate', roof: 'roofx',
  kitchen: 'kitchen', bathroom: 'kitchen', smart: 'media', windows: 'shade', install: 'service' };

export async function loadPanelPrices(supabase, { wait = 4000 } = {}) {
  if (!supabase) return null;
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), wait);
  try {
    const r = await fetch(`${supabase.url}/rest/v1/site_settings?key=eq.price_overrides&select=value`, { headers: { apikey: supabase.key }, signal: stop.signal, cache: 'no-store' });
    if (!r.ok) throw new Error(`prices ${r.status}`);
    const v = (await r.json())[0]?.value ?? {};
    try { localStorage.setItem(KEEP, JSON.stringify(v)); } catch { /* private mode */ }
    return v;
  } catch (err) {
    console.warn('[prices] panel not reached, last known prices are used', err);
    try { return JSON.parse(localStorage.getItem(KEEP)); } catch { return null; }
  } finally { clearTimeout(t); }
}

export function applyPanelPrices(model, sitePrices, ovr) {
  if (!ovr || !sitePrices) return model;
  const id = model.siteModel, num = (v) => (v !== null && v !== '' && Number.isFinite(+v) ? +v : null);
  const key = (code) => `${id}|${sitePrices.items[code]?.cat}|${code}`;
  const kept = (model.baseIncludes ?? []).reduce((a, code) => a + (num(ovr.price?.[key(code)]) ?? num(sitePrices.items[code]?.price) ?? 0), 0);   // always part of this boat
  if (num(ovr.base?.[id]) !== null || kept) model.basePrice = (num(ovr.base?.[id]) ?? sitePrices.base) + kept;
  const uses = new Map();
  for (const g of model.groups) for (const o of g.options) if (o.code) uses.set(String(o.code), (uses.get(String(o.code)) ?? 0) + 1);
  for (const g of model.groups) {
    for (const o of g.options) {
      if (!o.code) continue;
      const k = key(o.code), p = num(ovr.price?.[k]), n = ovr.name?.[k];
      if (p !== null) { o.price = p; if (p) delete o.priceLabel; }
      if (n?.pl && uses.get(String(o.code)) === 1) { o.name = n.en || n.pl; o.namePl = n.pl; o.nameDe = n.de || n.en || n.pl; o.renamed = true; }
    }
    const left = g.options.filter((o) => !o.code || !ovr.hidden?.[key(o.code)]);
    if (left.length || g.type === 'extras') g.options = left;
  }
  for (const a of [...(ovr.added?.[id] ?? []), ...(ovr.added?.['*'] ?? [])]) {
    const g = model.groups.find((x) => x.id === GROUP_OF[a?.cat]);
    if (!g || !a.pl) continue;
    const oid = `panel-${String(a.code ?? a.pl).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    if (ovr.hidden?.[`${id}|${a.cat}|${a.code}`] || g.options.some((o) => o.id === oid)) continue;
    g.options.push({ id: oid, code: a.code, name: a.en || a.pl, namePl: a.pl, nameDe: a.de || a.en || a.pl, renamed: true, price: num(ovr.price?.[`${id}|${a.cat}|${a.code}`]) ?? num(a.price) ?? 0, desc: a.desc || undefined });
  }
  // rules that point at a hidden option no longer apply
  const has = (ref) => ref.replace(/^!/, '').split(',').some((part) => { const [g, alts] = part.split(':'); return alts.split('|').some((x) => model.groups.find((q) => q.id === g)?.options.some((o) => o.id === x)); });
  for (const g of model.groups) for (const o of g.options) for (const f of ['excludes', 'requires']) if (o[f]) o[f] = o[f].filter(has);
  return model;
}
