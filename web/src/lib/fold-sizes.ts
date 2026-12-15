/** The attribute that marks a box that `content-visibility: auto` skips until it nears the window. */
export const SKIPPED_BOX = "data-skip";

const MEASURED = "data-sized";
const QUIET_MS = 250;
const INPUTS = ["wheel", "touchmove", "keydown", "pointerdown"] as const;

/** The height `contain-intrinsic-size` sets: the content box, so without padding and border. */
export const contentBlockSize = (
  borderBox: number,
  padding: number,
  border: number
) => Math.max(0, borderBox - padding - border);

// oxlint-disable-next-line unicorn/prefer-number-coercion -- a computed length reads "16px", which Number() turns into NaN
const pixels = (length: string) => Number.parseFloat(length);

const measure = (box: HTMLElement) => {
  const style = getComputedStyle(box);
  box.style.contentVisibility = "visible";
  box.style.contain = "layout paint style";

  const height = contentBlockSize(
    box.getBoundingClientRect().height,
    pixels(style.paddingBlockStart) + pixels(style.paddingBlockEnd),
    pixels(style.borderBlockStartWidth) + pixels(style.borderBlockEndWidth)
  );

  box.style.contentVisibility = "";
  box.style.contain = "";
  box.style.containIntrinsicSize = `auto ${height}px`;
  box.setAttribute(MEASURED, "");
};

const boxesAbove = () =>
  [
    ...document.querySelectorAll<HTMLElement>(
      `[${SKIPPED_BOX}]:not([${MEASURED}])`
    ),
  ]
    .filter(
      (box) =>
        box instanceof HTMLDetailsElement &&
        box.open &&
        box.getBoundingClientRect().bottom < 0
    )
    .toReversed();

const whenIdle = (task: () => void) => {
  if ("requestIdleCallback" in window) {
    requestIdleCallback(task, { timeout: 1000 });
  } else {
    setTimeout(task, 1);
  }
};

/**
 * WARNING: a box skipped by `content-visibility: auto` takes its `contain-intrinsic-size` until it
 * has been drawn once, and only then its real height. A box above the reader that was never drawn
 * (a deep link, a jump in the contents) changes size as the reader scrolls up to it, and the page
 * jumps. This draws each such box once while the reader is not scrolling, nearest first, and
 * keeps its real height as the intrinsic size. Merely drawing it does not help: Chromium (checked
 * 2026-12-15) does not remember a size from forcing `content-visibility: visible`.
 */
export const watchFoldSizes = () => {
  let lastInput = 0;
  let running = false;

  const quiet = () => performance.now() - lastInput > QUIET_MS;

  const measureNearest = (queue: HTMLElement[]) => {
    const box = queue.shift();

    if (box === undefined) {
      running = false;

      return;
    }

    whenIdle(() => {
      if (quiet()) {
        measure(box);
        measureNearest(queue);
      } else {
        running = false;
      }
    });
  };

  const run = () => {
    if (!running) {
      running = true;
      measureNearest(boxesAbove());
    }
  };

  const schedule = () => {
    setTimeout(run, QUIET_MS);
  };

  const noteInput = () => {
    lastInput = performance.now();
  };

  for (const input of INPUTS) {
    window.addEventListener(input, noteInput, { passive: true });
  }

  window.addEventListener("scrollend", schedule);
  schedule();

  return () => {
    for (const input of INPUTS) {
      window.removeEventListener(input, noteInput);
    }

    window.removeEventListener("scrollend", schedule);
  };
};
