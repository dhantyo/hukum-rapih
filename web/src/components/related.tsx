import * as stylex from "@stylexjs/stylex";
import { For, Match, Switch } from "solid-js";

import { ofKind } from "../lib/document-view.ts";
import type { Fact, RelatedSection } from "../lib/document-view.ts";
import { isPresent } from "../lib/text.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { DraftDocuments } from "./draft-documents.tsx";
import { DraftStages } from "./draft-stages.tsx";
import { RailBlock } from "./rail-block.tsx";

const styles = stylex.create({
  factList: { margin: 0 },
  term: { color: color.textMuted, fontSize: size.xs },
  definition: { margin: 0, overflowWrap: "anywhere" },
  fact: { marginBlockEnd: space.s3 },
  compare: { fontSize: size.sm, marginBlockStart: space.s3 },
});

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
            <RailBlock title={block().title}>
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
            </RailBlock>
          )}
        </Match>
        <Match when={ofKind(section(), "stages")}>
          {(block) => (
            <RailBlock title="Perjalanan">
              <DraftStages stages={block().stages} />
            </RailBlock>
          )}
        </Match>
        <Match when={ofKind(section(), "documents")}>
          {(block) => (
            <RailBlock title="Dokumen dan versi">
              <DraftDocuments
                slug={block().slug}
                documents={block().documents}
              />
            </RailBlock>
          )}
        </Match>
      </Switch>
    )}
  </For>
);
