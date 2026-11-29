// Usage: node harness.js <model-id> <script.js>  — loads the configurator with 3D interior (panoramas off),
// then runs the script's default export: async ({page, eval}) => {}
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http');
const ROOT = process.env.ROOT || '/home/user/houseboat-configurator-lamare';
const NM = path.join(__dirname, 'node_modules');
const types = { '.js': 'text/javascript', '.json': 'application/json', '.html': 'text/html', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const srv = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/^\/$/, '/index.html'));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
}).listen(0);
(async () => {
  const [, , modelId, scriptPath] = process.argv;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await b.newPage({ viewport: { width: 1400, height: 850 } });
  await page.route('https://cdn.jsdelivr.net/npm/**', (r) => {
    const rel = new URL(r.request().url()).pathname.replace('/npm/', '').replace(/^(@?[^@/]+)@[^/]+/, '$1');
    const f = path.join(NM, rel);
    fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), contentType: 'text/javascript' }) : r.fulfill({ status: 404 });
  });
  if (!process.env.PANO) await page.route('**/panoramas/manifest.json', (r) => r.fulfill({ body: '{"files":[]}', contentType: 'application/json' }));
  page.on('pageerror', (e) => console.log('pageerror:', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || /\[config|\[photo|\[stage/.test(m.text())) console.log(m.type() + ':', m.text().slice(0, 300)); });
  const q = process.env.Q || '';
  await page.goto(`http://localhost:${srv.address().port}/index.html?quality=high${q}#m=${modelId}`);
  await page.waitForFunction(() => window.configurator?.stage?.boatRoot?.children?.length > 0, null, { timeout: 120000 });
  await page.waitForTimeout(3000);
  const run = require(path.resolve(scriptPath));
  await run({ page, out: (n) => path.join(process.env.OUT || '/home/user/tools/out', n) });
  await b.close(); srv.close();
})();
