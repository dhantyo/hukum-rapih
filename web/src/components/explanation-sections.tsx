import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { Show } from "solid-js";

import { cukupJelas, modernHeading, pasalKey } from "../lib/display.ts";
import { isPresent } from "../lib/text.ts";
import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { linkClass } from "../styles/link.ts";
import { color, font, size, space } from "../styles/tokens.stylex.ts";
import { ReadingLabel } from "./reading-label.tsx";

const ASLI = ':is([data-format="asli"])';
const PER_PASAL = ':is([data-penjelasan="pasal"])';
const NO_PENJELASAN = ':is([data-penjelasan="sembunyi"])';
const NO_CUKUP_JELAS = ':is([data-cj="hide"])';

const styles = stylex.create({
  penjelasanTitle: {
    display: {
      default: null,
      [stylex.when.ancestor(ASLI)]: "none",
    },
  },
  pdp: {
    display: {
      default: null,
      [stylex.when.ancestor(PER_PASAL)]: "none",
    },
  },
  pjLabel: {
    display: {
      default: "none",
      [stylex.when.ancestor(PER_PASAL)]: "inline",
    },
  },
  pjPasal: {
    display: {
      default: null,
      [stylex.when.ancestor(PER_PASAL)]: "none",
    },
  },
  pjEntry: {
    borderInlineStartColor: {
      default: null,
      [stylex.when.ancestor(PER_PASAL)]: color.line,
    },
    borderInlineStartStyle: {
      default: null,
      [stylex.when.ancestor(PER_PASAL)]: "solid",
    },
    borderInlineStartWidth: {
      default: 0,
      [stylex.when.ancestor(PER_PASAL)]: 2,
    },
    display: {
      default: null,
      [stylex.when.ancestor(NO_PENJELASAN)]: "none",
    },
    fontFamily: {
      default: null,
      [stylex.when.ancestor(PER_PASAL)]: font.ui,
    },
    fontSize: {
      default: null,
      [stylex.when.ancestor(PER_PASAL)]: size.sm,
    },
    paddingInlineStart: {
      default: 0,
      [stylex.when.ancestor(PER_PASAL)]: space.s4,
    },
  },
  cukupJelas: {
    display: {
      default: null,
      [stylex.when.ancestor(NO_CUKUP_JELAS)]: "none",
    },
  },
});

const PASAL_DEMI_PASAL = /pasal\s+demi\s+pasal/iu;
const PENJELASAN_TITLE = /^penjelasan$/iu;

/** A heading of the Penjelasan, which does not fold; the "Penjelasan" title itself shows only in the Asli format. */
export const ExplanationHeading = (props: {
  node: AknNode;
  label: string;
  id?: string;
  children: JSX.Element;
}) => {
  const heading = () => props.node.heading ?? "";

  const isTitle = () =>
    props.node.tag === "part" &&
    !isPresent(props.node.num) &&
    PENJELASAN_TITLE.test(heading());

  const isPdp = () =>
    props.node.tag === "part" && PASAL_DEMI_PASAL.test(heading());

  const number = () =>
    props.node.tag === "part"
      ? props.node.num
      : `${props.label} ${props.node.num ?? ""}`.trim();

  return (
    <section
      id={props.id}
      class={css(isPdp() && styles.pdp, isTitle() && styles.penjelasanTitle)}
    >
      <Show when={!isTitle()}>
        <h2 class={css(lawText.chapter, lawText.part)}>
          {number()}
          {isPresent(heading()) && (
            <>
              {" "}
              <span class={css(lawText.headingSub)}>
                <ReadingLabel
                  original={heading()}
                  modern={modernHeading(heading())}
                />
              </span>
            </>
          )}
        </h2>
      </Show>
      {props.children}
    </section>
  );
};

/** The Penjelasan of one pasal, which the reader can move under that pasal. */
export const ExplanationEntry = (props: {
  node: AknNode;
  id?: string;
  children: JSX.Element;
}) => {
  const key = () =>
    isPresent(props.node.num) ? pasalKey(props.node.num) : undefined;

  const label = () => `Pasal ${props.node.num ?? ""}`.trim();

  return (
    <section
      id={props.id}
      data-pj-for={key()}
      class={css(styles.pjEntry, cukupJelas(props.node) && styles.cukupJelas)}
    >
      <h3
        id={isPresent(props.id) ? `${props.id}-h` : undefined}
        class={css(lawText.articleHeading)}
      >
        <span class={css(styles.pjPasal)}>
          {isPresent(key()) ? (
            <a class={linkClass} href={`#pasal-${key()}`} target="_self">
              {label()}
            </a>
          ) : (
            label()
          )}
        </span>
        <span class={css(styles.pjLabel)}>Penjelasan</span>
      </h3>
      {props.children}
    </section>
  );
};
