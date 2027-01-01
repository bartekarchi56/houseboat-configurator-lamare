/* =========================================================================
   Modern 9 ProLine — order form sheet "Modern 9 ProLine" (price list 2026.10, EUR net).
   Same equipment logic as Modern 10 (one outboard or one electric outboard); the order codes
   from 13 on are numbered differently, so they are remapped to this sheet below and every
   price is then taken from the website price list (config/prices-lamare.js).
   3D: models/modern-proline-9.gltf.json from the Archicad FBX (scripts/models/prepare_m9.py),
   interior details from scripts/interior/build_m9_interior.py.
   ========================================================================= */
import m10 from './modern-proline-10.js';
import { withFittings } from '../fittings.js';
import { herringbone } from '../extras-lamare.js';
import CAT from '../catalog-lamare.js';
import PRICES from '../prices-lamare.js';
import { applySitePrices } from '../catalog-helpers.js';

const SITE = 'modern-9-proline';
// Modern 10 order code -> Modern 9 order code (same item text on both sheets)
const CODE = {
  13: '14', 14: 't1.57', 15: '16', 16: '17', 17: '18', 18: '19', 19: '20', 20: '21', 21: '22', 22: 't1.3',
  27: '26', 29: '27', 30: '28', 31: '29', 32: '30', 33: '31', 34: '32', 35: '33', 36: '34', 37: '35', 38: '36',
  39: '37', 40: '38', 41: '39', 42: '40', 43: '41', 44: '42', 45: '43',
};
const DROP = new Set(['26', '28']);          // dishwasher: not on the Modern 9 sheet

// CAD point (x, y, z in the Archicad model) -> viewer coordinates
const OX = 165.254, OZ = 16.291, OY = 1.072;      // measured in the viewer (boat auto-centred and grounded)
const w = ([x, y, z]) => [+(OX - x).toFixed(2), +(z + OY).toFixed(2), +(y - OZ).toFixed(2)];
const cad = (p, t) => ({ inside: true, pos: w(p), target: w(t) });

const KIT = {
  sink: cad([164.95, 16.10, 1.45], [164.95, 15.05, 0.85]),
  lamp: cad([163.30, 17.40, 1.45], [163.35, 15.00, 1.55]),
  lampIn: cad([163.9, 15.6, 1.45], [163.35, 17.6, 1.5]),     // helm inside: over the sofa
  bath: cad([165.45, 16.60, 1.55], [165.31, 17.60, 0.95]),
  wc: cad([165.40, 17.40, 1.55], [166.05, 16.70, 0.40]),
  radiator: cad([163.50, 16.40, 1.25], [164.91, 16.60, 0.55]),
  oil: cad([163.60, 16.60, 1.20], [164.91, 17.20, 0.40]),
  sockets: cad([164.20, 16.50, 1.00], [164.91, 16.85, 0.35]),
  ceiling: cad([163.30, 17.50, 1.10], [163.60, 15.00, 2.40]),
  skirt: cad([163.80, 15.80, 0.95], [164.91, 16.40, 0.05]),
  curtains: cad([163.20, 17.30, 1.50], [163.30, 14.70, 1.30]),
  venetian: cad([163.40, 15.85, 1.50], [163.40, 17.90, 1.30]),
  fronts: cad([164.45, 16.75, 1.55], [165.00, 15.10, 0.85]),
  tv: cad([163.20, 16.90, 1.40], [164.91, 17.05, 1.30]),
  door: cad([165.40, 15.30, 1.55], [165.42, 16.36, 1.30]),
  bedroom: cad([167.75, 15.15, 1.60], [166.70, 17.30, 0.90]),
};
const HELM = { out: { pos: w([156.55, 12.75, 2.0]), target: w([161.34, 15.21, 0.6]) }, in: cad([164.64, 16.21, 1.53], [163.29, 15.21, 0.68]) };
const helmCam = (cfg) => (cfg.selectedOptions('helm')[0]?.id === 'inside' ? HELM.in : HELM.out);

