/* Side views for the first screen (assets/models/<model>.webp): every boat in its standard version, same scale, clear background.
   node scripts/side-views.js <port> <out folder> modern-proline-10 …    then   python3 scripts/side_views.py <out folder>
   Needs a server for the site on that port and Playwright. Make them again after a change to the outside of a boat. */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const [, , port, out, ...ids] = process.argv, PX = 150;             // pixels a metre, halved by side_views.py
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const id of ids) {
    const p = await b.newPage({ viewport: { width: 400, height: 300 }, colorScheme: 'light', reducedMotion: 'reduce' });
    if (process.env.THREE_CDN) await p.route('https://cdn.jsdelivr.net/npm/**', (r) => r.fulfill({ path: path.join(process.env.THREE_CDN, new URL(r.request().url()).pathname.replace('/npm/', '').replace('@', '-')), contentType: 'text/javascript' }));
    await p.addInitScript(() => localStorage.setItem('scene', 'studio'));
    await p.goto(`http://localhost:${port}/?lang=en&quality=high#m=${id}`);
    await p.waitForFunction(() => window.configurator?.cfg && document.querySelector('.loader').classList.contains('done') && !document.querySelector('.model-busy'), null, { timeout: 90000 });
    await p.evaluate(() => configurator.stage.renderer.setAnimationLoop(null)); await p.waitForTimeout(2500);
    const { url, size } = await p.evaluate(async (PX) => {
      const S = configurator.stage, T = S.THREE, { renderer: r, camera: c, scene, composer } = S;
      for (let k = 0; k < 40; k++) S.tickers.forEach((f) => f(0.1, 0));
      S.hideHelpers(); scene.background = null; r.setClearColor(0, 0); r.toneMappingExposure = 0.95;
      const box = new T.Box3().setFromObject(S.boatRoot), W = Math.ceil((box.max.x - box.min.x + 0.6) * PX / 4) * 4, H = Math.ceil(6 * PX / 4) * 4;
      const far = 90; c.clearViewOffset(); c.position.set((box.min.x + box.max.x) / 2, 2, far); c.lookAt(c.position.x, 2, 0);
      c.near = 60; c.far = 120; c.aspect = W / H; c.fov = 2 * 180 / Math.PI * Math.atan(H / PX / 2 / far); c.updateProjectionMatrix(); c.updateMatrixWorld();
      r.setPixelRatio(1); r.setSize(W, H, false); composer.setPixelRatio(1); composer.setSize(W, H);
      composer.passes.find((x) => x.uniforms?.solid).uniforms.solid.value = 0;                   // keep the clear background
      S.renderBase(); S.renderBase();
      const g = r.getContext(), a = new Uint8Array(W * H * 4); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, a);
      let s = ''; for (let i = 0; i < a.length; i += 32768) s += String.fromCharCode(...a.subarray(i, i + 32768));
      return { url: btoa(s), size: [W, H] };
    }, PX);
    fs.writeFileSync(path.join(out, `${id}.rgba`), Buffer.from(url, 'base64')); fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify(size));
    console.log(id, size.join('×')); await p.close();
  }
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
