# 0048 One reading look: the Asli/Modern format is removed

Date: 2026-12-15 · Decided by: the operator; change by Claude

Supersedes the "Format: Asli / Modern" setting of [0009](0009-law-view-asli-modern.md). Penjelasan placement and `"Cukup jelas."` were later superseded by [0052](0052-penjelasan-per-pasal-only.md).

## What

- **One look.** The Modern layout is the only one: headings left-aligned in the interface font,
  Pembukaan folded to one line, the closing under "Pengesahan dan pengundangan". `format`, the
  `data-format` attribute and every `[data-format="asli"]` branch are gone from `web/src`: the
  style files `law-text.ts` and `reading.ts`, six text components (`law-body`, `heading-section`,
  `article-section`, `article-notes`, `document-nodes`, `explanation-sections`) and
  `lib/law-text-preferences.ts`.
- **One font setting.** `font` (`hb-font`, `data-font`) replaces `fontAsli` and `fontModern`, with the
  same four choices and Atkinson Hyperlegible Next as the default. The settings panel has no format
  group and no per-format wording.
- **The stored text and `/asli/` pages are untouched.** `asli/` still names a law's original text
  (decision 0038); only the reading format of that name is gone.

## Why

The two formats differed only in how headings were centred and the Pembukaan left open, and the
font had to be stored once per format. A second look cost a branch in every text component and a
second font key for a difference nobody needed.

## Given up

A reader who wants the centred, capitalised layout of the official copy no longer gets it; the
stored text is unchanged and the original is one version away. A reader who chose a font keeps
none of it: the old `hb-format`, `hb-font-asli` and `hb-font-modern` keys in their browser are
ignored, not migrated, so the font choice resets once to the default.
