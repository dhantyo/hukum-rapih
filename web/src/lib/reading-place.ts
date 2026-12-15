import {
  createContext,
  createEffect,
  createSignal,
  createStore,
} from "solid-js";

/** Where the reader is: the BAB and the pasal under the top of the window, by element id. */
export interface Place {
  chapter?: string;
  pasal?: string;
}

/** The elements of a page that mark a place, in document order: its BAB, and its pasal with the
 * BAB each stands in. */
export interface PlaceTargets {
  chapters: readonly string[];
  pasal: readonly { id: string; chapter?: string }[];
}

/** The ids that are the place: `here[id]` is true for the BAB and the pasal being read and reads
 * nothing else, so a row that reads only its own id re-runs only when its own answer flips. */
export type Here = Readonly<Record<string, true | undefined>>;

/** The place once the targets `entered` (by id, in the order they entered the window) are in it:
 * a BAB is the chapter, a pasal is the pasal and names its BAB if it knows it. */
export const placeAfter = (
  now: Place,
  entered: readonly string[],
  targets: {
    chapters: ReadonlySet<string>;
    owner: ReadonlyMap<string, string | undefined>;
  }
) => {
  const next: Place = { ...now };

  for (const id of entered) {
    if (targets.chapters.has(id)) {
      next.chapter = id;
    }

    if (targets.owner.has(id)) {
      next.chapter = targets.owner.get(id) ?? next.chapter;
      next.pasal = id;
    }
  }

  return next;
};

/** The place as the ids that are in it, for `here`. */
export const hereOf = ({ chapter, pasal }: Place) =>
  Object.fromEntries(
    [chapter, pasal].flatMap((id) =>
      id === undefined ? [] : [[id, true as const]]
    )
  );

const BAND = "0px 0px -70% 0px";

/**
 * Follows the reader down the page. The last target to enter the top of the window is the place;
 * a pasal also names its BAB, since a BAB's heading is too small to be sure to catch when the
 * reader jumps far. Targets are looked up by id each time `targets` changes, so rows that appear
 * later (a comparison read in the browser) are followed too. Nothing runs on the server.
 *
 * `place` is the whole place, for the few readers that want it all. A row of the contents asks
 * `here[its id]` instead: reading `place()` in every row would re-run all of them (hundreds) at
 * each change of the pasal under the top of the window.
 */
export const createReadingPlace = (targets: () => PlaceTargets) => {
  const [place, setPlace] = createSignal<Place>({});
  const [here, setHere] = createStore<Record<string, true | undefined>>({});

  createEffect(targets, ({ chapters, pasal }) => {
    const chapterIds = new Set(chapters);
    const owner = new Map(pasal.map((one) => [one.id, one.chapter]));

    const observer = new IntersectionObserver(
      (entries) => {
        const now = place();

        const next = placeAfter(
          now,
          entries.flatMap((entry) =>
            entry.isIntersecting ? [entry.target.id] : []
          ),
          { chapters: chapterIds, owner }
        );

        if (next.chapter !== now.chapter || next.pasal !== now.pasal) {
          setPlace(next);
          setHere(() => hereOf(next));
        }
      },
      { rootMargin: BAND }
    );

    for (const id of [...chapters, ...owner.keys()]) {
      const target = document.querySelector(`#${id}`);

      if (target !== null) {
        observer.observe(target);
      }
    }

    return () => {
      observer.disconnect();
    };
  });

  return { place, here };
};

export const ReadingPlaceContext =
  createContext<ReturnType<typeof createReadingPlace>>();
