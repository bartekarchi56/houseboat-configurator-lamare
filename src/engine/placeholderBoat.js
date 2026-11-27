/* =========================================================================
   Placeholder houseboat — built in code with the SAME naming convention
   your Archicad → Blender → GLB export should use:
     objects:   CFG_<Group>_<Option>   (toggled by the configurator)
     materials: MAT_<Name>             (recoloured by the configurator)
   Replace with the real model by setting `glb` in config/lamare.js.
   Units: metres. Y up. Bow points to +X. Waterline at y = 0.
   ========================================================================= */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export function buildPlaceholderBoat() {
  const M = makeMaterials();
  const boat = new THREE.Group();
  boat.name = 'Lamare_12_Placeholder';

  const L = 12, W = 4.6;
  const deckY = 0.6;

  /* ---------- Hull (rounded bow, square stern) ---------- */
  const hullShape = roundedHullShape(L, W, 0.5);
  const hull = extrudeUp(hullShape, 1.05, M.hull, { bevel: 0.06 });
  hull.position.y = -0.45;
  hull.name = 'Hull';
  boat.add(hull);

  // Fender / rub rail
  const rail = extrudeUp(roundedHullShape(L + 0.12, W + 0.12, 0.56), 0.1, M.fender);
  rail.position.y = deckY - 0.12;
  boat.add(rail);

  // Deck
  const deck = extrudeUp(roundedHullShape(L - 0.2, W - 0.2, 0.42), 0.04, M.deck);
  deck.position.y = deckY;
  deck.name = 'Deck';
  boat.add(deck);

  /* ---------- Cabin ---------- */
  const cab = { x0: -4.4, x1: 2.8, z: 2.0, y0: deckY + 0.04, h: 2.45, t: 0.1 };
  const cabin = new THREE.Group(); cabin.name = 'Cabin';
  const cy = cab.y0 + cab.h / 2;
  const cx = (cab.x0 + cab.x1) / 2;

  // Solid cladding: rear third of the cabin + rear wall
  const solidLen = 2.6;
  for (const s of [-1, 1]) {
    cabin.add(box(solidLen, cab.h, cab.t, M.cladding, cab.x0 + solidLen / 2, cy, s * (cab.z - cab.t / 2)));
  }
  cabin.add(box(cab.t, cab.h, cab.z * 2, M.cladding, cab.x0 + cab.t / 2, cy, 0));
  // Rear door glass (in the solid rear wall)
  cabin.add(box(0.02, 2.0, 0.9, M.glass, cab.x0 - 0.01, cab.y0 + 1.05, 0.6));

  // Glazed part: sides + bow wall, with slim mullions
  const glazeX0 = cab.x0 + solidLen, glazeLen = cab.x1 - glazeX0;
  for (const s of [-1, 1]) {
    cabin.add(box(glazeLen, cab.h - 0.1, 0.02, M.glass, glazeX0 + glazeLen / 2, cy, s * (cab.z - 0.05)));
    for (let i = 0; i <= 3; i++) {
      cabin.add(box(0.06, cab.h, 0.08, M.frame, glazeX0 + (glazeLen * i) / 3, cy, s * (cab.z - 0.05)));
    }
  }
  cabin.add(box(0.02, cab.h - 0.1, cab.z * 2, M.glass, cab.x1 - 0.05, cy, 0));
  for (const z of [-cab.z, -0.5, 0.5, cab.z]) cabin.add(box(0.08, cab.h, 0.06, M.frame, cab.x1 - 0.05, cy, z * 0.98));
  // Head beam
  cabin.add(box(cab.x1 - cab.x0, 0.12, cab.z * 2, M.frame, cx, cab.y0 + cab.h - 0.06, 0));

  // Interior hint (visible through the glass)
  cabin.add(box(cab.x1 - cab.x0 - 0.2, 0.02, cab.z * 2 - 0.2, M.interiorFloor, cx, cab.y0 + 0.02, 0));
  const sofa = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.45, 2.4, 3, 0.08), M.sofa);
  sofa.position.set(1.4, cab.y0 + 0.25, -0.5); cabin.add(sofa);
  const kitchen = box(2.0, 0.92, 0.6, M.cladding, -0.6, cab.y0 + 0.46, 1.6); cabin.add(kitchen);
  const table = box(0.8, 0.05, 0.8, M.interiorFloor, 0.3, cab.y0 + 0.72, -0.5); cabin.add(table);
  const lamp = new THREE.PointLight(0xffc98a, 6, 6, 2); lamp.position.set(0.2, cab.y0 + 2.0, 0); cabin.add(lamp);
  boat.add(cabin);

  /* ---------- Bow railing ---------- */
  const railGroup = new THREE.Group(); railGroup.name = 'Railing';
  const railY = deckY + 0.95;
  const railPts = [];
  for (const s of [-1, 1]) for (let x = cab.x1 + 0.3; x <= L / 2 - 0.9; x += 0.9) railPts.push([x, s * (W / 2 - 0.15)]);
  railPts.forEach(([x, z]) => railGroup.add(cyl(0.025, 0.95, M.metal, x, deckY + 0.475, z)));
  for (const s of [-1, 1]) {
    const len = L / 2 - 0.9 - (cab.x1 + 0.3);
    const r = cyl(0.03, len, M.metal, cab.x1 + 0.3 + len / 2, railY, s * (W / 2 - 0.15));
    r.rotation.z = Math.PI / 2; railGroup.add(r);
  }
  boat.add(railGroup);

  /* ---------- Roof variants ---------- */
  const roofY = cab.y0 + cab.h;
  const roofLen = cab.x1 - cab.x0 + 0.6, roofX = cx, roofW = cab.z * 2 + 0.4;

  const roofStd = group('CFG_Roof_Standard');
  roofStd.add(box(roofLen, 0.18, roofW, M.roof, roofX, roofY + 0.09, 0));
  boat.add(roofStd);

  const roofTer = group('CFG_Roof_Terrace');
  roofTer.add(box(roofLen, 0.18, roofW, M.roof, roofX, roofY + 0.09, 0));
  roofTer.add(box(roofLen - 0.15, 0.03, roofW - 0.15, M.deck, roofX, roofY + 0.195, 0));
  const balH = 1.0, balY = roofY + 0.21 + balH / 2;
  roofTer.add(box(roofLen - 0.2, balH, 0.02, M.glass, roofX, balY, roofW / 2 - 0.1));
  roofTer.add(box(roofLen - 0.2, balH, 0.02, M.glass, roofX, balY, -roofW / 2 + 0.1));
  roofTer.add(box(0.02, balH, roofW - 0.2, M.glass, roofX + roofLen / 2 - 0.1, balY, 0));
  roofTer.add(box(0.02, balH, roofW - 1.4, M.glass, roofX - roofLen / 2 + 0.1, balY, -0.6));
  for (const [x, z, len, rot] of [
    [roofX, roofW / 2 - 0.1, roofLen - 0.2, 0], [roofX, -roofW / 2 + 0.1, roofLen - 0.2, 0],
  ]) { const r = cyl(0.025, len, M.metal, x, roofY + 0.21 + balH, z); r.rotation.z = Math.PI / 2 + rot; roofTer.add(r); }
  // Stairs from stern deck
  for (let i = 0; i < 8; i++) {
    roofTer.add(box(0.28, 0.04, 0.9, M.deck, cab.x0 - 0.3 - i * 0.0 - 0.14, deckY + 0.3 + i * 0.3, 1.45 - 0));
  }
  const stringer = box(0.05, 2.7, 0.05, M.metal, cab.x0 - 0.45, deckY + 1.35, 1.0); roofTer.add(stringer);
  const stringer2 = box(0.05, 2.7, 0.05, M.metal, cab.x0 - 0.45, deckY + 1.35, 1.9); roofTer.add(stringer2);
  boat.add(roofTer);

  const roofSol = group('CFG_Roof_Solar');
  roofSol.add(box(roofLen, 0.18, roofW, M.roof, roofX, roofY + 0.09, 0));
  const pw = 1.72, pd = 1.1, nx = 4, nz = 3;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = roofX - ((nx - 1) * (pw + 0.04)) / 2 + i * (pw + 0.04);
    const z = -((nz - 1) * (pd + 0.04)) / 2 + j * (pd + 0.04);
    roofSol.add(box(pw, 0.04, pd, M.solar, x, roofY + 0.22, z));
    roofSol.add(box(pw + 0.02, 0.035, pd + 0.02, M.frame, x, roofY + 0.2, z));
  }
  boat.add(roofSol);

  /* ---------- Extras ---------- */
  const awning = group('CFG_Extra_Awning');
  const ax0 = cab.x1 + 0.2, ax1 = L / 2 - 1.2, aw = W - 0.8, ay = deckY + 2.3;
  for (const x of [ax1]) for (const z of [-aw / 2, aw / 2]) awning.add(cyl(0.03, ay - deckY, M.metal, x, (ay + deckY) / 2, z));
  const canvas = box(ax1 - ax0 + 0.2, 0.03, aw + 0.1, M.canvas, (ax0 + ax1) / 2, ay, 0);
  canvas.rotation.z = -0.04; awning.add(canvas);
  boat.add(awning);

  const ladder = group('CFG_Extra_Ladder');
  ladder.add(box(0.9, 0.06, 2.4, M.deck, -L / 2 - 0.4, 0.25, 0));
  for (const z of [-1.1, 1.1]) ladder.add(box(0.9, 0.08, 0.06, M.metal, -L / 2 - 0.4, 0.2, z));
  for (const z of [-0.25, 0.25]) ladder.add(cyl(0.02, 1.4, M.metal, -L / 2 - 0.82, 0.05, z));
  for (let i = 0; i < 3; i++) ladder.add(box(0.04, 0.03, 0.5, M.metal, -L / 2 - 0.82, -0.5 + i * 0.3, 0));
  boat.add(ladder);

  const led = group('CFG_Extra_LED');
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(L + 5, W + 5), M.ledGlow);
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.012; glow.renderOrder = 2;
  led.add(glow);
  const ledLight = new THREE.PointLight(0x3fd7ff, 8, 9, 2); ledLight.position.set(0, -0.2, 0); led.add(ledLight);
  boat.add(led);

  const hottub = group('CFG_Extra_HotTub');
  const tub = new THREE.Mesh(new RoundedBoxGeometry(2.1, 0.6, 1.9, 4, 0.14), M.roof);
  tub.position.set(roofX + 1.6, roofY + 0.5, 0); hottub.add(tub);
  const tubWater = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.6), M.tubWater);
  tubWater.rotation.x = -Math.PI / 2; tubWater.position.set(roofX + 1.6, roofY + 0.77, 0); hottub.add(tubWater);
  boat.add(hottub);

  // Shadows
  boat.traverse((o) => { if (o.isMesh) { o.castShadow = !o.material.transparent; o.receiveShadow = true; } });
  glow.castShadow = false; glow.receiveShadow = false;
  return boat;
}

