# 0078 A search keeps its earlier results until the new ones are read

Date: 2026-12-24 · Decided by the owner ("when loading new search results, dont remove the earlier results"); change by Claude

## What

- The full-text results on `/peraturan/` (`components/full-text-search.tsx`) stay on screen while
  the next search runs, dimmed and `aria-busy` (`SearchGroup` in `components/search-results.tsx`),
  and are replaced at once by the first batch of the new hits. A search that finds nothing replaces
  them with nothing once it is done.
- Before, the hits were cleared as soon as Pagefind answered and filled again batch by batch, so the
  "Teks lengkap" section left the page for a moment at each key (seen in dev on 2026-12-24 while typing
  "pertambangan batubara").
- The "Peraturan" list and the shortcuts are ranked in the page from the loaded catalog and change
  with each key; they have no loading state.

## What we gave up

- A list that empties shows at once that a new search runs; the dimmed old list says it less loudly.
