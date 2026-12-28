import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";
import ArrowSquareOut from "~icons/ph/arrow-square-out";
import DownloadSimple from "~icons/ph/download-simple";

import type { Fact, SourceLink } from "../lib/document-view.ts";
import { isPresent } from "../lib/text.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { Names } from "./status-row.tsx";

const styles = stylex.create({
  facts: {
    margin: 0,
    gap: `${space.s1} ${space.s5}`,
    display: "flex",
    flexWrap: "wrap",
    fontSize: size.sm,
    marginBlockStart: space.s1,
  },
  fact: { overflowWrap: "anywhere" },
  term: { color: color.textMuted, display: "inline" },
  definition: { margin: 0, display: "inline" },
  sources: {
    padding: 0,
    gap: space.s2,
    listStyle: "none",
    marginBlock: `${space.s4} 0`,
    display: "flex",
    flexWrap: "wrap",
  },
  source: { gap: space.s2 },
});

const isKnown = (fact: Fact) =>
  isPresent(fact.value) || (fact.links ?? []).length > 0;

/** What is known of a document, under its status: short facts beside each other, each its label and its value. */
export const FactList = (props: { facts: Fact[] }) => (
  <dl class={css(styles.facts)}>
    <For each={props.facts.filter(isKnown)} keyed={false}>
      {(fact) => (
        <div class={css(styles.fact)}>
          <dt class={css(styles.term)}>{fact().label} </dt>
          <dd class={css(styles.definition)}>
            <Show when={fact().links} fallback={fact().value}>
              {(links) => <Names items={links()} />}
            </Show>
          </dd>
        </div>
      )}
    </For>
  </dl>
);

/** A button for each place a text comes from: its PDF, its page on an official site, an archived copy. */
export const SourceButtons = (props: { links: SourceLink[] }) => (
  <Show when={props.links.length > 0}>
    <ul class={css(styles.sources)}>
      <For each={props.links} keyed={false}>
        {(link) => (
          <li>
            <a class={css(button.base, styles.source)} href={link().href}>
              <Show
                when={link().leads === "download"}
                fallback={
                  <ArrowSquareOut width="16" height="16" aria-hidden="true" />
                }
              >
                <DownloadSimple width="16" height="16" aria-hidden="true" />
              </Show>
              {link().label}
            </a>
          </li>
        )}
      </For>
    </ul>
  </Show>
);
