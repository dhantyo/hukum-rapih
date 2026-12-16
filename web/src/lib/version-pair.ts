import type { Comparison } from "./compare.ts";
import type { CompareLink, StripVersion } from "./document-view.ts";
import { tanggal, versionName } from "./labels.ts";
import { isPresent } from "./text.ts";

/** The two versions a comparison shows, left then right. */
export type Pair = readonly [left: string, right: string];

/** The words of the link that compares the version being read with the original. */
export const COMPARE_LABEL = "Bandingkan";

const NO_TEXT = "belum tersedia";
const NOT_COMPARED = "tidak dibandingkan";

/**
 * The one link a reading page offers (decision 0057): the version being read against the original,
 * older first. The original is the oldest version of the strip that has a text to compare; a point
 * with no text is passed over. The original itself, and a page whose own point has nothing to
 * compare (not "here" on the strip, or no id), has no link. `href` makes the address of a pair.
 */
export const originalLink = (
  points: readonly StripVersion[],
  href: (pair: Pair) => string
) => {
  const here = points.find((point) => point.here)?.id;
  const original = points.find((point) => point.id !== undefined)?.id;

  return here === undefined || original === undefined || here === original
    ? undefined
    : ({
        href: href([original, here]),
        label: COMPARE_LABEL,
      } satisfies CompareLink);
};

/** The two versions a comparison shows, or none when it shows no comparison. */
export const chosenPair = (
  comparison: Pick<Comparison, "chosen"> | undefined
) =>
  comparison?.chosen.length === 2
    ? ([comparison.chosen[0], comparison.chosen[1]] satisfies Pair)
    : undefined;

/** One version a column's picker lists. A version a column cannot show is listed too, with `reason`. */
export interface ColumnOption {
  value: string;
  name: string;
  reason?: string;
}

const pointName = (point: StripVersion) =>
  isPresent(point.date)
    ? `${point.label} · ${tanggal(point.date)}`
    : point.label;

/**
 * Every version of the strip as an option of a column's picker, oldest first. A version with text
 * and a comparison is named as the column headings name it; a version without either is listed with
 * the reason it cannot be chosen, never left out. An unavailable option's `value` is unique and
 * is never a version's id.
 */
export const columnOptions = (
  points: readonly StripVersion[],
  versions: Comparison["versions"]
) =>
  points.map((point, index) => {
    const version = versions.find((entry) => entry.id === point.id);

    if (version !== undefined) {
      return { value: version.id, name: versionName(version) };
    }

    return {
      value: `none:${index}`,
      name: pointName(point),
      reason: point.missing ? NO_TEXT : NOT_COMPARED,
    };
  });

/**
 * The pair after the reader picks `picked` for the column `side` (0 left, 1 right). `order` holds
 * every version, oldest first. The other column keeps its version and the pair keeps its direction:
 * a pair with the older version on the left stays so, so picking a later version for the left
 * puts the other one on the left and the pick on the right. Picking the version the other column
 * shows exchanges the two columns.
 */
export const pairAfterPick = (
  order: readonly string[],
  pair: Pair,
  side: 0 | 1,
  picked: string
) => {
  const [left, right] = pair;
  const other = side === 0 ? right : left;

  if (picked === other) {
    return [right, left] satisfies Pair;
  }

  const older = order.indexOf(left) <= order.indexOf(right);
  const pickedFirst = order.indexOf(picked) <= order.indexOf(other) === older;

  return pickedFirst
    ? ([picked, other] satisfies Pair)
    : ([other, picked] satisfies Pair);
};
