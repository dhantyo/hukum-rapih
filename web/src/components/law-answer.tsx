import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/solid/collapsible";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@ui-sdk/solid/popover";
import { For, Show } from "solid-js";
import CaretDown from "~icons/ph/caret-down";
import Scales from "~icons/ph/scales";

import { answerBlocks } from "../lib/answer-parts.ts";
import type { AnswerPart } from "../lib/answer-parts.ts";
import type { ChatCitation } from "../lib/law-chat-schema.ts";
import { chat } from "../styles/chat.ts";
import { css } from "../styles/css.ts";
import { disclosure } from "../styles/markers.stylex.ts";
import { motion } from "../styles/motion.stylex.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { SourceExcerpt } from "./source-excerpt.tsx";

const BRACKETS = /[[\]]/gu;

const OPEN = stylex.when.ancestor(":is([data-open])", disclosure);

const styles = stylex.create({
  from: {
    margin: 0,
    gap: space.s2,
    alignItems: "center",
    color: color.textMuted,
    display: "flex",
    fontSize: size.sm,
    fontWeight: 600,
    marginBlockEnd: space.s2,
  },
  answer: { gap: space.s3, display: "flex", flexDirection: "column" },
  paragraph: { margin: 0 },
  heading: { fontWeight: 600, marginBlockStart: space.s2 },
  list: {
    margin: 0,
    gap: space.s2,
    display: "flex",
    flexDirection: "column",
    listStyleType: "none",
    paddingInlineStart: 0,
  },
  item: { display: "flex" },
  mark: { color: color.textMuted, flexShrink: 0, inlineSize: size.tab },
  focus: {
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
  },
  inset: {
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": -3 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
  },
  number: {
    font: "inherit",
    borderRadius: size.chatPill,
    borderWidth: 0,
    paddingBlock: 0,
    paddingInline: space.s1,
    backgroundColor: {
      default: color.line,
      ":is([data-open])": color.accent,
      ":hover": color.accent,
    },
    color: {
      default: color.accent,
      ":is([data-open])": color.background,
      ":hover": color.background,
    },
    cursor: "pointer",
    fontSize: size.xs,
    fontWeight: 600,
    lineHeight: 1.5,
    minInlineSize: "1.375rem",
    textAlign: "center",
  },
  popup: {
    padding: space.s4,
    borderColor: color.line,
    borderRadius: size.chatCard,
    borderStyle: "solid",
    borderWidth: 1,
    backgroundColor: color.surface,
    boxShadow: `0 0.5rem 2rem ${color.shadow}`,
    boxSizing: "border-box",
    color: color.text,
    inlineSize: "min(24rem, calc(100vw - 2rem))",
    maxBlockSize: "min(22rem, var(--available-height))",
    overflowY: "auto",
  },
  popupTitle: { margin: 0, fontSize: size.base },
  lawTitle: {
    color: color.textMuted,
    display: "block",
    fontSize: size.xs,
    fontWeight: 400,
  },
  popupLaw: { marginBlockEnd: space.s3 },
  muted: { color: color.textMuted, fontWeight: 400 },
  sources: { fontSize: size.sm, marginBlockStart: space.s4 },
  sourcesHead: { margin: 0, color: color.textMuted, fontWeight: 600 },
  sourceList: {
    borderColor: color.line,
    borderRadius: size.chatCard,
    borderStyle: "solid",
    borderWidth: 1,
    gap: 0,
    overflow: "hidden",
    marginBlockStart: space.s2,
  },
  source: {
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: { default: 1, ":first-child": 0 },
  },
  trigger: {
    font: "inherit",
    borderWidth: 0,
    gap: space.s2,
    paddingBlock: space.s2,
    paddingInline: space.s3,
    alignItems: "center",
    backgroundColor: {
      default: "transparent",
      ":hover": color.backgroundSubtle,
    },
    color: color.text,
    cursor: "pointer",
    display: "flex",
    inlineSize: "100%",
    minBlockSize: size.tap,
    textAlign: "start",
  },
  place: {
    alignSelf: "start",
    color: color.textMuted,
    flexShrink: 0,
    inlineSize: size.tab,
  },
  name: { flexGrow: 1, minInlineSize: 0 },
  label: { fontWeight: 600 },
  chevron: {
    transition: { default: "transform 0.15s", [motion.reduced]: "none" },
    color: color.textMuted,
    flexShrink: 0,
    transform: { [OPEN]: "rotate(180deg)", default: null },
  },
  excerpt: {
    paddingInline: space.s3,
    paddingBlockEnd: space.s3,
    paddingBlockStart: space.s1,
  },
});

