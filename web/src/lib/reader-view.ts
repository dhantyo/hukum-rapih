import { createContext, createSignal } from "solid-js";

import type { TextOutline } from "./text-outline.ts";

/** The text of the page on screen, if it has one: the header's settings (the gear) offer the parts it has. */
export const createReaderView = () => createSignal<TextOutline | undefined>();

export const ReaderViewContext =
  createContext<ReturnType<typeof createReaderView>>();
