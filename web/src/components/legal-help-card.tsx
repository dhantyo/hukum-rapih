import * as stylex from "@stylexjs/stylex";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectItemIndicator,
  SelectLabel,
  SelectList,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/solid/select";
import { createMemo, createSignal, For, Loading, Show } from "solid-js";
import CaretDown from "~icons/ph/caret-down";
import Check from "~icons/ph/check";

import { matchingFirms } from "../lib/law-firm-search.ts";
import { LAWYER_TOPICS } from "../lib/lawyer-topics.ts";
import type { LawyerTopic } from "../lib/lawyer-topics.ts";
import { lawFirmsUrl, legalAidUrl } from "../lib/paths.ts";
import { lawFirmsQuery, legalAidIndexQuery } from "../lib/queries.ts";
import type { LawFirmsSearch } from "../lib/schemas.ts";
import type { LegalAidIndex } from "../server/records/legal-aid.ts";
import { css } from "../styles/css.ts";
import { select } from "../styles/select.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import {
  HelpLinkList,
  LawFirmsHelpLink,
  LegalAidHelpLink,
} from "./help-links.tsx";

const styles = stylex.create({
  card: {
    padding: space.s4,
    borderColor: color.line,
    borderRadius: size.chatCard,
    borderStyle: "solid",
    borderWidth: 1,
    gap: space.s3,
    display: "grid",
    justifyItems: "start",
    marginBlockStart: space.s4,
  },
  title: { margin: 0, fontWeight: 600 },
  label: { display: "block", fontSize: size.sm, marginBlockEnd: space.s1 },
  trigger: { borderRadius: size.chatCard, minBlockSize: size.tap },
});

const LawFirmsLink = (props: { topic?: LawyerTopic; provinsi: string }) => {
  const record = createMemo(async () => await lawFirmsQuery());

  const near = () =>
    ({
      topik: props.topic ?? "",
      provinsi: props.provinsi,
    }) satisfies LawFirmsSearch;

  const search = () =>
    matchingFirms(record()?.firms ?? [], near()).length > 0
      ? near()
      : { ...near(), provinsi: "" };

  const where = () => {
    if (props.provinsi === "") {
      return "";
    }

    const found = record()?.provinces.find(
      ({ slug }) => slug === search().provinsi
    );

    return `, ${found?.name ?? "semua provinsi"}`;
  };

  const topic = () =>
    props.topic === undefined ? "Semua masalah" : LAWYER_TOPICS[props.topic];

  return (
    <LawFirmsHelpLink
      href={lawFirmsUrl(search())}
      found={`${topic()}${where()}. Berbayar.`}
    />
  );
};

const HelpLinks = (props: {
  topic?: LawyerTopic;
  province?: LegalAidIndex["provinces"][number];
}) => (
  <HelpLinkList
    legalAid={
      <Show when={props.province} fallback={<LegalAidHelpLink />}>
        {(chosen) => (
          <LegalAidHelpLink
            href={legalAidUrl(chosen().slug)}
            place={`${chosen().count} organisasi di ${chosen().name}`}
          />
        )}
      </Show>
    }
    lawFirms={
      <Loading fallback={<LawFirmsHelpLink />}>
        <LawFirmsLink
          topic={props.topic}
          provinsi={props.province?.slug ?? ""}
        />
      </Loading>
    }
  />
);

const ProvincePicker = (props: {
  provinces: LegalAidIndex["provinces"];
  topic?: LawyerTopic;
}) => {
  const [picked, setPicked] = createSignal<string | null>(null);

  const items = () =>
    props.provinces.map(({ slug, name }) => ({ value: slug, label: name }));

  const province = () => props.provinces.find(({ slug }) => slug === picked());

  return (
    <>
      <div>
        <Select
          items={items()}
          value={picked()}
          onValueChange={(next) => {
            setPicked(next);
          }}
        >
          <SelectLabel class={css(styles.label)}>
            Anda tinggal di provinsi mana?
          </SelectLabel>
          <SelectTrigger class={css(select.trigger, styles.trigger)}>
            <SelectValue placeholder="Pilih provinsi" />
            <CaretDown width="14" height="14" aria-hidden="true" />
          </SelectTrigger>
          <SelectContent class={css(select.content)}>
            <SelectList class={css(select.list)}>
              <For each={items()}>
                {(option) => (
                  <SelectItem value={option.value} class={css(select.item)}>
                    {option.label}
                    <SelectItemIndicator>
                      <Check width="14" height="14" aria-hidden="true" />
                    </SelectItemIndicator>
                  </SelectItem>
                )}
              </For>
            </SelectList>
          </SelectContent>
        </Select>
      </div>
      <HelpLinks topic={props.topic} province={province()} />
    </>
  );
};

/** Under the newest answer: free legal aid and law firms near the reader, the firms for the topic of the question (decisions 0106 and 0107). It asks the assistant nothing. */
export const LegalHelpCard = (props: { topic?: LawyerTopic }) => {
  const index = createMemo(async () => await legalAidIndexQuery());

  return (
    <aside class={css(styles.card)} aria-label="Bantuan langsung">
      <p class={css(styles.title)}>Butuh bantuan langsung?</p>
      <Loading fallback={<HelpLinks topic={props.topic} />}>
        <Show when={index()} fallback={<HelpLinks topic={props.topic} />}>
          {(record) => (
            <ProvincePicker
              provinces={record().provinces}
              topic={props.topic}
            />
          )}
        </Show>
      </Loading>
    </aside>
  );
};
