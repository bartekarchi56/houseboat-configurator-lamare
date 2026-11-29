module.exports = async ({ page, out }) => {
  if (!process.env.PHOTO) await page.evaluate(() => { window.configurator.photo.frame = () => false; });
  const shots = JSON.parse(process.env.SHOTS || 'null') || ['living', 'kitchen', 'bathroom', 'bunks', 'cabin'];
  for (const v of shots) {
    await page.evaluate((v) => {
      const c = window.configurator, m = c.cfg.model;
      const preset = typeof v === 'string' ? m.cameras[v] : v.cam;
      if (v.sel) for (const [g, o] of v.sel) c.cfg.select(g, o);
      c.stage.flyTo(preset, { instant: true }); c.stage.invalidate(10);
    }, v);
    await page.waitForTimeout(+(process.env.WAIT || 3000));
    await page.screenshot({ path: out((typeof v === 'string' ? v : v.name) + '.png'), clip: { x: 0, y: 0, width: 980, height: 850 }, timeout: 120000 });
  }
};
