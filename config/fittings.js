/* =========================================================================
   Where the shared fittings (models/fittings.gltf.json, scripts/interior/build_fittings.py)
   stand in each boat and floor plan. Applied by src/engine/fittings.js.
   Coordinates are viewer metres: x towards the bow, z towards starboard; heights from the floor.
     at:    [part, configurator name, x, z, the way it faces, { y, len }]
            sw: shift of the wall switch of the electric toilet along the wall (0.32 = over the toilet, clear of a window)
     doors: the bathroom door: middle of the wall opening, the way its hall side faces and the rail of
            the sliding version (from, to along the wall). Its leaf becomes CFG_Door_Hinged.
     cut:   CAD pieces that lie inside a box [x0, y0, z0, x1, y1, z1]; removed, or switchable with as: name
            short: { as, to } = the same shelf again, beginning only at z = to (makes room for the TV)
     panels: bathroom wall panels where the CAD wall is bare [x0, z0, x1, z1, height, from height]
     mirror: a part turned the other way round about x or z = at
   Keys are the part that holds the rooms (CFG_Layout_*), '' = always there.
   ========================================================================= */
const wc = (x, z, face, { half = 0.21, electric = [x, z, face] } = {}) => {
  // the CAD toilet in front of that wall gives way to the three catalogue toilets
  const deep = 0.74, [dx, dz] = face, near = 0.03;
  const xs = dx ? [x - dx * near, x + dx * deep] : [x - half, x + half], zs = dz ? [z - dz * near, z + dz * deep] : [z - half, z + half];
  return {
    at: [['WC_Wall', 'CFG_WC_Wall', x, z, face], ['WC_Electric', 'CFG_WC_Electric', ...electric], ['WC_Cinderella', 'CFG_WC_Cinderella', x, z, face]],
    cut: [{ box: [Math.min(...xs), 0.12, Math.min(...zs), Math.max(...xs), 1.25, Math.max(...zs)] }],
  };
};
const towel = (x, z, face, y = 0) => ({ at: [['Towel_Electric', 'CFG_Towel_Electric', x, z, face, { y }], ['Towel_Water', 'CFG_Towel_Water', x, z, face, { y }]] });
const radiator = (x, z, face) => ({ at: [['Radiator_Std', 'CFG_Radiator_Std', x, z, face], ['Radiator_Design', 'CFG_Radiator_Design', x, z, face]] });
const fridge = (x, z, face) => ({ at: [['Fridge_Tall', 'CFG_Fridge_Tall', x, z, face]] });
const micro = (x, z, face, y) => ({ at: [['Microwave', 'CFG_Microwave', x, z, face, { y }]] });
const door = (x, z, face, rail, porthole = false) => ({ doors: [{ x, z, face, rail, porthole }] });
const all = (...p) => ({ at: p.flatMap((q) => q.at ?? []), cut: p.flatMap((q) => q.cut ?? []), doors: p.flatMap((q) => q.doors ?? []), mirror: p.flatMap((q) => q.mirror ?? []), panels: p.flatMap((q) => q.panels ?? []) });
const ac = (x, z, face, y) => ({ at: [['AC', 'CFG_AC_Living', x, z, face, { y }]] });
const tv = (x, z, face, y) => ({ at: [['TV', 'CFG_TV', x, z, face, { y }]] });
// on the wall, its top under the ceiling (top: height it reaches); 50 l as standard, 80 l or the WiFi one by choice
const boiler = (x, z, face, top = 2.12) => ({ at: [['Boiler', 'CFG_Boiler_Std', x, z, face, { y: top - 0.56 }], ['Boiler_80', 'CFG_Boiler_80', x, z, face, { y: top - 0.80 }], ['Boiler_WiFi', 'CFG_Boiler_WiFi', x, z, face, { y: top - 0.56 }]] });
const flip = (axis, at) => ({ mirror: [{ name: 'CFG_Sink_ZorbaG11A', axis, at }] });
// electric oil heaters, 15 cm off the floor: [x, z, face] of each
const oil = (...spots) => ({ at: spots.map(([x, z, face]) => ['Oil_Heater', 'CFG_Oil_Heaters', x, z, face, { y: 0.15 }]) });
const E = [1, 0], W = [-1, 0], S = [0, 1], N = [0, -1];      // bow, stern, starboard, port

