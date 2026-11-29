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

const T = 'assets/textures/';
const TEX = {
  deckBoards: { color: T + 'deck_light_color.jpg', normal: T + 'deck_light_normal.png', rough: T + 'deck_light_rough.jpg', size: 2.24, rotation: 0, normalScale: 0.8 },
  deckNatural:{ color: T + 'deck_knotty_color.jpg', normal: T + 'deck_knotty_normal.png', rough: T + 'deck_knotty_rough.jpg', size: 2.1, rotation: 0, normalScale: 0.8 },
  grass:      { color: T + 'Grass005_color.jpg', normal: T + 'Grass005_normal.jpg', rough: T + 'Grass005_rough.jpg', size: 1.2 },
};
const m10View = (id) => m10.groups.find((g) => g.id === id).camera;
const VIEW = { elevation: m10View('elevation'), terrace: m10View('terrace'), floats: m10View('floats'), stern: m10View('package'), roof: m10View('roofterrace') };
const TERRACE = 'roofterrace:stairs|straight';
const NONE = { map: 'none' };
const FLOAT = 'package:floating|hybrid|electric';

const model = {
  ...m10,
  id: 'modern-proline-11',
  name: 'Modern 11 ProLine',
  tagline: '11.20 × 4.85 m · house 7.26 × 4.02 m (29.2 m²) · draught 0.40–0.50 m · CE cat. D',
  basePrice: 132000,
  glb: 'models/modern-proline-11.gltf.json',
  // Modern 10's interior furniture and room views don't fit this hull: not inherited
  parts: [],
  materialAliases: [],
  cameras: {
    ...Object.fromEntries(Object.entries(m10.cameras).filter(([, c]) => !c.inside)),
    living:  { label: 'Living',  inside: true, pos: [3.02, 2.3, -0.25], target: [-3.0, 2.0, 0.1] },
    kitchen: { label: 'Kitchen', inside: true, pos: [1.7, 2.32, 0.05],  target: [-0.9, 1.75, -1.35] },
  },
  fixedMaterials: [
    ...m10.fixedMaterials,
    { match: '^MAT_Grass_Panel', color: '#ffffff', roughness: 1, metalness: 0, textures: TEX.grass },
  ],
  groups: [
    /* ---------------- Standard — choices included in the price ---------------- */
    { ...m10.groups.find((g) => g.id === 'railings'), desc: 'Front & back terrace railings (KO 304), 4 stainless cleats, deck ladder.' },
    {
      id: 'frame', title: 'Aluminium design frame', type: 'material', target: 'MAT_Frame', camera: 'exterior',
      desc: 'Frame around the house; solid roof over the front and rear terraces in the same colour.',
      options: [
        { id: 'white', name: 'White', price: 0, color: '#ecebe7', roughness: 0.4, metalness: 0.2, ...NONE },
        { id: 'black', name: 'Black', price: 0, color: '#18181a', roughness: 0.4, metalness: 0.3, ...NONE },      ],
    },
    { ...m10.groups.find((g) => g.id === 'elevation') },
    {
      id: 'design', title: 'Elevation design element', type: 'variant', display: 'swatches', camera: VIEW.elevation,
      desc: 'Decorative side-wall element: none, white cut panel or grass wall.',
      options: [
        { id: 'none',  name: 'Without',         price: 0, show: [], none: true },
        { id: 'white', name: 'White cut panel', price: 0, show: ['CFG_Panel_White'], icon: 'assets/icons/cut-panel.svg' },
        { id: 'grass', name: 'Grass',           price: 0, show: ['CFG_Panel_Grass'], icon: T + 'Grass005_color.jpg' },
      ],
    },
    {
      id: 'terrace', title: 'Terrace', type: 'material', target: 'MAT_Deck', camera: VIEW.terrace,
      options: [
        { id: 'composite', name: 'Composite',    price: 0, color: '#ffffff', metalness: 0, textures: TEX.deckBoards },
        { id: 'natural',   name: 'Natural wood', price: 0, color: '#ffffff', metalness: 0, textures: TEX.deckNatural },
      ],
    },
    {
      id: 'floats', title: 'Floats', type: 'material', target: 'MAT_Hull_Paint', camera: VIEW.floats,
      desc: 'Catamaran, galvanised steel float construction, polyethylene floats, 9 × 1.2 m per side. Walls, floor and roof 12 cm PIR (U = 0.18).',
      options: [ { id: 'pe', name: 'Polyethylene', price: 0, color: '#202124', roughness: 0.72, metalness: 0, ...NONE } ],
    },
    {
      id: 'heating', title: 'Heating', type: 'variant',
      desc: 'Thermeco wall radiators with WiFi control, bathroom ladder heater. One to choose.',
      options: [
        { id: 'ac',       name: 'Air-condition', price: 0 },
        { id: 'diesel',   name: 'Diesel',        price: 0 },
        { id: 'electric', name: 'Electric',      price: 0 },
      ],
    },
    {
      id: 'ceiling', title: 'Ceiling', type: 'material', target: 'MAT_Ceiling', camera: m10.groups.find((g) => g.id === 'ceiling').camera,
      desc: 'White matt or glossy as standard; stretch ceiling as an option (item 29).',
      options: [
        { id: 'matt',   name: 'Matt white',              price: 0,    color: '#f3f2ef', roughness: 0.9,  metalness: 0, ...NONE },
        { id: 'glossy', name: 'Glossy white',            price: 0,    color: '#f5f4f1', roughness: 0.06, metalness: 0, ...NONE },
        { id: 'black',  name: 'Stretch ceiling · black', price: 2300, color: '#16161a', roughness: 0.3,  metalness: 0, ...NONE },
        { id: 'swhite', name: 'Stretch ceiling · white', price: 2300, color: '#f4f3f0', roughness: 0.3,  metalness: 0, ...NONE },
        { id: 'beige',  name: 'Stretch ceiling · beige', price: 2300, color: '#e3d6c3', roughness: 0.3,  metalness: 0, ...NONE },
      ],
    },
    {
      id: 'bathset', title: 'Bathroom set', type: 'variant',
      desc: 'Bathroom cabinet with sink: black, 50 × 50.',
      options: [ { id: 'black', name: 'Black', price: 0 }, { id: 'gold', name: 'Gold', price: 0 } ],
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
        { id: 'floating', name: 'Floating package · 2 × Honda 20 Hp / Hidea 30 Hp', price: 35500, show: ['CFG_Drive_Outboard'],
          desc: '2 outboards, 60 Ah starter battery, 70 l fuel tank, wheel, solar panels, Victron inverter and storage.' },
        { id: 'hybrid', name: 'Hybrid Victron Floating package · Hidea 30 Hp + electric 15 kW', price: 35500, show: ['CFG_Drive_Outboard'],
          desc: '1 outboard with 40 Ah starter battery and 70 l tank, 1 electric outboard 15 kW, 72 V 200 Ah LiFePO4 battery.' },
        { id: 'electric', name: 'Electric Floating package · 2 × electric 15 kW', price: 39500, show: ['CFG_Drive_Outboard'],
          desc: '2 electric outboards 15 kW, 2 × 72 V 200 Ah LiFePO4 batteries, solar ≥3200 W, Victron inverter.' },
      ],
    },
    {
      id: 'console', title: 'Steering console', type: 'variant', camera: VIEW.stern,
      desc: 'With a floating package.',
      options: [ { id: 'grey', name: 'Grey', price: 0 }, { id: 'white', name: 'White', price: 0 } ],
    },
    {
      id: 'boat', title: 'Engine & boat', type: 'extras', camera: VIEW.stern,
      options: [
        { id: 'engines',  name: 'Change engines: 2 × Hidea 50 Hp / Yamaha 30 Hp', price: 4400, requires: ['package:floating'], note: 'Floating package' },
        { id: 'thruster', name: 'Thruster',                     price: 8140 },
        { id: 'frame',    name: 'Extra frame around engine',    price: 500 },
        { id: 'bench',    name: 'Engine enclosure — bench',     price: 3000 },
        { id: 'opendeck', name: 'Engine construction with opening terrace', price: 1400 },
        { id: 'woodline', name: 'Added wood line around the houseboat', price: 1400 },
        { id: 'navsys',   name: 'Navigation Raymarine AXIOM+ 9″, 3 × CAM300, sonar', price: 5900 },
        { id: 'box',      name: 'Box in float (400 l)',         price: 850 },
        { id: 'tanks',    name: 'Water and waste tanks 1000 l each', price: 1500 },
      ],
    },

    /* ---------------- Roof (items 22 – 26) ---------------- */
    {
      id: 'roofterrace', title: 'Roof terrace', type: 'variant', camera: VIEW.roof,
      options: [
        { id: 'none',     name: 'No roof terrace', price: 0, show: ['CFG_Roof_Closed'] },
        { id: 'stairs',   name: 'Roof terrace 4.5 × 4.5 m · folding 304 rails, comfortable stairs', price: 12000, show: ['CFG_Roof_Terrace'] },
        { id: 'straight', name: 'Roof terrace 7 × 4.5 m · folding 304 rails, straight stairs from the front', price: 12000, show: ['CFG_Roof_Terrace'] },
      ],
    },
    {
      id: 'roofcover', title: 'Roof terrace surface', type: 'material', target: 'MAT_Roof_Terrace', camera: VIEW.roof,
      desc: 'Floor inside the roof-terrace railings.',
      options: [
        { id: 'standard', name: 'Roofing membrane · light grey', price: 0, color: '#c7c9ca', roughness: 0.75, metalness: 0, ...NONE },
        { id: 'vinyl',    name: 'Marine vinyl flooring · brown (4.5 × 4.5 m)', price: 3000, color: '#6b4a32', roughness: 0.6, metalness: 0, ...NONE, requires: [TERRACE] },
        { id: 'grass',    name: 'Artificial grass (4.5 × 4.5 m)', price: 1600, color: '#ffffff', roughness: 1, metalness: 0, textures: TEX.grass, requires: [TERRACE] },
      ],
    },
    {
      id: 'roofx', title: 'Roof extras', type: 'extras', camera: VIEW.roof,
      options: [ { id: 'slats', name: 'Electric watertight roof slats above the bow deck', price: 2500 } ],
    },

    /* ---------------- Optional equipment ---------------- */
    {
      id: 'energy', title: 'Energy', type: 'extras',
      options: [
        { id: 'solar5',  name: 'Victron Solar Package 5 kWh (static)',  price: 10900, requires: ['package:static'], excludes: ['energy:solar10'], note: 'Static houseboats',
          desc: 'Solar panels ≥1600 W, Victron inverter, 5 kWh storage.' },
        { id: 'solar10', name: 'Victron Solar Package 10 kWh (static)', price: 13100, requires: ['package:static'], excludes: ['energy:solar5'], note: 'Static houseboats',
          desc: 'Solar panels ≥2400 W, Victron 5 kW inverter, 10 kWh storage.' },
        { id: 'land',  name: 'Added land socket 16 A 230 V or 32 A 380 V', price: 550 },
        { id: 'posts', name: '2 sockets on front corner posts', price: 400 },
      ],
    },
    {
      id: 'living', title: 'Interior & comfort', type: 'extras',
      options: [
        { id: 'bedroom', name: 'Additional bedroom',                 price: 2750 },
        { id: 'walls',   name: 'Design walls in bedrooms (white lamels / textile / HPL)', price: 1000 },
        { id: 'bed',     name: 'Bedroom furnishing: double bed, PAX wardrobe, 2 pcs', price: 3000 },
        { id: 'glass3',  name: '3-glass windows',                    price: 7000 },
        { id: 'wc',      name: 'Bigger wall-hung WC',                price: 800 },
        { id: 'sauna',   name: 'Sauna for 2 persons',                price: 7700 },
      ],
    },
    {
      id: 'climate', title: 'Heating & climate', type: 'extras',
      options: [
        { id: 'floor',  name: 'Floor heating (infrared mat) in living room, bathroom, bedrooms', price: 3500 },
        { id: 'oil',    name: 'Electric oil wall heaters PURMO, 2 pcs (30% less energy)', price: 1000 },
        { id: 'diesel', name: 'Diesel air heating',                  price: 2400 },
        { id: 'winter', name: 'Winter pack: heat cables in tanks and connections', price: 1000 },
      ],
    },
    {
      id: 'kitchen', title: 'Kitchen', type: 'extras',
      desc: 'Standard: 165 cm kitchen, induction cooker (2 plates).',
      options: [ { id: 'micro', name: 'Microwave', price: 600 }, { id: 'dish', name: 'Dishwasher', price: 950 } ],
    },
    {
      id: 'media', title: 'Lights & media', type: 'extras',
      options: [
        { id: 'night',    name: 'Sleeping lights in bedroom, 2 pcs',          price: 400, excludes: ['media:nightusb'] },
        { id: 'nightusb', name: 'Sleeping lights with USB in bedroom, 2 pcs', price: 550, excludes: ['media:night'] },
        { id: 'dimmer',   name: 'Dimmer for living-room LED lights',          price: 350 },
        { id: 'radio',    name: 'Radio with 2 speakers',                      price: 800 },
        { id: 'tvdvbt',   name: 'TV socket + DVB-T antenna (coax)',           price: 250 },
        { id: 'tveth',    name: 'TV socket, Ethernet CAT-6',                  price: 100 },
        { id: 'tv',       name: 'Smart TV 42″ with wall mount',               price: 1400 },
      ],
    },
    {
      id: 'shade', title: 'Curtains, blinds & nets', type: 'extras',
      options: [
        { id: 'curtains',  name: 'Curtains for all windows and doors, grey', price: 1500 },
        { id: 'curtfront', name: 'Curtain for front doors, grey',   price: 600 },
        { id: 'plisse',    name: 'Plissés for side windows, windows and back door', price: 2000 },
        { id: 'blinds',    name: 'External blinds for side windows, wall switch', price: 2600 },
        { id: 'netdoor',   name: 'Mosquito net on front and back doors', price: 2200 },
        { id: 'netwin',    name: 'Mosquito nets for windows, 2 pcs', price: 1100 },
      ],
    },
    {
      id: 'service', title: 'Warranty', type: 'extras',
      desc: 'Standard: full 2-year warranty for private users; 1 year (second year not full) for charter/rental.',
      options: [ { id: 'warranty', name: 'Full warranty for the second year (charter / rental)', price: 7000 } ],
    },
  ],
};

const INTERIOR = new Set(['ceiling', 'heating', 'bathset', 'portholes', 'living', 'climate', 'kitchen', 'media', 'shade', 'service']);
for (const g of model.groups) g.step = INTERIOR.has(g.id) ? 'interior' : 'exterior';

export default model;
