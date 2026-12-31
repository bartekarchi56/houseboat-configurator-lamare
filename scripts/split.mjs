/* Faster first picture: takes the parts that the standard boat does not show (other curtains, taps, lamps, handles, floor plans in
   the same file …) out of a packed model file into <name>-later.gltf.json, which the viewer downloads after the boat is on screen.
   Nothing gets simpler or smaller, it only arrives in a better order.
     node scripts/split.mjs            splits every room and floor plan file that is not split yet (after meshopt.mjs pack)
   A script that edits geometry needs the whole file: build it again, or take it from git before the split.
   Which parts wait: scripts/later.json { file: [part names] }, written by scripts/later.js from the standard choices. */
import fs from 'node:fs';
const EXT = 'EXT_meshopt_compression', PRE = 'data:application/octet-stream;base64,', MIN = 20000;
const list = JSON.parse(fs.readFileSync(new URL('./later.json', import.meta.url))), dir = new URL('../models/', import.meta.url);
const norm = (n = '') => n.trim().replace(/[.\s_-]?\d{3}$/, '').replace(/[\s.\-]+/g, '_').toLowerCase();   // like src/engine/applier.js
const raw = (j) => { const u = j.buffers[0].uri; return Buffer.from(u.slice(u.indexOf(',') + 1), 'base64'); };

/* A file with only the nodes `keep` allows; parents of kept nodes stay as empty holders */
function pick(j, src, keep) {
  const nodes = [], meshes = [], mats = [], texs = [], imgs = [], samps = [], accs = [], views = [], bytes = []; let at = 0, open = 0;
  const once = (to, map = new Map()) => (from, i, f) => { if (i == null) return i; if (!map.has(i)) { map.set(i, to.length); to.push(null); to[map.get(i)] = f(structuredClone(from[i])); } return map.get(i); };
  const N = once(nodes), M = once(meshes), T = once(mats), X = once(texs), I = once(imgs), S = once(samps), A = once(accs), V = once(views);
  const view = (v) => { const e = v.extensions[EXT], d = src.subarray(e.byteOffset, e.byteOffset + e.byteLength); e.byteOffset = at; bytes.push(d); at += d.length; const pad = -at & 3; if (pad) { bytes.push(Buffer.alloc(pad)); at += pad; }
    v.byteOffset = open; open += (v.byteLength + 3) & ~3; return v; };
  const acc = (a) => { a.bufferView = V(j.bufferViews, a.bufferView, view); return a; };
  const tex = (t) => { t.source = I(j.images, t.source, (x) => x); t.sampler = S(j.samplers, t.sampler, (x) => x); return t; };
  const mat = (m) => { const walk = (o) => { for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object') { if (/texture$/i.test(k) && v.index != null) v.index = X(j.textures, v.index, tex); walk(v); } }; walk(m); return m; };
  const mesh = (m) => { for (const p of m.primitives) { for (const k in p.attributes) p.attributes[k] = A(j.accessors, p.attributes[k], acc); if (p.indices != null) p.indices = A(j.accessors, p.indices, acc); if (p.material != null) p.material = T(j.materials, p.material, mat); } return m; };
  const go = (i, inside) => { const n = j.nodes[i], what = keep(n, inside); if (what === 'drop') return null;
    const kids = (n.children ?? []).map((c) => go(c, inside || what === 'all')).filter((c) => c != null);
    if (what === 'holder' && !kids.length) return null;
    return N(j.nodes, i, (c) => { if (what === 'holder') delete c.mesh; if (kids.length) c.children = kids; else delete c.children; if (c.mesh != null) c.mesh = M(j.meshes, c.mesh, mesh); return c; }); };
  const roots = j.scenes[0].nodes.map((i) => go(i, false)).filter((i) => i != null); const data = Buffer.concat(bytes), out = {};
  for (const k of Object.keys(j)) out[k] = j[k];
  Object.assign(out, { scenes: [{ ...j.scenes[0], nodes: roots }], nodes, meshes, materials: mats, textures: texs, images: imgs, samplers: samps, accessors: accs, bufferViews: views,
    buffers: [{ byteLength: data.length, uri: PRE + data.toString('base64') }, { byteLength: open, extensions: { [EXT]: { fallback: true } } }] });
  for (const k of ['textures', 'images', 'samplers']) if (!out[k].length) delete out[k];
  return out;
}
/* The room the parts of a file take, in the file's own coordinates */
function box(j) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const mul = (a, b) => { const r = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) r[c * 4 + i] += a[k * 4 + i] * b[c * 4 + k]; return r; };
  const local = (n) => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], s = n.scale ?? [1, 1, 1], t = n.translation ?? [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, ...t, 1]; };
  const go = (i, m) => { const n = j.nodes[i], w = mul(m, local(n));
    if (n.mesh != null) for (const p of j.meshes[n.mesh].primitives) { const a = j.accessors[p.attributes.POSITION]; for (let c = 0; c < 8; c++) { const v = [0, 1, 2].map((k) => (c >> k & 1 ? a.max : a.min)[k]); for (let k = 0; k < 3; k++) { const q = w[k] * v[0] + w[4 + k] * v[1] + w[8 + k] * v[2] + w[12 + k]; lo[k] = Math.min(lo[k], q); hi[k] = Math.max(hi[k], q); } } }
    (n.children ?? []).forEach((c) => go(c, w)); };
  j.scenes[0].nodes.forEach((i) => go(i, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])); return { min: lo, max: hi };
}
const mb = (n) => (n / 1e6).toFixed(2);
for (const [f, names] of Object.entries(list)) {
  const a = new URL(f, dir), b = new URL(f.replace('.gltf.json', '-later.gltf.json'), dir);
  const j = JSON.parse(fs.readFileSync(a)), split = !!j.scenes[0].extras?.laterBox;
  if (split) { console.log('split already', f); continue; }
  if (!j.extensionsUsed?.includes(EXT)) { console.log('not packed, skipped', f); continue; }
  const src = raw(j), late = new Set(names), is = (n) => late.has(norm(n.name));
  const second = pick(j, src, (n, inside) => (inside || is(n) ? 'all' : 'holder'));
  if (!second.nodes.length || second.buffers[0].byteLength < MIN) { fs.rmSync(b, { force: true }); continue; }
  const first = pick(j, src, (n) => (is(n) ? 'drop' : 'all')); first.scenes[0].extras = { laterBox: box(second) };
  fs.writeFileSync(b, JSON.stringify(second)); fs.writeFileSync(a, JSON.stringify(first));
  console.log(f, mb(fs.statSync(a).size), '+ later', mb(fs.statSync(b).size), 'MB');
}
