# 0039 Ink and paper

Date: 2026-12-09 · Decided by the owner

Superseded by [0061](0061-monochrome-with-blue-links.md) (monochrome, blue only for links).

The redesign first tried a Swiss black-and-red look (pure black on white, one hard red). It
was dropped the same day: reading long legal text on it strained the eyes. The look is now ink
on paper: a warm off-white ground, softened ink, one deep ink-blue accent, hairline rules, square
corners, no shadows or filled cards, and soft earthy tints in comparisons. The typography stayed
as before the redesign.

This supersedes the "white page" and "one link colour, blue" parts of
[0007](0007-design-direction.md). `DESIGN.md` ("Color", "Shape and depth") holds the rules;
`web/src/styles/tokens.stylex.ts` holds the values. A new colour is a token with a role in
`DESIGN.md` first.
