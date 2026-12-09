import * as stylex from "@stylexjs/stylex";
import { createMemo, NoHydration, Show } from "solid-js";

import { indexComparison } from "../lib/compare-index.ts";
import type { LawComparison } from "../lib/compare.ts";
import { useLawTextPreferences } from "../lib/law-text-preferences.ts";
import type { AknNode, ReaderText } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { reading } from "../styles/reading.ts";
import type { PasalNote } from "./article-notes.tsx";
import { DocumentNodes } from "./document-nodes.tsx";
import { LawBody } from "./law-body.tsx";
import { useFolds } from "./law-fold.tsx";

const styles = stylex.create({
  served: {
    display: "contents",
  },
});

/** The body of one pasal as the reader shows it, without the heading or the fold. */
export const PasalText = (props: { node: AknNode }) => (
  <DocumentNodes nodes={props.node.children} />
);

/** A law's text. Without a comparison it is served as plain HTML that does not hydrate. */
export const LawText = (props: {
  text: ReaderText;
  notes?: Record<string, PasalNote[]>;
  comparison?: LawComparison;
}) => {
  useFolds();

  let law: HTMLElement | undefined;

  const compareIndex = createMemo(
    () => props.comparison && indexComparison(props.comparison)
  );

  const plain = () => (compareIndex() === undefined ? props.text : undefined);

  // WARNING: the plain text sits under NoHydration, so only an effect out here can change its parts.
  useLawTextPreferences(
    () => law,
    () => ({ text: props.text, comparison: compareIndex() })
  );

  return (
    <article
      class={css(
        reading.law,
        props.comparison === undefined && lawText.measure
      )}
      data-law
      ref={(element: HTMLElement) => {
        law = element;
      }}
    >
      <Show
        when={plain()}
        keyed
        fallback={
          <LawBody
            text={props.text}
            notes={props.notes}
            comparison={compareIndex()}
          />
        }
      >
        {(text) => (
          <div class={css(styles.served)}>
            <NoHydration>
              <LawBody text={text} notes={props.notes} />
            </NoHydration>
          </div>
        )}
      </Show>
    </article>
  );
};