/* Modern 12 and 14: the Modern 11 rooms further astern. more: how much longer than the Modern 11; written with the CAD
   x of the build scripts (at) and with the Modern 11 numbers (room) */
const longBoat = (more) => {
  const at = (x) => +(87.74 + more / 2 - x).toFixed(3), room = (x) => +(x + more / 2 - 1.26).toFixed(3);
  const both = all(boiler(room(-0.632), -1.997, S), wc(room(0.355), 1.56, W), towel(room(0.02), 1.995, N));
  return { floor: 1.07, parts: {
    CFG_Layout_1: all(both, radiator(at(88.90), 0.28, N), fridge(at(87.25), -1.99, S), door(room(-0.585), 0.33, N, [-0.42, 0.90])),
    CFG_Layout_2: all(both, radiator(at(88.95), 0.12, N), fridge(at(more > 2 ? 87.05 : 87.65), -1.99, S), door(room(-0.616), 0.466, [-0.765, -0.645], [-0.42, 0.42])),
  } };
};
const longCams = (more) => {
  const at = (x) => +(87.74 + more / 2 - x).toFixed(2), r = (v) => v.map((q, i) => (i % 3 ? q : +(q + more / 2 - 1.26).toFixed(2))), cold = more > 2 ? 87.05 : 87.65;
  return { floor: 1.07, wheel: [4.72 + more / 2, -1.56, 2.82 + more / 2, -1.61], parts: {
    boiler: { one: r([-0.70, 1.55, -0.88, -0.632, 1.62, -1.80]), two: r([-0.70, 1.55, -0.88, -0.632, 1.62, -1.80]) },
    wc: { one: r([-0.95, 1.65, 0.95, 0.05, 0.50, 1.58]), two: r([-0.85, 1.65, 1.10, 0.05, 0.50, 1.58]) },
    towel: { one: r([-0.60, 1.65, 0.60, 0.03, 1.25, 2.0]), two: r([-0.55, 1.65, 0.80, 0.03, 1.25, 2.0]) },
    radiator: { one: [at(88.52), 1.50, -1.05, at(88.90), 0.75, 0.28], two: [at(88.52), 1.50, -1.20, at(88.95), 0.75, 0.12] },
    fridge: { one: [at(86.9), 1.60, 0.35, at(87.25), 0.95, -1.60], two: [at(cold - 0.35), 1.60, 0.35, at(cold), 0.95, -1.60] },
    door: { one: r([0.35, 1.55, -0.75, -0.55, 1.15, 0.33]), two: r([-0.75, 1.55, -0.70, -0.62, 1.15, 0.45]) } } };
};

