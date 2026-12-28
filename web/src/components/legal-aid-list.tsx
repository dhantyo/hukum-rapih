import * as stylex from "@stylexjs/stylex";
import { createMemo, createSignal, For, Show } from "solid-js";

import { matchingOrganisations } from "../lib/legal-aid-search.ts";
import type { LegalAidOrganisation } from "../server/records/legal-aid.ts";
import { css } from "../styles/css.ts";
import { field } from "../styles/field.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { ContactList } from "./contact-list.tsx";

const styles = stylex.create({
  search: {
    gap: space.s1,
    display: "grid",
    marginBlockStart: space.s5,
    maxInlineSize: size.search,
  },
  label: { fontSize: size.sm, fontWeight: 600 },
  count: {
    marginBlock: space.s3,
    color: color.textMuted,
    display: "block",
    fontSize: size.sm,
  },
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    borderBlockStartColor: color.lineStrong,
    borderBlockStartStyle: "solid",
    borderBlockStartWidth: 1,
  },
  row: {
    paddingBlock: space.s4,
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
    overflowWrap: "anywhere",
  },
  name: { margin: 0, fontSize: size.base },
  address: { margin: 0, marginBlockStart: space.s1, maxWidth: size.measure },
  accreditation: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.sm,
    marginBlockStart: space.s1,
  },
});

const Organisation = (props: { organisation: LegalAidOrganisation }) => (
  <li class={css(styles.row)}>
    <h2 class={css(styles.name)}>{props.organisation.name}</h2>
    <p class={css(styles.address)}>{props.organisation.address}</p>
    <ContactList
      phones={props.organisation.phones}
      email={props.organisation.email}
    />
    <p class={css(styles.accreditation)}>
      Akreditasi {props.organisation.accreditation}
    </p>
  </li>
);

/** One province's legal aid organisations in the order of BPHN's list, with a field that narrows them to a city or a name. */
export const LegalAidList = (props: {
  organisations: readonly LegalAidOrganisation[];
}) => {
  const [typed, setTyped] = createSignal("");

  const found = createMemo(() =>
    matchingOrganisations(props.organisations, typed())
  );

  return (
    <>
      <search class={css(styles.search)}>
        <label class={css(styles.label)} for="cari-bantuan">
          Cari kota atau nama
        </label>
        <input
          class={css(field.base)}
          id="cari-bantuan"
          type="search"
          autocomplete="off"
          value={typed()}
          onInput={(event) => {
            setTyped(event.currentTarget.value);
          }}
        />
      </search>
      <output class={css(styles.count)}>
        <Show
          when={found().length > 0}
          fallback="Tidak ada organisasi yang cocok. Coba kata lain, atau kosongkan pencarian."
        >
          {found().length} organisasi
        </Show>
      </output>
      <ul class={css(styles.list)}>
        <For each={found()}>
          {(organisation) => <Organisation organisation={organisation} />}
        </For>
      </ul>
    </>
  );
};
