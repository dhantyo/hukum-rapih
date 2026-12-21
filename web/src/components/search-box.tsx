import * as stylex from "@stylexjs/stylex";
import { Input, InputClear, InputGroup } from "@ui-sdk/solid/input";
import X from "~icons/ph/x";

import { PERATURAN_PATH } from "../lib/regulations.ts";
import { prefetchSearch } from "../lib/search-data.ts";
import { searchFormText } from "../lib/search-form.ts";
import { css } from "../styles/css.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";

const BOX_WIDTH = "44rem";

const styles = stylex.create({
  group: {
    maxInlineSize: BOX_WIDTH,
    position: "relative",
  },
  input: {
    font: "inherit",
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    paddingBlock: space.s3,
    appearance: "none",
    backgroundColor: color.background,
    boxSizing: "border-box",
    color: color.text,
    fontSize: size.lg,
    inlineSize: "100%",
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 1 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 2 },
    paddingInlineEnd: size.tap,
    paddingInlineStart: space.s4,
    "::-webkit-search-cancel-button": { display: "none" },
    "::placeholder": { color: color.textMuted },
  },
  clear: {
    padding: 0,
    borderColor: "transparent",
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 0,
    insetBlock: 0,
    alignItems: "center",
    backgroundColor: "transparent",
    color: color.text,
    cursor: "pointer",
    display: "flex",
    inlineSize: size.tap,
    insetInlineEnd: 0,
    justifyContent: "center",
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": -2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    position: "absolute",
  },
  icon: {
    blockSize: "1.25rem",
    inlineSize: "1.25rem",
  },
});

/**
 * The big search field. The page that holds it searches as you type and handles the submit,
 * which gets the text the form sends: Enter can come before the page has taken the last
 * keystroke, as it often does on a phone. A submit closes a phone's keyboard, which would cover
 * the results. A submit before the scripts load goes to `/peraturan/?q=`, which searches once
 * it hydrates.
 */
export const SearchBox = (props: {
  query: string;
  onQuery?: (text: string) => void;
  onSubmit?: (text: string) => void;
}) => (
  <search aria-label="Cari teks hukum">
    <form
      method="get"
      action={PERATURAN_PATH}
      onSubmit={(event) => {
        if (props.onSubmit !== undefined) {
          event.preventDefault();
          props.onSubmit(searchFormText(new FormData(event.currentTarget)));
          const field = event.currentTarget.elements.namedItem("q");

          if (field instanceof HTMLInputElement) {
            field.blur();
          }
        }
      }}
    >
      <label class={css(accessibility.visuallyHidden)} for="search-query">
        Cari
      </label>
      <InputGroup class={css(styles.group)}>
        <Input
          class={css(styles.input)}
          id="search-query"
          name="q"
          type="search"
          value={props.query}
          maxlength={200}
          autocomplete="off"
          autofocus
          placeholder="Nama singkat, nomor (4/2009), judul, atau kata dalam pasal"
          onFocus={prefetchSearch}
          onValueChange={(value) => {
            props.onQuery?.(value);
          }}
        />
        <InputClear class={css(styles.clear)} aria-label="Hapus pencarian">
          <X class={css(styles.icon)} aria-hidden="true" />
        </InputClear>
      </InputGroup>
    </form>
  </search>
);