const FITTINGS = {
  'modern-proline-9': { floor: 1.07, parts: {
    '': all(wc(-1.125, 0.41, E), towel(0.227, 0.53, W), door(-0.197, 0.117, N, [-0.42, 0.52]), micro(0.92, -1.42, S, 0.94),
      { cut: [{ box: [0.33, 1.05, 0.55, 0.48, 1.50, 0.92] }] }),                // wall plate and label left over from a drawn television
  } },
  'apart-l': { floor: 1.07, parts: {
    '': all(boiler(-3.10, 1.35, W), wc(-1.74, 1.842, N), towel(-1.745, 0.863, S), radiator(0.0, -1.848, S), fridge(-0.69, 1.45, E), door(-1.105, 0.805, N, [-0.36, 0.36], true)),
  } },
  'modern-proline-10': { floor: 1.07, parts: {
    CFG_Layout_1: all(boiler(-1.585, 1.18, W), towel(0.737, 0.90, W), door(0.314, 0.527, N, [-0.45, 0.52]), flip('z', -0.65)),
    CFG_Layout_Rooms: all(towel(-0.607, 0.50, E), { cut: [{ box: [-0.63, 0.2, 0.26, -0.52, 1.6, 0.74] }] }, door(0.513, 0.186, N, [-1.05, 0.42])),
  } },
  'modern-proline-11': { floor: 1.07, parts: {
    CFG_Layout_12: all(boiler(-0.632, -1.997, S), wc(0.355, 1.56, W), towel(0.02, 1.995, N), fridge(1.82, -1.99, S), micro(1.285, -1.98, S, 0.94), ac(0.464, 1.18, E, 2.05)),
    CFG_Layout_1: door(-0.572, 0.33, N, [-0.42, 0.90]),
    CFG_Layout_2: door(-0.603, 0.466, [-0.765, -0.645], [-0.42, 0.42]),
    CFG_Layout_3: all(boiler(0.028, -1.997, S), wc(-0.75, 0.389, S), towel(0.355, 0.95, W), fridge(2.03, 1.99, N), door(0.034, 0.328, N, [-0.42, 0.44]), ac(0.524, -1.42, E, 2.05),
      micro(1.02, 1.93, N, 1.56),                                             // no room on this worktop: built into the wall cabinet
      { panels: [[-0.295, 0.380, 0.362, 0.380, 2.50, 2.09]] }),                 // over the bathroom door
  } },
  'modern-proline-12': longBoat(1.2), 'modern-proline-14': longBoat(2.4),
  'modern-proline-15': { floor: 1.07, parts: {
    CFG_Layout_Rooms: all(wc(-2.81, 0.68, N, { electric: [-2.78, 0.68, N, { sx: -1 }] }), wc(-2.569, 1.72, W), towel(-2.569, -0.03, W), radiator(0.7, -1.982, S), ac(0.735, -1.982, S, 1.89),
      oil([-0.079, 1.30, W], [-3.824, 0.10, W], [-5.15, -1.982, S]),           // study, stern room, hall
      { panels: [[-2.569, -0.58, -2.569, 0.68, 2.24], [-3.72, 0.68, -2.57, 0.68, 2.24], [-3.723, -0.58, -3.723, 0.68, 2.24], [-2.569, 0.78, -2.569, 2.03, 2.24], [-3.72, 0.78, -2.57, 0.78, 2.24]] }, fridge(-1.77, -1.98, S),
      micro(-0.65, -1.96, S, 0.945), { cut: [{ box: [-2.09, -0.02, -2.01, -1.45, 2.2, -1.37], as: 'CFG_Fridge_House' }] },
      // the TV over the bench: 0.58 m between backrest and shelf is too low for 50″, so the shelf gives up half its length
      tv(0.021, 0.07, E, 1.19), { cut: [{ box: [-0.02, 1.55, -0.35, 0.50, 2.30, 2.10], as: 'CFG_Shelf_Long', short: { as: 'CFG_Shelf_Short', to: 0.798 } }] }, door(-3.16, -0.63, N, [-0.42, 0.60], true)),
    CFG_Layout_3: all(boiler(-2.935, -0.296, S, 2.02), wc(-1.68, 2.022, N), towel(-2.481, -0.614, E), radiator(-1.42, -1.206, N), fridge(0.40, 2.03, N), door(-1.925, -1.157, N, [-0.50, 0.42], true), flip('x', -0.25)),
    CFG_Layout_1: all(boiler(0.073, -1.636, W, 2.02), wc(-1.19, 2.022, N, { electric: [-1.19, 2.022, N, { sw: 0.32 }] }), wc(0.073, -1.086, W), towel(-0.50, 0.232, S), radiator(1.125, -0.736, S), fridge(1.80, 2.03, N), door(-1.238, 0.459, [-0.677, -0.736], [-0.42, 0.42], true), flip('x', 1.125)),
    CFG_Layout_2: all(boiler(-2.935, -0.296, S, 2.02), wc(-1.68, 2.022, N), towel(-2.481, -0.614, E), radiator(0.40, -1.206, N), fridge(2.39, 2.03, N), door(-1.925, -1.157, N, [-0.50, 0.42], true), flip('x', 1.74)),
  } },
  'modern-proline-16': { floor: 1.40, parts: {
    CFG_Layout_Rooms: all(wc(-4.364, -0.173, W), towel(-6.215, -0.621, E), radiator(-0.3, -1.982, S), ac(-1.9, -1.982, S, 2.06), tv(-1.9, -1.982, S, 1.02),
      oil([-1.20, -1.978, S], [-2.65, -1.978, S], [-0.10, 2.025, N], [-2.20, 2.025, N], [-5.30, 0.36, S]),
      { panels: [[-4.364, -1.12, -4.364, 0.31, 2.4], [-6.215, -1.078, -6.215, 0.31, 2.4],
        [-6.215, 0.256, -4.366, 0.256, 2.4], [-4.974, -1.059, -4.366, -1.059, 2.4], [-4.97, -1.081, -4.97, -1.056, 2.4],      // washbasin wall, corner
        [-6.215, -1.081, -5.9, -1.081, 2.4], [-5.2, -1.081, -4.97, -1.081, 2.4], [-5.9, -1.081, -5.2, -1.081, 2.4, 2.12]] },      // round the door
      fridge(-4.24, -0.78, E),
      micro(-4.24, 0.31, E, 0.935), { cut: [{ box: [-3.72, -0.02, -1.07, -3.62, 2, -0.49], as: 'CFG_Fridge_House' }] }, door(-5.545, -1.13, N, [-0.42, 0.90], true), flip('z', 1.06)),
    CFG_Layout_2: all(boiler(-3.213, -0.296, S), wc(-1.86, 2.022, N), towel(-2.760, -0.614, E), radiator(-1.63, -1.206, N), fridge(0.22, 2.03, N), door(-2.154, -1.157, N, [-0.50, 0.42], true), flip('x', -0.43)),
    CFG_Layout_1: all(boiler(-3.213, -0.296, S), wc(-1.86, 2.022, N), towel(-2.760, -0.614, E), radiator(0.35, -1.206, N), fridge(2.36, 2.03, N), door(-2.154, -1.157, N, [-0.50, 0.42], true), flip('x', 1.71)),
  } },
};

