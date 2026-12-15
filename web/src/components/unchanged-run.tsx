import * as stylex from "@stylexjs/stylex";
import { createMemo, For, Show } from "solid-js";

import { isNamed, runName } from "../lib/compare-span.ts";
import type { UnchangedPasal } from "../lib/compare-span.ts";
import { SKIPPED_BOX } from "../lib/fold-sizes.ts";
import { css } from "../styles/css.ts";
import { onlyChanged } from "../styles/markers.stylex.ts";
import { reading } from "../styles/reading.ts";
import { color, font, size, space } from "../styles/tokens.stylex.ts";
import { PasalText } from "./law-text.tsx";

const ONLY_CHANGED = ":is([data-cmp-only-on])";

const styles = stylex.create({
  run: {
    borderColor: color.line,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    marginBlock: space.s3,
    display: {
      default: "block",
      [stylex.when.ancestor(ONLY_CHANGED, onlyChanged)]: "none",
    },
  },
  runOut: { display: "none" },
  summary: {
    padding: `${space.s2} ${space.s3}`,
    gap: `${space.s1} ${space.s3}`,
    alignItems: "center",
    color: color.textMuted,
    cursor: "pointer",
    display: "flex",
    flexWrap: "wrap",
    fontFamily: font.ui,
    fontSize: size.sm,
  },
  sign: {
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    alignItems: "center",
    blockSize: "1.25rem",
    display: "inline-flex",
    fontWeight: 600,
    inlineSize: "1.25rem",
    justifyContent: "center",
    lineHeight: 1,
  },
  name: { color: color.text },
  body: {
    paddingBlock: space.s2,
    paddingInline: space.s3,
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
    maxInlineSize: size.measure,
  },
  pasal: {
    containIntrinsicSize: "none auto 8rem",
    contentVisibility: "auto",
  },
  out: { display: "none" },
  title: { marginBlock: `${space.s3} ${space.s1}`, fontSize: size.base },
});

/**
 * Neighbouring pasal that read the same in every column, as one quiet row that says so and opens
 * to the text, shown once. A native `<details>`, so it needs no script and find-in-page
 * opens it. The "Yang berubah saja" box of the bar hides it. `named` is the pasal a filter asks
 * for ("" for none): the run then names and shows only those, and hides itself when it has none.
 */
export const UnchangedRun = (props: {
  pasal: UnchangedPasal[];
  named: string;
}) => {
  const shown = createMemo(() =>
    props.pasal.filter((pasal) => isNamed(props.named, pasal.num))
  );

  return (
    <details
      class={css(styles.run, shown().length === 0 && styles.runOut)}
      data-cmp-same
    >
      <summary class={css(styles.summary)}>
        <span class={css(styles.sign)} aria-hidden="true">
          =
        </span>
        <strong class={css(styles.name)}>{runName(shown())}</strong>
        <span>tidak berubah, sama di semua versi</span>
        <Show when={shown().length > 1}>
          <span>({shown().length} pasal)</span>
        </Show>
      </summary>
      <div class={css(reading.law, styles.body)}>
        <For each={props.pasal}>
          {(pasal) => (
            <section
              id={`pasal-${pasal.key}`}
              {...{ [SKIPPED_BOX]: "" }}
              class={css(
                styles.pasal,
                !isNamed(props.named, pasal.num) && styles.out
              )}
              aria-label={`Pasal ${pasal.num}, tidak berubah`}
            >
              <h4 class={css(styles.title)}>Pasal {pasal.num}</h4>
              <PasalText node={pasal.node} />
            </section>
          )}
        </For>
      </div>
    </details>
  );
};
