// filter.ts - faceted checkbox/radio filters for a CMS list.
//
// Each filter control is a checkbox or radio input (or a Webflow form-checkbox
// label wrapper containing one). It carries:
//   - class boost-filter-{id}            -> which list it filters
//   - data-boost-filter-key="category"   -> which item field it filters on
//   - value="electronics"                -> the value to match
//
// Each Collection Item exposes its filterable values via inner elements with
// class boost-filter-field and data-boost-filter-key. Multiple per item with
// the same key are allowed (an item with multiple categories).
//
// Logic: OR within a key (item matches if it has any of the checked values),
// AND across keys (item must satisfy every key the user has interacted with).

import { applyVisibility, getOrCreate, type FilterControl, type ListState } from './state.js';
import { findByPrefix, normaliseText } from './utils.js';

const FILTER_FIELD_CLASS = 'boost-filter-field';

function escapeAttr(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function readItemValues(item: Element, key: string): string[] {
  const fields = item.querySelectorAll(
    `.${FILTER_FIELD_CLASS}[data-boost-filter-key="${escapeAttr(key)}"]`,
  );
  const out: string[] = [];
  fields.forEach((el) => {
    const raw = el.getAttribute('data-boost-filter-value') ?? el.textContent ?? '';
    out.push(normaliseText(raw));
  });
  return out;
}

function applyFilter(state: ListState): void {
  // Group active selections by key. Empty groups are dropped — a key with
  // nothing checked imposes no constraint.
  const active = new Map<string, Set<string>>();
  for (const ctl of state.filterControls) {
    if (!ctl.input.checked) continue;
    // An empty value means "no constraint" — useful as the default option of
    // a radio group (e.g. <input type="radio" value=""> All).
    if (ctl.value === '') continue;
    let set = active.get(ctl.key);
    if (!set) {
      set = new Set();
      active.set(ctl.key, set);
    }
    set.add(normaliseText(ctl.value));
  }

  state.hiddenByFilter.clear();

  if (active.size > 0) {
    for (const item of state.allItems) {
      let matchesAll = true;
      for (const [key, wanted] of active) {
        const itemValues = readItemValues(item, key);
        const hit = itemValues.some((v) => wanted.has(v));
        if (!hit) {
          matchesAll = false;
          break;
        }
      }
      if (!matchesAll) state.hiddenByFilter.add(item);
    }
  }

  applyVisibility(state);
}

export function initFilter(): number {
  const elements = findByPrefix('boost-filter-');

  // Group controls by instance id.
  const byId = new Map<string, FilterControl[]>();

  for (const [el, id] of elements) {
    // `boost-filter-field` is on items, not controls; its prefix overlaps and
    // would otherwise be treated as id="field". Skip it. (See README — instance
    // ids may not be literally "field".)
    if (id === 'field') continue;

    // The element is either an input directly, or a Webflow label wrapper
    // containing one (the `.w-checkbox` / `.w-radio` pattern).
    let input: HTMLInputElement | null = null;
    if (el instanceof HTMLInputElement) {
      input = el;
    } else {
      input = el.querySelector('input[type="checkbox"], input[type="radio"]');
    }
    if (!input) continue;

    // Look for the key on the marked element first, then fall back to the
    // input itself — Webflow makes attribute editing easier on the wrapper.
    const key = el.getAttribute('data-boost-filter-key')
      ?? input.getAttribute('data-boost-filter-key');
    if (!key) continue;

    const value = input.value;
    let arr = byId.get(id);
    if (!arr) {
      arr = [];
      byId.set(id, arr);
    }
    arr.push({ input, key, value });
  }

  let count = 0;
  for (const [id, controls] of byId) {
    const wrapper = document.querySelector(`.boost-list-${id}`);
    if (!wrapper) continue;

    const state = getOrCreate(id, wrapper);
    state.filterControls = controls;

    for (const ctl of controls) {
      ctl.input.addEventListener('change', () => applyFilter(state));
    }

    // If any inputs are pre-checked on load, honour them immediately.
    applyFilter(state);
    count++;
  }

  return count;
}
