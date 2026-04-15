# boost

A self-hosted Webflow CMS enhancement script. Drop one `<script>` tag into a
Webflow site, add a few class names in the Designer, and you get live search,
load-more pagination, and sortable lists. No backend, no per-site build.

This is a drop-in replacement for the parts of [Jetboost](https://jetboost.io)
I use across client sites — built so I only have to host and maintain one
file.

## Why

Jetboost is great but bills per site. Three features (search, load-more, sort)
account for ~95% of what I actually use it for. Those are all client-side DOM
operations against Webflow's standard `w-dyn-list` markup, so they can live in
a single ~4 KB script with no per-site configuration.

## What's in the box

| Feature       | What it does                                                     |
| ------------- | ---------------------------------------------------------------- |
| Live search   | Real-time text filtering of CMS items as the user types          |
| Load more     | Replaces Webflow's pagination with a "show N more" button        |
| Sort dropdown | Reorders CMS items by any field, ascending or descending         |

All three coexist on the same list, share state, and each scope to a list via
an instance id in the class name (e.g. `boost-list-products`).

## Hosting

**Recommendation: Cloudflare Pages** (Vercel is a fine alternative).

Why Cloudflare Pages over the alternatives:

- **Free tier handles ~20 small client sites comfortably.** Unlimited
  requests, unlimited bandwidth, no per-site cost.
- **Global edge network with HTTP/2 + HTTP/3** and aggressive caching by
  default — responses are served from the closest PoP to each visitor.
- **Git-push deploys.** Connect the repo, every push to `main` rebuilds and
  publishes.
- **Custom domain support is free** — point e.g. `boost.yourdomain.com` at it
  and serve from your own URL. Looks more professional in client View Source
  and lets you switch hosts later without touching client sites.
- **Versioned URLs work out of the box.** Commit the build to `/dist/v1/`,
  `/dist/v2/`, etc. and clients pin to a specific URL like
  `https://boost.yourdomain.com/v1/boost.min.js`.

Vercel is essentially equivalent for this use case. Pick Cloudflare if you'd
rather not have bandwidth meters at all; pick Vercel if you already use it.

**Avoid jsDelivr-via-GitHub for production client sites.** It's free and works,
but you don't control the cache TTL or the URL shape — when you want to ship
a fix, every client site is at the mercy of jsDelivr's purge behaviour. Fine
as a fallback, not as primary.

## Installation

Paste the following into Webflow's site-wide custom code, **before `</body>`**
(Project Settings → Custom Code → Footer Code):

```html
<script src="https://boost.yourdomain.com/v1/boost.min.js"></script>
```

That's it. The script auto-initialises on `DOMContentLoaded` and prints a
single confirmation line to the browser console:

```
[boost] initialised: 1 search, 1 loadmore, 1 sort
```

## How instance ids work

Every list on a page has an **instance id** that you choose. It's the suffix
on the class name, after `boost-list-`. For example, a list of products would
use `boost-list-products` and you'd pair it with `boost-search-input-products`,
`boost-loadmore-products`, etc.

Multiple lists on the same page is fine — give them different ids.

> **Reserved:** instance ids may not begin with `count-`, because that would
> collide with the `boost-loadmore-count-{id}` element class.

---

## Feature 1: Live search

### What you'll add in Webflow

1. Drop an **Input** element on the page (form field type: search). In the
   element settings, add the class `boost-search-input-products`
   (replacing `products` with your instance id).
2. On your **Collection List Wrapper**, add the class
   `boost-list-products`.
3. Inside the **Collection Item template**, add the class
   `boost-search-field` to every text element you want to be searchable.
   Multiple per item is fine — their text is concatenated. Common picks:
   product name, description, tags, SKU.
4. *(Optional)* Add an element somewhere on the page with the class
   `boost-empty-products` and the text "No results found". The script will
   show it automatically when nothing matches and hide it otherwise.
5. *(Optional)* Add an element with the class `boost-count-products` —
   its text will be replaced with the live count of visible items, e.g.
   "12 results".

### Behaviour

- Case-insensitive substring match.
- Debounced by 150ms — typing fast doesn't lag.
- If you forget to add `boost-search-field` inside an item, the script falls
  back to the item's full text content (so you'll get *something*, but it'll
  be noisier).

### Gotchas

- The search input must be a real `<input>` element. A custom-styled `<div>`
  won't fire `input` events.

