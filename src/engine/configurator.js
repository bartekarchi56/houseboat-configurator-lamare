/* =========================================================================
   Configurator engine — pure state, rules, pricing, URL (no 3D, no DOM)
   ========================================================================= */

import { t } from '../i18n.js';

export class Configurator {
  constructor(model) {
    this.model = model;
    this.groups = new Map(model.groups.map((g) => [g.id, g]));
    this.state = new Map();
    for (const g of model.groups) {
      this.state.set(g.id, g.type === 'extras' ? new Set() : g.options[0].id);
    }
    for (const g of model.groups) if (g.type !== 'extras') this.#preset(g, g.options[0]);
    this.listeners = new Set();
  }
  /* A style (`sets` on an option: { group: option } or { extras group: [options] }) makes several choices at once, all
     free to change afterwards. Leaving it puts back only what is still as it had set it. Returns the groups it changed. */
  #preset(g, opt) {
    const changed = new Set(), put = (gid, val, on) => {
      const v = this.state.get(gid);
      if (v === undefined) return;
      if (v instanceof Set) { for (const id of val) if (v.has(id) !== on && this.option(gid, id)) { on ? v.add(id) : v.delete(id); changed.add(gid); } return; }
      const to = on ? val : v === val ? this.groups.get(gid).options[0].id : v;
      if (to !== v && this.option(gid, to)) { this.state.set(gid, to); changed.add(gid); }
    };
    for (const o of g.options) if (o !== opt) for (const [gid, val] of Object.entries(o.sets ?? {})) put(gid, val, false);
    for (const [gid, val] of Object.entries(opt.sets ?? {})) put(gid, val, true);
    return [...changed].map((gid) => this.groups.get(gid).title);
  }

  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  emit(notes = []) { for (const fn of this.listeners) fn(this, notes); }

  option(groupId, optionId) { return this.groups.get(groupId)?.options.find((o) => o.id === optionId); }
  isSelected(groupId, optionId) {
    const v = this.state.get(groupId);
    return v instanceof Set ? v.has(optionId) : v === optionId;
  }
  /* Selected and its requirements met (e.g. console position only counts with a console) */
  isActive(groupId, optionId) {
    return this.isSelected(groupId, optionId) && this.available(groupId, optionId)
      && (this.option(groupId, optionId)?.requires ?? []).every((ref) => this.#met(ref));
  }
  /* `when` on a group or an option: shown and selectable only while these are chosen
     (e.g. the steering console groups only with a floating package). Unlike `requires`,
     picking it never adds anything. */
  available(groupId, optionId) {
    const whenMet = (w) => [].concat(w ?? []).every((ref) => this.#met(ref));
    return whenMet(this.groups.get(groupId)?.when) && (optionId == null || whenMet(this.option(groupId, optionId)?.when));
  }
  /* What a greyed-out group or option is waiting for: the first unmet `when` ref, or null */
  needs(groupId, optionId) {
    const refs = [...[].concat(this.groups.get(groupId)?.when ?? []),
      ...(optionId == null ? [] : [].concat(this.option(groupId, optionId)?.when ?? []))];
    return refs.find((ref) => !this.#met(ref)) ?? null;
  }
  /* Why a greyed-out choice is locked: "Available with Drive package: Victron" or, for a
     '!group:a|b' ref, "Not available with Electric Floating package" */
  explain(ref) {
    if (!ref.startsWith('!')) return t('Available with {0}', this.describe(ref));
    return t('Not available with {0}', this.blockers(ref).map(([, , n]) => n).join(t(' or ')));
  }
  /* The chosen options a '!group:a|b' ref is waiting to be rid of, as [groupId, optionId, name] */
  blockers(ref) {
    const [g, alts] = ref.slice(1).split(':');
    return alts.split('|').filter((o) => this.isSelected(g, o)).map((o) => [g, o, (this.option(g, o)?.name ?? o).split(' · ')[0]]);
  }
  /* Remove what a '!' ref objects to: extras are switched off, a single choice goes back to its first allowed option */
  clear(ref) {
    for (const [g, o] of this.blockers(ref)) {
      const grp = this.groups.get(g);
      if (grp.type === 'extras') this.select(g, o, { silent: true });
      else {
        const alts = ref.slice(1).split(':')[1].split('|');
        const ok = grp.options.find((x) => !alts.includes(x.id) && this.available(g, x.id));
        if (ok) this.select(g, ok.id, { silent: true });
      }
    }
  }
  /* "Drive package: Victron or Electric" */
  describe(ref) {
    const parts = ref.split(',').map((part) => {
      const [g, alts] = part.split(':');
      const names = alts.split('|').map((o) => (this.option(g, o)?.name ?? o).split(' · ')[0]);   // short names
      const list = names.length > 1 ? `${names.slice(0, -1).join(', ')}${t(' or ')}${names.at(-1)}` : names[0];
      return `${this.groups.get(g)?.title ?? g}: ${list}`;
    });
    return parts.join(t(' or '));
  }
  /* The choice that satisfies a ref (its first alternative), as [groupId, optionId, name] */
  fix(ref) {
    const [g, alts] = ref.split(',')[0].split(':');
    const o = alts.split('|')[0];
    return [g, o, (this.option(g, o)?.name ?? o).split(' · ')[0]];
  }
  selectedOptions(groupId) {
    const g = this.groups.get(groupId), v = this.state.get(groupId);
    return g.options.filter((o) => (v instanceof Set ? v.has(o.id) : v === o.id));
  }

  /* Select an option (single groups) or toggle it (extras). Returns human-readable notes. */
  select(groupId, optionId, { silent = false } = {}) {
    const g = this.groups.get(groupId);
    const opt = this.option(groupId, optionId);
    if (!g || !opt || !this.available(groupId, optionId)) return [];
    const notes = [];
    let turnedOn = true;

    if (g.type === 'extras') {
      const set = this.state.get(groupId);
      if (set.has(optionId)) { set.delete(optionId); turnedOn = false; } else set.add(optionId);
    } else {
      // re-selecting still adds what the option needs (it may be selected but not active yet)
      if (this.state.get(groupId) === optionId && this.isActive(groupId, optionId)) return [];
      this.state.set(groupId, optionId);
      if (g.options.some((o) => o.sets)) { const also = this.#preset(g, opt); if (also.length) notes.push(t('{0} also changes: {1}', opt.name, also.join(', '))); }
    }

    if (turnedOn) {
      for (const ref of opt.requires ?? []) {
        if (!this.#met(ref)) {
          const [rg, alts] = ref.split(',')[0].split(':');
          const ro = alts.split('|')[0];          // pick the first alternative (of the first group)
          this.#set(rg, ro, true);
          notes.push(t('{0} added: needed for {1}', this.option(rg, ro).name, opt.name));
        }
      }
      for (const ref of opt.excludes ?? []) {
        const [rg, ro] = ref.split(':');
        if (this.isSelected(rg, ro)) {
          this.#set(rg, ro, false);
          notes.push(t('{0} removed: not available with {1}', this.option(rg, ro).name, opt.name));
        }
      }
    }
    notes.push(...this.#validate());
    if (!silent) this.emit(notes);
    return notes;
  }

  /* "group:opt", "group:optA|optB" (any of the alternatives) or
     "groupA:opt,groupB:optB|optC" (any of them, across groups) */
  #met(ref) {
    /* '!group:a|b' (a `when` ref) is met while none of those is chosen */
    if (ref.startsWith('!')) return !this.#met(ref.slice(1));
    return ref.split(',').some((part) => {
      const [g, alts] = part.split(':');
      return alts.split('|').some((o) => this.isSelected(g, o));
    });
  }
  #label(ref) {
    const [g, alts] = ref.split(',')[0].split(':');
    const ids = alts.split('|');
    return ids.length > 1 ? this.groups.get(g).title : this.option(g, ids[0]).name;
  }

  #set(groupId, optionId, on) {
    const v = this.state.get(groupId);
    if (v instanceof Set) on ? v.add(optionId) : v.delete(optionId);
    else if (on) this.state.set(groupId, optionId);
  }

  /* Drop anything whose requirements are no longer met (e.g. hot tub after leaving the terrace). */
  #validate() {
    const notes = [];
    let changed = true;
    while (changed) {
      changed = false;
      // Not available any more (`when`): extras are dropped, single choices rest on the first option
      for (const g of this.model.groups) for (const o of this.selectedOptions(g.id)) {
        if (this.available(g.id, o.id)) continue;
        if (g.type === 'extras') { this.state.get(g.id).delete(o.id); notes.push(t('{0} removed', o.name)); changed = true; }
        else if (o.id !== g.options[0].id && !g.hold) { this.state.set(g.id, g.options[0].id); changed = true; }   // hold: waits for the plan that has it
      }
      for (const g of this.model.groups) for (const o of this.selectedOptions(g.id)) {
        if (!this.available(g.id, o.id)) continue;
        const missing = (o.requires ?? []).find((ref) => !this.#met(ref));
        if (!missing) continue;
        if (g.type === 'extras') {
          this.state.get(g.id).delete(o.id);
          notes.push(t('{0} removed: requires {1}', o.name, this.#label(missing)));
          changed = true;
        } else {
          // Single choice: fall back to the first option whose requirements are met
          const ok = g.options.find((x) => (x.requires ?? []).every((ref) => this.#met(ref)));
          if (ok && ok.id !== o.id) {
            this.state.set(g.id, ok.id);
            notes.push(t('{0}: back to {1}: {2} requires {3}', g.title, ok.name, o.name, this.#label(missing)));
            changed = true;
          } else if (!ok && o.id !== g.options[0].id) {
            this.state.set(g.id, g.options[0].id);   // nothing available: rest on the first option, inactive
            changed = true;
          }
        }
      }
    }
    return notes;
  }

  /* ---------- Pricing & summary ---------- */
  get total() {
    let sum = this.model.basePrice;
    for (const g of this.model.groups) for (const o of this.selectedOptions(g.id)) if (this.available(g.id, o.id)) sum += o.price || 0;
    return sum;
  }
  lines() {
    const out = [{ group: t('Model'), base: true, name: this.model.baseNote ? `${this.model.name}, ${t(this.model.baseNote)}` : this.model.name, price: this.model.basePrice }];
    for (const g of this.model.groups) {
      const sel = this.selectedOptions(g.id);
      if (!this.available(g.id)) continue;
      if (g.type === 'extras') sel.forEach((o) => out.push({ group: g.title, name: o.name, price: o.price || 0 }));
      else if (this.isActive(g.id, sel[0].id)) out.push({ group: g.title, name: sel[0].name, price: sel[0].price || 0 });
    }
    return out;
  }

  /* ---------- Shareable URL ---------- */
  encode() {
    const parts = [];
    for (const [gid, v] of this.state) parts.push(`${gid}:${v instanceof Set ? [...v].join('+') : v}`);
    return `m=${encodeURIComponent(this.model.id)}&c=${encodeURIComponent(parts.join(','))}`;
  }
  /* Only what differs from the standard boat: a short address, so the QR code in the PDF scans easily */
  encodeShort() {
    const std = new Configurator(this.model).state, text = (v) => (v instanceof Set ? [...v].sort().join('%2B') : v);
    const parts = [...this.state].filter(([gid, v]) => text(v) !== text(std.get(gid)) || this.groups.get(gid).keep).map(([gid, v]) => `${gid}:${text(v)}`);
    return `m=${encodeURIComponent(this.model.id)}&c=${parts.join(',')}`;
  }
  decode(str) {
    const p = new URLSearchParams(str);
    const c = p.get('c');
    if (c == null) return;
    // links from before a style existed mean the boat as it was then (group.older)
    for (const g of this.model.groups) if (g.older && !c.split(',').some((p) => p.startsWith(`${g.id}:`))) { this.state.set(g.id, g.older); this.#preset(g, this.option(g.id, g.older)); }
    for (const part of c.split(',')) {
      const [gid, val = ''] = part.split(':');
      const g = this.groups.get(gid);
      if (!g) continue;
      if (g.type === 'extras') {
        this.state.set(gid, new Set(val.split('+').filter((id) => g.options.some((o) => o.id === id))));
      } else if (g.options.some((o) => o.id === val)) {
        this.state.set(gid, val);
      }
      // an extra that became part of another choice (option.legacy: 'living:bedroom') in older links
      for (const h of this.model.groups) for (const o of h.options) {
        const [lg, lo] = (o.legacy ?? '').split(':');
        if (lg === gid && val.split('+').includes(lo)) this.state.set(h.id, o.id);
      }
    }
    this.#validate();
  }
}

export function formatPrice(value, brand) {
  return new Intl.NumberFormat(brand.locale, { style: 'currency', currency: brand.currency, maximumFractionDigits: 0 }).format(value);
}
