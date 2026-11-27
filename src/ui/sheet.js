/* =========================================================================
   Bottom sheet (mobile) — 1:1 drag, momentum projection, velocity handoff,
   rubber-banding at the top. Desktop: does nothing.
   ========================================================================= */
import { Spring, project, rubberband } from '../engine/spring.js';

export function makeSheet(panel, handles) {
  const mq = matchMedia('(max-width: 820px)');
  const spring = new Spring(0, { damping: 1, response: 0.38 });
  let snaps = [0, 0, 0];
  let raf = 0, drag = null;

  const peek = () => {
    const foot = panel.querySelector('.panel-foot');
    const handle = panel.querySelector('.sheet-handle');
    return (handle?.offsetHeight ?? 28) + (foot?.offsetHeight ?? 120);
  };
  function measure() {
    const H = panel.offsetHeight;
    snaps = [0, Math.round(H * 0.45), Math.round(H - peek())];
  }
  function setY(y) { panel.style.transform = `translateY(${y}px)`; }

  function animateTo(target, velocity = 0, bounce = false) {
    cancelAnimationFrame(raf);
    spring.setParams(bounce ? 0.86 : 1, 0.38);
    spring.target = target;
    spring.velocity = velocity;
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 1 / 30); last = now;
      setY(spring.step(dt));
      if (!spring.settled) raf = requestAnimationFrame(loop); else setY(target);
    };
    raf = requestAnimationFrame(loop);
  }

  function nearest(y) { return snaps.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a)); }

  function onDown(e) {
    if (!mq.matches || e.button > 0) return;
    if (e.target.closest('button, input, textarea, a')) return;
    cancelAnimationFrame(raf);
    drag = { id: e.pointerId, startY: e.clientY, y0: spring.value, hist: [[e.clientY, e.timeStamp]], moved: false, el: e.currentTarget };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.abs(dy) < 6) return;      // hysteresis
    drag.moved = true;
    let y = drag.y0 + dy;
    const max = snaps[2];
    if (y < 0) y = -rubberband(-y, panel.offsetHeight);
    else if (y > max) y = max + rubberband(y - max, panel.offsetHeight);
    spring.value = y; spring.velocity = 0;
    setY(y);
    drag.hist.push([e.clientY, e.timeStamp]);
    if (drag.hist.length > 6) drag.hist.shift();
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.moved) {          // tap toggles between peek and half
      animateTo(spring.value > snaps[1] - 4 ? snaps[1] : snaps[2]);
      return;
    }
    const [a, b] = [d.hist[0], d.hist[d.hist.length - 1]];
    const v = b[1] > a[1] ? ((b[0] - a[0]) / (b[1] - a[1])) * 1000 : 0;   // px/s
    const target = nearest(spring.value + project(v));
    animateTo(target, v, Math.abs(v) > 600);
  }

  handles.forEach((h) => {
    h.addEventListener('pointerdown', onDown);
    h.addEventListener('pointermove', onMove);
    h.addEventListener('pointerup', onUp);
    h.addEventListener('pointercancel', onUp);
  });

  function sync() {
    if (mq.matches) { measure(); spring.value = spring.target = snaps[2]; setY(snaps[2]); }
    else { cancelAnimationFrame(raf); panel.style.transform = ''; }
  }
  mq.addEventListener('change', sync);
  addEventListener('resize', () => { if (mq.matches) { measure(); animateTo(nearest(spring.value)); } });
  sync();

  return { expandHalf: () => mq.matches && animateTo(snaps[1]) };
}
