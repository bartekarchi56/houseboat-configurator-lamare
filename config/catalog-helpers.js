/* =========================================================================
   Catalogue → configurator options.
   The La Mare website catalogue (config/catalog-lamare.js, generated from the site's
   data/lamare-catalog.json by scripts/catalog/sync_catalog.py) is the source of the
   interior choices, so a 3D choice carries exactly the catalogue name the website,
   the inquiry e-mail and the dealer order Excel use.

   catalogGroup(cat, 'fronts', { id, type, target, camera, siteModel, items: { <key>: {…} } })
     • options = the catalogue items, in catalogue order (id = item key)
     • name = English catalogue name; namePl / catalog keep the original for the order
     • photo = catalogue photo as the swatch
     • price = the order-form price for this model when the item is linked to an order
       option (item.prices[siteModel]), otherwise 0; upgrades without a price show
       "Price on request"
     • material groups get the 3D finish from the catalogue (texture or average colour);
       `items[key]` adds or overrides anything per item (show, materials, colour, …)
   ========================================================================= */
export function catalogGroup(cat, gid, opts = {}) {
  const src = cat.groups[gid];
  if (!src) throw new Error(`Catalogue group ${gid} not found (catalogue ${cat.version})`);
  const { items = {}, siteModel, rotation = 0, roughness = 0.6, metalness = 0, skip = [], first, ...group } = opts;
  const type = group.type ?? 'material';
  const options = src.items.filter((it) => !skip.includes(it.key)).map((it) => {
    const price = (siteModel && it.prices?.[siteModel]) ?? 0;
    const o = {
      id: it.key, name: it.name, namePl: it.namePl, nameDe: it.nameDe || undefined, ...(siteModel && it.codes?.[siteModel] ? { code: it.codes[siteModel] } : {}), catalog: `${gid}:${it.namePl}`, photo: it.swatch ?? it.photo, price,
      ...(it.upgrade && !price ? { priceLabel: 'Price on request' } : {}),
    };
    if (type === 'material') {
      Object.assign(o, it.texture
        ? { color: '#ffffff', roughness, metalness, textures: { color: it.texture, size: it.textureSize, rotation } }
        : { color: it.color, roughness, metalness, map: 'none' });
    }
    if (type === 'variant') o.icon = it.swatch ?? it.photo;
    return { ...o, ...(items[it.key] ?? {}) };
  });
  if (first) options.sort((a, b) => (b.id === first) - (a.id === first));      // the first option is the standard one
  return { id: opts.id ?? gid, title: src.title, titlePl: src.titlePl, titleDe: src.titleDe || undefined, type, ...(type === 'variant' ? { display: 'swatches' } : {}), ...group, options };
}

/* Oven: an extra, none as standard. The catalogue has the four models, the order form one price for an electric
   oven (`code`). Modern 9 and 10 have a dash there: no oven, `always` and `never` in their config. A group id of its own:
   links made when the oven was drawn as standard carry `oven:…` and must not add an extra now. */
export function ovenGroup(cat, { code, ...opts }) {
  const look = {
    'mattradition-black': { color: '#1b1b1d', roughness: 0.35, metalness: 0.3 }, 'mattradition-white': { color: '#efefed', roughness: 0.3 },
    'forneby-black': { color: '#232326', roughness: 0.25, metalness: 0.4 }, 'forneby-chrome': { color: '#c9ccce', roughness: 0.25, metalness: 1 } };
  const g = catalogGroup(cat, 'oven', { id: 'builtinoven', type: 'variant', ...opts });
  g.desc = 'Extra, not part of the standard kitchen.';
  g.options = [{ id: 'none', name: 'Without oven', none: true, price: 0, show: ['CFG_Oven_Door'] },
    ...g.options.map((o) => ({ ...o, code, show: ['CFG_Oven'], materials: [{ target: 'MAT_Oven', ...look[o.id] }] }))];
  return g;
}

/* Prices from the website: the base price and every option with an order-form `code`
   take the price from the La Mare price list (config/prices-lamare.js, generated from
   the site's data/lamare-prices.json). A code the price list doesn't have keeps the
   price written in the config and is reported in the console. */
export function applySitePrices(model, sitePrices) {
  if (!sitePrices) { console.warn(`[prices] no website price list for ${model.id}`); return model; }
  // baseIncludes: order-form items that are always part of this boat, so their price is in its base price
  model.basePrice = sitePrices.base + (model.baseIncludes ?? []).reduce((a, code) => a + (+sitePrices.items[code]?.price || 0), 0);
  const missing = [];
  for (const g of model.groups) for (const o of g.options) {
    if (!o.code) continue;
    const it = sitePrices.items[o.code];
    if (it) o.price = +it.price; else missing.push(`${g.id}:${o.id} (${o.code})`);
  }
  if (missing.length) console.warn('[prices] not in the website price list:', missing.join(', '));
  return model;
}

/* Interior groups in the order of the rooms, so the list does not jump between the living room,
   the bathroom and back. Each interior group gets `room` (the panel shows the room name once
   above its first group); groups not listed keep their place at the end of the interior. */
export const ROOMS = [
  ['Living room', ['style', 'island', 'bar', 'radiator', 'shade', 'curtains', 'curtainfabric', 'plissecol', 'venetian']],
  ['Whole house', ['floor', 'skirt', 'ceiling', 'doors', 'sockets', 'heating', 'climate', 'media', 'living', 'service']],
  ['Kitchen', ['fronts', 'handles', 'worktop', 'kwall', 'hob', 'builtinoven', 'sink', 'ktap', 'fridge', 'kitchen']],
  ['Bathroom', ['bathwall', 'bathset', 'toilet', 'ladder']],
];
export function orderByRoom(model) {
  const rank = new Map(), room = new Map();
  ROOMS.forEach(([name, ids], r) => ids.forEach((id, i) => { rank.set(id, r * 100 + i); room.set(id, name); }));
  const inside = model.groups.filter((g) => g.step === 'interior');
  inside.forEach((g, i) => { g.room ??= room.get(g.id); g._rank = rank.get(g.id) ?? 1e4 + i; });
  inside.sort((a, b) => a._rank - b._rank);
  let k = 0;
  model.groups = model.groups.map((g) => (g.step === 'interior' ? inside[k++] : g));
}