const SourceName = (props: { source: ChatCitation }) => (
  <>
    <span class={css(styles.label)}>{props.source.label}</span>
    <span class={css(styles.muted)}>
      {` · ${props.source.citation}`}
      <Show when={props.source.revoked}> · tidak berlaku</Show>
    </span>
  </>
);

const SourceNumber = (props: { text: string; source: ChatCitation }) => (
  <Popover>
    <PopoverTrigger
      class={css(styles.number, styles.focus)}
      aria-label={`Sumber ${props.text} ${props.source.label}, ${props.source.citation}`}
    >
      {props.text.replaceAll(BRACKETS, "")}
    </PopoverTrigger>
    <PopoverContent
      class={css(styles.popup)}
      side="top"
      align="center"
      sideOffset={6}
      collisionPadding={16}
    >
      <PopoverTitle class={css(styles.popupTitle)}>
        <SourceName source={props.source} />
      </PopoverTitle>
      <span class={css(styles.lawTitle, styles.popupLaw)}>
        {props.source.title}
      </span>
      <SourceExcerpt source={props.source} />
    </PopoverContent>
  </Popover>
);

const Parts = (props: { parts: AnswerPart[] }) => (
  <For each={props.parts}>
    {({ text, source }) =>
      source === undefined ? text : <SourceNumber text={text} source={source} />
    }
  </For>
);

const Sources = (props: { citations: ChatCitation[] }) => (
  <div class={css(styles.sources)}>
    <p class={css(styles.sourcesHead)}>Sumber</p>
    <ol class={css(styles.list, styles.sourceList)}>
      <For each={props.citations}>
        {(source, index) => (
          <li class={css(styles.source)}>
            <Collapsible>
              <CollapsibleTrigger
                class={css(styles.trigger, styles.inset, disclosure)}
              >
                <span class={css(styles.place)}>{index() + 1}</span>
                <span class={css(styles.name)}>
                  <SourceName source={source} />
                  <span class={css(styles.lawTitle)}>{source.title}</span>
                </span>
                <CaretDown
                  class={css(styles.chevron)}
                  width="14"
                  height="14"
                  aria-hidden="true"
                />
              </CollapsibleTrigger>
              <CollapsiblePanel>
                <div class={css(styles.excerpt)}>
                  <SourceExcerpt source={source} />
                </div>
              </CollapsiblePanel>
            </Collapsible>
          </li>
        )}
      </For>
    </ol>
  </div>
);

/** An answer of the law chat. Its source numbers open the pasal in place, and the sources below it unfold to the same text, so an answer can be checked without leaving the conversation. */
export const LawAnswer = (props: {
  answer: string;
  citations: ChatCitation[];
  children?: JSX.Element;
}) => (
  <div>
    <p class={css(styles.from)}>
      <Scales class={css(chat.icon)} aria-hidden="true" />
      Jawaban
    </p>
    <div class={css(styles.answer)}>
      <For each={answerBlocks(props.answer, props.citations)}>
        {(block) =>
          block.kind === "list" ? (
            <ul class={css(styles.list)}>
              <For each={block.items}>
                {({ mark, parts }) => (
                  <li class={css(styles.item)}>
                    <span class={css(styles.mark)}>{mark}</span>
                    <span>
                      <Parts parts={parts} />
                    </span>
                  </li>
                )}
              </For>
            </ul>
          ) : (
            <p
              class={css(
                styles.paragraph,
                block.kind === "heading" && styles.heading
              )}
            >
              <Parts parts={block.parts} />
            </p>
          )
        }
      </For>
    </div>
    {props.children}
    <Show when={props.citations.length > 0}>
      <Sources citations={props.citations} />
    </Show>
  </div>
);
