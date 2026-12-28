# 0074 The site runs on older browsers: lowered syntax and a few polyfills

Date: 2026-12-23 · Decided by the owner; change by Claude

The client was built with `target: "esnext"` and called features of 2022 and later
(`toSorted`, `Map.groupBy` …). On an older Android browser (an old Kiwi, an older Chromium) the
first such call threw, the app did not start, and search on `/peraturan/` did nothing: the page
kept its unfiltered list. Simulated 2026-12-23 by deleting those features in a current Chromium:
`i.flatMap(...).toSorted is not a function`.

## What

- **`build.target` is Chrome 87 (Chrome 80 since 2026-12-28, below), Edge 88, Firefox 78 and Safari 14** (`web/vite.config.ts`, Vite's
  former default for browsers with ES modules): Rolldown writes newer syntax in older forms.
- **Calls newer than that are polyfilled** in `web/src/client-setup.ts`, one core-js module per
  feature (`Array.prototype.at`, `findLast`, `toReversed`, `toSorted`, `with`, `Map.groupBy`,
  `Object.hasOwn`, `String.prototype.at`). Each patches only a browser that lacks the feature.
  The Solid plugin's `start.clientSetup` imports the file before anything else of the app, and a
  `codeSplitting` group in `web/vite.config.ts` puts it and core-js in a chunk of their own. In the
  entry chunk they ran only after every chunk it imports, too late for `search-data`, which calls
  `toSorted` as it loads (2026-12-23: the first release of this fix still failed in production).
- **A new call to a newer feature needs its module there.** Check the built assets with
  `grep -l -- '.toSorted(' web/dist/client/assets/*.js` and the like, and test as above: delete
  the feature in an init script and load the page, on a production build (`vite preview`): the
  dev server loads each module on its own and hides an ordering fault.
- **2026-12-28: down to Chrome 80.** A reader's Kiwi stayed on "Memuat pasal…" at a pasal's own address
  (decision 0093). It was Chrome 137, so its age was not the cause. Reproduced in Chromium by adding a
  node at the start of `<head>` before the app starts, as a browser extension can (Kiwi runs them): that
  stopped the app on every page, and `web/src/document.tsx` no longer hydrates `<head>`. The reader
  confirmed it: with the extension off, the page loaded. Looking for it with real Chromium builds showed besides that up to 84 the app started
  on no page, for want of `replaceAll` (Chrome 85) and `WeakRef` (84). `build.target` is now Chrome 80, `replaceAll` has its core-js module, and
  `client-setup.ts` has a stand-in for `WeakRef`, which core-js cannot provide. Below Chrome 99 the site
  works but has no styling, since those browsers do not know `@layer`.
- **Test with the real browser.** Old Linux builds are at
  `storage.googleapis.com/chromium-browser-snapshots/Linux_x64/<position>/chrome-linux.zip` (737004 is 81,
  768920 is 84, 812804 is 87, 961500 is 99), driven over `--remote-debugging-port`, since Playwright no
  longer drives the oldest. Known there: 99 and 102 lock up on the second page of the site opened in one
  tab, with scripts off too, and not when the font files are blocked; 105 does not. Not checked on Android.
- Pagefind's own scripts (`search-index/<release>/pagefind*.js`) are not built by us; they need only
  WebAssembly and a Worker.

## Cost

About 20 KB of script before compression, 6.8 KB brotli, on every page, for every browser
(measured on the fixtures build, 2026-12-23: 304 KB to 311 KB brotli over all client scripts).

## What we gave up

- **`@vitejs/plugin-legacy`** (checked 2026-12-23, v8.2.7): its polyfill chunk is added to
  `index.html`, which this server-rendered site does not use, so no page loaded it; and its
  detection by method name took in 148 KB (48 KB brotli) of polyfills.
- Browsers older than the target, and CSS the target lacks, are not handled. Browsers without
  ES modules get the server's HTML only.
