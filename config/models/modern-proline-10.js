/* =========================================================================
   Modern 10 ProLine — from the order form "New Formular orders 2026.10.1.xlsx"
     • sheet "Modern 10 ProLine"       → standard choices + optional items 1a–44
     • sheet "Additional equipment"    → column "Modern 9/10" (items marked "–" are
                                         not available for this size and left out)
   All prices EUR net, version 2026.10.
   3D link: the model (Archicad → scripts/prepare_model.py) exposes
     MAT_Frame, MAT_Cabin_Cladding (elevation), MAT_Deck (terrace), MAT_Hull_Paint
     (floats), MAT_Roof_Cover, CFG_Drive_Outboard, CFG_Roof_Terrace.
   Everything else changes the price and the order summary only.
   ========================================================================= */

import { withFittings } from '../fittings.js';
import { herringbone } from '../extras-lamare.js';
import CAT from '../catalog-lamare.js';
import PRICES from '../prices-lamare.js';
import { catalogGroup, applySitePrices, orderByRoom, windowCoverings } from '../catalog-helpers.js';

const NONE = { map: 'none' };
const SITE = 'modern-10-proline';
// A catalogue group with a standard (non-catalogue) choice put first, which is the default
const withFirst = (first, g) => ({ ...g, options: [first, ...g.options] });          // this model's id on lamare.pl (prices, catalogue)
/* CC0 PBR textures (Poly Haven, see assets/CREDITS.md). size = metres per tile;
   floors use rotation 90 so the boards run along the boat. */
const T = 'assets/textures/';
const TEX = {
  // Wooden elevation: brightened honey-oak version of synthetic_wood (scripts/brighten_texture.py)
  woodBoards: { color: T + 'synthetic_wood_light_color.jpg', normal: T + 'synthetic_wood_normal.jpg', rough: T + 'synthetic_wood_rough.jpg', size: 1.4 },
  // Terrace decking from the client's photos (scripts/make_deck_tex.py). rotation 0 = boards run
  // across the boat, parallel to the cabin front, like the reference render. ~14 cm continuous planks (no butt joints).
  deckBoards: { color: T + 'deck_light_color.jpg', normal: T + 'deck_light_normal.webp', rough: T + 'deck_light_rough.jpg', size: 2.24, rotation: 0, normalScale: 0.8 },
  deckGrey:   { color: T + 'deck_grey_color.jpg', normal: T + 'deck_light_normal.webp', rough: T + 'deck_light_rough.jpg', size: 2.24, rotation: 0, normalScale: 0.8 },
  deckNatural:{ color: T + 'deck_knotty_color.jpg', normal: T + 'deck_knotty_normal.webp', rough: T + 'deck_knotty_rough.jpg', size: 2.1, rotation: 0, normalScale: 0.8 },
  // Horizontal facade siding: smooth 25 cm boards with a dark shadow groove (scripts/make_siding_tex.py);
  // the colour map is near white, so the option colour tints it
  siding:     { color: T + 'siding_color.jpg', normal: T + 'siding_normal.webp', rough: T + 'siding_rough.jpg', size: 2.0, rotation: 90, normalScale: 1.2 },
  aluPlate:   { normal: T + 'blue_metal_plate_normal.jpg', rough: T + 'blue_metal_plate_rough.jpg', size: 2, normalScale: 0.5 },
  grass:      { color: T + 'Grass005_color.jpg', normal: T + 'Grass005_normal.jpg', rough: T + 'Grass005_rough.jpg', size: 1.2 },
  // interior (matches the reference renders)
  oakParquet: { color: T + 'laminate_floor_03_color.jpg', normal: T + 'laminate_floor_03_normal.jpg', rough: T + 'laminate_floor_03_rough.jpg', size: 1.3, rotation: 90 },
  walnut:     { color: T + 'walnut_veneer_02_color.jpg', normal: T + 'walnut_veneer_02_normal.jpg', rough: T + 'walnut_veneer_02_rough.jpg', size: 1.2, rotation: 90, normalScale: 0.6 },
  walnutFloor:{ color: T + 'walnut_veneer_02_color.jpg', normal: T + 'walnut_veneer_02_normal.jpg', rough: T + 'walnut_veneer_02_rough.jpg', size: 1.3, rotation: 90, normalScale: 0.6 },
  oakFront:   { color: T + 'synthetic_wood_light_color.jpg', normal: T + 'synthetic_wood_normal.jpg', rough: T + 'synthetic_wood_rough.jpg', size: 1.2, rotation: 90, normalScale: 0.4 },
  tiles:      { color: T + 'tiles_60x30_color.jpg', size: 0.6 },
  marble:     { color: T + 'marble_01_color.jpg', normal: T + 'marble_01_normal.jpg', rough: T + 'marble_01_rough.jpg', size: 1.6, normalScale: 0.4 },
};
// Close-ups for the kitchen sink / taps and the bar lamp (CAD points converted with tools/cadcam.js)
// CAD point (x, y, z in the Archicad model) -> viewer coordinates
const cad = (p, t) => {
  const w = ([x, y, z]) => [+(88.29 - x).toFixed(2), +(z + 0.97).toFixed(2), +(y - 16.43).toFixed(2)];
  return { inside: true, pos: w(p), target: w(t) };
};
// Steering console: outside on the bow terrace or inside the cabin (option helm)
const HELM = { out: { pos: [9.2, 3.0, -3.6], target: [4.4, 1.6, -1.1] }, in: { inside: true, pos: [1.4, 2.5, -0.2], target: [2.75, 1.65, -1.15] } };
const helmCam = (cfg) => (cfg.selectedOptions('helm')[0]?.id === 'inside' ? HELM.in : HELM.out);
const KIT = {
  sink: { inside: true, pos: [-0.03, 2.42, -0.43], target: [0.08, 1.87, -1.3] },
  lamp: { inside: true, pos: [0.15, 2.45, -0.1], target: [1.97, 2.85, -0.93] },   // clear of the bathroom wall
  bath: { inside: true, pos: [-0.4, 2.5, 0.5], target: [0.75, 1.95, 0.68] },      // basin, tap and mirror
  wc: cad([88.0, 16.72, 1.65], [87.88, 17.85, 0.5]),     // from the bathroom door: toilet, clear of the shower glass
  ac: cad([85.55, 16.95, 1.45], [87.14, 14.95, 2.15]),    // split unit high on the south living wall
  radiator: { inside: true, pos: [2.69, 2.27, 0.57], target: [1.02, 2.07, 0.87] },   // both radiators sit beside the TV
  oil: cad([86.1, 16.3, 1.25], [87.2, 17.0, 0.4]),
  sockets: cad([86.55, 16.45, 1.15], [87.27, 16.72, 0.7]),
  ceiling: cad([87.4, 16.4, 1.45], [85.9, 16.4, 2.1]),
  skirt: cad([86.2, 16.0, 0.95], [87.27, 16.5, 0.05]),
  curtains: cad([87.0, 16.4, 1.6], [85.4, 15.1, 1.5]),
  venetian: cad([86.5, 16.2, 1.2], [85.95, 18.1, 1.75]),   // the north living-room window, clear of the bar lamps
};
/* Layout: the plan of the order form (scripts/interior/build_layouts.py) or today's two bunk/twin rooms.
   Views that differ are chosen by layout; lay() gives the chosen one. */
