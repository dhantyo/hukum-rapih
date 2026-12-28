const MARGIN = 16;
const MIN_WIDTH = 544;

/**
 * Where the search dialog opens, in px: over the button that opened it, with the same left edge
 * and top, at least `MIN_WIDTH` wide and always inside a window `room` wide.
 */
export const placeOver = (
  button: { left: number; top: number; width: number },
  room: number
) => {
  const width = Math.min(Math.max(button.width, MIN_WIDTH), room - 2 * MARGIN);

  return {
    left: Math.max(MARGIN, Math.min(button.left, room - MARGIN - width)),
    top: Math.max(MARGIN / 2, button.top),
    width,
  };
};
