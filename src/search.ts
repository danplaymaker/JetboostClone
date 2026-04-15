// search.ts - live text search/filter for a CMS list.

import { applyVisibility, getOrCreate, type ListState } from './state.js';
import { debounce, findByPrefix, normaliseText } from './utils.js';

const SEARCH_FIELD_CLASS = 'boost-search-field';

function itemSearchText(item: Element): string {
  const fields = item.querySelectorAll(`.${SEARCH_FIELD_CLASS}`);
  if (fields.length === 0) {
    return normaliseText(item.textContent || '');
  }
  let out = '';
  fields.forEach((el) => {
    out += ' ' + (el.textContent || '');
  });
  return normaliseText(out);
}

function runSearch(state: ListState, query: string): void {
  const q = normaliseText(query);
  state.hiddenBySearch.clear();
  if (q.length > 0) {
    for (const item of state.allItems) {
      if (!itemSearchText(item).includes(q)) {
        state.hiddenBySearch.add(item);
      }
    }
  }
  applyVisibility(state);
}

/** Scan the DOM, bind every boost-search-input-{id} to its boost-list-{id}.
 *  Returns the number of instances initialised. */
export function initSearch(): number {
  const inputs = findByPrefix('boost-search-input-');
  let count = 0;

  for (const [inputEl, id] of inputs) {
    const wrapper = document.querySelector(`.boost-list-${id}`);
    if (!wrapper) continue;

    const state = getOrCreate(id, wrapper);

    // Optional count / empty elements.
    const countEl = document.querySelector(`.boost-count-${id}`);
    const emptyEl = document.querySelector(`.boost-empty-${id}`);
    if (countEl) state.countEl = countEl;
    if (emptyEl) state.emptyEl = emptyEl;

    const handler = debounce((q: string) => runSearch(state, q), 150);
    inputEl.addEventListener('input', () => {
      handler((inputEl as HTMLInputElement).value);
    });

    // Prime count/empty elements with the initial state.
    applyVisibility(state);
    count++;
  }

  return count;
}