// Cameras of the Modern 10 options that point at Modern 10 rooms -> this boat's rooms
const CAM = { 'heating:ac': null, 'climate:ac25': null, 'living:walls': KIT.bedroom, 'media:night': KIT.bedroom, 'media:nightusb': KIT.bedroom,
  'media:tv': KIT.tv, 'curtains:venetian': KIT.venetian, 'climate:oil': KIT.oil, 'kitchen:micro': 'kitchen' };
const GROUP_CAM = { sink: KIT.sink, ktap: KIT.sink, bar: (cfg) => (cfg.selectedOptions('helm')[0]?.id === 'inside' ? KIT.lampIn : KIT.lamp), bathset: KIT.bath, toilet: KIT.wc, radiator: KIT.radiator,
  sockets: KIT.sockets, ceiling: KIT.ceiling, skirt: KIT.skirt, doors: KIT.door, fronts: KIT.fronts, handles: KIT.fronts,
  worktop: KIT.fronts, hob: KIT.fronts, helm: helmCam, console: helmCam, wheel: helmCam,
  curtains: KIT.curtains, curtainfabric: KIT.curtains, plissecol: KIT.curtains, venetian: KIT.venetian };
// Modern 10 parts that this boat does not have (dining sets, tall fridge, split AC, separate WC models)
const NOT_HERE = /^CFG_(Dining_|DinA_|DinB_|Fridge_Tall|AC_Living|WC_|Microwave)/;

