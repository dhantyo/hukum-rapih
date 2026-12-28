import * as stylex from "@stylexjs/stylex";
import { createMemo, For, Show } from "solid-js";

import { stageLabel } from "../lib/labels.ts";
import { slashed } from "../lib/paths.ts";
import { draftBillsQuery } from "../lib/queries.ts";
import { NO_BREAK_SPACE } from "../lib/text.ts";
import { Router } from "../router.tsx";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { cardLink } from "../styles/markers.stylex.ts";
import { page } from "../styles/page.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { Badge } from "./badge.tsx";
import { CardChevron } from "./card-chevron.tsx";

const styles = stylex.create({
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    display: "grid",
    rowGap: 1,
  },
  link: {
    textDecoration: "none",
    backgroundColor: color.text,
    color: color.background,
    display: "block",
    opacity: { default: 1, ":hover": 0.9 },
    outlineColor: color.background,
    outlineOffset: { default: null, ":focus-visible": -4 },
  },
  line: {
    marginInline: "auto",
    paddingBlock: space.s2,
    paddingInline: space.s4,
    alignItems: "center",
    boxSizing: "border-box",
    columnGap: space.s3,
    display: "flex",
    flexWrap: "wrap",
    minBlockSize: size.tap,
    position: "relative",
    rowGap: space.s1,
  },
  name: { fontWeight: 600 },
  stage: {
    color: color.textMutedOnInk,
    fontSize: size.sm,
    paddingInlineEnd: space.s5,
  },
});

/** The bills in progress, each a strip over the whole window under the header, in the page's colours turned round: on one line the badge "Baru", its name, its last stage and the date. */
export const BillStrip = () => {
  const bills = createMemo(async () => await draftBillsQuery());

  return (
    <Show when={bills().length > 0}>
      <section aria-label="Rancangan undang-undang">
        <ul class={css(styles.list)}>
          <For each={bills()}>
            {(bill) => (
              <li>
                <a
                  class={css(linkStyles.base, styles.link, cardLink)}
                  href={slashed(Router.paths.ruu(bill.slug))}
                >
                  <span class={css(styles.line, page.width)}>
                    <Badge tone="new">Baru</Badge>{" "}
                    <span class={css(styles.name)}>{bill.name}</span>{" "}
                    <Show when={bill.last} keyed>
                      {(last) => (
                        <span class={css(styles.stage)}>
                          {[
                            last.note ?? stageLabel(last.stage),
                            last.date.replaceAll(" ", NO_BREAK_SPACE),
                          ].join(" · ")}
                        </span>
                      )}
                    </Show>
                    <CardChevron at="middle" />
                  </span>
                </a>
              </li>
            )}
          </For>
        </ul>
      </section>
    </Show>
  );
};
