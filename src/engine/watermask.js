/* =========================================================================
   Only the water moves: only the water is drawn. The lake writes alpha 0 (lake.js), also where it is seen
   through the glass, so the last picture tells which pixels show it. Those, and a margin around them because
   the waves climb up and down the hull, are drawn again; the rest of the picture stays as it is.
   Squares of CELL pixels: red = show the new picture here, green = draw here (wider: glass looks past its own pixel).
   ========================================================================= */
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const CELL = 8;
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const quad = (fragmentShader, uniforms, more) => new FullScreenQuad(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, ...more }));
/* in a shader: waterAt(pixel).r > 0.5 */
export const MASK = { waterMask: { value: null }, maskSize: { value: new THREE.Vector2(1, 1) }, masked: { value: 0 } };
export const MASK_GLSL = `uniform sampler2D waterMask; uniform float masked; vec4 waterAt(vec2 px) { return texelFetch(waterMask, ivec2(px) / ${CELL}, 0); }\n`;

export function createWaterMask(renderer) {
  const small = () => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  const found = small(), wide = small(); MASK.waterMask.value = wide.texture;
  const find = quad(`uniform sampler2D map; void main() {
      vec2 px = 1.0 / vec2(textureSize(map, 0)), at = floor(gl_FragCoord.xy) * ${CELL}.0; float a = 1.0;
      for (int y = 0; y < ${CELL / 2}; y++) for (int x = 0; x < ${CELL / 2}; x++) a = min(a, textureLod(map, (at + vec2(x, y) * 2.0 + 1.0) * px, 0.0).a);
      gl_FragColor = vec4(a < 0.98 ? 1.0 : 0.0);
    }`, { map: { value: null } });
  const widen = quad(`uniform sampler2D map; void main() {
      ivec2 at = ivec2(gl_FragCoord.xy), end = textureSize(map, 0) - 1; float r = 0.0, g = 0.0;
      for (int y = -3; y <= 3; y++) for (int x = -3; x <= 3; x++) { float v = texelFetch(map, clamp(at + ivec2(x, y), ivec2(0), end), 0).r; g = max(g, v); if (abs(x) < 2 && abs(y) < 2) r = max(r, v); }
      gl_FragColor = vec4(r, g, 0.0, 1.0);
    }`, { map: { value: found.texture } });
  // everywhere else a wall right in front of the eye: nothing behind it is worked out
  const wall = quad(`${MASK_GLSL} void main() { if (waterAt(gl_FragCoord.xy).g > 0.5) discard; gl_FragColor = vec4(0.0); }`, MASK,
    { vertexShader: 'void main() { gl_Position = vec4(position.xy, -1.0, 1.0); }', depthTest: true, depthWrite: true, depthFunc: THREE.AlwaysDepth, colorWrite: false });
  return {
    /* picture: the last one drawn, alpha still marking the water */
    update(picture) {
      const W = Math.ceil(picture.width / CELL), H = Math.ceil(picture.height / CELL), was = renderer.getRenderTarget();
      if (found.width !== W || found.height !== H) { found.setSize(W, H); wide.setSize(W, H); MASK.maskSize.value.set(W, H); }
      find.material.uniforms.map.value = picture.texture;
      renderer.setRenderTarget(found); find.render(renderer); renderer.setRenderTarget(wide); widen.render(renderer); renderer.setRenderTarget(was);
    },
    wall: () => wall.render(renderer),
  };
}
