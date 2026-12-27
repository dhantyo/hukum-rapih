let waiting = false;

/** The search dialog leads to other results: their heading takes the focus once they are shown. */
export const focusNextResults = () => {
  waiting = true;
};

/** Focuses the heading of the results if the search dialog led to them, so a screen reader says what was searched; a page opened by its address keeps its focus. */
export const focusResults = (heading: HTMLElement | undefined) => {
  if (waiting) {
    waiting = false;
    heading?.focus({ preventScroll: true });
  }
};