const lay = (cfg) => cfg.state.get('layout') ?? 'one';
const by = (o) => (cfg) => o[lay(cfg)] ?? o.two;
const PLAN = {
  living:   { one: cad([88.5, 16.5, 1.6], [85.9, 16.3, 0.95]), two: { inside: true, pos: [1.14, 2.47, -0.18], target: [3.09, 1.82, 0.47] } },
  kitchen:  { one: cad([87.0, 16.75, 1.62], [88.9, 15.4, 1.0]), two: { inside: true, pos: [2.29, 2.52, 0.82],  target: [-0.01, 2.02, -1.33] } },
  bathroom: { one: cad([88.92, 17.06, 1.72], [88.15, 17.9, 0.62]), two: { inside: true, pos: [0.49, 2.62, 0.19], target: [0.35, 1.6, 1.4] } },
  bedroom:  { one: cad([89.25, 16.7, 1.65], [91.1, 15.5, 0.65]) },
  sink:     { one: cad([87.95, 16.15, 1.45], [88.62, 15.78, 0.9]), two: KIT.sink },
  fronts:   { one: cad([87.5, 16.35, 1.3], [88.6, 15.4, 0.75]), two: { inside: true, pos: [0.34, 2.22, 0.02],  target: [-0.06, 1.77, -1.03] } },
  lamp:     { one: cad([85.9, 16.7, 1.45], [87.16, 15.6, 1.75]), two: KIT.lamp },
  bath:     { one: cad([88.75, 17.2, 1.6], [87.95, 17.95, 0.95]), two: KIT.bath },
  wc:       { one: cad([88.35, 17.06, 1.7], [88.68, 17.85, 0.45]), two: KIT.wc },
  ac:       { one: cad([85.6, 16.4, 1.45], [87.46, 17.5, 2.05]), two: KIT.ac },
  tv:       { one: cad([85.6, 16.6, 1.4], [87.46, 17.5, 1.3]), two: { inside: true, pos: [2.69, 2.27, 0.57],  target: [1.02, 2.27, 0.87] } },
  radiator: { one: cad([87.6, 16.35, 1.4], [88.55, 16.9, 0.75]), two: { inside: true, pos: [1.6, 2.65, -0.05], target: [1.12, 1.85, 1.45] } },
  oil:      { one: cad([86.1, 16.3, 1.25], [87.46, 17.05, 0.4]), two: KIT.oil },
  sockets:  { one: cad([87.9, 15.9, 1.4], [88.95, 15.4, 1.1]), two: KIT.sockets },
  skirt:    { one: cad([86.95, 16.5, 1.0], [88.5, 16.95, 0.05]), two: KIT.skirt },
  door:     { one: cad([87.55, 15.95, 1.5], [88.0, 16.95, 1.3]), two: cad([86.55, 15.80, 1.55], [87.82, 16.55, 1.25]) },
  night:    { one: cad([89.4, 16.6, 1.55], [91.55, 15.6, 1.1]), two: { inside: true, pos: [-1.35, 2.5, 0.3], target: [-3.1, 2.45, 0.7] } },
};
const BUNKS = { inside: true, pos: [-1.21, 2.57, -0.01], target: [-2.81, 1.77, 1.12] };       // both bunks; PLAN.night.two looks at the lights
const VIEW = {
  elevation: { pos: [4.5, 2.4, 10.5], target: [-0.3, 2.1, 0] },
  terrace:   { pos: [10, 6.5, 6],     target: [3.2, 1.0, 0] },
  floats:    { pos: [7.5, 0.6, 8.5],  target: [1.5, 0.25, 0] },   // low, along the hull
  stern:     { pos: [-10.5, 2.6, 5.5], target: [-4.4, 0.8, 0] },
  roof:      { pos: [8, 10, 9],       target: [-0.5, 3.0, 0] },
};
const TERRACE = 'roofterrace:ladder|stairs';
// Interior close-ups (inside: true = stand in the room)
const IN = {
  fronts: { inside: true, pos: [0.34, 2.22, 0.02],  target: [-0.06, 1.77, -1.03] },
  door:   cad([86.55, 15.80, 1.55], [87.82, 16.55, 1.25]),   // bathroom door face on, porthole height
  tv:     { inside: true, pos: [2.69, 2.27, 0.57],  target: [1.02, 2.27, 0.87] },
  dining: { inside: true, pos: [1.6, 2.4, 0.6],     target: [2.27, 1.6, -0.93] },
};   // either roof-terrace version

