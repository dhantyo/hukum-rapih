# 0081 A topic's list of laws ships as markup, not as data

Date: 2026-12-24 · Decided by the owner (asked to make the largest topic pages light on phones); change by Claude

A topic page (decision 0064) carried its whole record twice: the rows of every law as markup, and
the same laws in the hydration data, then hydrated each row. With the PP imported, OTONOMI DAERAH
DAN PEMERINTAH DAERAH lists 879 laws.

## What

- **The list is a server component** (`getTopicLawsView` in `web/src/lib/topic-laws-view.tsx`,
  placed with `dynamic()` in `routes/topic.tsx`), as a law's text is (`docs/performance.md`): the
  browser gets the rows' markup and never their data or code. `getTopic` (`lib/topics.ts`) returns
  the record without its laws, with `lawCount`; the timeline and the topics under it stay hydrated.
- Every law stays on the page, so find-in-page and the browser's own search over it still work; no
  paging.

Same corpus, production build, phone viewport, 4x CPU, median of 5 (2026-12-24), base against change:

| | HTML (gzip) | inline script | blocking time | longest task |
|---|---|---|---|---|
| OTONOMI DAERAH … (879 laws) | 813 KB (85) → 564 KB (50) | 272 KB → 41 KB | 0.94 s → 0.52 s | 0.63 s → 0.28 s |
| APBN (391 laws) | 365 KB (35) → 259 KB (23) | 116 KB → 17 KB | 0.59 s → 0.36 s | 0.40 s → 0.23 s |

## What we gave up

- Paging the list: it would cut the markup too, but hide laws from find-in-page. Revisit if a topic
  grows past a few thousand laws.
