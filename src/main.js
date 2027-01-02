/* =========================================================================
   Boot — loads brand config (?brand=lamare), builds stage + UI, wires state
   ========================================================================= */
import * as THREE from 'three';
import { createStage, prefetch } from './engine/stage.js';
import { laterOf } from './files.js';
import { buildPlaceholderBoat } from './engine/placeholderBoat.js';
import { Configurator, formatPrice } from './engine/configurator.js';
import { createApplier } from './engine/applier.js';
import { upgradeMaterials } from './engine/materials.js';
import { SHEET, COMPACT, TOUCH } from './ui/viewport.js';
import { addFittings, FITTINGS_FILE } from './engine/fittings.js';
import { sealCeilings } from './engine/seams.js';
import { removeHiddenFaces } from './engine/zfight.js';
import { createPhotoMode } from './engine/photo.js';
import { createLook } from './engine/look.js';
import { createCloseups } from './engine/closeups.js';
import { openCloseups } from './ui/closeups.js';
import { createPanoView } from './ui/panoview.js';
import { t, initLang, getLang, setLang, LANGS, translateDom, localise } from './i18n.js';
import { loadPanelPrices, applyPanelPrices } from './engine/prices.js';
import { initAccess, pricesOpen, onPrices, askForPrices } from './ui/access.js';

/* D5 panorama file names: view__option-version__option-version.jpg
   An option left out of the name means that option's standard (first) choice. */
function parsePano(file) {
  const [view, ...parts] = file.replace(/\.[a-z]+$/i, '').split('__');
  const opts = {};
  for (const part of parts) { const i = part.indexOf('-'); if (i > 0) opts[part.slice(0, i)] = part.slice(i + 1); }
  return { file, view, opts };
}
/* Best render for a room: every option that matches the current choice scores,
   options earlier in the priority list score more (ceiling > bath set > …). */
function bestPano(room, files, cfg, priority) {
  let best = null, bestScore = -1;
  for (const f of files) {
    if (f.view !== room) continue;
    let score = 0;
    priority.forEach((gid, i) => {
      const g = cfg.groups.get(gid); if (!g) return;
      const implied = f.opts[gid] ?? g.options[0].id;
      if (implied === cfg.state.get(gid)) score += 2 ** (priority.length - i);
    });
    if (score > bestScore) { bestScore = score; best = f; }
  }
  return best;
}
import { renderPanel, segmented, toast, priceTicker, openQuote } from './ui/ui.js';
import { makeSheet } from './ui/sheet.js';
import { createChooser } from './ui/chooser.js';
import { viewBar } from './ui/viewbar.js';
import { openPanorama } from './ui/panorama.js';
import { icons, abitMark, abitPaths, ABIT_VIEWBOX } from './ui/icons.js';

/* The abit. wordmark split into one small SVG per letter part, so the browser can animate them on
   the compositor while the main thread is busy (PDF renders, model loading). styles: .pdf-logo */
const abitLogoParts = () => (abitPaths.match(/<path[^>]*\/>/g) ?? [])
  .map((el, i) => `<svg viewBox="${ABIT_VIEWBOX}" style="--i:${i}">${el}</svg>`).join('');

// Engine mark — inject once, before anything can fail, so the loader always shows it
document.querySelectorAll('[data-abit]').forEach((el) => el.insertAdjacentHTML('beforeend', ` <a class="abit-link" href="https://witkowskidesign.com" target="_blank" rel="noopener" title="witkowskidesign.com">${abitMark()}</a>`));

const $ = (s) => document.querySelector(s);
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const progress = (p) => {
  $('.loader-bar i').style.width = `${Math.round(p * 100)}%`;
  // model switch: the La Mare sun rises with the loading, fully up when the model is ready
  const sun = document.querySelector('.model-busy .sun-loader i');
  if (sun) sun.style.transform = `translateY(${((1 - Math.min(1, Math.max(0, p))) * 88).toFixed(1)}%)`;
};

