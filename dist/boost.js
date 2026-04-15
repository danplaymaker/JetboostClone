"use strict";
(() => {
  // src/state.ts
  var registry = /* @__PURE__ */ new Map();
  function getOrCreate(id, wrapper) {
    let s = registry.get(id);
    if (s) return s;
    const items = Array.from(wrapper.querySelectorAll(".w-dyn-item"));
    s = {
      id,
      wrapper,
      allItems: items,
      hiddenBySearch: /* @__PURE__ */ new Set(),
      hiddenByFilter: /* @__PURE__ */ new Set(),
      visibleCount: Number.POSITIVE_INFINITY,
      countEl: null,
      emptyEl: null,
      loadMoreBtn: null,
      loadMoreCountEl: null,
      loadMoreIncrement: 9,
      filterControls: []
    };
    registry.set(id, s);
    return s;
  }
  function applyVisibility(s) {
    let matched = 0;
    let shown = 0;
    for (const item of s.allItems) {
      const hidden = s.hiddenBySearch.has(item) || s.hiddenByFilter.has(item);
      if (hidden) {
        item.style.display = "none";
        continue;
      }
      matched++;
      if (matched <= s.visibleCount) {
        item.style.display = "";
        shown++;
      } else {
        item.style.display = "none";
      }
    }
    if (s.countEl) {
      s.countEl.textContent = String(shown);
    }
    if (s.emptyEl) {
      s.emptyEl.style.display = matched === 0 ? "" : "none";
    }
    if (s.loadMoreBtn) {
      const remaining = Math.max(0, matched - shown);
      if (remaining === 0) {
        s.loadMoreBtn.style.display = "none";
      } else {
        s.loadMoreBtn.style.display = "";
      }
      if (s.loadMoreCountEl) {
        s.loadMoreCountEl.textContent = String(Math.min(remaining, s.loadMoreIncrement));
      }
    }
  }

  // src/utils.ts
  function debounce(fn, wait) {
    let timer;
    return (...args) => {
      if (timer !== void 0) clearTimeout(timer);
      timer = setTimeout(() => fn(...args), wait);
    };
  }
  function normaliseText(s) {
    return s.trim().toLowerCase();
  }
  function extractId(className, prefix) {
    if (!className.startsWith(prefix)) return null;
    const id = className.slice(prefix.length);
    return id.length > 0 ? id : null;
  }
  function findByPrefix(prefix, root = document) {
    const out = [];
    const candidates = root.querySelectorAll(`[class*="${prefix}"]`);
    candidates.forEach((el) => {
      el.classList.forEach((cls) => {
        const id = extractId(cls, prefix);
        if (id !== null) out.push([el, id]);
      });
    });
    return out;
  }
  function readNumberAttr(el, name, fallback) {
    const raw = el.getAttribute(name);
    if (raw === null) return fallback;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : fallback;
  }

  // src/search.ts
  var SEARCH_FIELD_CLASS = "boost-search-field";
  function itemSearchText(item) {
    const fields = item.querySelectorAll(`.${SEARCH_FIELD_CLASS}`);
    if (fields.length === 0) {
      return normaliseText(item.textContent || "");
    }
    let out = "";
    fields.forEach((el) => {
      out += " " + (el.textContent || "");
    });
    return normaliseText(out);
  }
  function runSearch(state, query) {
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
  function initSearch() {
    const inputs = findByPrefix("boost-search-input-");
    let count = 0;
    for (const [inputEl, id] of inputs) {
      const wrapper = document.querySelector(`.boost-list-${id}`);
      if (!wrapper) continue;
      const state = getOrCreate(id, wrapper);
      const countEl = document.querySelector(`.boost-count-${id}`);
      const emptyEl = document.querySelector(`.boost-empty-${id}`);
      if (countEl) state.countEl = countEl;
      if (emptyEl) state.emptyEl = emptyEl;
      const handler = debounce((q) => runSearch(state, q), 150);
      inputEl.addEventListener("input", () => {
        handler(inputEl.value);
      });
      applyVisibility(state);
      count++;
    }
    return count;
  }

  // src/loadmore.ts
  function initLoadMore() {
    const buttons = findByPrefix("boost-loadmore-");
    let count = 0;
    for (const [btnEl, id] of buttons) {
      if (id.startsWith("count-")) continue;
      const wrapper = document.querySelector(`.boost-list-${id}`);
      if (!wrapper) continue;
      const state = getOrCreate(id, wrapper);
      const initial = readNumberAttr(wrapper, "data-boost-initial", 9);
      const increment = readNumberAttr(wrapper, "data-boost-increment", initial);
      state.visibleCount = initial;
      state.loadMoreIncrement = increment;
      state.loadMoreBtn = btnEl;
      const countEl = document.querySelector(`.boost-loadmore-count-${id}`);
      if (countEl) state.loadMoreCountEl = countEl;
      btnEl.addEventListener("click", (e) => {
        e.preventDefault();
        state.visibleCount += increment;
        applyVisibility(state);
      });
      applyVisibility(state);
      count++;
    }
    return count;
  }

  // src/sort.ts
  var SORT_FIELD_CLASS = "boost-sort-field";
  function escapeAttrValue(s) {
    return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  }
  function readKey(item, key) {
    var _a, _b;
    const el = item.querySelector(
      `.${SORT_FIELD_CLASS}[data-boost-sort-key="${escapeAttrValue(key)}"]`
    );
    if (!el) return "";
    return ((_b = (_a = el.getAttribute("data-boost-sort-value")) != null ? _a : el.textContent) != null ? _b : "").trim();
  }
  function detectType(samples) {
    const nonEmpty = samples.filter((s) => s.length > 0);
    if (nonEmpty.length === 0) return "string";
    const allNumeric = nonEmpty.every((s) => {
      const cleaned = s.replace(/[£$€,\s]/g, "");
      return cleaned !== "" && !Number.isNaN(Number(cleaned));
    });
    if (allNumeric) return "number";
    const allDates = nonEmpty.every((s) => !Number.isNaN(Date.parse(s)));
    if (allDates) return "date";
    return "string";
  }
  function compareValues(a, b, type) {
    if (a === "" && b === "") return 0;
    if (a === "") return 1;
    if (b === "") return -1;
    if (type === "number") {
      const na = Number(a.replace(/[£$€,\s]/g, ""));
      const nb = Number(b.replace(/[£$€,\s]/g, ""));
      return na - nb;
    }
    if (type === "date") {
      return Date.parse(a) - Date.parse(b);
    }
    return a.localeCompare(b, void 0, { sensitivity: "base", numeric: true });
  }
  function applySort(state, key, dir) {
    var _a;
    const samples = state.allItems.map((item) => readKey(item, key));
    const type = detectType(samples);
    const decorated = state.allItems.map((item, index) => ({
      item,
      value: readKey(item, key),
      index
    }));
    decorated.sort((a, b) => {
      const cmp = compareValues(a.value, b.value, type);
      if (cmp !== 0) return dir === "asc" ? cmp : -cmp;
      return a.index - b.index;
    });
    const newOrder = decorated.map((d) => d.item);
    state.allItems = newOrder;
    const parent = (_a = newOrder[0]) == null ? void 0 : _a.parentNode;
    if (parent) {
      for (const item of newOrder) parent.appendChild(item);
    }
    applyVisibility(state);
  }
  function initSort() {
    const selects = findByPrefix("boost-sort-");
    let count = 0;
    for (const [selectEl, id] of selects) {
      if (id === "field") continue;
      const wrapper = document.querySelector(`.boost-list-${id}`);
      if (!wrapper) continue;
      if (!(selectEl instanceof HTMLSelectElement)) continue;
      const state = getOrCreate(id, wrapper);
      const handle = () => {
        const raw = selectEl.value;
        if (!raw) return;
        const [key, rawDir] = raw.split(":");
        const dir = rawDir === "desc" ? "desc" : "asc";
        if (!key) return;
        applySort(state, key, dir);
      };
      selectEl.addEventListener("change", handle);
      if (selectEl.value) handle();
      count++;
    }
    return count;
  }

  // src/filter.ts
  var FILTER_FIELD_CLASS = "boost-filter-field";
  function escapeAttr(s) {
    return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  }
  function readItemValues(item, key) {
    const fields = item.querySelectorAll(
      `.${FILTER_FIELD_CLASS}[data-boost-filter-key="${escapeAttr(key)}"]`
    );
    const out = [];
    fields.forEach((el) => {
      var _a, _b;
      const raw = (_b = (_a = el.getAttribute("data-boost-filter-value")) != null ? _a : el.textContent) != null ? _b : "";
      out.push(normaliseText(raw));
    });
    return out;
  }
  function applyFilter(state) {
    const active = /* @__PURE__ */ new Map();
    for (const ctl of state.filterControls) {
      if (!ctl.input.checked) continue;
      if (ctl.value === "") continue;
      let set = active.get(ctl.key);
      if (!set) {
        set = /* @__PURE__ */ new Set();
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
  function initFilter() {
    var _a;
    const elements = findByPrefix("boost-filter-");
    const byId = /* @__PURE__ */ new Map();
    for (const [el, id] of elements) {
      if (id === "field") continue;
      let input = null;
      if (el instanceof HTMLInputElement) {
        input = el;
      } else {
        input = el.querySelector('input[type="checkbox"], input[type="radio"]');
      }
      if (!input) continue;
      const key = (_a = el.getAttribute("data-boost-filter-key")) != null ? _a : input.getAttribute("data-boost-filter-key");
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
        ctl.input.addEventListener("change", () => applyFilter(state));
      }
      applyFilter(state);
      count++;
    }
    return count;
  }

  // src/index.ts
  function start() {
    let search = 0;
    let loadmore = 0;
    let sort = 0;
    let filter = 0;
    try {
      search = initSearch();
    } catch (e) {
      console.warn("[boost] search init failed", e);
    }
    try {
      filter = initFilter();
    } catch (e) {
      console.warn("[boost] filter init failed", e);
    }
    try {
      loadmore = initLoadMore();
    } catch (e) {
      console.warn("[boost] loadmore init failed", e);
    }
    try {
      sort = initSort();
    } catch (e) {
      console.warn("[boost] sort init failed", e);
    }
    console.log(
      `[boost] initialised: ${search} search, ${filter} filter, ${loadmore} loadmore, ${sort} sort`
    );
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
//# sourceMappingURL=boost.js.map
