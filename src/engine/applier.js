/* =========================================================================
   Applier — maps configurator state onto the 3D model by name.
   Works with the placeholder AND with your GLB, as long as names follow:
     objects   CFG_...   (Blender may append .001 — handled)
     materials MAT_...
   ========================================================================= */
import * as THREE from 'three';
import { createMirrors } from './mirror.js';

/* Name normalisation, tolerant of what exporters do to names:
     "CFG_Roof_Solar.001"  (Blender duplicate)      → cfg_roof_solar
     "CFG_Roof_Solar001"   (GLTFLoader strips dots) → cfg_roof_solar
     "MAT_Hull Paint"      (Archicad surface name)  → mat_hull_paint
   Avoid names that themselves end in three digits (e.g. CFG_Engine_100). */
export const normName = (n = '') =>
  n.trim().replace(/[.\s_-]?\d{3}$/, '').replace(/[\s.\-]+/g, '_').toLowerCase();

/* The name in the model file: the loader renames repeats (CFG_TV, CFG_TV_1, …), and a part that
   several layouts carry keeps one name, so one choice switches all of them. */
const partName = (o) => normName(o.userData?.name ?? o.name ?? '');

const loaded = new WeakMap();    // boat → its pictures, kept when more parts arrive, so no surface goes blank for a moment

