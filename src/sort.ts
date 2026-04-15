// sort.ts - reorder CMS items via a <select> dropdown.

import { applyVisibility, getOrCreate, type ListState } from './state.js';
import { findByPrefix } from './utils.js';

const SORT_FIELD_CLASS = 'boost-sort-field';

type SortType = 'number' | 'date' | 'string';

// Minimal attribute-selector escape: backslash-escape `"` and `\` so the key
// can be embedded inside a CSS attribute selector. Avoids relying on
// CSS.escape, which isn't available in every test environment.
function escapeAttrValue(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function readKey(item: Element, key: string): string {
  const el = item.querySelector(
    `.${SORT_FIELD_CLASS}[data-boost-sort-key="${escapeAttrValue(key)}"]`,
  );
  if (!el) return '';
  // Prefer a data-boost-sort-value override (useful when the visible text is
  // formatted, e.g. "£1,299"), then fall back to text content.
  return (el.getAttribute('data-boost-sort-value') ?? el.textContent ?? '').trim();
}

function detectType(samples: string[]): SortType {
  // Drop empties for type detection so a single missing value doesn't poison it.
  const nonEmpty = samples.filter((s) => s.length > 0);
  if (nonEmpty.length === 0) return 'string';

  const allNumeric = nonEmpty.every((s) => {
    // Strip common currency/grouping characters before testing.
    const cleaned = s.replace(/[£$€,\s]/g, '');
    return cleaned !== '' && !Number.isNaN(Number(cleaned));
  });
  if (allNumeric) return 'number';

  const allDates = nonEmpty.every((s) => !Number.isNaN(Date.parse(s)));
  if (allDates) return 'date';

  return 'string';
}

function compareValues(a: string, b: string, type: SortType): number {
  // Always push empties to the end, regardless of direction.
  if (a === '' && b === '') return 0;
  if (a === '') return 1;
  if (b === '') return -1;

  if (type === 'number') {
    const na = Number(a.replace(/[£$€,\s]/g, ''));
    const nb = Number(b.replace(/[£$€,\s]/g, ''));
    return na - nb;
  }
  if (type === 'date') {
    return Date.parse(a) - Date.parse(b);
  }
  return a.localeCompare(b, undefined, { sensitivity: 'base', numeric: true });
}

function applySort(state: ListState, key: string, dir: 'asc' | 'desc'): void {
  const samples = state.allItems.map((item) => readKey(item, key));
  const type = detectType(samples);

  // Decorate-sort-undecorate, with original index as tiebreaker for stability.
  const decorated = state.allItems.map((item, index) => ({
    item,
    value: readKey(item, key),
    index,
  }));
  decorated.sort((a, b) => {
    const cmp = compareValues(a.value, b.value, type);
    if (cmp !== 0) return dir === 'asc' ? cmp : -cmp;
    return a.index - b.index;
  });

  const newOrder = decorated.map((d) => d.item);
  state.allItems = newOrder;

  // Move the actual DOM nodes. The Webflow Collection List uses a direct child
  // structure for items; appending in order gives us the desired sequence.
  const parent = newOrder[0]?.parentNode;
  if (parent) {
    for (const item of newOrder) parent.appendChild(item);
  }

  applyVisibility(state);
}

export function initSort(): number {
  const selects = findByPrefix('boost-sort-');
  let count = 0;

  for (const [selectEl, id] of selects) {
    // `boost-sort-field` is on items, not the select; its prefix overlaps and
    // would otherwise be treated as id="field". Skip it.
    if (id === 'field') continue;

    const wrapper = document.querySelector(`.boost-list-${id}`);
    if (!wrapper) continue;
    if (!(selectEl instanceof HTMLSelectElement)) continue;

    const state = getOrCreate(id, wrapper);

    const handle = () => {
      const raw = selectEl.value;
      if (!raw) return;
      const [key, rawDir] = raw.split(':');
      const dir: 'asc' | 'desc' = rawDir === 'desc' ? 'desc' : 'asc';
      if (!key) return;
      applySort(state, key, dir);
    };

    selectEl.addEventListener('change', handle);

    // If the select already has a value selected on load, apply it immediately.
    if (selectEl.value) handle();

    count++;
  }

  return count;
}
