/* =========================================================================
   Modern 15 ProLine — from the order form "New Formular orders 2026.10.1 (1).xlsx",
   sheet "Modern 15 ProLine" (standard choices + optional items 1–42), version 2026.10.
   All prices EUR net.
   3D link (scripts/prepare_model.py, models/modern-proline-15.prep.json):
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

const SITE = 'modern-15-proline';          // this model's id on lamare.pl (prices, catalogue)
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
// Size of the order form (scripts/models/narrow.py): 14.80 m long (x ≈ −7.2 … 7.6), 4.85 m wide
// Close-ups for the kitchen sink / taps and the bar lamp (CAD points converted with tools/cadcam.js)
// CAD point (x, y, z in the Archicad model) -> viewer coordinates
const cad = (p, t) => {
  const w = ([x, y, z]) => [+(153.47 - x).toFixed(2), +(z + 0.97).toFixed(2), +(y - 17.24).toFixed(2)];
  return { inside: true, pos: w(p), target: w(t) };
};
// Steering console: outside on the bow terrace or inside the cabin (option helm)
const HELM = { out: { pos: [11.7, 3.0, -4.3], target: [6.7, 1.6, -1.46] }, in: { inside: true, pos: [3.44, 2.5, -0.6], target: [4.79, 1.65, -1.48] } };
const helmCam = (cfg) => (cfg.selectedOptions('helm')[0]?.id === 'inside' ? PLAN[lay(cfg)]?.helm ?? HELM.in : HELM.out);
const KIT = {
  sink: { inside: true, pos: [-0.09, 2.42, -0.93], target: [0.03, 1.87, -1.73] },
  lamp: { inside: true, pos: [2.17, 2.47, -0.87], target: [4.06, 2.82, 0.01] },
  bath: { inside: true, pos: [-3.45, 2.65, 0.9], target: [-2.7, 1.95, 1.25] },   // basin, tap and WC
  sockets: cad([153.64, 16.32, 1.50], [154.04, 15.27, 1.20]),
  ceiling: cad([151.4, 17.43, 1.45], [149.66, 17.2, 2]),
  skirt: cad([150.36, 17.2, 0.95], [149.36, 19.43, 0.05]),
  curtains: cad([151, 17.56, 1.6], [148.76, 15.57, 1.5]),
  venetian: cad([149.96, 17.95, 1.2], [149.41, 19.47, 1.75]),   // the north living-room window, clear of the bar lamps
};
/* Layout: today's rooms (open) or the plans of the order form (scripts/interior/build_layouts.py).
   see(name, today) = the chosen plan's own view of that thing, else today's. */
