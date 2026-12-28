import { createLocalStorage } from "@ui-sdk/core";
import * as v from "valibot";

export const HISTORY_LIMIT = 5;

const pastSearch = v.object({
  label: v.string(),
  href: v.pipe(v.string(), v.regex(/^\/(?!\/)/u)),
});

const history = v.pipe(v.string(), v.parseJson(), v.array(pastSearch));

/** Something the reader opened from the search dialog: the words they searched, or the name of the law or pasal. */
export type PastSearch = v.InferOutput<typeof pastSearch>;

const storage = createLocalStorage("hukum-rapih:searches");

/** `past` with `opened` first, once, and only the newest kept. */
export const withSearch = (past: readonly PastSearch[], opened: PastSearch) =>
  [
    opened,
    ...past.filter(
      ({ label, href }) => label !== opened.label && href !== opened.href
    ),
  ].slice(0, HISTORY_LIMIT);

/** The searches kept in this browser, newest first; none on the server or when the browser keeps nothing. */
export const readSearches = () => {
  const saved = v.safeParse(history, storage.get());

  return saved.success ? saved.output : [];
};

export const rememberSearch = (opened: PastSearch) => {
  storage.set(JSON.stringify(withSearch(readSearches(), opened)));
};

export const forgetSearches = () => {
  storage.remove();
};
