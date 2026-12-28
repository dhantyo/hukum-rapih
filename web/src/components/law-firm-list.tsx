import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";
import Globe from "~icons/ph/globe";

import type { LawyerTopic } from "../lib/lawyer-topics.ts";
import type { LawFirm, LawFirmOffice } from "../server/records/law-firms.ts";
import { button } from "../styles/button.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { accessibility } from "../styles/visually-hidden.ts";
import { ContactList } from "./contact-list.tsx";

const styles = stylex.create({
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
  head: {
    gap: space.s3,
    alignItems: "start",
    display: "flex",
    justifyContent: "space-between",
  },
  name: { margin: 0, fontSize: size.md },
  site: { gap: space.s2, flexShrink: 0 },
  icon: { blockSize: size.chatIcon, inlineSize: size.chatIcon },
  match: { margin: 0, marginBlockStart: space.s1 },
  offices: {
    margin: 0,
    padding: 0,
    gap: space.s4,
    listStyle: "none",
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 18rem), 1fr))",
    marginBlockStart: space.s3,
  },
  city: { margin: 0, fontSize: size.base },
  address: { margin: 0, maxWidth: size.measure },
  areas: {
    color: color.textMuted,
    fontSize: size.sm,
    marginBlockStart: space.s3,
  },
  summary: { paddingBlock: space.s2, cursor: "pointer" },
  areaList: { margin: 0, maxWidth: size.measure },
  checked: {
    margin: 0,
    color: color.textMuted,
    fontSize: size.sm,
    marginBlockStart: space.s2,
  },
});

const Office = (props: { office: LawFirmOffice }) => (
  <li>
    <h3 class={css(styles.city)}>{props.office.city}</h3>
    <Show when={props.office.address}>
      {(address) => <p class={css(styles.address)}>{address()}</p>}
    </Show>
    <ContactList
      phones={props.office.phones}
      whatsapp={props.office.whatsapp}
      email={props.office.email}
    />
  </li>
);

const Firm = (props: { firm: LawFirm; topic: LawyerTopic | "" }) => {
  const matched = () =>
    props.firm.topics.find(({ topic }) => topic === props.topic)?.area;

  return (
    <li class={css(styles.row)}>
      <div class={css(styles.head)}>
        <h2 class={css(styles.name)}>{props.firm.name}</h2>
        <a
          class={css(linkStyles.base, button.base, styles.site)}
          href={props.firm.website}
        >
          <Globe class={css(styles.icon)} aria-hidden="true" />
          Buka situs
          <span class={css(accessibility.visuallyHidden)}>
            {props.firm.name}
          </span>
        </a>
      </div>
      <Show when={matched()}>
        {(area) => <p class={css(styles.match)}>Bidang yang cocok: {area()}</p>}
      </Show>
      <ul class={css(styles.offices)} aria-label="Kantor">
        <For each={props.firm.offices}>
          {(office) => <Office office={office} />}
        </For>
      </ul>
      <details class={css(styles.areas)}>
        <summary class={css(styles.summary)}>
          Semua bidang ({props.firm.practiceAreas.length})
        </summary>
        <p class={css(styles.areaList)}>
          {props.firm.practiceAreas.join(" · ")}
        </p>
      </details>
      <p class={css(styles.checked)}>
        Dari situs kantor ini, {props.firm.checkedLabel}
      </p>
    </li>
  );
};

/** Law firms in the order of the record, each with its offices. With a topic, it names the firm's own practice area for it. */
export const LawFirmList = (props: {
  firms: readonly LawFirm[];
  topic: LawyerTopic | "";
}) => (
  <ul class={css(styles.list)}>
    <For each={props.firms}>
      {(firm) => <Firm firm={firm} topic={props.topic} />}
    </For>
  </ul>
);
