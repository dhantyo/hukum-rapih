import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";

import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { foldEnd } from "../styles/fold-end.ts";
import { lawText } from "../styles/law-text.ts";
import { media, size, space } from "../styles/tokens.stylex.ts";
import { FoldPreview } from "./article-section.tsx";
import { Fold, FoldChevron } from "./law-fold.tsx";

/** The Akoma Ntoso elements of the Pembukaan's parts, each headed by its printed head. */
export const PREAMBLE_PARTS = new Set(["recitals", "citations", "formula"]);

const styles = stylex.create({
  pointHead: {
    margin: 0,
    fontSize: "inherit",
    fontWeight: 600,
    marginBlockEnd: space.s1,
  },
  pointBody: {
    paddingInlineStart: {
      default: size.hang,
      [media.phone]: size.hangSm,
    },
  },
});

/**
 * A part of the Pembukaan ("Menimbang", "Mengingat", "MEMUTUSKAN"): a fold headed by its head as
 * printed, like a pasal of the Batang tubuh, its text under it (decision 0072).
 */
export const PreamblePart = (props: {
  node: AknNode;
  id?: string;
  children: JSX.Element;
}) => (
  <Fold
    id={props.id}
    class={css(foldEnd.article)}
    head={
      <>
        <h3 class={css(lawText.articleHeading)}>
          <FoldChevron />
          {props.node.heading}
        </h3>
        <FoldPreview node={props.node} />
      </>
    }
  >
    {props.children}
  </Fold>
);

/** A decision under MEMUTUSKAN ("Menetapkan", "Mencabut"): a point headed by its verb as printed,
 * its text under it. */
export const DecisionPoint = (props: {
  node: AknNode;
  children: JSX.Element;
}) => (
  <div>
    <h4 class={css(styles.pointHead)}>{props.node.heading}</h4>
    <div class={css(styles.pointBody)}>{props.children}</div>
  </div>
);
