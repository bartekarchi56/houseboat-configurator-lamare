/* =========================================================================
   Apart L: order form 2026.10, sheet "Apart L 1.1b" (10.80 × 4.25 m, house 7.20 × 3.90 m), in the refreshed look:
   straight house with level boards and round windows, glass front, terrace with soft corners, and a flat roof
   whose front follows the terrace. All prices EUR net, from the website price list by order-form code.
   3D: scripts/models/build_apart_l.py (hull, house, roof), scripts/interior/build_apart_l_interior.py (rooms),
   scripts/interior/make_apart_l.sh; floats and engines are those of other boats (scripts/models/take_part.py).
   One floor plan, so the rooms are in `parts` and there is no layout group.
   ========================================================================= */
import m10 from './modern-proline-10.js';
import { withFittings } from '../fittings.js';
import CAT from '../catalog-lamare.js';
import PRICES from '../prices-lamare.js';
import { completeExtras } from '../extras-lamare.js';
import { catalogGroup, ovenGroup, applySitePrices, orderByRoom, windowCoverings } from '../catalog-helpers.js';

const SITE = 'apart-l';
const withFirst = (first, g) => ({ ...g, options: [first, ...g.options] });
const own = (g) => structuredClone(g);     // a copy, so this model's prices never change Modern 10
const T = 'assets/textures/';
const TEX = {
  deckBoards: { color: T + 'deck_light_color.jpg', normal: T + 'deck_light_normal.webp', rough: T + 'deck_light_rough.jpg', size: 2.24, rotation: 0, normalScale: 0.8 },
  deckGrey:   { color: T + 'deck_grey_color.jpg', normal: T + 'deck_light_normal.webp', rough: T + 'deck_light_rough.jpg', size: 2.24, rotation: 0, normalScale: 0.8 },
  grass:      { color: T + 'Grass005_color.jpg', normal: T + 'Grass005_normal.jpg', rough: T + 'Grass005_rough.jpg', size: 1.2 },
  wood:       { color: T + 'wood_grain_neutral_color.jpg', normal: T + 'walnut_veneer_02_normal.jpg', rough: T + 'walnut_veneer_02_rough.jpg', size: 1.6, rotation: 0, normalScale: 0.5 },
};
const NONE = { map: 'none' };
const TERRACE = 'roofterrace:ladder|stairs|straight', FLOAT = 'package:floating|hybrid|electric';

// Dark brown oak fronts (like IKEA SINARP brown; scripts/make_dark_oak_front.py), not in the La Mare catalogue
const withSinarp = (g) => (g.options.push(
    { id: 'sinarp-brown', name: 'Sinarp brown oak veneer', namePl: 'Sinarp brązowy dąb', price: 0, priceLabel: 'Price on request',
      photo: 'assets/catalog/sw/fronts-sinarp-brown.jpg', color: '#ffffff', roughness: 1, metalness: 0,
      textures: { color: T + 'dark_oak_front_color.jpg', normal: T + 'dark_oak_front_normal.jpg', rough: T + 'dark_oak_front_rough.jpg', size: 0.8, rotation: 0, normalScale: 0.6 } },
), g);