export function createApplier(root, model, stage) {
  const materials = new Map();   // normalised name → [material]
  const objects = new Map();     // normalised name → [Object3D]
  const rawNames = { materials: new Set(), objects: new Set() };
  let mirrors = null, now = null;
  const moved = new Map();       // parts an option has moved → where they belong
  const newMirrors = () => createMirrors(root, stage, () => (now && model.mirrorRoom?.(now)) ?? null);

  // surfaces an option names itself (materials: [{ target }]) count too, whatever they are called
  const linked = new Set(model.groups.flatMap((g) => g.options.flatMap((o) => (o.materials ?? []).map((x) => normName(x.target)))));
  root.traverse((o) => {
    if (/^cfg_/i.test(o.name ?? '')) {
      // Skip a child that repeats its parent's CFG name (exporter wrappers)
      if (!(o.parent && partName(o.parent) === partName(o))) push(objects, partName(o), o);
      rawNames.objects.add(o.name);
    }
    if (o.isMesh) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (/^mat_/i.test(m?.name ?? '') || linked.has(normName(m?.name ?? ''))) { push(materials, normName(m.name), m); rawNames.materials.add(m.name); }
      }
    }
  });

  // What the config expects vs. what the model has
  const expected = { materials: new Set(), objects: new Set() };
  for (const g of model.groups) {
    if (g.type === 'material') expected.materials.add(g.target);
    for (const o of g.options) {
      [...(o.show ?? []), ...(o.hide ?? [])].forEach((n) => expected.objects.add(n));
      (o.materials ?? []).forEach((x) => expected.materials.add(x.target));
    }
  }
  const report = {
    materials: [...expected.materials].map((n) => ({ name: n, found: materials.get(normName(n))?.length ?? 0 })),
    objects: [...expected.objects].map((n) => ({ name: n, found: objects.get(normName(n))?.length ?? 0 })),
    extraMaterials: [...rawNames.materials].filter((n) => ![...expected.materials].some((e) => normName(e) === normName(n))),
    extraObjects: [...rawNames.objects].filter((n) => ![...expected.objects].some((e) => normName(e) === normName(n))),
  };

  const textureLoader = new THREE.TextureLoader();
  if (!loaded.has(root)) loaded.set(root, { pictures: new Map() });
  const own = loaded.get(root), texCache = own.pictures; own.refresh = () => mirrors?.refresh();
  const colorTargets = new Map(); // material → target color

  // Smooth colour transitions (critically-damped exponential approach)
  const tick = (dt) => {
    const k = 1 - Math.exp(-dt * 14);
    for (const [m, c] of colorTargets) {
      m.color.lerp(c, k);
      if (Math.abs(m.color.r - c.r) + Math.abs(m.color.g - c.g) + Math.abs(m.color.b - c.b) < 0.002) { m.color.copy(c); colorTargets.delete(m); }
    }
    return colorTargets.size > 0;     // keep rendering while a colour is still fading
  };
  stage.tickers.add(tick);

  /* Fixed looks (not customer options), e.g. the interior from the reference renders.
     model.fixedMaterials: [{ match: 'regex on surface name', ...same inputs as an option }]
     Applied once when the model loads; the first matching rule wins. */
  const fixedReport = {};
  if (model.fixedMaterials?.length) {
    const rules = model.fixedMaterials.map((r) => ({ ...r, re: new RegExp(r.match, 'i') }));
    const seen = new Set();
    root.traverse((o) => {
      if (!o.isMesh) return;
      for (const m of [].concat(o.material)) {
        if (!m || seen.has(m)) continue;
        seen.add(m);
        const rule = rules.find((r) => r.re.test(m.name || ''));
        if (rule) { applyMaterial(m, rule, true); (fixedReport[rule.match] ??= []).push(m.name); }
      }
    });
  }
  report.fixed = fixedReport;

  function apply(cfg, { instant = false } = {}) {
    now = cfg;
    stage.invalidate(3); stage.sceneChanged?.('geometry');   // visibility and materials may change
    /* Objects: visible when any selected option in any group shows them (e.g. roof solar
       panels shown by both a drive package and an energy option). */
    const all = new Set(), on = new Set();
    /* hide: parts shown as standard until an option replaces them (the flat roof sheet that
       the roof slats option takes the place of). */
    const hideAll = new Set(), off = new Set();
    for (const g of model.groups) {
      g.options.forEach((o) => (o.hide ?? []).forEach((n) => hideAll.add(normName(n))));
      cfg.selectedOptions(g.id).forEach((o) => (o.hide ?? []).forEach((n) => off.add(normName(n))));
    }
    for (const g of model.groups) {
      if (g.type === 'material') {
        let opt = cfg.selectedOptions(g.id)[0];
        // laid: { by: 'group:extra', textures } = the same finish laid differently while that extra is chosen (herringbone floor)
        if (opt?.laid && cfg.isSelected(...opt.laid.by.split(':'))) opt = { ...opt, textures: opt.laid.textures };
        for (const m of materials.get(normName(g.target)) ?? []) applyMaterial(m, opt, instant);
        // glossy finishes that reflect the room (option mirror: strength)
        if (g.options.some((o) => o.mirror)) (mirrors ??= newMirrors()).set(g.target, opt?.mirror ?? 0, opt?.shine);
        // a finish can also bring its own parts (e.g. the frame-and-panel fronts)
        g.options.forEach((o) => (o.show ?? []).forEach((n) => all.add(normName(n))));
        (opt?.show ?? []).forEach((n) => on.add(normName(n)));
      } else {
        g.options.forEach((o) => (o.show ?? []).forEach((n) => all.add(normName(n))));
        cfg.selectedOptions(g.id).forEach((o) => (o.show ?? []).forEach((n) => on.add(normName(n))));
      }
    }
    for (const n of model.always ?? []) { all.add(normName(n)); on.add(normName(n)); }   // parts this model always has,
    for (const n of model.never ?? []) all.add(normName(n));                               // or never has, without a choice
    for (const name of all) for (const obj of objects.get(name) ?? []) obj.visible = on.has(name) && !off.has(name);
    for (const name of hideAll) if (!all.has(name)) for (const obj of objects.get(name) ?? []) obj.visible = !off.has(name);
    for (const name of hideAll) all.add(name);
    /* Optional parts no option of this model controls (e.g. a fifth roof panel only another
       model's order form sells) stay hidden, unless something inside them is controlled. */
    for (const [name, objs] of objects) {
      if (all.has(name)) continue;
      for (const obj of objs) {
        let ctl = false;
        for (let a = obj.parent; a && !ctl; a = a.parent) if (all.has(partName(a))) ctl = true;
        if (ctl) continue;
        let inner = false;
        obj.traverse((c) => { if (c !== obj && all.has(partName(c))) inner = true; });
        if (!inner) obj.visible = false;
      }
    }
    /* move: [{ name, by: [x, y, z] metres, when: 'group:a|b' }] on an option: a part stands elsewhere while it is chosen
       (lamps over the coffee table when the helm takes the place of the dining table). */
    for (const [obj, home] of moved) { obj.position.copy(home); obj.updateMatrix(); }
    moved.clear();
    for (const g of model.groups) for (const o of cfg.selectedOptions(g.id)) for (const mv of o.move ?? []) {
      if (mv.when && !mv.when.split(':')[1].split('|').some((id) => cfg.isSelected(mv.when.split(':')[0], id))) continue;
      if (cfg.available && !cfg.available(g.id, o.id)) continue;
      for (const obj of objects.get(normName(mv.name)) ?? []) {
        if (!moved.has(obj)) moved.set(obj, obj.position.clone());
        // boat metres into the space of the part's parent
        const boat = stage.boatRoot ?? root; boat.updateWorldMatrix(true, false); obj.parent.updateWorldMatrix(true, false);
        const toParent = obj.parent.matrixWorld.clone().invert().multiply(boat.matrixWorld), zero = new THREE.Vector3().applyMatrix4(toParent);
        obj.position.add(new THREE.Vector3(...mv.by).applyMatrix4(toParent).sub(zero));
        obj.updateMatrix();
      }
    }
    /* Linked materials: an option may also set materials, e.g. a handle model that
       shows its CFG_ object and gives it its own finish: materials: [{ target, color, … }].
       A colour choice can carry them too (venetian blind slats → their tapes and cords). */
    for (const g of model.groups) {
      for (const o of cfg.selectedOptions(g.id)) {
        for (const x of o.materials ?? []) for (const m of materials.get(normName(x.target)) ?? []) applyMaterial(m, x, instant);
      }
      // linked parts that reflect the room (mirrors on the wall), only while they are chosen
      for (const o of g.options) for (const x of o.materials ?? []) if (x.mirror) (mirrors ??= newMirrors()).set(x.target, cfg.isSelected(g.id, o.id) ? x.mirror : 0, x.shine);
    }
  }

  /* Option material inputs:
       color, roughness, metalness                      — base values (color tints any texture)
       brushed: true                                    — brushed steel with an upright grain (look.js)
       textures: { color, normal, rough, size, rotation, normalScale }
                 PBR set; size = metres per tile (model UVs are 1 unit = 1 m), rotation in degrees
       map: 'none'                                      — plain colour, drop the model's own texture
       map: 'url' / pattern: 'planks'|'wood'            — single colour texture (older style)
     An option with none of these restores the model's own textures. */
  function applyMaterial(m, opt, instant) {
    const ud = m.userData;
    if (!('origMap' in ud)) {
      ud.origMap = m.map ?? null; ud.origNormal = m.normalMap ?? null; ud.origRough = m.roughnessMap ?? null;
    }
    const tx = opt.textures;
    let map, normal, rough;
    if (tx) {
      map = tx.color ? setTex(tx.color, tx, true) : null;
      normal = tx.normal ? setTex(tx.normal, tx, false) : null;
      rough = tx.rough ? setTex(tx.rough, tx, false) : null;
    } else if (opt.map === 'none') {
      map = normal = rough = null;
    } else {
      map = opt.map ? loadTex(opt.map) : opt.pattern ? patternTex(opt.pattern) : ud.origMap;
      normal = ud.origNormal; rough = ud.origRough;
    }
    const target = new THREE.Color(opt.color ?? '#ffffff');
    if (instant) { m.color.copy(target); colorTargets.delete(m); } else colorTargets.set(m, target);
    // With a roughness map, roughness acts as a multiplier (1 = use the map as is)
    if (opt.roughness != null) m.roughness = opt.roughness; else if (rough) m.roughness = 1;
    if (ud.lookRough && m.roughness >= 0.3) m.roughness = ud.lookRough;
    if (opt.metalness != null) m.metalness = opt.metalness;
    if (!!opt.brushed !== !!ud.lookBrushed) { ud.lookBrushed = !!opt.brushed; m.needsUpdate = true; }        // look.js draws the grain and the room in it
    if (normal) m.normalScale.setScalar(tx?.normalScale ?? 1);
    const changed = m.map !== map || m.normalMap !== normal || m.roughnessMap !== rough;
    m.map = map; m.normalMap = normal; m.roughnessMap = rough;
    // opaque: true — solid surface (drops see-through holes such as perforated-metal maps)
    if (opt.opaque && (m.transparent || m.alphaTest || m.alphaMap || m.opacity < 1)) {
      m.transparent = false; m.alphaTest = 0; m.alphaMap = null; m.opacity = 1; m.depthWrite = true;
      m.needsUpdate = true;
    }
    if (changed) m.needsUpdate = true;
  }

  function loadTex(url) {
    if (!texCache.has(url)) {
      const t = textureLoader.load(url, () => { stage.sceneChanged?.('materials'); own.refresh(); });
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = stage.renderer.capabilities.getMaxAnisotropy();
      texCache.set(url, t);
    }
    return texCache.get(url);
  }
  // One texture per (file, size, rotation); the browser downloads each file once
  function setTex(url, tx, isColor) {
    const key = `${url}|${tx.size ?? 1}|${tx.rotation ?? 0}`;
    if (!texCache.has(key)) {
      const t = textureLoader.load(url, () => { stage.sceneChanged?.('materials'); own.refresh(); });
      t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.setScalar(1 / (tx.size ?? 1));
      t.rotation = THREE.MathUtils.degToRad(tx.rotation ?? 0);
      t.anisotropy = stage.renderer.capabilities.getMaxAnisotropy();
      texCache.set(key, t);
    }
    return texCache.get(key);
  }
  function patternTex(kind) {
    const key = `pattern:${kind}`;
    if (!texCache.has(key)) {
      const t = new THREE.CanvasTexture(kind === 'wood' ? woodCanvas() : planksCanvas());
      t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = stage.renderer.capabilities.getMaxAnisotropy();
      texCache.set(key, t);
    }
    return texCache.get(key);
  }

  function dispose() { stage.tickers.delete(tick); mirrors?.dispose(); }

  /* Is there a part of this name in the chosen floor plan? (rooms of the other plans are hidden) */
  const isRoom = (o) => /^cfg_layout/.test(partName(o));
  const has = (name) => (objects.get(normName(name)) ?? []).some((o) => { for (let p = o; p; p = p.parent) if (isRoom(p) && !p.visible) return false; return true; });

  return { apply, dispose, report, has };
}

