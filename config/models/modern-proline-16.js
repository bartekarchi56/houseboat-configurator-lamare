/* =========================================================================
   Modern 16 ProLine — from the order form "order-formular-2026.xlsx",
   sheet "Modern 16 ProLine" (standard choices + optional items 1–43), version 2026.10.
   Same items as Modern 15 (bigger engines, 5 oil heaters, 9 × 4.5 / 12 × 4.5 m roof terraces);
   prices by order-form code from the website's price list.
   All prices EUR net.
   3D link (scripts/models/build_m16.sh, prepare_m16.py):
     MAT_Frame, MAT_Cabin_Cladding (elevation), MAT_Deck (terrace), MAT_Hull_Paint (floats),
     MAT_Railing, MAT_Roof_Cover, MAT_Ceiling, CFG_Roof_Terrace.
   Same choices as Modern 10 where the client already decided (no grey frame,
   anthracite railings included, no marine-vinyl roof).
   ========================================================================= */
import m10 from './modern-proline-10.js';
import { withFittings } from '../fittings.js';
import CAT from '../catalog-lamare.js';
import PRICES from '../prices-lamare.js';
import { completeExtras } from '../extras-lamare.js';
import { catalogGroup, ovenGroup, applySitePrices, orderByRoom, windowCoverings } from '../catalog-helpers.js';
import { planB, planOne } from '../plan-views.js';
import { clubStyle } from '../club.js';

const SITE = 'modern-16-proline';          // this model's id on lamare.pl (prices, catalogue)
const withFirst = (first, g) => ({ ...g, options: [first, ...g.options] });
const own = (g) => structuredClone(g);     // a copy, so this model's prices never change Modern 10

const T = 'assets/textures/';
const TEX = {
  siding:     { color: T + 'siding_color.jpg', normal: T + 'siding_normal.webp', rough: T + 'siding_rough.jpg', size: 2.0, rotation: 90, normalScale: 1.2 },
  deckBoards: { color: T + 'deck_light_color.jpg', normal: T + 'deck_light_normal.webp', rough: T + 'deck_light_rough.jpg', size: 2.24, rotation: 0, normalScale: 0.8 },
  deckGrey:   { color: T + 'deck_grey_color.jpg', normal: T + 'deck_light_normal.webp', rough: T + 'deck_light_rough.jpg', size: 2.24, rotation: 0, normalScale: 0.8 },
  deckNatural:{ color: T + 'deck_knotty_color.jpg', normal: T + 'deck_knotty_normal.webp', rough: T + 'deck_knotty_rough.jpg', size: 2.1, rotation: 0, normalScale: 0.8 },
  grass:      { color: T + 'Grass005_color.jpg', normal: T + 'Grass005_normal.jpg', rough: T + 'Grass005_rough.jpg', size: 1.2 },
};
// Size of the order form (scripts/models/narrow.py): 16.00 m long (x ≈ −8.4 … 8.2 with the outboards), 4.85 m wide
// Close-ups for the kitchen sink / taps and the bar lamp (CAD points converted with tools/cadcam.js)
// CAD point (x, y, z in the Archicad model) -> viewer coordinates
const cad = (p, t) => {
  const w = ([x, y, z]) => [+(153.99 - x).toFixed(2), +(z + 1.40).toFixed(2), +(y - 17.24).toFixed(2)];
  return { inside: true, pos: w(p), target: w(t) };
};
// Steering console: outside on the bow terrace or inside the cabin (option helm)
const HELM = { out: { pos: [12.2, 3.43, -4.3], target: [7.21, 2.03, -1.48] }, in: { inside: true, pos: [3.72, 2.93, -0.6], target: [5.07, 2.08, -1.48] } };
const helmCam = (cfg) => (cfg.selectedOptions('helm')[0]?.id === 'inside' ? PLAN[lay(cfg)]?.helm ?? HELM.in : HELM.out);
// Kitchen on the cross wall x 158.26 facing the bow, island x 156.42-157.02, bathroom x 158.36-160.21
const KIT = {
  sink: cad([157.22, 17.66, 1.62], [158, 18.26, 0.92]),
  lamp: cad([154.3, 16.13, 1.45], [156.72, 17.51, 1.95]),
  bath: cad([160, 16.3, 1.75], [159.2, 17.25, 0.85]),       // basin, tap and WC from the door
  sockets: cad([157.15, 17.11, 1.35], [158.25, 17.63, 1.05]),
  ceiling: cad([153.5, 17.01, 1.45], [151, 17.01, 2.2]),
  skirt: cad([154, 17.41, 0.95], [155.4, 19.25, 0.05]),
  curtains: cad([150.9, 17.9, 1.55], [149.9, 15.27, 1.45]),
  venetian: cad([150.6, 17.9, 1.2], [149.8, 19.25, 1.75]),
};
/* Layout: today's rooms (open) or the plans of the order form (scripts/interior/build_layouts.py).
   see(name, today) = the chosen plan's own view of that thing, else today's. */