// In the rooms: [x, height over the floor, z] in viewer metres (x to the bow, z to starboard)
const at = (p, t) => { const w = ([x, h, z]) => [x, +(h + 1.07).toFixed(2), z]; return { inside: true, pos: w(p), target: w(t) }; };
const ROOM = {
  living:   at([-1.15, 1.60, 0.45], [2.10, 0.95, -0.35]),
  kitchen:  at([0.75, 1.60, 0.55], [-1.20, 1.00, -1.00]),
  bathroom: at([-0.82, 1.74, 0.98], [-1.95, 0.80, 1.74]),
  shower:   at([-1.00, 1.60, 1.00], [-2.75, 0.90, 1.55]),
  bedroom:  at([-3.85, 1.65, 0.45], [-2.20, 0.70, -1.10]),
  sink:     at([-0.55, 1.50, 0.25], [-1.25, 0.90, -0.55]),
  lamp:     at([-0.55, 1.50, 0.35], [1.15, 1.55, -1.15]),
  lampIn:   at([-0.60, 1.45, -0.55], [1.36, 1.50, 0.47]),
  bath:     at([-1.35, 1.52, 0.98], [-1.05, 0.95, 1.80]),
  sofa:     at([0.35, 1.45, -0.90], [1.50, 0.60, 1.45]),
  ceiling:  at([-1.10, 1.35, 0.55], [1.30, 2.05, -0.10]),
  skirt:    at([0.90, 0.95, 0.10], [-0.25, 0.05, -1.85]),
  sockets:  at([0.70, 1.25, -0.30], [-0.35, 0.60, -1.80]),
  curtains: at([-0.90, 1.55, 0.50], [2.30, 1.35, -0.90]),
  venetian: at([-0.60, 1.50, 0.35], [1.70, 1.35, -1.80]),
  night:    at([-3.40, 1.50, -0.10], [-1.62, 1.00, -1.00]),
  tv:       at([1.35, 1.45, 0.25], [-0.69, 1.25, 1.37]),
  ac:       at([1.55, 1.40, 0.10], [-0.69, 1.85, 1.31]),
  oil:      at([0.75, 1.45, -0.30], [-0.05, 0.50, 1.80]),
};
const HELM = { out: { pos: [7.9, 3.2, -4.0], target: [4.3, 1.6, -1.0] }, in: at([1.52, 1.45, -0.55], [2.55, 0.62, -1.30]) };
const helmCam = (cfg) => (cfg.selectedOptions('helm')[0]?.id === 'inside' ? HELM.in : HELM.out);
const VIEW = {
  elevation: { pos: [2.5, 2.5, 9.5], target: [-0.9, 2.1, 0] },
  terrace:   { pos: [9.0, 5.2, 5.2], target: [3.6, 1.1, 0] },
  floats:    { pos: [7.5, 0.6, 8.5], target: [1.5, 0.25, 0] },
  stern:     { pos: [-9.6, 2.6, 5.2], target: [-4.4, 1.0, 0] },
  roof:      { pos: [7.5, 9.2, 8.2], target: [-0.3, 3, 0] },
  stairs:    { pos: [-10.2, 4.6, -4.6], target: [-4.0, 2.2, -0.4] },
};
/* The edge of the roof, drawn in metres from the middle (as in build_apart_l.py), `inset` further in: the light strip follows it */
const roofLine = (inset) => {
  const half = 2.125, r = 0.95, corner = 4.72, R = r - inset, out = [], n = 10, bow = (x, z) => [+(x + 0.2 * (1 - (z / half) ** 2) * (() => { const t = Math.min(1, Math.max(0, (x - 2.12) / 2.6)); return t * t * (3 - 2 * t); })()).toFixed(3), +z.toFixed(3)];
  out.push([-4.48 + inset, half - inset]); for (let x = 1.9; x < corner - r; x += 0.3) out.push(bow(x, half - inset));
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; out.push(bow(corner - r + R * Math.sin(a), half - r + R * Math.cos(a))); }
  for (let z = 1.0; z > 0.01; z -= 0.2) out.push(bow(corner - inset, z));
  return [...out, bow(corner - inset, 0), ...out.slice().reverse().map(([x, z]) => [x, -z])];
};
// Boards: the gap between them is the same colour in shadow
const boards = (color, gap, more) => ({ color, roughness: 0.62, metalness: 0, map: 'none', ...more, materials: [{ target: 'MAT_Cladding_Groove', color: gap, roughness: 0.9, metalness: 0, map: 'none' }] });
const grain = (color, gap) => boards(color, gap, { map: undefined, textures: TEX.wood });
const metal = (color, gap) => boards(color, gap, { roughness: 0.42, metalness: 0.25 });