/* ---------- helpers ---------- */
function group(name) { const g = new THREE.Group(); g.name = name; return g; }

function box(w, h, d, mat, x, y, z) {
  const geo = new THREE.BoxGeometry(w, h, d);
  planarUV(geo);
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}
function cyl(r, h, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), mat);
  m.position.set(x, y, z);
  return m;
}

function roundedHullShape(L, W, r) {
  const s = new THREE.Shape();
  const x0 = -L / 2, x1 = L / 2, z = W / 2;
  const bow = W * 0.55;                 // length of the rounded bow
  s.moveTo(x0 + r, -z);
  s.lineTo(x1 - bow, -z);
  s.bezierCurveTo(x1 - bow * 0.35, -z, x1, -z * 0.55, x1, 0);
  s.bezierCurveTo(x1, z * 0.55, x1 - bow * 0.35, z, x1 - bow, z);
  s.lineTo(x0 + r, z);
  s.quadraticCurveTo(x0, z, x0, z - r);
  s.lineTo(x0, -z + r);
  s.quadraticCurveTo(x0, -z, x0 + r, -z);
  return s;
}

function extrudeUp(shape, height, mat, { bevel = 0 } = {}) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 32,
  });
  geo.rotateX(-Math.PI / 2);          // extrude direction → +Y
  geo.translate(0, bevel, 0);
  geo.computeVertexNormals();
  planarUV(geo);
  return new THREE.Mesh(geo, mat);
}

