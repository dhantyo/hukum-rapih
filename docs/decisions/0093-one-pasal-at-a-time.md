# 0093 One pasal at a time, each at its own address

Date: 2026-12-28 · Decided by: the operator (a page for each pasal, with previous and next, and the pasal of the long page as links to it); design and change by Claude

## What

- Every pasal of a law's text has an address, `<the text's address>pasal/<pasal>/`: `/uu/4/2009/pasal/27/`, `/uu/4/2009/asli/pasal/27/`, `/uu/4/2009/2020-06-10/pasal/27/`. The page shows that pasal alone with its Penjelasan, where it stands in the law, the law's status, and what warns about the text.
- A bar at the bottom of the window leads to the pasal before and after, named; the left and right arrow keys do the same. The contents and "Ke pasal" lead to other pasal.
- On the whole text each pasal's heading is a link to its page; the rest of the heading's row still folds it. "Baca per pasal" opens the pasal being read.
- Bills have none: their pasal are read by comparison.

## Looked at

legislation.gov.uk (`/section/6`), gesetze-im-internet.de (`__823.html`), gdpr-info.eu and bible.com, on 2026-12-28. Taken: the provision as the title with its place in the law, the contents beside it (UK, GDPR), and step buttons held in one place at the bottom (Bible). Not taken: buttons that say only "Next: Provision", since a reader cannot tell what they open.

## How it is served

The corpus of 2026-12-27 has 180,349 pasal, and the site's Worker held 14,593 of the 20,000 files the free plan allows, so neither a page for each pasal nor one more page for each law fits. Rendering on request does not fit the plan's CPU limit (decision 0019). So one empty page is prerendered and `worker.ts` serves it at every pasal's address (`web/src/server/pasal-shell.ts`), and the browser draws the pasal from the law's text, which the whole text's page already publishes for comparisons. The next pasal of the same law then needs no request.

The Worker writes the pasal and the law into the page's title from the address, so a shared link says what it opens.

## What it costs

- The first pasal of a law loads the whole law's text as data. Measured 2026-12-28 on a local production build (`wrangler dev`, phone viewport): UU 11/2020's Pasal 81 is 364 KB in all; at 4x CPU its text shows after 1.5 s, against 0.4 s for the prerendered long page, and each next pasal takes under 0.1 s.
- Opening a pasal's address directly is one Worker request, and its text is read through the overflow Workers (decision 0076), against the plan's daily allowance. Every pasal's heading is a link a crawler can follow. `web/public/robots.txt` keeps crawlers out of these addresses, since the page they would get is empty until its scripts run, and leaves in the ones that make link previews.
- A law's page has one more link per pasal, and one more stop for the Tab key.
- A pasal's page has no text without JavaScript (decision 0042).
