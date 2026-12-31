/* Test drive, fishing: what bites, and how it looks. Every fish is a body drawn from a few numbers with a painted skin;
   lengths in cm, k: weight in kg = k × length³ / 100 000. */
import * as THREE from 'three';

/* name (English, translated on screen), how often, length from to, k, height and width of the body as a share of its length, skin */
export const KINDS = [
  { id: 'perch', name: 'Perch', often: 22, cm: [18, 42], k: 1.3, h: 0.30, w: 0.15, back: '#2f3d1c', side: '#a39c4c', belly: '#efe7c6', fin: '#d8552b', bars: 6, spiny: true },
  { id: 'roach', name: 'Roach', often: 19, cm: [16, 35], k: 1.1, h: 0.29, w: 0.12, back: '#4b626b', side: '#c3cfd0', belly: '#f4f3ea', fin: '#cf4a2c', eye: '#d8482a' },
  { id: 'bream', name: 'Bream', often: 14, cm: [30, 62], k: 1.2, h: 0.40, w: 0.11, back: '#4a4227', side: '#a88f55', belly: '#e6d8ae', fin: '#4b4536' },
  { id: 'pike', name: 'Pike', often: 13, cm: [50, 108], k: 0.72, h: 0.17, w: 0.12, back: '#33451f', side: '#6f7f38', belly: '#ece8c9', fin: '#a2673a', spots: '#cfd08a', aft: true, snout: true },
  { id: 'zander', name: 'Zander', often: 9, cm: [42, 88], k: 0.9, h: 0.20, w: 0.13, back: '#4a5340', side: '#98a083', belly: '#eeece0', fin: '#8b8a68', bars: 9, faint: true, spiny: true },
  { id: 'tench', name: 'Tench', often: 7, cm: [28, 52], k: 1.4, h: 0.29, w: 0.16, back: '#2c3a1c', side: '#6c7032', belly: '#c3a85a', fin: '#2f3520', eye: '#d8482a' },
  { id: 'carp', name: 'Carp', often: 7, cm: [45, 86], k: 1.8, h: 0.33, w: 0.19, back: '#4f3a1c', side: '#a87c38', belly: '#e8cf94', fin: '#8a4f28', scales: 2.2 },
  { id: 'wels', name: 'Wels catfish', often: 3.5, cm: [95, 178], k: 0.8, h: 0.18, w: 0.18, back: '#23262a', side: '#4b4e4b', belly: '#c9c4b3', fin: '#2c2d2f', spots: '#2a2c2d', whiskers: true, eel: true },
  { id: 'gold', name: 'The golden fish', often: 3, cm: [24, 30], k: 1.6, h: 0.36, w: 0.19, back: '#e08a12', side: '#ffc63a', belly: '#fff0b0', fin: '#ffb02e', scales: 1.6, rare: true, say: 'It grants you three wishes. One of them could be a houseboat.' },
  { id: 'boot', name: 'An old boot', often: 3, cm: [29, 31], thing: true, say: 'Size 43. The other one must be down there too.' },
  { id: 'duck', name: 'Captain Duck', often: 3, cm: [22, 24], thing: true, say: 'He was only taking a bath.' },
];
export function pick(first) {                                                // the first one is always a real fish
  const list = KINDS.filter((k) => !first || (!k.thing && !k.rare && k.id !== 'wels')); let r = Math.random() * list.reduce((s, k) => s + k.often, 0);
  const kind = list.find((k) => (r -= k.often) < 0) ?? list[0], cm = Math.round(kind.cm[0] + (kind.cm[1] - kind.cm[0]) * Math.random() ** 1.7);
  return { kind, cm, kg: kind.thing ? 0 : Math.max(0.05, kind.k * cm ** 3 / 1e5) };
}

