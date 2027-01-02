/* =========================================================================
   The boat is drawn once. Real glass has to know what is behind it, and three.js draws everything solid a
   second time for that, full size. Here the solid things are drawn first, that picture is handed to the glass
   (SEEN, used in look.js), and then only the glass and what is see-through is added on top.
   Same picture, half the work and one large picture less in the graphics memory.
   ========================================================================= */
import * as THREE from 'three';
import { Pass } from 'three/addons/postprocessing/Pass.js';

/* For every glass shader: the picture behind it. on = 0 (the mirrors, the 360° view …): the one three.js makes */
export const SEEN = { seenMap: { value: null }, seenSize: { value: new THREE.Vector2(1, 1) }, seenOn: { value: 0 } };
export const SEEN_GLSL = THREE.ShaderChunk.transmission_pars_fragment
  .replace('uniform sampler2D transmissionSamplerMap;', 'uniform sampler2D transmissionSamplerMap, seenMap; uniform vec2 seenSize; uniform float seenOn;')
  .replace('log2( transmissionSamplerSize.x )', 'log2( seenOn > 0.5 ? seenSize.x : transmissionSamplerSize.x )')
  // window panes (LOOK_CLEAR) are perfectly clear: what is behind them pixel for pixel, no softening
  .replace('float lod =', `#ifdef LOOK_CLEAR
      return seenOn > 0.5 ? texelFetch( seenMap, ivec2( gl_FragCoord.xy ), 0 ) : textureLod( transmissionSamplerMap, fragCoord.xy, 0.0 );
    #endif
    float lod =`)
  .replace('return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );', 'if (seenOn > 0.5) return textureBicubic( seenMap, fragCoord.xy, lod ); return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );');

export class OnePass extends Pass {
  constructor(scene, camera) { super(); this.scene = scene; this.camera = camera; this.needsSwap = false; this.once = true; this.wall = null; this.small = false; this.target = null; }   // wall: see watermask.js

  render(renderer, writeBuffer, target) {
    const { scene, camera } = this, auto = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(target); renderer.clear(); this.wall?.();
    const solid = new Set(), late = new Set(); let glass = false, shade = false;
    if (this.once && target.samples > 0) scene.traverseVisible((o) => {     // without smoothing the picture is the one being drawn on, and cannot be read
      if (!o.material) return;
      for (const m of [].concat(o.material)) {
        if (!m.visible) continue;
        if (m.transmission > 0) glass = true;
        if (m.transmission > 0 || m.transparent) { late.add(m); shade ||= o.castShadow; } else solid.add(m);
      }
    });
    const map = target.texture;
    if (this.target !== target) { this.target = target; target.addEventListener('dispose', () => { this.small = false; }); }
    if (!glass || (shade && renderer.shadowMap.needsUpdate)) {
      map.generateMipmaps = !this.small; this.small = true;                 // a new picture needs its smaller copies once, or it reads as black
      renderer.render(scene, camera); map.generateMipmaps = false; renderer.autoClear = auto; return;
    }
    const show = (set, on) => { for (const m of set) m.visible = on; };
    const back = scene.background, size = renderer.getDrawingBufferSize;
    try {
      map.generateMipmaps = this.small = true; show(late, false); renderer.render(scene, camera);
      map.generateMipmaps = false; show(late, true); show(solid, false); scene.background = null;
      SEEN.seenMap.value = map; SEEN.seenSize.value.set(target.width, target.height); SEEN.seenOn.value = 1;
      renderer.getDrawingBufferSize = (v) => v.set(1, 1);                   // three.js still prepares its own picture behind the glass: as small as can be
      renderer.render(scene, camera);
    } finally {
      renderer.getDrawingBufferSize = size; SEEN.seenOn.value = 0; map.generateMipmaps = false; scene.background = back;
      show(late, true); show(solid, true); renderer.autoClear = auto;
    }
  }
}
