import * as stylex from "@stylexjs/stylex";
import { For } from "solid-js";
import CaretRight from "~icons/ph/caret-right";

import {
  LAWYER_TOPIC_EXAMPLES,
  lawyerTopicOptions,
} from "../lib/lawyer-topics.ts";
import { lawFirmsUrl } from "../lib/paths.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    columnGap: space.s5,
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 17rem), 1fr))",
  },
  item: {
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
  },
  link: {
    gap: space.s3,
    paddingBlock: space.s3,
    textDecoration: "none",
    alignItems: "center",
    backgroundColor: {
      default: "transparent",
      ":hover": color.backgroundSubtle,
    },
    display: "flex",
    justifyContent: "space-between",
  },
  topic: { display: "block", fontWeight: 600 },
  examples: { color: color.textMuted, display: "block", fontSize: size.sm },
  caret: { color: color.textMuted, flexShrink: 0 },
});

/** The kinds of problem in everyday words, each a link to the law firms for it, in the chosen province if there is one. */
export const TopicGrid = (props: { provinsi: string }) => (
  <ul class={css(styles.list)}>
    <For each={lawyerTopicOptions}>
      {(option) => (
        <li class={css(styles.item)}>
          <a
            class={css(linkStyles.base, styles.link)}
            href={lawFirmsUrl({
              topik: option.value,
              provinsi: props.provinsi,
            })}
          >
            <span>
              <span class={css(styles.topic)}>{option.label}</span>
              <span class={css(styles.examples)}>
                {LAWYER_TOPIC_EXAMPLES[option.value]}
              </span>
            </span>
            <CaretRight
              class={css(styles.caret)}
              width="16"
              height="16"
              aria-hidden="true"
            />
          </a>
        </li>
      )}
    </For>
  </ul>
);
