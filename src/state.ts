// state.ts - shared per-instance state and the single visibility pass.
//
// Every list on the page is keyed by its instance id (the suffix after
// `boost-list-`). Search, load-more and sort all mutate this state, then call
// applyVisibility() which is the single source of truth for what renders.

export interface FilterControl {
  input: HTMLInputElement;
  key: string;
  value: string;
}

export interface ListState {
  id: string;
  wrapper: Element;
  /** All CMS item elements in their *original* DOM order. */
  allItems: Element[];
  /** Items currently hidden because they don't match the search query. */
  hiddenBySearch: Set<Element>;
  /** Items currently hidden because they don't match the active filters. */
  hiddenByFilter: Set<Element>;
  /** How many matching items load-more is currently revealing.
   *  Number.POSITIVE_INFINITY means "no cap" (load-more not active). */
  visibleCount: number;
  /** Optional element whose textContent is replaced with the visible count. */
  countEl: Element | null;
  /** Optional element to show when nothing matches. */
  emptyEl: Element | null;
  /** Optional load-more button element. */
  loadMoreBtn: Element | null;
  /** Optional element whose text displays remaining hidden-by-loadmore count. */
  loadMoreCountEl: Element | null;
  /** Increment per load-more click. */
  loadMoreIncrement: number;
  /** Filter controls (checkboxes/radios) bound to this list. */
  filterControls: FilterControl[];
}

const registry = new Map<string, ListState>();

export function getOrCreate(id: string, wrapper: Element): ListState {
  let s = registry.get(id);
  if (s) return s;
  const items = Array.from(wrapper.querySelectorAll('.w-dyn-item'));
  s = {
    id,
    wrapper,
    allItems: items,
    hiddenBySearch: new Set(),
    hiddenByFilter: new Set(),
    visibleCount: Number.POSITIVE_INFINITY,
    countEl: null,
    emptyEl: null,
    loadMoreBtn: null,
    loadMoreCountEl: null,
    loadMoreIncrement: 9,
    filterControls: [],
  };
  registry.set(id, s);
  return s;
}

export function get(id: string): ListState | undefined {
  return registry.get(id);
}

export function all(): ListState[] {
  return Array.from(registry.values());
}

/** Render pass: reads state and updates DOM. Cheap and idempotent. */
export function applyVisibility(s: ListState): void {
  let matched = 0; // items not hidden by search
  let shown = 0; // items actually visible (after load-more cap)

  for (const item of s.allItems) {
    const hidden = s.hiddenBySearch.has(item) || s.hiddenByFilter.has(item);
    if (hidden) {
      (item as HTMLElement).style.display = 'none';
      continue;
    }
    matched++;
    if (matched <= s.visibleCount) {
      (item as HTMLElement).style.display = '';
      shown++;
    } else {
      (item as HTMLElement).style.display = 'none';
    }
  }

  if (s.countEl) {
    s.countEl.textContent = String(shown);
  }

  if (s.emptyEl) {
    (s.emptyEl as HTMLElement).style.display = matched === 0 ? '' : 'none';
  }

  if (s.loadMoreBtn) {
    const remaining = Math.max(0, matched - shown);
    if (remaining === 0) {
      (s.loadMoreBtn as HTMLElement).style.display = 'none';
    } else {
      (s.loadMoreBtn as HTMLElement).style.display = '';
    }
    if (s.loadMoreCountEl) {
      s.loadMoreCountEl.textContent = String(Math.min(remaining, s.loadMoreIncrement));
    }
  }
}

export function applyAll(): void {
  registry.forEach(applyVisibility);
}
