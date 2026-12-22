/* Copies the configurator into a website as one self-contained folder (no CDN: the libraries go into vendor/).
   node scripts/deploy/to-site.mjs <target folder> <node_modules with three 0.160.0, three-mesh-bvh 0.7.6, three-gpu-pathtracer 0.0.23> [--noindex] */
import fs from 'node:fs'; import path from 'node:path';
const [, , out, nm, ...flags] = process.argv;
if (!out || !nm) throw new Error('usage: to-site.mjs <target> <node_modules> [--noindex]');
const root = path.resolve(import.meta.dirname, '../..');
const want = { three: '0.160.0', 'three-mesh-bvh': '0.7.6', 'three-gpu-pathtracer': '0.0.23' };
for (const [p, v] of Object.entries(want)) {
  const have = JSON.parse(fs.readFileSync(path.join(nm, p, 'package.json'))).version;
  if (have !== v) throw new Error(`${p}: ${have}, need ${v}`);
}
if (fs.existsSync(out) && !fs.existsSync(path.join(out, 'src/engine'))) throw new Error(`${out} exists and is not a configurator folder`);
fs.rmSync(out, { recursive: true, force: true });
for (const d of ['src', 'styles', 'config', 'assets', 'models', 'panoramas']) fs.cpSync(path.join(root, d), path.join(out, d), { recursive: true });

// only the library files that are really imported
const map = { three: 'three/build/three.module.js', 'three-mesh-bvh': 'three-mesh-bvh/src/index.js', 'three-gpu-pathtracer': 'three-gpu-pathtracer/src/index.js' };
const seen = new Set();
const resolve = (spec, from) => {
  if (map[spec]) return map[spec];
  const m = /^three\/(?:addons|examples\/jsm)\/(.+)$/.exec(spec);
  if (m) return `three/examples/jsm/${m[1]}`;
  return spec.startsWith('.') && from ? path.posix.join(path.posix.dirname(from), spec) : null;
};
const specs = (code) => [...code.matchAll(/(?:from\s*|import\s*\(\s*|import\s*)['"]([^'"]+)['"]/g)].map((m) => m[1]);
const take = (rel) => {
  if (!rel || seen.has(rel)) return;
  const f = path.join(nm, rel);
  if (!fs.existsSync(f)) { if (rel.endsWith('.js')) console.warn('not found', rel); return; }
  seen.add(rel); fs.mkdirSync(path.dirname(path.join(out, 'vendor', rel)), { recursive: true }); fs.copyFileSync(f, path.join(out, 'vendor', rel));
  specs(fs.readFileSync(f, 'utf8')).forEach((s) => take(resolve(s, rel)));
};
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const f = path.join(d, e.name);
  if (e.isDirectory()) walk(f); else if (f.endsWith('.js')) specs(fs.readFileSync(f, 'utf8')).filter((s) => !s.startsWith('.')).forEach((s) => take(resolve(s))); });
walk(path.join(root, 'src'));
for (const p of Object.keys(want)) fs.copyFileSync(path.join(nm, p, 'LICENSE'), path.join(out, 'vendor', p, 'LICENSE'));

let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const [p, v] of Object.entries(want)) html = html.replaceAll(`https://cdn.jsdelivr.net/npm/${p}@${v}/`, `./vendor/${p}/`);
if (html.includes('cdn.jsdelivr')) throw new Error('CDN address left in index.html');
if (flags.includes('--noindex')) html = html.replace('<meta name="color-scheme"', '<meta name="robots" content="noindex, nofollow">\n  <meta name="color-scheme"');
fs.writeFileSync(path.join(out, 'index.html'), html);
console.log(`${out}: ${seen.size} library files`);
