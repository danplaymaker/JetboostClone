// index.ts - boost entry point. Bundled to dist/boost(.min).js.
//
// This single script powers live search, load-more and sorting on Webflow
// CMS lists. It is fully class-name-driven: paste the script tag into a site,
// add the documented class names in the Webflow Designer, and it works.

import { initSearch } from './search.js';
import { initLoadMore } from './loadmore.js';
import { initSort } from './sort.js';
import { initFilter } from './filter.js';

function start(): void {
  let search = 0;
  let loadmore = 0;
  let sort = 0;
  let filter = 0;
  try {
    search = initSearch();
  } catch (e) {
    console.warn('[boost] search init failed', e);
  }
  try {
    filter = initFilter();
  } catch (e) {
    console.warn('[boost] filter init failed', e);
  }
  try {
    loadmore = initLoadMore();
  } catch (e) {
    console.warn('[boost] loadmore init failed', e);
  }
  try {
    sort = initSort();
  } catch (e) {
    console.warn('[boost] sort init failed', e);
  }
  console.log(
    `[boost] initialised: ${search} search, ${filter} filter, ${loadmore} loadmore, ${sort} sort`,
  );
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