/* Cameras for them: stand in front of the thing, in viewer coordinates (heights from the floor).
   wheel: the wheel on the bow deck and inside, seen from where the helmsman stands. */
/* position x, height, z, target x, height, z */
const CAMS = {
  'modern-proline-9': { floor: 1.07, wheel: [3.72, -1.19, 1.82, -1.19], parts: {
    wc: { only: [0.05, 1.65, 0.62, -0.85, 0.50, 0.40] }, towel: { only: [-0.95, 1.65, 0.62, 0.22, 1.25, 0.55] },
    door: { only: [-0.60, 1.55, -1.00, -0.20, 1.20, 0.10] } } },
  'apart-l': { floor: 1.07, wheel: [4.42, -1.12, 2.48, -1.25], parts: {
    boiler: { only: [-3.95, 1.55, 1.10, -3.15, 1.75, 1.40] }, wc: { only: [-0.83, 1.72, 1.05, -1.72, 0.35, 1.70] }, towel: { only: [-1.20, 1.50, 1.66, -1.80, 1.10, 0.88] },
    door: { only: [-0.55, 1.55, -0.55, -1.15, 1.15, 0.78] }, radiator: { only: [-0.30, 1.50, -0.05, 0.03, 0.80, -1.85] }, fridge: { only: [1.25, 1.55, 0.35, -0.60, 1.00, 1.42] },
    tv: { only: [1.35, 1.45, 0.25, -0.69, 1.25, 1.37] }, ac: { only: [1.55, 1.40, 0.10, -0.69, 1.85, 1.31] } } },
  'modern-proline-10': { floor: 1.07, wheel: [4.27, -1.18, 2.62, -1.25], parts: {
    boiler: { one: [-2.70, 1.60, 1.05, -1.75, 1.62, 1.18] },
    radiator: { one: [0.62, 1.50, -0.72, -0.25, 0.75, 0.45] },
    slats: { two: [-1.35, 1.50, 0.45, -2.60, 1.20, -0.15] },
    towel: { one: [-0.42, 1.65, 0.72, 0.74, 1.25, 0.95], two: [0.62, 1.65, 0.60, -0.60, 1.20, 0.50] },
    door: { one: [0.75, 1.55, -0.75, 0.30, 1.13, 0.55], two: [1.30, 1.55, -0.75, 0.45, 1.15, 0.20] } } },
  'modern-proline-11': { floor: 1.07, wheel: [4.72, -1.56, 2.82, -1.61], parts: {
    ac: { one: [2.35, 1.45, 0.10, 0.464, 1.95, 1.18], two: [2.35, 1.45, 0.10, 0.464, 1.95, 1.18], three: [2.05, 1.40, -0.75, 0.524, 1.85, -1.42] },
    boiler: { one: [-0.70, 1.55, -0.88, -0.632, 1.62, -1.80], two: [-0.70, 1.55, -0.88, -0.632, 1.62, -1.80], three: [-0.04, 1.55, -0.88, 0.028, 1.62, -1.80] },
    wc: { one: [-0.95, 1.65, 0.95, 0.05, 0.50, 1.58], two: [-0.85, 1.65, 1.10, 0.05, 0.50, 1.58], three: [-0.20, 1.65, 1.35, -0.78, 0.50, 0.70] },
    tv: { one: [1.00, 1.43, -1.15, 2.85, 1.53, -1.60], two: [1.00, 1.43, -1.15, 2.85, 1.53, -1.60], three: [2.75, 1.40, -0.60, 0.55, 1.25, -1.42] },
    towel: { one: [-0.60, 1.65, 0.60, 0.03, 1.25, 2.0], two: [-0.55, 1.65, 0.80, 0.03, 1.25, 2.0], three: [-0.90, 1.65, 1.35, 0.35, 1.25, 0.95] },
    door: { one: [0.35, 1.55, -0.75, -0.55, 1.15, 0.33], two: [-0.75, 1.55, -0.70, -0.62, 1.15, 0.45], three: [0.75, 1.55, -0.70, 0.03, 1.15, 0.33] } } },
  'modern-proline-12': longCams(1.2), 'modern-proline-14': longCams(2.4),
  'modern-proline-15': { floor: 1.07, wheel: [6.52, -1.56, 4.62, -1.52], parts: {
    boiler: { one: [-2.82, 1.48, 0.67, -2.95, 1.56, -0.10], two: [-1.10, 1.60, -1.61, -0.10, 1.55, -1.70], three: [-2.82, 1.48, 0.67, -2.95, 1.56, -0.10] },
    wc: { open: [-3.35, 1.65, -0.18, -2.80, 0.50, 0.49], one: [-2.25, 1.65, 0.64, -1.70, 0.50, 1.78], two: [-0.75, 1.65, 0.59, -1.18, 0.50, 1.73], three: [-2.25, 1.65, 0.64, -1.70, 0.50, 1.78] },
    towel: { open: [-3.55, 1.65, -0.01, -2.58, 1.25, -0.05], one: [-1.55, 1.65, 0.18, -2.48, 1.25, -0.53], two: [-0.95, 1.65, 1.24, -0.48, 1.25, 0.22], three: [-1.55, 1.65, 0.18, -2.48, 1.25, -0.53] },
    door: { open: [-2.30, 1.55, -1.48, -3.16, 1.20, -0.63], one: [-1.15, 1.55, -1.81, -1.93, 1.20, -1.17], two: [-2.05, 1.55, -0.40, -1.25, 1.20, 0.44], three: [-1.15, 1.55, -1.81, -1.93, 1.20, -1.17] },
    skirt: { open: [1.90, 1.25, -0.33, 0.80, 0.05, -1.98] }, oil: { open: [-1.75, 1.45, 0.95, -0.08, 0.50, 1.30], two: [-0.90, 1.50, 0.08, -1.52, 0.45, -0.72] }, ac: { open: [2.84, 1.45, 0.08, 0.74, 1.85, -1.98] }, tv: { open: [2.75, 1.50, -0.55, 0.02, 1.42, 0.42] },
    micro: { open: [0.45, 1.55, -0.78, -0.72, 1.00, -1.83], one: [0.41, 1.43, -0.36, -0.79, 1.52, 0.51], two: [1.75, 1.43, -0.36, 0.55, 1.48, 0.43], three: [2.39, 1.43, -0.36, 1.20, 1.52, 0.51] },
    radiator: { open: [2.00, 1.55, -0.53, 0.72, 1.00, -1.98], one: [-1.20, 1.55, -1.90, -1.50, 0.63, -1.08], two: [2.10, 1.55, 0.27, 1.12, 1.00, -0.74], three: [0.62, 1.55, -1.90, 0.32, 0.63, -1.08] },
    fridge: { open: [-0.70, 1.50, -0.75, -1.80, 1.00, -1.58], one: [1.30, 1.60, 0.29, 0.38, 0.95, 1.74], two: [3.19, 1.25, 0.68, 1.80, 1.00, 1.73], three: [3.54, 1.60, 0.29, 2.38, 0.95, 1.74] } } },
  'modern-proline-16': { floor: 1.40, wheel: [7.03, -1.58, 4.9, -1.52], parts: {
    boiler: { one: [-3.10, 1.56, 0.67, -3.23, 1.64, -0.10], two: [-3.10, 1.56, 0.67, -3.23, 1.64, -0.10] },
    wc: { open: [-5.70, 1.65, -1.03, -4.70, 0.50, -0.17], one: [-2.43, 1.65, 0.64, -1.88, 0.50, 1.78], two: [-2.43, 1.65, 0.64, -1.88, 0.50, 1.78] },
    towel: { open: [-4.85, 1.65, -0.11, -6.20, 1.25, -0.65], one: [-1.75, 1.65, 0.18, -2.76, 1.25, -0.53], two: [-1.75, 1.65, 0.18, -2.76, 1.25, -0.53] },
    door: { open: [-4.70, 1.55, -1.74, -5.54, 1.20, -1.14], one: [-1.35, 1.55, -1.81, -2.15, 1.20, -1.17], two: [-1.35, 1.55, -1.81, -2.15, 1.20, -1.17] },
    oil: { open: [0.45, 1.45, -0.20, -1.55, 0.55, -1.98] },
    ac: { open: [0.30, 1.50, 0.11, -1.90, 1.75, -1.98] }, tv: { open: [0.30, 1.50, 0.11, -1.90, 1.45, -1.98] },
    micro: { open: [-2.55, 1.65, 1.31, -4.10, 0.85, 0.36], one: [0.23, 1.43, -0.36, -0.97, 1.52, 0.51], two: [2.37, 1.43, -0.36, 1.17, 1.52, 0.51] },
    radiator: { open: [0.10, 1.50, 0.15, -0.35, 1.02, -1.98], one: [-1.41, 1.55, -1.90, -1.71, 0.63, -1.08], two: [0.57, 1.55, -1.90, 0.27, 0.63, -1.08] },
    fridge: { open: [-2.30, 1.60, -1.23, -3.75, 1.00, -0.79], one: [1.15, 1.60, 0.29, 0.20, 0.95, 1.74], two: [3.30, 1.60, 0.29, 2.35, 0.95, 1.74] } } },
};

