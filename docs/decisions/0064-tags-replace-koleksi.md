# 0064 Tags replace koleksi

Date: 2026-12-19 · Decided by the owner; change by Claude

The owner asked for one concept instead of two: collections become tags, tags can nest, and a law
and its amendments are the lowest level (`docs/plan-law-versions-2026-12.md`, section 7). This is
step 1 of that plan: the tags and their pages. The timeline of a tag is step 2. Extends
[0038](0038-one-page-per-law.md) and [0058](0058-a-law-keeps-its-own-versions.md); neither is
reversed.

## What

- **`data/koleksi/` is now `data/topik/`.** Its six files move with `base` renamed `law`, and
  each gains a `parent`. A file without `law` is a topic of its own, with `laws` and an optional
  `parent` (`tag_files.py`, `data/topik/README.md`).
- **BPK's subjects are the top topics.** The `subjek` of each record, split on " - " and named as
  printed, is a topic with no file (`corpus/topik.py`). A bare hyphen stays inside a subject
  ("EKSPOR-IMPOR"). A topic file's slug may not repeat a subject's: reading the corpus fails.
- **A law's own tag is the lowest level.** It is the collection of `corpus/koleksi.py`
  unchanged, so the merged texts, the version strip and the comparer are not touched. It has
  no topic page: under a topic its name links the law's page, the one address of decision 0038.
- **A law is in every topic above its tags.** A topic page lists its own laws, its sub-topics'
  and its law tags' families, newest first, as rows of `/peraturan/` (`law_row`). A topic file
  that names a law takes in that law's family, without the laws the family's law revoked.
- **Pages.** `/topik/` lists the top topics and `/topik/<slug>/` one topic: the topics above it
  as breadcrumbs, the tags under it with their counts, then its laws. The header links
  "Topik". The export writes `topik/<slug>.json` and `topik/index.json` (`corpus/topic_export.py`,
  `server/records/topik.ts`); a release without `topik/` is still valid.
- **A law's page lists its narrowest topics** under the title ("Topik: …"), from the law
  record's `topik`. A comparison does not.
- **The internal names stay.** `Koleksi`, `collections/<slug>/` in a release and the
  `/koleksi/` hrefs that the web turns into a law's address are not renamed here: they are
  internal, and renaming them is churn with no change a reader sees.

## Not done

- No timeline on a tag's page yet (plan section 6, step 2).
- Search does not find topics yet.
- No region tags (Perda are not in the corpus).
