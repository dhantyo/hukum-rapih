# 0034 The side panel of a document page is fixed

Date: 2026-12-09 · Decided by the owner

On desktop the side panel of a law, version or draft page is one column of a fixed width
(17rem), always shown. The reader cannot resize or hide it, and nothing about it is stored.
A page that compares versions has no room for it below 1500px, so there it is reached through
the same drawer as on a tablet.

Why: with the panel hidden the text sat far to the left of the page, and a width each reader
sets means the page looks different for each of them. One layout is also less code (no
resizable group, saved width or preference to keep in step with the edge-cached HTML).

We give up letting a reader trade panel width for text width.
