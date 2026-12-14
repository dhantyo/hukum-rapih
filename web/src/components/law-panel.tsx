import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { For } from "solid-js";

import type { Fact } from "../lib/document-view.ts";
import { isPresent } from "../lib/text.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { panel } from "../styles/panel.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  facts: { marginBlockEnd: space.s6 },
  factList: { margin: 0 },
  term: { color: color.textMuted, fontSize: size.xs },
  definition: { margin: 0, overflowWrap: "anywhere" },
  fact: { marginBlockEnd: space.s3 },
  title: { marginBlockEnd: space.s3 },
});

/** A titled block of the side panel. */
export const PanelBlock = (props: { title: string; children: JSX.Element }) => (
  <section class={css(styles.facts)}>
    <h2 class={css(panel.title, styles.title)}>{props.title}</h2>
    {props.children}
  </section>
);

export const Facts = (props: {
  title: string;
  facts: Fact[];
  children?: JSX.Element;
}) => (
  <PanelBlock title={props.title}>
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
    {props.children}
  </PanelBlock>
);
