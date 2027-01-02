/* =========================================================================
   Modern 11 ProLine — order form "Download_me Formular orders 2026.10.3.xlsx",
   sheet "Modern 11 ProLine" (standard choices + optional items 1a–49), version 2026.10.
   All prices EUR net.
   3D link (scripts/prepare_model.py, models/modern-proline-11.prep.json):
     MAT_Frame, MAT_Cabin_Cladding, MAT_Deck, MAT_Hull_Paint, MAT_Railing,
     MAT_Ceiling, MAT_Roof_Terrace, MAT_Design_Panel (decorative cut panels),
     CFG_Design_Panel, CFG_Roof_Terrace, CFG_Drive_Outboard.
   ========================================================================= */
import m10 from './modern-proline-10.js';
import { withFittings } from '../fittings.js';
import CAT from '../catalog-lamare.js';
import PRICES from '../prices-lamare.js';
import { completeExtras } from '../extras-lamare.js';
import { catalogGroup, ovenGroup, applySitePrices, orderByRoom, windowCoverings } from '../catalog-helpers.js';

const SITE = 'modern-11-proline';          // this model's id on lamare.pl (prices, catalogue)
const withFirst = (first, g) => ({ ...g, options: [first, ...g.options] });
const own = (g) => structuredClone(g);
// Door view (porthole, door finishes); room cameras are under model.cameras
const DOOR = { inside: true, pos: [0.64, 2.47, -0.66], target: [0.02, 2.32, 0.34] };     // a copy, so this model's prices never change Modern 10

const T = 'assets/textures/';
const TEX = {
  deckBoards: { color: T + 'deck_light_color.jpg', normal: T + 'deck_light_normal.webp', rough: T + 'deck_light_rough.jpg', size: 2.24, rotation: 0, normalScale: 0.8 },
  deckGrey:   { color: T + 'deck_grey_color.jpg', normal: T + 'deck_light_normal.webp', rough: T + 'deck_light_rough.jpg', size: 2.24, rotation: 0, normalScale: 0.8 },
  deckNatural:{ color: T + 'deck_knotty_color.jpg', normal: T + 'deck_knotty_normal.webp', rough: T + 'deck_knotty_rough.jpg', size: 2.1, rotation: 0, normalScale: 0.8 },
  grass:      { color: T + 'Grass005_color.jpg', normal: T + 'Grass005_normal.jpg', rough: T + 'Grass005_rough.jpg', size: 1.2 },
};
const m10View = (id) => m10.groups.find((g) => g.id === id).camera;
// Close-ups for the kitchen sink / taps and the bar lamp (CAD points converted with tools/cadcam.js)
// CAD point (x, y, z in the Archicad model) -> viewer coordinates
const cad = (p, t) => {
  const w = ([x, y, z]) => [+(87.74 - x).toFixed(2), +(z + 0.97).toFixed(2), +(y - 16.86).toFixed(2)];
  return { inside: true, pos: w(p), target: w(t) };
};
// Steering console: outside on the bow terrace or inside the cabin (option helm)
const lamps = (by, when) => ['Solin', 'Markslojd', 'SpotsBlack', 'SpotsWhite'].map((n) => ({ name: `CFG_Lamp_${n}`, by, when }));
const HELM = { out: { pos: [9.7, 3.0, -3.9], target: [4.9, 1.6, -1.45] }, in: { inside: true, pos: [1.6, 2.5, -0.5], target: [2.95, 1.65, -1.5] }, in3: { inside: true, pos: [1.6, 2.5, 0.5], target: [2.95, 1.65, 1.5] } };
const helmCam = (cfg) => (cfg.selectedOptions('helm')[0]?.id === 'inside' ? (cfg.state.get('layout') === 'three' ? HELM.in3 : HELM.in) : HELM.out);
const KIT = {
  sink: { inside: true, pos: [1.29, 2.42, -0.94], target: [1.41, 1.87, -1.74] },
  lamp: { inside: true, pos: [3.0, 2.52, 0.75], target: [1.95, 2.6, -0.51] },
  bathroom: { inside: true, pos: [0.02, 2.59, 0.44], target: [-0.56, 1.97, 1.74] },
  bedroom: { inside: true, pos: [-3.16, 2.57, -0.01], target: [-0.66, 1.92, -1.36] },
  bath: { inside: true, pos: [-0.35, 2.55, 0.6], target: [0.0, 1.95, 1.85] },     // basin and tap
  wc: { inside: true, pos: [0.1, 2.5, 1.3], target: [-0.84, 1.25, 0.6] },
  radiator: cad([86.1, 16.9, 1.3], [87.29, 17.45, 0.8]),
  oil: cad([86.0, 16.6, 1.35], [87.29, 17.95, 0.45]),
  sockets: cad([86.5, 16.7, 1.1], [87.29, 17.2, 0.6]),
  ceiling: cad([86.8, 16.9, 1.45], [85.3, 16.9, 2.1]),
  skirt: cad([86.0, 16.4, 0.95], [87.29, 16.9, 0.05]),
  curtains: cad([86.5, 16.9, 1.6], [84.7, 15.3, 1.5]),
  venetian: cad([85.75, 17.05, 1.2], [85.2, 18.95, 1.75]),   // the north living-room window, clear of the bar lamps
};
/* The three floor plans of the order form (scripts/interior/build_m11_layouts.py). Views that differ
   between them are chosen by layout; lay() gives the chosen one. */
