import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { For } from "solid-js";
import FileText from "~icons/ph/file-text";

import { isPresent, NO_BREAK_SPACE } from "../lib/text.ts";
import type { LawOverview } from "../server/records/listings.ts";
import { card } from "../styles/card.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { cardLink } from "../styles/markers.stylex.ts";
import { color } from "../styles/tokens.stylex.ts";
import { CardChevron } from "./card-chevron.tsx";

const IN_FORCE = "berlaku";
const TITLE_LINES = 4;

const styles = stylex.create({
  words: { minInlineSize: 0, overflowWrap: "anywhere" },
  title: {
    overflow: "hidden",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: TITLE_LINES,
    display: "-webkit-box",
  },
  effect: { color: color.text, fontWeight: 600 },
});

const Card = (props: {
  href: string;
  icon: JSX.Element;
  title: string;
  children: JSX.Element;
}) => (
  <li>
    <a
      class={css(linkStyles.base, card.base, card.tall, cardLink)}
      href={props.href}
    >
      {props.icon}
      <span class={css(styles.words)}>
        <span class={css(linkStyles.words, styles.title)}>{props.title}</span>{" "}
        {props.children}
      </span>
      <CardChevron at="foot" />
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

const LawCard = (props: { law: LatestLaw }) => (
  <Card
    href={props.law.u}
    title={props.law.title}
    icon={
      <FileText
        class={css(card.icon)}
        width="24"
        height="24"
        aria-hidden="true"
      />
    }
  >
    <span class={css(card.meta, card.clear)}>{factsOf(props.law)}</span>
    <For each={effectsOf(props.law)}>
      {({ verb, laws }) => (
        <span class={css(card.meta, card.clear, styles.effect)}>
          {" "}
          {verb} {laws.join(", ")}
        </span>
      )}
    </For>
  </Card>
);

/** Laws as boxes: the title, its citation and the day it was enacted, only a status that is not "in force", and what it changes and repeals. */
export const LawCards = (props: { laws: LawOverview["latest"] }) => (
  <ul class={css(card.grid)}>
    <For each={props.laws}>{(law) => <LawCard law={law} />}</For>
  </ul>
);
