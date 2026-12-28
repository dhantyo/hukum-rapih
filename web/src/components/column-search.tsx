import * as stylex from "@stylexjs/stylex";
import { createEffect, onCleanup } from "solid-js";

import { css } from "../styles/css.ts";
import { field } from "../styles/field.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";
import { FilterSelect } from "./filter-select.tsx";
import type { FilterOption } from "./filter-select.tsx";

const TYPING_PAUSE = 200;

// WARNING: keep in step with the columns of `LawRowItem` in `law-row.tsx`, whose heads these are.
const COLUMNS = "10rem minmax(0, 1fr) auto";

const styles = stylex.create({
  row: {
    gridTemplateAreas: {
      default: '"nomor judul status"',
      [media.phone]: '"nomor status" "judul judul"',
    },
    columnGap: { default: space.s4, [media.phone]: space.s3 },
    display: "grid",
    gridTemplateColumns: {
      default: COLUMNS,
      [media.phone]: "minmax(0, 1fr) minmax(0, 1fr)",
    },
    marginBlockEnd: space.s3,
    marginBlockStart: space.s4,
    rowGap: space.s3,
  },
  nomor: { gridArea: "nomor" },
  judul: { gridArea: "judul" },
  status: { gridArea: "status" },
  label: {
    color: color.textMuted,
    display: "block",
    fontSize: size.xs,
    fontWeight: 600,
    marginBlockEnd: space.s1,
  },
  input: {
    paddingBlock: space.s1,
    fontSize: size.base,
    inlineSize: "100%",
    minBlockSize: { default: space.s6, [media.phone]: size.tap },
  },
});

const labelClass = css(styles.label);

const TextField = (props: {
  label: string;
  placeholder: string;
  value: string;
  onSearch: (text: string) => void;
}) => {
  let input!: HTMLInputElement;
  let pause: ReturnType<typeof setTimeout> | undefined;

  createEffect(
    () => props.value,
    (value) => {
      // WARNING: the address follows the typing a moment later, so writing it back would erase the newest letters.
      if (document.activeElement !== input) {
        input.value = value;
      }
    }
  );

  onCleanup(() => {
    clearTimeout(pause);
  });

  return (
    <label>
      <span class={labelClass}>{props.label}</span>
      <input
        class={css(field.base, styles.input)}
        type="search"
        placeholder={props.placeholder}
        maxlength={200}
        autocomplete="off"
        ref={(element: HTMLInputElement) => {
          input = element;
        }}
        onInput={() => {
          clearTimeout(pause);

          pause = setTimeout(() => {
            props.onSearch(input.value);
          }, TYPING_PAUSE);
        }}
      />
    </label>
  );
};

/** The heads of the list's columns, each with its own search: text for the number and the title, a picker for the status. */
export const ColumnSearch = (props: {
  nomor: string;
  judul: string;
  status: string;
  statusOptions: readonly FilterOption[];
  onChange: (next: { nomor?: string; judul?: string; status?: string }) => void;
}) => (
  <search class={css(styles.row)} aria-label="Cari di kolom">
    <div class={css(styles.nomor)}>
      <TextField
        label="Nomor"
        placeholder="Cari nomor…"
        value={props.nomor}
        onSearch={(nomor) => {
          props.onChange({ nomor });
        }}
      />
    </div>
    <div class={css(styles.judul)}>
      <TextField
        label="Judul"
        placeholder="Cari judul…"
        value={props.judul}
        onSearch={(judul) => {
          props.onChange({ judul });
        }}
      />
    </div>
    <div class={css(styles.status)}>
      <FilterSelect
        label="Status"
        labelClass={labelClass}
        allLabel="Semua status"
        options={props.statusOptions}
        value={props.status}
        onPick={(status) => {
          props.onChange({ status });
        }}
      />
    </div>
  </search>
);
