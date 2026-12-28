import { dynamic } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { createMemo, Match, Show, Switch } from "solid-js";

import { getCollectionTextView } from "../lib/collection-text-view.tsx";
import { chaptersOfText } from "../lib/compare-span.ts";
import { ofKind } from "../lib/document-view.ts";
import type { DocumentBody as Body } from "../lib/document-view.ts";
import { getDraftTextView } from "../lib/draft-text-view.tsx";
import { getLawTextView } from "../lib/law-text-view.tsx";
import { useSpanText } from "../lib/span-text.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { CollectionCompare } from "./collection-compare.tsx";
import { DraftCompare } from "./draft-compare.tsx";
import { DraftDocuments } from "./draft-documents.tsx";
import { DraftStages } from "./draft-stages.tsx";
import { LampiranHeads } from "./lampiran-heads.tsx";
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
    margin: 0,
    paddingBlock: space.s1,
    borderInlineStartColor: color.lineStrong,
    borderInlineStartStyle: "solid",
    borderInlineStartWidth: 2,
    boxSizing: "border-box",
    fontSize: size.sm,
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
  tableReserve: { minBlockSize: size.tableReserve },
});

const missingReason = {
  ocr: "PDF resminya berupa hasil pindaian tanpa lapisan teks; teksnya akan diambil dengan OCR.",
  unparsed:
    "Struktur PDF resminya belum bisa dibaca dengan benar; kami tidak menampilkan teks yang mungkin keliru.",
  pending: "PDF resminya belum diproses.",
} as const;

const OwnText = (props: {
  body: Extract<Body, { kind: "law-text" }>;
  chapter?: string;
}) => {
  const Served = dynamic(async () => await getLawTextView(props.body.path));

  return (
    <>
      <LawText served={Served} cite={props.body.cite} chapter={props.chapter} />
      <LampiranHeads lampiran={props.body.lampiran} />
    </>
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

const MergedBody = (props: {
  body: Extract<Body, { kind: "merged-text" }>;
  chapter?: string;
}) => {
  const Served = dynamic(
    async () =>
      await getCollectionTextView(
        props.body.collection.slug,
        props.body.collection.version
      )
  );

  return (
    <>
      <Show when={props.body.note}>
        {(note) => <MergedNotes note={note()} />}
      </Show>
      <LawText served={Served} cite={props.body.cite} chapter={props.chapter} />
      <Show when={props.body.lampiran}>
        {(lampiran) => <LampiranHeads lampiran={lampiran()} />}
      </Show>
    </>
  );
};

const MergedCompareBody = (props: {
  body: Extract<Body, { kind: "merged-compare" }>;
}) => {
  const spanText = useSpanText(() => ({
    slug: props.body.collection.slug,
    comparison: props.body.comparison,
    pageDate: props.body.collection.merged.date,
    pageVersion: props.body.collection.version,
    listed: props.body.collection.merged.versions,
  }));

  const chapters = createMemo(() =>
    chaptersOfText(props.body.collection.merged.text)
  );

  return (
    <CollectionCompare
      comparison={props.body.comparison}
      options={props.body.options}
      text={spanText()}
      chapters={chapters()}
    />
  );
};

const LoadingNote = (props: { loading: boolean; reserve?: boolean }) => (
  <Show when={props.loading && props.reserve === true}>
    <div class={css(styles.tableReserve)} />
  </Show>
);

const DraftTextBody = (props: {
  body: Extract<Body, { kind: "draft-text" }>;
  chapter?: string;
}) => {
  const Served = dynamic(
    async () => await getDraftTextView(props.body.slug, props.body.id)
  );

  return (
    <>
      <p class={css(styles.draftNotice)}>
        Teks diambil otomatis dari PDF dan bisa memuat kesalahan baca; PDF-nya
        yang berlaku.
      </p>
      <LawText served={Served} cite={props.body.cite} chapter={props.chapter} />
    </>
  );
};

const DraftIndexBody = (props: {
  body: Extract<Body, { kind: "draft-index" }>;
}) => (
  <>
    <h2>Perjalanan</h2>
    <DraftStages stages={props.body.stages} />
    <h2>Dokumen dan versi</h2>
    <DraftDocuments slug={props.body.slug} documents={props.body.documents} />
  </>
);

/** What a document page holds under its head: draws the kind of `body` the view names. */
export const DocumentBody = (props: {
  body: Body;
  /** The one BAB to show of the text it holds, by id; none shows all of it. */
  chapter?: string;
}) => (
  <Switch>
    <Match when={ofKind(props.body, "missing")}>
      {(body) => <Missing body={body()} />}
    </Match>
    <Match when={ofKind(props.body, "law-text")}>
      {(body) => <OwnText body={body()} chapter={props.chapter} />}
    </Match>
    <Match when={ofKind(props.body, "merged-text")}>
      {(body) => <MergedBody body={body()} chapter={props.chapter} />}
    </Match>
    <Match when={ofKind(props.body, "draft-text")}>
      {(body) => <DraftTextBody body={body()} chapter={props.chapter} />}
    </Match>
    <Match when={ofKind(props.body, "draft-index")}>
      {(body) => <DraftIndexBody body={body()} />}
    </Match>
    <Match when={ofKind(props.body, "merged-compare")}>
      {(body) => <MergedCompareBody body={body()} />}
    </Match>
    <Match when={ofKind(props.body, "draft-compare")}>
      {(body) => (
        <>
          <LoadingNote loading={body().loading} />
          <DraftCompare
            comparison={body().comparison}
            options={body().options}
            text={body().text}
          />
        </>
      )}
    </Match>
    <Match when={ofKind(props.body, "compare-pending")}>
      <LoadingNote loading reserve />
    </Match>
  </Switch>
);
