export const isPresent = (text: string | undefined | null): text is string =>
  text !== undefined && text !== null && text !== "";

/** Joins words that must stay on one line, such as a date. */
export const NO_BREAK_SPACE = "\u00A0";