---

## Feature 2: Load more

### What you'll add in Webflow

1. On your **Collection List Wrapper**, add the class
   `boost-list-articles`.
2. **Disable Webflow's CMS pagination** for the Collection List (set the
   "Items per page" to a high number — 100, 500 — so all the items you want
   to be reachable are rendered into the page on initial load).
   This is the same trick Jetboost recommends. Without this step, load-more
   can only reveal items that Webflow itself rendered.
3. Add a **Button** somewhere below the list with the class
   `boost-loadmore-articles`. Label it "Show more" or "Load more".
4. *(Optional)* Place a **Text element** *inside* the button (or anywhere
   else) with the class `boost-loadmore-count-articles`. Its text will be
   updated live with the next-page-size, e.g. "Show 9 more".

### Configuring page size

On the Collection List Wrapper element, add the data attributes:

| Attribute              | Default          | What it does                            |
| ---------------------- | ---------------- | --------------------------------------- |
| `data-boost-initial`   | `9`              | How many items show on initial page load |
| `data-boost-increment` | same as initial  | How many more reveal per click          |

In the Webflow Designer: select the wrapper → Settings panel → Custom
Attributes → "+" → name `data-boost-initial`, value `12`.

### Behaviour

- If the list contains fewer items than `data-boost-initial`, the button
  hides itself immediately.
- "Remaining" is calculated against items not currently hidden by search —
  so as the user filters, the button shows/hides automatically.
- Clicking after the last batch reveals the remainder, then the button hides.

### Gotchas

- Disabling Webflow's pagination is essential. The script can only reveal
  items that exist in the DOM.
- Webflow's free plan caps Collection List rendering at 100 items per page.
  If your list exceeds that, you need a CMS plan.

---

## Feature 3: Sort dropdown

### What you'll add in Webflow

1. On your **Collection List Wrapper**, add the class
   `boost-list-products`.
2. Drop a **Form Select** (`<select>`) element on the page and add the class
   `boost-sort-products`.
3. Inside the **Collection Item template**, add the class
   `boost-sort-field` to every element holding a sortable value. **Each
   field must also have a `data-boost-sort-key` attribute** identifying
   which field it represents:

   | Element             | Class              | Custom Attribute              |
   | ------------------- | ------------------ | ----------------------------- |
   | Product title (h2)  | `boost-sort-field` | `data-boost-sort-key="title"` |
   | Price text          | `boost-sort-field` | `data-boost-sort-key="price"` |
   | Date published      | `boost-sort-field` | `data-boost-sort-key="date"`  |

4. Add `<option>` elements to the select using the format
   `value="key:direction"`:

   ```html
   <option value="title:asc">A – Z</option>
   <option value="title:desc">Z – A</option>
   <option value="price:asc">Price (low to high)</option>
   <option value="price:desc">Price (high to low)</option>
   <option value="date:desc">Newest first</option>
   <option value="date:asc">Oldest first</option>
   ```

   In the Webflow Designer, select the dropdown → Settings → "Choices" and
   set both the label and value for each option.

### Behaviour

