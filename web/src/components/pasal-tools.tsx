import * as stylex from "@stylexjs/stylex";
import { onSettled, useContext } from "solid-js";

import { CitationContext, pasalCitation } from "../lib/citation.ts";
import type { PasalNote } from "../server/records/law.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { foldHead } from "../styles/markers.stylex.ts";
import { color, font, size, space } from "../styles/tokens.stylex.ts";

const COPIED_MS = 1500;

const styles = stylex.create({
  tools: {
    columnGap: space.s3,
    display: "flex",
    fontFamily: font.ui,
    fontSize: size.sm,
    fontWeight: 400,
    insetBlockStart: 0,
    insetInlineEnd: 0,
    opacity: {
      default: 0,
      [stylex.when.ancestor(":hover", foldHead)]: 1,
      ":focus-within": 1,
    },
    position: "absolute",
  },
  tool: {
    font: "inherit",
    padding: 0,
    borderWidth: 0,
    textDecoration: "none",
    backgroundColor: "transparent",
    color: { default: color.textMuted, ":hover": color.accent },
    cursor: "pointer",
  },
});

const BLANK_LINES = /\n\s*\n/gu;
const LONE_NUMBER = /^(?<label>\(\w+\)|\w{1,4}\.)\n/gmu;

const pasalText = (from: Element) => {
  const parts = [...(from.closest("details")?.children ?? [])].filter(
    (part) =>
      part instanceof HTMLElement &&
      part.tagName !== "SUMMARY" &&
      part.dataset.note === undefined
  );

  const [first, last] = [parts.at(0), parts.at(-1)];
  const selection = getSelection();

  if (first === undefined || last === undefined || selection === null) {
    return "";
  }

  const range = document.createRange();
  range.setStartBefore(first);
  range.setEndAfter(last);
  selection.removeAllRanges();
  selection.addRange(range);
  const text = selection.toString();
  selection.removeAllRanges();

  return text
    .replaceAll(BLANK_LINES, "\n")
    .replaceAll(LONE_NUMBER, "$<label> ")
    .trim();
};

const COPY = "button[data-copy]";
const COPIED = "Tersalin";

const copiedText = (button: HTMLButtonElement) => {
  const citation = button.dataset.citation ?? "";

  return button.dataset.copy === "pasal"
    ? `${pasalText(button)}\n\n${citation}`
    : citation;
};

const showCopied = (button: HTMLButtonElement) => {
  const label = button.textContent;
  button.textContent = COPIED;
  setTimeout(() => {
    button.textContent = label;
  }, COPIED_MS);
};

const copyFrom = async (button: HTMLButtonElement) => {
  await navigator.clipboard.writeText(copiedText(button));
  showCopied(button);
};

const copyOnClick = (event: MouseEvent) => {
  const button =
    event.target instanceof Element ? event.target.closest(COPY) : null;

  if (button instanceof HTMLButtonElement) {
    event.preventDefault();
    void copyFrom(button);
  }
};

/** One click listener for every "Salin" and "Kutip" on the page, so they work in text served without hydration. */
export const usePasalCopy = () => {
  onSettled(() => {
    document.addEventListener("click", copyOnClick);

    return () => {
      document.removeEventListener("click", copyOnClick);
    };
  });
};

/**
 * Beside a pasal heading, shown on hover and focus: "Salin" copies the pasal with its citation,
 * "Kutip" the citation alone (`pasalCitation`), "#" links to it. `usePasalCopy` does the copying.
 */
export const PasalTools = (props: {
  num: string;
  target?: string;
  notes?: PasalNote[];
}) => {
  const source = useContext(CitationContext);

  const citation = () =>
    source === null
      ? `Pasal ${props.num}`
      : pasalCitation(
          props.num,
          source,
          (props.notes ?? []).map((note) => note.label)
        );

  return (
    <span class={css(styles.tools)}>
      <button
        type="button"
        class={css(styles.tool)}
        data-copy="pasal"
        data-citation={citation()}
      >
        Salin
      </button>
      <button
        type="button"
        class={css(styles.tool)}
        data-copy="citation"
        data-citation={citation()}
      >
        Kutip
      </button>
      {props.target !== undefined && (
        <a
          class={css(linkStyles.base, styles.tool)}
          href={`#${props.target}`}
          target="_self"
          aria-label={`Tautan ke Pasal ${props.num}`}
        >
          #
        </a>
      )}
    </span>
  );
};
