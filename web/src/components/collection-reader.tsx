import { Show } from "solid-js";

import type {
  Collection,
  CollectionComparisonView,
} from "../lib/collections.ts";
import { useSpanText } from "../lib/span-text.ts";
import { CollectionCompare, firstToLatestHref } from "./collection-compare.tsx";
import { CollectionFacts } from "./collection-facts.tsx";
import { DocLayout } from "./doc-layout.tsx";
import { LawText } from "./law-text.tsx";
import { Toc } from "./law-toc.tsx";
import { MergedNotes } from "./merged-notes.tsx";
import { changeYears, StatusRow } from "./status-row.tsx";
import { VersionStrip } from "./version-strip.tsx";

const crumbs = (version: NonNullable<Collection["merged"]>) => {
  const year = version.base.href.split("/").at(-2) ?? "";

  return [
    { href: "/uu/", label: "Peraturan" },
    { href: `/uu/tahun/${year}/`, label: year },
    { label: version.base.label },
  ];
};

const MergedHeadMeta = (props: {
  collection: Collection;
  version: NonNullable<Collection["merged"]>;
  compareHref?: string;
}) => (
  <>
    <StatusRow
      status={props.version.status?.key}
      label={props.version.status?.label}
      changed={changeYears(props.version.versions)}
      generated
    />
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

/** A merged version of a collection on its base law's address (decision 0031). */
export const CollectionReader = (props: {
  collection: Collection;
  version: NonNullable<Collection["merged"]>;
  comparison: CollectionComparisonView | null;
}) => {
  const spanText = useSpanText(() => ({
    slug: props.collection.slug,
    comparison: props.comparison,
    pageDate: props.version.date,
    pageText: props.version.text,
    listed: props.version.versions,
  }));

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
      panelLabel="Daftar isi"
      panel={
        <>
          <Toc text={props.version.text} />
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
        <LawText
          text={props.version.text}
          notes={props.version.notes}
          citation={{
            cite: props.version.base.label,
            asOf: props.version.date,
          }}
        />
      </Show>
    </DocLayout>
  );
};
