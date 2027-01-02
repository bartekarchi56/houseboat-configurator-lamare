/* ?fps in the address: how fast this device draws. For us, not for customers. */
import { HIGH_QUALITY, TOUCH, score } from '../engine/quality.js';

export function createFps(stage) {
  const el = document.createElement('pre'); el.className = 'fps'; el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;left:8px;top:calc(env(safe-area-inset-top) + 64px);z-index:9999;margin:0;padding:8px 10px;border-radius:10px;background:rgba(0,0,0,.72);color:#fff;font:12px/1.45 ui-monospace,Menlo,monospace;pointer-events:none;white-space:pre';
  document.body.append(el);
  const r = stage.renderer, gl = r.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'), chip = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)).replace(/ANGLE \(|\)$|, Unspecified Version/g, '').slice(0, 44);
  let moving = [], waves = [], last = null, lows = [];
  stage.onFrame((kind, now) => {                                     // kind: 'move', 'water' or 'still'
    if (last && last.kind === kind && now - last.now < 400) { const list = kind === 'move' ? moving : kind === 'water' ? waves : null; if (list) { list.push(now - last.now); if (list.length > 90) list.shift(); } }
    last = { kind, now };
  });
  const fps = (l) => l.length > 8 ? Math.round(1000 * l.length / l.reduce((a, b) => a + b, 0)) : '–', slow = (l) => l.length > 8 ? Math.round([...l].sort((a, b) => b - a)[Math.floor(l.length * 0.05)]) : '–';
  setInterval(() => {
    const c = r.domElement, p = stage.packed?.();
    el.textContent = [`turning  ${fps(moving)} fps   slowest ${slow(moving)} ms`, `water    ${fps(waves)} fps (30 is full)`, `picture  ${c.width} × ${c.height}`,
      `quality  ${HIGH_QUALITY ? 'full' : 'lighter glass'}${stage.calm?.() ? ', corners at rest' : ''}`, `strength ${score ?? (TOUCH ? 'by hand' : 'not measured')}`, `pictures ${r.info.memory.textures}${p ? `, ${p.ok} packed, ${p.kept} original` : ''}`, chip].join('\n');
  }, 500);
}