// deep copy that keeps functions (camera pickers) as they are
const copy = (v) => (Array.isArray(v) ? v.map(copy) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copy(x)])) : v);
// The order form has no floor plan for Modern 9: one layout, the rooms of the Archicad model (picture: scripts/interior/plan-picture.js);
// the additional bedroom stays an extra. Id 'only' is the key of this boat's rooms in config/fittings.js.
const groups = [{
  id: 'layout', title: 'Layout', type: 'variant',
  camera: (cfg, { inside } = {}) => (inside ? 'bedroom' : null),
  desc: 'This boat has one floor plan.',
  options: [{ id: 'only', name: 'One bedroom', namePl: 'Jedna sypialnia', price: 0, plan: 'assets/layouts/m9-1.webp', show: [],
    desc: 'Bedroom with a double bed and wardrobe, bathroom with shower, living room with sofa and a 180 cm kitchen.' }],
}, ...copy(m10.groups.filter((g) => g.id !== 'layout'))];
groups.find((g) => g.id === 'living').options.unshift({ id: 'bedroom', code: 't1.3', name: 'Additional bedroom', price: 2750 });
for (const g of groups) {
  if (GROUP_CAM[g.id]) g.camera = GROUP_CAM[g.id];
  g.options = g.options.filter((o) => !DROP.has(String(o.code)));
  for (const o of g.options) {
    if (o.code !== undefined && CODE[o.code]) o.code = CODE[o.code];
    if (o.show) o.show = o.show.filter((n) => !NOT_HERE.test(n));
    const key = `${g.id}:${o.id}`;
    if (key in CAM) { if (CAM[key]) o.camera = CAM[key]; else delete o.camera; }
    else if (o.camera?.inside) o.camera = GROUP_CAM[g.id] ?? KIT.curtains;
    // catalogue prices for this model
    if (o.catalog) {
      const [gid, namePl] = o.catalog.split(':');
      const it = CAT.groups[gid]?.items.find((x) => x.namePl === namePl);
      if (it?.prices) o.price = it.prices[SITE] ?? 0;
    }
  }
}
const byId = (id) => groups.find((g) => g.id === id);
// helm: Modern 10 shows its dining set with the console position; here only the console moves
byId('helm').options = [
  { id: 'terrace', name: 'Outside', price: 0, camera: HELM.out, show: ['CFG_Console_Out'] },
  { id: 'inside', name: 'Inside', price: 0, camera: HELM.in, show: ['CFG_Console_In'],   // the lamps move over the end of the sofa
    move: ['Solin', 'Markslojd', 'SpotsBlack', 'SpotsWhite'].map((n) => ({ name: `CFG_Lamp_${n}`, by: [0, 0, 2.3] })) },
];
// fridge: under-counter only (no tall fridge in this kitchen)
byId('fridge').options = byId('fridge').options.filter((o) => o.id !== 'duza-lodowka-z-zamrazarka');
// toilet: the Archicad WC stays; the choice changes the order only
for (const o of byId('toilet').options) o.show = [];
// heating: the split unit is part of the Archicad model
for (const o of byId('heating').options) o.show = [];
// insulation upgrade and the larger winter pack are only on the Modern 9 sheet
byId('climate').options.push(
  { id: 'winter2', code: '15', name: 'Winter pack: extra pipe insulation in the walls, heat cables in tanks and connections', price: 1500 },
  { id: 'foam', code: '13', name: 'Walls: thicker insulation foam', price: 3400 },
);
// 2 extra solar panels: the shorter roof is full with 4 columns, the choice changes the order only
byId('energy').options.find((o) => o.id === 'panels').show = [];
// The roof terrace covers the stern half of the roof (2.8 × 3.4 m); the bow half keeps room for solar panels
for (const o of byId('roofterrace').options) { o.name = o.name.replace(' 3.5 × 3.5 m', ' 2.8 × 3.4 m'); delete o.hide; delete o.when; }
{ const e = byId('energy').options.find((o) => o.id === 'solar10'); e.when = 'package:static'; }
// Solar panels sit in the bow-terrace roof; with the roof slats there they move onto the roof
{ const sl = byId('roofx').options.find((o) => o.id === 'slats'); sl.show = [...sl.show, 'CFG_Solar_Up']; sl.hide = [...sl.hide, 'CFG_Solar_Bow']; }
// Roof panels are centred on the bow half of the roof: two rows (CFG_Solar_Up / CFG_Solar_B, same place) or,
// with the electric package, three rows (CFG_Solar_C alone), so the layouts never stack on each other
{ const el = byId('package').options.find((o) => o.id === 'electric');
  el.show = el.show.filter((n) => n !== 'CFG_Solar_B'); el.hide = [...(el.hide ?? []), 'CFG_Solar_Up'];
  const s10 = byId('energy').options.find((o) => o.id === 'solar10'); s10.hide = [...(s10.hide ?? []), 'CFG_Solar_Up']; }
{ const rc = byId('roofcover'); rc.options = rc.options.filter((o) => o.id !== 'vinyl'); }
byId('roofcover').options.splice(1, 0, { id: 'vinyl', code: '21', name: 'Marine vinyl flooring · brown', price: 2000, color: '#6b4a32', roughness: 0.6, metalness: 0, map: 'none',
  requires: ['roofterrace:ladder|stairs'] });
byId('package').options.find((o) => o.id === 'victron').name = 'Victron Floating package · outboard';