async function boot() {
  const params = new URLSearchParams(location.search);
  const brandId = (params.get('brand') || 'lamare').replace(/[^a-z0-9_-]/gi, '');
  const { default: config } = await import(`../config/${brandId}.js`);
  const { brand } = config; let light = null;
  progress(0.2);
  const startModel = () => { const id = new URLSearchParams(location.hash.slice(1)).get('m'); return config.models.find((m) => m.id === id) ?? config.models.find((m) => m.id === config.defaultModel) ?? config.models[0]; };
  // An address without a boat opens the first screen with all of them
  const named = config.models.some((m) => m.id === new URLSearchParams(location.hash.slice(1)).get('m'));
  const choose = config.models.length > 1 && !!brand.sideViews;
  // The boat is on its way while the page, the prices and the 3D stage get ready (phones: only its main file)
  function fetchEarly(m) { const few = TOUCH.matches || COMPACT.matches; if (m.glb) prefetch([m.glb, ...(few ? [] : [...(m.parts ?? []), ...Object.values(m.layoutParts ?? {}).filter((u) => u === m.layoutParts[m.groups.find((g) => g.id === 'layout').options[0].id]), ...(m.fittings ? [FITTINGS_FILE] : [])])]); lightFor(m); }
  if (named || !choose) fetchEarly(startModel());
  /* Light volume of the rich look (off with ?look=plain), on its way as { id, job } until dressUp uses it */
  function lightFor(m) {
    if (params.get('look') === 'plain' || !m.look) return null;
    if (light?.id !== m.id) light = { id: m.id, job: createLook(m.id, m.leds).catch((err) => (console.warn('[look] standard look for', m.id, err), null)) };
    return light.job;
  }

  /* Language, prices of the panel, contact form */
  const words = await import(`../config/lang-${brandId}.js`).then((m) => m.default, () => ({}));
  initLang(words);
  translateDom(document.body);
  document.querySelector('meta[name="description"]').content = t('Configure your houseboat in 3D.');
  brand.vatNote = t(brand.vatNote);
  brand.docLocale = { pl: 'pl-PL', en: 'en-GB', de: 'de-DE' }[getLang()];
  const panelPrices = Promise.all([loadPanelPrices(brand.inquiry?.supabase), initAccess(brand)]).then(([ovr]) => {
    for (const m of config.models) applyPanelPrices(m, m.sitePrices, ovr);
    localise(config.models);
  });

  /* Brand */
  document.documentElement.style.setProperty('--accent', brand.accent);
  document.documentElement.style.setProperty('--accent-contrast', brand.accentContrast);
  document.title = t('{0} Configurator · abit.', brand.name);
  document.querySelectorAll('.brand-mark').forEach((el) => (el.textContent = brand.name));
  if (brand.euMark) {   // EU funding mark under the panel buttons
    const lang = getLang() === 'pl' ? 'pl' : 'en';
    const m = brand.euMark[lang] ?? brand.euMark.en, a = $('#eu-mark');
    a.href = brand.euMark.href;
    a.title = t('Project co-funded by the European Union');
    a.innerHTML = `<img src="${m.src}" width="${m.w}" height="${m.h}" alt="${m.alt}" decoding="async">`;
    a.hidden = false;
    const c = a.cloneNode(true); c.removeAttribute('id'); $('.chooser-foot').insertBefore(c, $('.chooser-foot .engine-mark'));
  }

  /* First screen */
  const chooser = choose ? createChooser(config.models, brand, { onLook: fetchEarly, showPrices: pricesOpen }) : null;
  $('#home-btn').disabled = !choose;
  const firstPick = chooser && !named ? chooser.open() : null;
  if (firstPick) $('.loader').classList.add('done');

  /* Stage */
  const stage = createStage($('#stage'));
  stage.onLost(() => toast(t('The 3D view has stopped. Your choices are kept.'), 6e5, { label: t('Load again'), run: () => location.reload() }));
  if (params.has('fps')) import('./ui/fps.js').then((m) => m.createFps(stage));
  if (firstPick) stage.setPaused(true);          // nothing to draw until a boat is chosen
  stage.setEnvironment(brand.environment);   // studio HDRI for lighting and reflections
  // Photoreal stills by path tracing for "Save image" and the PDF. brand.photorealLive: the view
  // also refines in place whenever the camera rests (off: the live view stays the normal render).
  const photo = brand.photoreal === false ? null : createPhotoMode(stage, { live: brand.photorealLive === true });
  if (photo) stage.setPhoto(photo);

  /* Theme: auto → light → dark */
  const themeBtn = $('#theme-btn');
  const mqDark = matchMedia('(prefers-color-scheme: dark)');
  let themePref = store.get('theme') || 'auto';
  const themeName = () => t({ auto: 'Automatic', light: 'Light', dark: 'Dark' }[themePref]);
  let onTheme = null;
  const applyTheme = () => {
    const mode = themePref === 'auto' ? (mqDark.matches ? 'dark' : 'light') : themePref;
    document.documentElement.dataset.theme = mode;
    stage.setTheme(mode);
    themeBtn.innerHTML = icons[themePref === 'auto' ? 'auto' : themePref === 'light' ? 'sun' : 'moon'];
    onTheme?.(); themeBtn.setAttribute('aria-label', `${t('Theme: {0}', themeName())}. ${t('Change theme')}`);
  };
  themeBtn.addEventListener('click', () => {
    themePref = { auto: 'light', light: 'dark', dark: 'auto' }[themePref];
    store.set('theme', themePref); applyTheme(); toast(t('Theme: {0}', themeName()), 1400);
  });
  mqDark.addEventListener('change', applyTheme);
  applyTheme();

  /* Language: PL, EN, DE */
  const langBtn = $('#lang-btn'), langMenu = $('#lang-menu');
  langBtn.firstElementChild.textContent = getLang().toUpperCase();
  langMenu.innerHTML = LANGS.map((l) => `<button type="button" role="menuitemradio" lang="${l}" data-lang="${l}" aria-checked="${l === getLang()}">${{ pl: 'Polski', en: 'English', de: 'Deutsch' }[l]}</button>`).join('');
  /* A button with a menu under it: one open at a time, closed by a click beside it or Escape */
  const dropdown = (btn, menu, pick) => {
    const open = (on) => { menu.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) menu.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true }); };
    btn.addEventListener('click', () => open(menu.hidden));
    menu.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { open(false); pick(b.dataset); } });
    document.addEventListener('pointerdown', (e) => { if (!btn.parentElement.contains(e.target)) open(false); });
    btn.parentElement.addEventListener('keydown', (e) => {
      const all = [...menu.children], i = all.indexOf(document.activeElement);
      if (e.key === 'Escape') { open(false); btn.focus(); } else if (!menu.hidden && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); all[(i + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length].focus(); }
    });
  };
  dropdown(langBtn, langMenu, ({ lang }) => { if (lang !== getLang()) setLang(lang); });

  /* Where and when: on the lake by day, at sunset or in the evening with the lights on, or in the studio (the whole boat, floats and
     all, in neutral light). Until something is chosen the lake follows the page: a dark page shows the evening. */
  const sceneBtn = $('#scene-btn'), sceneMenu = $('#scene-menu');
  const SCENES = { day: ['Day', 'sun'], sunset: ['Sunset', 'sunset'], evening: ['Evening', 'moon'], studio: ['Studio', 'studio'] };
  let scenePref = store.get('scene'); if (!SCENES[scenePref]) scenePref = 'water';
  const sceneOf = () => (scenePref === 'studio' ? 'studio' : 'water');
  sceneMenu.innerHTML = Object.entries(SCENES).map(([k, [name, icon]]) => `<button type="button" role="menuitemradio" data-scene="${k}">${icons[icon]}<span>${t(name)}</span></button>`).join('');
  const showScene = () => {
    const now = scenePref === 'studio' ? 'studio' : stage.timeWanted() ?? (document.documentElement.dataset.theme === 'dark' ? 'evening' : 'day');
    document.documentElement.toggleAttribute('data-evening', now === 'evening');       // the glass panels let less of the dark lake through
    sceneBtn.innerHTML = icons[SCENES[now][1]]; sceneBtn.title = t('Light and place'); sceneBtn.setAttribute('aria-label', `${t('Light and place')}: ${t(SCENES[now][0])}`);
    for (const b of sceneMenu.children) b.setAttribute('aria-checked', String(b.dataset.scene === now));
  };
  const applyScene = () => { stage.setTime(scenePref); stage.setScene(sceneOf()); showScene(); };
  dropdown(sceneBtn, sceneMenu, ({ scene }) => { scenePref = scene; store.set('scene', scene); applyScene(); });
  applyScene();
  onTheme = showScene;

  /* Model */
  await panelPrices; chooser?.fill();
  if (firstPick) {
    // the chosen boat stays in view, from the side, while its 3D model loads
    firstPick.then((m) => { fetchEarly(m); progress(0.05); const v = brand.sideViews[m.id], l = $('.loader'); l.classList.remove('done'); if (v) $('.loader-inner').insertAdjacentHTML('afterbegin', `<img class="loader-boat" src="${v.src}" width="${v.w}" height="${v.h}" alt="${m.name}">`); });
    const m = await firstPick;
    history.pushState(null, '', `#m=${m.id}`);    // "back" in the browser returns to the first screen
    stage.setPaused(false);
  }
  addEventListener('popstate', () => { if (!new URLSearchParams(location.hash.slice(1)).get('m')) location.reload(); });
  const hashParams = new URLSearchParams(location.hash.slice(1));
  let model = startModel();
  let cfg, applier, panel, cams;
  let panoView = null;              // interior 360° view, when the model has D5 panoramas
  const ticker = priceTicker($('#price-total'), brand);
  // the total, or the base price until the contact form is filled in
  const setPrice = (total) => {
    const all = pricesOpen();
    ticker(all ? total : model.basePrice);
    $('.price-label').textContent = t(all ? 'Total' : 'Base price');
    $('#price-sub').textContent = brand.vatNote;
    $('#price-open').hidden = all;
  };
  const withPrices = (then) => askForPrices(brand, model, { toast, then });
  $('#price-open').addEventListener('click', () => withPrices());
  onPrices(() => { if (!cfg) return; panel?.showPrices(); setPrice(cfg.total); });
  const qrUrl = () => `${location.origin}${location.pathname}?lang=${getLang()}#${cfg.encodeShort()}`;
  const shareUrl = () => `${location.origin}${location.pathname}${location.search}#${cfg.encode()}`;

  /* Put a model (placeholder, configured GLB or dropped file) on stage and bind it */
  function mount(root, m, { source, isGLB, dropped = false }) {
    closeups?.close(true);
    stage.setScene(sceneOf());
    const info = isGLB ? stage.normalize(root, m.transform) : null;
    // CAD materials → physical finishes (glass, metal, paint…) before the applier binds them
    const finishes = isGLB ? upgradeMaterials(root, { rules: m.finishes, high: stage.highQuality }) : null;
    if (finishes) console.info('[configurator] finishes', finishes);
    // CAD faces hidden flush under other surfaces flicker (z-fighting): drop them
    if (isGLB && m.hiddenFaces) console.info('[configurator] hidden faces removed', removeHiddenFaces(root, m.hiddenFaces));
    stage.setModel(root, { waterline: m.waterline });
    if (isGLB && !dropped) sealCeilings(root);
    if (isGLB && !dropped) addFittings(root, m.fittings);          // toilets, radiators, doors … in every room that is loaded
    if (modelRoot !== root) release(modelRoot);
    modelRoot = root;
    applier?.dispose();
    applier = createApplier(root, m, stage);
    applier.apply(cfg, { instant: true });
    const dressed = dressUp(root, m);
    const r = applier.report;
    const missing = [...r.materials, ...r.objects].filter((x) => !x.found).length;
    console.info('[configurator] model check', { source, ...info, ...r });
    // Developer aid only — customers never see it
    const dev = dropped || params.has('debug');
    if (dev && missing) toast(`${missing} configurable name(s) not found in the model — see Model check`, 4200);
    if (dev) showModelCheck(r, { source, info });
    return dressed;
  }

  /* Rich look, switched off with ?look=plain; for models that have a light volume in assets/look */
  let look = null, lookOf = null, closeups = null;
  async function dressUp(root, m) {
    if (params.get('look') === 'plain') return;
    if (lookOf !== m.id) {
      look?.dispose(); look = null; lookOf = m.id; stage.setLook(null);
      if (!m.look) return;
      const made = await lightFor(m); light = null;
      if (lookOf !== m.id) return made?.dispose();       // another boat was chosen meanwhile
      look = made;
    }
    if (!look || !modelRoot) return;
    look.apply(modelRoot); stage.setLook(look);
  }

  /* What comes after the first picture: floor plans in files of their own (m.layoutParts: { layout option id: file }), when
     first chosen, and the second half of every file (laterOf): what the standard boat does not show, right after the boat is
     on screen. One at a time, so the boat is dressed once per step. */
  let attached = new Set(), modelRoot = null, planning = null;                // planning: the floor plan on its way
  let later = null, queue = Promise.resolve();                                // later: the second half on its way
  const layoutPart = (m) => m.layoutParts?.[cfg.state.get('layout')];
  const halves = (urls) => urls.flatMap((u) => [u, laterOf(u)]).filter(Boolean);
  function attach(m, urls, onProgress) {
    const root = modelRoot, got = urls.map(() => 0);
    const loads = Promise.all(urls.map(async (url, i) => {
      const [shade, part] = await Promise.all([loadAO(m.ao?.[url.replace('-later', '')]), stage.loadGLB(url, (p) => { got[i] = p; onProgress?.(got.reduce((a, b) => a + b, 0) / got.length); })]);
      applyAO(part, shade, m.ao?.intensity); return part;
    }));
    const job = Promise.all([loads, queue.catch(() => {})]).then(async ([parts]) => {
      if (root !== modelRoot) return;              // another model was chosen meanwhile
      for (const part of parts) {
        if (m.materialAliases) aliasMaterials(part, m.materialAliases);
        const add = [...part.children];
        add.forEach((o) => upgradeMaterials(o, { rules: m.finishes, high: stage.highQuality }));
        if (add.length) root.add(...add);
      }
      root.updateMatrixWorld(true);
      if (m.hiddenFaces) removeHiddenFaces(root, m.hiddenFaces);
      sealCeilings(root); addFittings(root, m.fittings);
      applier.dispose(); applier = createApplier(root, m, stage); applier.apply(cfg, { instant: true }); await dressUp(root, m); await stage.warm();
      stage.sceneChanged('geometry'); stage.invalidate(4);
    });
    queue = job; return job;
  }
  async function ensureLayout(m) {
    const url = layoutPart(m);
    if (!url || attached.has(url) || !modelRoot) return;
    attached.add(url);
    const veil = busy(t('Loading the floor plan')); progress(0);
    try { await attach(m, halves([url]), (p) => progress(p * 0.9)); progress(1); }
    catch (err) {
      attached.delete(url); console.error(err);
      toast(t('The floor plan could not be loaded. Please check your connection and choose it again.'), 5000);
    } finally { veil.close(); }
  }
  /* The second halves, quietly. A choice that needs one before it is here says that it is loading (waitFor). */
  function loadLater(m, urls, again = 2) {
    const root = modelRoot, job = attach(m, urls).catch(async (err) => {
      if (root !== modelRoot) return;
      if (again) { await new Promise((r) => setTimeout(r, 4000)); return root === modelRoot ? loadLater(m, urls, again - 1) : null; }
      console.error('[configurator] second half', err); incomplete();
    });
    const mine = later = job.then(() => { if (later === mine) { later = null; if (root === modelRoot) markNotShown(m); } });
    return mine;
  }
  function waitFor(g, o) {
    if (!later || !(cfg.option(g, o)?.show ?? []).some((n) => !applier.has(n))) return;
    const veil = busy(t('Loading this option')); later.finally(() => veil.close());
  }
  /* Free the graphics memory of a model that leaves the stage */
  function release(root) {
    root?.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.dispose();
      for (const mt of [].concat(o.material)) { for (const v of Object.values(mt)) if (v?.isTexture) v.dispose(); mt.dispose(); }
    });
  }
  /* Never show half a boat without a word: say it and offer to load again (the choices stay in the address) */
  const incomplete = () => setTimeout(() => toast(t('Part of the boat did not download.'), 30000,
    { label: t('Load again'), run: () => location.reload() }), 600);
  const busy = (text) => {
    const el = document.createElement('div'); el.className = 'model-busy';
    el.innerHTML = `<div class="model-busy-card glass-heavy" role="status"><div class="sun-loader" aria-hidden="true"><i></i></div><span>${text}</span></div>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add('on'));
    return { close() { el.classList.remove('on'); setTimeout(() => el.remove(), 350); } };
  };

  async function loadModel(m) {
    if (panoView) { panoView.dispose(); panoView = null; stage.setPaused(false); }
    model = m;
    cfg = new Configurator(m);
    if (hashParams.get('m') === m.id) cfg.decode(location.hash.slice(1));
    const plan = chooser?.takePlan(); if (plan) cfg.select('layout', plan, { silent: true });      // from "Compare two boats"
    let root = null; const lit = lookOf === m.id ? null : lightFor(m);
    /* Extra parts modelled separately (interior furniture, details). Same coordinate
       frame as the main model, merged in before normalising so they move with it. */
    attached = new Set(); later = null; queue = Promise.resolve();
    const first = layoutPart(m); if (first) attached.add(first);
    const wanted = [...(m.parts ?? []), ...(first ? [first] : [])], rest = [m.glb, ...wanted].filter(Boolean).map(laterOf).filter(Boolean);
    const std = cfg.encode() === new Configurator(m).encode();              // a boat with choices of its own comes whole
    const files = std ? wanted : [...wanted, ...rest];
    if (m.glb) {
      // the main model, its parts and the fittings all together
      const all = [m.glb, ...files, ...(files.length && m.fittings ? [FITTINGS_FILE] : [])], got = all.map(() => 0);
      // phones: two files at a time, so memory and a weak connection are not overloaded
      const done = await settleFew(all, TOUCH.matches || COMPACT.matches ? 2 : 6, async (url, i) => {
        const shade = loadAO(m.ao?.[url.replace('-later', '')]);
        const part = await stage.loadGLB(url, (p) => { got[i] = p; progress(0.05 + 0.8 * got.reduce((a, b) => a + b, 0) / got.length); });
        applyAO(part, await shade, m.ao?.intensity);
        return part;
      });
      const main = done[0], parts = main.status === 'fulfilled' ? done.slice(1, 1 + files.length) : [], kit = done[1 + files.length];
      if (main.status === 'fulfilled') root = main.value; else { console.error(main.reason); incomplete(); }
      if (root && kit?.status === 'fulfilled') { upgradeMaterials(kit.value, { rules: m.finishes, high: stage.highQuality }); root.userData.fittingKit = kit.value; }
      else if (kit?.status === 'rejected') console.warn('[configurator] fittings not loaded', kit.reason);
      parts.forEach((p, i) => {
        if (p.status === 'fulfilled') { const l = p.value.userData.later; if (l) root.userData.later = (root.userData.later ?? l.clone()).union(l); if (p.value.children.length) root.add(...p.value.children); }
        else console.warn('[configurator] part not loaded', files[i], p.reason);
      });
      if (parts.some((p) => p.status === 'rejected')) incomplete();
      await lit; progress(0.88);
    }
    if (root && m.materialAliases) aliasMaterials(root, m.materialAliases);
    await mount(root ?? buildPlaceholderBoat(), m, { source: root ? m.glb : 'built-in placeholder', isGLB: !!root });
    const ready = stage.warm(); progress(0.95);
    if (root && std && rest.length) later = ready.then(() => {}, () => {}).then(() => (modelRoot === root ? loadLater(m, rest) : null));

    $('#model-name').textContent = m.name;
    $('#model-tagline').textContent = m.tagline;
    $('#brand-model').textContent = m.name;

    // Fresh nodes on every model load so old click handlers don't stack up
    for (const sel of ['#panel-body', '#cams']) { const el = $(sel); el.replaceWith(el.cloneNode(false)); }
    panel = renderPanel($('#panel-body'), cfg, brand, {
      onSelect: (g, o) => { cfg.select(g, o); waitFor(g, o); focusCamera(m, g, o); },
      // greyed-out choice: say what it needs and offer to choose that
      onLocked: (g, o) => {
        const ref = cfg.needs(g, o); if (!ref) return;
        const name = o ? cfg.option(g, o)?.name : cfg.groups.get(g)?.title;
        if (ref.startsWith('!')) {
          const names = cfg.blockers(ref).map(([, , n]) => n).join(t(' and '));
          toast(t('{0} is not available with {1}', name, names), 6000, {
            label: t('Remove {0}', names),
            run: () => { cfg.clear(ref); if (cfg.available(g, o)) cfg.select(g, o); else cfg.emit(); focusCamera(m, g, o); },
          });
          return;
        }
        const [fg, fo, fname] = cfg.fix(ref);
        toast(t('To choose {0}, first choose {1}', name, cfg.describe(ref)), 6000, {
          label: t('Choose {0}', fname),
          run: () => { cfg.select(fg, fo); if (cfg.available(g, o)) { cfg.select(g, o); focusCamera(m, g, o); } else focusCamera(m, fg, fo); },
        });
      },
      onInterior: showInterior,
    });
    cfg.onChange((c, notes) => {
      applier.apply(c);
      { const before = planning; planning = ensureLayout(m).then(() => { markNotShown(m); return before; }); }
      if (panoView && panoRoom) { const url = panoUrl(panoRoom); if (url) panoView.show(url); }   // same room, matching render
      panel.sync();
      setPrice(c.total);
      history.replaceState(null, '', `#${c.encode()}`);
      notes.forEach((n) => toast(n, 3400));
      const rooms = presetsFor(step).map((x) => x.id).join();    // another layout has other rooms
      if (!panoView && rooms !== roomIds) buildCams(null);
    });
    markNotShown(m);
    setPrice(cfg.total);

    /* Steps (e.g. 1 · Exterior → 2 · Interior) and the camera views of each step.
       m.steps: [{ id, label, camera }]; groups carry `step`; presets with inside: true
       belong to the interior step. Models without steps show everything at once. */
    const steps = m.steps?.length ? m.steps : null;
    let step = steps ? steps[0].id : null;
    const presetsFor = (stepId) => {
      const all = Object.entries(m.cameras);
      const list = all.filter(([, c]) => (!steps || (stepId === 'interior') === !!c.inside) && (!c.when || c.when(cfg)));
      const items = list.map(([id, c]) => ({ id, label: c.label }));
      // D5 360° panoramas: a "360°" button with the interior views (or always, without steps)
      if (m.panoramas?.length && (!steps || stepId === 'interior')) items.push({ id: 'pano', label: '360°' });
      if (stage.boatRoot && !panoView) items.push({ id: 'closeups', label: t('Close-ups') });
      if (stage.boatRoot && drivable(m) && (!steps || stepId !== 'interior')) items.push({ id: 'drive', label: t('Test drive') });
      if (stage.boatRoot && (!steps || stepId !== 'interior')) items.push({ id: 'ar', label: t('See it at your place') });
      return items;
    };
    let roomIds = '';
    function buildCams(current) {
      roomIds = presetsFor(step).map((x) => x.id).join();
      cams = viewBar(presetsFor(step), current, (id) => {
        if (id === 'interior') { showInterior(); return; }
        if (id === 'pano') { showPanoramas(m); cams.set(null); return; }
        if (id === 'drive') { testDrive(m, () => cams?.set('exterior')); return; }
        if (id === 'ar') { cams?.set(null); seeAtHome(); return; }
        if (id === 'closeups') { startCloseups(m, () => (steps ? steps.find((x) => x.id === step).camera : 'exterior')); return; }
        stage.flyTo(camOf(m, id));
      }, t('Camera view'));
    }
    /* Interior as D5 360° panoramas (m.panoramaSet): the view shows the render that
       matches the chosen options and swaps when they change. Without files for this
       model the interior falls back to the live 3D views. */
    const panoSet = m.panoramaSet ?? null;
    let panoFiles = null, panoRoom = null;
    function panoUrl(room) {
      const f = bestPano(room, panoFiles || [], cfg, panoSet.options);
      return f ? `${panoSet.folder ?? 'panoramas'}/${f.file}` : null;
    }
    async function loadPanoList() {
      if (panoFiles) return panoFiles;
      try {
        const j = await (await fetch(panoSet.manifest, { cache: 'no-cache' })).json();
        panoFiles = (j.files || []).map(parsePano);
      } catch (err) { console.warn('[configurator] no panorama list', err); panoFiles = []; }
      return panoFiles;
    }
    const panoRooms = () => panoSet.views.filter((v) => panoFiles?.some((f) => f.view === v.id));
    function buildPanoCams(rooms) {
      cams = viewBar(rooms.map((r) => ({ id: r.id, label: r.name })), panoRoom, (id) => {
        panoRoom = id;
        const url = panoUrl(id); if (url) panoView?.show(url, { lookAt: rooms.find((r) => r.id === id).startLon ?? 180 });
      }, t('Room'));
    }
    async function enterPano() {
      await loadPanoList();
      const rooms = panoRooms();
      if (!rooms.length || step !== 'interior') return false;
      if (!rooms.some((r) => r.id === panoRoom)) panoRoom = rooms[0].id;
      if (!panoView) { panoView = createPanoView($('#stage')); syncInsets(); }
      stage.setPaused(true);
      buildPanoCams(rooms);
      panoView.show(panoUrl(panoRoom), { lookAt: rooms.find((r) => r.id === panoRoom).startLon ?? 180 });
      return true;
    }
    function exitPano() {
      if (!panoView) return;
      panoView.dispose(); panoView = null;
      stage.setPaused(false);
    }

    let stepSwitch = null;
    function setStep(id, { fly = true } = {}) {
      closeups?.close(true);
      step = id;
      const s = steps.find((x) => x.id === id);
      $('#panel-body').querySelectorAll('[data-step]').forEach((el) => { el.hidden = el.dataset.step !== id; });
      stepSwitch?.set(id);
      buildCams(s.camera);
      if (panoSet && id === 'interior') {
        // Panoramas if available, otherwise fly into the 3D interior
        enterPano().then((ok) => { if (!ok && fly && step === 'interior') stage.flyTo(camOf(m, s.camera)); });
        fly = false;
      } else {
        exitPano();
      }
      if (fly) {
        // Between outside and inside: walk through the front door (the doors slide open)
        const to = camOf(m, s.camera);
        if (m.entry && !!to.inside !== stage.isInterior()) {
          const land = to.inside && m.entry.land ? m.entry.land : to;
          stage.walkThrough(m.entry, land, { inward: !!to.inside });
          if (land !== to) cams?.set(null);
        } else stage.flyTo(to);
      }
      const top = { top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' };
      $('#panel-body').scrollTo(top); if (COMPACT.matches) $('.panel').scrollTo(top);
    }
    { const host = $('#step-switch'); host.replaceWith(host.cloneNode(false)); }
    if (steps) {
      const host = $('#step-switch'); host.hidden = false;
      stepSwitch = segmented(host, steps.map((s, i) => ({ id: s.id, label: `${i + 1} · ${s.label}` })), step, (id) => setStep(id), t('Configuration step'));
      // Continue / back at the end of each step
      steps.forEach((s, i) => {
        const nav = document.createElement('div');
        nav.className = 'step-nav'; nav.dataset.step = s.id;
        const next = steps[i + 1], prev = steps[i - 1];
        if (next) nav.insertAdjacentHTML('beforeend', `<button type="button" class="btn btn-primary btn-block" data-to="${next.id}">${t('Continue to interior')} →</button>`);
        if (prev) nav.insertAdjacentHTML('beforeend', `<button type="button" class="btn btn-glass btn-block" data-to="${prev.id}">← ${t('Back to exterior')}</button>`);
        nav.addEventListener('click', (e) => { const b = e.target.closest('[data-to]'); if (b) setStep(b.dataset.to); });
        $('#panel-body').appendChild(nav);
      });
      // phones and tablets: the EU mark closes the list of choices instead of the fixed panel foot
      const eu = $('#eu-mark'); if (!eu.hidden) { const c = eu.cloneNode(true); c.removeAttribute('id'); c.classList.add('eu-inline'); $('#panel-body').appendChild(c); }
      setStep(step, { fly: false });
    } else {
      $('#step-switch').hidden = true;
      buildCams('exterior');
    }
    await ready; if (model !== m) return;                // another boat was chosen meanwhile
    // Any manual orbit means no preset is current
    stage.controls.addEventListener('start', () => cams.set(null));
    stage.flyTo(camOf(m, 'exterior'), { instant: true });
    stage.camera.position.multiplyScalar(1.6);           // gentle intro dolly-in
    stage.flyTo(camOf(m, 'exterior'));
  }

  /* Outside views always show the whole boat (fit). A room view can depend on the choices (camera.view: (cfg) => ({ pos, target }), e.g. the bedroom
     of the chosen layout); camera.when: (cfg) => boolean leaves out rooms a layout does not have. */
  const camOf = (m, id) => { const c = m.cameras[id]; return !c ? c : c.view ? { ...c, ...c.view(cfg) } : c.inside ? c : { ...c, fit: true }; };

  /* Camera per option group (Twikit-style): picking an option shows the part it changes.
     config: group.camera / option.camera = preset id ('exterior'), { pos, target }
     or (cfg) => one of those, e.g. the steering console inside or outside. */
  /* Does this choice change anything in the 3D view of the chosen floor plan? (A heat pump does not.) */
  function shownIn3d(g, o) {
    if (!g || !o || g.type === 'material' || o.materials?.length || !applier) return true;
    if ((o.show ?? []).concat(o.hide ?? []).some((n) => applier.has(n))) return true;
    // a choice of one: taking away what another one shows is a change too ("none", "small fridge")
    return g.type === 'variant' && (g.id === 'layout' || g.options.some((x) => x !== o && (x.show ?? []).some((n) => applier.has(n))) && !o.price);
  }
  function markNotShown(m) {
    if (later) return;                   // half of the parts are still on their way
    for (const g of m.groups) for (const o of g.options) {
      const el = document.querySelector(`#panel-body .opt[data-g="${g.id}"][data-o="${o.id}"]`); if (!el) continue;
      let tag = el.querySelector('.opt-flat'); const flat = !!(o.price || o.priceLabel) && !shownIn3d(g, o);
      const text = flat ? t('Extra option, not shown in 3D') : o.schematic ? t('Schematic in 3D: size and stairs may differ') : '';
      if (!text) { tag?.remove(); continue; }
      if (!tag) { tag = document.createElement('span'); tag.className = 'opt-note opt-flat'; el.append(tag); }
      if (tag.textContent !== text) tag.textContent = text;
    }
  }

  /* Close-ups: detail after detail, with the chosen options as the caption */
  const groupCamera = (m) => (id) => { let c = m.groups.find((g) => g.id === id)?.camera; if (typeof c === 'function') c = c(cfg, { inside: stage.isInterior() }); return typeof c === 'string' ? camOf(m, c) : c; };
  function startCloseups(m, home) {
    const inside = stage.isInterior(), kit = createCloseups(stage, groupCamera(m)), views = new Map();
    const view = (s) => { if (!views.has(s.id)) views.set(s.id, kit.view(s, inside)); return views.get(s.id); };
    const shots = kit.list(inside).filter(view).map((s) => ({ title: t(s.title), go: () => stage.flyTo(view(s)),
      note: s.groups.filter((id) => m.groups.some((g) => g.id === id)).flatMap((id) => cfg.selectedOptions(id).map((o) => o.name)).join(' · ') }));
    if (!shots.length) return;
    closeups = openCloseups(shots, (silent) => { closeups = null; syncInsets(); if (!silent) { stage.flyTo(camOf(m, home())); cams?.set(home()); } });
    syncInsets();
  }

  /* The boat through the phone's camera (src/ar) */
  async function seeAtHome() {
    const name = model.name;
    try { const { openAr } = await import('./ar/ar.js'); await openAr(stage, { name, url: qrUrl, toast, ready: (async () => { await later; await planning; })() }); }
    catch (err) { console.error('[ar]', err); toast(t('The camera view could not be prepared. Please try again.')); }
  }

  /* Test drive on the lake (src/drive), from the camera buttons or by a click on the steering wheel */
  const drivable = (m) => !!m?.drive && m.drive.boat === m.id;
  let driving = null;
  async function testDrive(m, back) {
    if (driving || !drivable(m) || !modelRoot) return;
    closeups?.close(true); driving = true; const veil = busy(t('Preparing the lake'));
    try {
      await later; await planning;                                             // a floor plan just chosen comes first: its walls and its wheel belong to the drive
      const url = layoutPart(m); if (!modelRoot || (url && !attached.has(url))) { driving = null; back?.(); return; }
      const { startDrive } = await import('./drive/drive.js'), pack = m.groups.find((g) => g.id === 'package'), now = cfg.state.get('package'), own = now && now !== 'static';
      const wasScene = stage.sceneWanted?.(); if (stage.sceneKind() !== 'water') await stage.setScene('water');
      driving = await startDrive(stage, { spec: m.drive, engine: own ? now : m.drive.lent, lent: own ? null : pack.options.find((o) => o.id === m.drive.lent).name, boatName: m.name, helm: cfg.state.get('helm'), pocket: cfg.state.get('doors') === 'drzwi-przesuwne-vector-w-scianie', layout: cfg.state.get('layout') ?? 'one',
        dark: stage.time() === 'evening', onQuote: () => openQuote(cfg, brand, { shareUrl }),
        onExit: () => { driving = null; if (wasScene && wasScene !== 'water') stage.setScene(wasScene); syncInsets(); stage.flyTo(camOf(m, 'exterior'), { instant: true }); back?.(); } });
      syncInsets(); window.configurator.drive = driving;
    } catch (err) { driving = null; syncInsets(); console.error('[drive]', err); toast(t('The test drive did not load. Try again.')); back?.(); }
    finally { veil.close(); }
  }

  { const canvas = stage.renderer.domElement, ray = new THREE.Raycaster(), at = new THREE.Vector2(); let down = null;
    canvas.addEventListener('pointerdown', (e) => { down = e.isPrimary && !e.button ? [e.clientX, e.clientY, performance.now()] : null; });
    canvas.addEventListener('pointerup', (e) => {
      if (!down || driving || !drivable(model) || stage.isWalking() || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || performance.now() - down[2] > 500) return;
      const r = canvas.getBoundingClientRect(); ray.setFromCamera(at.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), stage.camera);
      const seen = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
      const hit = ray.intersectObject(stage.boatRoot, true).find((h) => seen(h.object)); if (!hit) return;
      let on = false; const box = new THREE.Box3();           // between the spokes counts too
      stage.boatRoot.traverse((o) => { if (!on && o.isMesh && [].concat(o.material).some((x) => x?.name === 'MAT_Wheel') && seen(o)) on = box.setFromObject(o).expandByScalar(0.12).containsPoint(hit.point); });
      if (on) testDrive(model, () => cams?.set('exterior'));
    }); }

  function focusCamera(m, groupId, optionId) {
    closeups?.close(true);
    if (panoView) return;            // interior shown as 360° renders: no 3D flights
    const g = m.groups.find((x) => x.id === groupId);
    if (!shownIn3d(g, g?.options.find((o) => o.id === optionId))) return;     // nothing to look at: stay where we are
    let view = g?.options.find((o) => o.id === optionId)?.camera ?? g?.camera;
    if (typeof view === 'function') view = view(cfg, { inside: stage.isInterior() });   // a view that depends on other choices
    if (!view) return;
    const preset = typeof view === 'string' ? camOf(m, view) : view;
    if (!preset) { console.warn(`[configurator] unknown camera "${view}" in group ${groupId}`); return; }
    stage.flyTo(preset);
    cams?.set(typeof view === 'string' ? view : null);
  }

  /* Fixed 360° renders (e.g. D5 panoramas) — model.panoramas: [{ id, name, file, startLon? }] */
  function showPanoramas(m) {
    openPanorama({
      title: m.name,
      layouts: m.panoramas.map((p) => ({ id: p.id, name: p.name, panorama: p.file, startLon: p.startLon })),
      current: m.panoramas[0].id,
    });
  }

  function showInterior() {
    const g = model.groups.find((x) => x.id === 'layout');
    if (!g) return;
    openPanorama({
      title: model.name,
      layouts: g.options.map((o) => ({ id: o.id, name: o.name, panorama: o.panorama })),
      current: cfg.state.get('layout'),
      onSelectLayout: (id) => cfg.select('layout', id),
    });
  }

  /* Switching model: a small card over the 3D view with the La Mare sun rising behind the water
     lines as the new model loads (progress() moves it) (the page stays as it is underneath). */
  let switching = 0;
  async function switchModel(m) {
    const token = ++switching;
    document.querySelector('.model-busy')?.remove();
    const veil = document.createElement('div');
    veil.className = 'model-busy';
    veil.innerHTML = `<div class="model-busy-card glass-heavy" role="status"><div class="sun-loader" aria-hidden="true"><i></i></div><span>${t('Loading {0}', m.name)}</span></div>`;
    document.body.appendChild(veil);
    requestAnimationFrame(() => veil.classList.add('on'));
    progress(0);                                   // the sun starts under the water
    try { await loadModel(m); }
    finally {
      if (token === switching) {
        progress(1);                               // fully risen when the model is there
        await new Promise((r) => setTimeout(r, 450));
        veil.classList.remove('on'); setTimeout(() => veil.remove(), 350);
      } else veil.remove();
    }
  }

  /* Model switcher (only shown with 2+ models) */
  let switcher = null;
  if (config.models.length > 1) {
    const host = $('#model-switch'); host.hidden = false;
    const change = (m) => { history.replaceState(null, '', `#m=${m.id}`); switchModel(m); };
    switcher = segmented(host, config.models.map((m) => ({ id: m.id, label: m.name })), model.id, (id) => change(config.models.find((x) => x.id === id)), t('Model'));
    // the brand button in the top bar: back to all boats; the current one keeps its choices until another is picked
    if (chooser) $('#home-btn').addEventListener('click', async () => {
      stage.setPaused(true);
      const m = await chooser.open(model, cfg?.state.get('layout'));
      stage.setPaused(!!panoView);
      if (m && m !== model) { switcher.set(m.id); change(m); } else {
        const plan = m && chooser.takePlan(); if (plan && cfg.state.get('layout') !== plan) cfg.select('layout', plan);
        $('#home-btn').focus({ preventScroll: true });
      }
    });
  }

  await loadModel(model);
  if (params.get('ar') === '1') {                      // from the QR code on a computer
    const u = new URL(location.href); u.searchParams.delete('ar'); history.replaceState(null, '', u.href); seeAtHome();
  }
  // A pasted share link in the same tab only changes the hash — reload to apply it.
  addEventListener('hashchange', () => location.reload());

  /* Drag & drop a .glb onto the page to test an export against the current config */
  async function loadFile(file) {
    if (!/\.(glb|gltf)$/i.test(file.name)) { toast('Drop a .glb file exported from Blender'); return; }
    toast(`Loading ${file.name}…`, 1600);
    const url = URL.createObjectURL(file);
    try {
      const root = await stage.loadGLB(url);
      mount(root, model, { source: `${file.name} (${(file.size / 1e6).toFixed(1)} MB, dropped)`, isGLB: true, dropped: true });
    } catch (err) {
      console.error(err); toast(`Couldn’t read ${file.name}: ${err.message || err}`, 5000);
    } finally { URL.revokeObjectURL(url); }
  }
  addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dropping'); });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
  addEventListener('drop', (e) => {
    e.preventDefault(); document.body.classList.remove('dropping');
    const f = e.dataTransfer?.files?.[0]; if (f) loadFile(f);
  });
  window.configurator = { stage, photo, loadFile, get cfg() { return cfg; }, get report() { return applier.report; }, get later() { return later; } };

  /* Actions */
  $('#share-btn').addEventListener('click', async () => {
    const url = shareUrl();
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: t('{0}: my configuration', model.name), url });
      else { await navigator.clipboard.writeText(url); toast(t('Link copied. Anyone with it sees this configuration')); }
    } catch { /* user cancelled share sheet */ }
  });
  let busyPicture = false;
  $('#snap-btn').addEventListener('click', async () => {
    if (busyPicture) return; busyPicture = true;
    try {
      const a = document.createElement('a');
      // Instant screenshot of the current view (same render as on screen, 2400 px wide);
      // the slower photoreal path tracing is kept for the PDF.
      a.href = stage.snapshot(2400, { best: true }); a.download = `${model.id}-configuration.png`; a.click();
      toast(t('Image saved'));
    } finally { busyPicture = false; }
  });
  /* PDF of the configuration: exterior and interior views from the 3D model + specification */
  $('#spec-btn').addEventListener('click', () => withPrices(async () => {
    if (busyPicture) return; busyPicture = true;
    const veil = document.createElement('div');
    veil.className = 'pdf-busy';
    veil.innerHTML = `<div class="pdf-card glass-heavy" role="status"><div class="pdf-logo" aria-hidden="true">${abitLogoParts()}</div><strong>${t('Creating your PDF')}</strong><span>${t('Preparing…')}</span><i><b></b></i></div>`;
    document.body.appendChild(veil);
    const set = (text, p) => { veil.querySelector('span').textContent = text; veil.querySelector('b').style.width = `${Math.round(p * 100)}%`; };
    try {
      await later; await planning; const { makeConfigurationPdf } = await import('./ui/pdf.js');
      const { blob, filename } = await makeConfigurationPdf({ stage, cfg, brand, shareUrl, qrUrl, onProgress: set });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      toast(t('PDF saved'));
    } catch (err) {
      console.error(err); toast(t('Sorry, the PDF could not be created'));
    } finally { veil.remove(); busyPicture = false; }
  }));
  $('#quote-btn').addEventListener('click', () => openQuote(cfg, brand, { shareUrl }));


  /* Keep the boat centred in the area the panel doesn't cover */
  const setInsets = (v) => { stage.setInsets(v); panoView?.setInsets({ right: v.right, bottom: v.bottom }); };
  let sheetShown = 0;
  function syncInsets() {
    // the view buttons stand on the edge of the sheet
    document.documentElement.style.setProperty('--sheet-shown', `${Math.round(Math.min(sheetShown, innerHeight * 0.66))}px`);
    if (driving) return setInsets({ right: 0, top: 0, bottom: 0 });
    // above the sheet, clear of the top bar; pulled right up, the boat keeps a strip of its own
    if (SHEET.matches) setInsets({ right: 0, top: innerHeight < 600 ? 104 : closeups ? 176 : 76, bottom: Math.min(sheetShown, innerHeight * 0.66) });
    else setInsets({ right: innerWidth - $('.panel').getBoundingClientRect().left, top: COMPACT.matches ? 28 : 0, bottom: COMPACT.matches ? 36 : 0 });
  }
  /* The part of the screen for the boat in the outside views: clear of the panel or sheet, the top bar and the view buttons */
  stage.setSafeArea(() => {
    const box = (s) => $(s).getBoundingClientRect(), gap = COMPACT.matches || SHEET.matches ? 8 : 16;
    const x1 = SHEET.matches ? innerWidth : box('.panel').left;
    let y0 = box('.topbar').bottom, y1 = SHEET.matches ? innerHeight - Math.min(sheetShown, innerHeight * 0.66) : innerHeight;
    const c = box('#cams'); if (c.height) { if (c.top + c.bottom > y0 + y1) y1 = Math.min(y1, c.top); else y0 = Math.max(y0, c.bottom); }
    return { x0: gap, y0: y0 + gap, x1: x1 - gap, y1: y1 - gap };
  });
  makeSheet($('.panel'), [$('.sheet-handle'), $('.panel-head'), $('.panel-foot')], { onMove: (px) => { sheetShown = px; syncInsets(); } });
  addEventListener('resize', syncInsets);
  SHEET.addEventListener('change', syncInsets); COMPACT.addEventListener('change', syncInsets);
  syncInsets();
  // iOS drops the 3D view of a page left in the background: start again with the same choices
  stage.renderer.domElement.addEventListener('webglcontextrestored', () => location.reload());

  progress(1);
  setTimeout(() => $('.loader').classList.add('done'), 250);
}

