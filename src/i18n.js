/* =========================================================================
   Languages: Polish, English, German. English is the text in the code and in config/, the other two come
   from src/ui/lang.js (buttons, messages, PDF) and config/lang-<brand>.js (options). A text without a
   translation stays English. The language comes from ?lang=, then the visitor's last choice, then the browser.
   ========================================================================= */
import UI from './ui/lang.js';

export const LANGS = ['pl', 'en', 'de'];
let lang = 'en', dict = UI;

export const getLang = () => lang;
export function initLang(more = {}) {
  dict = { ...UI, ...more };
  let kept = null; try { kept = localStorage.getItem('lang'); } catch { /* private mode */ }
  const asked = new URLSearchParams(location.search).get('lang'), wish = [asked, kept, navigator.language, 'en'].map((l) => (l ?? '').slice(0, 2).toLowerCase());
  lang = wish.find((l) => LANGS.includes(l)) ?? 'en';
  document.documentElement.lang = lang;
  return lang;
}
/* Another language: the page starts again with the same choices (they are in the address) */
export function setLang(l) {
  try { localStorage.setItem('lang', l); } catch { /* private mode */ }
  const u = new URL(location.href); u.searchParams.set('lang', l);
  location.replace(u.href);
}
const pick = (s, l) => (l === 'en' ? null : dict[s]?.[l === 'pl' ? 0 : 1]);
/* t('Loading {0}', name) */
export const t = (s, ...a) => (pick(s, lang) ?? s).replace(/\{(\d)\}/g, (_, i) => a[i] ?? '');

/* Fixed texts of a piece of the page: text, labels, tooltips, placeholders */
export function translateDom(root) {
  if (lang === 'en') return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const s = n.nodeValue.trim(), x = s && !/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName) && pick(s, lang);
    if (x) n.nodeValue = n.nodeValue.replace(s, x);
  }
  for (const el of [root, ...root.querySelectorAll('[aria-label], [title], [placeholder]')]) for (const a of ['aria-label', 'title', 'placeholder']) {
    const x = el.getAttribute?.(a) && pick(el.getAttribute(a), lang); if (x) el.setAttribute(a, x);
  }
}

/* The options in the visitor's language. Every option also keeps its Polish name (namePl, titlePl) for the office. */
export function localise(models) {
  const done = new WeakSet();
  const text = (o, k) => { if (o[k]) o[k] = t(o[k]); };
  for (const m of models) {
    text(m, 'tagline');
    for (const s of m.steps ?? []) if (!done.has(s)) { done.add(s); text(s, 'label'); }
    for (const c of Object.values(m.cameras ?? {})) if (!done.has(c)) { done.add(c); text(c, 'label'); }
    for (const g of m.groups) {
      if (!done.has(g)) {
        done.add(g);
        const en = g.title, pl = pick(en, 'pl') ?? g.titlePl ?? en, de = pick(en, 'de') ?? g.titleDe ?? en;
        g.titlePl = pl; g.title = { en, pl, de }[lang];
        text(g, 'desc'); text(g, 'room');
      }
      for (const o of g.options) {
        if (done.has(o)) continue;
        done.add(o);
        const en = o.name, pl = o.namePl ?? pick(en, 'pl') ?? en, de = o.nameDe ?? pick(en, 'de') ?? en;
        o.namePl = pl; o.name = { en, pl, de }[lang];
        for (const k of ['desc', 'note', 'priceLabel']) text(o, k);
      }
    }
  }
}
