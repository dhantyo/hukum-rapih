/// <reference types="vite/client" />
/// <reference types="@solidjs/vite-plugin/boundary-modules" />

interface ImportMetaEnv {
  readonly CORPUS_RELEASE: string;
}

interface ScrollIntoViewOptions {
  /** Chromium 140: with "nearest", only the closest scroll container scrolls, not the page. */
  container?: "all" | "nearest";
}