- Type detection is automatic per field:
  - **Numbers** — if every non-empty value parses as a number (after
    stripping `£ $ € ,` and whitespace), they're sorted numerically.
  - **Dates** — if every non-empty value is parseable as a date (ISO 8601
    works, which is Webflow's default date output), they're sorted as dates.
  - **Strings** — otherwise, sorted with `localeCompare` (locale-aware,
    case-insensitive, "natural" numeric ordering).
- Empty values always sink to the bottom regardless of direction.
- Sort plays nicely with search and load-more: hidden items are still
  reordered (they just stay hidden) and the load-more cap re-applies.

### Overriding the sort value

If your visible text is formatted (e.g. "£1,299" or "April 2025") and the
auto-detection guesses wrong, set `data-boost-sort-value` on the same
element with a clean machine value:

```html
<span class="boost-sort-field"
      data-boost-sort-key="price"
      data-boost-sort-value="1299">£1,299</span>
```

### Gotchas

- The select must be a real `<select>` element. Webflow's "Form Select" gives
  you exactly this.
- The first option is selected by default in browsers. If you want a "no
  sort" placeholder, add an `<option value="">— sort by —</option>` first.

---

## Class name reference

| Class                              | Where it goes                  | What it does                                 |
| ---------------------------------- | ------------------------------ | -------------------------------------------- |
| `boost-list-{id}`                  | Collection List Wrapper        | Marks the list to enhance                    |
| `boost-search-input-{id}`          | `<input>` element              | Live search input for that list              |
| `boost-search-field`               | Element inside Collection Item | Text content is searchable                   |
| `boost-empty-{id}`                 | Any element                    | Shown when no items match                    |
| `boost-count-{id}`                 | Any element                    | Text replaced with visible item count        |
| `boost-loadmore-{id}`              | Button element                 | "Load more" button                           |
| `boost-loadmore-count-{id}`        | Element inside button (or anywhere) | Text replaced with next-page count       |
| `boost-sort-{id}`                  | `<select>` element             | Sort dropdown                                |
| `boost-sort-field`                 | Element inside Collection Item | Holds a sortable value                       |

| Data attribute                | Where it goes                | Default | Purpose                                |
| ----------------------------- | ---------------------------- | ------- | -------------------------------------- |
| `data-boost-initial`          | Collection List Wrapper      | `9`     | Initial visible count for load-more    |
| `data-boost-increment`        | Collection List Wrapper      | initial | Items revealed per load-more click     |
| `data-boost-sort-key`         | `.boost-sort-field` element  | —       | Which field this element represents    |
| `data-boost-sort-value`       | `.boost-sort-field` element  | text    | Override the value used for sorting    |

---

## Versioning

I publish builds to versioned paths under `/dist`:

```
/dist/v1/boost.min.js
/dist/v2/boost.min.js
```

**Pin clients to a major version.** Each major version is a stable contract:
class names won't change meaning, the script tag URL stays the same, only
internal bug fixes get pushed to it. When I introduce breaking changes, those
go to a new major (e.g. `v2`) and I migrate sites individually.

For testing the latest unstable build, the unversioned
`https://boost.yourdomain.com/boost.min.js` URL points at `main` HEAD. Don't
use this on production client sites.

---

## Troubleshooting

**Open the browser console.** On startup the script logs one line:

```
[boost] initialised: N search, M loadmore, K sort
```

- All zeros? → The script ran but found no matching classes. Check
  spelling — `boost-search-input-products` not `boost-search-input_products`.
- One feature missing? → Check that the instance id matches between the
  control element and the list wrapper.
- `WARN [boost] sort init failed ...` → A bad option value or unparseable
  data attribute. Check that every `boost-sort-field` element has a
  `data-boost-sort-key`.

**Items don't filter when I type.** Make sure `boost-search-field` is on
*child* elements of each Collection Item, not on the items themselves. (If
you forget, the script silently falls back to the item's full text — usually
still works, just noisier.)

**Load more doesn't reveal anything.** Check that you disabled Webflow's
own pagination on the Collection List. The script can only reveal items that
are already in the rendered DOM.

**Sort doesn't reorder.** Check that every Collection Item contains a
`boost-sort-field` with the right `data-boost-sort-key`. Items with empty
or missing values get pushed to the bottom.

---

## Repository layout

```
/src
  index.ts        // entry point, runs on DOMContentLoaded
  search.ts       // live search feature
  loadmore.ts     // load-more feature
  sort.ts         // sort dropdown feature
  state.ts        // shared per-instance state + applyVisibility()
  utils.ts        // debounce, prefix scanning helpers
/dist             // build output, committed for jsDelivr fallback
  boost.js        // unminified + sourcemap
  boost.min.js    // production
/examples         // standalone HTML pages mimicking Webflow output
build.mjs         // esbuild script
package.json
README.md
```

## Building

```bash
npm install
npm run build           # one-off build → /dist
npm run dev             # watch mode + http://localhost:8080
```

`npm run dev` serves the `/examples` pages with the live build, so you can
test changes against fixtures that mimic Webflow's rendered CMS markup.

## Architecture in 60 seconds

A single per-list **state object** holds the truth: which items exist, which
are hidden by search, how many load-more is currently revealing. Each feature
mutates that state and then calls `applyVisibility()`, which is the single
DOM-writing function. This means the three features can't get out of sync —
search doesn't have to know about load-more, sort doesn't have to know about
search. They all funnel through one render pass.

---

## Out of scope (for v1)

- Favourites / wishlists (would need a backend).
- Checkbox / radio filters.
- Webflow API integration, server-side rendering, framework adapters.

These may show up in v2.
