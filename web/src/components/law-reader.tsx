import { dynamic } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { createMemo, createSignal, For, Show } from "solid-js";

import { columnsHref } from "../lib/compare.ts";
import type { LawComparison } from "../lib/compare.ts";
import { tanggal } from "../lib/labels.ts";
import type { ComparedLaw } from "../lib/law-page.ts";
import { getLawTextView } from "../lib/law-text-view.tsx";
import type { OutlinedLaw } from "../lib/laws.ts";
import { hasMergedVersion } from "../lib/paths.ts";
import { PERATURAN_PATH, regulationsUrl } from "../lib/regulations.ts";
import { isPresent } from "../lib/text.ts";
import { lawHeading } from "../lib/titles.ts";
import type { Family } from "../server/records/law.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { onlyChanged } from "../styles/markers.stylex.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { CompareBar } from "./compare-bar.tsx";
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

const crumbs = (law: OutlinedLaw) => [
  { href: PERATURAN_PATH, label: "Peraturan" },
  {
    href: regulationsUrl({ tahun: String(law.year) }),
    label: String(law.year),
  },
  { label: law.cite },
];

const familyBase = (law: OutlinedLaw, family: Family) =>
  family.isBase
    ? law.path
    : (family.steps.find((step) => step.kind === "pokok")?.href ?? law.path);

const FamilyStrip = (props: { law: OutlinedLaw; family: Family }) => {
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

const HeadMeta = (props: { law: OutlinedLaw }) => (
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

const Panel = (props: { law: OutlinedLaw; comparison?: LawComparison }) => (
  <>
    <Show when={props.law.text}>
      {(text) => (
        <Toc
          text={text()}
          comparison={props.comparison}
          lampiran={{
            law: props.law.path,
            names: props.law.lampiran ?? [],
          }}
        />
      )}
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

const LawCompareBar = (props: {
  comparison: LawComparison;
  onlyChanged: boolean;
  onOnlyChanged: (onlyChanged: boolean) => void;
}) => (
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
    summary={summaryOf(props.comparison)}
    sticky
    onlyChanged={props.onlyChanged}
    onOnlyChanged={props.onOnlyChanged}
    closable
  />
);

const OwnText = (props: { path: string; compared?: ComparedLaw }) => {
  const Served = dynamic(async () => await getLawTextView(props.path));

  return (
    <LawText
      text={props.compared?.text}
      notes={props.compared?.notes}
      comparison={props.compared?.comparison}
      served={Served}
    />
  );
};

const Body = (props: {
  law: OutlinedLaw;
  compared?: ComparedLaw;
  onlyChanged: boolean;
  onOnlyChanged: (onlyChanged: boolean) => void;
}) => (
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
      <Show when={props.compared?.comparison}>
        {(comparison) => (
          <>
            <LawCompareBar
              comparison={comparison()}
              onlyChanged={props.onlyChanged}
              onOnlyChanged={props.onOnlyChanged}
            />
            <ComparisonFailure comparison={comparison()} />
          </>
        )}
      </Show>
      <OwnText path={props.law.path} compared={props.compared} />
    </Show>
  </>
);

export const LawReader = (props: {
  law: OutlinedLaw;
  compared?: ComparedLaw;
}) => {
  const text = () => props.law.text;
  const comparing = createMemo(() => props.compared !== undefined);

  const [onlyChangedOn, setOnlyChangedOn] = createSignal(() => {
    comparing();

    return false;
  });

  return (
    <DocLayout
      crumbs={crumbs(props.law)}
      eyebrow={props.law.title}
      title={lawHeading(props.law)}
      headMeta={<HeadMeta law={props.law} />}
      text={text() ?? undefined}
      panelLabel={text() ? "Daftar isi" : "Keterangan"}
      panel={<Panel law={props.law} comparison={props.compared?.comparison} />}
      comparing={comparing()}
    >
      <div
        class={css(onlyChanged)}
        data-cmp-only-on={comparing() && onlyChangedOn() ? "" : undefined}
      >
        <Body
          law={props.law}
          compared={props.compared}
          onlyChanged={onlyChangedOn()}
          onOnlyChanged={(next) => {
            setOnlyChangedOn(next);
          }}
        />
      </div>
    </DocLayout>
  );
};