// Dark brown oak fronts (like IKEA SINARP brown; scripts/make_dark_oak_front.py), not in the La Mare catalogue
const withSinarp = (g) => (g.options.push(
    { id: 'sinarp-brown', name: 'Sinarp brown oak veneer', namePl: 'Sinarp brązowy dąb', price: 0, priceLabel: 'Price on request',
      photo: 'assets/catalog/sw/fronts-sinarp-brown.jpg', color: '#ffffff', roughness: 1, metalness: 0,
      textures: { color: T + 'dark_oak_front_color.jpg', normal: T + 'dark_oak_front_normal.jpg', rough: T + 'dark_oak_front_rough.jpg', size: 0.8, rotation: 0, normalScale: 0.6 } },
), g);
const model = {
  id: 'modern-proline-10',
  name: 'Modern 10 ProLine',
  tagline: '10.00 × 4.00 m · house 7.00 × 3.65 m (25.5 m²) · draught 0.40–0.50 m · CE cat. D',
  basePrice: 107900,
  look: true,   // light volume in assets/look (scripts/look)
  leds: { wall: [1.83, -1.82], edge: 2.03, cabin: [-3.57, 3.42], ends: [-4.61, 5.12], bow: [3.38, 1.70], top: 3.365, foot: 1.115 },   // strips outside, on when it is dark (src/engine/leds.js)
  glb: 'models/modern-proline-10.gltf.json',
  // Interior furniture and details, modelled separately (tools: build_m10_interior.py in Blender)
  parts: ['models/modern-proline-10-interior.gltf.json', 'models/modern-proline-10-layouts.gltf.json', 'models/modern-proline-10-wardrobe.gltf.json', 'models/modern-proline-10-facade.gltf.json', 'models/modern-proline-10-sills.gltf.json', 'models/modern-proline-10-emotor.gltf.json', 'models/modern-proline-10-floats.gltf.json'],
  // Baked ambient occlusion per file (scripts/interior/add_uv2.py + bake_ao.py)
  ao: {
    'models/modern-proline-10.gltf.json': 'models/modern-proline-10_ao.jpg',
    'models/modern-proline-10-interior.gltf.json': 'models/modern-proline-10-interior_ao.jpg',
    intensity: 1,
  },
  /* Configurable names for Archicad surfaces (the model file stays as exported) */
  materialAliases: [
    // Terrace edge: the fascia board follows the decking choice, the lower strip stays darker wood
    { match: '^Drewno - Sosna', object: 'Belki', above: -0.245, to: 'MAT_Deck', uvTurn: true },
    { match: '^Drewno - Sosna', object: 'Belki', to: 'INT_Deck_Strip', tint: 0.62 },
    { match: '^Drewno - Mahoń', object: 'Umeblowanie', to: 'MAT_Kitchen_Front' },      // kitchen fronts and carcass
    { match: '^Kamień', object: 'Umeblowanie', to: 'MAT_Worktop' },
    { match: '^Drewno - Orzech poziomo', object: 'Stropy', to: 'MAT_Floor' },
    { match: '^Drewno - Sosna|^Farba - Biel błyszcząca', object: 'Ściany', to: 'INT_Door_Leaf' },   // interior doors
    { match: '^Metal - Żeliwo', object: 'Ściany', to: 'MAT_Door_Handle' },
  ],   // embedded glTF (scripts/pack-web.mjs); the .glb works locally too
  transform: { units: 'm', rotateY: 180, ground: -0.135, autoCenter: true },
  // Walk between the exterior and interior steps through the bow doors (viewer coordinates):
  // outside = on the bow deck in front of the doors, inside = just past them, land = first interior view
  entry: { outside: [5.6, 2.5, 0.0], inside: [2.8, 2.49, 0.05], land: { inside: true, pos: [2.75, 2.55, 0.3], target: [-1.5, 1.9, -1.4] } },
  /* Test drive (src/drive): where the driver's eyes are, the engines and the console to show, the floats (z of the two rows, half width).
     lent: shown for the drive when the boat has no engine yet, boat: the only model it is for (others copy these settings) */
  drive: {
boat: 'modern-proline-10', lent: 'victron',
    /* Metres on the boat, x to the bow, z to starboard. hull: stern, bow, half width; floats: where the rows lie and half their width; transom: the pin the engines turn on;
       top: speed at full throttle (m/s), pull: how hard the engines push (m/s2). Handling follows from these (src/drive/boat.js) */
    hull: [-5, 5.2, 1.95], floats: { rows: [-1.35, 1.35], half: 0.42 }, transom: -4.35, top: 3.2, pull: 0.22, engines: ['CFG_Drive_Outboard', 'CFG_Drive_Electric'],
    /* On foot (src/drive/walk.js): floor height, where the cabin begins and ends, the bow doors, inner doors: box around the leaf [x0, x1, z0, z1], hinge [x, z], how far it swings (rad) */
    walk: {
      floor: 1.07, cabin: [-3.5, 3.15], front: [3.15, 0], stern: [-2.2, 0.3],
      doors: [
        { layout: 'one', box: [-0.03, 0.66, 0.39, 0.67], at: [0.31, 0.52], hinge: [-0.01, 0.52], open: -1.5, slide: -0.6 },        // bathroom
        { layout: 'one', box: [-3.2, -2.53, 0.39, 0.67], at: [-2.87, 0.52], hinge: [-3.19, 0.52], open: 1.5 },                       // technical room
        { layout: 'one', box: [-0.84, -0.58, -0.22, 0.45], at: [-0.71, 0.12], hinge: [-0.71, -0.21], open: -1.35 },                  // bedroom
        { layout: 'one', box: [-3.65, -3.37, -0.21, 0.455], at: [-3.51, 0.12], hinge: [-3.51, 0.45], open: 1.5 },                       // stern deck
        { layout: 'two', box: [0.17, 0.86, 0.05, 0.34], at: [0.51, 0.2], hinge: [0.84, 0.2], open: -1.5, slide: -0.65 },                // bathroom
        { layout: 'two', box: [-1.38, -0.83, -0.93, -0.3], at: [-1.1, -0.6], hinge: [-0.86, -0.9], open: -1.97 },                     // bunk room
        { layout: 'two', box: [-3.65, -3.37, -0.1, 0.565], at: [-3.51, 0.23], hinge: [-3.51, 0.56], open: 1.5 },                        // stern deck
      ],
    },
    show: { out: 'CFG_Console_Out', inside: 'CFG_Console_In', lent: ['CFG_Drive_Outboard', 'CFG_Console'], hide: ['CFG_Deck_Infill'] },
  },
  cameras: {
    exterior: { label: 'Exterior', pos: [11, 5.2, 11], target: [0, 2.0, 0] },
    side:     { label: 'Side',     pos: [0, 2.6, 15],  target: [0, 2.0, 0] },
    bow:      { label: 'Bow',      pos: [12, 3.5, -4], target: [0.5, 1.9, 0] },
    top:      { label: 'Top',      pos: [0.01, 19, 0.01], target: [0, 0, 0] },
    // inside: true → stand in the room and look around in place (wider lens)
    // Boat A is open-plan: glass bow end at x≈3.2, kitchen block mid-north (z≈-1.2), stern rooms at x<-3.8
    living:   { label: 'Living', ...PLAN.living.one, view: by(PLAN.living) },
    kitchen:  { label: 'Kitchen', ...PLAN.kitchen.one, view: by(PLAN.kitchen) },
    bathroom: { label: 'Bathroom', ...PLAN.bathroom.one, view: by(PLAN.bathroom) },
    bedroom:  { label: 'Bedroom', ...PLAN.bedroom.one, when: (cfg) => lay(cfg) === 'one' },
    wardrobe: { label: 'Wardrobe', ...cad([90.1, 17.85, 1.65], [91.6, 17.4, 1.0]), when: (cfg) => lay(cfg) === 'one' },
    bunks:    { label: 'Bunk room', ...BUNKS, when: (cfg) => lay(cfg) === 'two' },
    cabin:    { label: 'Stern cabin', ...cad([91.4, 16.0, 1.65], [89.3, 15.2, 0.7]), when: (cfg) => lay(cfg) === 'two' },
  },
  /* Interior look from the reference renders: light oak parquet, walnut kitchen and
     bunks, white marble worktop, white walls, grey fabric sofa, white tall cabinet. */
  // Float-beam end caps sit flush on the white frame and flicker as a dark square
  hiddenFaces: [{ remove: 'MAT_Hull_Paint', under: 'MAT_Frame' }],
  fixedMaterials: [
    { match: '^MAT_Grass_Panel', color: '#ffffff', roughness: 1, metalness: 0, textures: TEX.grass },
    { match: '^Drewno - Orzech poziomo', color: '#ece2d6', roughness: 0.6, metalness: 0, textures: TEX.oakParquet },
    { match: '^Drewno - (Mahoń|Orzech pionowo)', color: '#dcc6b1', roughness: 0.7, metalness: 0, textures: TEX.walnut },
    { match: '^Kamień', color: '#ffffff', roughness: 0.35, metalness: 0, textures: TEX.marble },
    // interior walls (420-K Ściany): Scandinavian Grey, as the La Mare wallpaper colour
    { match: '^Tynk szlachetny|^Beton|Królewski błękit', color: '#bcb8b2', roughness: 0.92, metalness: 0, map: 'none' },
    { match: '^Tkanina', color: '#8f8a83', roughness: 0.95, metalness: 0, map: 'none' },
    { match: '^Farba - Cynober|^Plastik - Laminat', color: '#e7e5e0', roughness: 0.55, metalness: 0, map: 'none' },
    { match: '^INT_Door_Leaf', map: 'none', color: '#f1f0ec', roughness: 0.45, metalness: 0, map: 'none' },
    // Roof slats over the terraces: solid black powder-coated steel (not perforated)
    { match: '^Metal - Perforowany', color: '#1c1d1f', roughness: 0.5, metalness: 0.6, map: 'none', opaque: true },
    // Roof outside the roof terrace always keeps the grey membrane (grass only inside the railings)
    { match: '^MAT_Roof_Cover', color: '#c7c9ca', roughness: 0.75, metalness: 0, map: 'none' },
  ],
  always: ['CFG_Oven_Door'], never: ['CFG_Oven'],      // no oven on the order form for this boat: a cabinet door in its place
  groups: [
    /* ---------------- Layout (shown in both steps): the extra room is part of the plan's price, code 22 ---------------- */
    {
      id: 'layout', title: 'Layout', type: 'variant',
      camera: (cfg, { inside } = {}) => (inside ? { one: 'bedroom', two: 'bunks' }[lay(cfg)] : null),
      desc: 'Choose 1 of 2 floor plans. The kitchen, bathroom, windows and views follow the plan.',
      options: [
        { id: 'one', name: '1 · One bedroom', namePl: 'Układ 1: jedna sypialnia', price: 0, plan: 'assets/layouts/m10-1.webp', show: ['CFG_Layout_1'],
          desc: 'The plan of the order form: bedroom with a 140 × 200 bed, bathroom, technical room with wardrobe, 120 cm kitchen.' },
        { id: 'two', code: '22', legacy: 'living:bedroom', name: '2 · Two bedrooms', namePl: 'Układ 2: dwie sypialnie (dodatkowa sypialnia)', price: 2750, plan: 'assets/layouts/m10-2.webp', show: ['CFG_Layout_Rooms'],
          desc: 'The additional bedroom is included in this price. Bunk room, stern cabin, bathroom, kitchen in the living room.' },
      ],
    },
    /* ---------------- Standard — choices included in the price ---------------- */
    {
      id: 'railings', title: 'Railings', type: 'material', target: 'MAT_Railing', camera: 'bow',
      options: [
        { id: 'steel',  name: 'Stainless steel 304', price: 0, color: '#d9dbdd', swatch: '#c8cbce', metalness: 1, roughness: 0.22, map: 'none' },
        { id: 'anthra', name: 'Anthracite',          price: 0, color: '#2c2e31', metalness: 0.3, roughness: 0.45, map: 'none' },
      ],
    },
    catalogGroup(CAT, 'mframe', { id: 'frame', target: 'MAT_Frame', camera: 'exterior', siteModel: SITE, roughness: 0.4, metalness: 0.25, items: {
      'anthracite-ral-7016-mat': { color: '#383e42' }, 'black-ral-9005-mat': { color: '#141416' },
      'grey-ral-7024-mat': { color: '#474b4e' }, 'white-ral-9010-mat': { color: '#ecebe7', metalness: 0.2 } } }),
    {
      ...catalogGroup(CAT, 'mpanel', { id: 'elevation', target: 'MAT_Cabin_Cladding', camera: VIEW.elevation, siteModel: SITE, roughness: 0.85, items: {
        'anthracite-ral-7016': { color: '#3d434b', swatch: '#3d434b', textures: TEX.siding, map: undefined },
        'black-ral-9005': { color: '#18191b', swatch: '#18191b', textures: TEX.siding, map: undefined },
        'brown-ral-8019': { color: '#3f3735', swatch: '#3f3735', textures: TEX.siding, map: undefined },
        'white-ral-7024-ultramat-c4': { color: '#e6e5e1', swatch: '#e6e5e1', textures: TEX.siding, map: undefined } } }),
      desc: 'Horizontal siding panels in four colours; wooden elevation as an option.',
    },
    withFirst({ id: 'none', name: 'Without', price: 0, show: [], none: true },
      catalogGroup(CAT, 'maccent', { id: 'design', type: 'variant', camera: VIEW.elevation, siteModel: SITE, items: {
        'zielona-sciana-rosliny': { show: ['CFG_Panel_Grass'] }, 'panel-azurowy-wzor': { show: ['CFG_Panel_White'] } } })),
    catalogGroup(CAT, 'deck', { id: 'terrace', first: 'pcv-vintage-oak', keep: true, older: 'pcv-antracite-dove-grey', skip: ['thermory-thermo-drewno'], target: 'MAT_Deck', camera: VIEW.terrace, siteModel: SITE, items: {
      'pcv-antracite-dove-grey': { price: 0, priceLabel: undefined, color: '#b2b3ae', roughness: 0.6, textures: TEX.deckGrey, map: undefined },
      'pcv-vintage-oak': { price: 0, priceLabel: undefined, color: '#d7b894', roughness: 0.6, textures: TEX.deckBoards, map: undefined } } }),
    {
      id: 'floats', title: 'Floats', type: 'material', target: 'MAT_Hull_Paint', camera: VIEW.floats,
      desc: 'Catamaran, galvanised steel float construction, 8 × 1.2 m floats per side.',
      options: [
        { id: 'pe',  name: 'Polyethylene', price: 0,     color: '#202124', roughness: 0.72, metalness: 0, ...NONE },
        { id: 'alu', code: 't1.12', name: 'Aluminium',    price: 20000, color: '#dfe3e7', swatch: '#c6cacd', photo: 'assets/swatches/brushed-metal.jpg', metalness: 1, roughness: 0.45, textures: TEX.aluPlate },
      ],
    },
    {
      id: 'heating', title: 'Heating', type: 'variant',
      desc: 'Wall radiators with WiFi control and a bathroom ladder heater. One to choose.',
      options: [
        { id: 'ac',       name: 'Air-condition', price: 0, show: ['CFG_AC_Living'], camera: by(PLAN.ac) },
        { id: 'gas',      name: 'Gas',           price: 0 },
        { id: 'electric', name: 'Electric',      price: 0 },
      ],
    },
    /* ---------------- Interior: La Mare catalogue (lamare.pl) ---------------- */
    catalogGroup(CAT, 'floor', { target: 'MAT_Floor', camera: 'living', siteModel: SITE, roughness: 0.55 }),
    catalogGroup(CAT, 'skirt', { target: 'MAT_Skirting', camera: by(PLAN.skirt), siteModel: SITE, roughness: 0.5, items: {
      'gray-103': { color: '#8f8f8d' }, 'brown-oak-104': { color: '#8a6a4c' }, 'black-102': { color: '#1c1c1e' } } }),
    withSinarp(catalogGroup(CAT, 'fronts', { target: 'MAT_Kitchen_Front', camera: by(PLAN.fronts), siteModel: SITE, rotation: 90, items: {
      'voxtorp-white-bez-uchwytow': { color: '#f2f1ee', roughness: 0.15, requires: ['handles:none'] },
      'ringhult-light-white':       { color: '#f1f1ee', roughness: 0.12 },
      'enkoping': { color: '#f0efea', roughness: 0.55, show: ['CFG_Front_Frame'] },
      'voxtorp-grey-bez-uchwytow':  { color: '#55595a', roughness: 0.4, requires: ['handles:none'] },
      'askersund-jesion':           { roughness: 0.6 },
      'nickebo':                    { color: '#3b3d3c', roughness: 0.7 } } })),
    withFirst({ id: 'none', name: 'No handles (handleless Voxtorp fronts)', price: 0, show: ['CFG_Handle_Gola'], none: true },
      catalogGroup(CAT, 'handles', { type: 'variant', camera: by(PLAN.fronts), siteModel: SITE, items: {
      'bagganas-black':  { show: ['CFG_Handle_Bagganas'], materials: [{ target: 'MAT_Handle', color: '#1c1c1e', roughness: 0.45, metalness: 0.5, map: 'none' }] },
      'bagganas-silver': { show: ['CFG_Handle_Bagganas'], materials: [{ target: 'MAT_Handle', color: '#c9ccce', roughness: 0.3, metalness: 1, map: 'none' }] },
      'bagganas-gold':   { show: ['CFG_Handle_Bagganas'], materials: [{ target: 'MAT_Handle', color: '#c19a5b', roughness: 0.3, metalness: 1, map: 'none' }] },
      'hackas':          { show: ['CFG_Handle_Hackas'],   materials: [{ target: 'MAT_Handle', color: '#232325', roughness: 0.4, metalness: 0.6, map: 'none' }] },
      'orrnas-silver':   { show: ['CFG_Handle_Orrnas'],   materials: [{ target: 'MAT_Handle', color: '#c9ccce', roughness: 0.3, metalness: 1, map: 'none' }] },
      'osternas-uchwyt': { show: ['CFG_Handle_Strap'] },
      'osternas-gaka':   { show: ['CFG_Handle_Knob'] } } })),
    catalogGroup(CAT, 'worktop', { target: 'MAT_Worktop', camera: by(PLAN.fronts), siteModel: SITE, roughness: 0.4 }),
    catalogGroup(CAT, 'kwall', { target: 'MAT_Kitchen_Wall', camera: 'kitchen', siteModel: SITE, items: {
      'biaa-pyta': { color: '#f3f3f1', roughness: 0.35 },
      'pyta-ze-stali-nierdzewnej': { color: '#c9ccce', roughness: 0.3, metalness: 1, brushed: true },
      'tapeta-w-kolorze-scandinavian-grey': { color: '#a9aaa7', roughness: 0.9 } } }),
    catalogGroup(CAT, 'hob', { type: 'variant', camera: by(PLAN.fronts), siteModel: SITE, items: {
      'indukcja-valbildad': { show: ['CFG_Hob_Induction'] }, 'lagan-1-pole': { show: ['CFG_Hob_Lagan1'] },
      'lagan-2-pola': { show: ['CFG_Hob_Lagan2'] }, 'gazowa-navy-load-2-palniki': { show: ['CFG_Hob_Gas2'] },
      'indukcja-grundad': { show: ['CFG_Hob_Grundad'] }, 'gazowa-navy-load-3-palniki': { show: ['CFG_Hob_Gas3'] },
      'dynacook-x2-gaz-bez-pomienia': { show: ['CFG_Hob_Gas2'] } } }),
    catalogGroup(CAT, 'sink', { type: 'variant', camera: by(PLAN.sink), siteModel: SITE, items: { 'boholmen-4730': { show: ['CFG_Sink_Boholmen'] }, 'fyndig-4640': { show: ['CFG_Sink_Fyndig'] }, 'langudden-4646': { show: ['CFG_Sink_Langudden'] },
      'chichi-laveo-granit': { show: ['CFG_Sink_Chichi'] }, 'zorba-zqz-2513-granit': { show: ['CFG_Sink_Zorba2513'] }, 'zorba-zqz-g11a-granit': { show: ['CFG_Sink_ZorbaG11A'] } } }),
    catalogGroup(CAT, 'ktap', { type: 'variant', camera: by(PLAN.sink), siteModel: SITE, items: { 'alpine-bga-063m': { show: ['CFG_Tap_Alpine'] }, 'almaren': { show: ['CFG_Tap_Almaren'] },
      'nemezja-ben-262m': { show: ['CFG_Tap_Nemezja'] }, 'silia-bqs-b730': { show: ['CFG_Tap_Silia'] } } }),
    catalogGroup(CAT, 'fridge', { type: 'variant', display: 'list', camera: 'kitchen', siteModel: SITE, items: {
      'maa-lodowka-pod-blatem': { show: [] }, 'duza-lodowka-z-zamrazarka': { show: ['CFG_Fridge_Tall'] } } }),
    catalogGroup(CAT, 'bar', { type: 'variant', camera: by(PLAN.lamp), siteModel: SITE, items: {
      'solin-gold-black': { show: ['CFG_Lamp_Solin'] }, 'markslojd': { show: ['CFG_Lamp_Markslojd'] },
      'czarne-reflektory-3': { show: ['CFG_Lamp_SpotsBlack'] }, 'biae-reflektory-3': { show: ['CFG_Lamp_SpotsWhite'] } } }),
    catalogGroup(CAT, 'bathwall', { target: 'MAT_Bath_Wall', camera: 'bathroom', siteModel: SITE, roughness: 0.3 }),
    catalogGroup(CAT, 'mbath', { id: 'bathset', type: 'material', target: 'MAT_Bath_Fitting', camera: by(PLAN.bath), siteModel: SITE,
      desc: 'Lugano Slim and Rea taps, shower enclosure and column in one finish. Black steel vanity 50 × 50 with the La Mare logo as standard.',
      skip: ['szafka-stalowa-czarna-5050-z-logo-la-mare'], items: {
      'zestaw-czarny-lugano-slim-rea-kabina-i-kolumna': { color: '#161618', roughness: 0.35, metalness: 0.7 },
      'zestaw-zoty-lugano-slim-rea-kabina-i-kolumna': { color: '#c9a15a', roughness: 0.25, metalness: 1 } } }),
    catalogGroup(CAT, 'toilet', { type: 'variant', camera: by(PLAN.wc), siteModel: SITE, items: {
      'toaleta-24v-230v': { show: ['CFG_WC_Electric'] }, 'toaleta-podwieszana': { show: ['CFG_WC_Wall'] },
      'cinderella-standard': { show: ['CFG_WC_Cinderella'] }, 'cinderella-comfort': { show: ['CFG_WC_Cinderella'] } } }),
    catalogGroup(CAT, 'ladder', { type: 'variant', display: 'list', siteModel: SITE }),
    catalogGroup(CAT, 'doors', { type: 'variant', display: 'list', camera: by(PLAN.door), siteModel: SITE, items: {
      'vector-premium-model-e': { show: [] }, 'vector-premium-model-e-z-bulajem': { show: ['CFG_Porthole'] },
      'drzwi-przesuwne-vector-przed-sciana': { show: [] }, 'drzwi-przesuwne-vector-w-scianie': { show: [] } } }),
    catalogGroup(CAT, 'sockets', { target: 'MAT_Socket', camera: by(PLAN.sockets), siteModel: SITE, items: {
      'antracytowe': { color: '#3a3b3e', roughness: 0.4 }, 'biae': { color: '#f2f2f0', roughness: 0.3 } } }),
    withFirst({ id: 'standard', name: 'Standard wall radiator (white)', price: 0, show: ['CFG_Radiator_Std'] },
      catalogGroup(CAT, 'radiator', { type: 'variant', display: 'list', camera: by(PLAN.radiator), siteModel: SITE, items: {
        'antracytowy': { show: ['CFG_Radiator_Design'], code: 't1.8', price: 490, materials: [{ target: 'MAT_Radiator', color: '#3a3b3e', roughness: 0.45, metalness: 0.3, map: 'none' }] },
        'czarny':      { show: ['CFG_Radiator_Design'], code: 't1.8', price: 490, materials: [{ target: 'MAT_Radiator', color: '#161618', roughness: 0.45, metalness: 0.3, map: 'none' }] },
        'biay':        { show: ['CFG_Radiator_Design'], code: 't1.8', price: 490, materials: [{ target: 'MAT_Radiator', color: '#f0f0ee', roughness: 0.4, metalness: 0.1, map: 'none' }] } },
        desc: 'Standard: white wall radiator. Design radiator in the living room as an extra.' })),
    {
      id: 'ceiling', title: 'Ceiling', type: 'material', target: 'MAT_Ceiling', camera: KIT.ceiling,
      desc: 'White matt or glossy as standard; stretch ceiling as an option.',
      options: [
        { id: 'matt',        name: 'Matt white',   price: 0,    color: '#ffffff', roughness: 0.9,  metalness: 0, map: 'none' },
        { id: 'glossy',      name: 'Glossy white', price: 0,    color: '#ffffff', roughness: 0.12, metalness: 0, mirror: 1, map: 'none' },
        { id: 'swhite', code: '24', name: 'Stretch ceiling · white', price: 1700, color: '#ffffff', roughness: 0.2, metalness: 0, map: 'none' },
        { id: 'glossyblack', code: '24', name: 'Stretch ceiling · black', price: 1700, color: '#0e0e11', roughness: 0.05, metalness: 0, mirror: 1, map: 'none' },
        { id: 'mattblack', code: '24', name: 'Stretch ceiling · matt black', price: 1700, color: '#16161a', roughness: 0.85, metalness: 0, map: 'none' },
        { id: 'beige', code: '24', name: 'Stretch ceiling · beige', price: 1700, color: '#e3d6c3', roughness: 0.3, metalness: 0, map: 'none' },
      ],
    },
    /* ---------------- Drive (form items 3 – 5) ---------------- */
    {
      id: 'package', title: 'Drive package', type: 'variant', camera: VIEW.stern,
      options: [
        { id: 'static', name: 'Static houseboat', price: 0, show: ['CFG_Deck_Infill'], desc: 'No engine, for marinas and fixed moorings. The stern deck is closed where the outboard would sit.' },
        { id: 'victron', code: '3', name: 'Victron Floating package · Yamaha 9.9 Hp', price: 26900, show: ['CFG_Drive_Outboard', 'CFG_Solar_A', 'CFG_Console'],
          desc: 'Outboard, 60 Ah starter battery, 70 l fuel tank, wheel; solar ≥1600 W, Victron 5 kW inverter, 5 kWh storage; 3 rear cameras, navigation lamps, horn, 2 × 15 m rope, 304 side railings.' },
        { id: 'electric', code: '5', name: 'Electric Floating package · 15 kW', price: 26900, show: ['CFG_Drive_Electric', 'CFG_Solar_A', 'CFG_Solar_B', 'CFG_Solar_C', 'CFG_Console'],
          desc: '15 kW electric outboard + 72 V 200 Ah LiFePO4; solar ≥3200 W (fewer panels with a roof terrace), Victron 5 kW inverter, 5 kWh storage; 3 rear cameras, navigation lamps, horn, 2 × 15 m rope, 304 side railings.' },
      ],
    },
    {
      id: 'helm', title: 'Steering console position', type: 'variant', camera: helmCam, when: 'package:victron|electric',
      options: [
        // the dining set (and its bar lamp) moves aside when the helm stands inside
        { id: 'terrace', name: 'Outside', price: 0, camera: HELM.out, show: ['CFG_Console_Out', 'CFG_Dining_A', 'CFG_DinA_Solin', 'CFG_DinA_Markslojd', 'CFG_DinA_SpotsBlack', 'CFG_DinA_SpotsWhite'] },
        { id: 'inside',  name: 'Inside', price: 0, camera: HELM.in, show: ['CFG_Console_In', 'CFG_Dining_B', 'CFG_DinB_Solin', 'CFG_DinB_Markslojd', 'CFG_DinB_SpotsBlack', 'CFG_DinB_SpotsWhite'] },
      ],
    },
    {
      id: 'console', title: 'Steering console', type: 'material', target: 'MAT_Console', camera: helmCam, when: 'package:victron|electric',
      desc: 'Aluminium frame design, with a floating package.',
      options: [
        { id: 'grey',  name: 'Grey',  price: 0, color: '#7d8084', roughness: 0.45, metalness: 0.1, map: 'none' },
        { id: 'white', name: 'White', price: 0, color: '#eeeeeb', roughness: 0.4, metalness: 0, map: 'none' },
      ],
    },
    catalogGroup(CAT, 'wheel', { target: 'MAT_Wheel', camera: helmCam, when: 'package:victron|electric', siteModel: SITE, items: {
      'czarne': { color: '#151517', roughness: 0.5 }, 'biae': { color: '#f1f1ef', roughness: 0.45 } } }),

    /* ---------------- Roof (form items 16 – 20) ---------------- */
    {
      id: 'roofterrace', title: 'Roof terrace', type: 'variant', camera: VIEW.roof,
      desc: 'Standard: flat steel sheet in the frame colour above the bow and aft terraces; electric watertight slats above the bow deck as an option.',
      options: [
        { id: 'none',   name: 'No roof terrace', price: 0, show: ['CFG_Roof_Sheet_Hatch'] },
        { id: 'ladder', code: '17', name: 'Roof terrace 3.5 × 3.5 m · folding rails, ladder', price: 7000, schematic: true, show: ['CFG_Roof_Terrace'], hide: ['CFG_Solar_B', 'CFG_Solar_C'], when: '!energy:solar10|panels' },
        { id: 'stairs', code: '18', name: 'Roof terrace 3.5 × 3.5 m · folding rails, comfortable stairs', price: 10000, schematic: true, show: ['CFG_Roof_Terrace'], hide: ['CFG_Solar_B', 'CFG_Solar_C'], when: '!energy:solar10|panels' },
      ],
    },
    {
      id: 'roofcover', title: 'Roof terrace surface', type: 'material', target: 'MAT_Roof_Terrace', camera: VIEW.roof,
      desc: 'Floor inside the roof-terrace railings. Standard: light-grey PVC/TPO roofing membrane; artificial grass needs a roof terrace.',
      options: [
        { id: 'standard', name: 'Roofing membrane · light grey', price: 0, color: '#c7c9ca', roughness: 0.75, metalness: 0, map: 'none' },
        { id: 'vinyl', code: '20',    name: 'Marine vinyl flooring · brown', price: 2800, color: '#6b4a32', roughness: 0.6, metalness: 0, map: 'none', requires: [TERRACE] },
        { id: 'grass', code: '21',    name: 'Artificial grass',           price: 1400, color: '#ffffff', roughness: 1, metalness: 0, textures: TEX.grass, requires: [TERRACE] },
      ],
    },
    {
      id: 'roofx', title: 'Roof extras', type: 'extras', camera: VIEW.roof,
      options: [
        { id: 'slats', code: '19', name: 'Electric watertight roof slats above the bow deck', price: 2500, show: ['CFG_Roof_Slats_Bow'], hide: ['CFG_Roof_Sheet_Bow'] },
        { id: 'roofing', code: 't1.50',   name: 'Roof terrace roofing',              price: 3000, requires: [TERRACE], note: 'Requires a roof terrace' },
        { id: 'steel316r', code: 't1.82', name: 'Steel 316 for roof railings & stairs', price: 0, priceLabel: '+50%', requires: [TERRACE], note: 'Requires a roof terrace' },
        { id: 'strong1', code: 't1.48',   name: 'Stronger roof above the living room', price: 1650, excludes: ['roofx:strong2'] },
        { id: 'strong2', code: 't1.49',   name: 'Stronger roof above the whole house', price: 3100, excludes: ['roofx:strong1'] },
        { id: 'longroof', code: 't1.51',  name: '1 m longer front terrace roof with supports', price: 2400 },
        { id: 'gutter', code: 't1.91',    name: 'Gutter system',                     price: 1000 },
      ],
    },

    /* ---------------- Optional equipment ---------------- */
    {
      id: 'energy', title: 'Energy', type: 'extras',
      options: [
        { id: 'solar5', code: '1a',  name: 'Victron Solar 5 kWh (static)',  price: 10900, camera: VIEW.roof, show: ['CFG_Solar_A'], when: 'package:static', requires: ['package:static'], excludes: ['energy:solar10'],
          desc: 'Solar ≥1600 W, Victron 5 kW 48 V inverter, 5 kWh storage, screen, meter, navigation lamps.', note: 'Static houseboats' },
        { id: 'solar10', code: '1b', name: 'Victron Solar 10 kWh (static)', price: 13100, camera: VIEW.roof, show: ['CFG_Solar_A', 'CFG_Solar_B'], when: ['package:static', 'roofterrace:none'], requires: ['package:static'], excludes: ['energy:solar5'],
          desc: 'Solar ≥2400 W, Victron 5 kW 48 V inverter, 10 kWh storage, screen, meter, navigation lamps.', note: 'Static houseboats' },
        { id: 'land', code: '2',    name: 'Added land socket 16 A 230 V or 32 A 380 V', price: 550 },
        { id: 'panels', code: 't1.38',  name: '2 extra solar panels',      price: 550, camera: VIEW.roof, show: ['CFG_Solar_X'], when: 'roofterrace:none' },
        { id: 'storage', code: 't1.39', name: 'Extra energy storage 5 kWh', price: 1900 },
        { id: 'meter', code: 't1.40',   name: 'Electric meter',            price: 350 },
        { id: 'navbsh', code: 't1.37',  name: 'Navigation lamps with BSH approval', price: 1000 },
      ],
    },
    {
      id: 'boat', title: 'Engine & boat', type: 'extras', camera: VIEW.stern,
      options: [
        { id: 'honda', code: '4',    name: 'Change engine: Honda 20 Hp',   price: 2200, requires: ['package:victron'], excludes: ['boat:mercury', 'boat:hidea'], note: 'Victron Floating package' },
        { id: 'mercury', code: '4',  name: 'Change engine: Mercury 15 Hp', price: 2200, requires: ['package:victron'], excludes: ['boat:honda', 'boat:hidea'], note: 'Victron Floating package' },
        { id: 'hidea', code: '4',    name: 'Change engine: Hidea 30 Hp',   price: 2200, requires: ['package:victron'], excludes: ['boat:honda', 'boat:mercury'], note: 'Victron Floating package' },
        { id: 'thruster', code: '6', name: 'Thruster',                     price: 8140 },
        { id: 'navsys', code: '11',   name: 'Navigation Raymarine AXIOM+ 9″, 3 × CAM300, sonar', price: 5900 },
        { id: 'frame', code: '7',    name: 'Extra frame around engine',    price: 500 },
        { id: 'bench', code: '8',    name: 'Engine enclosure as a bench',     price: 2500 },
        { id: 'bench2', code: 't1.17',   name: 'Additional engine enclosure(s) as a bench', price: 1500 },
        { id: 'opendeck', code: '9', name: 'Engine construction with opening terrace', price: 1400 },
        { id: 'cover', code: 't1.86',    name: 'Steering console cover',       price: 500, when: 'package:victron|electric' },
        { id: 'fuelf', code: 't1.89',    name: 'Fuel filter with water separator', price: 400 },
        { id: 'fuel100', code: 't1.90',  name: 'Fuel tank 100 l',              price: 250 },
        { id: 'box', code: '12',      name: 'Box in float (400 l)',         price: 850 },
        { id: 'trimaran', code: 't1.15', name: 'Trimaran',                     price: 2800 },
        { id: 'joists', code: 't1.11',   name: 'Aluminium joists under the decking', price: 1200 },
        { id: 'woodline', code: '10', name: 'Added wood line around the houseboat', price: 1500 },
        { id: 'siderail', code: 't1.81', name: 'Side railings without floating package', price: 1400, when: 'package:static', requires: ['package:static'], note: 'Static houseboats' },
        { id: 'steel316', code: 't1.83', name: 'Steel 316 for lower railings', price: 1000 },
        { id: 'reg', code: 't1.93',      name: 'Polish registration documents', price: 400 },
      ],
    },
    {
      id: 'living', title: 'Interior & comfort', type: 'extras',
      options: [
        { id: 'bed', code: '25',      name: 'Bedroom furnishing, double bed', price: 1000 },
        { id: 'walls', code: '23',    name: 'Design walls in bedroom (white lamels / textile / HPL)', price: 700, show: ['CFG_Design_Wall'], camera: by(PLAN.night) },
        { id: 'japanese', code: 't1.97', name: 'Japanese design package (wallpapers, carbon panels)', price: 3000 },
        { id: 'herring', code: 't1.98',  name: 'Herringbone flooring',          price: 500 },
        { id: 'door70', code: 't1.85',   name: 'Interior door 70 cm',           price: 450 },
        { id: 'round', code: 't1.43',    name: 'Round stairs',                  price: 2000 },
        { id: 'frontst', code: 't1.44',  name: 'Stairs on front terrace',       price: 850 },
        { id: 'hook', code: 't1.46',     name: 'Outside hook for a hanging chair', price: 600 },
        { id: 'window', code: 't1.52',   name: 'Added side window or round window', price: 1375 },
        { id: 'glass3', code: '16',   name: '3-glass windows',               price: 7000 },
        { id: 'sauna', code: '43',    name: 'Sauna for 2 persons',           price: 7700 },
        { id: 'wheel', code: 't1.94',    name: 'Wheelchair pack (90 cm doors, walk-in shower, handles, basin)', price: 10000 },
      ],
    },
    {
      id: 'climate', title: 'Heating & climate', type: 'extras',
      options: [
        { id: 'ac25', code: 't1.21',    name: 'Air-condition 2.5 kW for living room', price: 3000, requires: ['heating:gas'], note: 'Only with gas heating', show: ['CFG_AC_Living'], camera: by(PLAN.ac) },
        { id: 'canal', code: 't1.22',   name: 'Canal air-condition',           price: 3000 },
        { id: 'pump', code: 't1.23',    name: 'Heat pump Ferroli 3.2 + 100 l warm-water tank', price: 5900 },
        { id: 'acbed', code: 't1.24',   name: 'Added air-condition in bedroom', price: 1920 },
        { id: 'acceil', code: 't1.25',  name: 'Air-condition hidden in ceiling', price: 1920 },
        { id: 'diesel', code: '44',  name: 'Diesel air heating',            price: 1920 },
        { id: 'floor', code: 't1.27',   name: 'Floor heating, water system (electric / diesel)', price: 3900 },
        { id: 'oil', code: '15',     name: 'Electric oil wall heaters PURMO, 2 pcs (30% less energy)', price: 1000, show: ['CFG_Oil_Heaters'], camera: by(PLAN.oil) },
        { id: 'winter', code: '13',  name: 'Winter pack: heat cables in tanks and connections', price: 1000 },
      ],
    },
    {
      id: 'kitchen', title: 'Kitchen & bathroom', type: 'extras',
      desc: 'Standard: 165 cm kitchen, induction cooker (2 plates).',
      options: [
        { id: 'dish', code: '26',     name: 'Dishwasher',                   price: 950 },
        { id: 'quartz', code: 't1.68',   name: 'Sintered quartz worktop, recessed sink, wall plinth', price: 2100 },
        { id: 'micro', code: '27',    name: 'Microwave',                    price: 600, show: ['CFG_Microwave'], camera: 'kitchen' },
        { id: 'filter', code: 't1.62',   name: 'Drinking-water filter (reverse osmosis)', price: 1000 },
        { id: 'boiler80', code: 't1.58', name: 'Boiler 80 l',                  price: 450, excludes: ['kitchen:boiler50'] },
        { id: 'boiler50', code: 't1.59', name: 'Boiler 50 l WiFi',             price: 450, excludes: ['kitchen:boiler80'] },
        { id: 'thermo', code: 't1.60',   name: 'Thermostatic tap',             price: 350 },
        { id: 'shower', code: 't1.78',   name: 'Shower under the terrace',     price: 850 },
        { id: 'sewage', code: 't1.61',   name: 'Sewage treatment plant for 4 people', price: 18000 },
        { id: 'gasbox', code: 't1.87',   name: 'Gas bottle box, laminate anthracite', price: 800 },
        { id: 'gasswitch', code: 't1.80',name: 'Automatic gas-bottle changeover switch', price: 450 },
      ],
    },
    {
      id: 'media', title: 'Lights, media & security', type: 'extras',
      options: [
        { id: 'night', code: '29',    name: 'Sleeping lights in bedroom, 2 pcs', price: 400, excludes: ['media:nightusb'], show: ['CFG_Night_Lights'], camera: by(PLAN.night) },
        { id: 'nightusb', code: '30', name: 'Sleeping lights with USB, 2 pcs',   price: 550, excludes: ['media:night'], show: ['CFG_Night_Lights'], camera: by(PLAN.night) },
        { id: 'dimmer', code: '31',   name: 'Dimmer for living-room LED lights', price: 350 },
        { id: 'posts', code: '32',    name: '2 sockets on front corner posts',   price: 400 },
        { id: 'socket', code: 't1.28',   name: 'Added 230 V socket or TV antenna socket', price: 100 },
        { id: 'outsock', code: 't1.29',  name: 'Outside 230 V socket',              price: 250 },
        { id: 'radio', code: '33',    name: 'Radio with 2 speakers',             price: 800 },
        { id: 'spkinst', code: 't1.79',  name: 'Speakers installation',             price: 300 },
        { id: 'outspk', code: 't1.30',   name: 'Outside speakers, 2 pcs (black)',   price: 600 },
        { id: 'tvdvbt', code: '34',   name: 'TV socket + DVB-T antenna (coax)',  price: 250 },
        { id: 'tveth', code: '35',    name: 'TV socket, Ethernet CAT-6',         price: 100 },
        { id: 'glomex', code: 't1.32',   name: 'TV antenna Glomex',                 price: 350 },
        { id: 'tv', code: '36',       name: 'Smart TV 42″ with wall mount',      price: 1400, show: ['CFG_TV'], camera: by(PLAN.tv) },
        { id: 'tvlift', code: 't1.42',   name: 'Pop-up TV lift + wardrobe (without TV)', price: 2100 },
        { id: 'alarm', code: 't1.31',    name: 'Ajax security alarm (2 sensors, keypad, siren)', price: 1400 },
        { id: 'smoke', code: 't1.33',    name: 'Smoke sensor',                      price: 400 },
        { id: 'cam', code: 't1.34',      name: 'Outside rotating IP WiFi camera, Full HD', price: 400 },
        { id: 'lock', code: 't1.41',     name: 'Electronic smart door lock',        price: 750 },
        { id: 'hotel', code: 't1.35',    name: 'Hotel card switch',                 price: 250 },
      ],
    },
    {
      id: 'shade', title: 'Curtains, blinds & nets', type: 'extras',
      options: [
        { id: 'curtains', code: '37', name: 'Curtains for all windows and doors, grey', price: 1500, show: ['CFG_Curtains_Bow', 'CFG_Curtains_Side'], camera: KIT.curtains },
        { id: 'curtfront', code: '38',name: 'Curtain for front doors, grey',   price: 600, show: ['CFG_Curtains_Bow'], camera: KIT.curtains },
        { id: 'plisse', code: '39',   name: 'Plissés for side windows, windows and back door', price: 2000, show: ['CFG_Plisse'], camera: KIT.curtains },
        { id: 'blindw', code: '40',   name: 'External blinds for side windows, wall switch', price: 2600, excludes: ['shade:blindr'] },
        { id: 'blindr', code: 't1.95',   name: 'External blinds for side windows, remote control', price: 3000, excludes: ['shade:blindw'] },
        { id: 'netdoor', code: '41',  name: 'Mosquito net on front and back doors', price: 2200 },
        { id: 'netwin', code: '42',   name: 'Mosquito nets for windows, 2 pcs', price: 1100 },
      ],
    },
    {
      id: 'service', title: 'Warranty & service', type: 'extras',
      desc: 'Standard: full 2-year warranty for private users; 1 year (second year not full) for charter/rental.',
      options: [
        { id: 'warranty', code: '45', name: 'Full warranty for the second year (charter / rental)', price: 6000 },
        { id: 'logo', code: 't1.88',     name: 'Logo like La Mare × 2',      price: 200 },
        { id: 'material', code: 't1.1', name: 'Out-of-standard material',   price: 450 },
        { id: 'late', code: 't1.2',     name: 'Late change',                price: 600 },
      ],
    },
  ],
};

