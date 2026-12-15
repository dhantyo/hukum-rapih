import type { Comparison } from "./compare.ts";
import type { StripVersion } from "./document-view.ts";

/** The two versions a comparison shows, left then right. */
export type Pair = readonly [left: string, right: string];

/** The id of every point of a version strip that has text, in the strip's order, for the versions
 * of a comparison in the same order: a point without text has none. Both lists are oldest first
 * and name the same versions, so the nth point with text is the nth version. */
export const idsOfPoints = (
  points: readonly { missing: boolean }[],
  versions: readonly { id: string }[]
) => {
  const withText = points.flatMap((point, index) =>
    point.missing ? [] : [index]
  );

  return points.map((_, index) => {
    const nth = withText.indexOf(index);

    return nth === -1 ? undefined : versions[nth]?.id;
  });
};

/**
 * The two versions after a click on a point of the strip. The strip is a time axis, so the point
 * that is nearer to the one clicked changes: a click past either end changes that end's side, a
 * click between them changes the nearer, the right one when they are as near. A click on a point
 * that is already chosen changes nothing. `order` holds every id on the axis, oldest first.
 */
export const chooseVersion = (
  order: readonly string[],
  chosen: Pair,
  clicked: string
) => {
  const at = order.indexOf(clicked);

  if (at === -1 || chosen.includes(clicked)) {
    return chosen;
  }

  const [left, right] = chosen;
  const toLeft = Math.abs(order.indexOf(left) - at);
  const toRight = Math.abs(order.indexOf(right) - at);

  return toLeft < toRight
    ? ([clicked, right] satisfies Pair)
    : ([left, clicked] satisfies Pair);
};

/**
 * The strip of a page that compares: each point with the id of its version and none "here", and
 * the two versions chosen. A page that does not compare keeps its points and chooses nothing.
 */
export const choiceOf = (
  points: readonly StripVersion[],
  comparison: Pick<Comparison, "versions" | "chosen"> | null | undefined
) => {
  const [left, right] = comparison?.chosen ?? [];

  if (comparison === null || comparison === undefined || right === undefined) {
    return { versions: [...points], chosen: undefined };
  }

  const ids = idsOfPoints(points, comparison.versions);

  return {
    versions: points.map((point, index) => ({
      ...point,
      here: false,
      id: ids[index],
    })),
    chosen: [left, right] satisfies Pair,
  };
};
