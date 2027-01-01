/* =========================================================================
   Brand + product configuration — Lamare
   -------------------------------------------------------------------------
   Brand settings live here; each model lives in config/models/<id>.js.
   A future project = copy this file, change the brand block and models,
   and load it with  index.html?brand=<file-name-without-.js>

   How options map to the 3D model (names come from your Archicad layers /
   Blender object names, exported to GLB):
     • type "material" → recolours every mesh whose material name equals `target`
     • type "variant"  → exactly one option; shows the objects in `show`,
                         hides every other option's objects in the group
     • type "extras"   → multi-select; each option shows its `show` objects
     • options without `show` only change the price and the order summary

   Rules:
     requires: ["group:option"]        → selecting this auto-selects that
     requires: ["group:optA|optB"]     → needs either of them
     excludes: ["group:option"]        → selecting this removes that
     A choice whose requirement disappears is removed (extras) or reset to the
     first allowed option (single choices), with a message to the visitor.
   ========================================================================= */
import modernProLine9 from './models/modern-proline-9.js';
import modernProLine10 from './models/modern-proline-10.js';
import modernProLine11 from './models/modern-proline-11.js';
import modernProLine12 from './models/modern-proline-12.js';
import modernProLine14 from './models/modern-proline-14.js';
import modernProLine15 from './models/modern-proline-15.js';
import modernProLine16 from './models/modern-proline-16.js';
import apartL from './models/apart-l.js';
import PRICES from './prices-lamare.js';

const config = {
  brand: {
    id: 'lamare',
    name: 'Lamare',
    accent: '#c8a96a',          // champagne gold; used sparingly
    accentContrast: '#111111',
    currency: 'EUR',
    locale: 'pl-PL',
    vatNote: 'Net price EUR, VAT not included',
    // first screen: the boats from the side, all to the same scale, 75 pixels a metre (scripts/side-views.js)
    sideViews: {
      'modern-proline-9':  { src: 'assets/models/modern-proline-9.webp',  w: 680,  h: 286 },
      'modern-proline-10': { src: 'assets/models/modern-proline-10.webp', w: 778,  h: 287 },
      'modern-proline-11': { src: 'assets/models/modern-proline-11.webp', w: 867,  h: 288 },
      'modern-proline-12': { src: 'assets/models/modern-proline-12.webp', w: 959,  h: 288 },
      'modern-proline-14': { src: 'assets/models/modern-proline-14.webp', w: 1052, h: 288 },
      'modern-proline-15': { src: 'assets/models/modern-proline-15.webp', w: 1141, h: 288 },
      'modern-proline-16': { src: 'assets/models/modern-proline-16.webp', w: 1263, h: 313 },
      'apart-l':           { src: 'assets/models/apart-l.webp',           w: 823,  h: 290 },
    },
    refPrefix: 'LM',            // PDF configuration number, e.g. LM-261205-7F3A
    // Studio HDRI for lighting and reflections (CC0, Poly Haven — see assets/CREDITS.md)
    environment: 'assets/env/studio_small_09_1k.hdr.json',   // packed HDR (scripts/pack-web.mjs)
    // Quote requests: set an HTTPS endpoint (form service / CRM webhook) to POST JSON.
    // La Mare: requests go to the panel (table inquiries, tab Zapytania) and by e-mail, as from lamare.pl/konfigurator.
    // The key is the public one, also in the pages of lamare.pl; visitors may only add a request, not read them.
    inquiry: {
      supabase: { url: 'https://zndretwlsclkbytjlasz.supabase.co', key: 'sb_publishable_1ptMhXJQpHw00FWmboqreA_U1LuGPH_' },
      mail: 'information.lamare@gmail.com',
    },
    // Prices after the contact form of lamare.pl/konfigurator (same token, same table in the panel). Works only on
    // lamare.pl; elsewhere (preview) all prices are open from the start; ?form=1 shows the form there, sending nothing.
    leadGate: { endpoint: '/api/configurator-lead', key: 'lamare.lead', hosts: /(^|\.)lamare\.pl$/, mail: 'information.lamare@gmail.com', phone: '+48 536 005 999', login: '/strefa-klienta' },
    privacy: 'https://lamare.pl/polityka-prywatnosci',
    quoteEndpoint: '',
    quoteEmail: 'biuro@lamare.pl',     // when sending fails: the visitor's own e-mail app, addressed here
    // EU funding mark (required on all promotional material): under the panel buttons and on the PDF cover.
    // Polish image on the Polish version, English on the English and German ones.
    euMark: {
      href: 'https://lamare.pl/assets/EU-project-LaMare.pdf',
      pl: { src: 'assets/eu/oznakowanie-pl.webp', png: 'assets/eu/oznakowanie-pl.png', w: 1944, h: 185,
        alt: 'Fundusze Europejskie dla Nowoczesnej Gospodarki · Rzeczpospolita Polska · Dofinansowane przez Unię Europejską · Poland. Business Forward' },
      en: { src: 'assets/eu/oznakowanie-en.webp', png: 'assets/eu/oznakowanie-en.png', w: 1687, h: 185,
        alt: 'European Funds for Smart Economy · Republic of Poland · Co-funded by the European Union · Poland. Business Forward' },
    },
  },

  defaultModel: 'modern-proline-10',   // opened when there is no first screen (one model, or no pictures)
  models: [
    modernProLine9,
    modernProLine10,
    modernProLine11,
    modernProLine12,
    modernProLine14,
    modernProLine15,
    modernProLine16,
    apartL,
  ],
};

// The drive package is the first choice in every model (it decides the helm, solar and stern deck),
// followed by the choices that depend on it
const FIRST = ['package', 'helm', 'console', 'wheel'];
for (const m of config.models) {
  const head = FIRST.map((id) => m.groups.find((g) => g.id === id)).filter(Boolean);
  m.siteModel = m.id.replace(/^modern-proline-(\d+)$/, 'modern-$1-proline');      // its id in the price list and panel of lamare.pl
  m.sitePrices = PRICES.models[m.siteModel];
  m.groups = [...head, ...m.groups.filter((g) => !head.includes(g))];
}
export default config;
