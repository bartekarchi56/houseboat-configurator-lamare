// Which parts can wait until after the first picture → scripts/later.json, for scripts/split.mjs.
// Opens every boat with its standard choices, once per floor plan that has a file of its own, and notes the CFG_ parts that do not show.
//   node scripts/later.js <port> [model id]      needs whole (not split) model files; run after changing what a boat has as standard
// PAGE_LIB: another test page helper than scripts/look/lib.js.
const L = require(process.env.PAGE_LIB || './look/lib.js'), fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, 'later.json'), norm = (n = '') => n.trim().replace(/[.\s_-]?\d{3}$/, '').replace(/[\s.\-]+/g, '_').toLowerCase();
(async () => {
  const [, , port, only] = process.argv, list = JSON.parse(fs.readFileSync(OUT)); await L.serve(+port);
  const ids = only ? [only] : [9, 10, 11, 12, 14, 15, 16].map((n) => `modern-proline-${n}`).concat('apart-l');
  for (const id of ids) {
    const { b, p } = await L.open(+port, '#m=' + id, { vp: { width: 300, height: 200 }, q: '?lang=en&quality=low&look=plain' });
    const m = await p.evaluate(() => { const m = configurator.cfg.model; return { files: [m.glb, ...(m.parts ?? [])], plans: m.layoutParts ?? {}, std: configurator.cfg.state.get('layout') }; });
    const hidden = () => p.evaluate(() => { const on = new Set(), off = new Set(); configurator.stage.boatRoot.traverse((o) => { if (/^cfg_/i.test(o.name ?? '')) (o.visible ? on : off).add(o.userData?.name ?? o.name); }); return [[...on], [...off]]; })
      .then(([on, off]) => { const s = new Set(on.map(norm)); return [...new Set(off.map(norm))].filter((n) => !s.has(n)).sort(); });
    const note = (files, names) => { for (const f of files) { const have = new Set(JSON.parse(fs.readFileSync(path.join(__dirname, '..', f))).nodes.map((n) => norm(n.name))), k = path.basename(f), l = names.filter((n) => have.has(n)); if (l.length) list[k] = l; else delete list[k]; } };
    note(m.files, await hidden());
    for (const [plan, file] of Object.entries(m.plans)) {
      if (plan !== m.std) { await p.evaluate((l) => configurator.cfg.select('layout', l), plan); await p.waitForTimeout(500); await p.waitForFunction(() => !document.querySelector('.model-busy') && !configurator.later); }
      note([file], await hidden());
    }
    console.log(id); await b.close();
  }
  fs.writeFileSync(OUT, '{\n' + Object.entries(list).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n') + '\n}\n'); process.exit(0);
})();
