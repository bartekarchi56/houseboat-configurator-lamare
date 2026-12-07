/* Water plates for the PDF: writes the Blender jobs for every model's exterior PDF views
   (the same views as src/ui/pdf.js: exterior, side, bow and the mirrored stern view), runs
   render_plates.py, and writes assets/plates/plates.json, which the page reads.
   node scripts/plates/plates.mjs [blender-python] [--samples 48] [--width 3000] [--skip 1] [--only modern-proline-10 | pano]
   The page uses a plate only while the view's camera still matches it, so re-run this after
   changing a model's exterior cameras or its waterline. */
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const MODELS = ['modern-proline-10', 'modern-proline-11', 'modern-proline-15'];
const CAPTURE_FOV = 35, MARGIN = 1.35, ASPECT = 3 / 2;   // stage.js: lensFor(3 / 2), CAPTURE_ASPECT
const args = process.argv.slice(2);
const py = args[0] && !args[0].startsWith('--') ? args.shift() : 'python3';
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const pass = args.filter((a, i) => a !== '--only' && args[i - 1] !== '--only');

export function plateViews(model) {
  const c = model.cameras ?? {}, e = c.exterior;
  const out = [];
  for (const id of ['exterior', 'side', 'bow']) if (c[id]) out.push({ id, pos: c[id].pos, target: c[id].target });
  if (e) out.push({ id: 'stern', pos: [-e.pos[0], e.pos[1], -e.pos[2]], target: [-e.target[0], e.target[1], -e.target[2]] });
  return out;
}

const fovY = 2 * Math.atan(Math.tan((CAPTURE_FOV / 2) * Math.PI / 180) * MARGIN) * 180 / Math.PI;
const jobs = [], index = { fovY, aspect: ASPECT, models: {} };
for (const id of MODELS) {
  const model = (await import(path.join(ROOT, 'config/models', id + '.js'))).default;
  const waterY = model.waterline ?? 0.4;
  index.models[id] = { waterY, views: {} };
  for (const v of plateViews(model)) {
    index.models[id].views[v.id] = { file: `assets/plates/${id}/${v.id}.jpg`, pos: v.pos, target: v.target };
    if (!only || only === id) jobs.push({ name: `${id}/${v.id}`, pos: v.pos, target: v.target, fovY, aspect: ASPECT, waterY });
  }
}
// One 360° lake for the interior shots (seen through the windows), shared by all models: the
// water level is the same and the eye height inside is about 2.1 m above it
const PANO = { pos: [0.5, 2.5, 0], waterY: 0.4 };
index.pano = { file: 'assets/plates/pano.jpg', pos: PANO.pos, waterY: PANO.waterY };
if (!only || only === 'pano') jobs.push({ name: 'pano', pano: true, pos: PANO.pos, target: PANO.pos, waterY: PANO.waterY });
const out = path.join(ROOT, 'assets/plates');
mkdirSync(out, { recursive: true });
const jobFile = path.join(out, '.jobs.json');
writeFileSync(jobFile, JSON.stringify(jobs));
execFileSync(py, [path.join(ROOT, 'scripts/plates/render_plates.py'), '--', jobFile, out, ...pass], { stdio: 'inherit', env: { ...process.env, EGL_PLATFORM: 'surfaceless' } });
writeFileSync(path.join(out, 'plates.json'), JSON.stringify(index, null, 1) + '\n');
console.log('plates', jobs.length, '→ assets/plates');
