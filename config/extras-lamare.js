/* =========================================================================
   The "Additional equipment" sheet of the order form (codes t1.…) as options, one list for every boat.
   completeExtras(model, sitePrices) puts each item the price list has for this boat, and the boat's own
   config does not offer yet, into its group; the price always comes from the price list.
   Left out on purpose: items that come with every floating package and are not sold on their own
   (T1_IN_PACKAGE in tools/parse-prices.py of lamare.pl: the steering console pack t1.18, navigation lamps t1.36).
     [group, id, name, extra option settings]
   ========================================================================= */
const TERRACE = 'roofterrace:ladder|stairs|straight';
const onRoof = { requires: [TERRACE], note: 'Requires a roof terrace' };

export const T1 = {
  // energy
  't1.38': ['energy', 'panels', '2 extra solar panels'],
  't1.39': ['energy', 'storage', 'Extra energy storage 5 kWh'],
  't1.40': ['energy', 'meter', 'Electric meter'],
  't1.37': ['energy', 'navbsh', 'Navigation lamps with BSH approval'],
  // engine and boat
  't1.17': ['boat', 'bench2', 'Additional engine enclosure(s) as a bench'],
  't1.86': ['boat', 'cover', 'Steering console cover', { floating: true }],
  't1.89': ['boat', 'fuelf', 'Fuel filter with water separator'],
  't1.90': ['boat', 'fuel100', 'Fuel tank 100 l'],
  't1.19': ['boat', 'anchorm', 'Manual anchor under the front terrace, 25 m chain, 2 floats in the middle row', { excludes: ['boat:anchore'] }],
  't1.20': ['boat', 'anchore', 'Electric anchor under the front terrace, 25 m chain, 2 floats in the middle row', { excludes: ['boat:anchorm'] }],
  't1.9':  ['boat', 'cleats', 'Special cleats'],
  't1.10': ['boat', 'cleats2', '2 extra cleats'],
  't1.14': ['boat', 'midfloats', '2 extra floats in the middle'],
  't1.13': ['boat', 'steelfloat', 'Steel float'],
  't1.15': ['boat', 'trimaran', 'Trimaran'],
  't1.11': ['boat', 'joists', 'Aluminium joists under the decking'],
  't1.47': ['boat', 'sideterrace', 'Side terraces 25 cm wider'],
  't1.81': ['boat', 'siderail', 'Side railings without floating package', { when: 'package:static', requires: ['package:static'], note: 'Static houseboats' }],
  't1.83': ['boat', 'steel316', 'Steel 316 for lower railings'],
  't1.93': ['boat', 'reg', 'Polish registration documents'],
  // roof
  't1.45': ['roofx', 'comfort', 'Comfortable stairs'],
  't1.50': ['roofx', 'roofing', 'Roof terrace roofing', onRoof],
  't1.82': ['roofx', 'steel316r', 'Steel 316 for roof railings & stairs', { price: 0, priceLabel: '+50%', ...onRoof }],
  't1.48': ['roofx', 'strong1', 'Stronger roof above the living room', { excludes: ['roofx:strong2'] }],
  't1.49': ['roofx', 'strong2', 'Stronger roof above the whole house', { excludes: ['roofx:strong1'] }],
  't1.51': ['roofx', 'longroof', '1 m longer front terrace roof with supports'],
  't1.91': ['roofx', 'gutter', 'Gutter system'],
  // interior and comfort
  't1.97': ['living', 'japanese', 'Japanese design package (wallpapers, carbon panels)'],
  't1.98': ['living', 'herring', 'Herringbone flooring'],
  't1.85': ['living', 'door70', 'Interior door 70 cm'],
  't1.43': ['living', 'round', 'Round stairs'],
  't1.44': ['living', 'frontst', 'Stairs on front terrace'],
  't1.46': ['living', 'hook', 'Outside hook for a hanging chair'],
  't1.52': ['living', 'window', 'Added side window or round window'],
  't1.53': ['living', 'slideback', 'Sliding door at the back or in a side window, 130 cm, 1 pc'],
  't1.54': ['living', 'back90', 'Back door 90 cm'],
  't1.94': ['living', 'wheel', 'Wheelchair pack (90 cm doors, walk-in shower, handles, basin)'],
  // heating and climate
  't1.21': ['climate', 'ac25', 'Air-condition 2.5 kW for living room', { requires: ['heating:gas'], note: 'Only with gas heating', show: ['CFG_AC_Living'] }],
  't1.22': ['climate', 'canal', 'Canal air-condition'],
  't1.23': ['climate', 'pump', 'Heat pump Ferroli 3.2 + 100 l warm-water tank'],
  't1.24': ['climate', 'acbed', 'Added air-condition in bedroom'],
  't1.25': ['climate', 'acceil', 'Air-condition hidden in ceiling'],
  't1.27': ['climate', 'wfloor', 'Floor heating, water system (electric / diesel)', { excludes: ['climate:floor'] }],
  // kitchen and bathroom
  't1.68': ['kitchen', 'quartz', 'Sintered quartz worktop, recessed sink, wall plinth'],
  't1.62': ['kitchen', 'filter', 'Drinking-water filter (reverse osmosis)'],
  't1.65': ['kitchen', 'bigsink', 'Bigger kitchen sink'],
  't1.66': ['kitchen', 'barcounter', 'Kitchen bar'],
  't1.67': ['kitchen', 'barlamp', 'Bar lamp'],
  't1.70': ['kitchen', 'gas4', 'Gas hob without flame, 4 zones'],
  't1.71': ['kitchen', 'hood', 'Kitchen extractor'],
  't1.72': ['kitchen', 'hob4', 'Hob with 4 zones, induction or gas'],
  't1.74': ['kitchen', 'corner', 'Corner kitchen'],
  't1.75': ['kitchen', 'longer', 'Longer kitchen, each extra 60 cm'],
  't1.58': ['kitchen', 'boiler80', 'Boiler 80 l', { excludes: ['kitchen:boiler50'] }],
  't1.59': ['kitchen', 'boiler50', 'Boiler 50 l WiFi', { excludes: ['kitchen:boiler80'] }],
  't1.60': ['kitchen', 'thermo', 'Thermostatic tap'],
  't1.4':  ['kitchen', 'bath2', 'Additional bathroom'],
  't1.5':  ['kitchen', 'wc2', 'Additional toilet'],
  't1.55': ['kitchen', 'bigshower', 'Bigger shower, from 115 cm long'],
  't1.56': ['kitchen', 'bigbasin', 'Bigger washbasin, from 80 cm long'],
  't1.57a': ['kitchen', 'whirlpool', 'Bathtub with whirlpool, bath tap and 150 l boiler'],
  't1.76': ['kitchen', 'washer', 'Washing machine'],
  't1.77': ['kitchen', 'washconn', 'Washing machine connection'],
  't1.78': ['kitchen', 'shower', 'Shower under the terrace'],
  't1.61': ['kitchen', 'sewage', 'Sewage treatment plant for 4 people'],
  't1.87': ['kitchen', 'gasbox', 'Gas bottle box, laminate anthracite'],
  't1.80': ['kitchen', 'gasswitch', 'Automatic gas-bottle changeover switch'],
  // lights, media, security
  't1.28': ['media', 'socket', 'Added 230 V socket or TV antenna socket'],
  't1.29': ['media', 'outsock', 'Outside 230 V socket'],
  't1.79': ['media', 'spkinst', 'Speakers installation'],
  't1.30': ['media', 'outspk', 'Outside speakers, 2 pcs (black)'],
  't1.32': ['media', 'glomex', 'TV antenna Glomex'],
  't1.42': ['media', 'tvlift', 'Pop-up TV lift + wardrobe (without TV)'],
  't1.31': ['media', 'alarm', 'Ajax security alarm (2 sensors, keypad, siren)'],
  't1.33': ['media', 'smoke', 'Smoke sensor'],
  't1.34': ['media', 'cam', 'Outside rotating IP WiFi camera, Full HD'],
  't1.41': ['media', 'lock', 'Electronic smart door lock'],
  't1.35': ['media', 'hotel', 'Hotel card switch'],
  // blinds and service
  't1.95': ['shade', 'blindr', 'External blinds for side windows, remote control', { excludes: ['shade:blindw', 'shade:blinds'] }],
  't1.88': ['service', 'logo', 'Logo like La Mare × 2'],
  't1.1':  ['service', 'material', 'Out-of-standard material'],
  't1.2':  ['service', 'late', 'Late change'],
};
const TITLES = { kitchen: 'Kitchen & bathroom', media: 'Lights, media & security', service: 'Warranty & service' };

