import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/solid/collapsible";
import { For, Match, Switch } from "solid-js";

import { ofKind } from "../lib/document-view.ts";
import type { Fact, RelatedSection } from "../lib/document-view.ts";
import { isPresent } from "../lib/text.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { disclosure, rail } from "../styles/markers.stylex.ts";
import { motion } from "../styles/motion.stylex.ts";
import { panel } from "../styles/panel.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { DraftDocuments } from "./draft-documents.tsx";
import { DraftStages } from "./draft-stages.tsx";

const IN_RAIL = stylex.when.ancestor(":is([data-rail])", rail);
const OPEN = stylex.when.ancestor(":is([data-open])", disclosure);

const styles = stylex.create({
  block: {
    marginBlockStart: {
      default: 0,
      [media.shell]: { [IN_RAIL]: space.s5, default: 0 },
    },
  },
  heading: {
    display: {
      default: "none",
      [media.shell]: { [IN_RAIL]: "block", default: "none" },
    },
    marginBlockEnd: space.s3,
  },
  trigger: {
    font: "inherit",
    padding: 0,
    borderWidth: 0,
    gap: space.s2,
    alignItems: "center",
    backgroundColor: "transparent",
    color: { default: color.textMuted, ":hover": color.accent },
    cursor: "pointer",
    display: {
      default: "flex",
      [media.shell]: { [IN_RAIL]: "none", default: "flex" },
    },
    fontSize: size.sm,
    fontWeight: 600,
    minBlockSize: size.tap,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
  },
  chevron: {
    transition: { default: "transform 0.15s", [motion.reduced]: "none" },
    transform: { [OPEN]: "rotate(180deg)", default: null },
  },
  content: {
    contentVisibility: {
      default: null,
      [media.shell]: { [IN_RAIL]: "visible", default: null },
    },
  },
  factList: { margin: 0 },
  term: { color: color.textMuted, fontSize: size.xs },
  definition: { margin: 0, overflowWrap: "anywhere" },
  fact: { marginBlockEnd: space.s3 },
  compare: { fontSize: size.sm, marginBlockStart: space.s3 },
});

const RelatedBlock = (props: { title: string; children: JSX.Element }) => (
  <Collapsible class={css(styles.block)}>
    <h2 class={css(panel.title, styles.heading)}>{props.title}</h2>
    <CollapsibleTrigger class={css(styles.trigger, disclosure)}>
      {props.title}
      <svg
        class={css(styles.chevron)}
        viewBox="0 0 16 16"
        width="14"
        height="14"
        aria-hidden="true"
      >
        <path
          d="m4 6 4 4 4-4"
          fill="none"
          stroke="currentColor"
          stroke-width="1.6"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </CollapsibleTrigger>
    <CollapsiblePanel hiddenUntilFound class={css(styles.content)}>
      {props.children}
    </CollapsiblePanel>
  </Collapsible>
);

const FactList = (props: { facts: Fact[] }) => (
  <dl class={css(styles.factList)}>
    <For
      each={props.facts.filter((fact) => isPresent(fact.value))}
      keyed={false}
    >
      {(fact) => (
        <div class={css(styles.fact)}>
          <dt class={css(styles.term)}>{fact().label}</dt>
          <dd class={css(styles.definition)}>
            {isPresent(fact().href) ? (
              <a class={linkClass} href={fact().href ?? undefined}>
                {fact().value}
              </a>
            ) : (
              fact().value
            )}
          </dd>
        </div>
      )}
    </For>
  </dl>
);

/** What surrounds the text, in the order the view lists it. */
export const Related = (props: { sections: RelatedSection[] }) => (
  <For each={props.sections} keyed={false}>
    {(section) => (
      <Switch>
        <Match when={ofKind(section(), "facts")}>
          {(block) => (
            <RelatedBlock title={block().title}>
              <FactList facts={block().facts} />
              <For each={block().links} keyed={false}>
                {(link) => (
                  <p class={css(styles.compare)}>
                    <a class={linkClass} href={link().href}>
                      {link().label}
                    </a>
                  </p>
                )}
              </For>
            </RelatedBlock>
          )}
        </Match>
        <Match when={ofKind(section(), "stages")}>
          {(block) => (
            <RelatedBlock title="Perjalanan">
              <DraftStages stages={block().stages} />
            </RelatedBlock>
          )}
        </Match>
        <Match when={ofKind(section(), "documents")}>
          {(block) => (
            <RelatedBlock title="Dokumen dan versi">
              <DraftDocuments
                slug={block().slug}
                documents={block().documents}
              />
            </RelatedBlock>
          )}
        </Match>
      </Switch>
    )}
  </For>
);
