/* =========================================================================
   Prices only after the short contact form, as on lamare.pl/konfigurator (brand.leadGate).
   Until then the panel shows the base price and marks the extras without their prices.
   The visitor is asked once: the token of the website form (localStorage "lamare.lead") opens the prices
   here too, and so does the login of a dealer, admin or verified owner on the same site.
   Off the website (preview addresses) all prices are open; ?form=1 shows the form there, and nothing is saved or sent.
   ========================================================================= */
import { icons } from './icons.js';
import { t, getLang, translateDom } from '../i18n.js';

let gate = null, open = true;
const watchers = new Set();
export const person = {};                                   // what the visitor typed, for the quote form
export const pricesOpen = () => open;
export const onPrices = (fn) => watchers.add(fn);
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
const live = () => gate.hosts.test(location.hostname);
const unlock = () => { open = true; watchers.forEach((fn) => fn()); };

export async function initAccess(brand) {
  gate = brand.leadGate ?? null;
  open = !gate || !!read(gate.key) || (!live() && !new URLSearchParams(location.search).has('form'));
  if (open || !live() || !brand.inquiry?.supabase) return;
  // a logged-in dealer, admin or verified owner (same rule as konfigurator.html)
  try {
    const { url, key } = brand.inquiry.supabase;
    const s = JSON.parse(read(`sb-${new URL(url).hostname.split('.')[0]}-auth-token`));
    if (!s?.access_token) return;
    const r = await fetch(`${url}/rest/v1/profiles?id=eq.${encodeURIComponent(s.user.id)}&select=*`, { headers: { apikey: key, Authorization: `Bearer ${s.access_token}` } });
    const p = r.ok ? (await r.json())[0] : null;
    if (p && (p.role === 'dealer' || p.role === 'admin' || p.status === 'verified' || p.configurator === true)) unlock();
  } catch { /* not logged in */ }
}

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* The consent line of both forms, with the link to the privacy policy */
export const consentField = (brand) => `<label class="check-field"><input type="checkbox" name="consent" required><span>I agree to La Mare sp. z o.o. processing my data and contacting me about the offer.${
  brand.privacy ? ` <a href="${esc(brand.privacy)}" target="_blank" rel="noopener">Privacy policy</a>` : ''}</span></label>`;

/* A dialog with focus kept inside; returns { root, close } */
export function dialog(html, titleId) {
  const prev = document.activeElement, root = document.createElement('div');
  root.className = 'modal-root';
  root.innerHTML = `<div class="scrim"></div><div class="modal glass-heavy" role="dialog" aria-modal="true" aria-labelledby="${titleId}"><button class="icon-btn close" aria-label="Close">${icons.close}</button>${html}</div>`;
  translateDom(root);
  document.body.appendChild(root);
  const close = () => { root.remove(); removeEventListener('keydown', onKey); prev?.focus?.(); };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key !== 'Tab') return;
    const f = [...root.querySelectorAll('button, summary, a[href], input:not([tabindex="-1"]), textarea')].filter((x) => x.offsetParent);
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  };
  addEventListener('keydown', onKey);
  root.querySelector('.scrim').addEventListener('click', close);
  root.querySelector('.close').addEventListener('click', close);
  return { root, close };
}

/* The contact form. then() runs once the prices are open (at once when they already are). */
export function askForPrices(brand, model, { toast, then = () => {} } = {}) {
  if (open) return then();
  const { root, close } = dialog(`
      <h2 id="lead-title">See the full price</h2>
      <p class="sub">Prices open as soon as you fill in the form. We will contact you about a quote or a meeting.</p>
      <form novalidate>
        <div class="field-row">
          <div class="field"><label for="l-first">First name</label><input id="l-first" name="firstName" autocomplete="given-name" required></div>
          <div class="field"><label for="l-last">Last name</label><input id="l-last" name="lastName" autocomplete="family-name" required></div>
        </div>
        <div class="field-row">
          <div class="field"><label for="l-email">E-mail</label><input id="l-email" name="email" type="email" autocomplete="email" required></div>
          <div class="field"><label for="l-phone">Phone</label><input id="l-phone" name="phone" type="tel" autocomplete="tel" required></div>
        </div>
        <input name="_honey" type="text" tabindex="-1" autocomplete="off" aria-hidden="true" style="display:none">
        ${consentField(brand)}
        <label class="check-field"><input type="checkbox" name="newsletter"><span>I would like to receive the La Mare newsletter (new models, events). Optional.</span></label>
        <p class="form-error" role="alert" hidden></p>
        <button class="btn btn-primary btn-block" type="submit">Show prices</button>
        <p class="form-note">${esc(t('Prefer to talk? Call {0} or write to {1}', gate.phone, brand.quoteEmail))}${live() && gate.login ? `<br><a href="${esc(gate.login)}">I have a dealer or customer account: log in</a>` : ''}</p>
      </form>`, 'lead-title');
  const form = root.querySelector('form'), err = root.querySelector('.form-error');
  const say = (msg, field) => { err.textContent = t(msg, gate.phone); err.hidden = false; form.elements[field]?.focus(); };
  if (!matchMedia('(pointer: coarse)').matches) form.elements.firstName.focus({ preventScroll: true });
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); err.hidden = true;
    const d = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));
    if (d.firstName.length < 2 || d.lastName.length < 2) return say('Enter your first and last name.', d.firstName.length < 2 ? 'firstName' : 'lastName');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) return say('Enter a valid e-mail address.', 'email');
    if (d.phone.replace(/\D/g, '').length < 7) return say('Enter your phone number.', 'phone');
    if (!d.consent) return say('Please tick the data processing consent.', 'consent');
    Object.assign(person, { name: `${d.firstName} ${d.lastName}`, email: d.email, phone: d.phone });
    if (!live()) { close(); unlock(); toast?.(t('Preview: prices are open, nothing was sent'), 5000); return then(); }
    const btn = form.querySelector('[type="submit"]'); btn.disabled = true; btn.textContent = t('Sending…');
    let token = '';
    try {
      const r = await fetch(gate.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ firstName: d.firstName, lastName: d.lastName, email: d.email, phone: d.phone,
        model: `${model.name} (3D)`, lang: getLang(), newsletter: !!d.newsletter, _honey: d._honey || '' }) });
      const j = await r.json().catch(() => ({}));
      if (r.ok) token = j.token || '';
      else if (['name', 'phone', 'email'].includes(j.error)) {
        btn.disabled = false; btn.textContent = t('Show prices');
        return say({ name: 'Enter your first and last name.', phone: 'Enter your phone number.', email: 'Enter a valid e-mail address.' }[j.error], { name: 'firstName' }[j.error] ?? j.error);
      }
    } catch { /* no connection */ }
    if (!token) { btn.disabled = false; btn.textContent = t('Show prices'); return say('The form could not be sent. Try again or call: {0}.'); }
    write(gate.key, token);
    if (gate.mail) fetch(`https://formsubmit.co/ajax/${gate.mail}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({
      _subject: `Konfigurator 3D: nowy klient ${person.name}`, _template: 'table', _captcha: 'false', 'Imię i nazwisko': person.name, 'E-mail': d.email, Telefon: d.phone, Model: model.name, Newsletter: d.newsletter ? 'tak' : 'nie',
      'Co dalej': 'Kontakt jest w panelu lamare.pl/panel, zakładka Newsletter (źródło: konfigurator).' }) }).catch(() => {});
    close(); unlock(); toast?.(t('Prices are open'), 2600); then();
  });
}
