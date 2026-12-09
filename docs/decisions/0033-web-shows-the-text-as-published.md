# 0033 The web shows the text as published

Date: 2026-12-09 · Decided by the owner

The web app is a reader for the published AKN records. It shows the text it is given and does
not rewrite it: no re-casing of words (title case, lower-casing "dan", "dengan"), no changed
numbering or labels, no joined or split lines, no trimmed or reworded phrases. Layout and
typography (fonts, spacing, folds, marks for a comparison) are the web's job; the wording and
its spelling are not.

A clean-up that readers would want (a heading that is easier to read, a consistent label) is
made in `pipeline/` and ships in `data/` and the records, where it is tested, versioned and
reviewed with the source. If the pipeline cannot do it, the text stays as printed.

Known exception to remove: the "modern" heading and label forms in `web/src/lib/display.ts`
(`modernHeading`, `modernLabel`) re-case headings in the reader. They move to the pipeline or
go.

We give up a nicer-looking heading until the pipeline provides it. We keep one source of truth,
and the web never disagrees with the data.