/* The herringbone extra lays the chosen floor as a chevron (pictures: scripts/look/make_club_textures.py) */
export function herringbone(model) {
  if (!model.groups.some((g) => g.id === 'living' && g.options.some((o) => o.id === 'herring'))) return model;
  for (const o of model.groups.find((g) => g.id === 'floor')?.options ?? []) if (o.textures?.color.includes('/floor-') && !o.laid)
    o.laid = { by: 'living:herring', textures: { color: o.textures.color.replace('.jpg', '-chevron.jpg'), normal: 'assets/textures/chevron_normal.jpg', size: 2.4, rotation: 0, normalScale: 0.5 } };
  return model;
}

export function completeExtras(model, sitePrices, { skip = [] } = {}) {
  if (!sitePrices) return model;
  const used = new Set(model.groups.flatMap((g) => g.options.map((o) => String(o.code ?? ''))));
  const pkg = model.groups.find((g) => g.id === 'package');
  const floating = `package:${pkg.options.filter((o) => o.id !== 'static').map((o) => o.id).join('|')}`;
  const has = (ref) => ref.split(':')[1].split('|').some((id) => model.groups.find((g) => g.id === ref.split(':')[0])?.options.some((o) => o.id === id));
  for (const [code, [gid, id, name, more = {}]] of Object.entries(T1)) {
    const item = sitePrices.items[code], g = model.groups.find((x) => x.id === gid);
    if (!item || !g || used.has(code) || skip.includes(code)) continue;
    if (g.options.some((o) => o.id === id)) { console.warn(`[prices] ${model.id}: ${gid}:${id} exists without code ${code}`); continue; }
    const { floating: afloat, ...rest } = more, o = { id, code, name, price: +item.price, ...rest };
    if (afloat) o.when = floating;
    if (o.requires) o.requires = o.requires.map((ref) => `${ref.split(':')[0]}:${ref.split(':')[1].split('|').filter((x) => has(`${ref.split(':')[0]}:${x}`)).join('|')}`);
    g.options.push(o);
    if (TITLES[gid]) g.title = TITLES[gid];
  }
  herringbone(model);
  // an excluded option this boat does not have is no rule
  for (const g of model.groups) for (const o of g.options) if (o.excludes) o.excludes = o.excludes.filter(has);
  // both ways: an option that rules another out is ruled out by it too
  for (const g of model.groups) for (const o of g.options) for (const ref of o.excludes ?? []) {
    const [og, oid] = ref.split(':'), other = model.groups.find((x) => x.id === og)?.options.find((x) => x.id === oid), back = `${g.id}:${o.id}`;
    if (other && !(other.excludes ?? []).includes(back)) other.excludes = [...(other.excludes ?? []), back];
  }
  return model;
}
