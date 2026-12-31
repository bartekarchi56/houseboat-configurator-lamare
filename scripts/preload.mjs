/* Writes into index.html: the list of code files, so the browser fetches them all at once instead of finding them one inside
   the other, and the version of every file (?v=<content>), so a browser never mixes files of an earlier visit with new ones:
   code through the import map, styles in their links, models and light through src/versions.js.
     node scripts/preload.mjs            before every push (THREE_DIR=<three@0.160.0 folder> reads three.js from disk)
     node scripts/preload.mjs --check    changes nothing, says whether the files on disk match their versions */
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CHECK = process.argv.includes('--check');
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const page = path.join(root, 'index.html'), html = await readFile(page, 'utf8');
const hash = (data) => createHash('sha256').update(data).digest('hex').slice(0, 8);
const list = async (dir, ok) => (await readdir(path.join(root, dir), { recursive: true })).map((f) => path.posix.join(dir, f.split(path.sep).join('/'))).filter((f) => ok.test(f)).sort();

/* Data files → src/versions.js */
const data = {};
for (const f of [...await list('models', /\.(json|glb)$/), ...await list('assets/look', /./), ...await list('assets/drive/sounds', /\.mp3$/), 'styles/drive.css', 'assets/drive/trees.webp']) data[f] = hash(await readFile(path.join(root, f)));
const versions = `/* Written by scripts/preload.mjs */\nexport default ${JSON.stringify(data, null, 1)};\n`;

/* Code files → import map */
const v = {};
for (const f of [...await list('src', /\.js$/), ...await list('config', /\.js$/)]) v[f] = hash(f === 'src/versions.js' ? versions : await readFile(path.join(root, f)));
v['src/versions.js'] = hash(versions);
const libs = Object.fromEntries(Object.entries(JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports).filter(([k]) => !k.startsWith('./')));
const map = { ...libs, ...Object.fromEntries(Object.keys(v).sort().map((f) => [`./${f}`, `./${f}?v=${v[f]}`])) };

/* The files the page needs at once */
const CDN = libs.three.replace(/build\/.*/, '');
const read = async (url) => (url === 'src/versions.js' ? versions : !url.startsWith('http') ? readFile(path.join(root, url), 'utf8')
  : process.env.THREE_DIR ? readFile(path.join(process.env.THREE_DIR, url.slice(CDN.length)), 'utf8') : (await fetch(url)).text());
const find = (spec, from) => {
  if (spec.startsWith('.')) return from.startsWith('http') ? new URL(spec, from).href : path.posix.join(path.posix.dirname(from), spec);
  const key = Object.keys(libs).filter((k) => spec === k || k.endsWith('/') && spec.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  if (!key) throw new Error(`unknown import ${spec} in ${from}`);
  return libs[key] + spec.slice(key.length);
};
const seen = new Set();
async function walk(url) {
  if (seen.has(url)) return; seen.add(url);
  const code = await read(url);
  if (url === libs.three) return;
  for (const m of code.matchAll(/^\s*(?:import|export)\b[^'";]*?\bfrom\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm)) await walk(find(m[1] ?? m[2], url));
}
for (const start of ['src/main.js', 'config/lamare.js', 'config/lang-lamare.js']) await walk(start);
const at = (u) => (v[u] ? `${u}?v=${v[u]}` : u);
const lines = [`  <link rel="preconnect" href="${new URL(CDN).origin}" crossorigin>`, ...[...seen].map((u) => `  <link rel="modulepreload" href="${at(u)}">`)].join('\n');

let next = html.replace(/<script type="importmap">[\s\S]*?<\/script>/, () => `<script type="importmap">\n${JSON.stringify({ imports: map }, null, 1)}\n  </script>`)
  .replace(/<!-- preload -->[\s\S]*?<!-- \/preload -->/, `<!-- preload -->\n${lines}\n  <!-- /preload -->`)
  .replace(/<script type="module" src="src\/main\.js[^"]*">/, `<script type="module" src="${at('src/main.js')}">`);
for (const [whole, f] of html.matchAll(/<link rel="stylesheet" href="(styles\/[^"?]+)[^"]*">/g)) next = next.replace(whole, `<link rel="stylesheet" href="${f}?v=${hash(await readFile(path.join(root, f)))}">`);
if (!next.includes(lines) || !next.includes(at('src/main.js') + '"></script>')) throw new Error('index.html has no <!-- preload --> block or main script');

const old = await readFile(path.join(root, 'src/versions.js'), 'utf8').catch(() => '');
if (CHECK) {
  if (next !== html || old !== versions) { console.error('Files changed since the last run: node scripts/preload.mjs'); process.exit(1); }
  console.log('up to date');
} else { await writeFile(path.join(root, 'src/versions.js'), versions); await writeFile(page, next); console.log(seen.size, 'files at once,', Object.keys(v).length + Object.keys(data).length, 'versions'); }
