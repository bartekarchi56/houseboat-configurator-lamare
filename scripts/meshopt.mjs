/* Make packed models (models/*.gltf.json) about 3 times smaller for the download, or open them up again.
     npm i --no-save meshoptimizer@0.20.0
     node scripts/meshopt.mjs pack   models/a.gltf.json …    (skips files that are packed already)
     node scripts/meshopt.mjs unpack models/a.gltf.json …    (before a script that edits the geometry)
   Uses EXT_meshopt_compression, which the viewer's GLTFLoader decodes. Positions are rounded to
   1/16384 m (0.06 mm), texture coordinates to 1/8192 and normals to 1/1024; nothing else changes. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const dir = process.env.MESHOPT || createRequire(import.meta.url).resolve('meshoptimizer');
const { MeshoptEncoder, MeshoptDecoder } = await import(pathToFileURL(dir).href);
await MeshoptEncoder.ready; await MeshoptDecoder.ready;

const EXT = 'EXT_meshopt_compression', PRE = 'data:application/octet-stream;base64,';
const SIZE = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }, N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const GRID = { POSITION: 16384, NORMAL: 1024, TEXCOORD_0: 8192, TEXCOORD_1: 65536 };
/* All embedded buffers as one; the plain buffer views then point into that (a file can have more than one) */
function bin(j) {
  const parts = j.buffers.filter((b) => b.uri).map((b) => { if (!b.uri.startsWith('data:')) throw new Error('external buffer'); return Buffer.from(b.uri.slice(b.uri.indexOf(',') + 1), 'base64'); });
  if (j.extensionsUsed?.includes(EXT)) { if (parts.length > 1) throw new Error('unexpected second packed buffer'); return parts[0]; }
  const [all, at] = join(parts);
  for (const v of j.bufferViews) { v.byteOffset = (v.byteOffset ?? 0) + at[v.buffer]; v.buffer = 0; }
  return all;
}
const join = (chunks) => { const out = []; let o = 0; const at = chunks.map((c) => { const p = o; out.push(c); o += c.length; const pad = -o & 3; if (pad) { out.push(Buffer.alloc(pad)); o += pad; } return p; }); return [Buffer.concat(out), at]; };

const [, , mode, ...files] = process.argv;
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(f)), src = bin(j), before = fs.statSync(f).size;
  const packed = j.extensionsUsed?.includes(EXT);
  if ((mode === 'pack') === !!packed) { console.log('skip', f); continue; }
  if (mode === 'pack') {
    // drop data no mesh uses any more (left behind by geometry fixes)
    const kept = [], idx = new Map(), keep = (i) => { if (!idx.has(i)) { idx.set(i, kept.length); kept.push(j.accessors[i]); } return idx.get(i); };
    for (const m of j.meshes) for (const p of m.primitives) {
      for (const k of Object.keys(p.attributes)) p.attributes[k] = keep(p.attributes[k]);
      if (p.indices != null) p.indices = keep(p.indices);
    }
    const vs = [...new Set(kept.map((a) => a.bufferView))]; j.bufferViews = vs.map((i) => j.bufferViews[i]);
    kept.forEach((a) => { a.bufferView = vs.indexOf(a.bufferView); }); j.accessors = kept;
    if (j.animations || j.skins || j.images?.some((i) => i.bufferView != null)) throw new Error(`${f}: animations, skins and embedded images are not handled`);
    const use = new Map();
    for (const m of j.meshes) for (const p of m.primitives) {
      if ((p.mode ?? 4) !== 4) throw new Error(`${f}: only triangles`);
      for (const [k, a] of Object.entries(p.attributes)) use.set(a, k);
      if (p.indices != null) use.set(p.indices, 'INDEX');
    }
    const views = j.bufferViews.map(() => null);
    j.accessors.forEach((a, i) => {
      if (a.byteOffset || a.sparse || views[a.bufferView]) throw new Error(`${f}: accessor ${i} shares its buffer view`);
      const v = j.bufferViews[a.bufferView], stride = SIZE[a.componentType] * N[a.type], kind = use.get(i);
      if (v.byteStride && v.byteStride !== stride) throw new Error(`${f}: interleaved`);
      const raw = new Uint8Array(src.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + a.count * stride));
      let filter;
      if (a.componentType === 5126 && GRID[kind]) {
        const q = new Float32Array(raw.buffer); let g = GRID[kind];
        const top = q.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
        while (top * g > 0x7ffffe) g /= 2;             // very large values: as fine as a float holds anyway
        for (let k = 0; k < q.length; k++) q[k] = Math.round(q[k] * g) / g + 0;
        filter = 'EXPONENTIAL';                         // whole numbers with a fixed exponent: exact on the grid, small to store
        const ints = new Int32Array(q.length), e = -Math.log2(g);
        for (let k = 0; k < q.length; k++) { const n = Math.round(q[k] * g); if (Math.abs(n) > 0x7fffff) throw new Error(`${f}: value out of range`); ints[k] = (e << 24) | (n & 0xffffff); }
        if (a.min) { const n = N[a.type]; a.min = a.min.map((_, c) => { let m = Infinity; for (let k = c; k < q.length; k += n) m = Math.min(m, q[k]); return m; }); a.max = a.max.map((_, c) => { let m = -Infinity; for (let k = c; k < q.length; k += n) m = Math.max(m, q[k]); return m; }); }
        raw.set(new Uint8Array(ints.buffer));
      }
      const tri = kind === 'INDEX';
      views[a.bufferView] = { data: Buffer.from(MeshoptEncoder.encodeGltfBuffer(raw, a.count, stride, tri ? 'TRIANGLES' : 'ATTRIBUTES')), count: a.count, stride, mode: tri ? 'TRIANGLES' : 'ATTRIBUTES', filter };
    });
    const [out, at] = join(views.map((v) => v.data));
    let o = 0;
    j.bufferViews.forEach((v, i) => {
      const e = views[i], len = e.count * e.stride;
      v.extensions = { [EXT]: { buffer: 0, byteOffset: at[i], byteLength: e.data.length, byteStride: e.stride, count: e.count, mode: e.mode, ...(e.filter && { filter: e.filter }) } };
      v.buffer = 1; v.byteOffset = o; v.byteLength = len; o += (len + 3) & ~3;
    });
    j.buffers = [{ byteLength: out.length, uri: PRE + out.toString('base64') }, { byteLength: o, extensions: { [EXT]: { fallback: true } } }];
    for (const k of ['extensionsUsed', 'extensionsRequired']) j[k] = [...new Set([...(j[k] ?? []), EXT])];
  } else {
    const [out, at] = join(j.bufferViews.map((v) => {
      const e = v.extensions[EXT], t = new Uint8Array(e.count * e.byteStride);
      MeshoptDecoder.decodeGltfBuffer(t, e.count, e.byteStride, src.subarray(e.byteOffset, e.byteOffset + e.byteLength), e.mode, e.filter);
      return Buffer.from(t);
    }));
    j.bufferViews.forEach((v, i) => { delete v.extensions; v.buffer = 0; v.byteOffset = at[i]; });
    j.buffers = [{ byteLength: out.length, uri: PRE + out.toString('base64') }];
    for (const k of ['extensionsUsed', 'extensionsRequired']) { j[k] = (j[k] ?? []).filter((x) => x !== EXT); if (!j[k].length) delete j[k]; }
  }
  fs.writeFileSync(f, JSON.stringify(j));
  console.log(f, (before / 1e6).toFixed(2), '->', (fs.statSync(f).size / 1e6).toFixed(2), 'MB');
}
