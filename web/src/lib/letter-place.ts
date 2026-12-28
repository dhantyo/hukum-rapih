import { pixels } from "./fold-sizes.ts";

const INPUTS = ["wheel", "touchmove", "keydown", "mousedown"] as const;
const LEAD = 48;
const SUBPIXEL = 1;

/**
 * The scroll at which each group's turn starts, from the scroll that brings it to the top
 * (`reaches`, in page order). The page ends before its last groups reach the top, so these share
 * the scroll left after the last one that does, in proportion, and the last starts at the end (`end`).
 */
export const turnsWithin = (reaches: readonly number[], end: number) => {
  const last = reaches.at(-1) ?? 0;
  const reached = reaches.findLast((reach) => reach <= end) ?? 0;

  return last <= end
    ? reaches
    : reaches.map((reach) =>
        reach <= end
          ? reach
          : reached + ((reach - reached) * (end - reached)) / (last - reached)
      );
};

/** The index of the group whose turn it is at the scroll `top`; the first before any turn has started. */
export const turnAt = (turns: readonly number[], top: number) =>
  Math.max(
    0,
    turns.findLastIndex((turn) => turn <= top + SUBPIXEL)
  );

/** Reports which of the page's groups (`ids`, in page order) the reader is in, now and on every scroll. Returns what ends it. */
export const followGroups = (
  ids: readonly string[],
  report: (id: string | undefined) => void
) => {
  const groups = ids
    .values()
    .map((id) => document.querySelector(`#${CSS.escape(id)}`))
    .filter((group) => group !== null)
    .toArray();

  const update = () => {
    const reaches = groups.map(
      (group) =>
        group.getBoundingClientRect().top +
        scrollY -
        (pixels(getComputedStyle(group).scrollMarginTop) || 0) -
        LEAD
    );

    const end = document.documentElement.scrollHeight - innerHeight;

    report(groups[turnAt(turnsWithin(reaches, end), scrollY)]?.id);
  };

  update();
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);

  return () => {
    removeEventListener("scroll", update);
    removeEventListener("resize", update);
  };
};

/** Calls `then` when the reader scrolls the page by hand; a press or a swipe on `row` itself does not count. Returns what ends it. */
export const onReaderScroll = (row: HTMLElement, then: () => void) => {
  const onInput = ({ target }: Event) => {
    if (!(target instanceof Node && row.contains(target))) {
      then();
    }
  };

  for (const input of INPUTS) {
    window.addEventListener(input, onInput, { passive: true });
  }

  return () => {
    for (const input of INPUTS) {
      window.removeEventListener(input, onInput);
    }
  };
};
