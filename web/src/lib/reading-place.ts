import {
  createContext,
  createEffect,
  createSignal,
  createStore,
} from "solid-js";

/** The BAB being read: the last of `chapters` (ids, in document order) whose heading is `above`
 * the line, or none while the reader is still above the first. */
export const chapterAt = (
  chapters: readonly string[],
  above: ReadonlySet<string>
) => chapters.findLast((id) => above.has(id));

/** How far down the window the reading line is, as a share of its height: the BAB being read is the last whose heading is above it. */
export const READING_LINE = 0.3;

const ABOVE_LINE = `100000% 0px -${(1 - READING_LINE) * 100}% 0px`;

/** The BAB being read as a key: `here[id]` is true for it and reads nothing else, so a row that
 * reads only its own id re-runs only when its own answer flips. */
export type Here = Readonly<Record<string, true | undefined>>;

const followChapters = (
  ids: readonly string[],
  report: (chapter: string | undefined) => void
) => {
  const above = new Set<string>();
  const bound = new Map<string, Element>();
  let reported: string | undefined;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const { target, isIntersecting } of entries) {
        if (target === bound.get(target.id)) {
          if (isIntersecting) {
            above.add(target.id);
          } else {
            above.delete(target.id);
          }
        }
      }

      const next = chapterAt(ids, above);

      if (next !== reported) {
        reported = next;
        report(next);
      }
    },
    { rootMargin: ABOVE_LINE }
  );

  const bind = () => {
    for (const id of ids) {
      const target = document.querySelector(`#${CSS.escape(id)}`);

      if (target !== null && target !== bound.get(id)) {
        observer.unobserve(bound.get(id) ?? target);
        above.delete(id);
        bound.set(id, target);
        observer.observe(target);
      }
    }
  };

  const redrawn = new MutationObserver(bind);
  bind();
  redrawn.observe(document.body, { childList: true, subtree: true });

  return () => {
    redrawn.disconnect();
    observer.disconnect();
  };
};

/**
 * The BAB the reader is in, by element id (`undefined` before the first), for the BAB headings
 * `chapters` lists in document order. A heading is looked up again whenever the page's elements
 * change, so a text that arrives or is drawn again later (a draft's text, a comparison read in the
 * browser) is followed too. Nothing runs on the server.
 *
 * `place` is the whole place, for the few readers that want it. A row of the contents reads
 * `here[its id]` instead: with `place` read by every row, each change would re-run them all
 * (decision 0053 has the measurement).
 */
export const createReadingPlace = (chapters: () => readonly string[]) => {
  const [place, setPlace] = createSignal<string | undefined>();
  const [here, setHere] = createStore<Record<string, true | undefined>>({});

  createEffect(chapters, (ids) =>
    followChapters(ids, (chapter) => {
      setPlace(chapter);
      setHere(() => (chapter === undefined ? {} : { [chapter]: true }));
    })
  );

  return { place, here };
};

export const ReadingPlaceContext =
  createContext<ReturnType<typeof createReadingPlace>>();