const lay = (cfg) => cfg.state.get('layout') ?? 'open';
const PLAN = {
  one: planOne(cad, { kx: 155.44, bx: 156.81, sx: 157.6, wy: 17.90, table: 152.5, sofa: 150.1 }),
  two: planB(cad, { kx: 153.30, tx: 155.44, bx: 156.81, sx: 157.60, wy: 17.90, table: 150.6 }),
};
const see = (name, today) => (cfg) => PLAN[lay(cfg)]?.[name] ?? (typeof today === 'function' ? today(cfg) : today);
// Open plan: the bar with the LA MARE sign hides the kitchen from the living room, so its choices are shown from behind the bar
const kitchenCam = (cfg) => (lay(cfg) === 'open' ? { inside: true, pos: [-2.55, 3.05, 1.31], target: [-4.1, 2.25, 0.36] } : 'kitchen');
const inPlan = (name) => (cfg) => !!PLAN[lay(cfg)]?.[name];
const VIEW = {
  elevation: { pos: [3, 2.7, 15],     target: [-2.5, 2.43, 0] },
  terrace:   { pos: [15, 7.5, 8],     target: [6.5, 1.43, 0] },
  floats:    { pos: [10, 0.6, 11],    target: [2, 0.58, 0] },     // low, along the hull
  stern:     { pos: [-16, 3.2, 7],    target: [-7.3, 1.23, 0] },
  roof:      { pos: [11, 13, 12],     target: [0, 3.33, 0] },
};
const TERRACE = 'roofterrace:stairs|straight';
const NONE = { map: 'none' };

