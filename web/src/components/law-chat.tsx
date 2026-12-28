import * as stylex from "@stylexjs/stylex";
import { createEffect, For, Show, useContext } from "solid-js";

import { LawChatContext } from "../lib/law-chat.ts";
import type { ChatMessage } from "../lib/law-chat.ts";
import { chat as look } from "../styles/chat.ts";
import { css } from "../styles/css.ts";
import { motion } from "../styles/motion.stylex.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";
import { AskedBack } from "./asked-back.tsx";
import { ChatComposer } from "./chat-composer.tsx";
import { CopyAnswer } from "./copy-answer.tsx";
import { ExampleQuestions } from "./example-questions.tsx";
import {
  HelpLinkList,
  LawFirmsHelpLink,
  LegalAidHelpLink,
} from "./help-links.tsx";
import { LawAnswer } from "./law-answer.tsx";
import { LegalHelpCard } from "./legal-help-card.tsx";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

const PANEL_GAP = 12;

const dots = stylex.keyframes({
  "0%, 60%, 100%": { opacity: 0.25 },
  "30%": { opacity: 1 },
});

const styles = stylex.create({
  root: {
    backgroundColor: "inherit",
    display: "flex",
    flexDirection: "column",
    flexGrow: 1,
    minBlockSize: 0,
  },
  log: {
    gap: space.s5,
    display: "flex",
    flexDirection: "column",
    flexGrow: 1,
    minBlockSize: 0,
    overflowWrap: "anywhere",
    paddingBlockEnd: space.s4,
    position: "relative",
  },
  scrolling: { paddingBlockStart: space.s3, overflowY: "auto" },
  intro: { margin: 0, color: color.textMuted },
  question: {
    margin: 0,
    borderRadius: size.chatBubble,
    paddingBlock: space.s2,
    paddingInline: space.s4,
    alignSelf: "end",
    backgroundColor: color.backgroundSubtle,
    maxInlineSize: "85%",
    scrollMarginBlockStart: `calc(${size.header} + ${space.s4})`,
    whiteSpace: "pre-wrap",
  },
  waiting: {
    margin: 0,
    alignItems: "center",
    color: color.textMuted,
    display: "flex",
  },
  dots: {
    gap: space.s1,
    display: "inline-flex",
    marginInlineStart: space.s2,
  },
  dot: {
    borderRadius: size.chatPill,
    animationDelay: {
      default: "0s",
      ":nth-child(2)": "0.2s",
      ":nth-child(3)": "0.4s",
    },
    animationDuration: "1.2s",
    animationIterationCount: "infinite",
    animationName: { default: dots, [motion.reduced]: "none" },
    backgroundColor: color.text,
    blockSize: "0.375rem",
    inlineSize: "0.375rem",
  },
  composer: {
    backgroundColor: "inherit",
    insetBlockEnd: 0,
    paddingBlockEnd: space.s3,
    position: "sticky",
    zIndex: 5,
  },
  below: { gap: space.s5, display: "grid", marginBlockStart: space.s5 },
  helpHeading: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.sm,
    fontWeight: 500,
    marginBlockEnd: space.s2,
  },
});

type Layout = "page" | "panel";

const showLastQuestion = (
  log: HTMLElement,
  layout: Layout,
  behavior: ScrollBehavior
) => {
  const asked = [...log.querySelectorAll<HTMLElement>("[data-question]")];
  const last = asked.at(-1);

  if (layout === "panel") {
    log.scrollTo({ top: (last?.offsetTop ?? 0) - PANEL_GAP, behavior });
  } else if (asked.length > 1) {
    last?.scrollIntoView({ block: "start", behavior });
  } else {
    scrollTo({ top: 0, behavior });
  }
};

const Waiting = () => (
  <p class={css(styles.waiting, look.enter)}>
    Mencari pasal yang relevan
    <span class={css(styles.dots)} aria-hidden="true">
      <span class={css(styles.dot)} />
      <span class={css(styles.dot)} />
      <span class={css(styles.dot)} />
    </span>
  </p>
);

const HelpChoices = () => (
  <div>
    <p class={css(styles.helpHeading)}>Hubungi orang yang bisa membantu</p>
    <HelpLinkList
      legalAid={<LegalAidHelpLink />}
      lawFirms={<LawFirmsHelpLink />}
    />
  </div>
);

const Message = (props: {
  message: ChatMessage;
  newest: boolean;
  onAsk: (question: string) => void;
}) => (
  <Show
    when={props.message.role === "assistant"}
    fallback={
      <p class={css(styles.question, look.enter)} data-question="">
        <span class={css(accessibility.visuallyHidden)}>Anda: </span>
        {props.message.content}
      </p>
    }
  >
    <div class={css(look.enter)}>
      <LawAnswer
        answer={props.message.content}
        citations={props.message.citations}
      >
        <Show when={props.newest && props.message.followUp}>
          {(followUp) => (
            <AskedBack followUp={followUp()} onAsk={props.onAsk} />
          )}
        </Show>
      </LawAnswer>
      <CopyAnswer message={props.message} />
      <Show when={props.newest && props.message.followUp === undefined}>
        <LegalHelpCard topic={props.message.topic} />
      </Show>
    </div>
  </Show>
);

/** The conversation and its form. In the floating chat it scrolls in its own box, with the ways to a lawyer above the examples, because a phone shows only the top of it. On `/tanya/` it scrolls with the page, and before the first question the examples and the ways to a lawyer stand under the form. */
export const LawChat = (props: { layout: Layout }) => {
  const chat = useContext(LawChatContext);
  let log!: HTMLDivElement;

  const ask = (question: string) => {
    void chat.ask(question);
  };

  const started = () => chat.messages().length > 0;

  createEffect(
    () => chat.messages().length,
    (_count, previous) => {
      if (previous !== undefined) {
        const still = matchMedia(REDUCED_MOTION_QUERY).matches;

        showLastQuestion(log, props.layout, still ? "instant" : "smooth");
      } else if (props.layout === "panel") {
        showLastQuestion(log, props.layout, "instant");
      }
    }
  );

  return (
    <div class={css(styles.root)}>
      <div
        ref={log}
        class={css(
          (started() || props.layout === "panel") && styles.log,
          props.layout === "panel" && styles.scrolling
        )}
        role="log"
        aria-label="Percakapan"
      >
        <Show
          when={started()}
          fallback={
            <Show when={props.layout === "panel"}>
              <p class={css(styles.intro)}>
                Ceritakan kasus Anda atau sebutkan peraturannya. Jawaban
                disertai pasal sumbernya.
              </p>
              <HelpChoices />
              <ExampleQuestions onAsk={ask} />
            </Show>
          }
        >
          <For each={chat.messages()}>
            {(message, index) => (
              <Message
                message={message}
                newest={index() === chat.messages().length - 1}
                onAsk={ask}
              />
            )}
          </For>
          <Show when={chat.pending()}>
            <Waiting />
          </Show>
        </Show>
      </div>
      <div class={css(styles.composer)}>
        <ChatComposer />
      </div>
      <Show when={props.layout === "page" && !started()}>
        <div class={css(styles.below)}>
          <ExampleQuestions onAsk={ask} />
          <HelpChoices />
        </div>
      </Show>
    </div>
  );
};
