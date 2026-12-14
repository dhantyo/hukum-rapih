import * as stylex from "@stylexjs/stylex";

import { PROVENANCE } from "../lib/labels.ts";
import { css } from "../styles/css.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { Badge } from "./badge.tsx";

const styles = stylex.create({
  meta: {
    gap: `${space.s2} ${space.s4}`,
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
  },
  muted: { color: color.textMuted, fontSize: size.sm },
});

/** Where a draft document came from: the badge of its provenance and what it means. */
export const Provenance = (props: { provenance: keyof typeof PROVENANCE }) => (
  <div class={css(styles.meta)}>
    <Badge tone={props.provenance}>{PROVENANCE[props.provenance].label}</Badge>
    <span class={css(styles.muted)}>{PROVENANCE[props.provenance].hint}</span>
  </div>
);
