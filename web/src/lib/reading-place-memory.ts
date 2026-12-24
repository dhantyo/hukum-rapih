import * as v from "valibot";

import { holdAt } from "./hash-landing.ts";

const STORAGE_KEY = "hukum-rapih:place";
const LAW_TEXT = "[data-law]";
const PROBE_BELOW_HEADER = 24;
const SAVE_PAUSE_MS = 150;

const place = v.object({ path: v.string(), id: v.string(), top: v.number() });

/** Where a reader was in a law's text: the element at the top of the window and how far below the window's top edge it was. */
export type Place = v.InferOutput<typeof place>;

const places = v.record(v.string(), place);

/**
 * The element `probe` is in that carries an id, inside `text` (the law's text), or none: the
 * place to come back to, by element rather than by pixel offset.
 */
export const anchorOf = (probe: Element | null, text: Element) => {
  const found = probe?.closest("[id]") ?? null;

  return found !== null && found !== text && text.contains(found)
    ? found
    : null;
};

/** The place saved for `path` at history entry `depth`, when there is one. */
export const savedPlace = (
  saved: Readonly<Record<string, Place>>,
  depth: number | undefined,
  path: string
) => {
  const found = depth === undefined ? undefined : saved[String(depth)];

  return found?.path === path ? found : undefined;
};

const historyEntry = v.object({ _depth: v.number() });

const entryDepth = () => {
  const entry = v.safeParse(historyEntry, window.history.state);

  return entry.success ? entry.output._depth : undefined;
};

const readPlaces = () => {
  const raw = sessionStorage.getItem(STORAGE_KEY);

  const parsed = v.safeParse(
    v.pipe(v.string(), v.parseJson(), places),
    raw ?? "{}"
  );

  return parsed.success ? parsed.output : {};
};

const savePlace = () => {
  const text = document.querySelector(LAW_TEXT);
  const depth = entryDepth();

  if (text === null || depth === undefined) {
    return;
  }

  const header = Math.max(
    document.querySelector("header")?.getBoundingClientRect().bottom ?? 0,
    0
  );

  const box = text.getBoundingClientRect();

  const anchor = anchorOf(
    document.elementFromPoint(
      box.left + box.width / 2,
      header + PROBE_BELOW_HEADER
    ),
    text
  );

  const saved = readPlaces();

  const key = String(depth);

  const others = Object.fromEntries(
    Object.entries(saved).filter(([entry]) => entry !== key)
  );

  const next =
    anchor === null
      ? others
      : {
          ...others,
          [key]: {
            path: location.pathname,
            id: anchor.id,
            top: anchor.getBoundingClientRect().top,
          },
        };

  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
};

let byHistory: boolean | undefined;

const arrivedByHistory = () => {
  if (byHistory === undefined) {
    window.addEventListener("popstate", () => {
      byHistory = true;
    });
    byHistory = performance
      .getEntriesByType("navigation")
      .some(
        (entry) =>
          entry instanceof PerformanceNavigationTiming &&
          entry.type !== "navigate"
      );
  }

  return byHistory;
};

const afterRestore = (then: () => void) => {
  const run = () => {
    setTimeout(then, 0);
  };

  if (document.readyState === "complete") {
    run();
  } else {
    window.addEventListener("load", run, { once: true });
  }
};

/**
 * Keeps the reader's place in a law's text for a reload or a return by back or forward, by the
 * element at the top of the window (decision 0080). The browser and the router restore a pixel
 * offset, which the guessed heights of skipped folds (`fold-sizes.ts`) turn into another part of
 * the text; once they have, the saved element is brought back to where it was and held there
 * (`holdAt`) as folds are drawn. An address with a hash lands on the hash instead. Call once the
 * text is on the page; returns what ends it.
 */
export const keepReadingPlace = (reveal: (target: Element) => void) => {
  if (arrivedByHistory() && location.hash === "") {
    const saved = savedPlace(readPlaces(), entryDepth(), location.pathname);

    if (saved !== undefined) {
      afterRestore(() => {
        const target = document.querySelector(`#${CSS.escape(saved.id)}`);

        if (target !== null) {
          reveal(target);
          holdAt(target, saved.top);
        }
      });
    }
  }

  byHistory = false;

  let pause: ReturnType<typeof setTimeout> | undefined;

  const onScroll = () => {
    clearTimeout(pause);
    pause = setTimeout(savePlace, SAVE_PAUSE_MS);
  };

  window.addEventListener("scroll", onScroll, { passive: true });

  return () => {
    clearTimeout(pause);
    window.removeEventListener("scroll", onScroll);
  };
};
