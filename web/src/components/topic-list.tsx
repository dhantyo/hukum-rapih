import * as stylex from "@stylexjs/stylex";
import { For } from "solid-js";

import type { TopicEntry } from "../server/records/topik.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    columnGap: space.s6,
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 22rem), 1fr))",
    inlineSize: "100%",
  },
  item: {
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
  },
  link: {
    gap: space.s3,
    paddingBlock: space.s2,
    paddingInline: { default: space.s3, [media.phone]: 0 },
    textDecoration: "none",
    alignItems: "baseline",
    backgroundColor: {
      default: null,
      ":hover": {
        default: color.backgroundSubtle,
        [media.phone]: "transparent",
      },
    },
    blockSize: "100%",
    boxSizing: "border-box",
    color: color.text,
    display: "flex",
    justifyContent: "space-between",
    minBlockSize: size.tap,
  },
  name: {
    minInlineSize: 0,
    overflowWrap: "anywhere",
  },
  count: {
    color: color.textMuted,
    flexShrink: 0,
    fontSize: size.sm,
    fontVariantNumeric: "tabular-nums",
  },
});

/** Tags as rows, each a link with the number of laws in it: the topics under a topic, then the laws' own tags. */
export const TopicList = (props: { topics: TopicEntry[] }) => (
  <ul class={css(styles.list)}>
    <For each={props.topics}>
      {(topic) => (
        <li class={css(styles.item)}>
          <a class={css(linkStyles.base, styles.link)} href={topic.href}>
            <span class={css(linkStyles.words, styles.name)}>{topic.name}</span>
            <span class={css(styles.count)}>{topic.count} peraturan</span>
          </a>
        </li>
      )}
    </For>
  </ul>
);
