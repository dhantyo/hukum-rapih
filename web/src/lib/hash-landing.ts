import { pixels, SKIPPED_BOX } from "./fold-sizes.ts";
import { READING_LINE } from "./reading-place.ts";

const INPUTS = ["wheel", "touchmove", "keydown", "mousedown"] as const;
const SUBPIXEL = 0.5;
const LINE_CLEARANCE = 1;

/** The window around a landing: the room under the header, the header's height, the target's
 * `scroll-margin-top` and the reading line, each in px from the window's top edge but `room`. */
export interface Landing {
  room: number;
  header: number;
  margin: number;
  line: number;
}

/**
 * Where a target's top edge sits below the window's top edge: the target is centred in the room
 * under the header, but never at or below the reading line, so the BAB it is in is the BAB being
 * read (`reading-place.ts`); one taller than the room starts at `margin` below the header.
 */
export const placeFor = (height: number, at: Landing) =>
  at.header +
  Math.max(
    at.margin,
    Math.min(
      (at.room - Math.min(height, at.room)) / 2,
      at.line - at.header - LINE_CLEARANCE
    )
  );

/** How far to scroll so a target `top` px below the window's top edge sits `place` px below it; less than half a pixel is no shift. */
export const shiftToHold = (top: number, place: number) =>
  Math.abs(top - place) > SUBPIXEL ? top - place : 0;

/**
 * Runs in the head, before the browser restores a scroll position. A reload (or a return from
 * another site) restores the pixel offset the reader had in the measured layout, but the page
 * then has the guessed heights of its skipped folds (`fold-sizes.ts`), so the offset is another
 * part of the text. An address with a hash names its place, so restoration is off for it and
 * `holdHash` brings the target into view once the page runs. Chromium (checked 2026-12-15) does
 * not scroll to the hash of a reload whose restoration is off.
 */
export const HASH_RESTORE_SCRIPT =
  'if (location.hash) { history.scrollRestoration = "manual"; }';

/**
 * The id a link leads to when it names the hash the page is already at (`current`, the address),
 * else `undefined`. The browser jumps to such a link itself and fires no `hashchange`, so the
 * landing that a new hash gets (`holdHash`) has to be asked for again.
 */
export const repeatedHash = (href: string, current: string) => {
  const to = new URL(href, current);
  const here = new URL(current);

  return to.hash.length > 1 &&
    to.hash === here.hash &&
    to.pathname === here.pathname &&
    to.search === here.search
    ? decodeURIComponent(to.hash.slice(1))
    : undefined;
};

let release: (() => void) | undefined;

/**
 * Calls `then` with the element of this id once it is in the page: at once when it is, else when
 * the page that holds it is attached (a route change renders the new page before it shows it).
 * Returns what ends the wait.
 */
export const whenInPage = (id: string, then: (target: Element) => void) => {
  const watch = new MutationObserver(() => {
    look();
  });

  const look = () => {
    const target = document.querySelector(`#${CSS.escape(id)}`);

    if (target !== null) {
      watch.disconnect();
      then(target);
    }

    return target !== null;
  };

  if (!look()) {
    watch.observe(document.body, { childList: true, subtree: true });
  }

  return () => {
    watch.disconnect();
  };
};

const hold = (
  target: Element,
  placeOf: (height: number, header: number, margin: number) => number,
  again: (replacement: Element) => void
) => {
  release?.();

  const margin = pixels(getComputedStyle(target).scrollMarginTop) || 0;

  const settle = () => {
    if (!target.isConnected) {
      stop();
      release = whenInPage(target.id, again);

      return;
    }

    const { top, height } = target.getBoundingClientRect();
    const header = document.querySelector("header")?.offsetHeight ?? 0;
    const shift = shiftToHold(top, placeOf(height, header, margin));

    if (shift !== 0) {
      window.scrollBy({ top: shift, behavior: "instant" });
    }
  };

  const watch = new ResizeObserver(settle);

  const stop = () => {
    watch.disconnect();

    for (const input of INPUTS) {
      window.removeEventListener(input, stop);
    }

    release = undefined;
  };

  target.scrollIntoView();
  settle();
  watch.observe(target);

  for (const box of document.querySelectorAll(`[${SKIPPED_BOX}]`)) {
    watch.observe(box);
  }

  for (const input of INPUTS) {
    window.addEventListener(input, stop, { passive: true });
  }

  release = stop;
};

/**
 * WARNING: a skipped fold takes its real height when it is first drawn, and the browser's own
 * scroll anchoring does not always undo what that does to the place of a target: UU 11/2020
 * `#pasal-176` followed from another page ended 9,000 px past the pasal. This brings `target`
 * to the middle of the window once and keeps it there: a skipped box that changes size (above the target, or the
 * one that holds it) moves the target, and the observer scrolls back before the frame is drawn.
 * The reader's first input ends it, as does the next call. A client navigation can draw the text
 * twice: when `target` leaves the page, `again` gets the element that takes its id.
 */
export const holdHash: (
  target: Element,
  again?: (replacement: Element) => void
) => void = (target, again = holdHash) => {
  hold(
    target,
    (height, header, margin) =>
      placeFor(height, {
        room: window.innerHeight - header,
        header,
        margin,
        line: window.innerHeight * READING_LINE,
      }),
    again
  );
};

/** Holds `target` with its top edge `top` px below the window's top edge, as `holdHash` holds a hash's target (decision 0080). */
export const holdAt = (target: Element, top: number) => {
  hold(
    target,
    () => top,
    (replacement) => {
      holdAt(replacement, top);
    }
  );
};
