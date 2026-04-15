// utils.ts - small shared helpers.

export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  wait: number,
): (...args: A) => void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: A) => {
    if (timer !== undefined) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}

export function normaliseText(s: string): string {
  return s.trim().toLowerCase();
}

/** Parse a class token like "boost-search-input-products" against a prefix
 *  like "boost-search-input-" and return the trailing instance id, or null. */
export function extractId(className: string, prefix: string): string | null {
  if (!className.startsWith(prefix)) return null;
  const id = className.slice(prefix.length);
  return id.length > 0 ? id : null;
}

/** Find elements whose class list contains any token that starts with `prefix`.
 *  Returns pairs of [element, id]. Scans the whole document. */
export function findByPrefix(prefix: string, root: ParentNode = document): Array<[Element, string]> {
  const out: Array<[Element, string]> = [];
  // We can't directly query by prefix, so look at every element with a class
  // that textually contains the prefix. querySelectorAll with an attribute
  // substring match is cheap and gets us a small candidate set.
  const candidates = root.querySelectorAll<Element>(`[class*="${prefix}"]`);
  candidates.forEach((el) => {
    el.classList.forEach((cls) => {
      const id = extractId(cls, prefix);
      if (id !== null) out.push([el, id]);
    });
  });
  return out;
}

/** Read a numeric data attribute off an element, with a fallback. */
export function readNumberAttr(el: Element, name: string, fallback: number): number {
  const raw = el.getAttribute(name);
  if (raw === null) return fallback;
  const n = parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
