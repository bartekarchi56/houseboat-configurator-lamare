/* Caption bar of the close-ups: takes the place of the camera buttons while they run. */
import { t } from '../i18n.js';
const ARROW = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

/* shots: [{ title, note, go() }]; onClose() brings the camera buttons back */
export function openCloseups(shots, onClose) {
  document.querySelector('.closeups')?.remove();
  const el = document.createElement('section'); el.className = 'closeups glass-heavy'; el.setAttribute('aria-label', t('Close-ups'));
  el.innerHTML = `<button type="button" class="icon-btn" data-d="-1" aria-label="${t('Previous')}">${ARROW('M14.5 5.5 8 12l6.5 6.5')}</button>
    <div class="closeups-text" aria-live="polite"><strong></strong><span></span><div class="closeups-dots">${shots.map((_, i) => `<button type="button" data-i="${i}"><i></i></button>`).join('')}</div></div>
    <button type="button" class="icon-btn" data-d="1" aria-label="${t('Next')}">${ARROW('M9.5 5.5 16 12l-6.5 6.5')}</button>
    <button type="button" class="icon-btn closeups-x" aria-label="${t('Close')}">${ARROW('M6 6l12 12M18 6 6 18')}</button>`;
  let at = 0; document.body.classList.add('closeups-on'); document.body.append(el);
  const show = (i) => {
    at = (i + shots.length) % shots.length; const s = shots[at];
    el.querySelector('strong').textContent = s.title; const n = el.querySelector('.closeups-text span'); n.textContent = s.note; n.hidden = !s.note;
    el.querySelectorAll('.closeups-dots button').forEach((b, k) => { b.setAttribute('aria-current', k === at); b.setAttribute('aria-label', shots[k].title); });
    s.go();
  };
  const key = (e) => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('.modal')) return; if (e.key === 'ArrowRight') show(at + 1); else if (e.key === 'ArrowLeft') show(at - 1); else if (e.key === 'Escape') close(); };
  function close(silent) { if (!el.isConnected) return; el.remove(); document.body.classList.remove('closeups-on'); removeEventListener('keydown', key); onClose(silent === true); }
  el.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.d) show(at + +b.dataset.d); else if (b.dataset.i) show(+b.dataset.i); else close(); });
  addEventListener('keydown', key); show(0);
  return { close, current: () => at };
}