const model = {
  id: 'apart-l',
  name: 'Apart L',
  tagline: '10.80 × 4.25 m · house 7.20 × 3.90 m (28.1 m²) · inside height 2.18 m · draught 0.40–0.50 m · CE cat. D',
  basePrice: 112150,             // order form 109 750 + the longer front roof, which every Apart L has here
  baseIncludes: ['t1.51'], baseNote: 'incl. 1 m longer front terrace roof',
  look: true,   // light volume in assets/look (scripts/look)
  // strips outside, on when it is dark (src/engine/leds.js); path: the strip under the roof goes round its curved front
  leds: { wall: [1.952, -1.952], edge: 2.125, cabin: [-4.23, 2.97], ends: [-4.38, 4.70], bow: [3.95, 1.25], top: 3.25, foot: 1.058, path: roofLine(0.085) },
  glb: 'models/apart-l.gltf.json',
  parts: ['models/apart-l-interior.gltf.json', 'models/apart-l-floats.gltf.json', 'models/apart-l-engines.gltf.json', 'models/apart-l-emotor.gltf.json'],
  transform: { units: 'm', rotateY: 180, ground: -0.28, at: [0, 0] },
  entry: { outside: [5.1, 2.5, 0.0], inside: [2.3, 2.5, 0.05], land: { inside: true, pos: [2.0, 2.5, 0.15], target: [-1.6, 1.95, -0.5] } },
  // Test drive (src/drive, the fields are explained in modern-proline-10.js)
  drive: {
    boat: 'apart-l', lent: 'floating', hull: [-5.4, 5.4, 2.125], floats: { rows: [-1.5, 1.5], half: 0.5 }, transom: -4.97, top: 3.5, pull: 0.24,
    engines: ['CFG_Drive_Outboard', 'CFG_Drive_Electric', 'CFG_Drive_Hybrid'],
    show: { out: 'CFG_Console_Out', inside: 'CFG_Console_In', lent: ['CFG_Drive_Outboard', 'CFG_Console'], hide: ['CFG_Deck_Infill'] },
    walk: {
      floor: 1.07, cabin: [-4.15, 2.86], front: [2.86, 0], stern: [-3.5, 0.3],
      doors: [
        { layout: 'one', box: [-1.45, -0.76, 0.70, 0.91], at: [-1.105, 0.80], hinge: [-1.43, 0.80], open: 1.5, slide: -0.62, gone: true },      // bathroom
        { layout: 'one', box: [-4.10, -3.39, 0.70, 0.91], at: [-3.745, 0.80], hinge: [-4.07, 0.80], open: 1.5 },                                 // technical room
        { layout: 'one', box: [-1.64, -1.42, -0.03, 0.67], at: [-1.53, 0.32], hinge: [-1.53, 0.645], open: 1.5 },                                // bedroom
        { layout: 'one', box: [-4.29, -4.16, -0.045, 0.545], at: [-4.2, 0.25], hinge: [-4.2, 0.54], open: -1.5 },                                // stern deck
      ],
    },
  },
  cameras: {
    exterior: { label: 'Exterior', pos: [10.6, 4.6, 10.2], target: [0.2, 1.75, 0] },
    side:     { label: 'Side',     pos: [0, 2.4, 14.5], target: [0, 1.75, 0] },
    bow:      { label: 'Bow',      pos: [11.5, 2.9, -4.4], target: [0.8, 1.7, 0] },
    top:      { label: 'Top',      pos: [0.01, 18, 0.01], target: [0, 0, 0] },
    living:   { label: 'Living',   ...ROOM.living },
    kitchen:  { label: 'Kitchen',  ...ROOM.kitchen },
    bathroom: { label: 'Bathroom', ...ROOM.bathroom },
    bedroom:  { label: 'Bedroom',  ...ROOM.bedroom },
  },
  fixedMaterials: [
    ...m10.fixedMaterials.filter((m) => m.match !== '^MAT_Roof_Cover'),      // same interior finishes
    { match: '^MAT_Roof_Cover', color: '#55595c', roughness: 0.8, metalness: 0, map: 'none' },
    { match: '^MAT_Soffit', color: '#d6a06c', roughness: 0.62, metalness: 0, textures: TEX.wood },
    { match: '^INT_Stair_Tread', color: '#d6a06c', roughness: 0.6, metalness: 0, textures: TEX.wood },
  ],
  groups: [
    /* ---------------- Standard: choices included in the price ---------------- */
    catalogGroup(CAT, 'elev', { id: 'elevation', target: 'MAT_Cabin_Cladding', camera: VIEW.elevation, siteModel: SITE,
      desc: 'Level composite boards as standard; Vinylit, metal or wood as an option.', items: {
      'vox-modern-wood-white': boards('#e9e6dc', '#85837c'), 'vox-modern-wood-claystone': boards('#d5cdbb', '#7a7465'), 'vox-modern-wood-anthracite-fs-302': boards('#404851', '#191d21'),
      'vox-modern-wood-ivory': boards('#f0ebde', '#8a867b'), 'vox-modern-wood-pearl-grey': boards('#d0d2cc', '#77786f'), 'vox-modern-wood-quartz-grey': boards('#7f8487', '#3b3e40'),
      'vox-concrete-oak-fs-304': grain('#989ca6', '#3a3c40'), 'vox-malt-oak-fs-304': grain('#ae9677', '#463b2d'),
      'vinylit-sheffield-concrete-oak-with-shadow': grain('#c3b8b5', '#4b4644'), 'vinylit-turner-malt-oak-with-shadow': grain('#dbaf72', '#57442b'),
      'elewacja-metalowa-anthracite-ral-7016': metal('#383e43', '#15181a'), 'elewacja-metalowa-black-ral-9005': metal('#131315', '#060607'),
      'elewacja-metalowa-brown-ral-8019': metal('#3d3634', '#171413'), 'elewacja-metalowa-white-ral-7024': metal('#f0efeb', '#8b8a86') } }),
    {
      id: 'frame', title: 'Frames and roof edge', titlePl: 'Ramy okien i krawędź dachu', type: 'material', target: 'MAT_Frame', camera: 'exterior',
      desc: 'Window and door frames, roof edge and the edge of the deck in one colour.',
      options: [
        { id: 'black', name: 'Black | RAL 9005', price: 0, color: '#17181a', roughness: 0.42, metalness: 0.25, ...NONE },
        { id: 'anthracite', name: 'Anthracite | RAL 7016', price: 0, color: '#383e42', roughness: 0.42, metalness: 0.25, ...NONE },
      ],
    },
    catalogGroup(CAT, 'portholes', { first: 'czarne', target: 'MAT_Porthole_Rim', camera: VIEW.elevation, siteModel: SITE, roughness: 0.38, metalness: 0.15,
      desc: 'Four round windows, 60 cm.', items: {
      'czarne': { price: 0, priceLabel: undefined, color: '#17181a' }, 'antracytowe': { color: '#383e42' }, 'biae': { color: '#f1f1ef' } } }),
    {
      ...own(m10.groups.find((g) => g.id === 'railings')), camera: 'bow', desc: 'Front and stern deck railings, 4 stainless cleats, deck ladder.',
      options: [
        { id: 'black', name: 'Black', price: 0, color: '#1b1d1f', metalness: 0.3, roughness: 0.4, map: 'none' },
        ...own(m10.groups.find((g) => g.id === 'railings')).options,
      ],
    },
    catalogGroup(CAT, 'deck', { id: 'terrace', first: 'pcv-vintage-oak', keep: true, older: 'pcv-antracite-dove-grey', skip: ['thermory-thermo-drewno'], target: 'MAT_Deck', camera: VIEW.terrace, siteModel: SITE, items: {
      'pcv-antracite-dove-grey': { price: 0, priceLabel: undefined, color: '#b2b3ae', roughness: 0.6, textures: TEX.deckGrey, map: undefined },
      'pcv-vintage-oak': { price: 0, priceLabel: undefined, color: '#d7b894', roughness: 0.6, textures: TEX.deckBoards, map: undefined } } }),
    {
      id: 'floats', title: 'Floats', type: 'material', target: 'MAT_Hull_Paint', camera: VIEW.floats,
      desc: 'Catamaran, galvanised steel float construction, 9 × 1.2 m polyethylene floats per side.',
      options: [
        { id: 'pe', name: 'Polyethylene', price: 0, color: '#202124', roughness: 0.72, metalness: 0, ...NONE },
        { ...m10.groups.find((g) => g.id === 'floats').options.find((o) => o.id === 'alu') },
      ],
    },
    {
      id: 'heating', title: 'Heating', type: 'variant', camera: ROOM.sockets,
      desc: 'Wall radiators and a bathroom ladder heater. One to choose.',
      options: [
        { id: 'gas',      name: 'Gas heater (gas heating)', price: 0 },
        { id: 'ac',       name: 'Air conditioning with heating function', price: 0, show: ['CFG_AC_Living'], camera: ROOM.ac },
        { id: 'electric', name: 'Electric radiators', price: 0 },
      ],
    },
    {
      id: 'ceiling', title: 'Ceiling', type: 'material', target: 'MAT_Ceiling', camera: ROOM.ceiling,
      desc: 'White matt or glossy as standard; stretch ceiling as an option.',
      options: [
        { id: 'matt',   name: 'Matt white',              price: 0,    color: '#ffffff', roughness: 0.9,  metalness: 0, ...NONE },
        { id: 'glossy', name: 'Glossy white',            price: 0,    color: '#ffffff', roughness: 0.12, metalness: 0, mirror: 1, ...NONE },
        { id: 'swhite', code: '28', name: 'Stretch ceiling · white', price: 2300, color: '#ffffff', roughness: 0.2,  metalness: 0, ...NONE },
        { id: 'black',  code: '28', name: 'Stretch ceiling · black', price: 2300, color: '#16161a', roughness: 0.3,  metalness: 0, ...NONE },
        { id: 'beige',  code: '28', name: 'Stretch ceiling · beige', price: 2300, color: '#e3d6c3', roughness: 0.3,  metalness: 0, ...NONE },
      ],
    },
    /* ---------------- Interior: La Mare catalogue (lamare.pl) ---------------- */
    catalogGroup(CAT, 'floor', { target: 'MAT_Floor', camera: 'living', siteModel: SITE, roughness: 0.55 }),
    catalogGroup(CAT, 'skirt', { target: 'MAT_Skirting', camera: ROOM.skirt, siteModel: SITE, roughness: 0.5, items: {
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
    catalogGroup(CAT, 'sink', { type: 'variant', camera: ROOM.sink, siteModel: SITE, items: { 'boholmen-4730': { show: ['CFG_Sink_Boholmen'] }, 'fyndig-4640': { show: ['CFG_Sink_Fyndig'] }, 'langudden-4646': { show: ['CFG_Sink_Langudden'] },
      'chichi-laveo-granit': { show: ['CFG_Sink_Chichi'] }, 'zorba-zqz-2513-granit': { show: ['CFG_Sink_Zorba2513'] }, 'zorba-zqz-g11a-granit': { show: ['CFG_Sink_ZorbaG11A'] } } }),
    catalogGroup(CAT, 'ktap', { type: 'variant', camera: ROOM.sink, siteModel: SITE, items: { 'alpine-bga-063m': { show: ['CFG_Tap_Alpine'] }, 'almaren': { show: ['CFG_Tap_Almaren'] },
      'nemezja-ben-262m': { show: ['CFG_Tap_Nemezja'] }, 'silia-bqs-b730': { show: ['CFG_Tap_Silia'] } } }),
    catalogGroup(CAT, 'bar', { type: 'variant', camera: (cfg) => (cfg.selectedOptions('helm')[0]?.id === 'inside' ? ROOM.lampIn : ROOM.lamp), siteModel: SITE, items: {
      'solin-gold-black': { show: ['CFG_Lamp_Solin'] }, 'markslojd': { show: ['CFG_Lamp_Markslojd'] },
      'czarne-reflektory-3': { show: ['CFG_Lamp_SpotsBlack'] }, 'biae-reflektory-3': { show: ['CFG_Lamp_SpotsWhite'] } } }),
    catalogGroup(CAT, 'bathwall', { target: 'MAT_Bath_Wall', roughness: 0.3, camera: ROOM.bath, siteModel: SITE }),
    catalogGroup(CAT, 'mbath', { id: 'bathset', type: 'material', target: 'MAT_Bath_Fitting', camera: ROOM.bath, siteModel: SITE,
      desc: 'Lugano Slim and Rea taps, shower enclosure and column in one finish. White glossy bathroom cabinet 60 × 32 as standard.',
      skip: ['szafka-stalowa-czarna-5050-z-logo-la-mare'], items: {
      'zestaw-czarny-lugano-slim-rea-kabina-i-kolumna': { color: '#161618', roughness: 0.35, metalness: 0.7 },
      'zestaw-zoty-lugano-slim-rea-kabina-i-kolumna': { color: '#c9a15a', roughness: 0.25, metalness: 1 } } }),
    catalogGroup(CAT, 'fridge', { type: 'variant', display: 'list', camera: 'kitchen', siteModel: SITE, items: { 'duza-lodowka-z-zamrazarka': { hide: ['CFG_Sideboard', 'CFG_TV'] } } }),      // stands where the sideboard is
    catalogGroup(CAT, 'toilet', { type: 'variant', display: 'list', siteModel: SITE }),
    catalogGroup(CAT, 'ladder', { type: 'variant', display: 'list', siteModel: SITE }),
    catalogGroup(CAT, 'doors', { type: 'variant', display: 'list', siteModel: SITE }),
    catalogGroup(CAT, 'sockets', { target: 'MAT_Socket', camera: ROOM.sockets, siteModel: SITE, items: {
      'antracytowe': { color: '#3a3b3e', roughness: 0.4 }, 'biae': { color: '#f2f2f0', roughness: 0.3 } } }),
    withFirst({ id: 'standard', name: 'Standard wall radiator (white)', price: 0 },
      catalogGroup(CAT, 'radiator', { type: 'variant', display: 'list', camera: 'living', siteModel: SITE, items: {
        'antracytowy': { code: 't1.8' }, 'czarny': { code: 't1.8' }, 'biay': { code: 't1.8' } },
        desc: 'Standard: white wall radiator. Design radiator in the living room as an extra.' })),

    /* ---------------- Drive (items 3 to 15) ---------------- */
    {
      id: 'package', title: 'Drive package', type: 'variant', camera: VIEW.stern,
      options: [
        { id: 'static', name: 'Static houseboat', price: 0, show: ['CFG_Deck_Infill'], desc: 'No engine, for marinas and fixed moorings. The stern deck is closed where the outboard would sit.' },
        { id: 'floating', code: '3', name: 'Floating package · 2 × Honda 20 Hp / Hidea 30 Hp', price: 35500, show: ['CFG_Drive_Outboard', 'CFG_Solar_A', 'CFG_Console'],
          desc: '2 outboards, 60 Ah starter battery, 70 l fuel tank, wheel, solar panels, Victron inverter and storage.' },
        { id: 'hybrid', code: '5', name: 'Hybrid Victron Floating package · Hidea 30 Hp + electric 15 kW', price: 35500, show: ['CFG_Drive_Hybrid', 'CFG_Drive_Electric', 'CFG_Solar_A', 'CFG_Console'],
          hide: ['CFG_Drive_Electric_A'],   // a matched pair: the petrol engine beside the electric one
          desc: '1 outboard with 40 Ah starter battery and 70 l tank, 1 electric outboard 15 kW, 72 V 200 Ah LiFePO4 battery.' },
        { id: 'electric', code: '6', name: 'Electric Floating package · 2 × electric 15 kW', price: 39500, show: ['CFG_Drive_Electric', 'CFG_Solar_A', 'CFG_Solar_B', 'CFG_Solar_X', 'CFG_Console'],
          desc: '2 electric outboards 15 kW, 2 × 72 V 200 Ah LiFePO4 batteries, solar ≥3200 W, Victron inverter.' },
      ],
    },
    {
      id: 'helm', title: 'Steering console position', type: 'variant', camera: helmCam, when: FLOAT,
      options: [
        { id: 'terrace', name: 'Outside', price: 0, camera: HELM.out, show: ['CFG_Console_Out'] },
        { id: 'inside',  name: 'Inside', price: 0, camera: HELM.in, show: ['CFG_Console_In'], hide: ['CFG_Dining'],   // the dining table makes room, its lamps go to the coffee table
          move: ['Solin', 'Markslojd', 'SpotsBlack', 'SpotsWhite'].map((n) => ({ name: `CFG_Lamp_${n}`, by: [0.26, 0, 1.57] })) },
      ],
    },
    {
      id: 'console', title: 'Steering console', type: 'material', target: 'MAT_Console', camera: helmCam, when: FLOAT,
      options: [
        { id: 'grey',  name: 'Grey',  price: 0, color: '#7d8084', roughness: 0.45, metalness: 0.1, map: 'none' },
        { id: 'white', name: 'White', price: 0, color: '#eeeeeb', roughness: 0.4, metalness: 0, map: 'none' },
      ],
    },
    catalogGroup(CAT, 'wheel', { target: 'MAT_Wheel', camera: helmCam, when: FLOAT, siteModel: SITE, items: {
      'czarne': { color: '#151517', roughness: 0.5 }, 'biae': { color: '#f1f1ef', roughness: 0.45 } } }),
    {
      id: 'boat', title: 'Engine & boat', type: 'extras', camera: VIEW.stern,
      options: [
        { id: 'engines', code: '4',   name: 'Change engines: 2 × Hidea 50 Hp / Yamaha 30 Hp', price: 4400, requires: ['package:floating'], note: 'Floating package' },
        { id: 'thruster', code: '7',  name: 'Thruster',                     price: 8140 },
        { id: 'frame', code: '10',    name: 'Extra frame around engine',    price: 500 },
        { id: 'bench', code: '11',    name: 'Engine enclosure as a bench',     price: 3000 },
        { id: 'opendeck', code: '12', name: 'Engine construction with opening terrace', price: 1400 },
        { id: 'woodline', code: '13', name: 'Added wood line around the houseboat', price: 1400 },
        { id: 'navsys', code: '14',   name: 'Navigation Raymarine AXIOM+ 9″, 3 × CAM300, sonar', price: 5900 },
        { id: 'box', code: '15',      name: 'Box in float (400 l)',         price: 850 },
        { id: 'tanks', code: '8',     name: 'Water and waste tanks 1000 l each', price: 1000 },
      ],
    },

    /* ---------------- Roof (items 21 to 26) ---------------- */
    {
      id: 'roofterrace', title: 'Roof terrace', type: 'variant', camera: VIEW.stairs,
      desc: 'Folding 304 steel rails. In 3D the stairs stand on the stern deck.',
      options: [
        { id: 'none',     name: 'No roof terrace', price: 0, show: [] },
        { id: 'ladder', code: '21',   name: 'Roof terrace 4 × 4 m · folding 304 rails, straight stairs', price: 7000, schematic: true, show: ['CFG_Roof_Terrace', 'CFG_Stairs_Straight'] },
        { id: 'stairs', code: '23',   name: 'Roof terrace 4 × 4 m · folding 304 rails, comfortable stairs', price: 10500, schematic: true, show: ['CFG_Roof_Terrace', 'CFG_Stairs_Straight'] },
        { id: 'straight', code: '24', name: 'Roof terrace 7 × 4 m · folding 304 rails, straight stairs from the front', price: 11000, schematic: true, show: ['CFG_Roof_Terrace_Long', 'CFG_Stairs_Straight'], hide: ['CFG_Solar_A', 'CFG_Solar_B', 'CFG_Solar_X'],
          desc: 'The roof is full with this terrace: solar panels need another place, agreed with La Mare.' },
      ],
    },
    {
      id: 'roofcover', title: 'Roof terrace surface', type: 'material', target: 'MAT_Roof_Terrace', camera: VIEW.roof,
      desc: 'Floor inside the roof-terrace railings. Standard: light-grey roofing membrane; artificial grass needs a roof terrace.',
      options: [
        { id: 'standard', name: 'Roofing membrane · light grey', price: 0, color: '#c7c9ca', roughness: 0.75, metalness: 0, ...NONE },
        { id: 'vinyl', code: '25',    name: 'Marine vinyl flooring · brown (4 × 4 m)', price: 3000, color: '#6b4a32', roughness: 0.6, metalness: 0, ...NONE, requires: [TERRACE] },
        { id: 'grass', code: '26',    name: 'Artificial grass (4 × 4 m)', price: 1600, color: '#ffffff', roughness: 1, metalness: 0, textures: TEX.grass, requires: [TERRACE] },
      ],
    },
    {
      id: 'roofx', title: 'Roof extras', type: 'extras', camera: VIEW.roof,
      options: [
        { id: 'spiral', code: '22', name: 'Spiral stairs instead of the straight ones', price: 2000, schematic: true, show: ['CFG_Stairs_Spiral'], hide: ['CFG_Stairs_Straight'], camera: VIEW.stairs, requires: ['roofterrace:ladder'], note: 'Roof terrace 4 × 4 m with straight stairs' },
      ],
    },

    /* ---------------- Optional equipment ---------------- */
    {
      id: 'energy', title: 'Energy', type: 'extras',
      options: [
        { id: 'solar5', code: '1a', name: 'Solar Package Victron 5 kWh (static)', price: 10900, camera: VIEW.roof, show: ['CFG_Solar_A'], when: 'package:static', requires: ['package:static'], excludes: ['energy:solar10'], note: 'Static houseboats',
          desc: 'Solar ≥1600 W, Victron 5 kW 48 V inverter, 5 kWh storage.' },
        { id: 'solar10', code: '1b', name: 'Solar Package Victron 10 kWh (static)', price: 13100, camera: VIEW.roof, show: ['CFG_Solar_A', 'CFG_Solar_B'], when: 'package:static', requires: ['package:static'], excludes: ['energy:solar5'], note: 'Static houseboats',
          desc: 'Solar ≥2400 W, Victron 5 kW 48 V inverter, 10 kWh storage.' },
        { id: 'land', code: '2', name: 'Added land socket 16 A 230 V or 32 A 380 V', price: 550 },
        { id: 'loadswitch', code: '35', name: 'Load priority switch, over 16 A', price: 300 },
        { id: 'posts', code: '36', name: '2 sockets on front corner posts', price: 400 },
      ],
    },
    {
      id: 'living', title: 'Interior & comfort', type: 'extras', camera: 'living',
      options: [
        { id: 'bedroom', code: '27',  name: 'Second bedroom', price: 2750, note: 'Not shown in 3D; La Mare draws the plan with you' },
        { id: 'bed', code: '29',      name: 'Bedroom furnishing: double bed, PAX wardrobe 60 cm', price: 2000, camera: 'bedroom' },
        { id: 'glass3', code: '19',   name: '3-glass windows',                     price: 7000 },
        { id: 'slanted', code: '20',  name: 'Slanted side windows, railings and side walls', price: 2500 },
        { id: 'sauna', code: '48',    name: 'Sauna for 2 persons',                 price: 7700 },
      ],
    },
    {
      id: 'climate', title: 'Heating & climate', type: 'extras', camera: 'living',
      options: [
        { id: 'floor', code: '9',   name: 'Floor heating (infrared mat) in living room, bathroom, bedrooms', price: 3500 },
        { id: 'oil', code: '18',    name: 'Electric oil wall heaters PURMO, 2 pcs (30% less energy)', price: 1000, show: ['CFG_Oil_Heaters'], camera: ROOM.oil },
        { id: 'diesel', code: '49', name: 'Diesel air heating',                  price: 2400 },
        { id: 'winter', code: '16', name: 'Winter pack: heat cables in tanks and connections', price: 1000 },
      ],
    },
    {
      id: 'kitchen', title: 'Kitchen', type: 'extras', camera: 'kitchen',
      desc: 'Standard: 165 cm kitchen, induction cooker (2 plates).',
      options: [
        { id: 'micro', code: '30', name: 'Microwave',  price: 700, show: ['CFG_Microwave'], camera: 'kitchen' },
        { id: 'dish', code: '31',  name: 'Dishwasher', price: 950 },
      ],
    },
    {
      id: 'media', title: 'Lights & media', type: 'extras', camera: 'living',
      options: [
        { id: 'night', code: '32',    name: 'Sleeping lights in bedroom, 2 pcs',       price: 400, show: ['CFG_Night_Lights'], camera: ROOM.night, excludes: ['media:nightusb'] },
        { id: 'nightusb', code: '33', name: 'Sleeping lights with USB in bedroom, 2 pcs', price: 550, show: ['CFG_Night_Lights'], camera: ROOM.night, excludes: ['media:night'] },
        { id: 'dimmer', code: '34',   name: 'Dimmer for living-room LED lights',       price: 350 },
        { id: 'radio', code: '37',    name: 'Radio with 2 speakers',                   price: 900 },
        { id: 'tvdvbt', code: '38',   name: 'TV socket + DVB-T antenna (coax)',        price: 250 },
        { id: 'tveth', code: '39',    name: 'TV socket, Ethernet CAT-6',               price: 100 },
        { id: 'tv', code: '40',       name: 'Smart TV 42″ with wall mount',            price: 1400, show: ['CFG_TV'], camera: ROOM.tv, when: '!fridge:duza-lodowka-z-zamrazarka' },      // the tall fridge needs that wall
      ],
    },
    {
      id: 'shade', title: 'Curtains, blinds & nets', type: 'extras',
      options: [
        { id: 'curtains', code: '41', name: 'Curtains for all windows and doors, grey', price: 1500, show: ['CFG_Curtains_Bow', 'CFG_Curtains_Side'], camera: ROOM.curtains },
        { id: 'curtfront', code: '42',name: 'Curtain for front doors, grey',   price: 600, show: ['CFG_Curtains_Bow'], camera: ROOM.curtains },
        { id: 'plisse', code: '43',   name: 'Plissés for side windows, windows and back door', price: 1600, show: ['CFG_Plisse'], camera: ROOM.venetian },
        { id: 'roundblind', code: '44', name: 'Blinds for the round windows, 3 pcs', price: 900 },
        { id: 'blinds', code: 't1.96',   name: 'External blinds for side windows, wall switch', price: 2900 },
        { id: 'netdoor', code: '45',  name: 'Mosquito net on front and back doors', price: 2500 },
        { id: 'netwin', code: '46',   name: 'Mosquito nets for round windows', price: 1100 },
      ],
    },
    {
      id: 'service', title: 'Warranty', type: 'extras',
      desc: 'Standard: full 2-year warranty for private users; 1 year (second year not full) for charter/rental.',
      options: [ { id: 'warranty', code: '50', name: 'Full warranty for the second year (charter / rental)', price: 6000 } ],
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
for (const g of model.groups) g.step ??= INTERIOR.has(g.id) ? 'interior' : 'exterior';
windowCoverings(model, CAT, { siteModel: SITE, camera: ROOM.venetian, venCamera: ROOM.curtains });
orderByRoom(model);

// Base price and option prices from the website's price list (by order-form code). Comfortable stairs (t1.45) are the roof terrace of code 23
model.groups.find((g) => g.id === 'elevation').options.push({ id: 'wood', code: 't1.6', name: 'Wooden elevation', price: 1500, swatch: '#c49a68', ...grain('#cf935a', '#4d3a24') });
completeExtras(model, PRICES.models[SITE], { skip: ['t1.45', 't1.51'] });
const option = (g, id) => model.groups.find((x) => x.id === g).options.find((o) => o.id === id);
Object.assign(option('energy', 'panels'), { show: ['CFG_Solar_X'], camera: VIEW.roof, when: 'roofterrace:none|ladder|stairs' });
applySitePrices(model, PRICES.models[SITE]);

export default withFittings(model);
