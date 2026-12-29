// NODE_PATH=$(npm root -g) node scripts/drive/make-trees.js → assets/drive/trees.png (then: cwebp / Pillow → trees.webp)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const s = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html' }); r.end(fs.readFileSync(path.join(__dirname, 'trees.html'))); }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage(); p.on('pageerror', (e) => console.log(e.message)); p.on('console', (m) => m.type() === 'error' && console.log(m.text()));
  if (process.env.CDN) await p.route('https://cdn.jsdelivr.net/npm/**', (r) => r.fulfill({ path: path.join(process.env.CDN, new URL(r.request().url()).pathname.replace('/npm/', '').replace('@', '-')), contentType: 'text/javascript' }));
  await p.goto(`http://localhost:${s.address().port}/`); await p.waitForFunction(() => window.done, null, { timeout: 90000 });
  fs.writeFileSync(path.join(__dirname, '../../assets/drive/trees.png'), Buffer.from((await p.evaluate(() => canvas.toDataURL('image/png'))).split(',')[1], 'base64')); await b.close(); s.close(); });
