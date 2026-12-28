import { useNavigate } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { createMemo, createSignal, Show } from "solid-js";
import ArrowsInLineVertical from "~icons/ph/arrows-in-line-vertical";
import ArrowsOutLineVertical from "~icons/ph/arrows-out-line-vertical";
import CaretRight from "~icons/ph/caret-right";

import { pasalStartsWith } from "../lib/pasal-match.ts";
import { pasalSequence } from "../lib/pasal-sequence.ts";
import { chapterUrl, pasalUrl } from "../lib/paths.ts";
import { chapterChoices, pasalOf } from "../lib/reading-levels.ts";
import { READING_LINE } from "../lib/reading-place.ts";
import type { TextOutline } from "../lib/text-outline.ts";
import { css } from "../styles/css.ts";
import { quietAction } from "../styles/quiet-action.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { setAllFolds } from "./law-fold.tsx";
import { LevelPicker } from "./level-picker.tsx";

const styles = stylex.create({
  levels: {
    margin: 0,
    padding: 0,
    borderWidth: 0,
    gap: space.s2,
    alignItems: "center",
    display: "flex",
    marginInlineEnd: "auto",
    minInlineSize: 0,
  },
  within: { color: color.textMuted, flexShrink: 0 },
  folds: {
    justifyContent: "center",
    minInlineSize: { default: null, [media.phone]: size.tap },
    whiteSpace: "nowrap",
  },
  words: { display: { default: null, [media.phone]: "none" } },
});

const pasalBeingRead = () => {
  const line = innerHeight * READING_LINE;

  return [
    ...document.querySelectorAll<HTMLElement>("[data-part=batang] [data-num]"),
  ].findLast(
    (fold) =>
      fold.getClientRects().length > 0 &&
      fold.getBoundingClientRect().top <= line
  )?.id;
};

const FoldAll = (props: { text: TextOutline }) => {
  const [closed, setClosed] = createSignal(() => props.text.body.length < 0);
  const words = () => (closed() ? "Buka semua" : "Tutup semua");

  return (
    <button
      type="button"
      class={css(quietAction.base, styles.folds)}
      aria-label={words()}
      title={words()}
      onClick={() => {
        setAllFolds(closed());
        setClosed(!closed());
      }}
    >
      <Show
        when={closed()}
        fallback={
          <ArrowsInLineVertical width="16" height="16" aria-hidden="true" />
        }
      >
        <ArrowsOutLineVertical width="16" height="16" aria-hidden="true" />
      </Show>
      <span class={css(styles.words)}>{words()}</span>
    </button>
  );
};

/**
 * What part of a text is on the page, from large to small as a law is built: all of it, one BAB, or
 * one pasal in that BAB (decision 0107). The list of pasal holds those of the chosen BAB. Each choice
 * is an address, so back and a copied address work; taking a choice off leads to the pasal the reader
 * was at. A level the text does not have (no BAB; a bill, whose pasal have no page) is left out.
 */
export const ReadingFilter = (props: {
  text: TextOutline;
  /** The address of the whole text. */
  href: string;
  /** The BAB on the page, or the one the pasal on the page is in, by id. */
  chapter?: string;
  /** The pasal on the page, by id, when it shows one alone. */
  pasal?: string;
  /** Each pasal has a page of its own: a law's text, not a bill's. */
  paged: boolean;
}) => {
  const navigate = useNavigate();
  const stops = createMemo(() => pasalSequence(props.text));
  const chapters = createMemo(() => chapterChoices(props.text, stops()));
  const pasal = createMemo(() => pasalOf(stops(), props.chapter));
  const place = () => props.pasal ?? pasalBeingRead() ?? props.chapter;

  const showWhole = () => {
    const id = place();

    navigate(`${props.href}${id === undefined ? "" : `#${id}`}`);
  };

  const pickChapter = (id: string | undefined) => {
    if (id === undefined) {
      showWhole();
    } else {
      navigate(chapterUrl(props.href, id));
    }
  };

  const pickPasal = (id: string | undefined) => {
    const stop = stops().find(({ eId }) => eId === id);

    if (stop !== undefined) {
      navigate(pasalUrl(props.href, stop.key));
    } else if (chapters().length > 0 && props.chapter !== undefined) {
      navigate(chapterUrl(props.href, place()));
    } else {
      showWhole();
    }
  };

  return (
    <>
      <fieldset class={css(styles.levels)} aria-label="Bagian yang dibaca">
        <Show when={chapters().length > 0}>
          <LevelPicker
            label="BAB"
            all="Semua BAB"
            hint="Cari BAB atau judulnya"
            empty="BAB tidak ada"
            options={chapters().map((one) => ({
              value: one.id,
              name: one.label,
              heading: one.heading,
              range: one.range,
            }))}
            chosen={props.chapter}
            onPick={pickChapter}
          />
        </Show>
        <Show when={props.paged && stops().length > 1}>
          <Show when={chapters().length > 0}>
            <CaretRight
              class={css(styles.within)}
              width="14"
              height="14"
              aria-hidden="true"
            />
          </Show>
          <LevelPicker
            label="Pasal"
            all="Semua pasal"
            hint="Ketik nomor pasal"
            empty="Pasal tidak ada"
            options={pasal().map((stop) => ({
              value: stop.eId,
              name: stop.label,
            }))}
            chosen={props.pasal}
            matches={pasalStartsWith}
            onPick={pickPasal}
          />
        </Show>
      </fieldset>
      <Show when={props.pasal === undefined}>
        <FoldAll text={props.text} />
      </Show>
    </>
  );
};
