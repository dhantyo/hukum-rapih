import type { StartMiddleware } from "@solidjs/vite-plugin";

import { hasCorpus, readActiveRelease } from "../corpus.ts";

declare module "@solidjs/web" {
  interface RequestEventLocals {
    pageRelease?: string;
  }
}

/** Reads the release before the render, so the document head can name it (`lib/page-release.ts`). */
export const pageRelease: StartMiddleware = async (event, proceed) => {
  if (hasCorpus()) {
    event.locals.pageRelease = await readActiveRelease();
  }

  return await proceed();
};