/* Promise.allSettled with at most `few` running at once */
async function settleFew(list, few, run) {
  const out = list.map(() => null); let next = 0;
  const worker = async () => {
    while (next < list.length) {
      const i = next++;
      try { out[i] = { status: 'fulfilled', value: await run(list[i], i) }; } catch (reason) { out[i] = { status: 'rejected', reason }; }
    }
  };
  await Promise.all(Array.from({ length: Math.min(few, list.length) }, worker));
  return out;
}

/* Baked ambient occlusion (scripts/interior/bake_ao.py): one atlas per model file, laid
   out in its second UV set (TEXCOORD_1). Darkens corners, contact areas and closed rooms
   for the light that comes from the environment, so interiors stop looking flat. */
const loadAO = async (url) => {
  if (!url) return null;
  try { return await new THREE.TextureLoader().loadAsync(url); } catch (err) { console.warn('[configurator] AO map not loaded', url, err); return null; }
};
function applyAO(root, tex, intensity = 1) {
  if (!tex) return;
  tex.flipY = false; tex.channel = 1; tex.colorSpace = THREE.NoColorSpace;
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry.attributes.uv1) return;
    for (const mat of [].concat(o.material)) { mat.aoMap = tex; mat.aoMapIntensity = intensity; mat.needsUpdate = true; }
  });
  // A mesh without UV2 that shares one of those materials gets its own copy without AO
  // (its shader would otherwise read a UV set it doesn't have)
  const plain = new Map();
  root.traverse((o) => {
    if (!o.isMesh || o.geometry.attributes.uv1) return;
    const list = [].concat(o.material).map((m) => {
      if (!m?.aoMap) return m;
      if (!plain.has(m)) { const c = m.clone(); c.aoMap = null; plain.set(m, c); }
      return plain.get(m);
    });
    o.material = Array.isArray(o.material) ? list : list[0];
  });
}

