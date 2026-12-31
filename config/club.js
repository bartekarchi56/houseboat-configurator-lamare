/* =========================================================================
   "La Mare Club" interior, as on La Mare's own Modern 16 in Bydgoszcz (photos from the client):
   dark striped wood with smoked mirrors and gold edges on the walls, a black glossy stretch ceiling, a chevron
   floor, a warm light line, a black light track and a wooden bar with a light top.
   clubStyle(model) adds one choice at the top of the interior. It sets the other choices (`sets`: ceiling, floor,
   kitchen, lamp …) and each of them can still be changed below; "Bright" puts back what the Club had set.
   The parts are in models/modern-proline-16-club.gltf.json (scripts/interior/build_club.py).
   ========================================================================= */
const T = 'assets/textures/';
const WOOD = { color: '#ffffff', roughness: 1, metalness: 0, textures: { color: T + 'club_wood_color.jpg', rough: T + 'club_wood_rough.jpg', size: 1.2, rotation: 0 } };
const OAK = 'INT_Oak_Legs';                                               // the light oak of the furniture
const AC = (body, panel, a, b) => [{ target: 'INT_AC_Body', color: body, roughness: a, metalness: 0, map: 'none' }, { target: 'INT_AC_Panel', color: panel, roughness: b, metalness: 0, map: 'none' }];   // air conditioner
const ASK = 'Price on request';

export function clubStyle(model, { camera, barCamera, kitchenCamera }) {
  const add = (gid, o) => model.groups.find((g) => g.id === gid).options.push({ price: 0, priceLabel: ASK, ...o });
  add('worktop', { id: 'club-marble', name: 'Light marble', namePl: 'Jasny marmur', nameDe: 'Heller Marmor', photo: 'assets/catalog/sw/club-marble.jpg', color: '#ffffff', roughness: 0.32, metalness: 0,
    textures: { color: T + 'club_marble_color.jpg', size: 1.2, rotation: 0 } });
  add('fronts', { id: 'club-wood', name: 'Dark wood', namePl: 'Ciemne drewno', nameDe: 'Dunkles Holz', photo: 'assets/catalog/sw/club-wood.jpg', ...WOOD });
  add('kwall', { id: 'club-wood', name: 'Dark wood', namePl: 'Ciemne drewno', nameDe: 'Dunkles Holz', photo: 'assets/catalog/sw/club-wood.jpg', ...WOOD });
  add('bar', { id: 'track', name: 'Black light track', namePl: 'Czarna szyna z lampami', nameDe: 'Schwarze Lichtschiene', icon: 'assets/catalog/sw/club-track.jpg', photo: 'assets/catalog/sw/club-track.jpg', show: ['CFG_Lamp_Track'], camera });

  add('radiator', { id: 'none', name: 'No radiator', namePl: 'Bez grzejnika', nameDe: 'Ohne Heizkörper', priceLabel: undefined, show: [] });

  model.groups.unshift({
    id: 'style', title: 'Interior style', type: 'variant', step: 'interior', keep: true, older: 'bright', camera,
    desc: 'One tap sets walls, ceiling, floor, kitchen and lamps. You can still change each of them below.',
    options: [
      { id: 'club', name: 'La Mare Club', price: 0, priceLabel: ASK, show: ['CFG_Club'],
        desc: 'As on our own boat in Bydgoszcz: walls, kitchen and bar in dark wood, smoked mirrors, black glossy ceiling, chevron floor, warm light line.',
        materials: [{ target: 'MAT_Club_Panel', ...WOOD }, { target: 'MAT_Club_Mirror', color: '#6e6258', roughness: 0.05, metalness: 1, map: 'none', mirror: 0.55 },
          ...AC('#17171a', '#0e0e10', 0.42, 0.25), { target: OAK, ...WOOD }],                                      // coffee table, sideboard top and chair legs: the same wood
        sets: { ceiling: 'black', radiator: 'none', floor: 'kronostep-spc-r278-buckeye-natural', skirt: 'black-102', doors: 'vector-premium-model-e-z-bulajem', sockets: 'antracytowe', bar: 'track', island: 'wood',
          fronts: 'club-wood', handles: 'bagganas-black', worktop: 'club-marble', kwall: 'club-wood', living: ['herring'] } },
      { id: 'bright', name: 'Bright (standard)', namePl: 'Jasne (standard)', nameDe: 'Hell (Standard)', price: 0, show: [], materials: [{ target: OAK, color: '#a97d48', roughness: 0.5, metalness: 0, map: 'none' }, ...AC('#f2f2f0', '#fafaf8', 0.32, 0.18)], desc: 'Light walls, white ceiling and white kitchen.' },
    ],
  }, {
    id: 'island', title: 'Bar counter', type: 'variant', step: 'interior', when: 'layout:open', hold: true, camera: barCamera ?? kitchenCamera,
    options: [
      { id: 'white', name: 'White with La Mare sign', price: 0, show: ['CFG_Bar_White'] },
      { id: 'wood', name: 'Dark wood, flat worktop', price: 0, priceLabel: ASK, show: ['CFG_Bar_Wood'], materials: [{ target: 'MAT_Island', ...WOOD }] },
    ],
  });
}