// Dark brown oak fronts (like IKEA SINARP brown; scripts/make_dark_oak_front.py), not in the La Mare catalogue
const withSinarp = (g) => (g.options.push(
    { id: 'sinarp-brown', name: 'Sinarp brown oak veneer', namePl: 'Sinarp brązowy dąb', price: 0, priceLabel: 'Price on request',
      photo: 'assets/catalog/sw/fronts-sinarp-brown.jpg', color: '#ffffff', roughness: 1, metalness: 0,
      textures: { color: T + 'dark_oak_front_color.jpg', normal: T + 'dark_oak_front_normal.jpg', rough: T + 'dark_oak_front_rough.jpg', size: 0.8, rotation: 0, normalScale: 0.6 } },
), g);
const model = {
  id: 'modern-proline-16',
  name: 'Modern 16 ProLine',
  tagline: '16.00 × 4.85 m · house 12.00 × 4.02 m (48.2 m²) · inside height 2.18 m · draught 0.40–0.50 m · CE cat. D',
  basePrice: 239750,
  look: true,   // light volume in assets/look (scripts/look)
  leds: { wall: [2.28, -2.23], edge: 2.44, cabin: [-6.48, 5.79], ends: [-7.58, 8.05], bow: [6.32, 2.11], top: 3.690, foot: 1.409 },   // strips outside, on when it is dark (src/engine/leds.js)
  glb: 'models/modern-proline-16.gltf.json',
  // Catalogue details added to the Archicad interior (scripts/interior/build_m16_interior.py)
  layoutParts: { one: 'models/modern-proline-16-layout-one.gltf.json', two: 'models/modern-proline-16-layouts.gltf.json' },   // downloaded when the plan is chosen
  // the living room of each plan, for the reflections in glossy ceilings and mirrors
  mirrorRoom: (cfg) => ({ min: [153.99 - ({ one: 155.39, two: 153.25 }[lay(cfg)] ?? 157.65), 1.40, -2.357], max: [153.99 - 148.45, 3.81, 2.396] }),
  parts: ['models/modern-proline-16-interior.gltf.json', 'models/modern-proline-16-facade.gltf.json', 'models/modern-proline-16-sills.gltf.json', 'models/modern-proline-16-furniture.gltf.json', 'models/modern-proline-16-floats.gltf.json', 'models/modern-proline-16-club.gltf.json'],
  materialAliases: [
    { match: '^Drewno - Orzech pionowo', object: 'Belki', to: 'MAT_Deck' },        // edge board at the bow
    { match: '^Farba - Antracyt', object: 'Balustrady', to: 'MAT_Railing' },     // deck railings follow the railing choice
    // Terrace edge: the fascia board follows the decking choice, the lower strip stays darker wood
    { match: '^Drewno - Sosna', object: 'Belki', above: -0.245, to: 'MAT_Deck', uvTurn: true },
    { match: '^Drewno - Sosna', object: 'Belki', to: 'INT_Deck_Strip', tint: 0.62 },
    { match: '^Drewno - Mahoń', object: 'Umeblowanie', to: 'MAT_Kitchen_Front' },
    { match: '^Kamień', object: 'Umeblowanie', to: 'MAT_Worktop' },
    { match: '^Drewno - Orzech poziomo', object: 'Stropy', to: 'MAT_Floor' },
  ],
  transform: { units: 'm', rotateY: 180, ground: -0.135, at: [153.992, -17.236] },
  entry: { outside: [8.1, 2.93, 0.0], inside: [4.7, 2.9, 0.45], land: { inside: true, pos: [4.6, 2.88, 0.55], target: [0.6, 2.38, 0.0] } },
  // Test drive (src/drive, the fields are explained in modern-proline-10.js)
  drive: {
    boat: 'modern-proline-16', lent: 'floating', hull: [-7.85, 8.18, 2.46], floats: { rows: [-1.73, 0, 1.73], half: 0.5 }, transom: -7.31, top: 3.6, pull: 0.21,
    engines: ['CFG_Drive_Outboard'],
    show: { out: 'CFG_Console_Out', inside: 'CFG_Console_In', lent: ['CFG_Drive_Outboard', 'CFG_Console'], hide: ['CFG_Deck_Infill'] },
    walk: {
      floor: 1.4, cabin: [-6.44, 5.52], front: [5.52, 0.03], stern: [-3.4, -1.5],
      doors: [
        { layout: 'open', box: [-5.8466, -5.2496, -1.1725, -0.99], at: [-5.55, -1.09], hinge: [-5.8451, -1.0614], open: -1.5, slide: 0.6 },   // bathroom
        { layout: 'open', box: [-4.3754, -4.19, 1.3592, 1.9562], at: [-4.29, 1.66], hinge: [-4.304, 1.375], open: -1.5 },                      // technical room
        { layout: 'open', box: [-6.54, -6.355, 1.3215, 1.9685], at: [-6.44, 1.64], hinge: [-6.465, 1.967], open: 1.5, tall: 2.03 },                        // stern deck, from the technical room
        ...['open', 'one', 'two'].map((layout) => (
          { layout, box: [-6.4585, -6.265, -1.8505, -1.1965], at: [-6.37, -1.527], hinge: [-6.39, -1.835], open: -1.5, tall: 2.03 })),                      // stern deck
        ...['one', 'two'].flatMap((layout) => [
          { layout, box: [-2.4523, -1.8553, -1.2145, -1.038], at: [-2.154, -1.13], hinge: [-2.4508, -1.1066], open: -1.5, slide: 0.6, gone: layout === 'two' },        // bathroom
          { layout, box: [-2.9392, -2.7552, -1.8915, -1.2945], at: [-2.85, -1.59], hinge: [-2.8672, -1.89], open: -1.5 },                      // bedroom
          { layout, box: [-2.8787, -2.6987, -0.0934, 0.5036], at: [-2.79, 0.205], hinge: [-2.8091, 0.488], open: 1.5 },                         // technical room
          { layout, box: [-4.3373, -3.7404, 0.6045, 0.785], at: [-4.04, 0.69], hinge: [-4.3358, 0.7134], open: -1.5 },                         // wardrobe room
        ]),
        { layout: 'two', box: [-1.2473, -0.6503, -1.2145, -1.038], at: [-0.95, -1.13], hinge: [-1.2458, -1.1066], open: -1.5 },                // twin room
      ],
    },
  },
  cameras: {
    exterior: { label: 'Exterior', pos: [17, 7.33, 18], target: [0, 2.13, 0] },
    side:     { label: 'Side',     pos: [0, 2.93, 23],  target: [0, 2.13, 0] },
    bow:      { label: 'Bow',      pos: [16, 4.33, -5],   target: [1, 2.03, 0] },
    top:      { label: 'Top',      pos: [0.01, 25.33, 0.01], target: [0, 0.33, 0] },
    living:   { label: 'Living',  inside: true, ...cad([149, 17, 1.5], [155.5, 17.11, 1.12]), view: (cfg) => PLAN[lay(cfg)]?.living },
    kitchen:  { label: 'Kitchen', inside: true, ...cad([154.6, 15.97, 1.65], [158, 17.51, 1.1]), view: (cfg) => PLAN[lay(cfg)]?.kitchen },
    bathroom: { label: 'Bathroom', inside: true, pos: [-5.95, 3.1, -0.93], target: [-4.85, 1.95, 0.39], view: (cfg) => PLAN[lay(cfg)]?.bathroom },
    bedroom: { label: 'Bedroom', ...PLAN.two.bedroom, view: (cfg) => PLAN[lay(cfg)]?.bedroom, when: inPlan('bedroom') },
    bedroom2: { label: 'Bedroom 2', ...PLAN.two.bedroom2, view: (cfg) => PLAN[lay(cfg)]?.bedroom2, when: inPlan('bedroom2') },
    wardrobe: { label: 'Wardrobe', ...PLAN.two.wardrobe, view: (cfg) => PLAN[lay(cfg)]?.wardrobe, when: inPlan('wardrobe') },
  },
  hiddenFaces: [{ remove: 'MAT_Hull_Paint', under: 'MAT_Frame' }],
  fixedMaterials: [
    { match: '^Farba - Antracyt', color: '#26282b', roughness: 0.45, metalness: 0.2 },   // the CAD grey is far too light for anthracite
    ...m10.fixedMaterials,                 // same interior finishes + black steel roof slats
    // Roof outside the roof terrace always keeps the grey membrane (grass only inside the railings)
    { match: '^MAT_Roof_Cover', color: '#c7c9ca', roughness: 0.75, metalness: 0, map: 'none' },
  ],
  groups: [
    /* ---------------- Layout (shown in both steps): the extra room is part of the plan's price, code 21 ---------------- */
    {
      id: 'layout', title: 'Layout', type: 'variant',
      camera: (cfg, { inside } = {}) => (inside ? (PLAN[lay(cfg)] ? 'bedroom' : 'living') : null),
      desc: 'Choose 1 of 3 floor plans. The kitchen, bathroom, windows and views follow the plan.',
      options: [
        { id: 'open', name: '1 · Open plan', namePl: 'Układ 1: otwarty', price: 0, plan: 'assets/layouts/m16-1.webp', show: ['CFG_Layout_Rooms'],
          desc: 'Large living room with kitchen and island, bathroom and utility room.' },
        { id: 'one', name: '2 · One bedroom', namePl: 'Układ 2: jedna sypialnia', price: 0, plan: 'assets/layouts/m16-one.webp', show: ['CFG_Layout_2'],
          desc: 'Bedroom with a 160 × 200 bed and a wardrobe room, large living room with a table for six, bathroom with two basins, technical room.' },
        { id: 'two', code: '21', legacy: 'living:bedroom', name: '3 · Master bedroom and twin room', namePl: 'Układ 3: sypialnia główna i pokój z dwoma łóżkami (dodatkowa sypialnia)', price: 2750, plan: 'assets/layouts/m16-2.webp', show: ['CFG_Layout_1'],
          desc: 'The additional bedroom is included in this price. Master bedroom with a 160 × 200 bed and a wardrobe room, twin room with two 80 × 200 beds, bathroom with two basins, technical room.' },
      ],
    },
    /* ---------------- Standard — choices included in the price ---------------- */
    // Railings: same choices as Modern 10 (deck and roof-terrace railings change together)
    { ...own(m10.groups.find((g) => g.id === 'railings')), desc: 'Front & back terrace railings, 6 stainless cleats, deck ladder.' },
    catalogGroup(CAT, 'mframe', { id: 'frame', target: 'MAT_Frame', camera: 'exterior', siteModel: SITE, roughness: 0.4, metalness: 0.25, items: {
      'anthracite-ral-7016-mat': { color: '#383e42' }, 'black-ral-9005-mat': { color: '#141416' },
      'grey-ral-7024-mat': { color: '#474b4e' }, 'white-ral-9010-mat': { color: '#ecebe7', metalness: 0.2 } } }),
    // Elevation: same choices as Modern 10 (anthracite siding panels, or wooden elevation +1200 €)
    { ...own(m10.groups.find((g) => g.id === 'elevation')), camera: VIEW.elevation },
    withFirst({ id: 'none', name: 'Without', price: 0, show: [], none: true },
      catalogGroup(CAT, 'maccent', { id: 'design', type: 'variant', camera: VIEW.elevation, siteModel: SITE, items: {
        'zielona-sciana-rosliny': { show: ['CFG_Panel_Grass'] }, 'panel-azurowy-wzor': { show: ['CFG_Panel_White'] } } })),
    catalogGroup(CAT, 'deck', { id: 'terrace', first: 'pcv-vintage-oak', keep: true, older: 'pcv-antracite-dove-grey', skip: ['thermory-thermo-drewno'], target: 'MAT_Deck', camera: VIEW.terrace, siteModel: SITE, items: {
      'pcv-antracite-dove-grey': { price: 0, priceLabel: undefined, color: '#b2b3ae', roughness: 0.6, textures: TEX.deckGrey, map: undefined },
      'pcv-vintage-oak': { price: 0, priceLabel: undefined, color: '#d7b894', roughness: 0.6, textures: TEX.deckBoards, map: undefined } } }),
    {
      id: 'floats', title: 'Floats', type: 'material', target: 'MAT_Hull_Paint', camera: VIEW.floats,
      desc: 'Trimaran, galvanised steel float construction, 13 × 1.2 m polyethylene floats per side and a middle row of floats.',
      options: [
        { id: 'pe', name: 'Polyethylene', price: 0, color: '#202124', roughness: 0.72, metalness: 0, ...NONE },
        { ...m10.groups.find((g) => g.id === 'floats').options.find((o) => o.id === 'alu') },
      ],
    },
    {
      id: 'heating', title: 'Heating', type: 'variant',
      desc: 'Wall radiators with WiFi control and a bathroom ladder heater. One to choose.',
      options: [
        { id: 'ac',       name: 'Air-condition', price: 0, show: ['CFG_AC_Living'], camera: see('ac', 'living') },
        { id: 'diesel',   name: 'Diesel',        price: 0 },
        { id: 'electric', name: 'Electric',      price: 0 },
      ],
    },
    {
      id: 'ceiling', title: 'Ceiling', type: 'material', target: 'MAT_Ceiling', camera: see('ceiling', KIT.ceiling),
      desc: 'White matt or glossy as standard; stretch ceiling as an option.',
      options: [
        { id: 'matt',   name: 'Matt white',               price: 0,    color: '#ffffff', roughness: 0.9,  metalness: 0, ...NONE },
        { id: 'glossy', name: 'Glossy white',             price: 0,    color: '#ffffff', roughness: 0.12, metalness: 0, mirror: 1, ...NONE },
        { id: 'swhite', code: '23', name: 'Stretch ceiling · white', price: 4300, color: '#ffffff', roughness: 0.2, metalness: 0, ...NONE },
        { id: 'black', code: '23', name: 'Stretch ceiling · black', price: 4300, color: '#16161a', roughness: 0.3, metalness: 0, ...NONE },
        { id: 'beige', code: '23', name: 'Stretch ceiling · beige', price: 4300, color: '#e3d6c3', roughness: 0.3, metalness: 0, ...NONE },
      ],
    },
    /* ---------------- Interior: La Mare catalogue (lamare.pl) ---------------- */
    catalogGroup(CAT, 'floor', { target: 'MAT_Floor', camera: 'living', siteModel: SITE, roughness: 0.55 }),
    catalogGroup(CAT, 'skirt', { target: 'MAT_Skirting', camera: see('skirt', KIT.skirt), siteModel: SITE, roughness: 0.5, items: {
      'gray-103': { color: '#8f8f8d' }, 'brown-oak-104': { color: '#8a6a4c' }, 'black-102': { color: '#1c1c1e' } } }),
    withSinarp(catalogGroup(CAT, 'fronts', { target: 'MAT_Kitchen_Front', camera: kitchenCam, siteModel: SITE, rotation: 90, items: {
      'voxtorp-white-bez-uchwytow': { color: '#f2f1ee', roughness: 0.15, requires: ['handles:none'] },
      'ringhult-light-white': { color: '#f1f1ee', roughness: 0.12 }, 'enkoping': { color: '#f0efea', roughness: 0.55, show: ['CFG_Front_Frame'] },
      'voxtorp-grey-bez-uchwytow': { color: '#55595a', roughness: 0.4, requires: ['handles:none'] },
      'askersund-jesion': { roughness: 0.6 }, 'nickebo': { color: '#3b3d3c', roughness: 0.7 } } })),
    withFirst({ id: 'none', name: 'No handles (handleless Voxtorp fronts)', price: 0, show: ['CFG_Handle_Gola'], none: true },
      catalogGroup(CAT, 'handles', { type: 'variant', camera: kitchenCam, siteModel: SITE, items: {
        'bagganas-black':  { show: ['CFG_Handle_Bagganas'], materials: [{ target: 'MAT_Handle', color: '#1c1c1e', roughness: 0.45, metalness: 0.5, map: 'none' }] },
        'bagganas-silver': { show: ['CFG_Handle_Bagganas'], materials: [{ target: 'MAT_Handle', color: '#c9ccce', roughness: 0.3, metalness: 1, map: 'none' }] },
        'bagganas-gold':   { show: ['CFG_Handle_Bagganas'], materials: [{ target: 'MAT_Handle', color: '#c19a5b', roughness: 0.3, metalness: 1, map: 'none' }] },
        'hackas':          { show: ['CFG_Handle_Hackas'], materials: [{ target: 'MAT_Handle', color: '#232325', roughness: 0.4, metalness: 0.6, map: 'none' }] },
        'orrnas-silver':   { show: ['CFG_Handle_Orrnas'], materials: [{ target: 'MAT_Handle', color: '#c9ccce', roughness: 0.3, metalness: 1, map: 'none' }] },
        'osternas-uchwyt': { show: ['CFG_Handle_Strap'] }, 'osternas-gaka': { show: ['CFG_Handle_Knob'] } } })),
    catalogGroup(CAT, 'worktop', { target: 'MAT_Worktop', camera: kitchenCam, siteModel: SITE, roughness: 0.4 }),
    catalogGroup(CAT, 'kwall', { target: 'MAT_Kitchen_Wall', camera: kitchenCam, siteModel: SITE, items: {
      'biaa-pyta': { color: '#f3f3f1', roughness: 0.35 }, 'pyta-ze-stali-nierdzewnej': { color: '#c9ccce', roughness: 0.3, metalness: 1, brushed: true },
      'tapeta-w-kolorze-scandinavian-grey': { color: '#a9aaa7', roughness: 0.9 } } }),
    catalogGroup(CAT, 'hob', { type: 'variant', camera: kitchenCam, siteModel: SITE, items: {
      'indukcja-valbildad': { show: ['CFG_Hob_Induction'] }, 'lagan-1-pole': { show: ['CFG_Hob_Lagan1'] },
      'lagan-2-pola': { show: ['CFG_Hob_Lagan2'] }, 'gazowa-navy-load-2-palniki': { show: ['CFG_Hob_Gas2'] },
      'indukcja-grundad': { show: ['CFG_Hob_Grundad'] }, 'gazowa-navy-load-3-palniki': { show: ['CFG_Hob_Gas3'] },
      'dynacook-x2-gaz-bez-pomienia': { show: ['CFG_Hob_Gas2'] } } }),
    ovenGroup(CAT, { camera: kitchenCam, siteModel: SITE, code: 't1.73' }),
    catalogGroup(CAT, 'sink', { type: 'variant', camera: see('sink', KIT.sink), siteModel: SITE, items: { 'boholmen-4730': { show: ['CFG_Sink_Boholmen'] }, 'fyndig-4640': { show: ['CFG_Sink_Fyndig'] }, 'langudden-4646': { show: ['CFG_Sink_Langudden'] },
      'chichi-laveo-granit': { show: ['CFG_Sink_Chichi'] }, 'zorba-zqz-2513-granit': { show: ['CFG_Sink_Zorba2513'] }, 'zorba-zqz-g11a-granit': { show: ['CFG_Sink_ZorbaG11A'] } } }),
    catalogGroup(CAT, 'ktap', { type: 'variant', camera: see('sink', KIT.sink), siteModel: SITE, items: { 'alpine-bga-063m': { show: ['CFG_Tap_Alpine'] }, 'almaren': { show: ['CFG_Tap_Almaren'] },
      'nemezja-ben-262m': { show: ['CFG_Tap_Nemezja'] }, 'silia-bqs-b730': { show: ['CFG_Tap_Silia'] } } }),
    catalogGroup(CAT, 'fridge', { type: 'variant', display: 'list', camera: 'kitchen', siteModel: SITE }),
    catalogGroup(CAT, 'bar', { type: 'variant', camera: see('lamp', KIT.lamp), siteModel: SITE, items: {
      'solin-gold-black': { show: ['CFG_Lamp_Solin'] }, 'markslojd': { show: ['CFG_Lamp_Markslojd'] },
      'czarne-reflektory-3': { show: ['CFG_Lamp_SpotsBlack'] }, 'biae-reflektory-3': { show: ['CFG_Lamp_SpotsWhite'] } } }),
    catalogGroup(CAT, 'bathwall', { target: 'MAT_Bath_Wall', roughness: 0.3, camera: see('bath', KIT.bath), siteModel: SITE }),
    catalogGroup(CAT, 'mbath', { id: 'bathset', type: 'material', target: 'MAT_Bath_Fitting', camera: see('bath', KIT.bath), siteModel: SITE,
      desc: 'Lugano Slim and Rea taps, shower enclosure and column in one finish. Black steel vanity 50 × 50 with the La Mare logo as standard.',
      skip: ['szafka-stalowa-czarna-5050-z-logo-la-mare'], items: {
      'zestaw-czarny-lugano-slim-rea-kabina-i-kolumna': { color: '#161618', roughness: 0.35, metalness: 0.7 },
      'zestaw-zoty-lugano-slim-rea-kabina-i-kolumna': { color: '#c9a15a', roughness: 0.25, metalness: 1 } } }),
    catalogGroup(CAT, 'toilet', { type: 'variant', display: 'list', camera: see('wc', KIT.bath), siteModel: SITE }),
    catalogGroup(CAT, 'ladder', { type: 'variant', display: 'list', camera: see('bath', KIT.bath), siteModel: SITE }),
    catalogGroup(CAT, 'doors', { type: 'variant', display: 'list', camera: see('door', 'living'), siteModel: SITE }),
    catalogGroup(CAT, 'sockets', { target: 'MAT_Socket', camera: see('sockets', KIT.sockets), siteModel: SITE, items: {
      'antracytowe': { color: '#3a3b3e', roughness: 0.4 }, 'biae': { color: '#f2f2f0', roughness: 0.3 } } }),
    withFirst({ id: 'standard', name: 'Standard wall radiator (white)', price: 0 },
      catalogGroup(CAT, 'radiator', { type: 'variant', display: 'list', camera: 'living', siteModel: SITE, items: {
        'antracytowy': { code: 't1.8' }, 'czarny': { code: 't1.8' }, 'biay': { code: 't1.8' } },
        desc: 'Standard: white wall radiator. Design radiator in the living room as an extra.' })),

    /* ---------------- Drive (items 3 – 8) ---------------- */
    {
      id: 'package', title: 'Drive package', type: 'variant', camera: VIEW.stern,
      options: [
        { id: 'static', name: 'Static houseboat', price: 0, show: ['CFG_Deck_Infill'], desc: 'No engine, for marinas and fixed moorings. The stern deck is closed where the outboard would sit.' },
        { id: 'floating', code: '3', name: 'Floating package · 2 × Yamaha 50 Hp / Hidea 60 Hp', price: 48500, show: ['CFG_Drive_Outboard', 'CFG_Solar_A', 'CFG_Console'],
          desc: '2 outboards, 60 Ah starter battery, 70 l fuel tank, wheel; solar ≥1600 W, Victron 5 kW 48 V inverter, 10 kWh storage, screen; 3 rear cameras, navigation lamps, horn, 2 × 15 m rope, 304 side railings.' },
      ],
    },
    {
      id: 'helm', title: 'Steering console position', type: 'variant', camera: helmCam, when: 'package:floating',
      options: [
        { id: 'terrace', name: 'Outside', price: 0, camera: HELM.out, show: ['CFG_Console_Out'] },
        { id: 'inside',  name: 'Inside', price: 0, camera: see('helm', HELM.in), show: ['CFG_Console_In'] },
      ],
    },
    {
      id: 'console', title: 'Steering console', type: 'material', target: 'MAT_Console', camera: helmCam, when: 'package:floating',
      options: [
        { id: 'grey',  name: 'Grey',  price: 0, color: '#7d8084', roughness: 0.45, metalness: 0.1, map: 'none' },
        { id: 'white', name: 'White', price: 0, color: '#eeeeeb', roughness: 0.4, metalness: 0, map: 'none' },
      ],
    },
    catalogGroup(CAT, 'wheel', { target: 'MAT_Wheel', camera: helmCam, when: 'package:floating', siteModel: SITE, items: {
      'czarne': { color: '#151517', roughness: 0.5 }, 'biae': { color: '#f1f1ef', roughness: 0.45 } } }),
    {
      id: 'boat', title: 'Engine & boat', type: 'extras', camera: VIEW.stern,
      options: [
        { id: 'engines', code: '4',  name: 'Change engines: 2 × Yamaha 60 Hp High Thrust', price: 7000, requires: ['package:floating'], note: 'Floating package' },
        { id: 'thruster', code: '5', name: 'Thruster',                     price: 8140 },
        { id: 'frame', code: '6',    name: 'Extra frame around engine',    price: 500 },
        { id: 'bench', code: '7',    name: 'Engine enclosure as a bench',     price: 3000 },
        { id: 'opendeck', code: '8', name: 'Engine construction with opening terrace', price: 1400 },
        { id: 'woodline', code: '9', name: 'Added wood line around the houseboat', price: 1400 },
        { id: 'navsys', code: '10',   name: 'Navigation Raymarine AXIOM+ 9″, 3 × CAM300, sonar', price: 5900 },
        { id: 'box', code: '11',      name: 'Box in float (400 l)',         price: 850 },
      ],
    },

    /* ---------------- Roof (items 15 – 19) ---------------- */
    {
      id: 'roofterrace', title: 'Roof terrace', type: 'variant', camera: VIEW.roof,
      desc: 'Standard: flat steel sheet in the frame colour above the bow and aft terraces; electric watertight slats above the bow deck as an option.',
      options: [
        { id: 'none',     name: 'No roof terrace', price: 0, show: ['CFG_Roof_Closed'] },   // closed roof
        { id: 'stairs', code: '16',   name: 'Roof terrace 9 × 4.5 m · folding 304 rails, comfortable stairs', price: 19900, schematic: true, show: ['CFG_Roof_Terrace'] },
        { id: 'straight', code: '17', name: 'Roof terrace 12 × 4.5 m · folding 304 rails, straight stairs from the front', price: 19900, schematic: true, show: ['CFG_Roof_Terrace'] },
      ],
    },
    {
      id: 'roofcover', title: 'Roof terrace surface', type: 'material', target: 'MAT_Roof_Terrace', camera: VIEW.roof,
      desc: 'Floor inside the roof-terrace railings. Standard: light-grey roofing membrane; artificial grass needs a roof terrace.',
      options: [
        { id: 'standard', name: 'Roofing membrane · light grey', price: 0, color: '#c7c9ca', roughness: 0.75, metalness: 0, ...NONE },
        { id: 'vinyl', code: '19',    name: 'Marine vinyl flooring · brown (9 × 4.5 m)', price: 4900, color: '#6b4a32', roughness: 0.6, metalness: 0, ...NONE, requires: [TERRACE] },
        { id: 'grass', code: '20',    name: 'Artificial grass (9 × 4.5 m)', price: 3200, color: '#ffffff', roughness: 1, metalness: 0, textures: TEX.grass, requires: [TERRACE] },
      ],
    },
    {
      id: 'roofx', title: 'Roof extras', type: 'extras', camera: VIEW.roof,
      options: [
        { id: 'slats', code: '18', name: 'Electric watertight roof slats above the bow deck', price: 3000, show: ['CFG_Roof_Slats_Bow'], hide: ['CFG_Roof_Sheet_Bow'] },
      ],
    },

    /* ---------------- Optional equipment ---------------- */
    {
      id: 'energy', title: 'Energy', type: 'extras',
      options: [
        { id: 'solar10', code: '1', name: 'Solar Package Victron 10 kWh (static)', price: 13100, camera: VIEW.roof, show: ['CFG_Solar_A', 'CFG_Solar_B'], when: 'package:static', requires: ['package:static'], note: 'Static houseboats',
          desc: 'Solar ≥2400 W, Victron 5 kW 48 V inverter, 10 kWh storage, screen, meter, navigation lamps.' },
        { id: 'land', code: '2', name: 'Added land socket 16 A 230 V or 32 A 380 V', price: 550 },
        { id: 'posts', code: '30', name: '2 sockets on front corner posts', price: 400 },
      ],
    },
    {
      id: 'living', title: 'Interior & comfort', type: 'extras', camera: 'living',
      options: [
        { id: 'walls', code: '22',    name: 'Design walls in bedrooms (white lamels / textile / HPL)', price: 1200, show: ['CFG_Design_Wall'], camera: see('night', 'living') },
        { id: 'bed', code: '24',      name: 'Bedroom furnishing, double bed, 2 pcs', price: 3000 },
        { id: 'glass3', code: '15',   name: '3-glass windows',                     price: 8000 },
        { id: 'sauna', code: '41',    name: 'Sauna for 2 persons',                 price: 7700 },
      ],
    },
    {
      id: 'climate', title: 'Heating & climate', type: 'extras', camera: 'living',
      options: [
        { id: 'oil', code: '14',    name: 'Electric oil wall heaters PURMO, 5 pcs (30% less energy)', price: 2500, show: ['CFG_Oil_Heaters'], camera: see('oil', 'living') },
        { id: 'diesel', code: '42', name: 'Diesel air heating',                  price: 4200 },
        { id: 'winter', code: '12', name: 'Winter pack: heat cables in tanks and connections', price: 1000 },
      ],
    },
    {
      id: 'kitchen', title: 'Kitchen', type: 'extras', camera: 'kitchen',
      desc: 'Standard: 165 cm kitchen, induction cooker (2 plates).',
      options: [
        { id: 'micro', code: '25', name: 'Microwave',  price: 600, show: ['CFG_Microwave'], camera: 'kitchen' },
        { id: 'dish', code: '26',  name: 'Dishwasher', price: 950 },
      ],
    },
    {
      id: 'media', title: 'Lights & media', type: 'extras', camera: 'living',
      options: [
        { id: 'night', code: '27',    name: 'Sleeping lights in bedroom, 2 pcs',       price: 400, show: ['CFG_Night_Lights'], camera: see('night', 'living'), excludes: ['media:nightusb'] },
        { id: 'nightusb', code: '28', name: 'Sleeping lights with USB in bedroom, 4 pcs', price: 1100, show: ['CFG_Night_Lights'], camera: see('night', 'living'), excludes: ['media:night'] },
        { id: 'dimmer', code: '29',   name: 'Dimmer for living-room LED lights',       price: 350 },
        { id: 'radio', code: '31',    name: 'Radio with 2 speakers',                   price: 800 },
        { id: 'tvdvbt', code: '32',   name: 'TV socket + DVB-T antenna (coax)',        price: 250 },
        { id: 'tveth', code: '33',    name: 'TV socket, Ethernet CAT-6',               price: 100 },
        { id: 'tv', code: '34',       name: 'Smart TV 50″ with wall mount',            price: 1600, show: ['CFG_TV'], camera: see('tv', 'living') },
      ],
    },
    {
      id: 'shade', title: 'Curtains, blinds & nets', type: 'extras',
      options: [
        { id: 'curtains', code: '35', name: 'Curtains for all windows and doors, grey', price: 2000, show: ['CFG_Curtains_Bow', 'CFG_Curtains_Side'], camera: KIT.curtains },
        { id: 'curtfront', code: '36',name: 'Curtain for front doors, grey',   price: 800, show: ['CFG_Curtains_Bow'], camera: KIT.curtains },
        { id: 'plisse', code: '37',   name: 'Plissés for side windows, windows and back door', price: 2000, show: ['CFG_Plisse'], camera: KIT.curtains },
        { id: 'blinds', code: '38',   name: 'External blinds for side windows, wall switch', price: 3500 },
        { id: 'netdoor', code: '39',  name: 'Mosquito net on front and back doors', price: 2200 },
        { id: 'netwin', code: '40',   name: 'Mosquito nets for windows, 2 pcs', price: 1100 },
      ],
    },
    {
      id: 'service', title: 'Warranty', type: 'extras',
      desc: 'Standard: full 2-year warranty for private users; 1 year (second year not full) for charter/rental.',
      options: [ { id: 'warranty', code: '43', name: 'Full warranty for the second year (charter / rental)', price: 9900 } ],
    },
  ],
};

