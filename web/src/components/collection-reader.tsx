import { dynamic } from "@solidjs/web";
import { Show } from "solid-js";

import { getCollectionTextView } from "../lib/collection-text-view.tsx";
import type {
  Collection,
  CollectionComparisonView,
} from "../lib/collections.ts";
import { firstToLatestHref } from "../lib/compare.ts";
import { tanggal } from "../lib/labels.ts";
import { PERATURAN_PATH, regulationsUrl } from "../lib/regulations.ts";
import { useSpanText } from "../lib/span-text.ts";
import { CollectionCompare } from "./collection-compare.tsx";
import { CollectionFacts } from "./collection-facts.tsx";
import { DocLayout } from "./doc-layout.tsx";
import { LawText } from "./law-text.tsx";
import { Toc } from "./law-toc.tsx";
import { MergedNotes } from "./merged-notes.tsx";
import { changeYears, Names, StatusRow } from "./status-row.tsx";
import { VersionStrip } from "./version-strip.tsx";

const crumbs = (version: NonNullable<Collection["merged"]>) => {
  const year = version.base.href.split("/").at(-2) ?? "";

  return [
    { href: PERATURAN_PATH, label: "Peraturan" },
    { href: regulationsUrl({ tahun: year }), label: year },
    { label: version.base.label },
  ];
};

const MergedHeadMeta = (props: {
  collection: Collection;
  version: NonNullable<Collection["merged"]>;
  compareHref?: string;
}) => {
  const current = () =>
    props.version.versions.find(
      (entry) => entry.href === props.collection.path
    );

  const by = (label: string) =>
    props.version.amendments.filter((amendment) =>
      label.includes(amendment.label)
    );

  return (
    <>
      <StatusRow
        status={props.version.status?.key}
        label={props.version.status?.label}
        changed={changeYears(props.version.versions)}
        generated
      >
        <Show when={current()} keyed>
          {(entry) => (
            <>
              <Show when={entry.date}>
                {(date) => <> · teks per {tanggal(date())}</>}
              </Show>
              <Show when={by(entry.label).length > 0}>
                {" · setelah "}
                <Names items={by(entry.label)} />
              </Show>
            </>
          )}
        </Show>
      </StatusRow>
      <VersionStrip
        versions={props.version.versions.map((version) => ({
          ...version,
          here: version.href === props.collection.path,
        }))}
        base={props.version.base.href}
        merged
        compareHref={props.compareHref}
      />
    </>
  );
};

/** A merged version of a collection on its base law's address (decision 0038). */
export const CollectionReader = (props: {
  collection: Collection;
  version: NonNullable<Collection["merged"]>;
  comparison: CollectionComparisonView | null;
  lampiran?: { law: string; names: readonly string[] };
}) => {
  const spanText = useSpanText(() => ({
    slug: props.collection.slug,
    comparison: props.comparison,
    pageDate: props.version.date,
    pageVersion: props.collection.version,
    listed: props.version.versions,
  }));

  const Served = dynamic(
    async () =>
      await getCollectionTextView(
        props.collection.slug,
        props.collection.version
      )
  );

  const comparing = () => (props.comparison?.chosen.length ?? 0) > 0;

  return (
    <DocLayout
      crumbs={crumbs(props.version)}
      eyebrow={props.version.baseTitle}
      title={props.version.title}
      subtitle={props.collection.named ? props.collection.title : undefined}
      headMeta={
        <MergedHeadMeta
          collection={props.collection}
          version={props.version}
          compareHref={
            props.comparison === null
              ? undefined
              : firstToLatestHref(props.comparison)
          }
        />
      }
      text={props.version.text}
      comparing={props.comparison?.requested === true}
      wideColumns={comparing()}
      panelLabel="Daftar isi"
      panel={
        <>
          <Toc text={props.version.text} lampiran={props.lampiran} />
          <CollectionFacts facts={props.version.facts} />
        </>
      }
    >
      <MergedNotes version={props.version} />
      {props.comparison !== null && (
        <CollectionCompare
          comparison={props.comparison}
          onDemand
          text={spanText()}
        />
      )}
      <Show when={!comparing()}>
        <LawText served={Served} />
      </Show>
    </DocLayout>
  );
};