const mix = (a, b, t) => { const A = new THREE.Color(a), B = new THREE.Color(b); return `#${A.lerp(B, Math.min(1, Math.max(0, t))).getHexString()}`; };
function skin(k) {                                                           // u: head to tail, v: back (top) to belly
  const W = 768, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, k.back); f.addColorStop(0.24, mix(k.back, k.side, 0.55)); f.addColorStop(0.5, k.side); f.addColorStop(0.78, mix(k.side, k.belly, 0.75)); f.addColorStop(1, k.belly); g.fillStyle = f; g.fillRect(0, 0, W, H);
  if (k.bars) { g.fillStyle = k.back; for (let i = 0; i < k.bars; i++) { const x = W * (0.24 + 0.62 * i / (k.bars - 1)); for (let y = 0; y < H * 0.72; y += 3) { g.globalAlpha = (k.faint ? 0.38 : 0.95) * (1 - y / (H * 0.72)) ** 0.35; const w = W * 0.03 * (1 - y / H * 0.8); g.fillRect(x - w + 5 * Math.sin(y * 0.06 + i), y, w * 2, 3); } } }
  if (k.spots) { g.fillStyle = k.spots; for (let i = 0; i < 230; i++) { const x = W * (0.2 + 0.76 * ((i * 0.618) % 1)), y = H * (0.1 + 0.58 * ((i * 0.377) % 1)); g.globalAlpha = 0.55; g.beginPath(); g.ellipse(x, y, 7 + (i % 4) * 2, 3.4, 0, 0, 7); g.fill(); } }
  const s = 10 * (k.scales ?? 1); g.lineWidth = 1.2; for (let y = s; y < H; y += s * 0.75) for (let x = W * 0.2 + (Math.round(y / (s * 0.75)) % 2) * s / 2; x < W * 0.94; x += s) { g.globalAlpha = 0.16; g.strokeStyle = '#000'; g.beginPath(); g.arc(x, y, s * 0.55, -1.3, 1.3); g.stroke(); g.globalAlpha = 0.14; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x - 1.5, y, s * 0.5, -1.1, 1.1); g.stroke(); }
  g.globalAlpha = 0.45; g.strokeStyle = '#1a1a12'; g.lineWidth = 3; g.beginPath(); g.ellipse(W * 0.145, H * 0.5, W * 0.055, H * 0.33, 0, -1.25, 1.25); g.stroke();                                       // gill cover
  g.globalAlpha = 0.6; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, H * 0.6); g.quadraticCurveTo(W * 0.03, H * 0.64, W * (k.snout ? 0.075 : 0.045), H * 0.7); g.stroke();                              // mouth
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* the rays in a fin: fine darker lines, the shape's own metres are the picture's */
function finRays() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 8); const f = g.createLinearGradient(0, 0, 64, 0); f.addColorStop(0, 'rgba(0,0,0,.55)'); f.addColorStop(0.35, 'rgba(0,0,0,0)'); f.addColorStop(0.7, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = f; g.fillRect(0, 0, 64, 8);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(70, 1); t.rotation = 0.35; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* → { group (1 metre long, head to +x), wag(time, how much), dispose() } */
export function build(k) {
  const group = new THREE.Group(), own = [], keep = (x) => (own.push(x), x), std = (color, roughness = 0.4, metalness = 0, more) => keep(new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide, ...more })), add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(keep(geo), mat); m.position.set(x, y, z); group.add(m); return m; };
  const dispose = () => { group.removeFromParent(); own.forEach((x) => x.dispose()); };
  if (k.id === 'boot') {
    const rubber = std('#2f4a35', 0.45), sole = std('#1a1c1b', 0.8);
    const way = new THREE.CatmullRomCurve3([[-0.2, 0.32], [-0.2, 0.1], [-0.2, -0.12], [-0.17, -0.26], [-0.05, -0.32], [0.12, -0.35], [0.24, -0.355], [0.31, -0.36]].map(([x, y]) => new THREE.Vector3(x, y, 0))), R = [0.165, 0.15, 0.145, 0.16, 0.155, 0.135, 0.115, 0.02], NB = 48, MB = 24, P = [], Ix = [], T3 = new THREE.Vector3(), C3 = new THREE.Vector3();
    for (let i = 0; i <= NB; i++) { const u = i / NB; way.getPoint(u, C3); way.getTangent(u, T3); const q = u * 7, a = Math.min(6, Math.floor(q)), r = a === 6 ? 0.115 * Math.sqrt(Math.max(0, 1 - (q - 6) ** 2)) : R[a] + (R[a + 1] - R[a]) * (q - a); for (let j = 0; j <= MB; j++) { const w = j / MB * 2 * Math.PI; P.push(C3.x - T3.y * r * Math.cos(w), C3.y + T3.x * r * Math.cos(w), r * Math.sin(w)); } }
    for (let i = 0; i < NB; i++) for (let j = 0; j < MB; j++) { const a = i * (MB + 1) + j, b = a + MB + 1; Ix.push(a, b, a + 1, b, b + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(Ix); g.computeVertexNormals(); add(g, rubber); const cuff = add(new THREE.TorusGeometry(0.165, 0.014, 10, 30), rubber, -0.2, 0.31); cuff.rotation.x = Math.PI / 2;
    const s = add(new THREE.CapsuleGeometry(0.155, 0.36, 4, 20), sole, 0.0, -0.44); s.rotation.z = Math.PI / 2; s.scale.set(0.2, 1, 1); add(new THREE.BoxGeometry(0.17, 0.07, 0.24), sole, -0.2, -0.48); add(new THREE.CircleGeometry(0.16, 24).rotateX(-Math.PI / 2), std('#0b0d0c', 0.9), -0.2, 0.29);
    return { group, wag() {}, dispose };
  }
  if (k.id === 'duck') {
    const y = std('#ffd21f', 0.3), b = std('#f07a1c', 0.4), d = std('#101214', 0.2), navy = std('#1c2c4a', 0.6), wh = std('#ffffff', 0.5);
    add(new THREE.SphereGeometry(0.32, 28, 20), y).scale.set(1.2, 0.8, 0.95); const tail = add(new THREE.ConeGeometry(0.13, 0.26, 18), y, -0.37, 0.13); tail.rotation.z = 0.9; add(new THREE.SphereGeometry(0.21, 26, 18), y, 0.17, 0.36); const beak = add(new THREE.SphereGeometry(0.1, 18, 12), b, 0.38, 0.33); beak.scale.set(1.1, 0.35, 1);
    for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.032, 12, 10), d, 0.325, 0.43, 0.105 * s); const w = add(new THREE.SphereGeometry(0.18, 18, 12), y, -0.05, 0.03, 0.27 * s); w.scale.set(1.15, 0.7, 0.35); }
    add(new THREE.CylinderGeometry(0.19, 0.16, 0.07, 26), wh, 0.15, 0.585); add(new THREE.CylinderGeometry(0.165, 0.165, 0.045, 26), navy, 0.155, 0.545); const p = add(new THREE.CylinderGeometry(0.12, 0.12, 0.015, 24), d, 0.29, 0.53); p.scale.z = 1.1; p.rotation.z = -0.15; add(new THREE.SphereGeometry(0.022, 10, 8), std('#e8b63a', 0.3, 0.8), 0.33, 0.565);
    return { group, wag() {}, dispose };
  }
  const N = 34, M = 18, pos = [], uv = [], idx = [], X = (u) => 0.5 - 0.86 * u;
  /* half height of the body along its length: round head, thick shoulder, thin root of the tail */
  const prof = (u) => { const a = k.snout ? Math.min(1, 0.22 + 3.0 * u) * Math.min(1, u * 14) ** 0.5 : Math.sin(Math.min(1, u / (k.eel ? 0.2 : 0.36)) * Math.PI / 2) ** 0.62, soft = (t) => { t = Math.max(0, t); return t * t * (3 - 2 * t); }, b = k.aft ? 1 - soft((u - 0.6) / 0.4) * 0.70 : k.eel ? 1 - 0.8 * Math.max(0, (u - 0.2) / 0.8) ** 0.95 : 1 - 0.77 * (0.75 * soft((u - 0.36) / 0.64) + 0.25 * Math.max(0, (u - 0.36) / 0.64)); return a * b; };
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const u = (i / N) ** 1.15, a = j / M * 2 * Math.PI, p = prof(u), cy = Math.cos(a), sz = Math.sin(a), hump = 0.02 * Math.sin(Math.min(1, u * 1.6) * Math.PI) * (k.h > 0.28 ? 1 : 0); pos.push(X(u), k.h / 2 * p * cy + hump, k.w / 2 * p * (k.eel ? 1 - 0.4 * u : 1 - 0.25 * u) * Math.sign(sz) * Math.abs(sz) ** 0.9); uv.push(u, 0.5 + 0.5 * cy); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); body.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); body.setIndex(idx); body.computeVertexNormals();
  const glow = k.rare ? { emissive: '#ff9d00', emissiveIntensity: 0.35 } : {}, bodyMesh = add(body, std('#ffffff', 0.32, k.rare ? 0.45 : 0.12, { map: keep(skin(k)), ...glow })); bodyMesh.frustumCulled = false;
  const rays = keep(finRays()), finMat = std(k.fin, 0.5, 0, { map: rays, transparent: true, opacity: 0.95, ...glow }), fin = (pts, z = 0, tilt = 0) => { const s = new THREE.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map((p) => new THREE.Vector2(...p))); const m = add(new THREE.ShapeGeometry(s, 8), finMat, 0, 0, z); m.rotation.x = tilt; return m; };
  const at = (u, s) => k.h / 2 * prof(u) * s * 0.92, D = (u0, u1, up, s = 1) => fin([[X(u0), at(u0, s)], [X(u0 + (u1 - u0) * 0.25), at(u0, s) + up * s], [X(u0 + (u1 - u0) * 0.7), at(u1, s) + up * 0.72 * s], [X(u1), at(u1, s)]]);
  if (k.spiny) { D(0.26, 0.54, 0.085); D(0.57, 0.78, 0.06); } else if (k.aft) D(0.72, 0.9, 0.075); else if (k.eel) D(0.22, 0.29, 0.05); else D(0.34, k.scales ? 0.72 : 0.56, k.h * 0.27);
  if (k.eel) D(0.46, 0.96, 0.035, -1); else D(k.aft ? 0.73 : 0.64, k.id === 'bream' ? 0.9 : 0.83, 0.06, -1); D(0.42, 0.5, 0.06, -1);
  const r = at(1, 1), T = k.eel ? 0.075 : Math.max(0.1, k.h * 0.42), tail = fin([[X(1) + 0.02, r], [X(1) - 0.06, T * 0.75], [-0.5, T], [-0.47, T * 0.3], [k.eel ? -0.5 : -0.445, 0], [-0.47, -T * 0.3], [-0.5, -T], [X(1) - 0.06, -T * 0.75], [X(1) + 0.02, -r]]);
  for (const s of [-1, 1]) { const z = k.w / 2 * prof(0.2) * 0.9 * s, m = fin([[0, 0], [-0.05, 0.02], [-0.12, -0.02], [-0.09, -0.055], [0, -0.02]], z); m.position.set(X(0.2), -k.h * 0.12, z); m.rotation.y = 0.5 * s; const e = X(k.snout ? 0.1 : 0.075), h = k.h / 2 * prof(0.08) * 0.42, ez = k.w / 2 * prof(0.08) * 0.86 * s, q = k.eel ? 0.008 : 0.017; add(new THREE.SphereGeometry(q, 14, 10), std(k.eye ?? '#d9b650', 0.25), e, h, ez); add(new THREE.SphereGeometry(q * 0.66, 12, 8), std('#07080a', 0.1), e + 0.001, h, ez + q * 0.45 * s);
    if (k.whiskers) { const w = new THREE.CatmullRomCurve3([[0.46, -0.01, 0.05 * s], [0.52, 0.03, 0.12 * s], [0.47, 0.0, 0.2 * s], [0.38, -0.04, 0.24 * s]].map((p) => new THREE.Vector3(...p))); add(new THREE.TubeGeometry(w, 16, 0.0035, 6), std('#2b2d2e', 0.6)); } }
  /* the body bends, more towards the tail */
  const parts = group.children.map((m) => ({ m, P: m.geometry.attributes.position, at: m.geometry.attributes.position.array.slice(), x: m.position.x, z: m.position.z, body: m === bodyMesh, tail: m === tail }));
  return { group, dispose, wag(t, k2) { for (const p of parts) { const small = !p.body && p.at.length < 400 && p.x !== 0; if (small) { p.m.position.z = p.z + bend(p.x, t, k2); continue; } const A = p.P.array; for (let i = 0; i < A.length; i += 3) A[i + 2] = p.at[i + 2] + bend(p.at[i], t, k2); p.P.needsUpdate = true; } } };
}
const bend = (x, t, k) => { const u = 0.5 - x; return k * (0.02 + 0.13 * u * u) * Math.sin(t - u * 4.2); };
