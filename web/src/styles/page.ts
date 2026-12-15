import * as stylex from "@stylexjs/stylex";

import { media, size } from "./tokens.stylex.ts";

/**
 * The width of the header, the page and the footer on every page: one cap, so their edges are
 * the same and nothing moves when a page changes its body. `size.page` holds a document's three
 * columns (panel, text, rail) plus the page's side gutters; a window narrower than `media.shell`
 * takes `size.reading`, the panel, the text and the gutters.
 */
export const page = stylex.create({
  width: {
    maxWidth: { default: size.reading, [media.shell]: size.page },
  },
});
