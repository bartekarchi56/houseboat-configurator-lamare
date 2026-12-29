/* Writes the list of code files into index.html, so the browser fetches them all at once instead of
   finding them one inside the other. Run it after adding, renaming or removing an import:
     node scripts/preload.mjs            (THREE_DIR=<three@0.160.0 folder> reads three.js from disk) */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const page = path.join(root, 'index.html'), html = await readFile(page, 'utf8');
const map = JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports, CDN = map.three.replace(/build\/.*/, '');
const read = async (url) => (!url.startsWith('http') ? readFile(path.join(root, url), 'utf8')
  : process.env.THREE_DIR ? readFile(path.join(process.env.THREE_DIR, url.slice(CDN.length)), 'utf8') : (await fetch(url)).text());
const find = (spec, from) => {
  if (spec.startsWith('.')) return from.startsWith('http') ? new URL(spec, from).href : path.posix.join(path.posix.dirname(from), spec);
  const key = Object.keys(map).filter((k) => spec === k || k.endsWith('/') && spec.startsWith(k)).sort((a, b) => b.length - a.length)[0];
  if (!key) throw new Error(`unknown import ${spec} in ${from}`);
  return map[key] + spec.slice(key.length);
};
const seen = new Set();
async function walk(url) {
  if (seen.has(url)) return; seen.add(url);
  const code = await read(url);
  if (url === map.three) return;
  for (const m of code.matchAll(/^\s*(?:import|export)\b[^'";]*?\bfrom\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm)) await walk(find(m[1] ?? m[2], url));
}
for (const start of ['src/main.js', 'config/lamare.js', 'config/lang-lamare.js']) await walk(start);
const lines = [`  <link rel="preconnect" href="${new URL(CDN).origin}" crossorigin>`, ...[...seen].map((u) => `  <link rel="modulepreload" href="${u}">`)].join('\n');
const next = html.replace(/<!-- preload -->[\s\S]*?<!-- \/preload -->/, `<!-- preload -->\n${lines}\n  <!-- /preload -->`);
if (!next.includes(lines)) throw new Error('index.html has no <!-- preload --> block');
await writeFile(page, next); console.log(seen.size, 'files');
