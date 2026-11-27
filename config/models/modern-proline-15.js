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

const T = 'assets/textures/';
const TEX = {
  siding:     { normal: T + 'synthetic_wood_normal.jpg', rough: T + 'synthetic_wood_rough.jpg', size: 9.0, rotation: 90, normalScale: 1.8 },
  deckBoards: { color: T + 'deck_light_color.jpg', normal: T + 'deck_light_normal.png', rough: T + 'deck_light_rough.jpg', size: 2.24, rotation: 0, normalScale: 0.8 },
  deckNatural:{ color: T + 'deck_knotty_color.jpg', normal: T + 'deck_knotty_normal.png', rough: T + 'deck_knotty_rough.jpg', size: 2.1, rotation: 0, normalScale: 0.8 },
  grass:      { color: T + 'Grass005_color.jpg', normal: T + 'Grass005_normal.jpg', rough: T + 'Grass005_rough.jpg', size: 1.2 },
};
// Boat is ~15.3 m long (x ≈ −7.6 … 7.6 after centring), 5.7 m wide incl. terraces
const VIEW = {
  elevation: { pos: [6, 2.6, 15],     target: [-0.5, 2.0, 0] },
  terrace:   { pos: [14, 7.5, 8],     target: [5.5, 1.0, 0] },
  floats:    { pos: [7, 1.4, 14],     target: [0, 0.4, 0] },
  stern:     { pos: [-15, 3, 7],      target: [-6.5, 0.8, 0] },
  roof:      { pos: [11, 13, 12],     target: [0, 3.0, 0] },
};
const TERRACE = 'roofterrace:stairs|straight';
const NONE = { map: 'none' };

