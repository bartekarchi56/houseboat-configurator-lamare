/* =========================================================================
   Material finishes — turn CAD-export materials into physically based ones.
   Archicad/FBX surfaces arrive as flat "standard" materials (no metalness,
   glass as simple transparency). Rules match surface names (PL + EN) and
   apply a finish. A model can add or override rules in config:
     finishes: [{ match: 'Farba - Antracyt', finish: 'painted-metal' }, …]
   `match` is a case-insensitive regular expression (string) on the name.
   ========================================================================= */
import * as THREE from 'three';

const DEFAULT_RULES = [
  { match: 'szkło - lampa', finish: 'milk-glass' },      // lit panel of the Modern 16 bar
  { match: 'hob_ceramic', finish: 'black-glass' },
  { match: 'szk(ł|l)o|glass|szyb|window', finish: 'glass' },
  { match: 'nierdzew|stainless|chrom|polished', finish: 'polished-metal' },
  { match: '^metal - stal$|steel|żeliwo|iron|cynk|zinc', finish: 'satin-metal' },
  { match: 'alumin|^alu', finish: 'satin-metal' },
  { match: '^MAT_Frame$', finish: 'painted-metal' },
  { match: 'farba|paint|powder', finish: 'paint' },
  { match: 'drewno|wood|oak|dąb|deska|deski|plank', finish: 'wood' },
  { match: 'tkanina|fabric|textile|tapicer|upholstery', finish: 'fabric' },
  // the CAD export calls everything without a texture a metal
  { match: 'ceramika|porcel', finish: 'ceramic' },
  { match: '^black( plastic)?$|rubber|hose|primer bulb|signal orange|plastik|plexi|laminat|hardboard|bamboo|^płytki|finger slot', finish: 'matte' },
];

/* What each finish sets. `physical: true` upgrades the material type. */
const FINISHES = {
  glass: (high) => high
    // clear pane: its reflection on top, what is behind it dimmed by exactly what it reflects (glassAlpha). three.js's own
    // `transmission` looks the same for thin panes, but draws the whole boat once more in every frame.
    ? { physical: true, pane: true, metalness: 0, roughness: 0.04, ior: 1.5, envMapIntensity: 1.2, specularIntensity: 1,
        transparent: true, opacity: 1, depthWrite: false,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }
    // light path: no colour of its own, takes a little light away and adds its reflection on top
    : { metalness: 0, roughness: 0.04, transparent: true, opacity: 0.07, envMapIntensity: 1.2, color: new THREE.Color(0x000000),
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor },
  'milk-glass':     () => ({ metalness: 0, roughness: 0.35, transparent: true, opacity: 0.8, envMapIntensity: 0.6, color: new THREE.Color(0xf4f3ee) }),
  // Black ceramic hob glass: dark, with soft reflections (full-strength ones turn it grey indoors)
  'black-glass':    () => ({ metalness: 0, roughness: 0.22, envMapIntensity: 0.18 }),
  'polished-metal': () => ({ metalness: 1, roughness: 0.16, envMapIntensity: 1.1 }),
  'satin-metal':    () => ({ metalness: 1, roughness: 0.38, envMapIntensity: 1 }),
  'painted-metal':  () => ({ physical: true, metalness: 0.25, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.28 }),
  paint:            () => ({ metalness: 0, roughness: 0.55 }),
  ceramic:          () => ({ metalness: 0, roughness: 0.14, envMapIntensity: 0.9 }),
  matte:            () => ({ metalness: 0, roughness: 0.6 }),
  wood:             () => ({ metalness: 0, roughness: 0.72 }),
  fabric:           () => ({ physical: true, metalness: 0, roughness: 0.92, sheen: 0.6, sheenRoughness: 0.8 }),
};

/* Clear panes: the share of light that comes through, per pixel. userData.pane = { through, color } */
export const glassAlpha = (fragmentShader, pane) => fragmentShader.replace('#include <opaque_fragment>', `
  diffuseColor.a = 1.0 - ${pane.through.toFixed(4)} * (1.0 - clamp(dot(EnvironmentBRDF(normal, normalize(vViewPosition), material.specularColor, material.specularF90, material.roughness), vec3(0.3333)), 0.0, 1.0));
  #include <opaque_fragment>`);
/* The path tracer (photo.js) wants real glass: swap the panes under `root` and get a function that swaps them back */
export function realGlass(root) {
  const list = new Set(); root.traverse((o) => { for (const m of [].concat(o.material ?? [])) if (m.userData?.pane) list.add(m); });
  const was = [...list].map((m) => [m, { transmission: 0, thickness: 0, transparent: true, depthWrite: false, blending: m.blending }]);
  for (const m of list) { Object.assign(m, { transmission: 1, thickness: 0.02, transparent: false, depthWrite: true, blending: THREE.NormalBlending }); m.color.fromArray(m.userData.pane.color); }
  return () => was.forEach(([m, v]) => { Object.assign(m, v); m.color.setRGB(0, 0, 0); });
}

export function upgradeMaterials(root, { rules = [], high = true } = {}) {
  // Model rules first so they win over the defaults
  const all = [...rules, ...DEFAULT_RULES].map((r) => ({ ...r, re: new RegExp(r.match, 'i') }));
  const replaced = new Map();   // old material → new (shared materials stay shared)
  const report = {};

  root.traverse((o) => {
    if (!o.isMesh) return;
    const list = Array.isArray(o.material) ? o.material : [o.material];
    const next = list.map((m) => {
      if (!m || !m.isMeshStandardMaterial) return m;
      if (replaced.has(m)) return replaced.get(m);
      const rule = all.find((r) => r.re.test(m.name || ''));
      if (!rule || !FINISHES[rule.finish]) { replaced.set(m, m); return m; }
      const { physical, pane, ...props } = FINISHES[rule.finish](high);
      let out = m;
      if (physical && !m.isMeshPhysicalMaterial) {
        out = new THREE.MeshPhysicalMaterial();
        THREE.MeshStandardMaterial.prototype.copy.call(out, m);
        out.defines = { STANDARD: '', PHYSICAL: '' };
        out.name = m.name;
      }
      Object.assign(out, props);
      if (pane) {
        const c = m.color; out.userData.pane = { through: (c.r + c.g + c.b) / 3, color: c.toArray() }; out.color = new THREE.Color(0x000000);
        out.onBeforeCompile = (sh) => { sh.fragmentShader = glassAlpha(sh.fragmentShader, out.userData.pane); };   // look.js brings its own
        out.customProgramCacheKey = () => `pane${out.userData.pane.through.toFixed(4)}`;
      }
      out.needsUpdate = true;
      replaced.set(m, out);
      (report[rule.finish] ??= []).push(m.name);
      return out;
    });
    o.material = Array.isArray(o.material) ? next : next[0];
    // Real glass must not hide what's behind it in the shadow map
    if (next.some((m) => m.transmission > 0 || m.transparent)) o.castShadow = false;
  });
  return report;
}
