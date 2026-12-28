import { chapterStops } from "./chapter-stops.ts";
import type { PasalStop } from "./pasal-sequence.ts";
import type { TextOutline } from "./text-outline.ts";

const PASAL_WORD = /^Pasal (?=\d|[IVXL]+$)/u;

/** The pasal of `stops` in the BAB `chapter`, by id; all of them without one. */
export const pasalOf = (stops: readonly PasalStop[], chapter?: string) =>
  chapter === undefined
    ? stops
    : stops.filter((stop) => stop.under.some(({ eId }) => eId === chapter));

/** The pasal from the first to the last of `stops`: "Pasal 5", "Pasal 5–9"; nothing for none. */
export const rangeOf = (stops: readonly PasalStop[]) => {
  const first = stops.at(0)?.label;
  const last = stops.at(-1)?.label;

  return first === undefined || last === undefined || first === last
    ? first
    : `${first}–${last.replace(PASAL_WORD, "")}`;
};

/** The BAB of a text to choose from, each with its heading and its range of pasal; none when there is one BAB or no BAB, which narrows nothing. */
export const chapterChoices = (
  text: Pick<TextOutline, "body" | "anchors">,
  stops: readonly PasalStop[]
) => {
  const chapters = chapterStops(text);

  return chapters.length > 1
    ? chapters.map((chapter) => ({
        ...chapter,
        range: rangeOf(pasalOf(stops, chapter.id)),
      }))
    : [];
};
