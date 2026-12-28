import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";
import FileText from "~icons/ph/file-text";
import Fire from "~icons/ph/fire";

import { stageLabel } from "../lib/labels.ts";
import { slashed } from "../lib/paths.ts";
import { isPresent } from "../lib/text.ts";
import { Router } from "../router.tsx";
import type { DraftListing, LawOverview } from "../server/records/listings.ts";
import { card } from "../styles/card.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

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
  banners: {
    margin: 0,
    padding: 0,
    gap: space.s3,
    listStyle: "none",
    display: "grid",
  },
  banner: {
    borderRadius: size.radius,
    gap: space.s4,
    paddingBlock: space.s5,
    paddingInline: { default: space.s5, [media.phone]: space.s4 },
    textDecoration: "none",
    alignItems: { default: "center", [media.phone]: "start" },
    backgroundColor: color.text,
    color: color.background,
    display: "flex",
    opacity: { default: 1, ":hover": 0.9 },
  },
  bannerIcon: { blockSize: "2rem", flexShrink: 0, inlineSize: "2rem" },
  bannerWords: {
    alignItems: "center",
    columnGap: space.s6,
    display: "flex",
    flexGrow: 1,
    flexWrap: "wrap",
    minInlineSize: 0,
    rowGap: space.s3,
  },
  bill: { flexBasis: "18rem", flexGrow: 1 },
  billLabel: { display: "block", fontSize: size.sm, fontWeight: 600 },
  billName: {
    display: "block",
    fontSize: size.xl,
    fontWeight: 600,
    lineHeight: 1.25,
  },
  billMeta: { color: color.textMutedOnInk },
  stage: { fontWeight: 600 },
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
        <span class={css(linkStyles.words, styles.title)}>{props.title}</span>{" "}
        {props.children}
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
    <span class={css(styles.meta)}>{factsOf(props.law)}</span>
    <For each={effectsOf(props.law)}>
      {({ verb, laws }) => (
        <span class={css(styles.meta, styles.effect)}>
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

/** The bills in progress, each a banner over the whole width in the page's colours turned round: that it is debated now, its name and title, then its last stage, the date and how many versions there are. */
export const BillBanners = (props: { bills: DraftListing[] }) => (
  <ul class={css(styles.banners)}>
    <For each={props.bills}>
      {(bill) => (
        <li>
          <a
            class={css(linkStyles.base, styles.banner)}
            href={slashed(Router.paths.ruu(bill.slug))}
          >
            <Fire class={css(styles.bannerIcon)} aria-hidden="true" />
            <span class={css(styles.bannerWords)}>
              <span class={css(styles.words, styles.bill)}>
                <span class={css(styles.billLabel)}>Sedang panas dibahas</span>{" "}
                <span class={css(styles.billName)}>{bill.name}</span>{" "}
                <span class={css(styles.meta, styles.billMeta)}>
                  {bill.title}
                </span>
              </span>{" "}
              <span class={css(styles.stage)}>
                <Show when={bill.last} keyed>
                  {(last) => last.note ?? stageLabel(last.stage)}
                </Show>{" "}
                <span class={css(styles.meta, styles.billMeta)}>
                  {[bill.last?.date, `${bill.versions} versi`]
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
