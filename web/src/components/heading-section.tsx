import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";

import { isPresent } from "../lib/text.ts";
import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { Fold, FoldChevron } from "./law-fold.tsx";

const CLOSED = ":not([open])";

// WARNING: a top-level fold holds its heading's margin inside its box, so pulling it up with a negative margin covers the closed heading above it and takes its clicks.
const styles = stylex.create({
  topChapterFold: {
    marginBlockEnd: {
      [CLOSED]: 0,
      default: space.s7,
    },
  },
  afterChapter: { marginBlockStart: 0 },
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
  /** The node before it is a BAB too, whose fold keeps the space between the two. */
  afterChapter?: boolean;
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
        props.node.tag === "chapter" && props.top
          ? css(styles.topChapterFold)
          : undefined
      }
      head={
        <h2
          class={css(
            lawText.chapter,
            headingStyle(props.node.tag),
            props.node.tag === "chapter" ? styles.hitChapter : styles.hitPart,
            props.first && props.top && styles.firstChapter,
            props.afterChapter === true && props.top && styles.afterChapter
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