function push(map, k, v) { if (!map.has(k)) map.set(k, []); const a = map.get(k); if (!a.includes(v)) a.push(v); }

/* 1 m × 1 m deck planks (≈14 cm boards), near-white so the option colour tints it */
function planksCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  const boards = 7, bw = 512 / boards;
  for (let i = 0; i < boards; i++) {
    const shade = 225 + Math.floor(Math.random() * 30);
    g.fillStyle = `rgb(${shade},${shade},${shade})`;
    g.fillRect(0, i * bw, 512, bw);
    for (let k = 0; k < 40; k++) {
      g.strokeStyle = `rgba(0,0,0,${0.02 + Math.random() * 0.04})`;
      g.beginPath(); const y = i * bw + Math.random() * bw; g.moveTo(0, y); g.bezierCurveTo(170, y + 2, 340, y - 2, 512, y + Math.random() * 2); g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, i * bw, 512, 3);       // caulk seam
    const joint = (i * 197) % 512; g.fillRect(joint, i * bw, 2, bw);       // butt joint
  }
  return c;
}
/* Vertical cladding boards for the cabin */
function woodCanvas() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  const boards = 5, bw = 512 / boards;
  for (let i = 0; i < boards; i++) {
    const shade = 215 + Math.floor(Math.random() * 35);
    g.fillStyle = `rgb(${shade},${shade},${shade})`; g.fillRect(i * bw, 0, bw, 512);
    for (let k = 0; k < 50; k++) {
      g.strokeStyle = `rgba(0,0,0,${0.03 + Math.random() * 0.05})`;
      g.beginPath(); const x = i * bw + Math.random() * bw; g.moveTo(x, 0); g.bezierCurveTo(x + 3, 170, x - 3, 340, x + Math.random() * 2, 512); g.stroke();
    }
    g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(i * bw, 0, 3, 512);
  }
  return c;
}
