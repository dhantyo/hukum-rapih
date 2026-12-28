import * as stylex from "@stylexjs/stylex";

import { media, size } from "./tokens.stylex.ts";

/**
 * The width of the header, the page and the footer on every page: one cap, so their edges are
 * the same and nothing moves when a page changes its body. `size.page` has room for the panel and
 * the two columns of a comparison; a window narrower than `media.shell` takes `size.reading`, the
 * panel, the text and the gutters.
 */
export const page = stylex.create({
  width: {
    maxWidth: { default: size.reading, [media.shell]: size.page },
  },
});
