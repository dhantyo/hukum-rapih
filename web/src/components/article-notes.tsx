import * as stylex from "@stylexjs/stylex";
import { For } from "solid-js";

import { pasalKey } from "../lib/display.ts";
import { lawCompareUrl } from "../lib/paths.ts";
import { isPresent } from "../lib/text.ts";
import { css } from "../styles/css.ts";
import { inkLinkClass } from "../styles/link.ts";
import { color, font, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  note: {
    margin: 0,
    color: color.warn,
    fontFamily: font.ui,
    fontSize: size.sm,
    marginBlockEnd: space.s3,
    maxInlineSize: size.measure,
  },
  noteWarn: {
    borderInlineStartColor: color.warn,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    color: color.text,
    paddingInlineStart: space.s2,
  },
});

const noteLabels = {
  diubah: "Diubah oleh",
  disisipkan: "Disisipkan oleh",
  dihapus: "Dihapus oleh",
  dinomori: "Dinomori ulang oleh",
  unreadable: "Diubah oleh",
};

/** A note under a pasal heading on what changed it. */
export interface PasalNote {
  kind?: keyof typeof noteLabels;
  label: string;
  href?: string;
  by?: string;
}

const noteGroups = (notes: PasalNote[]) => {
  const groups = new Map<keyof typeof noteLabels, PasalNote[]>();

  for (const note of notes) {
    const kind = note.kind ?? "diubah";

    groups.set(kind, [...(groups.get(kind) ?? []), note]);
  }

  return [...groups];
};

const joiner = (index: number, count: number) => {
  if (index === 0) {
    return "";
  }

  return index === count - 1 ? " dan " : ", ";
};

/** The notes under a pasal heading, one line per kind, with links to the laws and, under `law`'s comparison page, to what each changed. */
export const ArticleNotes = (props: {
  notes: PasalNote[];
  num: string;
  law?: string;
}) => (
  <For each={noteGroups(props.notes)}>
    {([kind, list]) => (
      <p
        class={css(styles.note, kind === "unreadable" && styles.noteWarn)}
        data-note
      >
        {noteLabels[kind]}{" "}
        <For each={list}>
          {(note, index) => (
            <>
              {joiner(index(), list.length)}
              {isPresent(note.href) ? (
                <a class={inkLinkClass} href={note.href}>
                  {note.label}
                </a>
              ) : (
                note.label
              )}
              {isPresent(note.by) && props.law !== undefined && (
                <>
                  {" ("}
                  <a
                    class={inkLinkClass}
                    href={`${lawCompareUrl(props.law, [note.by])}#pasal-${pasalKey(props.num)}`}
                  >
                    bandingkan
                  </a>
                  {")"}
                </>
              )}
            </>
          )}
        </For>
        {kind === "unreadable" &&
          "; teks barunya belum terbaca, di bawah ini teks sebelumnya"}
      </p>
    )}
  </For>
);
