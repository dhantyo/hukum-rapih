import { dynamic } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { createMemo, createSignal, Match, Show, Switch } from "solid-js";

import { getCollectionTextView } from "../lib/collection-text-view.tsx";
import { chaptersOfText } from "../lib/compare-span.ts";
import { columnsHref } from "../lib/compare.ts";
import type { LawComparison } from "../lib/compare.ts";
import { isKind, ofKind } from "../lib/document-view.ts";
import type { DocumentBody as Body } from "../lib/document-view.ts";
import { getDraftTextView } from "../lib/draft-text-view.tsx";
import type { ComparedLaw } from "../lib/law-page.ts";
import { getLawTextView } from "../lib/law-text-view.tsx";
import { useSpanText } from "../lib/span-text.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { onlyChanged } from "../styles/markers.stylex.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { CollectionCompare } from "./collection-compare.tsx";
import { CompareBar } from "./compare-bar.tsx";
import { ComparisonFailure } from "./comparison-failure.tsx";
import { DraftCompare } from "./draft-compare.tsx";
import { DraftDocuments } from "./draft-documents.tsx";
import { DraftStages } from "./draft-stages.tsx";
import { LawText } from "./law-text.tsx";
import { MergedNotes } from "./merged-notes.tsx";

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
  draftNotice: {
    paddingBlock: space.s1,
    borderInlineStartColor: color.lineStrong,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    boxSizing: "border-box",
    fontSize: size.sm,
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
  loading: { color: color.textMuted, fontSize: size.sm },
});

const missingReason = {
  ocr: "PDF resminya berupa hasil pindaian tanpa lapisan teks; teksnya akan diambil dengan OCR.",
  unparsed:
    "Struktur PDF resminya belum bisa dibaca dengan benar; kami tidak menampilkan teks yang mungkin keliru.",
  pending: "PDF resminya belum diproses.",
} as const;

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

const OwnText = (props: {
  path: string;
  compared?: ComparedLaw;
  onlyChanged?: boolean;
}) => {
  const Served = dynamic(async () => await getLawTextView(props.path));

  return (
    <LawText
      text={props.compared?.text}
      notes={props.compared?.notes}
      comparison={props.compared?.comparison}
      onlyChanged={props.onlyChanged}
      served={Served}
    />
  );
};

const Missing = (props: { body: Extract<Body, { kind: "missing" }> }) => (
  <div class={css(styles.notice)}>
    <p class={css(styles.paragraph)}>
      <strong>Teks belum tersedia.</strong>
    </p>
    <p class={css(styles.paragraph)}>{missingReason[props.body.reason]}</p>
    <Show when={props.body.pdf}>
      {(pdf) => (
        <a class={css(styles.button, linkStyles.base)} href={pdf()}>
          Buka PDF resmi
        </a>
      )}
    </Show>
  </div>
);

const LawBody = (props: {
  body: Extract<Body, { kind: "missing" | "law-text" }>;
}) => {
  const comparing = createMemo(
    () => isKind(props.body, "law-text") && props.body.compared !== undefined
  );

  const [onlyChangedOn, setOnlyChangedOn] = createSignal(() => {
    comparing();

    return false;
  });

  return (
    <div
      class={css(onlyChanged)}
      data-cmp-only-on={comparing() && onlyChangedOn() ? "" : undefined}
    >
      <Switch>
        <Match when={ofKind(props.body, "missing")}>
          {(missing) => <Missing body={missing()} />}
        </Match>
        <Match when={ofKind(props.body, "law-text")}>
          {(text) => (
            <>
              <Show when={text().compared?.comparison}>
                {(comparison) => (
                  <>
                    <LawCompareBar
                      comparison={comparison()}
                      onlyChanged={onlyChangedOn()}
                      onOnlyChanged={(next) => {
                        setOnlyChangedOn(next);
                      }}
                    />
                    <ComparisonFailure comparison={comparison()} />
                  </>
                )}
              </Show>
              <OwnText
                path={text().path}
                compared={text().compared}
                onlyChanged={onlyChangedOn()}
              />
            </>
          )}
        </Match>
      </Switch>
    </div>
  );
};

const MergedBody = (props: {
  body: Extract<Body, { kind: "merged-text" }>;
}) => {
  const spanText = useSpanText(() => ({
    slug: props.body.collection.slug,
    comparison: props.body.comparison,
    pageDate: props.body.collection.merged.date,
    pageVersion: props.body.collection.version,
    listed: props.body.collection.merged.versions,
  }));

  const Served = dynamic(
    async () =>
      await getCollectionTextView(
        props.body.collection.slug,
        props.body.collection.version
      )
  );

  const comparing = () => (props.body.comparison?.chosen.length ?? 0) > 0;

  const chapters = createMemo(() =>
    chaptersOfText(props.body.collection.merged.text)
  );

  return (
    <>
      <Show when={!comparing()}>
        <MergedNotes version={props.body.collection.merged} />
      </Show>
      {props.body.comparison !== null && (
        <CollectionCompare
          comparison={props.body.comparison}
          onDemand
          text={spanText()}
          chapters={chapters()}
        />
      )}
      <Show when={!comparing()}>
        <LawText served={Served} />
      </Show>
    </>
  );
};

const Loading = (props: { loading: boolean }) => (
  <Show when={props.loading}>
    <output class={css(styles.loading)}>Memuat perbandingan…</output>
  </Show>
);

const DraftTextBody = (props: {
  body: Extract<Body, { kind: "draft-text" }>;
}) => {
  const Served = dynamic(
    async () => await getDraftTextView(props.body.slug, props.body.id)
  );

  return (
    <>
      <Loading loading={props.body.loading} />
      <p class={css(styles.draftNotice)}>
        Teks diambil otomatis dari PDF dan bisa memuat kesalahan baca; PDF-nya
        yang berlaku.
      </p>
      <LawText served={Served} />
    </>
  );
};

const DraftIndexBody = (props: {
  body: Extract<Body, { kind: "draft-index" }>;
}) => (
  <>
    <Loading loading={props.body.loading} />
    <h2>Perjalanan</h2>
    <DraftStages stages={props.body.stages} />
    <h2>Dokumen dan versi</h2>
    <DraftDocuments slug={props.body.slug} documents={props.body.documents} />
  </>
);

/** What a document page holds under its head: draws the kind of `body` the view names. */
export const DocumentBody = (props: { body: Body }) => (
  <Switch>
    <Match
      when={
        isKind(props.body, "missing") || isKind(props.body, "law-text")
          ? props.body
          : undefined
      }
    >
      {(body) => <LawBody body={body()} />}
    </Match>
    <Match when={ofKind(props.body, "merged-text")}>
      {(body) => <MergedBody body={body()} />}
    </Match>
    <Match when={ofKind(props.body, "draft-text")}>
      {(body) => <DraftTextBody body={body()} />}
    </Match>
    <Match when={ofKind(props.body, "draft-compare")}>
      {(body) => (
        <>
          <Loading loading={body().loading} />
          <DraftCompare comparison={body().comparison} text={body().text} />
        </>
      )}
    </Match>
    <Match when={ofKind(props.body, "draft-index")}>
      {(body) => <DraftIndexBody body={body()} />}
    </Match>
  </Switch>
);
