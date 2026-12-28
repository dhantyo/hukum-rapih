import { createSignal } from "solid-js";

/** Copies text to the clipboard, and says how the last copy went for the button to show. */
export const createCopy = () => {
  const [state, setState] = createSignal<"idle" | "copied" | "failed">("idle");

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch (error) {
      if (!(error instanceof DOMException)) {
        throw error;
      }

      setState("failed");
    }
  };

  return { state, copy };
};