model.steps = [
  { id: 'exterior', label: 'Exterior', camera: 'exterior' },
  { id: 'interior', label: 'Interior', camera: 'living' },
];
const INTERIOR = new Set(['floor', 'skirt', 'fronts', 'handles', 'worktop', 'kwall', 'hob', 'builtinoven', 'sink', 'ktap', 'fridge', 'bar',
  'bathwall', 'bathset', 'toilet', 'ladder', 'doors', 'sockets', 'radiator', 'curtains', 'curtainfabric', 'plissecol', 'venetian',
  'ceiling', 'heating', 'living', 'climate', 'kitchen', 'media', 'shade', 'service']);
for (const g of model.groups) if (g.id !== 'layout') g.step ??= INTERIOR.has(g.id) ? 'interior' : 'exterior';
clubStyle(model, { camera: 'living', barCamera: see('island', cad([153.9, 16.31, 1.45], [156.7, 17.56, 0.75])), kitchenCamera: kitchenCam });
windowCoverings(model, CAT, { siteModel: SITE, camera: KIT.curtains, venCamera: KIT.venetian });
orderByRoom(model);

// Base price and option prices from the website's price list (by order-form code)
completeExtras(model, PRICES.models[SITE], { skip: ['t1.14', 't1.15'] });   // the rest of the additional-equipment sheet (trimaran: standard on this boat)
Object.assign(model.groups.find((g) => g.id === 'energy').options.find((o) => o.id === 'panels'), { show: ['CFG_Solar_X'], camera: VIEW.roof,
  move: [{ name: 'CFG_Solar_X', by: [2.3, 0, 0], when: 'package:floating' }, { name: 'CFG_Solar_X', by: [1.15, 0, 0], when: 'energy:solar10' }] });   // next to the other panels
applySitePrices(model, PRICES.models[SITE]);

// The layout is the first choice, in both steps
model.groups.sort((a, b) => (b.id === 'layout') - (a.id === 'layout'));

export default withFittings(model);
