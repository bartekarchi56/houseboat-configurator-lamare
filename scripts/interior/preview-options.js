const base = require('./rooms.js');
module.exports = async (ctx) => {
  const { page } = ctx;
  await page.evaluate(() => { window.configurator.photo.frame = () => false; });
  const cams = await page.evaluate(() => window.configurator.cfg.model.cameras);
  const fronts = { inside: true, pos: [0.34, 2.22, 0.02], target: [-0.06, 1.77, -1.03] };
  const shots = JSON.parse(process.env.SHOTS).map((v) => typeof v === 'string' ? v : ({ ...v, cam: v.name === 'L_fronts' ? fronts : cams[{ L_living: 'living', L_bath: 'bathroom', L_bunks: 'bunks' }[v.name]] }));
  process.env.SHOTS = JSON.stringify(shots); process.env.PHOTO = '1';
  await base(ctx);
};
