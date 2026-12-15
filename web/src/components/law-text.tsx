import * as stylex from "@stylexjs/stylex";
import type { Component } from "solid-js";
import { createEffect, createMemo, NoHydration, Show } from "solid-js";

import { indexComparison } from "../lib/compare-index.ts";
import type { LawComparison } from "../lib/compare.ts";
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

/** A Lampiran's text, on its own page: printed lines, and the structure of a regulation it holds. */
export const LampiranText = (props: { nodes: readonly AknNode[] }) => (
  <article class={css(reading.law, lawText.measure)} data-law>
    <NoHydration>
      <DocumentNodes nodes={props.nodes} top />
    </NoHydration>
  </article>
);

/** The body of one pasal as the reader shows it, without the heading or the fold. */
export const PasalText = (props: { node: AknNode }) => (
  <DocumentNodes nodes={props.node.children} />
);

/**
 * A law's text. With `served` (a server component) and no comparison it is that component's
 * markup; else it renders `text`, as plain HTML that does not hydrate when nothing is compared.
 */
export const LawText = (props: {
  text?: ReaderText;
  notes?: Record<string, PasalNote[]>;
  comparison?: LawComparison;
  onlyChanged?: boolean;
  served?: Component;
}) => {
  const compareIndex = createMemo(
    () => props.comparison && indexComparison(props.comparison)
  );

  useFolds({
    scheduleOn: () => [compareIndex(), props.text, props.served],
    resetOn: () => props.onlyChanged,
  });

  let law: HTMLElement | undefined;

  // WARNING: the plain text is server markup or under NoHydration, so only an effect out here can reset part folds.
  createEffect(
    () => [compareIndex(), props.text, props.served],
    () => {
      for (const element of law?.querySelectorAll<HTMLDetailsElement>(
        "details[data-part]"
      ) ?? []) {
        element.open = element.dataset.part !== "pembukaan";
      }
    }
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
        when={compareIndex() === undefined}
        fallback={
          <Show when={props.text}>
            {(text) => (
              <LawBody
                text={text()}
                notes={props.notes}
                comparison={compareIndex()}
              />
            )}
          </Show>
        }
      >
        <Show
          when={props.served}
          keyed
          fallback={
            <Show when={props.text} keyed>
              {(text) => (
                <div class={css(styles.served)}>
                  <NoHydration>
                    <LawBody text={text} notes={props.notes} />
                  </NoHydration>
                </div>
              )}
            </Show>
          }
        >
          {(Served) => <Served />}
        </Show>
      </Show>
    </article>
  );
};
