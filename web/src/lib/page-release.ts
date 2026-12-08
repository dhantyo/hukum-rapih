import { isServer } from "@solidjs/web";

import { isPresent } from "./text.ts";

/** The name of the `<meta>` in the page head that carries the corpus release it was rendered from. */
export const PAGE_RELEASE_META = "corpus-release";

/**
 * The corpus release this page was rendered from, read from its head. The release is not part of
 * the scripts, so one app build serves every release: a data fix changes the pages, not the build.
 * Undefined on the server and on a page rendered without one.
 */
export const pageRelease = () => {
  const release = isServer
    ? undefined
    : document.querySelector<HTMLMetaElement>(
        `meta[name="${PAGE_RELEASE_META}"]`
      )?.content;

  return isPresent(release) ? release : undefined;
};
