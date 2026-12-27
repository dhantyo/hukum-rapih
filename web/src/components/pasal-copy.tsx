import * as stylex from "@stylexjs/stylex";
import { createSignal, onSettled } from "solid-js";

import { pasalCitation } from "../lib/citation.ts";
import type { Citation } from "../lib/citation.ts";
import { css } from "../styles/css.ts";
import { color, font, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

const LABEL = "Salin";
const SHOWN_FOR = 2000;
const COPIED = ":is([data-copied])";
const ICON = "1rem";

const COPY_ICON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'%3E%3Cpath d='M216 32H88a8 8 0 0 0-8 8v40H40a8 8 0 0 0-8 8v128a8 8 0 0 0 8 8h128a8 8 0 0 0 8-8v-40h40a8 8 0 0 0 8-8V40a8 8 0 0 0-8-8m-56 176H48V96h112Zm48-48h-32V88a8 8 0 0 0-8-8H96V48h112Z'/%3E%3C/svg%3E")`;
const CHECK_ICON = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'%3E%3Cpath d='m229.66 77.66l-128 128a8 8 0 0 1-11.32 0l-56-56a8 8 0 0 1 11.32-11.32L96 188.69L218.34 66.34a8 8 0 0 1 11.32 11.32'/%3E%3C/svg%3E")`;

const styles = stylex.create({
  button: {
    padding: 0,
    borderStyle: "none",
    gap: space.s1,
    paddingInline: space.s2,
    textDecoration: { default: "none", ":hover": "underline" },
    alignItems: "center",
    backgroundColor: "transparent",
    blockSize: size.tap,
    color: { default: color.textMuted, ":hover": color.text },
    cursor: "pointer",
    display: "inline-flex",
    fontFamily: font.ui,
    fontSize: size.sm,
    insetBlockStart: `calc(-1 * ${space.s2})`,
    insetInlineEnd: space.s5,
    justifyContent: "flex-end",
    minInlineSize: size.tap,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": -4 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    position: "absolute",
    userSelect: "none",
    zIndex: 1,
    "::before": {
      backgroundColor: "currentColor",
      blockSize: ICON,
      content: '""',
      flexShrink: 0,
      inlineSize: ICON,
      maskImage: { [COPIED]: CHECK_ICON, default: COPY_ICON },
      maskRepeat: "no-repeat",
      maskSize: "contain",
    },
  },
});

/** The "Salin" button at the end of a pasal's heading line. Its icon is a mask in the stylesheet, so a long law does not carry one per pasal. It is server markup with no handler; `CitationCopy` listens for it. */
export const PasalCopyButton = (props: { num: string; anchor: string }) => (
  <button
    type="button"
    class={css(styles.button)}
    aria-label={`${LABEL} kutipan Pasal ${props.num}`}
    data-copy={props.anchor}
    data-copy-num={props.num}
  >
    {LABEL}
  </button>
);

const copy = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);

    return true;
  } catch {
    return false;
  }
};

/** One listener for every "Salin" button of the text, which copies the pasal's citation and link, and says so to a screen reader. */
export const CitationCopy = (props: { cite: Citation }) => {
  const [message, setMessage] = createSignal("");

  onSettled(() => {
    let undo: (() => void) | undefined;

    const report = (
      button: HTMLButtonElement,
      title: string,
      copied: boolean
    ) => {
      undo?.();
      button.toggleAttribute("data-copied", copied);
      button.textContent = copied ? "Tersalin" : "Gagal menyalin";
      setMessage(copied ? `${title} tersalin` : `${title} gagal disalin`);

      const timer = setTimeout(() => undo?.(), SHOWN_FOR);

      undo = () => {
        clearTimeout(timer);
        undo = undefined;
        delete button.dataset.copied;
        button.textContent = LABEL;
        setMessage("");
      };
    };

    const copyFrom = async (button: HTMLButtonElement) => {
      const { copy: anchor = "", copyNum: num = "" } = button.dataset;

      const { title, link } = pasalCitation(
        { num, anchor },
        props.cite,
        location.origin
      );

      report(button, title, await copy(`${title}\n${link}`));
    };

    const copyPasal = (event: MouseEvent) => {
      const button =
        event.target instanceof Element
          ? event.target.closest<HTMLButtonElement>("button[data-copy]")
          : null;

      if (button !== null) {
        void copyFrom(button);
      }
    };

    document.addEventListener("click", copyPasal);

    return () => {
      document.removeEventListener("click", copyPasal);
      undo?.();
    };
  });

  return <output class={css(accessibility.visuallyHidden)}>{message()}</output>;
};