const lay = (cfg) => cfg.state.get('layout') ?? 'one';
const by = (o) => (cfg) => o[lay(cfg)] ?? o.one;
const my = (y) => 33.725 - y;             // plan 3 has the kitchen mirrored to the north wall
const PLAN = {
  living:   { one: { inside: true, pos: [0.74, 2.47, -0.26], target: [3.14, 1.87, 0.44] }, three: { inside: true, pos: [3.1, 2.55, 0.95], target: [0.3, 1.65, -1.0] } },   // plan 3: sofa and doors, not the empty floor
  kitchen:  { one: cad([85.95, 17.35, 1.62], [87.25, 15.0, 1.05]), two: cad([85.95, 17.35, 1.62], [87.25, 15.0, 1.05]), three: cad([85.2, 16.6, 1.55], [86.63, 18.6, 1.05]) },
  bathroom: { one: cad([88.7, 17.34, 1.62], [87.6, 18.15, 0.72]), two: cad([88.42, 17.62, 1.62], [87.52, 18.0, 0.72]), three: KIT.bathroom },
  bedroom:  { one: cad([88.97, 17.5, 1.7], [90.25, 15.7, 0.7]), two: cad([89.1, 16.4, 1.6], [91.0, 15.35, 0.8]), three: KIT.bedroom },
  sink:     { one: cad([87.11, 15.92, 1.45], [86.99, 15.12, 0.9]), three: cad([86.45, my(15.92), 1.45], [86.33, my(15.12), 0.9]) },
  lamp:     { one: cad([86.75, 17.2, 1.55], [85.42, 15.88, 1.65]), three: KIT.lamp },
  bath:     { one: cad([88.5, 17.72, 1.58], [87.55, 17.66, 0.95]), three: KIT.bath },
  wc:       { one: cad([88.55, 17.85, 1.5], [87.65, 18.42, 0.35]), three: KIT.wc },
  door:     { one: cad([88.2, 16.22, 1.5], [88.325, 17.15, 1.3]), two: cad([89.0, 16.78, 1.5], [88.35, 17.33, 1.35]), three: DOOR },
};
const LAMP_IN = { inside: true, pos: [0.9, 2.52, -0.75], target: [2.02, 2.6, 0.56] };   // the lamps over the coffee table
const VIEW = { elevation: m10View('elevation'), terrace: m10View('terrace'), floats: m10View('floats'), stern: m10View('package'), roof: m10View('roofterrace') };
const TERRACE = 'roofterrace:stairs|straight';
const NONE = { map: 'none' };
const FLOAT = 'package:floating|hybrid|electric';