/* Wooden venetian blinds (50 mm slats on ladder tapes, rounded cornice, cords with tassels):
   the slat finish, shown once the blinds are chosen in "Curtains, blinds & nets".
   The tapes and cords follow the slat colour. */
const T = 'assets/textures/';
const tape = (color) => [{ target: 'MAT_Venetian_Tape', color, roughness: 0.92, metalness: 0, map: 'none' }];
export function venetianGroup(camera) {
  return {
    id: 'venetian', title: 'Venetian blinds finish', type: 'material', target: 'MAT_Venetian', camera,
    when: 'shade:venetian',
    desc: 'Wooden slats 50 mm on 38 mm ladder tapes, with a rounded cornice and cord control.',
    options: [
      { id: 'black',  name: 'Black wood',   price: 0, color: '#1b1b1e', roughness: 0.5, metalness: 0, map: 'none', materials: tape('#151517') },
      { id: 'white',  name: 'White wood',   price: 0, color: '#f0efea', roughness: 0.45, metalness: 0, map: 'none', materials: tape('#e9e8e2') },
      { id: 'grey',   name: 'Grey wood',    price: 0, color: '#77797b', roughness: 0.5, metalness: 0, map: 'none', materials: tape('#6d6f71') },
      { id: 'oak',    name: 'Natural oak',  price: 0, color: '#f1e9df', roughness: 0.55, metalness: 0,
        textures: { color: T + 'synthetic_wood_light_color.jpg', normal: T + 'synthetic_wood_normal.jpg', rough: T + 'synthetic_wood_rough.jpg', size: 0.9, rotation: 90, normalScale: 0.4 }, materials: tape('#cbb595') },
      { id: 'walnut', name: 'Walnut',       price: 0, color: '#c9ae94', roughness: 0.55, metalness: 0,
        textures: { color: T + 'walnut_veneer_02_color.jpg', normal: T + 'walnut_veneer_02_normal.jpg', rough: T + 'walnut_veneer_02_rough.jpg', size: 0.9, rotation: 90, normalScale: 0.4 }, materials: tape('#4a372a') },
    ],
  };
}

/* Windows: one choice, curtains OR blinds (standard = without):
     Without · Curtains · Pleated blinds · Wooden venetian blinds
   then the fabric or colour of that type. Curtains hang on steel rods fixed to the wall,
   drawn open at both sides of the bow glass and of each side window. Built from the order-form items in
   "Curtains, blinds & nets" (codes and prices stay), which then keeps only the external
   blinds and the mosquito nets. Call before applySitePrices. */
export function windowCoverings(model, cat, { siteModel, camera, venCamera }) {
  const shade = model.groups.find((g) => g.id === 'shade');
  const take = (id) => { const o = shade.options.find((x) => x.id === id); shade.options = shade.options.filter((x) => x !== o); return o; };   // order-form items move here
  const all = take('curtains'), plisse = take('plisse'), front = take('curtfront');
  shade.title = 'External blinds & mosquito nets';
  const groups = [
    { id: 'curtains', title: 'Curtains or blinds', type: 'variant', step: 'interior',
      camera: (cfg) => (cfg.selectedOptions('curtains')[0]?.id === 'plisse' ? camera : venCamera),
      desc: 'First the type, then its fabric or colour below.',
      options: [
        { id: 'none', name: 'Without curtains or blinds', price: 0, show: [] },
        { id: 'curtains', name: 'Curtains · all windows and doors', code: all.code, price: all.price, show: ['CFG_Curtains_Bow', 'CFG_Curtains_Side'], camera: venCamera },
        { id: 'front', name: 'Curtain · front doors only', code: front.code, price: front.price, show: ['CFG_Curtains_Bow'], camera: venCamera },
        { ...plisse, id: 'plisse', name: 'Pleated blinds (plissé) · side windows, windows and back door', excludes: undefined, camera },
        { id: 'venetian', name: 'Wooden venetian blinds 50 mm · side windows', priceLabel: 'On request', show: ['CFG_Venetian'], camera: venCamera },
      ] },
    // then the fabric or colour of the chosen type
    { ...catalogGroup(cat, 'curtains', { id: 'curtainfabric', target: 'MAT_Curtain', camera: venCamera, siteModel, roughness: 0.95, when: 'curtains:curtains|front', step: 'interior', followUp: true,
      items: { szare: { color: '#8f8e8b' }, 'szare-zaciemniajace-blackout': { color: '#55554f' } } }), title: 'Curtain fabric' },
    { ...catalogGroup(cat, 'blinds', { id: 'plissecol', target: 'MAT_Plisse', camera, siteModel, roughness: 0.9, when: 'curtains:plisse', step: 'interior', followUp: true }), title: 'Pleated blinds colour' },
    { ...venetianGroup(venCamera), when: 'curtains:venetian', step: 'interior', followUp: true },
  ];
  const old = ['curtains', 'blinds', 'venetian'];
  const at = model.groups.findIndex((g) => old.includes(g.id));
  model.groups = model.groups.filter((g) => !old.includes(g.id));
  model.groups.splice(at < 0 ? model.groups.length : at, 0, ...groups);
}