const model = {
  id: 'modern-proline-15',
  name: 'Modern 15 ProLine',
  tagline: '14.80 × 4.85 m · house 10.86 × 4.02 m (43.6 m²) · inside height 2.18 m · draught 0.40–0.50 m · CE cat. D',
  basePrice: 207750,
  glb: 'models/modern-proline-15.gltf.json',
  scene: 'studio',
  transform: { units: 'm', rotateY: 180, ground: true, autoCenter: true },
  cameras: {
    exterior: { label: 'Exterior', pos: [17, 7, 18], target: [0, 1.8, 0] },
    side:     { label: 'Side',     pos: [0, 2.6, 20],  target: [0, 1.8, 0] },
    bow:      { label: 'Bow',      pos: [16, 4, -5],   target: [1, 1.7, 0] },
    top:      { label: 'Top',      pos: [0.01, 25, 0.01], target: [0, 0, 0] },
  },
  hiddenFaces: [{ remove: 'MAT_Hull_Paint', under: 'MAT_Frame' }],
  fixedMaterials: [
    ...m10.fixedMaterials,                 // same interior finishes + black steel roof slats
    // Roof outside the roof terrace always keeps the grey membrane (grass only inside the railings)
    { match: '^MAT_Roof_Cover', color: '#c7c9ca', roughness: 0.75, metalness: 0, map: 'none' },
  ],
  groups: [
    /* ---------------- Standard — choices included in the price ---------------- */
    // Railings: same choices as Modern 10 (deck and roof-terrace railings change together)
    { ...m10.groups.find((g) => g.id === 'railings'), desc: 'Front & back terrace railings, 6 stainless cleats, deck ladder.' },
    {
      id: 'frame', title: 'Aluminium design frame', type: 'material', target: 'MAT_Frame', camera: 'exterior',
      options: [
        { id: 'white', name: 'White', price: 0, color: '#ecebe7', roughness: 0.4, metalness: 0.2, ...NONE },
        { id: 'black', name: 'Black', price: 0, color: '#18181a', roughness: 0.4, metalness: 0.3, ...NONE },
      ],
    },
    // Elevation: same choices as Modern 10 (anthracite siding panels, or wooden elevation +1200 €)
    { ...m10.groups.find((g) => g.id === 'elevation'), camera: VIEW.elevation },
    {
      id: 'design', title: 'Elevation design element', type: 'variant', camera: VIEW.elevation,
      options: [ { id: 'white', name: 'White', price: 0 }, { id: 'grass', name: 'Grass', price: 0 } ],
    },
    {
      id: 'terrace', title: 'Terrace', type: 'material', target: 'MAT_Deck', camera: VIEW.terrace,
      desc: 'Standard: aluminium joists under the decking.',
      options: [
        { id: 'composite', name: 'Composite',    price: 0, color: '#ffffff', metalness: 0, textures: TEX.deckBoards },
        { id: 'natural',   name: 'Natural wood', price: 0, color: '#ffffff', metalness: 0, textures: TEX.deckNatural },
      ],
    },
    {
      id: 'floats', title: 'Floats', type: 'material', target: 'MAT_Hull_Paint', camera: VIEW.floats,
      desc: 'Catamaran, galvanised steel float construction, 12 × 1.2 m polyethylene floats per side.',
      options: [ { id: 'pe', name: 'Polyethylene', price: 0, color: '#202124', roughness: 0.72, metalness: 0, ...NONE } ],
    },
    {
      id: 'heating', title: 'Heating', type: 'variant',
      desc: 'Wall radiators with WiFi control and a bathroom ladder heater. One to choose.',
      options: [
        { id: 'ac',       name: 'Air-condition', price: 0 },
        { id: 'diesel',   name: 'Diesel',        price: 0 },
        { id: 'electric', name: 'Electric',      price: 0 },
      ],
    },
    {
      id: 'ceiling', title: 'Ceiling', type: 'material', target: 'MAT_Ceiling',
      desc: 'White matt or glossy as standard; stretch ceiling in black or beige as an option.',
      options: [
        { id: 'matt',   name: 'Matt white',               price: 0,    color: '#f3f2ef', roughness: 0.9,  metalness: 0, ...NONE },
        { id: 'glossy', name: 'Glossy white',             price: 0,    color: '#f5f4f1', roughness: 0.06, metalness: 0, ...NONE },
        { id: 'black',  name: 'Stretch ceiling · black',  price: 3900, color: '#16161a', roughness: 0.3,  metalness: 0, ...NONE },
        { id: 'beige',  name: 'Stretch ceiling · beige',  price: 3900, color: '#e3d6c3', roughness: 0.3,  metalness: 0, ...NONE },
      ],
    },
    {
      id: 'bathset', title: 'Bathroom set', type: 'variant',
      desc: 'Bathroom cabinet with sink: black, 50 × 50.',
      options: [ { id: 'black', name: 'Black', price: 0 }, { id: 'gold', name: 'Gold', price: 0 }, { id: 'silver', name: 'Silver', price: 0 } ],
    },
    {
      id: 'portholes', title: 'Porthole rims in inside doors', type: 'variant',
      options: [ { id: 'yes', name: 'Yes', price: 0 }, { id: 'no', name: 'No', price: 0 } ],
    },

    /* ---------------- Drive (items 3 – 8) ---------------- */
    {
      id: 'package', title: 'Drive package', type: 'variant', camera: VIEW.stern,
      options: [
        { id: 'static', name: 'Static houseboat', price: 0, show: [], desc: 'No engine — for marinas and fixed moorings.' },
        { id: 'floating', name: 'Floating package · 2 × Yamaha 30 Hp / Hidea 50 Hp', price: 41500, show: ['CFG_Drive_Outboard'],
          desc: '2 outboards, 60 Ah starter battery, 70 l fuel tank, wheel; solar ≥1600 W, Victron 5 kW 48 V inverter, 10 kWh storage, screen; 3 rear cameras, navigation lamps, horn, 2 × 15 m rope, 304 side railings.' },
      ],
    },
    {
      id: 'console', title: 'Steering console', type: 'variant', camera: VIEW.stern,
      options: [ { id: 'grey', name: 'Grey', price: 0 }, { id: 'white', name: 'White', price: 0 } ],
    },
    {
      id: 'boat', title: 'Engine & boat', type: 'extras', camera: VIEW.stern,
      options: [
        { id: 'engines',  name: 'Change engines: 2 × Yamaha 50 Hp High Thrust / Hidea 60 Hp', price: 7000, requires: ['package:floating'], note: 'Floating package' },
        { id: 'thruster', name: 'Thruster',                     price: 8140 },
        { id: 'frame',    name: 'Extra frame around engine',    price: 500 },
        { id: 'bench',    name: 'Engine enclosure — bench',     price: 3000 },
        { id: 'opendeck', name: 'Engine construction with opening terrace', price: 1400 },
        { id: 'woodline', name: 'Added wood line around the houseboat', price: 1400 },
        { id: 'navsys',   name: 'Navigation Raymarine AXIOM+ 9″, 3 × CAM300, sonar', price: 5900 },
        { id: 'box',      name: 'Box in float (400 l)',         price: 850 },
      ],
    },

    /* ---------------- Roof (items 15 – 19) ---------------- */
    {
      id: 'roofterrace', title: 'Roof terrace', type: 'variant', camera: VIEW.roof,
      desc: 'Standard: fixed black steel roof slats above the bow and aft terraces (partial shade, not watertight).',
      options: [
        { id: 'none',     name: 'No roof terrace', price: 0, show: ['CFG_Roof_Closed'] },   // closed roof + full slats
        { id: 'stairs',   name: 'Roof terrace 8 × 4.5 m · folding 304 rails, comfortable stairs', price: 18000, show: ['CFG_Roof_Terrace'] },
        { id: 'straight', name: 'Roof terrace 11 × 4.5 m · folding 304 rails, straight stairs from the front', price: 18000, show: ['CFG_Roof_Terrace'] },
      ],
    },
    {
      id: 'roofcover', title: 'Roof terrace surface', type: 'material', target: 'MAT_Roof_Terrace', camera: VIEW.roof,
      desc: 'Floor inside the roof-terrace railings. Standard: light-grey roofing membrane; artificial grass needs a roof terrace.',
      options: [
        { id: 'standard', name: 'Roofing membrane · light grey', price: 0, color: '#c7c9ca', roughness: 0.75, metalness: 0, ...NONE },
        { id: 'grass',    name: 'Artificial grass (8 × 4.5 m)', price: 2900, color: '#ffffff', roughness: 1, metalness: 0, textures: TEX.grass, requires: [TERRACE] },
      ],
    },
    {
      id: 'roofx', title: 'Roof extras', type: 'extras', camera: VIEW.roof,
      options: [
        { id: 'slats', name: 'Electric watertight roof slats (bow & aft)', price: 3000 },
      ],
    },

    /* ---------------- Optional equipment ---------------- */
    {
      id: 'energy', title: 'Energy', type: 'extras',
      options: [
        { id: 'solar10', name: 'Solar Package Victron 10 kWh (static)', price: 13100, requires: ['package:static'], note: 'Static houseboats',
          desc: 'Solar ≥2400 W, Victron 5 kW 48 V inverter, 10 kWh storage, screen, meter, navigation lamps.' },
        { id: 'land', name: 'Added land socket 16 A 230 V or 32 A 380 V', price: 550 },
        { id: 'posts', name: '2 sockets on front corner posts', price: 400 },
      ],
    },
    {
      id: 'living', title: 'Interior & comfort', type: 'extras',
      options: [
        { id: 'bedroom',  name: 'Additional bedroom',                  price: 2750 },
        { id: 'walls',    name: 'Design walls in bedrooms (white lamels / textile / HPL)', price: 1200 },
        { id: 'bed',      name: 'Bedroom furnishing, double bed, 2 pcs', price: 3000 },
        { id: 'glass3',   name: '3-glass windows',                     price: 7000 },
        { id: 'sauna',    name: 'Sauna for 2 persons',                 price: 7700 },
      ],
    },
    {
      id: 'climate', title: 'Heating & climate', type: 'extras',
      options: [
        { id: 'oil',    name: 'Electric oil wall heaters PURMO, 3 pcs (30% less energy)', price: 1500 },
        { id: 'diesel', name: 'Diesel air heating',                  price: 3700 },
        { id: 'winter', name: 'Winter pack: heat cables in tanks and connections', price: 1000 },
      ],
    },
    {
      id: 'kitchen', title: 'Kitchen', type: 'extras',
      desc: 'Standard: 165 cm kitchen, induction cooker (2 plates).',
      options: [
        { id: 'micro', name: 'Microwave',  price: 600 },
        { id: 'dish',  name: 'Dishwasher', price: 950 },
      ],
    },
    {
      id: 'media', title: 'Lights & media', type: 'extras',
      options: [
        { id: 'night',    name: 'Sleeping lights in bedroom, 2 pcs',       price: 400, excludes: ['media:nightusb'] },
        { id: 'nightusb', name: 'Sleeping lights with USB in bedroom, 4 pcs', price: 1100, excludes: ['media:night'] },
        { id: 'dimmer',   name: 'Dimmer for living-room LED lights',       price: 350 },
        { id: 'radio',    name: 'Radio with 2 speakers',                   price: 800 },
        { id: 'tvdvbt',   name: 'TV socket + DVB-T antenna (coax)',        price: 250 },
        { id: 'tveth',    name: 'TV socket, Ethernet CAT-6',               price: 100 },
        { id: 'tv',       name: 'Smart TV 50″ with wall mount',            price: 1600 },
      ],
    },
    {
      id: 'shade', title: 'Curtains, blinds & nets', type: 'extras',
      options: [
        { id: 'curtains', name: 'Curtains for all windows and doors, grey', price: 2000 },
        { id: 'curtfront',name: 'Curtain for front doors, grey',   price: 800 },
        { id: 'plisse',   name: 'Plissés for side windows, windows and back door', price: 2000 },
        { id: 'blinds',   name: 'External blinds for side windows, wall switch', price: 3500 },
        { id: 'netdoor',  name: 'Mosquito net on front and back doors', price: 2200 },
        { id: 'netwin',   name: 'Mosquito nets for windows, 2 pcs', price: 1100 },
      ],
    },
    {
      id: 'service', title: 'Warranty', type: 'extras',
      desc: 'Standard: full 2-year warranty for private users; 1 year (second year not full) for charter/rental.',
      options: [ { id: 'warranty', name: 'Full warranty for the second year (charter / rental)', price: 9000 } ],
    },
  ],
};

model.steps = [
  { id: 'exterior', label: 'Exterior', camera: 'exterior' },
  { id: 'interior', label: 'Interior', camera: 'side' },
];
const INTERIOR = new Set(['ceiling', 'heating', 'bathset', 'portholes', 'living', 'climate', 'kitchen', 'media', 'shade', 'service']);
for (const g of model.groups) g.step ??= INTERIOR.has(g.id) ? 'interior' : 'exterior';

export default model;