/* Give CAD materials configurable names without editing the model file.
   rules: [{ match: 'regex on material name', object: 'regex on mesh or parent name' (optional), to: 'MAT_X' }]
   With `object`, only those meshes get the new name (the material is cloned for them),
   so e.g. pine door leaves can become MAT_Door while pine deck beams stay as they are. */
function aliasMaterials(root, rules) {
  const compiled = rules.map((r) => ({ ...r, re: new RegExp(r.match, 'i'), obj: r.object ? new RegExp(r.object, 'i') : null, clones: new Map() }));
  const named = (r, m) => {
    if (!r.obj && !r.tint) { m.name = r.to; return m; }
    if (!r.clones.has(m)) {
      const c = m.clone(); c.name = r.to;
      if (r.tint) c.color.multiplyScalar(r.tint);   // e.g. 0.7 = a bit darker
      r.clones.set(m, c);
    }
    return r.clones.get(m);
  };
  root.updateMatrixWorld(true);
  const meshes = []; root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const o of meshes) {
    const names = [o.name, o.parent?.name ?? ''];
    const find = (m) => compiled.find((x) => x.above == null && x.below == null && x.re.test(m?.name ?? '') && (!x.obj || names.some((n) => x.obj.test(n))));
    // Height rules (`above` / `below`, model metres) only take the faces in that band
    const band = compiled.filter((x) => x.above != null || x.below != null);
    const mats = [].concat(o.material);
    if (band.length && o.geometry.index && mats.some((m) => band.some((x) => x.re.test(m?.name ?? '') && (!x.obj || names.some((n) => x.obj.test(n)))))) splitByHeight(o, band, names, named);
    const list = [].concat(o.material).map((m) => { const r = find(m); return r && r.above == null && r.below == null ? named(r, m) : m; });
    o.material = Array.isArray(o.material) ? list : list[0];
  }
}

