import { useNavigate } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import {
  Pagination,
  PaginationNext,
  PaginationPrevious,
} from "@ui-sdk/solid/pagination";
import { useShortcut } from "@ui-sdk/solid/shortcuts";
import CaretLeft from "~icons/ph/caret-left";
import CaretRight from "~icons/ph/caret-right";

import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

const DISABLED = ":is([data-disabled])";

const styles = stylex.create({
  bar: {
    gap: space.s3,
    paddingBlock: space.s3,
    alignItems: "center",
    backgroundColor: color.background,
    borderBlockStartColor: color.line,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
    display: "grid",
    gridTemplateColumns: {
      default: "minmax(0, 1fr) auto minmax(0, 1fr)",
      [media.smallPhone]: "minmax(0, 1fr) minmax(0, 1fr)",
    },
    insetBlockEnd: 0,
    marginBlockStart: "auto",
    maxInlineSize: size.measure,
    position: "sticky",
    zIndex: 5,
  },
  step: {
    borderColor: {
      [DISABLED]: color.line,
      default: color.lineStrong,
      ":hover": color.text,
    },
    gap: space.s2,
    paddingInline: { default: space.s4, [media.phone]: space.s3 },
    color: { [DISABLED]: color.textMuted, default: color.text },
    cursor: { [DISABLED]: "default", default: "pointer" },
    maxInlineSize: "100%",
  },
  next: { justifySelf: "end" },
  previous: { justifySelf: "start" },
  name: {
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  icon: { flexShrink: 0 },
  place: {
    color: color.textMuted,
    display: { default: null, [media.smallPhone]: "none" },
    fontSize: size.sm,
    fontVariantNumeric: "tabular-nums",
    whiteSpace: "nowrap",
  },
});

/**
 * The way from the pasal or BAB on the page to the ones beside it: a bar that stays at the bottom of the window, so
 * the buttons are under the same thumb whatever the length of the text, and the left and right
 * arrow keys. At either end the button stays, disabled, so the focus a reader has on it is kept.
 */
export const StepPager = <Stop extends { label: string }>(props: {
  stops: readonly Stop[];
  index: number;
  hrefOf: (stop: Stop) => string;
  /** What a step is: "Pasal", "BAB". */
  unit: string;
}) => {
  const navigate = useNavigate();
  const previous = () => props.stops[props.index - 1];
  const following = () => props.stops[props.index + 1];

  const goTo = (stop: Stop | undefined) => {
    if (stop !== undefined) {
      navigate(props.hrefOf(stop));
    }
  };

  useShortcut("arrowleft", () => {
    goTo(previous());
  });

  useShortcut("arrowright", () => {
    goTo(following());
  });

  return (
    <Pagination
      class={css(styles.bar)}
      aria-label={`${props.unit} sebelum dan sesudah`}
      page={props.index + 1}
      pageCount={props.stops.length}
      getHref={(page) => props.hrefOf(props.stops[page - 1])}
    >
      <PaginationPrevious
        class={css(button.base, styles.step, styles.previous)}
        rel="prev"
        aria-keyshortcuts="ArrowLeft"
      >
        <CaretLeft
          class={css(styles.icon)}
          width="14"
          height="14"
          aria-hidden="true"
        />
        <span class={css(accessibility.visuallyHidden)}>Sebelumnya: </span>
        <span class={css(styles.name)}>{previous()?.label ?? "Awal"}</span>
      </PaginationPrevious>
      <span class={css(styles.place)}>
        {props.index + 1} dari {props.stops.length}
      </span>
      <PaginationNext
        class={css(button.base, styles.step, styles.next)}
        rel="next"
        aria-keyshortcuts="ArrowRight"
      >
        <span class={css(accessibility.visuallyHidden)}>Berikutnya: </span>
        <span class={css(styles.name)}>{following()?.label ?? "Akhir"}</span>
        <CaretRight
          class={css(styles.icon)}
          width="14"
          height="14"
          aria-hidden="true"
        />
      </PaginationNext>
    </Pagination>
  );
};
