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
  const { items = {}, siteModel, rotation = 0, roughness = 0.6, metalness = 0, skip = [], ...group } = opts;
  const type = group.type ?? 'material';
  const options = src.items.filter((it) => !skip.includes(it.key)).map((it) => {
    const price = (siteModel && it.prices?.[siteModel]) ?? 0;
    const o = {
      id: it.key, name: it.name, namePl: it.namePl, catalog: `${gid}:${it.namePl}`, photo: it.swatch ?? it.photo, price,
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
  return { id: opts.id ?? gid, title: src.title, type, ...(type === 'variant' ? { display: 'swatches' } : {}), ...group, options };
}

/* Prices from the website: the base price and every option with an order-form `code`
   take the price from the La Mare price list (config/prices-lamare.js, generated from
   the site's data/lamare-prices.json). A code the price list doesn't have keeps the
   price written in the config and is reported in the console. */
export function applySitePrices(model, sitePrices) {
  if (!sitePrices) { console.warn(`[prices] no website price list for ${model.id}`); return model; }
  model.basePrice = sitePrices.base;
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
  ['Living room', ['bar', 'radiator', 'curtains', 'blinds', 'plissecol', 'venetian', 'shade', 'media']],
  ['Kitchen', ['fronts', 'handles', 'worktop', 'kwall', 'hob', 'oven', 'sink', 'ktap', 'fridge', 'kitchen']],
  ['Bathroom', ['bathwall', 'bathset', 'toilet', 'ladder']],
  ['Whole house', ['floor', 'skirt', 'ceiling', 'doors', 'sockets', 'heating', 'climate', 'living', 'service']],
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

/* Windows, one clear choice each (standard = without):
     Curtains:      Without · Grey or Grey blackout, for all windows and doors or the front doors only
     Window blinds: Without · Pleated blinds (then their colour) · Wooden venetian blinds (then their finish)
   Built from the order-form items in "Curtains, blinds & nets" (codes and prices stay the same),
   which then keeps only the external blinds and the mosquito nets. Call before applySitePrices. */
export function windowCoverings(model, cat, { siteModel, camera, venCamera }) {
  const shade = model.groups.find((g) => g.id === 'shade');
  const take = (id) => { const o = shade.options.find((x) => x.id === id); shade.options = shade.options.filter((x) => x !== o); return o; };   // order-form items move to the window groups
  const all = take('curtains'), front = take('curtfront'), plisse = take('plisse');
  shade.title = 'External blinds & mosquito nets';
  const fabric = cat.groups.curtains.items;              // Szare, Szare zaciemniające (blackout)
  const colour = { szare: '#8f8e8b', 'szare-zaciemniajace-blackout': '#55554f' };
  const curtainOpts = [];
  for (const [where, o, show] of [['all windows and doors', all, ['CFG_Curtains_Bow', 'CFG_Curtains_Side']], ['front doors only', front, ['CFG_Curtains_Bow']]]) {
    for (const it of fabric) curtainOpts.push({
      id: `${o.id === 'curtains' ? 'all' : 'front'}-${it.key}`, name: `${it.name} · ${where}`, code: o.code, price: o.price,
      namePl: it.namePl, catalog: `curtains:${it.namePl}`, show,
      materials: [{ target: 'MAT_Curtain', color: colour[it.key] ?? it.color, roughness: 0.95, metalness: 0, map: 'none' }],
    });
  }
  const groups = [
    { id: 'curtains', title: 'Curtains', type: 'variant', camera, step: 'interior',
      options: [{ id: 'none', name: 'Without curtains', price: 0, show: [] }, ...curtainOpts] },
    { id: 'blinds', title: 'Window blinds', type: 'variant', camera: (cfg) => (cfg.selectedOptions('blinds')[0]?.id === 'venetian' ? venCamera : camera), step: 'interior',
      desc: 'For the side windows. Choose the colour or finish below once a type is chosen.',
      options: [
        { id: 'none', name: 'Without blinds', price: 0, show: [] },
        { ...plisse, id: 'plisse', name: 'Pleated blinds (plissé) · side windows, windows and back door', excludes: undefined, camera },
        { id: 'venetian', name: 'Wooden venetian blinds 50 mm · side windows', priceLabel: 'On request', show: ['CFG_Venetian'], camera: venCamera },
      ] },
    catalogGroup(cat, 'blinds', { id: 'plissecol', target: 'MAT_Plisse', camera, siteModel, roughness: 0.9, when: 'blinds:plisse', step: 'interior', followUp: true }),
    { ...venetianGroup(venCamera), when: 'blinds:venetian', step: 'interior', followUp: true },
  ];
  groups[2].title = 'Pleated blinds colour';
  // replace the old colour groups (curtains, blinds, venetian) where the first of them stood
  const at = model.groups.findIndex((g) => ['curtains', 'blinds', 'venetian'].includes(g.id));
  model.groups = model.groups.filter((g) => !['curtains', 'blinds', 'venetian'].includes(g.id));
  model.groups.splice(at < 0 ? model.groups.length : at, 0, ...groups);
}