/* Move the triangles of a matching material whose top lies below `below` (or bottom above `above`)
   into a new material group, so one CAD surface can be two configurable parts. */
function splitByHeight(o, rules, names, named) {
  const g = o.geometry, idx = g.index.array, pos = g.attributes.position, mw = o.matrixWorld;
  const mats = [].concat(o.material);
  const groups = g.groups.length ? g.groups : [{ start: 0, count: idx.length, materialIndex: 0 }];
  const v = new THREE.Vector3(), out = [], newGroups = [], newMats = [...mats];
  const extra = new Map();   // rule -> material index
  for (const gr of groups) {
    const m = mats[gr.materialIndex];
    const mine = rules.filter((x) => x.re.test(m?.name ?? '') && (!x.obj || names.some((n) => x.obj.test(n))));
    const keep = [], moved = new Map();   // several bands may cut one surface: the first that fits takes the triangle
    for (let i = gr.start; i < gr.start + gr.count; i += 3) {
      let lo = Infinity, hi = -Infinity;
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(pos, idx[i + k]).applyMatrix4(mw); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); }
      const r = mine.find((x) => (x.below == null || hi <= x.below + 1e-3) && (x.above == null || lo >= x.above - 1e-3));
      if (r && !moved.has(r)) moved.set(r, []);
      (r ? moved.get(r) : keep).push(idx[i], idx[i + 1], idx[i + 2]);
    }
    if (keep.length) { newGroups.push({ start: out.length, count: keep.length, materialIndex: gr.materialIndex }); out.push(...keep); }
    for (const [r, tris] of moved) {
      if (!extra.has(r)) { extra.set(r, newMats.length); newMats.push(named(r, m)); }
      newGroups.push({ start: out.length, count: tris.length, materialIndex: extra.get(r) });
      out.push(...tris);
    }
  }
  if (!extra.size) return;
  // uvTurn: turn the texture a quarter on the moved faces (deck boards lying along a vertical edge board)
  const uv = g.attributes.uv;
  for (const [r, mi] of extra) {
    if (!r.uvTurn || !uv) continue;
    const seen = new Set();
    for (const gr of newGroups) if (gr.materialIndex === mi) for (let i = gr.start; i < gr.start + gr.count; i++) seen.add(out[i]);
    for (const k of seen) { const u = uv.getX(k), w = uv.getY(k); uv.setXY(k, w, -u); }
    uv.needsUpdate = true;
  }
  g.setIndex(out); g.clearGroups(); newGroups.forEach((x) => g.addGroup(x.start, x.count, x.materialIndex));
  o.material = newMats;
}

