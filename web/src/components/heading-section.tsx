import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";

import { isPresent } from "../lib/text.ts";
import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { Fold, FoldChevron } from "./law-fold.tsx";

const CLOSED = ":not([open])";

const styles = stylex.create({
  chapterFold: {
    marginBlockEnd: {
      [CLOSED]: `calc(${space.s4} - ${space.s7})`,
      default: 0,
    },
  },
  topChapterFold: {
    marginBlockEnd: {
      [CLOSED]: `calc(-1 * ${space.s7})`,
      default: 0,
    },
  },
  hitChapter: {
    paddingBlockEnd: space.s1,
    paddingBlockStart: space.s4,
  },
  hitPart: { paddingBlock: space.s1 },
  firstChapter: {
    borderBlockStartStyle: "none",
    marginBlockStart: space.s5,
  },
  subpart: {
    color: color.textMuted,
    fontSize: {
      default: size.md,
      [media.phone]: size.base,
    },
  },
  headingNumber: {
    color: color.textMuted,
    fontWeight: 400,
    marginInlineEnd: space.s2,
  },
});

const headingStyle = (tag: string) => {
  if (tag === "part") {
    return lawText.part;
  }

  return tag === "subpart" ? styles.subpart : undefined;
};

/** A BAB, Bagian or Paragraf of the body, or a part of the Penjelasan: a fold under its numbered heading. */
export const HeadingSection = (props: {
  node: AknNode;
  /** The word before the number ("BAB"); none for a Penjelasan part, numbered "I" alone. */
  label?: string;
  id?: string;
  first: boolean;
  top: boolean;
  children: JSX.Element;
}) => {
  const number = () =>
    isPresent(props.node.num)
      ? `${props.label ?? ""} ${props.node.num}`.trim()
      : undefined;

  const heading = () => props.node.heading;

  return (
    <Fold
      id={props.id}
      top={props.top}
      class={
        props.node.tag === "chapter"
          ? css(styles.chapterFold, props.top && styles.topChapterFold)
          : undefined
      }
      head={
        <h2
          class={css(
            lawText.chapter,
            headingStyle(props.node.tag),
            props.node.tag === "chapter" ? styles.hitChapter : styles.hitPart,
            props.first && props.top && styles.firstChapter
          )}
        >
          <FoldChevron />
          <span class={css(styles.headingNumber)}>{number()}</span>
          {isPresent(heading()) && (
            <>
              {" "}
              <span class={css(lawText.headingSub)}>{heading()}</span>
            </>
          )}
        </h2>
      }
    >
      {props.children}
    </Fold>
  );
};