const lay = (cfg) => cfg.state.get('layout') ?? 'open';
const PLAN = {
  one: planOne(cad, { kx: 154.74, bx: 156.01, sx: 156.8, wy: 17.986, table: 152.0, sofa: 149.5, bow: 148.21 }),
  two: {
    living:   cad([152.2, 16.93, 1.6], [149.2, 17.26, 0.95]),
    kitchen:  cad([151.95, 17, 1.62], [152.95, 18.64, 0.95]),
    bathroom: cad([154.55, 17.61, 1.68], [153.85, 18.94, 0.8]),
    wctwo:    cad([154.7, 15.55, 1.6], [153.75, 16.29, 0.75]),
    bedroom:  cad([156.15, 17.37, 1.65], [158.2, 18.44, 0.65]),
    bedroom2: cad([156.15, 16.85, 1.65], [158.2, 15.92, 0.65]),
    sink:     cad([152.2, 18.1, 1.5], [152.35, 18.94, 0.9]),
    lamp:     cad([149.6, 16.96, 1.45], [151.0, 18.39, 1.7]),
    bath:     cad([154.4, 18.05, 1.6], [153.5, 17.96, 0.95]),
    wc:       cad([154.25, 17.83, 1.55], [154.66, 19.03, 0.45]),
    tv:       cad([149.9, 16.58, 1.5], [152.29, 15.84, 1.3]),
    ac:       cad([150, 16.51, 1.4], [152.29, 15.84, 1.95]),
    oil:      cad([153.4, 16.89, 1.3], [154.8, 16.46, 0.4]),
    sockets:  cad([152, 17.15, 1.4], [153.33, 17.48, 1.1]),
    door:     cad([155.55, 17.26, 1.5], [154.72, 17.7, 1.3]),
    skirt:    cad([152, 16.93, 0.95], [153.6, 16.51, 0.05]),
    night:    cad([156.9, 17.31, 1.55], [159.05, 18.25, 1.1]),
    helm:     cad([149.8, 17.4, 1.6], [148.61, 18.59, 0.9]),
  },
  three: planB(cad, { kx: 152.75, tx: 154.74, bx: 156.01, sx: 156.80, wy: 17.986, table: 150.28, bow: 148.21 }),
};
const see = (name, today) => (cfg) => PLAN[lay(cfg)]?.[name] ?? (typeof today === 'function' ? today(cfg) : today);
const inPlan = (name) => (cfg) => !!PLAN[lay(cfg)]?.[name];
const VIEW = {
  elevation: { pos: [6, 2.6, 15],     target: [-0.5, 2.0, 0] },
  terrace:   { pos: [14, 7.5, 8],     target: [5.5, 1.0, 0] },
  floats:    { pos: [10, 0.6, 11],    target: [2, 0.25, 0] },     // low, along the hull
  stern:     { pos: [-15, 3, 7],      target: [-6.5, 0.8, 0] },
  roof:      { pos: [11, 13, 12],     target: [0, 3.0, 0] },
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
  id: 'modern-proline-15',
  name: 'Modern 15 ProLine',
  tagline: '14.80 × 4.85 m · house 10.86 × 4.02 m (43.6 m²) · inside height 2.18 m · draught 0.40–0.50 m · CE cat. D',
  basePrice: 207750,
  look: true,   // light volume in assets/look (scripts/look)
  leds: { wall: [2.28, -2.23], edge: 2.44, cabin: [-5.85, 5.51], ends: [-6.89, 7.54], bow: [5.87, 2.12], top: 3.365, foot: 1.115 },   // strips outside, on when it is dark (src/engine/leds.js)
  glb: 'models/modern-proline-15.gltf.json',
  // Catalogue details added to the Archicad/IFC interior (scripts/interior/build_m15_interior.py)
  layoutParts: { one: 'models/modern-proline-15-layout-one.gltf.json', two: 'models/modern-proline-15-layout-two.gltf.json', three: 'models/modern-proline-15-layout-three.gltf.json' },   // downloaded when the plan is chosen
  parts: ['models/modern-proline-15-interior.gltf.json', 'models/modern-proline-15-facade.gltf.json', 'models/modern-proline-15-sills.gltf.json', 'models/modern-proline-15-floats.gltf.json'],
  materialAliases: [
    { match: '^Drewno - Orzech pionowo', object: 'Ściany', to: 'INT_Door_Leaf' }, // white Vector doors, not the CAD walnut
    { match: '^Farba - Antracyt', object: 'Balustrady', to: 'MAT_Railing' },     // deck railings follow the railing choice
    // Terrace edge: the fascia board follows the decking choice, the lower strip stays darker wood
    { match: '^Drewno - Sosna', object: 'Belki', above: -0.245, to: 'MAT_Deck', uvTurn: true },
    { match: '^Drewno - Sosna', object: 'Belki', to: 'INT_Deck_Strip', tint: 0.62 },
    { match: '^Drewno - Mahoń', object: 'Umeblowanie', to: 'MAT_Kitchen_Front' },
    { match: '^Kamień', object: 'Umeblowanie', to: 'MAT_Worktop' },
    { match: '^Drewno - Orzech poziomo', object: 'Stropy', to: 'MAT_Floor' },
  ],
  transform: { units: 'm', rotateY: 180, ground: -0.135, at: [153.471, -17.236] },
  entry: { outside: [7.5, 2.5, 0.0], inside: [4.84, 2.47, 0.45], land: { inside: true, pos: [4.54, 2.45, 0.55], target: [0.3, 1.95, 0.0] } },
  // Test drive (src/drive, the fields are explained in modern-proline-10.js)
  drive: {
    boat: 'modern-proline-15', lent: 'floating', hull: [-7.12, 7.67, 2.46], floats: { rows: [-1.73, 1.73], half: 0.5 }, transom: -6.68, top: 3.4, pull: 0.2,
    engines: ['CFG_Drive_Outboard'],
    show: { out: 'CFG_Console_Out', inside: 'CFG_Console_In', lent: ['CFG_Drive_Outboard', 'CFG_Console'], hide: ['CFG_Deck_Infill'] },
    walk: {
      floor: 1.07, cabin: [-5.83, 5.24], front: [5.24, 0.03], stern: [-3.2, -1.5],
      doors: [
        { layout: 'open', box: [-4.4395, -3.9165, -0.74, -0.5845], at: [-4.18, -0.66], hinge: [-3.918, -0.642], open: 1.5 },            // technical room
        { layout: 'open', box: [-3.4695, -2.8465, -0.74, -0.5845], at: [-3.16, -0.66], hinge: [-3.468, -0.642], open: -1.5, slide: 0.6 }, // bathroom
        { layout: 'open', box: [-2.3645, -1.8415, -0.74, -0.5845], at: [-2.1, -0.66], hinge: [-2.363, -0.642], open: -1.5 },             // study
        { layout: 'open', box: [-3.8901, -3.7315, 0.8205, 1.3435], at: [-3.81, 1.08], hinge: [-3.788, 1.342], open: -1.5 },                // second bathroom
        { layout: 'open', box: [-4.6234, -4.1899, 1.15, 1.4295], at: [-4.3099, 1.3499], hinge: [-4.6219, 1.331], open: 1.5 },                  // folding door of the store cupboard: swings as one folded pack
        { layout: 'open', box: [-5.93, -5.74, -1.855, -1.192], at: [-5.83, -1.52], hinge: [-5.852, -1.198], open: 1.5, tall: 2.03 },                 // stern deck, from the hall
        { layout: 'open', box: [-5.93, -5.74, -0.17, 0.494], at: [-5.83, 0.17], hinge: [-5.852, 0.488], open: 1.5, tall: 2.03 },                     // stern deck, from the technical room
        { layout: 'two', box: [-1.5618, -0.924, 0.1746, 0.7092], cut: [-1.0535, 0.2217, -1.4908, 0.6237, -0.1125, 0.07], at: [-1.2554, 0.4359], hinge: [-1.0367, 0.2607], open: 1.5, slide: [0.343, -0.492] },   // bathroom
        { layout: 'two', box: [-2.4815, -2.3, 0.0166, 0.6136], at: [-2.39, 0.315], hinge: [-2.4104, 0.598], open: 1.5 },                 // starboard bedroom
        { layout: 'two', box: [-2.408, -1.8933, -0.7503, -0.1882], cut: [-2.3454, -0.2503, -1.9801, -0.7188, -0.0725, 0.11], at: [-2.1513, -0.4779], hinge: [-2.3368, -0.2613], open: 1.9 },   // port bedroom
        { layout: 'two', box: [0.3314, 0.9284, -0.8485, -0.665], at: [0.63, -0.76], hinge: [0.347, -0.7766], open: 1.5 },                // store room
        { layout: 'two', box: [-1.2186, -0.6216, -0.8485, -0.665], at: [-0.92, -0.76], hinge: [-1.203, -0.7766], open: 1.5 },            // WC
        { layout: 'two', box: [-5.93, -5.74, -0.096, 0.568], at: [-5.83, 0.24], hinge: [-5.852, 0.562], open: 1.5, tall: 2.03 },                      // stern deck
        ...['one', 'three'].flatMap((layout) => [
          { layout, box: [-2.2235, -1.6265, -1.2145, -1.038], at: [-1.925, -1.13], hinge: [-2.222, -1.107], open: -1.5, slide: 0.6, gone: true },    // bathroom
          { layout, box: [-2.66, -2.476, -1.8915, -1.2945], at: [-2.57, -1.59], hinge: [-2.588, -1.89], open: -1.5 },                    // bedroom
          { layout, box: [-2.6, -2.42, -0.0934, 0.5036], at: [-2.51, 0.205], hinge: [-2.5304, 0.488], open: 1.5 },                        // technical room
          { layout, box: [-5.5186, -4.9216, 0.6905, 0.871], at: [-5.22, 0.776], hinge: [-5.503, 0.7594], open: 1.5 },                     // wardrobe room
          { layout, box: [-5.93, -5.74, -1.862, -1.199], at: [-5.83, -1.527], hinge: [-5.852, -1.205], open: 1.5, tall: 2.03 },                       // stern deck
        ]),
        { layout: 'three', box: [-1.0686, -0.4716, -1.2145, -1.038], at: [-0.77, -1.13], hinge: [-1.0671, -1.1066], open: -1.5 },        // twin room
      ],
    },
  },
  cameras: {
    exterior: { label: 'Exterior', pos: [17, 7, 18], target: [0, 1.8, 0] },
    side:     { label: 'Side',     pos: [0, 2.6, 20],  target: [0, 1.8, 0] },
    bow:      { label: 'Bow',      pos: [16, 4, -5],   target: [1, 1.7, 0] },
    top:      { label: 'Top',      pos: [0.01, 25, 0.01], target: [0, 0, 0] },
    living:   { label: 'Living',  inside: true, pos: [4.54, 2.45, 0.55], target: [0.3, 1.95, 0.21], view: (cfg) => PLAN[lay(cfg)]?.living },
    kitchen:  { label: 'Kitchen', inside: true, pos: [0.87, 2.52, -0.66], target: [-0.73, 2.02, -1.76], view: (cfg) => PLAN[lay(cfg)]?.kitchen },
    bathroom: { label: 'Bathroom', inside: true, pos: [-3.35, 2.72, -0.23], target: [-2.75, 1.75, 0.49], view: (cfg) => PLAN[lay(cfg)]?.bathroom },
    wctwo: { label: 'WC', ...PLAN.two.wctwo, view: (cfg) => PLAN[lay(cfg)]?.wctwo, when: inPlan('wctwo') },
    bedroom: { label: 'Bedroom', ...PLAN.two.bedroom, view: (cfg) => PLAN[lay(cfg)]?.bedroom, when: inPlan('bedroom') },
    bedroom2: { label: 'Bedroom 2', ...PLAN.two.bedroom2, view: (cfg) => PLAN[lay(cfg)]?.bedroom2, when: inPlan('bedroom2') },
    wardrobe: { label: 'Wardrobe', ...PLAN.three.wardrobe, view: (cfg) => PLAN[lay(cfg)]?.wardrobe, when: inPlan('wardrobe') },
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
      desc: 'Choose 1 of 4 floor plans. The kitchen, bathroom, windows and views follow the plan.',
      options: [
        { id: 'open', name: '1 · Open plan', namePl: 'Układ 1: otwarty', price: 0, plan: 'assets/layouts/m15-1.webp', show: ['CFG_Layout_Rooms'],
          desc: 'Large living room with kitchen, study and two bathrooms.' },
        { id: 'one', name: '2 · One bedroom', namePl: 'Układ 2: jedna sypialnia', price: 0, plan: 'assets/layouts/m15-one.webp', show: ['CFG_Layout_3'],
          desc: 'Bedroom with a 160 × 200 bed and a wardrobe room, large living room with a table for six, bathroom with two basins, technical room.' },
        { id: 'two', code: '21', legacy: 'living:bedroom', name: '3 · Two double bedrooms', namePl: 'Układ 3: dwie sypialnie dwuosobowe (dodatkowa sypialnia)', price: 2750, plan: 'assets/layouts/m15-2.webp', show: ['CFG_Layout_1'],
          desc: 'The additional bedroom is included in this price. Two bedrooms with 140 × 200 beds, bathroom with two basins, separate WC, store room.' },
        { id: 'three', code: '21', name: '4 · Master bedroom and twin room', namePl: 'Układ 4: sypialnia główna i pokój z dwoma łóżkami (dodatkowa sypialnia)', price: 2750, plan: 'assets/layouts/m15-3.webp', show: ['CFG_Layout_2'],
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
      desc: 'Catamaran, galvanised steel float construction, 12 × 1.2 m polyethylene floats per side.',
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
        { id: 'swhite', code: '23', name: 'Stretch ceiling · white', price: 3900, color: '#ffffff', roughness: 0.2, metalness: 0, ...NONE },
        { id: 'black', code: '23', name: 'Stretch ceiling · black', price: 3900, color: '#16161a', roughness: 0.3, metalness: 0, ...NONE },
        { id: 'beige', code: '23', name: 'Stretch ceiling · beige', price: 3900, color: '#e3d6c3', roughness: 0.3, metalness: 0, ...NONE },
      ],
    },
    /* ---------------- Interior: La Mare catalogue (lamare.pl) ---------------- */
    catalogGroup(CAT, 'floor', { target: 'MAT_Floor', camera: 'living', siteModel: SITE, roughness: 0.55 }),
    catalogGroup(CAT, 'skirt', { target: 'MAT_Skirting', camera: see('skirt', KIT.skirt), siteModel: SITE, roughness: 0.5, items: {
      'gray-103': { color: '#8f8f8d' }, 'brown-oak-104': { color: '#8a6a4c' }, 'black-102': { color: '#1c1c1e' } } }),
    withSinarp(catalogGroup(CAT, 'fronts', { target: 'MAT_Kitchen_Front', camera: 'kitchen', siteModel: SITE, rotation: 90, items: {
      'voxtorp-white-bez-uchwytow': { color: '#f2f1ee', roughness: 0.15, requires: ['handles:none'] },
      'ringhult-light-white': { color: '#f1f1ee', roughness: 0.12 }, 'enkoping': { color: '#f0efea', roughness: 0.55, show: ['CFG_Front_Frame'] },
      'voxtorp-grey-bez-uchwytow': { color: '#55595a', roughness: 0.4, requires: ['handles:none'] },
      'askersund-jesion': { roughness: 0.6 }, 'nickebo': { color: '#3b3d3c', roughness: 0.7 } } })),
    withFirst({ id: 'none', name: 'No handles (handleless Voxtorp fronts)', price: 0, show: ['CFG_Handle_Gola'], none: true },
      catalogGroup(CAT, 'handles', { type: 'variant', camera: 'kitchen', siteModel: SITE, items: {
        'bagganas-black':  { show: ['CFG_Handle_Bagganas'], materials: [{ target: 'MAT_Handle', color: '#1c1c1e', roughness: 0.45, metalness: 0.5, map: 'none' }] },
        'bagganas-silver': { show: ['CFG_Handle_Bagganas'], materials: [{ target: 'MAT_Handle', color: '#c9ccce', roughness: 0.3, metalness: 1, map: 'none' }] },
        'bagganas-gold':   { show: ['CFG_Handle_Bagganas'], materials: [{ target: 'MAT_Handle', color: '#c19a5b', roughness: 0.3, metalness: 1, map: 'none' }] },
        'hackas':          { show: ['CFG_Handle_Hackas'], materials: [{ target: 'MAT_Handle', color: '#232325', roughness: 0.4, metalness: 0.6, map: 'none' }] },
        'orrnas-silver':   { show: ['CFG_Handle_Orrnas'], materials: [{ target: 'MAT_Handle', color: '#c9ccce', roughness: 0.3, metalness: 1, map: 'none' }] },
        'osternas-uchwyt': { show: ['CFG_Handle_Strap'] }, 'osternas-gaka': { show: ['CFG_Handle_Knob'] } } })),
    catalogGroup(CAT, 'worktop', { target: 'MAT_Worktop', camera: 'kitchen', siteModel: SITE, roughness: 0.4 }),
    catalogGroup(CAT, 'kwall', { target: 'MAT_Kitchen_Wall', camera: 'kitchen', siteModel: SITE, items: {
      'biaa-pyta': { color: '#f3f3f1', roughness: 0.35 }, 'pyta-ze-stali-nierdzewnej': { color: '#c9ccce', roughness: 0.3, metalness: 1, brushed: true },
      'tapeta-w-kolorze-scandinavian-grey': { color: '#a9aaa7', roughness: 0.9 } } }),
    catalogGroup(CAT, 'hob', { type: 'variant', camera: 'kitchen', siteModel: SITE, items: {
      'indukcja-valbildad': { show: ['CFG_Hob_Induction'] }, 'lagan-1-pole': { show: ['CFG_Hob_Lagan1'] },
      'lagan-2-pola': { show: ['CFG_Hob_Lagan2'] }, 'gazowa-navy-load-2-palniki': { show: ['CFG_Hob_Gas2'] },
      'indukcja-grundad': { show: ['CFG_Hob_Grundad'] }, 'gazowa-navy-load-3-palniki': { show: ['CFG_Hob_Gas3'] },
      'dynacook-x2-gaz-bez-pomienia': { show: ['CFG_Hob_Gas2'] } } }),
    ovenGroup(CAT, { camera: 'kitchen', siteModel: SITE, code: 't1.73' }),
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
        { id: 'floating', code: '3', name: 'Floating package · 2 × Yamaha 30 Hp / Hidea 50 Hp', price: 41500, show: ['CFG_Drive_Outboard', 'CFG_Solar_A', 'CFG_Console'],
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
        { id: 'engines', code: '4',  name: 'Change engines: 2 × Yamaha 50 Hp High Thrust / Hidea 60 Hp', price: 7000, requires: ['package:floating'], note: 'Floating package' },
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
        { id: 'stairs', code: '16',   name: 'Roof terrace 8 × 4.5 m · folding 304 rails, comfortable stairs', price: 18000, schematic: true, show: ['CFG_Roof_Terrace'] },
        { id: 'straight', code: '17', name: 'Roof terrace 11 × 4.5 m · folding 304 rails, straight stairs from the front', price: 18000, schematic: true, show: ['CFG_Roof_Terrace'] },
      ],
    },
    {
      id: 'roofcover', title: 'Roof terrace surface', type: 'material', target: 'MAT_Roof_Terrace', camera: VIEW.roof,
      desc: 'Floor inside the roof-terrace railings. Standard: light-grey roofing membrane; artificial grass needs a roof terrace.',
      options: [
        { id: 'standard', name: 'Roofing membrane · light grey', price: 0, color: '#c7c9ca', roughness: 0.75, metalness: 0, ...NONE },
        { id: 'vinyl', code: '19',    name: 'Marine vinyl flooring · brown (8 × 4.5 m)', price: 4900, color: '#6b4a32', roughness: 0.6, metalness: 0, ...NONE, requires: [TERRACE] },
        { id: 'grass', code: '20',    name: 'Artificial grass (8 × 4.5 m)', price: 2900, color: '#ffffff', roughness: 1, metalness: 0, textures: TEX.grass, requires: [TERRACE] },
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
        { id: 'glass3', code: '15',   name: '3-glass windows',                     price: 7000 },
        { id: 'sauna', code: '41',    name: 'Sauna for 2 persons',                 price: 7700 },
      ],
    },
    {
      id: 'climate', title: 'Heating & climate', type: 'extras', camera: 'living',
      options: [
        { id: 'oil', code: '14',    name: 'Electric oil wall heaters PURMO, 3 pcs (30% less energy)', price: 1500, show: ['CFG_Oil_Heaters'], camera: see('oil', 'living') },
        { id: 'diesel', code: '42', name: 'Diesel air heating',                  price: 3700 },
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
      options: [ { id: 'warranty', code: '43', name: 'Full warranty for the second year (charter / rental)', price: 9000 } ],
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
windowCoverings(model, CAT, { siteModel: SITE, camera: KIT.curtains, venCamera: KIT.venetian });
orderByRoom(model);

// Base price and option prices from the website's price list (by order-form code)
completeExtras(model, PRICES.models[SITE]);   // the rest of the additional-equipment sheet
Object.assign(model.groups.find((g) => g.id === 'energy').options.find((o) => o.id === 'panels'), { show: ['CFG_Solar_X'], camera: VIEW.roof,
  move: [{ name: 'CFG_Solar_X', by: [2.3, 0, 0], when: 'package:floating' }, { name: 'CFG_Solar_X', by: [1.15, 0, 0], when: 'energy:solar10' }] });   // next to the other panels
applySitePrices(model, PRICES.models[SITE]);

// The layout is the first choice, in both steps
model.groups.sort((a, b) => (b.id === 'layout') - (a.id === 'layout'));

export default withFittings(model);