/* Two-step flow: design the outside first, then step inside.
   Each group belongs to one step; the step switch shows only its groups,
   its camera views (inside: true presets belong to the interior) and flies
   to the step camera. */
/* Interior = live 3D: Archicad shell + furniture from models/modern-proline-10-interior.gltf.json.
   (The D5 360° panoramas in /panoramas are no longer used for this model: with handle,
   front and fabric choices the number of renders would multiply out of reach.) */

model.steps = [
  { id: 'exterior', label: 'Exterior', camera: 'exterior' },
  { id: 'interior', label: 'Interior', camera: 'living' },
];
const INTERIOR = new Set(['floor', 'skirt', 'fronts', 'handles', 'worktop', 'kwall', 'hob', 'sink', 'ktap', 'fridge', 'bar',
  'bathwall', 'bathset', 'toilet', 'ladder', 'doors', 'sockets', 'radiator', 'curtains', 'curtainfabric', 'plissecol', 'venetian',
  'ceiling', 'heating', 'living', 'climate', 'kitchen', 'media', 'shade', 'service']);
for (const g of model.groups) if (g.id !== 'layout') g.step ??= INTERIOR.has(g.id) ? 'interior' : 'exterior';
windowCoverings(model, CAT, { siteModel: SITE, camera: KIT.curtains, venCamera: KIT.venetian });
orderByRoom(model);

// Wooden elevation (order form, not in the catalogue) after the catalogue panel colours
model.groups.find((g) => g.id === 'elevation').options.push({ id: 'wood', code: 't1.6',  name: 'Wooden elevation',      price: 1200, color: '#ffffff', metalness: 0, textures: TEX.woodBoards });

// Base price and option prices from the website's price list (by order-form code)
applySitePrices(model, PRICES.models[SITE]);

// The layout is the first choice, in both steps
model.groups.sort((a, b) => (b.id === 'layout') - (a.id === 'layout'));

herringbone(model);
export default withFittings(model);
