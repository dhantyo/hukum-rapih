# 0098 The header stands on the page's columns

Date: 2026-12-27 · Decided by: the operator; change by Claude

## What

- **The search is in the middle**, with the same space to the name and to the sections, and 34rem wide at most.
  From 1344px that width puts its left edge on the text column's. It is also the smallest width of the dialog,
  which so opens at the size of the field. Changes the place decision 0097 gave it.
- **The gear has no outline** and is larger, with a tooltip. The three themes are named in words.
- **The dialog opens over the button**, not in the middle of the window.
- **One search field on the whole site.** Home and Peraturan lose their own. On a results page the button
  shows the words searched for, and the heading names the search. Replaces the forms of decisions 0031, 0042
  and 0044 and the home field of 0095.
- **One row down to 641px**, where it took two up to 960px. A phone keeps two rows: name and search, then
  sections and gear.
- The markup is in the order it is seen, with no CSS `order`.

## Why

Three reviews by AI agents (usability, two kinds of reader, layout and accessibility) found the same faults.
The search stood far right beside the gear, on no column, so it read as a setting. It opened a dialog
elsewhere. Home and Peraturan had a second field with its own place, look and behaviour, which confused.
Below 960px, Tab went from the first row to the second and back.

The search first had the full width of the text (42rem). A second review by three AI agents found it the
heaviest thing in the header for a field that only opens a dialog. All three asked for 35rem and for settings
without an outline. Two of the three asked for an "Aa" icon with the word "Tampilan" in place of the gear; the
operator tried it and chose the gear, and the same space on both sides of the search.

## Cost

- The search ends before the text does, and the sections no longer start on the rail.
- Between 961px and 1343px the search no longer starts on the text's edge.

- The sections leave their usual place beside the name.
- The home page no longer opens with a large search field, only with a line that points to the header.
- Results no longer change on the Peraturan page while the reader types; the dialog suggests laws instead.
- Whether readers find laws faster is not measured: the site has no usage data.

Considered and not done: keeping the search visible on a phone while scrolling down. It would take about
8% of the screen from the text, and scrolling up already brings it back.
