import type { RouteProps } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { createMemo, For, Show } from "solid-js";

import { DocLayout } from "../components/doc-layout.tsx";
import { LampiranText } from "../components/law-text.tsx";
import { LampiranLinks } from "../components/law-toc.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { lawJenis } from "../lib/document-view.ts";
import { lampiranUrl, lawUrl } from "../lib/paths.ts";
import { lampiranQuery } from "../lib/queries.ts";
import { regulationsUrl } from "../lib/regulations.ts";
import { lawHeading } from "../lib/titles.ts";
import type { LampiranRecord } from "../server/records/lampiran.ts";
import { css } from "../styles/css.ts";
import { inkLinkClass } from "../styles/link.ts";
import { panel } from "../styles/panel.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import NotFound from "./not-found.tsx";

const styles = stylex.create({
  list: { margin: 0, padding: 0, listStyle: "none" },
  back: { fontSize: size.sm, marginBlockStart: space.s4 },
  muted: { margin: 0, color: color.textMuted, fontSize: size.sm },
  pages: {
    padding: 0,
    gap: space.s2,
    listStyle: "none",
    marginBlock: space.s4,
    display: "flex",
    flexWrap: "wrap",
    fontSize: size.sm,
  },
  here: { fontWeight: 600 },
  figure: { margin: 0, marginBlock: space.s4 },
  picture: { display: "block", height: "auto", maxWidth: "100%" },
});

const nameOf = (lampiran: LampiranRecord) =>
  lampiran.names[lampiran.number - 1] ?? "Lampiran";

const pageTitle = (lampiran: LampiranRecord) =>
  lampiran.pages > 1
    ? `${nameOf(lampiran)} ${lampiran.cite}, halaman ${lampiran.page}`
    : `${nameOf(lampiran)} ${lampiran.cite}`;

const crumbsHere = (lampiran: LampiranRecord) =>
  lampiran.page > 1
    ? [
        {
          href: lampiranUrl(lampiran.path, lampiran.number),
          label: nameOf(lampiran),
        },
        { label: `Halaman ${lampiran.page}` },
      ]
    : [{ label: nameOf(lampiran) }];

const pageNumbers = (lampiran: LampiranRecord) =>
  Array.from({ length: lampiran.pages }, (_, index) => index + 1);

const PageLinks = (props: { lampiran: LampiranRecord }) => (
  <Show when={props.lampiran.pages > 1}>
    <nav aria-label="Halaman">
      <ol class={css(styles.pages)}>
        <li class={css(styles.muted)}>Halaman</li>
        <For each={pageNumbers(props.lampiran)}>
          {(page) => (
            <li>
              <Show
                when={page !== props.lampiran.page}
                fallback={
                  <span class={css(styles.here)} aria-current="page">
                    {page}
                  </span>
                }
              >
                <a
                  class={inkLinkClass}
                  href={lampiranUrl(
                    props.lampiran.path,
                    props.lampiran.number,
                    page
                  )}
                >
                  {page}
                </a>
              </Show>
            </li>
          )}
        </For>
      </ol>
    </nav>
  </Show>
);

const Panel = (props: { lampiran: LampiranRecord }) => (
  <nav aria-label="Lampiran">
    <h2 class={css(panel.title)}>Lampiran</h2>
    <ol class={css(styles.list)}>
      <LampiranLinks
        law={props.lampiran.path}
        names={props.lampiran.names}
        here={props.lampiran.number}
      />
    </ol>
    <p class={css(styles.back)}>
      <a class={inkLinkClass} href={props.lampiran.path}>
        Kembali ke {props.lampiran.cite}
      </a>
    </p>
  </nav>
);

const Missing = (props: { pdf: string | undefined }) => (
  <p>
    Lampiran ini disebut dalam teks undang-undang, tetapi tidak termuat dalam
    teks yang kami baca.{" "}
    <Show when={props.pdf}>
      {(pdf) => (
        <a class={inkLinkClass} href={pdf()}>
          Baca lampirannya di PDF resmi.
        </a>
      )}
    </Show>
  </p>
);

const Pictures = (props: { lampiran: LampiranRecord }) => (
  <For each={props.lampiran.pictures ?? []}>
    {(picture) => (
      <figure class={css(styles.figure)}>
        <img
          class={css(styles.picture)}
          src={picture.src}
          width={picture.width}
          height={picture.height}
          loading="lazy"
          alt={`Gambar ${nameOf(props.lampiran)} ${props.lampiran.cite}, halaman ${picture.page} PDF resmi`}
        />
        <figcaption class={css(styles.muted)}>
          Gambar dari halaman {picture.page} PDF resmi.
        </figcaption>
      </figure>
    )}
  </For>
);

const hasPictures = (lampiran: LampiranRecord) =>
  (lampiran.pictures?.length ?? 0) > 0;

const LampiranPage = (
  props: RouteProps<"/:jenis/:nomor?/:tahun/lampiran/:nomorLampiran/:halaman?">
) => {
  const record = createMemo(
    async () =>
      await lampiranQuery(
        lawUrl(props.params),
        props.params.nomorLampiran,
        props.params.halaman ?? "1"
      )
  );

  return (
    <Show when={record()} fallback={<NotFound />} keyed>
      {(lampiran) => (
        <>
          <PageTitle>{pageTitle(lampiran)}</PageTitle>
          <DocLayout
            crumbs={[
              ...lawJenis(lampiran.path).trail,
              {
                href: regulationsUrl({ tahun: String(lampiran.year) }),
                label: String(lampiran.year),
              },
              { href: lampiran.path, label: lampiran.cite },
              ...crumbsHere(lampiran),
            ]}
            eyebrow={lawHeading({
              subject: lampiran.subject,
              title: lampiran.cite,
            })}
            title={`${nameOf(lampiran)} ${lampiran.cite}`}
            status={
              <Show when={!lampiran.missing}>
                <p class={css(styles.muted)}>
                  Teks ini diambil otomatis dari PDF resmi dan bisa memuat
                  kesalahan baca.
                </p>
              </Show>
            }
            panelLabel="Lampiran"
            hasPanel
            panel={<Panel lampiran={lampiran} />}
          >
            <Show
              when={!lampiran.missing || hasPictures(lampiran)}
              fallback={<Missing pdf={lampiran.pdf} />}
            >
              <PageLinks lampiran={lampiran} />
              <Pictures lampiran={lampiran} />
              <LampiranText nodes={lampiran.nodes} />
              <PageLinks lampiran={lampiran} />
            </Show>
          </DocLayout>
        </>
      )}
    </Show>
  );
};

export default LampiranPage;
