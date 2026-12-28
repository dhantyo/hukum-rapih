import type { Component } from "solid-js";
import { createEffect, NoHydration, Show } from "solid-js";

import type { Citation } from "../lib/citation.ts";
import type { AknNode } from "../server/records/reader-text.ts";
import { css } from "../styles/css.ts";
import { lawText } from "../styles/law-text.ts";
import { reading } from "../styles/reading.ts";
import { DocumentNodes } from "./document-nodes.tsx";
import { landOnHash, useFolds } from "./law-fold.tsx";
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

const showOnly = (law: HTMLElement, chapter: string | undefined) => {
  const body = law.querySelector("[data-part=batang]");

  const parts = [...(body?.parentElement?.children ?? [])].flatMap((part) =>
    part === body ? [...part.children] : [part]
  );

  const starts = parts.filter(
    (part) => part instanceof HTMLElement && part.dataset.chapter !== undefined
  );

  let open = starts.at(0)?.id;

  for (const part of parts) {
    if (starts.includes(part)) {
      open = part.id;
    }

    part.toggleAttribute("hidden", chapter !== undefined && open !== chapter);
  }
};

// WARNING: a client navigation draws the served text again after this runs, which takes the `hidden` off its parts.
const keepOnly = (law: HTMLElement, chapter: string | undefined) => {
  showOnly(law, chapter);

  const wait = chapter === undefined ? undefined : landOnHash(location.hash);

  const redrawn = new MutationObserver(() => {
    showOnly(law, chapter);
  });

  redrawn.observe(law, {
    attributeFilter: ["hidden"],
    childList: true,
    subtree: true,
  });

  return () => {
    wait?.();
    redrawn.disconnect();
  };
};

/**
 * A law's text as the markup of `served`, a server component. `cite` is what its "Salin" buttons
 * copy. With `chapter` only that BAB is shown; what stands before the first BAB goes with the first,
 * and what follows the last with the last, so a reader who steps through them misses nothing.
 */
export const LawText = (props: {
  served: Component;
  cite: Citation;
  chapter?: string;
}) => {
  let law: HTMLElement | undefined;

  createEffect(
    () => ({ chapter: props.chapter, served: props.served }),
    ({ chapter }) => (law === undefined ? undefined : keepOnly(law, chapter))
  );

  useFolds({ scheduleOn: () => [props.served] });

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
