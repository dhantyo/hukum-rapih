/** Scrolls `row` sideways so that its link with `aria-current="true"` stands in the middle; the page itself does not scroll. */
export const centreCurrent = (row: HTMLElement) => {
  const current = row.querySelector<HTMLElement>('[aria-current="true"]');

  if (current !== null) {
    row.scrollLeft =
      current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2;
  }
};
