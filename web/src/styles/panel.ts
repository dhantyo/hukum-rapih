import * as stylex from "@stylexjs/stylex";

import { drawerSheet } from "./markers.stylex.ts";
import { color, size } from "./tokens.stylex.ts";

const IN_DRAWER = stylex.when.ancestor(
  ':is([data-slot="drawer-content"])',
  drawerSheet
);

/** Parts shared by the blocks of a document page's side panel. In the phone drawer a title is as tall as the close button beside the first one. */
export const panel = stylex.create({
  title: {
    margin: 0,
    alignItems: { [IN_DRAWER]: "center", default: null },
    color: color.textMuted,
    display: { [IN_DRAWER]: "flex", default: null },
    fontSize: size.sm,
    fontWeight: 600,
    minBlockSize: { [IN_DRAWER]: size.tap, default: null },
  },
});