// Dark brown oak fronts (like IKEA SINARP brown; scripts/make_dark_oak_front.py), not in the La Mare catalogue
const withSinarp = (g) => (g.options.push(
    { id: 'sinarp-brown', name: 'Sinarp brown oak veneer', namePl: 'Sinarp brązowy dąb', price: 0, priceLabel: 'Price on request',
      photo: 'assets/catalog/sw/fronts-sinarp-brown.jpg', color: '#ffffff', roughness: 1, metalness: 0,
      textures: { color: T + 'dark_oak_front_color.jpg', normal: T + 'dark_oak_front_normal.jpg', rough: T + 'dark_oak_front_rough.jpg', size: 0.8, rotation: 0, normalScale: 0.6 } },
), g);
const model = {
  ...m10,
  id: 'modern-proline-11',
  name: 'Modern 11 ProLine',
  tagline: '11.20 × 4.85 m · house 7.26 × 4.02 m (29.2 m²) · draught 0.40–0.50 m · CE cat. D',
  basePrice: 132000,
  glb: 'models/modern-proline-11.gltf.json',
  // Rooms of the three layouts, catalogue details, sills, engines, floats (scripts/interior/build_m11_*.py)
  parts: ['models/modern-proline-11-interior.gltf.json', 'models/modern-proline-11-layouts.gltf.json', 'models/modern-proline-11-sills.gltf.json', 'models/modern-proline-11-emotor.gltf.json', 'models/modern-proline-11-floats.gltf.json'],
  ao: undefined,
  look: true,   // light volume in assets/look (scripts/look)
  leds: { wall: [2.25, -2.25], edge: 2.46, cabin: [-4.12, 3.63], ends: [-5.16, 5.67], bow: [3.93, 2.13], top: 3.365, foot: 1.115 },   // strips outside, on when it is dark (src/engine/leds.js)
  materialAliases: [
    // Ceiling edges inside carry the decking material in the CAD file: painted like the ceiling
    { match: '^MAT_Deck', object: 'Stropy', above: 1.2, to: 'MAT_Ceiling' },
    // Terrace edge: the fascia board follows the decking choice, the lower strip stays darker wood
    { match: '^Drewno - Sosna', object: 'Belki', above: -0.245, to: 'MAT_Deck', uvTurn: true },
    { match: '^Drewno - Sosna', object: 'Belki', to: 'INT_Deck_Strip', tint: 0.62 },
    { match: '^Drewno - Mahoń', object: 'Umeblowanie', to: 'MAT_Kitchen_Front' },
    { match: '^Kamień', object: 'Umeblowanie', to: 'MAT_Worktop' },
    { match: '^Drewno - Orzech poziomo', object: 'Stropy', to: 'MAT_Floor' },
    { match: '^Farba - Biel błyszcząca', object: 'Ściany', to: 'INT_Door_Leaf' },
    { match: '^Farba - Kobaltowy', to: 'INT_Door_Leaf' },      // core of a CAD wall, seen as a blue line beside the bathroom door of plan 3
  ],
  entry: { outside: [5.8, 2.5, 0.0], inside: [3.0, 2.49, 0.05], land: { inside: true, pos: [2.7, 2.5, 0.1], target: [-1.3, 1.95, -0.3] } },
  // Test drive (src/drive, the fields are explained in modern-proline-10.js)
  drive: {
    boat: 'modern-proline-11', lent: 'floating', hull: [-5.45, 5.75, 2.45], floats: { rows: [-1.74, 1.74], half: 0.5 }, transom: -4.9, top: 3.4, pull: 0.23,
    engines: ['CFG_Drive_Outboard', 'CFG_Drive_Electric', 'CFG_Drive_Hybrid'],
    show: { out: 'CFG_Console_Out', inside: 'CFG_Console_In', lent: ['CFG_Drive_Outboard', 'CFG_Console'], hide: ['CFG_Deck_Infill'] },
    walk: {
      floor: 1.07, cabin: [-4.1, 3.36],
      front: [3.36, 0],
      stern: [-3.5, 0.3],
      doors: [
        { layout: 'one', box: [-0.882, -0.262, 0.268, 0.45], at: [-0.57, 0.33], hinge: [-0.869, 0.38], open: -1.5, slide: 0.55 },           // bathroom
        { layout: 'one', box: [-0.938, -0.325, -0.83, -0.65], at: [-0.63, -0.77], hinge: [-0.91, -0.76], open: 1.5 },                       // technical room
        { layout: 'one', box: [-1.137, -0.955, -0.5, 0.112], at: [-1.08, -0.19], hinge: [-1.068, 0.083], open: 1.5 },                       // bedroom
        { layout: 'one', box: [-3.235, -2.62, 0.71, 0.89], at: [-2.93, 0.77], hinge: [-3.225, 0.82], open: -2.6 },                          // wardrobe
        { layout: 'one', box: [-4.19, -4.008, -0.042, 0.565], at: [-4.1, 0.26], hinge: [-4.118, -0.035], open: -1.5 },                      // stern deck
        { layout: 'two', box: [-0.795, -0.357, 0.24, 0.727], at: [-0.6, 0.47], hinge: [-0.757, 0.724], open: -2.25, slide: -0.5, slideZ: 0.56, gone: true },   // bathroom
        { layout: 'two', box: [-0.938, -0.325, -0.83, -0.65], at: [-0.63, -0.77], hinge: [-0.91, -0.76], open: 1.5 },                       // technical room
        { layout: 'two', box: [-1.648, -1.18, -0.675, -0.212], at: [-1.41, -0.45], hinge: [-1.214, -0.667], open: -1.85 },                  // bedroom, port
        { layout: 'two', box: [-1.7925, -1.615, 0.028, 0.6295], at: [-1.74, 0.33], hinge: [-1.728, 0.608], open: 1.5 },                       // bedroom, starboard
        { layout: 'two', box: [-4.19, -4.008, -0.042, 0.565], at: [-4.1, 0.26], hinge: [-4.118, -0.035], open: -1.5 },                      // stern deck
        { layout: 'three', box: [-0.273, 0.34, 0.208, 0.387], at: [0.03, 0.33], hinge: [-0.243, 0.32], open: -1.5, slide: -0.75, gone: true },   // bathroom
        { layout: 'three', box: [-0.279, 0.334, -0.83, -0.65], at: [0.03, -0.77], hinge: [-0.249, -0.76], open: 1.5 },                      // technical room
        { layout: 'three', box: [-0.478, -0.296, -0.5, 0.112], at: [-0.42, -0.19], hinge: [-0.408, 0.083], open: 1.5 },                     // bedroom
        { layout: 'three', box: [-3.605, -2.99, 0.65, 0.831], at: [-3.3, 0.77], hinge: [-3.575, 0.76], open: -1.9 },                        // sauna
        { layout: 'three', box: [-4.19, -4.008, -0.042, 0.565], at: [-4.1, 0.26], hinge: [-4.118, -0.035], open: -1.5 },                    // stern deck
      ],
    },
  },
  cameras: {
    ...Object.fromEntries(Object.entries(m10.cameras).filter(([, c]) => !c.inside)),
    living:   { label: 'Living', ...PLAN.living.one, view: by(PLAN.living) },
    kitchen:  { label: 'Kitchen', ...PLAN.kitchen.one, view: by(PLAN.kitchen) },
    bathroom: { label: 'Bathroom', ...PLAN.bathroom.one, view: by(PLAN.bathroom) },
    bedroom:  { label: 'Bedroom', ...PLAN.bedroom.one, view: by(PLAN.bedroom) },
    bedroom2: { label: 'Bedroom 2', ...cad([91.5, 17.05, 1.6], [89.9, 18.2, 0.8]), when: (cfg) => lay(cfg) === 'two' },
    sauna:    { label: 'Sauna', ...cad([91.42, 17.82, 1.55], [90.1, 18.45, 0.85]), when: (cfg) => lay(cfg) === 'three' },
  },
  fixedMaterials: [
    ...m10.fixedMaterials,
    { match: '^MAT_Grass_Panel', color: '#ffffff', roughness: 1, metalness: 0, textures: TEX.grass },
  ],
  groups: [
    /* ---------------- Layout: the three plans of the order form (shown in both steps) ----------------
       The extra room is part of the plan's price: code 27 additional bedroom, code 47 sauna. */
    {
      id: 'layout', title: 'Layout', type: 'variant',
      camera: (cfg, { inside } = {}) => (inside ? { one: 'bedroom', two: 'bedroom2', three: 'sauna' }[lay(cfg)] : null),
      desc: 'Choose 1 of 3 floor plans. The kitchen, bathroom, windows and views follow the plan.',
      options: [
        { id: 'one', name: '1 · One bedroom and wardrobe', namePl: 'Układ 1: jedna sypialnia i garderoba', price: 0, plan: 'assets/layouts/m11-1.webp',
          show: ['CFG_Layout_1', 'CFG_Layout_12', 'CFG_Layout_13'], desc: 'Bedroom with a 160 × 200 bed, wardrobe room, bathroom with a 120 × 80 shower, technical room, 165 cm kitchen.' },
        { id: 'two', code: '27', legacy: 'living:bedroom', name: '2 · Two bedrooms', namePl: 'Układ 2: dwie sypialnie (dodatkowa sypialnia)', price: 2750, plan: 'assets/layouts/m11-2.webp',
          show: ['CFG_Layout_2', 'CFG_Layout_12'], desc: 'The additional bedroom is included in this price. Two double bedrooms, bathroom, technical room, 165 cm kitchen.' },
        { id: 'three', code: '47', legacy: 'living:sauna', name: '3 · One bedroom, sauna and bathtub', namePl: 'Układ 3: sypialnia, sauna i wanna', price: 7700, plan: 'assets/layouts/m11-3.webp',
          show: ['CFG_Layout_3', 'CFG_Layout_13', 'CFG_Sauna_Soffit'], move: lamps([-0.75, 0, -0.95]),   // no dining table here: the lamps hang over the coffee table
          desc: 'The sauna for 2 persons is included in this price; the free-standing bathtub is quoted on request. Kitchen on the bathroom side.' },
      ],
    },
    /* ---------------- Standard — choices included in the price ---------------- */
    { ...own(m10.groups.find((g) => g.id === 'railings')), desc: 'Front & back terrace railings (KO 304), 4 stainless cleats, deck ladder.' },
    catalogGroup(CAT, 'mframe', { id: 'frame', target: 'MAT_Frame', camera: 'exterior', siteModel: SITE, roughness: 0.4, metalness: 0.25, items: {
      'anthracite-ral-7016-mat': { color: '#383e42' }, 'black-ral-9005-mat': { color: '#141416' },
      'grey-ral-7024-mat': { color: '#474b4e' }, 'white-ral-9010-mat': { color: '#ecebe7', metalness: 0.2 } } }),
    own(m10.groups.find((g) => g.id === 'elevation')),
    withFirst({ id: 'none', name: 'Without', price: 0, show: [], none: true },
      catalogGroup(CAT, 'maccent', { id: 'design', type: 'variant', camera: VIEW.elevation, siteModel: SITE, items: {
        'zielona-sciana-rosliny': { show: ['CFG_Panel_Grass'] }, 'panel-azurowy-wzor': { show: ['CFG_Panel_White'] } } })),
    catalogGroup(CAT, 'deck', { id: 'terrace', first: 'pcv-vintage-oak', keep: true, older: 'pcv-antracite-dove-grey', skip: ['thermory-thermo-drewno'], target: 'MAT_Deck', camera: VIEW.terrace, siteModel: SITE, items: {
      'pcv-antracite-dove-grey': { price: 0, priceLabel: undefined, color: '#b2b3ae', roughness: 0.6, textures: TEX.deckGrey, map: undefined },
      'pcv-vintage-oak': { price: 0, priceLabel: undefined, color: '#d7b894', roughness: 0.6, textures: TEX.deckBoards, map: undefined } } }),
    {
      id: 'floats', title: 'Floats', type: 'material', target: 'MAT_Hull_Paint', camera: VIEW.floats,
      desc: 'Catamaran, galvanised steel float construction, polyethylene floats, 9 × 1.2 m per side. Walls, floor and roof 12 cm PIR (U = 0.18).',
      options: [
        { id: 'pe', name: 'Polyethylene', price: 0, color: '#202124', roughness: 0.72, metalness: 0, ...NONE },
        { ...m10.groups.find((g) => g.id === 'floats').options.find((o) => o.id === 'alu') },
      ],
    },
    {
      id: 'heating', title: 'Heating', type: 'variant',
      desc: 'Thermeco wall radiators with WiFi control, bathroom ladder heater. One to choose.',
      options: [
        { id: 'ac',       name: 'Air-condition', price: 0, show: ['CFG_AC_Living'] },
        { id: 'diesel',   name: 'Diesel',        price: 0 },
        { id: 'electric', name: 'Electric',      price: 0 },
      ],
    },
    {
      id: 'ceiling', title: 'Ceiling', type: 'material', target: 'MAT_Ceiling', camera: KIT.ceiling,
      desc: 'White matt or glossy as standard; stretch ceiling as an option.',
      options: [
        { id: 'matt',   name: 'Matt white',              price: 0,    color: '#ffffff', roughness: 0.9,  metalness: 0, ...NONE },
        { id: 'glossy', name: 'Glossy white',            price: 0,    color: '#ffffff', roughness: 0.12, metalness: 0, mirror: 1, ...NONE },
        { id: 'swhite', code: '29', name: 'Stretch ceiling · white', price: 2300, color: '#ffffff', roughness: 0.2, metalness: 0, ...NONE },
        { id: 'black', code: '29', name: 'Stretch ceiling · black', price: 2300, color: '#16161a', roughness: 0.3, metalness: 0, ...NONE },
        { id: 'beige', code: '29', name: 'Stretch ceiling · beige', price: 2300, color: '#e3d6c3', roughness: 0.3, metalness: 0, ...NONE },
      ],
    },
    /* ---------------- Interior: La Mare catalogue (lamare.pl) ---------------- */
    catalogGroup(CAT, 'floor', { target: 'MAT_Floor', camera: 'living', siteModel: SITE, roughness: 0.55 }),
    catalogGroup(CAT, 'skirt', { target: 'MAT_Skirting', camera: KIT.skirt, siteModel: SITE, roughness: 0.5, items: {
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
    catalogGroup(CAT, 'sink', { type: 'variant', camera: by(PLAN.sink), siteModel: SITE, items: { 'boholmen-4730': { show: ['CFG_Sink_Boholmen'] }, 'fyndig-4640': { show: ['CFG_Sink_Fyndig'] }, 'langudden-4646': { show: ['CFG_Sink_Langudden'] },
      'chichi-laveo-granit': { show: ['CFG_Sink_Chichi'] }, 'zorba-zqz-2513-granit': { show: ['CFG_Sink_Zorba2513'] }, 'zorba-zqz-g11a-granit': { show: ['CFG_Sink_ZorbaG11A'] } } }),
    catalogGroup(CAT, 'ktap', { type: 'variant', camera: by(PLAN.sink), siteModel: SITE, items: { 'alpine-bga-063m': { show: ['CFG_Tap_Alpine'] }, 'almaren': { show: ['CFG_Tap_Almaren'] },
      'nemezja-ben-262m': { show: ['CFG_Tap_Nemezja'] }, 'silia-bqs-b730': { show: ['CFG_Tap_Silia'] } } }),
    catalogGroup(CAT, 'fridge', { type: 'variant', display: 'list', camera: 'kitchen', siteModel: SITE }),
    catalogGroup(CAT, 'bar', { type: 'variant', camera: (cfg) => (cfg.selectedOptions('helm')[0]?.id === 'inside' && lay(cfg) !== 'three' ? LAMP_IN : by(PLAN.lamp)(cfg)), siteModel: SITE, items: {
      'solin-gold-black': { show: ['CFG_Lamp_Solin'] }, 'markslojd': { show: ['CFG_Lamp_Markslojd'] },
      'czarne-reflektory-3': { show: ['CFG_Lamp_SpotsBlack'] }, 'biae-reflektory-3': { show: ['CFG_Lamp_SpotsWhite'] } } }),
    catalogGroup(CAT, 'bathwall', { target: 'MAT_Bath_Wall', camera: 'bathroom', siteModel: SITE, roughness: 0.3 }),
    catalogGroup(CAT, 'mbath', { id: 'bathset', type: 'material', target: 'MAT_Bath_Fitting', camera: by(PLAN.bath), siteModel: SITE,
      desc: 'Lugano Slim and Rea taps, shower enclosure and column in one finish. Black steel vanity 50 × 50 with the La Mare logo as standard.',
      skip: ['szafka-stalowa-czarna-5050-z-logo-la-mare'], items: {
      'zestaw-czarny-lugano-slim-rea-kabina-i-kolumna': { color: '#161618', roughness: 0.35, metalness: 0.7 },
      'zestaw-zoty-lugano-slim-rea-kabina-i-kolumna': { color: '#c9a15a', roughness: 0.25, metalness: 1 } } }),
    catalogGroup(CAT, 'toilet', { type: 'variant', display: 'list', camera: by(PLAN.wc), siteModel: SITE }),
    catalogGroup(CAT, 'ladder', { type: 'variant', display: 'list', camera: by(PLAN.bath), siteModel: SITE }),
    catalogGroup(CAT, 'doors', { type: 'variant', display: 'list', camera: by(PLAN.door), siteModel: SITE, items: {
      'vector-premium-model-e': { show: [] }, 'vector-premium-model-e-z-bulajem': { show: ['CFG_Porthole'] },
      'drzwi-przesuwne-vector-przed-sciana': { show: [] }, 'drzwi-przesuwne-vector-w-scianie': { show: [] } } }),
    catalogGroup(CAT, 'sockets', { target: 'MAT_Socket', camera: KIT.sockets, siteModel: SITE, items: {
      'antracytowe': { color: '#3a3b3e', roughness: 0.4 }, 'biae': { color: '#f2f2f0', roughness: 0.3 } } }),
    withFirst({ id: 'standard', name: 'Standard wall radiator (white)', price: 0, show: ['CFG_Radiator_Std'] },
      catalogGroup(CAT, 'radiator', { type: 'variant', display: 'list', camera: KIT.radiator, siteModel: SITE, items: {
        'antracytowy': { show: ['CFG_Radiator_Design'], code: 't1.8', materials: [{ target: 'MAT_Radiator', color: '#3a3b3e', roughness: 0.45, metalness: 0.3, map: 'none' }] },
        'czarny':      { show: ['CFG_Radiator_Design'], code: 't1.8', materials: [{ target: 'MAT_Radiator', color: '#161618', roughness: 0.45, metalness: 0.3, map: 'none' }] },
        'biay':        { show: ['CFG_Radiator_Design'], code: 't1.8', materials: [{ target: 'MAT_Radiator', color: '#f0f0ee', roughness: 0.4, metalness: 0.1, map: 'none' }] } },
        desc: 'Standard: white wall radiator. Design radiator in the living room as an extra.' })),

    /* ---------------- Drive (items 3 – 8) ---------------- */
    {
      id: 'package', title: 'Drive package', type: 'variant', camera: VIEW.stern,
      options: [
        { id: 'static', name: 'Static houseboat', price: 0, show: ['CFG_Deck_Infill'], desc: 'No engine, for marinas and fixed moorings. The stern deck is closed where the outboard would sit.' },
        { id: 'floating', code: '3', name: 'Floating package · 2 × Honda 20 Hp / Hidea 30 Hp', price: 35500, show: ['CFG_Drive_Outboard', 'CFG_Solar_A', 'CFG_Console'],
          desc: '2 outboards, 60 Ah starter battery, 70 l fuel tank, wheel, solar panels, Victron inverter and storage.' },
        { id: 'hybrid', code: '5', name: 'Hybrid Victron Floating package · Hidea 30 Hp + electric 15 kW', price: 35500, show: ['CFG_Drive_Hybrid', 'CFG_Drive_Electric', 'CFG_Solar_A', 'CFG_Console'],
          hide: ['CFG_Drive_Electric_A'],   // a matched pair: the petrol engine (yellow stripe) beside the electric one (green)
          desc: '1 outboard with 40 Ah starter battery and 70 l tank, 1 electric outboard 15 kW, 72 V 200 Ah LiFePO4 battery.' },
        { id: 'electric', code: '7', name: 'Electric Floating package · 2 × electric 15 kW', price: 39500, show: ['CFG_Drive_Electric', 'CFG_Solar_A', 'CFG_Solar_B', 'CFG_Solar_C', 'CFG_Console'],
          desc: '2 electric outboards 15 kW, 2 × 72 V 200 Ah LiFePO4 batteries, solar ≥3200 W (fewer panels with a roof terrace), Victron inverter.' },
      ],
    },
    {
      id: 'helm', title: 'Steering console position', type: 'variant', camera: helmCam, when: 'package:floating|hybrid|electric',
      options: [
        { id: 'terrace', name: 'Outside', price: 0, camera: HELM.out, show: ['CFG_Console_Out'] },
        { id: 'inside',  name: 'Inside', price: 0, camera: helmCam, show: ['CFG_Console_In'], hide: ['CFG_Dining'],
          // the lamps go with the coffee table; plan 3 has its sofa on this side, so the helm stands across the room
          move: [...lamps([-0.31, 0, 1.54], 'layout:one|two'), { name: 'CFG_Console_In', by: [0, 0, 3.0], when: 'layout:three' }] },
      ],
    },
    {
      id: 'console', title: 'Steering console', type: 'material', target: 'MAT_Console', camera: helmCam, when: 'package:floating|hybrid|electric',
      desc: 'With a floating package.',
      options: [
        { id: 'grey',  name: 'Grey',  price: 0, color: '#7d8084', roughness: 0.45, metalness: 0.1, map: 'none' },
        { id: 'white', name: 'White', price: 0, color: '#eeeeeb', roughness: 0.4, metalness: 0, map: 'none' },
      ],
    },
    catalogGroup(CAT, 'wheel', { target: 'MAT_Wheel', camera: helmCam, when: 'package:floating|hybrid|electric', siteModel: SITE, items: {
      'czarne': { color: '#151517', roughness: 0.5 }, 'biae': { color: '#f1f1ef', roughness: 0.45 } } }),
    {
      id: 'boat', title: 'Engine & boat', type: 'extras', camera: VIEW.stern,
      options: [
        { id: 'engines', code: '4',  name: 'Change engines: 2 × Hidea 50 Hp / Yamaha 30 Hp', price: 4400, requires: ['package:floating'], note: 'Floating package' },
        { id: 'thruster', code: '9', name: 'Thruster',                     price: 8140 },
        { id: 'frame', code: '12',    name: 'Extra frame around engine',    price: 500 },
        { id: 'bench', code: '13',    name: 'Engine enclosure as a bench',     price: 3000 },
        { id: 'opendeck', code: '14', name: 'Engine construction with opening terrace', price: 1400 },
        { id: 'woodline', code: '15', name: 'Added wood line around the houseboat', price: 1400 },
        { id: 'navsys', code: '16',   name: 'Navigation Raymarine AXIOM+ 9″, 3 × CAM300, sonar', price: 5900 },
        { id: 'box', code: '19',      name: 'Box in float (400 l)',         price: 850 },
        { id: 'tanks', code: '10',    name: 'Water and waste tanks 1000 l each', price: 1500 },
      ],
    },

    /* ---------------- Roof (items 22 – 26) ---------------- */
    {
      id: 'roofterrace', title: 'Roof terrace', type: 'variant', camera: VIEW.roof,
      desc: 'Standard: flat steel sheet in the frame colour above the bow and aft terraces; electric watertight slats above the bow deck as an option.',
      options: [
        { id: 'none',     name: 'No roof terrace', price: 0, show: ['CFG_Roof_Closed', 'CFG_Roof_Sheet_Hatch'] },
        { id: 'stairs', code: '22',   name: 'Roof terrace 4.5 × 4.5 m · folding 304 rails, comfortable stairs', price: 12000, schematic: true, show: ['CFG_Roof_Terrace'], hide: ['CFG_Solar_C'] },
        { id: 'straight', code: '23', name: 'Roof terrace 7 × 4.5 m · folding 304 rails, straight stairs from the front', price: 12000, schematic: true, show: ['CFG_Roof_Terrace'], hide: ['CFG_Solar_B', 'CFG_Solar_C'] },
      ],
    },
    {
      id: 'roofcover', title: 'Roof terrace surface', type: 'material', target: 'MAT_Roof_Terrace', camera: VIEW.roof,
      desc: 'Floor inside the roof-terrace railings.',
      options: [
        { id: 'standard', name: 'Roofing membrane · light grey', price: 0, color: '#c7c9ca', roughness: 0.75, metalness: 0, ...NONE },
        { id: 'vinyl', code: '25',    name: 'Marine vinyl flooring · brown (4.5 × 4.5 m)', price: 3000, color: '#6b4a32', roughness: 0.6, metalness: 0, ...NONE, requires: [TERRACE] },
        { id: 'grass', code: '26',    name: 'Artificial grass (4.5 × 4.5 m)', price: 1600, color: '#ffffff', roughness: 1, metalness: 0, textures: TEX.grass, requires: [TERRACE] },
      ],
    },
    {
      id: 'roofx', title: 'Roof extras', type: 'extras', camera: VIEW.roof,
      options: [ { id: 'slats', code: '24', name: 'Electric watertight roof slats above the bow deck', price: 2500, show: ['CFG_Roof_Slats_Bow'], hide: ['CFG_Roof_Sheet_Bow'] } ],
    },

    /* ---------------- Optional equipment ---------------- */
    {
      id: 'energy', title: 'Energy', type: 'extras',
      options: [
        { id: 'solar5', code: '1a',  name: 'Victron Solar Package 5 kWh (static)',  price: 10900, camera: VIEW.roof, show: ['CFG_Solar_A'], when: 'package:static', requires: ['package:static'], excludes: ['energy:solar10'], note: 'Static houseboats',
          desc: 'Solar panels ≥1600 W, Victron inverter, 5 kWh storage.' },
        { id: 'solar10', code: '1b', name: 'Victron Solar Package 10 kWh (static)', price: 13100, camera: VIEW.roof, show: ['CFG_Solar_A', 'CFG_Solar_B'], when: 'package:static', requires: ['package:static'], excludes: ['energy:solar5'], note: 'Static houseboats',
          desc: 'Solar panels ≥2400 W, Victron 5 kW inverter, 10 kWh storage.' },
        { id: 'land', code: '2',  name: 'Added land socket 16 A 230 V or 32 A 380 V', price: 550 },
        { id: 'posts', code: '36', name: '2 sockets on front corner posts', price: 400 },
      ],
    },
    {
      id: 'living', title: 'Interior & comfort', type: 'extras',
      options: [
        { id: 'walls', code: '28', camera: 'bedroom',   name: 'Design walls in bedrooms (white lamels / textile / HPL)', price: 1000, show: ['CFG_Design_Wall'] },
        { id: 'bed', code: '30',     name: 'Bedroom furnishing: double bed, PAX wardrobe, 2 pcs', price: 3000 },
        { id: 'glass3', code: '21',  name: '3-glass windows',                    price: 7000 },
      ],
    },
    {
      id: 'climate', title: 'Heating & climate', type: 'extras',
      options: [
        { id: 'floor', code: '11',  name: 'Floor heating (infrared mat) in living room, bathroom, bedrooms', price: 3500 },
        { id: 'oil', code: '20',    name: 'Electric oil wall heaters PURMO, 2 pcs (30% less energy)', price: 1000, show: ['CFG_Oil_Heaters'], camera: KIT.oil },
        { id: 'diesel', code: '48', name: 'Diesel air heating',                  price: 2400 },
        { id: 'winter', code: '17', name: 'Winter pack: heat cables in tanks and connections', price: 1000 },
      ],
    },
    {
      id: 'kitchen', title: 'Kitchen', type: 'extras', camera: 'kitchen',
      desc: 'Standard: 165 cm kitchen, induction cooker (2 plates).',
      options: [ { id: 'micro', code: '31', name: 'Microwave', price: 600 }, { id: 'dish', code: '32', name: 'Dishwasher', price: 950 } ],
    },
    {
      id: 'media', title: 'Lights & media', type: 'extras',
      options: [
        { id: 'night', code: '33', camera: 'bedroom',    name: 'Sleeping lights in bedroom, 2 pcs',          price: 400, show: ['CFG_Night_Lights'], excludes: ['media:nightusb'] },
        { id: 'nightusb', code: '34', camera: 'bedroom', name: 'Sleeping lights with USB in bedroom, 2 pcs', price: 550, show: ['CFG_Night_Lights'], excludes: ['media:night'] },
        { id: 'dimmer', code: '35',   name: 'Dimmer for living-room LED lights',          price: 350 },
        { id: 'radio', code: '37',    name: 'Radio with 2 speakers',                      price: 800 },
        { id: 'tvdvbt', code: '38',   name: 'TV socket + DVB-T antenna (coax)',           price: 250 },
        { id: 'tveth', code: '39',    name: 'TV socket, Ethernet CAT-6',                  price: 100 },
        { id: 'tv', code: '40',       name: 'Smart TV 42″ with wall mount',               price: 1400, show: ['CFG_TV'] },
      ],
    },
    {
      id: 'shade', title: 'Curtains, blinds & nets', type: 'extras',
      options: [
        { id: 'curtains', code: '41',  name: 'Curtains for all windows and doors, grey', price: 1500, show: ['CFG_Curtains_Bow', 'CFG_Curtains_Side'], camera: KIT.curtains },
        { id: 'curtfront', code: '42', name: 'Curtain for front doors, grey',   price: 600, show: ['CFG_Curtains_Bow'], camera: KIT.curtains },
        { id: 'plisse', code: '43',    name: 'Plissés for side windows, windows and back door', price: 2000, show: ['CFG_Plisse'], camera: KIT.curtains },
        { id: 'blinds', code: '44',    name: 'External blinds for side windows, wall switch', price: 2600 },
        { id: 'netdoor', code: '45',   name: 'Mosquito net on front and back doors', price: 2200 },
        { id: 'netwin', code: '46',    name: 'Mosquito nets for windows, 2 pcs', price: 1100 },
      ],
    },
    {
      id: 'service', title: 'Warranty', type: 'extras',
      desc: 'Standard: full 2-year warranty for private users; 1 year (second year not full) for charter/rental.',
      options: [ { id: 'warranty', code: '49', name: 'Full warranty for the second year (charter / rental)', price: 7000 } ],
    },
  ],
};

const INTERIOR = new Set(['floor', 'skirt', 'fronts', 'handles', 'worktop', 'kwall', 'hob', 'builtinoven', 'sink', 'ktap', 'fridge', 'bar',
  'bathwall', 'bathset', 'toilet', 'ladder', 'doors', 'sockets', 'radiator', 'curtains', 'curtainfabric', 'plissecol', 'venetian',
  'ceiling', 'heating', 'living', 'climate', 'kitchen', 'media', 'shade', 'service']);
for (const g of model.groups) if (g.id !== 'layout') g.step = INTERIOR.has(g.id) ? 'interior' : 'exterior';
windowCoverings(model, CAT, { siteModel: SITE, camera: KIT.curtains, venCamera: KIT.venetian });
orderByRoom(model);

// Base price and option prices from the website's price list (by order-form code)
completeExtras(model, PRICES.models[SITE]);   // the rest of the additional-equipment sheet
Object.assign(model.groups.find((g) => g.id === 'energy').options.find((o) => o.id === 'panels'), { show: ['CFG_Solar_X'], camera: VIEW.roof, when: 'roofterrace:none',   // a roof terrace takes their place
  move: [{ name: 'CFG_Solar_X', by: [2.3, 0, 0], when: 'package:floating|hybrid' }, { name: 'CFG_Solar_X', by: [1.15, 0, 0], when: 'energy:solar10' }, { name: 'CFG_Solar_X', by: [2.3, 0, 0], when: 'energy:solar5' }] });   // next to the other panels
applySitePrices(model, PRICES.models[SITE]);

export default withFittings(model);

// The layout is the first choice, in both steps
model.groups.sort((a, b) => (b.id === 'layout') - (a.id === 'layout'));
