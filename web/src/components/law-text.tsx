import type { Component } from "solid-js";
import { createEffect, NoHydration, Show } from "solid-js";

import type { Citation } from "../lib/citation.ts";
import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { reading } from "../styles/reading.ts";
import { DocumentNodes } from "./document-nodes.tsx";
import { useFolds } from "./law-fold.tsx";
import { CitationCopy } from "./pasal-copy.tsx";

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

/** A law's text as the markup of `served`, a server component; `cite` is what its "Salin" buttons copy. */
export const LawText = (props: { served: Component; cite: Citation }) => {
  useFolds({ scheduleOn: () => [props.served] });

  let law: HTMLElement | undefined;

  // WARNING: the text is server markup, so only an effect out here can reset part folds.
  createEffect(
    () => props.served,
    () => {
      for (const element of law?.querySelectorAll<HTMLDetailsElement>(
        "details[data-part]"
      ) ?? []) {
        element.open = element.dataset.part !== "pembukaan";
      }
    }
  );

  return (
    <>
      <article
        class={css(reading.law, lawText.measure)}
        data-law
        ref={(element: HTMLElement) => {
          law = element;
        }}
      >
        <Show when={props.served} keyed>
          {(Served) => <Served />}
        </Show>
      </article>
      <CitationCopy cite={props.cite} />
    </>
  );
};
