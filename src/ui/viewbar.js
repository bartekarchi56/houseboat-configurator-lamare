/* =========================================================================
   Camera views: a small bar of icons in the lower right corner of the picture.
   The name of a view shows above its icon: under the mouse, with the keyboard, and for a moment after a tap.
   ========================================================================= */
import { segmented } from './ui.js';
import { viewIcons } from './icons.js';

const tip = document.createElement('div');
tip.className = 'view-tip'; tip.setAttribute('aria-hidden', 'true');
let timer = 0;
function show(button, ms = 0) {
  clearTimeout(timer);
  if (!tip.isConnected) document.body.append(tip);
  tip.textContent = button.getAttribute('aria-label');
  const b = button.getBoundingClientRect(), w = tip.offsetWidth;
  tip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, b.left + b.width / 2 - w / 2))}px`;
  tip.style.top = `${b.top - tip.offsetHeight - 10}px`;
  tip.classList.add('on');
  if (ms) timer = setTimeout(hide, ms);
}
function hide() { clearTimeout(timer); tip.classList.remove('on'); }

/* items: [{ id, label }]; an id without an icon of its own shows its name */
export function viewBar(items, current, onPick, label) {
  const old = document.querySelector('#cams'), el = old.cloneNode(false); old.replaceWith(el); hide();
  const bar = segmented(el, items.map((i) => ({ ...i, icon: viewIcons[i.id], bare: !!viewIcons[i.id] })), current, onPick, label);
  for (const b of el.querySelectorAll('button[aria-label]')) {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') show(b); });
    b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
    b.addEventListener('focus', () => { if (b.matches(':focus-visible')) show(b); });
    b.addEventListener('blur', hide);
    b.addEventListener('click', () => show(b, b.matches(':hover') && matchMedia('(hover: hover)').matches ? 0 : 1400));
  }
  el.addEventListener('scroll', hide, { passive: true });
  return bar;
}
