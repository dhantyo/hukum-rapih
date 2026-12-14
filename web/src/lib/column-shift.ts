import { createEffect } from "solid-js";

import {
  columnDim,
  columnGlide,
  columnShift,
  pillRange,
} from "../styles/column-shift.stylex.ts";

const SLIDING = "data-cmp-sliding";
const VAR_NAME = /^var\((?<name>--[^),\s]+)/u;
const GLIDE = "0.32s";
const NO_GLIDE = "0s";

/** How long a column takes to reach its new place; the reader waits this long before the page loads. */
export const GLIDE_MS = 320;

const clamp = (value: number, least: number, most: number) =>
  Math.min(Math.max(value, least), most);

/** How faint a column is while another is held (1 is as printed). */
export const FULL = 1;
export const FAINT = 0.45;
const CROSSING_LOSS = 0.8;

/** The column that gives way fades as the held one passes over it, most where they are level. */
export const crossingDim = (shift: number, gap: number) =>
  gap === 0
    ? FULL
    : FULL -
      CROSSING_LOSS *
        Math.sin(Math.PI * clamp(Math.abs(shift) / Math.abs(gap), 0, 1));

/** The most text columns that move with their pills. */
export const SLIDING_COLUMNS = 6;

const variableNames = (...variables: string[]) =>
  variables.map((variable) => VAR_NAME.exec(variable)?.groups?.name ?? "");

const shiftNames = variableNames(
  columnShift.shift0,
  columnShift.shift1,
  columnShift.shift2,
  columnShift.shift3,
  columnShift.shift4,
  columnShift.shift5
);

const dimNames = variableNames(
  columnDim.dim0,
  columnDim.dim1,
  columnDim.dim2,
  columnDim.dim3,
  columnDim.dim4,
  columnDim.dim5
);

const glideNames = variableNames(
  columnGlide.glide0,
  columnGlide.glide1,
  columnGlide.glide2,
  columnGlide.glide3,
  columnGlide.glide4,
  columnGlide.glide5
);

const [leastName = "", mostName = ""] = variableNames(
  pillRange.least,
  pillRange.most
);

/** How far each column (by its place when the move began) goes to reach the place `to` gives its version. */
export const slotShifts = (
  lefts: number[],
  from: readonly string[],
  to: readonly string[]
) =>
  from.map((key, index) => {
    const place = to.indexOf(key);

    return (lefts[place] ?? lefts[index] ?? 0) - (lefts[index] ?? 0);
  });

const progress = (from: number, to: number, at: number) =>
  from === to ? 0 : clamp((at - from) / (to - from), 0, 1);

const along = (centres: number[], lefts: number[], at: number) => {
  const last = Math.max(centres.length - 2, 0);

  const segment = clamp(
    centres.findLastIndex((centre) => centre <= at),
    0,
    last
  );

  const start = lefts[segment] ?? 0;
  const end = lefts[segment + 1] ?? start;

  return (
    start +
    (end - start) *
      progress(centres[segment] ?? 0, centres[segment + 1] ?? 0, at)
  );
};

/** One pose per column while the pill of column `held` is dragged: its own column follows the pill, the column of the one pill it is crossing gives way in step and faint, those passed sit in their swapped place and the rest stay put. `pillCentre` is where the held pill's centre is now. */
export const crossingPoses = (
  lefts: number[],
  centres: number[],
  held: number,
  pillCentre: number
) =>
  lefts.map((left, index) => {
    if (index === held) {
      return {
        shift: along(centres, lefts, pillCentre) - left,
        dim: FULL,
        glide: false,
      };
    }

    const crossed = index > held ? index - 1 : index + 1;
    const gap = (lefts[crossed] ?? left) - left;

    const shift =
      gap * progress(centres[crossed] ?? 0, centres[index] ?? 0, pillCentre);

    return { shift, dim: crossingDim(shift, gap), glide: false };
  });

/** How far a pill may be dragged sideways from its own place: to the first pill and to the last. */
export const pillTravel = (centres: number[], index: number) => ({
  least: (centres[0] ?? 0) - (centres[index] ?? 0),
  most: (centres.at(-1) ?? 0) - (centres[index] ?? 0),
});

const prefersStill = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

const columnsByPlace = new Map<number, Set<HTMLElement>>();

/** Lists `element` as a text column of `place` until the returned function is called. */
export const registerColumn = (place: number, element: HTMLElement) => {
  const elements = columnsByPlace.get(place) ?? new Set<HTMLElement>();

  elements.add(element);
  columnsByPlace.set(place, elements);

  return () => {
    elements.delete(element);
  };
};

/** A `ref` that lists the element as the text column of `place` for as long as the page keeps it. */
export const columnRef = (place: () => number | undefined) => {
  let element: HTMLElement | undefined;

  createEffect(place, (index) =>
    element === undefined || index === undefined
      ? undefined
      : registerColumn(index, element)
  );

  return (target: HTMLElement) => {
    element = target;
  };
};

/** The text column shown for each place, from the first one; none when the columns are not side by side. */
export const shownColumns = () => {
  const shown: HTMLElement[] = [];

  for (let index = 0; index < SLIDING_COLUMNS; index += 1) {
    const element = [...(columnsByPlace.get(index) ?? [])].find(
      (candidate) => candidate.offsetParent !== null
    );

    if (element === undefined) {
      break;
    }

    shown.push(element);
  }

  return shown.length > 1 ? shown : undefined;
};

export const leftOf = (element: HTMLElement) =>
  element.getBoundingClientRect().left;

export interface ColumnPose {
  shift: number;
  dim: number;
  glide: boolean;
}

/** Moves the text columns, one pose each, and marks the page as sliding. */
export const poseColumns = (poses: ColumnPose[]) => {
  const root = document.documentElement;
  const glide = prefersStill() ? NO_GLIDE : GLIDE;

  root.setAttribute(SLIDING, "");

  for (const [index, pose] of poses.entries()) {
    root.style.setProperty(shiftNames[index] ?? "", `${pose.shift}px`);
    root.style.setProperty(dimNames[index] ?? "", String(pose.dim));
    root.style.setProperty(
      glideNames[index] ?? "",
      pose.glide ? glide : NO_GLIDE
    );
  }
};

/** Puts the text columns back where the page draws them. */
export const releaseColumns = () => {
  const root = document.documentElement;

  root.removeAttribute(SLIDING);

  for (const name of [...shiftNames, ...dimNames, ...glideNames]) {
    root.style.removeProperty(name);
  }
};

/** Lets a held pill travel only between the first pill and the last. */
export const limitPill = (pill: HTMLElement, least: number, most: number) => {
  pill.style.setProperty(leastName, `${least}px`);
  pill.style.setProperty(mostName, `${most}px`);
};
