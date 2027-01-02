/* =========================================================================
   How richly this device draws. Computers: always everything. Phones and tablets are measured once, a few hundredths
   of a second on the first visit: a strong one gets everything too (real glass, soft shadows in the corners), the
   others the lighter glass. A device that turns out too slow or runs out of memory is remembered as light.
   ?quality=high or ?quality=low decides by hand.
   ========================================================================= */
const ask = new URLSearchParams(location.search).get('quality'), KEY = 'configurator.graphics', ALIVE = 'configurator.graphics.alive';
export const TOUCH = matchMedia('(max-width: 820px), (pointer: coarse)').matches;
const STRONG = 450;                            // billion operations a second

const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window: measured again next time */ } };

/* Nothing but arithmetic, in a small picture of its own */
function measure() {
  const gl = document.createElement('canvas').getContext('webgl2', { powerPreference: 'high-performance', antialias: false });
  if (!gl) return 0;
  try {
    const N = 512, STEPS = 256, WORK = N * N * STEPS * 12 / 1e9;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); };
    const prog = gl.createProgram();
    sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2.0 - 1.0, 0.0, 1.0); }');
    sh(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; uniform vec4 k; out vec4 o; void main() { vec4 v = gl_FragCoord.xyxy * 0.001; for (int i = 0; i < ${STEPS}; i++) v = v * k.x + v.yzwx * k.y + k.z; o = v; }`);
    gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return 0;
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, N, N);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gl.createFramebuffer()); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.viewport(0, 0, N, N); gl.useProgram(prog); const k = gl.getUniformLocation(prog, 'k'), px = new Uint8Array(4); let seed = 0;
    const run = (n) => { const at = performance.now(); for (let i = 0; i < n; i++) { gl.uniform4f(k, 0.6, 0.39, 0.001 * ++seed, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); } gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return Math.max(performance.now() - at, 0.5); };
    run(1); if (run(1) > 40) return WORK / 0.04;                          // far from strong: no need to keep it busy
    let best = 0; for (let i = 0; i < 5; i++) best = Math.max(best, 4 * WORK / run(4) * 1000);       // the chip needs a moment to wake up
    return best;
  } catch { return 0; } finally { gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}

export let score = null;                       // what was measured, for ?fps
function decide() {
  if (ask) return ask === 'high';
  if (!TOUCH) return true;
  const fell = read(ALIVE); write(ALIVE, null);
  let known = read(KEY); score = known?.score ?? null;
  if (fell && Date.now() - fell < 6e5) { light('closed unexpectedly'); return false; }         // the last visit ended without a goodbye: most likely too much for it
  if (known?.v !== 1) { const s = Math.round(measure()); known = { v: 1, score: s, high: s >= STRONG && (navigator.deviceMemory ?? 8) >= 4 }; write(KEY, known); }
  score = known.score; return known.high;
}
/* From the next visit on the lighter way */
export function light(why) { const k = read(KEY) ?? { v: 1, score: 0 }; if (!TOUCH || ask || k.high === false && k.why) return; write(KEY, { ...k, high: false, why }); console.info(`[quality] ${why}: lighter from the next visit`); }

export const HIGH_QUALITY = decide();
export const BY_HAND = !!ask;

if (TOUCH && HIGH_QUALITY && !ask) {
  const here = () => write(ALIVE, document.visibilityState === 'visible' ? Date.now() : null);
  here(); setInterval(here, 20000); document.addEventListener('visibilitychange', here); addEventListener('pagehide', () => write(ALIVE, null));
}
