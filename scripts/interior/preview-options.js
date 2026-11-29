// SHOTS: [{ name, cam: '<preset>' | {inside,pos,target}, sel: [[group, option], …] }]
module.exports = async ({ page, out }) => {
  await page.evaluate(() => { window.configurator.photo.frame = () => false; });
  for (const v of JSON.parse(process.env.SHOTS)) {
    await page.evaluate((v) => {
      const c = window.configurator, m = c.cfg.model;
      for (const [g, o] of v.sel ?? []) c.cfg.select(g, o);
      c.stage.flyTo(typeof v.cam === 'string' ? m.cameras[v.cam] : v.cam, { instant: true }); c.stage.invalidate(10);
    }, v);
    await page.waitForTimeout(3500);
    await page.screenshot({ path: out(v.name + '.png'), clip: { x: 0, y: 0, width: 980, height: 850 }, timeout: 120000 });
    console.log('shot', v.name);
  }
};