/* Give a model its fittings: which part each choice shows, and the view that looks at it */
export function withFittings(model) {
  const { floor, wheel, parts } = CAMS[model.id];
  const lay = (cfg) => cfg.state.get('layout') ?? (model.groups.some((g) => g.id === 'layout') ? model.groups.find((g) => g.id === 'layout').options[0].id : 'only');
  const see = (v) => ({ inside: true, pos: [v[0], floor + v[1], v[2]], target: [v[3], floor + v[4], v[5]] });
  const cam = (name) => parts[name] && ((cfg) => { const v = parts[name][lay(cfg)]; return v ? see(v) : null; });
  const group = (id) => model.groups.find((g) => g.id === id);
  const show = (g, map) => group(g)?.options.forEach((o) => { if (o.id in map) o.show = map[o.id]; });
  const aim = (g, name) => { const c = cam(name); if (c && group(g)) group(g).camera = c; };
  model.fittings = FITTINGS[model.id];
  show('toilet', { 'toaleta-24v-230v': ['CFG_WC_Electric'], 'toaleta-podwieszana': ['CFG_WC_Wall'], 'cinderella-standard': ['CFG_WC_Cinderella'], 'cinderella-comfort': ['CFG_WC_Cinderella'] });
  show('ladder', { elektryczny: ['CFG_Towel_Electric'], 'wodny-szer-30-lub-50-cm': ['CFG_Towel_Water'] });
  show('doors', { 'vector-premium-model-e': ['CFG_Door_Hinged'], 'vector-premium-model-e-z-bulajem': ['CFG_Door_Hinged', 'CFG_Porthole'], 'drzwi-przesuwne-vector-przed-sciana': ['CFG_Door_Slide'], 'drzwi-przesuwne-vector-w-scianie': ['CFG_Door_Slide'] });
  if (/1[56]$/.test(model.id)) show('fridge', { 'maa-lodowka-pod-blatem': ['CFG_Fridge_House'], 'duza-lodowka-z-zamrazarka': ['CFG_Fridge_Tall'] });
  else if (!/9$/.test(model.id)) show('fridge', { 'duza-lodowka-z-zamrazarka': ['CFG_Fridge_Tall'] });
  if (group('radiator')) {
    show('radiator', { standard: ['CFG_Radiator_Std'] });
    const colour = { antracytowy: ['#3a3b3e', 0.45, 0.3], czarny: ['#161618', 0.45, 0.3], biay: ['#f0f0ee', 0.4, 0.1] };
    for (const o of group('radiator').options) if (colour[o.id]) {
      const [color, roughness, metalness] = colour[o.id];
      o.show = ['CFG_Radiator_Design']; o.materials ??= [{ target: 'MAT_Radiator', color, roughness, metalness, map: 'none' }];
    }
  }
  for (const [g, n] of [['toilet', 'wc'], ['ladder', 'towel'], ['doors', 'door'], ['fridge', 'fridge']]) aim(g, n);
  // one plan needs a view of its own, the others keep theirs
  const over = (o, name) => { const near = cam(name); if (!o || !near) return; const was = o.camera ?? model.groups.find((g) => g.options.includes(o))?.camera; o.camera = (cfg, c) => near(cfg) ?? (typeof was === 'function' ? was(cfg, c) : was) ?? null; };
  if (/-10$/.test(model.id)) over(group('radiator'), 'radiator'); else aim('radiator', 'radiator');
  const opt = (g, id) => group(g)?.options.find((o) => o.id === id);
  for (const [id, part] of [['boiler80', 'CFG_Boiler_80'], ['boiler50', 'CFG_Boiler_WiFi']]) { const o = opt('kitchen', id); if (o) { o.show = [part]; o.hide = ['CFG_Boiler_Std']; over(o, 'boiler'); } }
  const micro = opt('kitchen', 'micro');
  if (micro) { micro.show = ['CFG_Microwave']; micro.camera ??= 'kitchen'; over(micro, 'micro'); }
  if (/-15$/.test(model.id)) { const o = opt('media', 'tv'); o.show = ['CFG_TV', 'CFG_Shelf_Short']; o.hide = ['CFG_Shelf_Long']; }
  // no bedroom in the open plans, no room for a tall fridge beside the 120 cm kitchen of Modern 10 one bedroom
  if (/-1[56]$/.test(model.id)) for (const o of [opt('living', 'walls'), opt('media', 'night'), opt('media', 'nightusb')]) o.when = /15$/.test(model.id) ? 'layout:one|two|three' : 'layout:one|two';
  if (/-10$/.test(model.id)) opt('fridge', 'duza-lodowka-z-zamrazarka').when = 'layout:two';
  /* reading lights stand on the lamels of the design wall, not in them (2.2 cm; the walls of 10 and 12 with two bedrooms face two ways) */
  const lamps = { 9: [[0, 0, -1]], 10: [[1, 0, 0, 'one']], 11: [[0, 0, 1]], 12: [[0, 0, 1, 'one']], 14: [[0, 0, 1, 'one'], [1, 0, 0, 'two']], 15: [[0, 0, -1, 'one|three'], [1, 0, 0, 'two']], 16: [[0, 0, -1]] }[model.id.split('-').at(-1)];
  if (lamps) opt('living', 'walls').move = lamps.map(([x, y, z, plan]) => ({ name: 'CFG_Night_Lights', by: [x * 0.022, y, z * 0.022], ...(plan ? { when: `layout:${plan}` } : {}) }));
  over(opt('climate', 'oil'), 'oil'); over(opt('media', 'tv'), 'tv'); over(opt('living', 'walls'), 'slats'); over(group('skirt'), 'skirt');
  // the roof slats lie over the bow deck, right at the edge of the view of the whole roof: a view of their own
  const slats = opt('roofx', 'slats'), bow = wheel[0] - 1.25;
  if (slats) slats.camera = { pos: [bow + 4, 9, 7], target: [bow - 0.8, 3.2, 0] };
  // both air conditioners are the same unit on the same wall: one view for the two
  const hac = opt('heating', 'ac'), ac25 = opt('climate', 'ac25');
  if (hac) { hac.camera ??= group('heating').camera; over(hac, 'ac'); }
  if (ac25) { if (hac?.camera) ac25.camera = hac.camera; else { ac25.camera ??= group('heating').camera; over(ac25, 'ac'); } }
  // the wheel turns its back to the bow: look at it from the cabin side, standing next to the helmsman
  const helm = (cfg) => { const inside = cfg.selectedOptions('helm')[0]?.id === 'inside', z0 = wheel[3];
    let [x, z] = inside ? [wheel[2], z0] : [wheel[0], wheel[1]];
    if (inside && lay(cfg) !== 'open' && /-1[56]$/.test(model.id)) z = 1.34;                  // the plans of 15 and 16 have the inside helm on the other side
    const s = z < 0 ? 1 : -1;
    return { inside: true, pos: [x - 0.95, floor + 1.55, z + s * 0.35], target: [x, floor + 0.72, z] }; };
  if (group('wheel')) group('wheel').camera = helm;
  // white gloss needs more than a low roughness to show: a little of the room in it (mirror), as on a stretch ceiling
  const BLACK = { color: '#101012', roughness: 0.05, metalness: 0, mirror: 1, shine: 0.13 };
  const gloss = { glossy: { roughness: 0.06, metalness: 0.2, mirror: 1 }, swhite: { roughness: 0.2, metalness: 0.12, mirror: 1 }, beige: { roughness: 0.2, metalness: 0.12, mirror: 1 }, black: BLACK, glossyblack: BLACK };
  group('ceiling')?.options.forEach((o) => Object.assign(o, gloss[o.id]));
  const ring = group('fronts')?.options.find((o) => o.id === 'ringhult-light-white');       // Ringhult is high gloss, Voxtorp matt
  if (ring) Object.assign(ring, { color: '#f7f7f5', roughness: 0.05, metalness: 0.12 });
  const vox = group('fronts')?.options.find((o) => o.id === 'voxtorp-white-bez-uchwytow');
  if (vox) vox.roughness = 0.5;
  return model;
}
