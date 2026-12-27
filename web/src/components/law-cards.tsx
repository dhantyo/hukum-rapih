import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";
import ChatsCircle from "~icons/ph/chats-circle";
import FileText from "~icons/ph/file-text";

import { stageLabel } from "../lib/labels.ts";
import { slashed } from "../lib/paths.ts";
import { isPresent } from "../lib/text.ts";
import { Router } from "../router.tsx";
import type { DraftListing, LawOverview } from "../server/records/listings.ts";
import { card } from "../styles/card.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const IN_FORCE = "berlaku";
const NO_BREAK_SPACE = "\u00A0";
const TITLE_LINES = 4;

const styles = stylex.create({
  words: { minInlineSize: 0, overflowWrap: "anywhere" },
  title: {
    overflow: "hidden",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: TITLE_LINES,
    display: "-webkit-box",
  },
  meta: {
    color: color.textMuted,
    display: "block",
    fontSize: size.sm,
    fontWeight: 400,
    marginBlockStart: space.s1,
  },
  effect: { color: color.text, fontWeight: 600 },
  bills: {
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 30rem), 1fr))",
  },
  bill: {
    borderColor: { default: color.lineStrong, ":hover": color.text },
    backgroundColor: color.backgroundSubtle,
  },
  billWords: {
    alignItems: "center",
    columnGap: space.s6,
    display: "flex",
    flexGrow: 1,
    flexWrap: "wrap",
    minInlineSize: 0,
    rowGap: space.s2,
  },
  billName: { flexBasis: "18rem", flexGrow: 1 },
  name: { display: "block", fontSize: size.lg, lineHeight: 1.25 },
  stage: { fontSize: size.base },
});

const Card = (props: {
  href: string;
  icon: JSX.Element;
  title: string;
  children: JSX.Element;
}) => (
  <li>
    <a class={css(linkStyles.base, card.base, card.tall)} href={props.href}>
      {props.icon}
      <span class={css(styles.words)}>
        <span class={css(styles.title)}>{props.title}</span> {props.children}
      </span>
    </a>
  </li>
);

type LatestLaw = LawOverview["latest"][number];

const factsOf = ({ short, cite, date, status, hasText }: LatestLaw) =>
  [
    short,
    cite,
    date?.replaceAll(" ", NO_BREAK_SPACE),
    status?.key === IN_FORCE ? null : status?.label,
    hasText ? null : "belum ada teks",
  ]
    .filter(isPresent)
    .join(" · ");

const effectsOf = ({ amends, revokes }: LatestLaw) =>
  [
    { verb: "Mengubah", laws: amends },
    { verb: "Mencabut", laws: revokes },
  ].filter(({ laws }) => laws.length > 0);

/** Laws as boxes: the title, its citation and the day it was enacted, only a status that is not "in force", and what it changes and repeals. */
export const LawCards = (props: { laws: LawOverview["latest"] }) => (
  <ul class={css(card.grid)}>
    <For each={props.laws}>
      {(law) => (
        <Card
          href={law.u}
          title={law.title}
          icon={
            <FileText
              class={css(card.icon)}
              width="24"
              height="24"
              aria-hidden="true"
            />
          }
        >
          <span class={css(styles.meta)}>{factsOf(law)}</span>
          <For each={effectsOf(law)}>
            {({ verb, laws }) => (
              <span class={css(styles.meta, styles.effect)}>
                {" "}
                {verb} {laws.join(", ")}
              </span>
            )}
          </For>
        </Card>
      )}
    </For>
  </ul>
);

/** The bills in progress, highlighted: boxes on a grey ground that share the whole width, each with the bill's name and title, then its last stage, the date and how many versions there are. */
export const DraftCards = (props: { drafts: DraftListing[] }) => (
  <ul class={css(card.grid, styles.bills)}>
    <For each={props.drafts}>
      {(draft) => (
        <li>
          <a
            class={css(linkStyles.base, card.base, styles.bill)}
            href={slashed(Router.paths.ruu(draft.slug))}
          >
            <ChatsCircle
              class={css(card.icon)}
              width="24"
              height="24"
              aria-hidden="true"
            />
            <span class={css(styles.billWords)}>
              <span class={css(styles.words, styles.billName)}>
                <span class={css(styles.name)}>{draft.name}</span>{" "}
                <span class={css(styles.meta)}>{draft.title}</span>
              </span>{" "}
              <span class={css(styles.stage)}>
                <Show when={draft.last} keyed>
                  {(last) => last.note ?? stageLabel(last.stage)}
                </Show>{" "}
                <span class={css(styles.meta)}>
                  {[draft.last?.date, `${draft.versions} versi`]
                    .filter(isPresent)
                    .join(" · ")}
                </span>
              </span>
            </span>
          </a>
        </li>
      )}
    </For>
  </ul>
);
