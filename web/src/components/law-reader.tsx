import * as stylex from "@stylexjs/stylex";
import { For, Show } from "solid-js";

import type { LawComparison } from "../lib/compare.ts";
import { tanggal } from "../lib/labels.ts";
import { hasMergedVersion } from "../lib/paths.ts";
import { outlineOf } from "../lib/text-outline.ts";
import { isPresent } from "../lib/text.ts";
import { lawHeading } from "../lib/titles.ts";
import type { Family, LawRecord } from "../server/records/law.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { columnsHref, CompareBar } from "./compare-bar.tsx";
import { ComparisonFailure } from "./comparison-failure.tsx";
import { DocLayout } from "./doc-layout.tsx";
import { Facts } from "./law-panel.tsx";
import { LawText } from "./law-text.tsx";
import { Toc } from "./law-toc.tsx";
import { changeYears, Names, StatusRow } from "./status-row.tsx";
import { VersionStrip } from "./version-strip.tsx";

const styles = stylex.create({
  notice: {
    paddingBlock: space.s1,
    borderInlineStartColor: color.lineStrong,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    boxSizing: "border-box",
    marginBlockEnd: space.s4,
    maxInlineSize: size.measure,
    paddingInlineStart: space.s4,
  },
  paragraph: { margin: 0 },
  button: {
    borderColor: color.lineStrong,
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    paddingBlock: space.s2,
    paddingInline: space.s4,
    textDecoration: "none",
    display: "inline-block",
    marginBlockStart: space.s2,
  },
});

const missingReason = {
  ocr: "PDF resminya berupa hasil pindaian tanpa lapisan teks; teksnya akan diambil dengan OCR.",
  unparsed:
    "Struktur PDF resminya belum bisa dibaca dengan benar; kami tidak menampilkan teks yang mungkin keliru.",
  pending: "PDF resminya belum diproses.",
} as const;

const crumbs = (law: LawRecord) => [
  { href: "/uu/", label: "Peraturan" },
  { href: `/uu/tahun/${law.year}/`, label: String(law.year) },
  { label: law.cite },
];

const familyBase = (law: LawRecord, family: Family) =>
  family.isBase
    ? law.path
    : (family.steps.find((step) => step.kind === "pokok")?.href ?? law.path);

const FamilyStrip = (props: { law: LawRecord; family: Family }) => {
  const base = () => familyBase(props.law, props.family);
  const merged = () => hasMergedVersion(props.family.versions);

  return (
    <VersionStrip
      versions={props.family.versions.map((version) => ({
        ...version,
        missing: version.kind === "missing",
      }))}
      base={base()}
      merged={merged()}
      compareHref={
        props.family.comparable && props.law.text !== null ? "?v=" : undefined
      }
    />
  );
};

const HeadMeta = (props: { law: LawRecord }) => (
  <>
    <StatusRow
      status={props.law.status}
      label={props.law.statusLabel ?? props.law.status}
      revokedBy={props.law.revokedBy}
      changed={changeYears(props.law.family?.versions ?? [])}
    >
      <Show when={props.law.date}>
        {(date) => <> · ditetapkan {tanggal(date())}</>}
      </Show>
      <For each={props.law.relations}>
        {(relation) => (
          <>
            {` · ${relation.verb} `}
            <Names items={[relation]} />
          </>
        )}
      </For>
    </StatusRow>
    <Show when={props.law.family}>
      {(family) => (
        <Show when={family().versions.length > 0}>
          <FamilyStrip law={props.law} family={family()} />
        </Show>
      )}
    </Show>
  </>
);

const Panel = (props: { law: LawRecord; comparison?: LawComparison }) => (
  <>
    <Show when={props.law.text}>
      {(text) => <Toc text={outlineOf(text())} comparison={props.comparison} />}
    </Show>
    <Facts
      title="Keterangan"
      facts={[
        {
          label: "Ditetapkan",
          value: isPresent(props.law.date)
            ? `${tanggal(props.law.date)}${isPresent(props.law.place) ? `, ${props.law.place}` : ""}`
            : null,
        },
        { label: "Oleh", value: props.law.official },
        { label: "Pemrakarsa", value: props.law.initiator },
      ]}
    />
    <Facts
      title="Sumber"
      facts={[
        {
          label: "Halaman resmi",
          value: props.law.sourceName,
          href: props.law.source,
        },
        {
          label: "PDF resmi",
          value: isPresent(props.law.pdf) ? "Unduh PDF" : null,
          href: props.law.pdf,
        },
        {
          label: "Salinan arsip",
          value: isPresent(props.law.archive) ? "archive.org" : null,
          href: props.law.archive,
        },
      ]}
    />
  </>
);

const summaryOf = (comparison: LawComparison) => {
  if (comparison.unknown) {
    return "Versi yang diminta tidak dikenal.";
  }

  return new Set(comparison.chosen).size < 2
    ? "Dua versi yang sama."
    : `${comparison.rows.length} pasal berbeda`;
};

const LawCompareBar = (props: { comparison: LawComparison }) => (
  <CompareBar
    versions={props.comparison.versions}
    ids={
      props.comparison.chosen.length > 0
        ? props.comparison.chosen
        : [
            props.comparison.versions[0]?.id ?? "",
            props.comparison.versions.at(-1)?.id ?? "",
          ]
    }
    href={columnsHref}
    action="./"
    summary={summaryOf(props.comparison)}
    sticky
    onlyChanged
    closable
  />
);

const Body = (props: { law: LawRecord; comparison?: LawComparison }) => (
  <>
    <Show
      when={props.law.text}
      fallback={
        <div class={css(styles.notice)}>
          <p class={css(styles.paragraph)}>
            <strong>Teks belum tersedia.</strong>
          </p>
          <p class={css(styles.paragraph)}>
            {missingReason[props.law.missingText ?? "pending"]}
          </p>
          <Show when={props.law.pdf}>
            {(pdf) => (
              <a class={css(styles.button, linkStyles.base)} href={pdf()}>
                Buka PDF resmi
              </a>
            )}
          </Show>
        </div>
      }
    >
      {(text) => (
        <>
          <Show when={props.comparison}>
            {(comparison) => (
              <>
                <LawCompareBar comparison={comparison()} />
                <ComparisonFailure comparison={comparison()} />
              </>
            )}
          </Show>
          <LawText
            text={text() ?? undefined}
            notes={props.law.notes}
            comparison={props.comparison}
          />
        </>
      )}
    </Show>
  </>
);

export const LawReader = (props: {
  law: LawRecord;
  comparison?: LawComparison;
}) => {
  const text = () => props.law.text;

  return (
    <DocLayout
      crumbs={crumbs(props.law)}
      eyebrow={props.law.title}
      title={lawHeading(props.law)}
      headMeta={<HeadMeta law={props.law} />}
      text={props.law.text === null ? undefined : outlineOf(props.law.text)}
      panelLabel={text() ? "Daftar isi" : "Keterangan"}
      panel={<Panel law={props.law} comparison={props.comparison} />}
      comparing={props.comparison !== undefined}
    >
      <Body law={props.law} comparison={props.comparison} />
    </DocLayout>
  );
};
