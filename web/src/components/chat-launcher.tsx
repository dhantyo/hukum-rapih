import { useLocation } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@ui-sdk/solid/popover";
import { createEffect, createSignal, Show, useContext } from "solid-js";
import ArrowsOut from "~icons/ph/arrows-out-simple";
import ChatCircleText from "~icons/ph/chat-circle-text";
import NotePencil from "~icons/ph/note-pencil";
import X from "~icons/ph/x";

import { useHydrated } from "../lib/after-hydration.ts";
import { LawChatContext } from "../lib/law-chat.ts";
import { slashed } from "../lib/paths.ts";
import { Router } from "../router.tsx";
import { chat as look } from "../styles/chat.ts";
import { css } from "../styles/css.ts";
import { motion } from "../styles/motion.stylex.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { LawChat } from "./law-chat.tsx";

const LABEL = "Tanya Hukum";
const ICON = "1.75rem";

const fade = stylex.keyframes({ from: { opacity: 0 }, to: { opacity: 1 } });

const styles = stylex.create({
  trigger: {
    padding: 0,
    borderRadius: size.chatPill,
    backgroundColor: color.text,
    blockSize: size.launcher,
    boxShadow: `0 0.25rem 1.25rem ${color.shadow}`,
    color: color.background,
    inlineSize: size.launcher,
    insetBlockEnd: space.s5,
    insetInlineEnd: space.s4,
    justifyContent: "center",
    opacity: { default: 1, ":hover": 0.85 },
    position: "fixed",
    zIndex: 10,
  },
  icon: { blockSize: ICON, flexShrink: 0, inlineSize: ICON },
  panel: {
    borderColor: color.line,
    borderRadius: size.chatBubble,
    borderStyle: "solid",
    borderWidth: 1,
    paddingInline: space.s4,
    animationDuration: motion.collapseDuration,
    animationName: { default: fade, [motion.reduced]: "none" },
    backgroundColor: color.surface,
    blockSize: "min(42rem, var(--available-height))",
    boxShadow: `0 1rem 3rem ${color.shadow}`,
    boxSizing: "border-box",
    color: color.text,
    display: "flex",
    flexDirection: "column",
    inlineSize: "min(27rem, calc(100vw - 2rem))",
    paddingBlockStart: space.s2,
  },
  head: {
    marginInline: `calc(-1 * ${space.s4})`,
    alignItems: "center",
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    display: "flex",
    paddingBlockEnd: space.s2,
    paddingInlineEnd: space.s2,
    paddingInlineStart: space.s4,
  },
  title: { margin: 0, flexGrow: 1, fontSize: size.base },
});

const Launcher = () => {
  const chat = useContext(LawChatContext);
  const location = useLocation();
  const [open, setOpen] = createSignal(false);

  createEffect(
    () => `${location.pathname}${location.hash}`,
    () => {
      setOpen(false);
    },
    { defer: true }
  );

  return (
    <Popover
      open={open()}
      onOpenChange={(next) => {
        setOpen(next);
      }}
    >
      <PopoverTrigger
        class={css(look.pressable, styles.trigger, look.focus)}
        aria-label={LABEL}
        title={LABEL}
      >
        <ChatCircleText class={css(styles.icon)} aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        class={css(styles.panel)}
        side="top"
        align="end"
        sideOffset={8}
        collisionPadding={16}
        initialFocus="textarea"
      >
        <div class={css(styles.head)}>
          <PopoverTitle class={css(styles.title)}>{LABEL}</PopoverTitle>
          <Show when={chat.messages().length > 0 && !chat.pending()}>
            <button
              type="button"
              class={css(
                look.pressable,
                look.quiet,
                look.quietIcon,
                look.focus
              )}
              aria-label="Mulai baru"
              title="Mulai baru"
              onClick={chat.clear}
            >
              <NotePencil class={css(look.icon)} aria-hidden="true" />
            </button>
          </Show>
          <a
            class={css(look.pressable, look.quiet, look.quietIcon, look.focus)}
            href={slashed(Router.paths.tanya)}
            aria-label="Buka satu halaman penuh"
            title="Buka satu halaman penuh"
          >
            <ArrowsOut class={css(look.icon)} aria-hidden="true" />
          </a>
          <PopoverClose
            class={css(look.pressable, look.quiet, look.quietIcon, look.focus)}
            aria-label="Tutup"
          >
            <X class={css(look.icon)} aria-hidden="true" />
          </PopoverClose>
        </div>
        <LawChat layout="panel" />
      </PopoverContent>
    </Popover>
  );
};

/** The floating chat symbol; a press opens the conversation over the page, and following a source closes it so the law can be read. It is on every page but `/tanya/`, which is the conversation itself, and renders nothing until the page has hydrated. */
export const ChatLauncher = () => {
  const location = useLocation();
  const ready = useHydrated();

  return (
    <Show
      when={
        ready() && slashed(location.pathname) !== slashed(Router.paths.tanya)
      }
    >
      <Launcher />
    </Show>
  );
};