/* Model check panel — which config names the model satisfies */
function showModelCheck(r, { source, info }) {
  document.querySelector('.check-panel')?.remove();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const row = (x) => `<li class="${x.found ? 'ok' : 'miss'}"><span>${x.found ? '✓' : '✗'}</span><code>${esc(x.name)}</code>${x.found > 1 ? `<em>×${x.found}</em>` : ''}</li>`;
  const extras = (title, list) => list.length ? `<h4>${title}</h4><ul>${list.map((n) => `<li class="extra"><span>·</span><code>${esc(n)}</code></li>`).join('')}</ul>` : '';
  const sizeWarn = info && (Math.max(...info.size) > 40 || Math.max(...info.size) < 3)
    ? `<p class="warn">Size looks wrong for a houseboat. Set <code>transform: { units: 'cm' }</code> or <code>'mm'</code> in config.</p>` : '';
  const el = document.createElement('section');
  el.className = 'check-panel glass-heavy';
  el.setAttribute('aria-label', 'Model check');
  el.innerHTML = `
    <header><strong>Model check</strong><button class="icon-btn" aria-label="Close model check">${icons.close}</button></header>
    <p class="src">${esc(source)}</p>
    ${info ? `<p class="src">Size ${info.size.join(' × ')} m (L × H × W) · bottom at y = ${info.bottom} m</p>` : ''}
    ${sizeWarn}
    <h4>Materials the config recolours</h4><ul>${r.materials.map(row).join('')}</ul>
    <h4>Objects the config toggles</h4><ul>${r.objects.map(row).join('')}</ul>
    ${extras('In model, not used by config', [...r.extraMaterials, ...r.extraObjects])}`;
  el.querySelector('button').addEventListener('click', () => el.remove());
  document.body.appendChild(el);
}

boot().catch((err) => {
  console.error(err);
  document.querySelector('.loader-inner').insertAdjacentHTML('beforeend', `<p style="color:var(--text-2);margin-top:1rem">${t('Couldn’t start the configurator.')} ${String(err.message || err)}</p>`);
});
