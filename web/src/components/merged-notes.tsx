import * as stylex from "@stylexjs/stylex";

import { css } from "../styles/css.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  incomplete: {
    paddingBlock: space.s1,
    borderInlineStartColor: color.warn,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    fontSize: size.sm,
    marginBlockEnd: space.s4,
    maxInlineSize: size.measure,
    paddingInlineStart: space.s4,
  },
  head: { margin: 0, fontWeight: 600 },
  line: { margin: 0, marginBlockStart: space.s1 },
  note: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.sm,
    marginBlockEnd: space.s4,
    maxInlineSize: size.measure,
  },
});

/**
 * The one warning of a comparison that spans amendments the collection lacks, in the words and
 * the look of the "Belum lengkap" note of a merged text.
 */
export const MissingAmendments = (props: { count: number }) => (
  <aside class={css(styles.incomplete)} aria-label="Belum lengkap">
    <p class={css(styles.head)}>Belum lengkap</p>
    <p class={css(styles.line)}>
      {props.count} perubahan di antara versi-versi ini belum tersedia di sini;
      pasal yang diubahnya mungkin belum sesuai.
    </p>
  </aside>
);

/** Under a merged text's head: where its Penjelasan comes from, when no notice says it. */
export const MergedNotes = (props: { note: string }) => (
  <p class={css(styles.note)}>{props.note}</p>
);
