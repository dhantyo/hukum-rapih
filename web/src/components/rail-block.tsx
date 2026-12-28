import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/solid/collapsible";
import { Show } from "solid-js";
import CaretDown from "~icons/ph/caret-down";

import { isPresent } from "../lib/text.ts";
import { css } from "../styles/css.ts";
import { disclosure, rail } from "../styles/markers.stylex.ts";
import { motion } from "../styles/motion.stylex.ts";
import { panel } from "../styles/panel.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const IN_RAIL = stylex.when.ancestor(":is([data-rail])", rail);
const OPEN = stylex.when.ancestor(":is([data-open])", disclosure);

const styles = stylex.create({
  block: {
    marginBlockStart: {
      default: 0,
      [media.shell]: { [IN_RAIL]: space.s5, default: 0 },
    },
  },
  unheaded: {
    marginBlockStart: 0,
  },
  heading: {
    display: {
      default: "none",
      [media.shell]: { [IN_RAIL]: "block", default: "none" },
    },
    marginBlockEnd: space.s3,
  },
  trigger: {
    font: "inherit",
    padding: 0,
    borderWidth: 0,
    gap: space.s2,
    alignItems: "center",
    backgroundColor: "transparent",
    color: { default: color.textMuted, ":hover": color.text },
    cursor: "pointer",
    display: {
      default: "flex",
      [media.shell]: { [IN_RAIL]: "none", default: "flex" },
    },
    fontSize: size.sm,
    fontWeight: 600,
    inlineSize: "100%",
    minBlockSize: size.tap,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    textAlign: "start",
  },
  summary: {
    overflow: "hidden",
    flexGrow: 1,
    fontWeight: 400,
    minInlineSize: 0,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  chevron: {
    transition: { default: "transform 0.15s", [motion.reduced]: "none" },
    flexShrink: 0,
    marginInlineStart: "auto",
    transform: { [OPEN]: "rotate(180deg)", default: null },
  },
  content: {
    contentVisibility: {
      default: null,
      [media.shell]: { [IN_RAIL]: "visible", default: null },
    },
  },
  body: {
    paddingBlockEnd: {
      default: space.s4,
      [media.shell]: { [IN_RAIL]: 0, default: space.s4 },
    },
  },
});

/**
 * A block of what surrounds the text (decision 0050): in the right rail it is shown open under its
 * heading (none when `headed` is false); anywhere else it is one closed line, its title and
 * `summary`, that opens it. Both come from CSS, so the first paint and the hydrated page agree.
 */
export const RailBlock = (props: {
  title: string;
  summary?: string;
  headed?: boolean;
  children: JSX.Element;
}) => (
  <Collapsible
    class={css(styles.block, props.headed === false && styles.unheaded)}
  >
    <Show when={props.headed !== false}>
      <h2 class={css(panel.title, styles.heading)}>{props.title}</h2>
    </Show>
    <CollapsibleTrigger class={css(styles.trigger, disclosure)}>
      {props.title}
      <Show when={isPresent(props.summary)}>
        <span class={css(styles.summary)}>{props.summary}</span>
      </Show>
      <CaretDown
        class={css(styles.chevron)}
        width="14"
        height="14"
        aria-hidden="true"
      />
    </CollapsibleTrigger>
    <CollapsiblePanel hiddenUntilFound class={css(styles.content)}>
      <div class={css(styles.body)}>{props.children}</div>
    </CollapsiblePanel>
  </Collapsible>
);
