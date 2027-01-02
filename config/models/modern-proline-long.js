/* =========================================================================
   Modern 12 and Modern 14 ProLine: the Modern 11, 1.20 m and 2.40 m longer, so one config serves both
   (modern-proline-12.js and modern-proline-14.js call it). Order form 2026.10, sheets "Modern 12 ProLine" and
   "Modern 14 ProLine"; the option list is the same as on the Modern 15 sheet. All prices EUR net.
   3D: scripts/models/lengthen_m11.py (hull, roof, floats), scripts/interior/build_layouts.py m12_* and m14_*
   (rooms, side walls and windows of each floor plan, one file per plan), build_long_interior.py.
   ========================================================================= */
import m10 from './modern-proline-10.js';
import { withFittings } from '../fittings.js';
import CAT from '../catalog-lamare.js';
import PRICES from '../prices-lamare.js';
import { completeExtras } from '../extras-lamare.js';
import { catalogGroup, ovenGroup, applySitePrices, orderByRoom, windowCoverings } from '../catalog-helpers.js';

const BOATS = {
  // more: how much longer than the Modern 11 (m); roof, roofLong: roof terraces with comfortable and straight stairs
  12: { more: 1.2, size: '12.40 × 4.85 m · house 8.46 × 4.02 m (34 m²)', floats: 10, base: 161750, roof: 6, roofLong: 9, solar: '1b',
    one: 'Bedroom with a 160 × 200 bed, wardrobe room, bathroom with a 120 × 80 shower, technical room, kitchen.' },
  14: { more: 2.4, size: '13.60 × 4.85 m · house 9.66 × 4.02 m (38.8 m²)', floats: 11, base: 184750, roof: 7, roofLong: 10, solar: '1',
    one: 'Large bedroom with a 160 × 200 bed and wardrobes, wardrobe room, bathroom with a 120 × 80 shower, technical room, kitchen.' },
};
const withFirst = (first, g) => ({ ...g, options: [first, ...g.options] });
const own = (g) => structuredClone(g);     // a copy, so this model's prices never change Modern 10
const lay = (cfg) => cfg.state.get('layout') ?? 'one';

const T = 'assets/textures/';
const TEX = {
  deckBoards: { color: T + 'deck_light_color.jpg', normal: T + 'deck_light_normal.webp', rough: T + 'deck_light_rough.jpg', size: 2.24, rotation: 0, normalScale: 0.8 },
  deckGrey:   { color: T + 'deck_grey_color.jpg', normal: T + 'deck_light_normal.webp', rough: T + 'deck_light_rough.jpg', size: 2.24, rotation: 0, normalScale: 0.8 },
  deckNatural:{ color: T + 'deck_knotty_color.jpg', normal: T + 'deck_knotty_normal.webp', rough: T + 'deck_knotty_rough.jpg', size: 2.1, rotation: 0, normalScale: 0.8 },
  grass:      { color: T + 'Grass005_color.jpg', normal: T + 'Grass005_normal.jpg', rough: T + 'Grass005_rough.jpg', size: 1.2 },
};
const TERRACE = 'roofterrace:stairs|straight';
const NONE = { map: 'none' };

