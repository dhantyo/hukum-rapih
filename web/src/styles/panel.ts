import * as stylex from "@stylexjs/stylex";

import { color, size } from "./tokens.stylex.ts";

/** Parts shared by the blocks of a document page's side panel. */
export const panel = stylex.create({
  title: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.sm,
    fontWeight: 600,
  },
});