/* World-space UVs in metres, chosen by face normal — textures tile at 1 m. */
function planarUV(geo) {
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; }
    uv[i * 2] = u; uv[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

function makeMaterials() {
  const std = (name, p) => Object.assign(new THREE.MeshStandardMaterial(p), { name });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x1a222a, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.38,
    envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide,
  });
  glass.name = 'MAT_Glass';
  const glowTex = radialTexture();
  return {
    hull: std('MAT_Hull_Paint', { color: 0xeceae4, roughness: 0.25 }),
    cladding: std('MAT_Cabin_Cladding', { color: 0xf2f2ef, roughness: 0.6 }),
    deck: std('MAT_Deck', { color: 0x8d8f90, roughness: 0.8 }),
    roof: std('MAT_Roof', { color: 0xe9e9e6, roughness: 0.5 }),
    fender: std('MAT_Fender', { color: 0x1b1b1c, roughness: 0.6 }),
    frame: std('MAT_Frame', { color: 0x2a2b2d, roughness: 0.35, metalness: 0.6 }),
    metal: std('MAT_Stainless', { color: 0xd8dadc, roughness: 0.18, metalness: 1.0 }),
    solar: std('MAT_Solar', { color: 0x0d1830, roughness: 0.12, metalness: 0.4 }),
    canvas: std('MAT_Canvas', { color: 0xe8e2d4, roughness: 0.9, side: THREE.DoubleSide }),
    interiorFloor: std('MAT_Interior_Floor', { color: 0xc9a77d, roughness: 0.6 }),
    sofa: std('MAT_Sofa', { color: 0x9a948a, roughness: 0.95 }),
    glass,
    tubWater: new THREE.MeshStandardMaterial({ color: 0x3fc6d8, roughness: 0.05, emissive: 0x0c4a55, emissiveIntensity: 0.6 }),
    ledGlow: new THREE.MeshBasicMaterial({ map: glowTex, color: 0x3fd7ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  };
}

function radialTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(128, 128, 10, 128, 128, 128);
  grd.addColorStop(0, 'rgba(255,255,255,0.9)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
