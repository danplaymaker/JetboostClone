// loadmore.ts - "show N more" replacement for Webflow's native pagination.

import { applyVisibility, getOrCreate } from './state.js';
import { findByPrefix, readNumberAttr } from './utils.js';

/** Scan the DOM and wire up every boost-loadmore-{id} to its list.
 *  Config via data attributes on the list wrapper:
 *    data-boost-initial   (default 9)
 *    data-boost-increment (default = initial) */
export function initLoadMore(): number {
  const buttons = findByPrefix('boost-loadmore-');
  let count = 0;

  for (const [btnEl, id] of buttons) {
    // `boost-loadmore-count-{id}` also matches the `boost-loadmore-` prefix.
    // Skip those; they're looked up explicitly below. (Instance ids may not
    // begin with `count-` for this reason — documented in the README.)
    if (id.startsWith('count-')) continue;

    const wrapper = document.querySelector(`.boost-list-${id}`);
    if (!wrapper) continue;

    const state = getOrCreate(id, wrapper);
    const initial = readNumberAttr(wrapper, 'data-boost-initial', 9);
    const increment = readNumberAttr(wrapper, 'data-boost-increment', initial);
    state.visibleCount = initial;
    state.loadMoreIncrement = increment;
    state.loadMoreBtn = btnEl;

    const countEl = document.querySelector(`.boost-loadmore-count-${id}`);
    if (countEl) state.loadMoreCountEl = countEl;

    btnEl.addEventListener('click', (e) => {
      e.preventDefault();
      state.visibleCount += increment;
      applyVisibility(state);
    });

    applyVisibility(state);
    count++;
  }

  return count;
}
