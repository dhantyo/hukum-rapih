import * as stylex from "@stylexjs/stylex";

import { size } from "./tokens.stylex.ts";

const READING = ":has([data-reading])";

/** The width of the header, the page and the footer: one cap, so their edges are the same. A page that shows a document to read (`data-reading`, set by `DocLayout`) takes the narrower `size.reading`, the width of its panel, gutter and text; a comparison and the lists keep `size.page`. */
export const page = stylex.create({
  width: {
    maxWidth: {
      default: size.page,
      [stylex.when.ancestor(READING)]: size.reading,
    },
  },
});