const model = {
  ...m10,
  id: 'modern-proline-9',
  name: 'Modern 9 ProLine',
  tagline: '8.80 × 3.75 m · house 5.60 × 3.40 m (19 m²) · inside height 2.18 m · draught 0.40–0.50 m · CE cat. D',
  basePrice: 86750,
  look: true,   // light volume in assets/look (scripts/look)
  leds: { wall: [1.69, -1.68], edge: 1.89, cabin: [-2.93, 2.78], ends: [-3.97, 4.48], bow: [2.73, 1.56], top: 3.365, foot: 1.115 },   // strips outside, on when it is dark (src/engine/leds.js)
  glb: 'models/modern-proline-9.gltf.json',
  parts: ['models/modern-proline-9-interior.gltf.json', 'models/modern-proline-9-sills.gltf.json', 'models/modern-proline-9-emotor.gltf.json', 'models/modern-proline-9-floats.gltf.json'],
  ao: undefined,
  materialAliases: [
    { match: '^Drewno - Sosna', object: 'Belki', above: -0.245, to: 'MAT_Deck', uvTurn: true },
    { match: '^Drewno - Sosna', object: 'Belki', to: 'INT_Deck_Strip', tint: 0.62 },
    { match: '^Drewno - Mahoń', object: 'Umeblowanie', to: 'MAT_Kitchen_Front' },
    { match: '^Kamień', object: 'Umeblowanie', to: 'MAT_Worktop' },
    { match: '^Metal - Aluminium', object: 'Umeblowanie', to: 'MAT_Bath_Fitting' },   // shower enclosure and column follow the bathroom set
    { match: '^Drewno - Orzech poziomo', object: 'Stropy', to: 'MAT_Floor' },
    { match: '^Farba - Biel błyszcząca', object: 'Ściany', to: 'INT_Door_Leaf' },
  ],
  // one leaf, sliding to port: the free opening is its own half, CAD y 16.40 to 17.70
  entry: { outside: w([160.46, 17.05, 1.43]), inside: w([163.26, 17.02, 1.42]), land: cad([163.50, 16.35, 1.43], [167.50, 15.95, 0.88]) },
  // Test drive (src/drive, the fields are explained in modern-proline-10.js)
  drive: {
    boat: 'modern-proline-9', lent: 'victron', hull: [-4.25, 4.6, 1.9], floats: { rows: [-1.18, 1.18], half: 0.52 }, transom: -3.71, top: 3.1, pull: 0.24,
    engines: ['CFG_Drive_Outboard', 'CFG_Drive_Electric'],
    show: { out: 'CFG_Console_Out', inside: 'CFG_Console_In', lent: ['CFG_Drive_Outboard', 'CFG_Console'], hide: ['CFG_Deck_Infill'] },
    walk: {
      floor: 1.07, cabin: [-2.9, 2.51],
      front: [2.51, 0.7],
      stern: [-2.0, -0.8],
      doors: [
        { layout: 'only', box: [-0.53, 0.13, -0.01, 0.178], at: [-0.2, 0.09], hinge: [-0.5, 0.1], open: -1.5, slide: -0.75, gone: true },     // bathroom
        { layout: 'only', box: [-0.9, -0.68, -0.6, -0.14], at: [-0.68, -0.45], hinge: [-0.71, -0.145], open: 1.5, fold: 0.6 },     // bedroom, folding door
        { layout: 'only', box: [-3.02, -2.82, -1.415, -0.845], at: [-2.91, -1.13], hinge: [-2.93, -0.85], open: 1.5 },              // stern deck
      ],
    },
  },
  cameras: {
    ...Object.fromEntries(Object.entries(m10.cameras).filter(([, c]) => !c.inside)),
    living:   { label: 'Living', inside: true, ...cad([164.55, 15.75, 1.55], [162.80, 16.90, 0.95]) },
    kitchen:  { label: 'Kitchen', inside: true, ...cad([164.45, 16.70, 1.55], [165.10, 15.10, 0.95]) },
    bathroom: { label: 'Bathroom', inside: true, ...cad([165.42, 16.55, 1.60], [165.80, 17.50, 0.90]) },
    bedroom:  { label: 'Bedroom', inside: true, ...cad([167.75, 15.15, 1.60], [166.70, 17.20, 0.70]) },
  },
  fixedMaterials: [
    ...m10.fixedMaterials,
    { match: '^Farba - Ciemnoszary', color: '#6f6b66', roughness: 0.95, metalness: 0, map: 'none' },     // sofa fabric
  ],
  always: ['CFG_Oven_Door'], never: ['CFG_Oven'],      // no oven on the order form for this boat: a cabinet door in its place
  groups,
};
model.steps = m10.steps;
applySitePrices(model, PRICES.models[SITE]);

herringbone(model);
export default withFittings(model);
