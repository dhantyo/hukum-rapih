import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";

import { modernHeading } from "../lib/display.ts";
import { isPresent } from "../lib/text.ts";
import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { Fold, FoldChevron } from "./law-fold.tsx";
import { ReadingLabel } from "./reading-label.tsx";

const ASLI = ':is([data-format="asli"])';

const styles = stylex.create({
  hitChapter: {
    paddingBlockEnd: space.s1,
    paddingBlockStart: {
      default: `calc(${space.s4} + ${space.s1})`,
      [stylex.when.ancestor(ASLI)]: space.s1,
    },
  },
  hitPart: { paddingBlock: space.s1 },
  firstChapter: {
    borderBlockStartStyle: "none",
    marginBlockStart: {
      default: space.s5,
      [stylex.when.ancestor(ASLI)]: space.s7,
    },
  },
  subpart: {
    color: {
      default: color.textMuted,
      [stylex.when.ancestor(ASLI)]: "inherit",
    },
    fontSize: {
      default: size.md,
      [media.phone]: size.base,
      [stylex.when.ancestor(ASLI)]: "1em",
    },
  },
  headingNumber: {
    color: {
      default: color.textMuted,
      [stylex.when.ancestor(ASLI)]: null,
    },
    fontWeight: {
      default: 400,
      [stylex.when.ancestor(ASLI)]: 600,
    },
    marginInlineEnd: {
      default: space.s2,
      [stylex.when.ancestor(ASLI)]: 0,
    },
  },
});

const headingStyle = (tag: string) => {
  if (tag === "part") {
    return lawText.part;
  }

  return tag === "subpart" ? styles.subpart : undefined;
};

/** A BAB, Bagian or Paragraf of the body: a fold under its numbered heading. */
export const HeadingSection = (props: {
  node: AknNode;
  label: string;
  id?: string;
  first: boolean;
  top: boolean;
  children: JSX.Element;
}) => {
  const numbered = (label: string) =>
    isPresent(props.node.num) ? `${label} ${props.node.num}` : undefined;

  const original = () => numbered(props.label);
  const modern = () => numbered(props.label === "BAB" ? "Bab" : props.label);
  const heading = () => props.node.heading;

  return (
    <Fold
      id={props.id}
      top={props.top}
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
          <span class={css(styles.headingNumber)}>
            <ReadingLabel original={original() ?? ""} modern={modern() ?? ""} />
          </span>
          {isPresent(heading()) && (
            <>
              {" "}
              <span class={css(lawText.headingSub)}>
                <ReadingLabel
                  original={heading() ?? ""}
                  modern={modernHeading(heading() ?? "")}
                />
              </span>
            </>
          )}
        </h2>
      }
    >
      {props.children}
    </Fold>
  );
};