// Dark brown oak fronts (like IKEA SINARP brown; scripts/make_dark_oak_front.py), not in the La Mare catalogue
const withSinarp = (g) => (g.options.push(
    { id: 'sinarp-brown', name: 'Sinarp brown oak veneer', namePl: 'Sinarp brązowy dąb', price: 0, priceLabel: 'Price on request',
      photo: 'assets/catalog/sw/fronts-sinarp-brown.jpg', color: '#ffffff', roughness: 1, metalness: 0,
      textures: { color: T + 'dark_oak_front_color.jpg', normal: T + 'dark_oak_front_normal.jpg', rough: T + 'dark_oak_front_rough.jpg', size: 0.8, rotation: 0, normalScale: 0.6 } },
), g);
export function longModern(n) {
const B = BOATS[n], SITE = `modern-${n}-proline`, big = n === 14, E = 91.62 + B.more;      // E: inside of the stern wall (CAD)
const MIDDLE = 87.74 + B.more / 2;                                                       // CAD x of the middle of the boat
// CAD point (x, y, z above the floor, as in the build scripts) -> viewer coordinates
const cad = (p, t) => { const w = ([x, y, z]) => [+(MIDDLE - x).toFixed(2), +(z + 1.07).toFixed(2), +(y - 16.86).toFixed(2)]; return { inside: true, pos: w(p), target: w(t) }; };
const X = (m11, more = B.more / 2) => +(m11 + more).toFixed(3), ROOM = B.more / 2 - 1.26;     // the Modern 11 rooms stand 1.26 m further astern
const mix = (a, b) => a.map((v, i) => +(v + (b[i] - v) * B.more / 3.6).toFixed(2));            // outside views: between those of the Modern 11 and 15
const PLAN = {
  one: {
    living:   cad([88.3, 16.55, 1.55], [85.3, 17.3, 0.85]),
    kitchen:  cad([86.9, 17.35, 1.62], [88.35, 15.0, 0.95]),
    bathroom: cad([89.96, 17.34, 1.62], [88.86, 18.15, 0.72]),
    bedroom:  cad([90.25, 17.45, 1.7], [big ? 92.1 : 91.75, 15.6, 0.65]),
    wardrobe: big ? cad([E - 0.2, 17.85, 1.65], [91.3, 18.35, 1.0]) : cad([E - 0.1, 17.78, 1.8], [91.45, 18.6, 0.75]),
    sink:     cad([88.37, 15.92, 1.45], [88.25, 15.12, 0.9]),
    lamp:     cad([86.8, 17.1, 1.55], [85.46, 15.8, 1.65]),
    bath:     cad([89.76, 17.72, 1.58], [88.81, 17.66, 0.95]),
    door:     cad([89.46, 16.22, 1.5], [89.585, 17.15, 1.3]),
    tv:       cad([86.2, 16.6, 1.5], [88.55, 18.04, 1.25]),
    ac:       cad([86.4, 16.7, 1.4], [88.55, 18.04, 1.95]),
    oil:      cad([87.0, 17.0, 1.35], [88.05, 18.8, 0.45]),
    sockets:  cad([87.5, 16.7, 1.3], [88.55, 17.55, 0.75]),
    ceiling:  cad([88.2, 16.9, 1.45], [86.2, 16.9, 2.1]),
    skirt:    cad([86.9, 17.3, 0.95], [87.75, 18.86, 0.05]),
    curtains: cad([87.0, 16.9, 1.6], [84.7, 15.3, 1.5]),
    venetian: cad([86.7, 16.6, 1.3], [85.6, 18.95, 1.55]),
    night:    cad([big ? 91.9 : 91.6, 17.3, 1.55], [big ? 91.87 : 91.57, 14.95, 1.1]),
    helm:     cad([86.14, 16.36, 1.43], [84.79, 15.36, 0.58]),
  },
};
PLAN.two = { ...PLAN.one,
  bathroom: cad([89.68, 17.62, 1.62], [88.78, 18.0, 0.72]),
  bedroom:  cad([90.72, 16.45, 1.65], big ? [92.7, 15.45, 0.65] : [92.0, 15.2, 0.65]),        // in front of the wardrobe
  bedroom2: big ? cad([90.95, 17.05, 1.6], [93.2, 18.2, 0.7]) : cad([92.65, 17.1, 1.6], [91.1, 18.2, 0.75]),
  door:     cad([90.26, 16.78, 1.5], [89.61, 17.33, 1.35]),
  night:    cad([91.0, 15.9, 1.5], [E, 15.6, 1.1]),
};
const see = (name) => (cfg) => PLAN[lay(cfg)][name];
const LAMP_IN = cad([87.0, 15.9, 1.45], [85.80, 17.40, 1.5]);                 // the lamps over the coffee table (helm inside)
const HELM = { pos: [X(9.7), 3.0, -3.9], target: [X(4.9), 1.6, -1.45] };        // steering console on the bow terrace
const helmCam = (cfg) => (cfg.selectedOptions('helm')[0]?.id === 'inside' ? PLAN.one.helm : HELM);
const VIEW = {
  elevation: { pos: mix([4.5, 2.4, 10.5], [6, 2.6, 15]), target: [-0.3, 2.1, 0] },
  terrace:   { pos: mix([10, 6.5, 6], [14, 7.5, 8]), target: mix([3.2, 1, 0], [5.5, 1, 0]) },
  floats:    { pos: mix([7.5, 0.6, 8.5], [10, 0.6, 11]), target: [1.7, 0.25, 0] },
  stern:     { pos: mix([-10.5, 2.6, 5.5], [-15, 3, 7]), target: mix([-4.4, 0.8, 0], [-6.5, 0.8, 0]) },
  roof:      { pos: mix([8, 10, 9], [11, 13, 12]), target: [-0.3, 3, 0] },
};
const STERN = -B.more / 2 - 0.013, DOOR = ROOM - 0.013;     // where the door leaves really stand (measured in the model)
const door = (layout, box, at, hinge, more) => ({ layout, box: [X(box[0], DOOR), X(box[1], DOOR), box[2], box[3]], at: [X(at[0], DOOR), at[1]], hinge: [X(hinge[0], DOOR), hinge[1]], ...more });     // Modern 11 door in its new place
const WC = big ? 93.63 : 91.92;                                                              // middle of the wardrobe door
const file = (part) => `models/modern-proline-${n}-${part}.gltf.json`;
const model = {
  id: `modern-proline-${n}`,
  name: `Modern ${n} ProLine`,
  tagline: `${B.size} · inside height 2.18 m · draught 0.40–0.50 m · CE cat. D`,
  basePrice: B.base,
  look: true,   // light volume in assets/look (scripts/look)
  leds: { wall: [2.25, -2.25], edge: 2.46, cabin: [-4.12 - B.more / 2, 3.63 + B.more / 2], ends: [-5.16 - B.more / 2, 5.67 + B.more / 2], bow: [3.93 + B.more / 2, 2.13], top: 3.365, foot: 1.115 },   // strips outside, on when it is dark (src/engine/leds.js)
  glb: `models/modern-proline-${n}.gltf.json`,
  layoutParts: { one: file('layout-one'), two: file('layout-two') },   // rooms, side walls and windows, downloaded when the plan is chosen
  parts: [file('interior'), file('sills'), file('floats')],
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
    { match: '^Farba - Kobaltowy', to: 'INT_Door_Leaf' },
  ],
  transform: { units: 'm', rotateY: 180, ground: -0.135, autoCenter: true },
  entry: { outside: [X(5.8), 2.5, 0.0], inside: [X(3.0), 2.49, 0.05], land: { inside: true, pos: [X(2.7), 2.5, 0.1], target: [X(-1.3), 1.95, -0.3] } },
  // Test drive (src/drive, the fields are explained in modern-proline-10.js)
  drive: {
    boat: `modern-proline-${n}`, lent: 'floating', hull: [X(-5.45, -B.more / 2), X(5.75), 2.45], floats: { rows: [-1.74, 1.74], half: 0.5 }, transom: X(-4.9, -B.more / 2), top: 3.4, pull: big ? 0.21 : 0.22,
    engines: ['CFG_Drive_Outboard'],
    show: { out: 'CFG_Console_Out', inside: 'CFG_Console_In', lent: ['CFG_Drive_Outboard', 'CFG_Console'], hide: ['CFG_Deck_Infill'] },
    walk: {
      floor: 1.07, cabin: [X(-4.1, -B.more / 2), X(3.36)], front: [X(3.36), 0], stern: [X(-3.5, -B.more / 2), 0.3],
      doors: [
        door('one', [-0.882, -0.262, 0.268, 0.45], [-0.57, 0.33], [-0.869, 0.38], { open: -1.5, slide: 0.55 }),            // bathroom
        door('one', [-1.137, -0.955, -0.5, 0.112], [-1.08, -0.19], [-1.068, 0.083], { open: 1.5 }),                        // bedroom
        door('two', [-0.795, -0.357, 0.24, 0.727], [-0.6, 0.47], [-0.757, 0.724], { open: -2.25, slide: -0.5, slideZ: 0.56, gone: true }),   // bathroom
        door('two', [-1.648, -1.18, -0.675, -0.212], [-1.41, -0.45], [-1.214, -0.667], { open: -1.85 }),                   // bedroom, port
        door('two', [-1.7925, -1.615, 0.028, 0.6295], [-1.74, 0.33], [-1.728, 0.608], { open: 1.5 }),                      // bedroom, starboard
        ...['one', 'two'].flatMap((l) => [
          door(l, [-0.938, -0.325, -0.83, -0.65], [-0.63, -0.77], [-0.91, -0.76], { open: 1.5 }),                          // technical room
          { layout: l, box: [X(-4.19, STERN), X(-4.008, STERN), -0.042, 0.565], at: [X(-4.1, STERN), 0.26], hinge: [X(-4.118, STERN), -0.035], open: -1.5 },     // stern deck
        ]),
        { layout: 'one', box: [MIDDLE - WC - 0.31, MIDDLE - WC + 0.31, 0.71, 0.89], at: [MIDDLE - WC, 0.77], hinge: [MIDDLE - WC + (big ? 0.295 : -0.295), 0.82], open: big ? 2.6 : -2.6 },      // wardrobe
      ],
    },
  },
  cameras: {
    exterior: { label: 'Exterior', pos: mix([11, 5.2, 11], [17, 7, 18]), target: [0, 1.95, 0] },
    side:     { label: 'Side',     pos: mix([0, 2.6, 15], [0, 2.6, 20]), target: [0, 1.95, 0] },
    bow:      { label: 'Bow',      pos: mix([12, 3.5, -4], [16, 4, -5]), target: mix([0.5, 1.9, 0], [1, 1.7, 0]) },
    top:      { label: 'Top',      pos: mix([0.01, 19, 0.01], [0.01, 25, 0.01]), target: [0, 0, 0] },
    living:   { label: 'Living',   ...PLAN.one.living, view: see('living') },
    kitchen:  { label: 'Kitchen',  ...PLAN.one.kitchen, view: see('kitchen') },
    bathroom: { label: 'Bathroom', ...PLAN.one.bathroom, view: see('bathroom') },
    bedroom:  { label: 'Bedroom',  ...PLAN.one.bedroom, view: see('bedroom') },
    bedroom2: { label: 'Bedroom 2', ...PLAN.two.bedroom2, when: (cfg) => lay(cfg) === 'two' },
    wardrobe: { label: 'Wardrobe', ...PLAN.one.wardrobe, when: (cfg) => lay(cfg) === 'one' },
  },
  hiddenFaces: [{ remove: 'MAT_Hull_Paint', under: 'MAT_Frame' }],
  fixedMaterials: [
    ...m10.fixedMaterials,                 // same interior finishes + black steel roof slats
    { match: '^MAT_Grass_Panel', color: '#ffffff', roughness: 1, metalness: 0, textures: TEX.grass },
  ],
  groups: [
    /* ---------------- Layout (shown in both steps): the two plans of the order form, the extra room is part of the price, code 21 ---------------- */
    {
      id: 'layout', title: 'Layout', type: 'variant',
      camera: (cfg, { inside } = {}) => (inside ? { one: 'bedroom', two: 'bedroom2' }[lay(cfg)] : null),
      desc: 'Choose 1 of 2 floor plans. The kitchen, bathroom, windows and views follow the plan.',
      options: [
        { id: 'one', name: '1 · One bedroom and wardrobe', namePl: 'Układ 1: jedna sypialnia i garderoba', price: 0, plan: `assets/layouts/m${n}-1.webp`, show: ['CFG_Layout_1'], desc: B.one },
        { id: 'two', code: '21', legacy: 'living:bedroom', name: '2 · Two bedrooms', namePl: 'Układ 2: dwie sypialnie (dodatkowa sypialnia)', price: 2750, plan: `assets/layouts/m${n}-2.webp`, show: ['CFG_Layout_2'],
          desc: 'The additional bedroom is included in this price. Two bedrooms with 140 × 200 beds, bathroom with a 120 × 80 shower, technical room, kitchen.' },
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
      desc: `Catamaran, galvanised steel float construction, ${B.floats} × 1.2 m polyethylene floats per side.`,
      options: [
        { id: 'pe', name: 'Polyethylene', price: 0, color: '#202124', roughness: 0.72, metalness: 0, ...NONE },
        { ...m10.groups.find((g) => g.id === 'floats').options.find((o) => o.id === 'alu') },
      ],
    },
    {
      id: 'heating', title: 'Heating', type: 'variant',
      desc: 'Wall radiators with WiFi control and a bathroom ladder heater. One to choose.',
      options: [
        { id: 'ac',       name: 'Air-condition', price: 0, show: ['CFG_AC_Living'], camera: see('ac') },
        { id: 'diesel',   name: 'Diesel',        price: 0 },
        { id: 'electric', name: 'Electric',      price: 0 },
      ],
    },
    {
      id: 'ceiling', title: 'Ceiling', type: 'material', target: 'MAT_Ceiling', camera: see('ceiling'),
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
    catalogGroup(CAT, 'skirt', { target: 'MAT_Skirting', camera: see('skirt'), siteModel: SITE, roughness: 0.5, items: {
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
    catalogGroup(CAT, 'sink', { type: 'variant', camera: see('sink'), siteModel: SITE, items: { 'boholmen-4730': { show: ['CFG_Sink_Boholmen'] }, 'fyndig-4640': { show: ['CFG_Sink_Fyndig'] }, 'langudden-4646': { show: ['CFG_Sink_Langudden'] },
      'chichi-laveo-granit': { show: ['CFG_Sink_Chichi'] }, 'zorba-zqz-2513-granit': { show: ['CFG_Sink_Zorba2513'] }, 'zorba-zqz-g11a-granit': { show: ['CFG_Sink_ZorbaG11A'] } } }),
    catalogGroup(CAT, 'ktap', { type: 'variant', camera: see('sink'), siteModel: SITE, items: { 'alpine-bga-063m': { show: ['CFG_Tap_Alpine'] }, 'almaren': { show: ['CFG_Tap_Almaren'] },
      'nemezja-ben-262m': { show: ['CFG_Tap_Nemezja'] }, 'silia-bqs-b730': { show: ['CFG_Tap_Silia'] } } }),
    catalogGroup(CAT, 'fridge', { type: 'variant', display: 'list', camera: 'kitchen', siteModel: SITE, items: { 'duza-lodowka-z-zamrazarka': { hide: ['CFG_Bar'] } } })      /* the tall fridge takes the place of the bar */,
    catalogGroup(CAT, 'bar', { type: 'variant', camera: (cfg) => (cfg.selectedOptions('helm')[0]?.id === 'inside' ? LAMP_IN : see('lamp')(cfg)), siteModel: SITE, items: {
      'solin-gold-black': { show: ['CFG_Lamp_Solin'] }, 'markslojd': { show: ['CFG_Lamp_Markslojd'] },
      'czarne-reflektory-3': { show: ['CFG_Lamp_SpotsBlack'] }, 'biae-reflektory-3': { show: ['CFG_Lamp_SpotsWhite'] } } }),
    catalogGroup(CAT, 'bathwall', { target: 'MAT_Bath_Wall', roughness: 0.3, camera: see('bath'), siteModel: SITE }),
    catalogGroup(CAT, 'mbath', { id: 'bathset', type: 'material', target: 'MAT_Bath_Fitting', camera: see('bath'), siteModel: SITE,
      desc: 'Lugano Slim and Rea taps, shower enclosure and column in one finish. Black steel vanity 50 × 50 with the La Mare logo as standard.',
      skip: ['szafka-stalowa-czarna-5050-z-logo-la-mare'], items: {
      'zestaw-czarny-lugano-slim-rea-kabina-i-kolumna': { color: '#161618', roughness: 0.35, metalness: 0.7 },
      'zestaw-zoty-lugano-slim-rea-kabina-i-kolumna': { color: '#c9a15a', roughness: 0.25, metalness: 1 } } }),
    catalogGroup(CAT, 'toilet', { type: 'variant', display: 'list', camera: see('wc'), siteModel: SITE }),
    catalogGroup(CAT, 'ladder', { type: 'variant', display: 'list', camera: see('bath'), siteModel: SITE }),
    catalogGroup(CAT, 'doors', { type: 'variant', display: 'list', camera: see('door'), siteModel: SITE }),
    catalogGroup(CAT, 'sockets', { target: 'MAT_Socket', camera: see('sockets'), siteModel: SITE, items: {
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
        { id: 'terrace', name: 'Outside', price: 0, camera: HELM, show: ['CFG_Console_Out'] },
        { id: 'inside',  name: 'Inside', price: 0, camera: see('helm'), show: ['CFG_Console_In'], hide: ['CFG_Dining'],   // the dining table makes room, its lamps go to the coffee table
          move: ['Solin', 'Markslojd', 'SpotsBlack', 'SpotsWhite'].map((n) => ({ name: `CFG_Lamp_${n}`, by: [-0.34, 0, 1.66] })) },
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
        { id: 'none',     name: 'No roof terrace', price: 0, show: ['CFG_Roof_Closed', 'CFG_Roof_Sheet_Hatch'] },
        { id: 'stairs', code: '16',   name: `Roof terrace ${B.roof} × 4.5 m · folding 304 rails, comfortable stairs`, price: 14000, schematic: true, show: ['CFG_Roof_Terrace'], hide: ['CFG_Solar_X'] },
        { id: 'straight', code: '17', name: `Roof terrace ${B.roofLong} × 4.5 m · folding 304 rails, straight stairs from the front`, price: 14000, schematic: true, show: ['CFG_Roof_Terrace'], hide: ['CFG_Solar_B', 'CFG_Solar_X'] },
      ],
    },
    {
      id: 'roofcover', title: 'Roof terrace surface', type: 'material', target: 'MAT_Roof_Terrace', camera: VIEW.roof,
      desc: 'Floor inside the roof-terrace railings. Standard: light-grey roofing membrane; artificial grass needs a roof terrace.',
      options: [
        { id: 'standard', name: 'Roofing membrane · light grey', price: 0, color: '#c7c9ca', roughness: 0.75, metalness: 0, ...NONE },
        { id: 'vinyl', code: '19',    name: `Marine vinyl flooring · brown (${B.roof} × 4.5 m)`, price: 4900, color: '#6b4a32', roughness: 0.6, metalness: 0, ...NONE, requires: [TERRACE] },
        { id: 'grass', code: '20',    name: `Artificial grass (${B.roof} × 4.5 m)`, price: 2900, color: '#ffffff', roughness: 1, metalness: 0, textures: TEX.grass, requires: [TERRACE] },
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
        { id: 'solar10', code: B.solar, name: 'Solar Package Victron 10 kWh (static)', price: 13100, camera: VIEW.roof, show: ['CFG_Solar_A', 'CFG_Solar_B'], when: 'package:static', requires: ['package:static'], note: 'Static houseboats',
          desc: 'Solar ≥2400 W, Victron 5 kW 48 V inverter, 10 kWh storage, screen, meter, navigation lamps.' },
        { id: 'land', code: '2', name: 'Added land socket 16 A 230 V or 32 A 380 V', price: 550 },
        { id: 'posts', code: '30', name: '2 sockets on front corner posts', price: 400 },
      ],
    },
    {
      id: 'living', title: 'Interior & comfort', type: 'extras', camera: 'living',
      options: [
        { id: 'walls', code: '22',    name: 'Design walls in bedrooms (white lamels / textile / HPL)', price: 1200, show: ['CFG_Design_Wall'], camera: see('night') },
        { id: 'bed', code: '24',      name: 'Bedroom furnishing, double bed, 2 pcs', price: 3000 },
        { id: 'glass3', code: '15',   name: '3-glass windows',                     price: 7000 },
        { id: 'sauna', code: '41',    name: 'Sauna for 2 persons',                 price: 7700 },
      ],
    },
    {
      id: 'climate', title: 'Heating & climate', type: 'extras', camera: 'living',
      options: [
        { id: 'oil', code: '14',    name: 'Electric oil wall heaters PURMO, 3 pcs (30% less energy)', price: 1500, show: ['CFG_Oil_Heaters'], camera: see('oil') },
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
        { id: 'night', code: '27',    name: 'Sleeping lights in bedroom, 2 pcs',       price: 400, show: ['CFG_Night_Lights'], camera: see('night'), excludes: ['media:nightusb'] },
        { id: 'nightusb', code: '28', name: 'Sleeping lights with USB in bedroom, 4 pcs', price: 1100, show: ['CFG_Night_Lights'], camera: see('night'), excludes: ['media:night'] },
        { id: 'dimmer', code: '29',   name: 'Dimmer for living-room LED lights',       price: 350 },
        { id: 'radio', code: '31',    name: 'Radio with 2 speakers',                   price: 800 },
        { id: 'tvdvbt', code: '32',   name: 'TV socket + DVB-T antenna (coax)',        price: 250 },
        { id: 'tveth', code: '33',    name: 'TV socket, Ethernet CAT-6',               price: 100 },
        { id: 'tv', code: '34',       name: 'Smart TV 50″ with wall mount',            price: 1600, show: ['CFG_TV'], camera: see('tv') },
      ],
    },
    {
      id: 'shade', title: 'Curtains, blinds & nets', type: 'extras',
      options: [
        { id: 'curtains', code: '35', name: 'Curtains for all windows and doors, grey', price: 2000, show: ['CFG_Curtains_Bow', 'CFG_Curtains_Side'], camera: see('curtains') },
        { id: 'curtfront', code: '36',name: 'Curtain for front doors, grey',   price: 800, show: ['CFG_Curtains_Bow'], camera: see('curtains') },
        { id: 'plisse', code: '37',   name: 'Plissés for side windows, windows and back door', price: 2000, show: ['CFG_Plisse'], camera: see('curtains') },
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
windowCoverings(model, CAT, { siteModel: SITE, camera: see('curtains'), venCamera: see('venetian') });
orderByRoom(model);

// Base price and option prices from the website's price list (by order-form code)
completeExtras(model, PRICES.models[SITE]);   // the rest of the additional-equipment sheet
Object.assign(model.groups.find((g) => g.id === 'energy').options.find((o) => o.id === 'panels'), { show: ['CFG_Solar_X'], camera: VIEW.roof, when: 'roofterrace:none', move: [{ name: 'CFG_Solar_X', by: [1.15, 0, 0], when: 'package:floating' }] });   // next to the other panels
// Kitchen bar: an extra; the tall fridge stands in its place
Object.assign(model.groups.find((g) => g.id === 'kitchen').options.find((o) => o.id === 'barcounter'), { show: ['CFG_Bar'], camera: see('kitchen'), when: '!fridge:duza-lodowka-z-zamrazarka' });
applySitePrices(model, PRICES.models[SITE]);

// The layout is the first choice, in both steps
model.groups.sort((a, b) => (b.id === 'layout') - (a.id === 'layout'));

return withFittings(model);
}
