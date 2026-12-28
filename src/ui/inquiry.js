/* =========================================================================
   Sends a quote request to the La Mare back office, the same way as the
   configurator on lamare.pl: a row in the Supabase table `inquiries` (panel tab
   Zapytania, where the order Excel is made) and an e-mail through FormSubmit.
   One of the two is enough for success. Settings: brand.inquiry in config/<brand>.js
   ========================================================================= */
import { formatPrice } from '../engine/configurator.js';
import { getLang } from '../i18n.js';

/* The choices in the format of the panel. Option codes are the price-list codes, so the panel finds the
   order-form position by code. Included choices (colours, materials) go as "MAT" lines (notes of the order Excel). */
export function inquiryOptions(cfg, brand) {
  const out = [];
  for (const g of cfg.model.groups) {
    if (!cfg.available(g.id)) continue;
    for (const o of cfg.selectedOptions(g.id)) {
      if (!cfg.isActive(g.id, o.id) || o.none) continue;
      const price = o.price || 0;
      if (o.code || price) {
        out.push({ cat: g.titlePl ?? g.title, code: o.code ?? '', eur: price, label: `${g.titlePl ?? g.title}: ${o.namePl ?? o.name}`, price: price ? formatPrice(price, brand) : (o.priceLabel ?? formatPrice(0, brand)) });
      } else {
        out.push({ cat: 'Materiały i kolory', code: 'MAT', eur: 0, label: `${g.titlePl ?? g.title}: ${o.namePl ?? o.name}`, price: o.priceLabel ?? 'wg katalogu' });
      }
    }
  }
  return out;
}

export async function sendInquiry({ cfg, brand, data, ref, link }) {
  const { supabase, mail } = brand.inquiry;
  const options = inquiryOptions(cfg, brand);
  const priced = options.filter((o) => o.code !== 'MAT'), mats = options.filter((o) => o.code === 'MAT');
  const f = Object.fromEntries(['name', 'email', 'phone', 'place', 'message'].map((k) => [k, (data[k] ?? '').trim()]));
  const post = async (url, headers, body) => {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 15000);
    try { return (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: stop.signal })).ok; }
    catch { return false; } finally { clearTimeout(t); }
  };
  const [saved, mailed] = await Promise.all([
    supabase ? post(`${supabase.url}/rest/v1/inquiries`, { apikey: supabase.key, Prefer: 'return=minimal' }, {
      name: f.name, email: f.email, phone: f.phone, place: f.place,
      message: [f.message, `Konfigurator 3D ${ref} (język klienta: ${getLang()}): ${link}`].filter(Boolean).join('\n\n'),
      model: cfg.model.name, total: Math.round(cfg.total), options,
    }) : false,
    mail ? post(`https://formsubmit.co/ajax/${mail}`, { Accept: 'application/json' }, {
      _subject: `Zapytanie z konfiguratora 3D: ${cfg.model.name} (${ref})`, _template: 'table', _captcha: 'false',
      'Imię i nazwisko': f.name, 'E-mail': f.email, Telefon: f.phone, Lokalizacja: f.place, Uwagi: f.message,
      Numer: ref, 'Język klienta': getLang(), Model: cfg.model.name, [`Cena netto (${brand.currency})`]: formatPrice(cfg.total, brand),
      Opcje: priced.map((o) => `${o.label} (${o.price})`).join('\n') || 'brak',
      'Materiały i kolory': mats.map((o) => o.label).join('\n') || 'nie wybrano', Strona: link,
    }) : false,
  ]);
  return { saved, mailed };
}
