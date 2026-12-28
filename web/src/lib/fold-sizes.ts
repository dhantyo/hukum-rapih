import { createEffect, onSettled } from "solid-js";

/** The attribute that marks a box that `content-visibility: auto` skips until it nears the window. */
export const SKIPPED_BOX = "data-skip";

const MEASURED = "data-sized";
const QUIET_MS = 250;
const IDLE_MIN_MS = 4;
const ROW_BATCH = 16;
const INPUTS = ["wheel", "touchmove", "keydown", "pointerdown"] as const;

/** The height `contain-intrinsic-size` sets: the content box, so without padding and border. */
export const contentBlockSize = (
  borderBox: number,
  padding: number,
  border: number
) => Math.max(0, borderBox - padding - border);

/** A computed length ("16px") as a number. */
// oxlint-disable-next-line unicorn/prefer-number-coercion -- a computed length reads "16px", which Number() turns into NaN
export const pixels = (length: string) => Number.parseFloat(length);

const insetBlock = (box: HTMLElement) => {
  const style = getComputedStyle(box);

  return {
    padding: pixels(style.paddingBlockStart) + pixels(style.paddingBlockEnd),
    border:
      pixels(style.borderBlockStartWidth) + pixels(style.borderBlockEndWidth),
  };
};

const measureBatch = (boxes: HTMLElement[]) => {
  const entries = boxes.map((box) => ({ box, ...insetBlock(box) }));

  for (const { box } of entries) {
    box.style.contentVisibility = "visible";
    box.style.contain = "layout paint style";
  }

  const measured = entries.map(({ box, padding, border }) => ({
    box,
    height: contentBlockSize(
      box.getBoundingClientRect().height,
      padding,
      border
    ),
  }));

  for (const { box, height } of measured) {
    box.style.contentVisibility = "";
    box.style.contain = "";
    box.style.containIntrinsicBlockSize = `auto ${height}px`;
    box.setAttribute(MEASURED, "");
  }
};

const isRendered = (box: HTMLElement) =>
  !(box instanceof HTMLDetailsElement && !box.open) &&
  box.getClientRects().length > 0;

const boxesAbove = () =>
  [
    ...document.querySelectorAll<HTMLElement>(
      `[${SKIPPED_BOX}]:not([${MEASURED}])`
    ),
  ]
    .filter((box) => isRendered(box) && box.getBoundingClientRect().bottom < 0)
    .toReversed();

const takeBatch = (queue: HTMLElement[]) => {
  if (queue[0] instanceof HTMLDetailsElement) {
    return queue.splice(0, 1);
  }

  let count = 1;

  while (
    count < ROW_BATCH &&
    count < queue.length &&
    !(queue[count] instanceof HTMLDetailsElement)
  ) {
    count += 1;
  }

  return queue.splice(0, count);
};

const whenIdle = (task: (deadline: IdleDeadline | undefined) => void) => {
  if ("requestIdleCallback" in window) {
    requestIdleCallback(task, { timeout: 1000 });
  } else {
    setTimeout(() => {
      task(undefined);
    }, 1);
  }
};

const forgetSize = (box: HTMLElement) => {
  box.removeAttribute(MEASURED);
  box.style.containIntrinsicBlockSize = "";
};

/** Clears recorded heights so skipped boxes above the reader are measured again after layout changes. */
export const resetSkippedSizes = () => {
  for (const box of document.querySelectorAll<HTMLElement>(`[${MEASURED}]`)) {
    forgetSize(box);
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
  let lastWidth = window.innerWidth;
  let running = false;
  let dirty = false;
  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const idleMs = () => performance.now() - lastInput;
  const quiet = () => idleMs() >= QUIET_MS;

  const schedule = () => {
    if (disposed) {
      return;
    }

    if (running) {
      dirty = true;

      return;
    }

    if (timer !== undefined) {
      return;
    }

    const wait = Math.max(QUIET_MS, QUIET_MS - idleMs() + 10);

    timer = setTimeout(() => {
      timer = undefined;
      run();
    }, wait);
  };

  const finishRun = () => {
    running = false;

    if (dirty) {
      dirty = false;
      schedule();
    }
  };

  const measureNearest = (queue: HTMLElement[]) => {
    if (disposed || queue.length === 0) {
      finishRun();

      return;
    }

    whenIdle((deadline) => {
      if (disposed) {
        running = false;

        return;
      }

      if (!quiet()) {
        finishRun();
        schedule();

        return;
      }

      let done = 0;

      while (
        queue.length > 0 &&
        quiet() &&
        (done === 0 || (deadline?.timeRemaining() ?? 0) > IDLE_MIN_MS)
      ) {
        const batch = takeBatch(queue);

        measureBatch(batch);
        done += batch.length;
      }

      if (queue.length > 0) {
        measureNearest(queue);
      } else {
        finishRun();
      }
    });
  };

  const run = () => {
    if (disposed || running) {
      return;
    }

    if (!quiet()) {
      schedule();

      return;
    }

    const queue = boxesAbove();

    if (queue.length > 0) {
      running = true;
      dirty = false;
      measureNearest(queue);
    }
  };

  const noteInput = () => {
    lastInput = performance.now();
  };

  const onResize = () => {
    if (window.innerWidth !== lastWidth) {
      lastWidth = window.innerWidth;
      resetSkippedSizes();
      schedule();
    }
  };

  // WARNING: a closed fold with a recorded `auto` size remembers its heading's height and reopens with it.
  const onToggle = ({ target }: Event) => {
    if (
      target instanceof HTMLDetailsElement &&
      !target.open &&
      target.hasAttribute(MEASURED)
    ) {
      forgetSize(target);
    }

    schedule();
  };

  for (const input of INPUTS) {
    window.addEventListener(input, noteInput, { passive: true });
  }

  window.addEventListener("scrollend", schedule);
  window.addEventListener("hashchange", schedule);
  window.addEventListener("resize", onResize);
  document.addEventListener("toggle", onToggle, { capture: true });
  schedule();

  return {
    schedule,
    stop: () => {
      disposed = true;

      if (timer !== undefined) {
        clearTimeout(timer);
      }

      for (const input of INPUTS) {
        window.removeEventListener(input, noteInput);
      }

      window.removeEventListener("scrollend", schedule);
      window.removeEventListener("hashchange", schedule);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("toggle", onToggle, { capture: true });
    },
  };
};

/** Keeps skipped boxes above the reader sized, scheduling again on `scheduleOn`. */
export const useSkippedSizes = (
  options: {
    scheduleOn?: () => readonly (object | undefined)[];
  } = {}
) => {
  let watcher: ReturnType<typeof watchFoldSizes> | undefined;

  onSettled(() => {
    watcher = watchFoldSizes();

    return () => {
      watcher?.stop();
      watcher = undefined;
    };
  });

  if (options.scheduleOn !== undefined) {
    const trigger = options.scheduleOn;

    createEffect(trigger, () => {
      watcher?.schedule();
    });
  }
};
