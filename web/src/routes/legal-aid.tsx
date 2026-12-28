import { Meta } from "@solidjs/meta";
import * as stylex from "@stylexjs/stylex";
import { createMemo, For, Show } from "solid-js";

import { Breadcrumbs } from "../components/breadcrumbs.tsx";
import { HelpNav } from "../components/help-nav.tsx";
import { LegalAidSource } from "../components/legal-aid-source.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { lawUrl, legalAidUrl, slashed } from "../lib/paths.ts";
import { legalAidIndexQuery } from "../lib/queries.ts";
import { Router } from "../router.tsx";
import { css } from "../styles/css.ts";
import { linkClass, linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import NotFound from "./not-found.tsx";

const LEGAL_AID_LAW = lawUrl({ jenis: "uu", nomor: "16", tahun: "2011" });

const styles = stylex.create({
  lead: { color: color.textMuted, maxWidth: size.measure },
  prose: { maxWidth: size.measure },
  hint: { marginBlockStart: space.s4 },
  list: {
    margin: 0,
    padding: 0,
    listStyle: "none",
    columnGap: space.s5,
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 9rem), 1fr))",
  },
  item: {
    borderBlockEndColor: color.line,
    borderBlockEndStyle: "solid",
    borderBlockEndWidth: 1,
  },
  province: {
    paddingBlock: space.s2,
    textDecoration: "none",
    backgroundColor: {
      default: "transparent",
      ":hover": color.backgroundSubtle,
    },
    blockSize: "100%",
    boxSizing: "border-box",
    display: "block",
  },
  count: {
    color: color.textMuted,
    display: "block",
    fontSize: size.sm,
    fontVariantNumeric: "tabular-nums",
  },
});

const LawPasal = (props: { num: string }) => (
  <a class={linkClass} href={`${LEGAL_AID_LAW}#pasal-${props.num}`}>
    UU 16/2011 Pasal {props.num}
  </a>
);

/** Free legal aid (decision 0106): who gets it and how to apply, then the provinces of BPHN's list. */
const LegalAid = () => {
  const index = createMemo(async () => await legalAidIndexQuery());

  return (
    <Show when={index()} fallback={<NotFound />} keyed>
      {(record) => (
        <main>
          <Breadcrumbs
            crumbs={[
              { href: slashed(Router.paths.tanya), label: "Tanya" },
              { label: "Bantuan hukum gratis" },
            ]}
          />
          <HelpNav />
          <PageTitle>Bantuan hukum gratis</PageTitle>
          <Meta
            name="description"
            content="Organisasi bantuan hukum terakreditasi di setiap provinsi, dengan alamat dan kontaknya."
          />
          <h1>Bantuan hukum gratis</h1>
          <p class={css(styles.lead)}>
            Orang yang tidak mampu berhak atas bantuan hukum tanpa biaya dari
            organisasi yang diakreditasi pemerintah. Pilih provinsi Anda, lalu
            hubungi salah satunya.{" "}
            <a class={linkClass} href="#syarat">
              Lihat syarat dan berkasnya
            </a>
            .
          </p>

          <h2>Pilih provinsi</h2>
          <ul class={css(styles.list)}>
            <For each={record.provinces}>
              {(province) => (
                <li class={css(styles.item)}>
                  <a
                    class={css(linkStyles.base, styles.province)}
                    href={legalAidUrl(province.slug)}
                  >
                    {province.name}
                    <span class={css(styles.count)}>
                      {province.count} organisasi
                    </span>
                  </a>
                </li>
              )}
            </For>
          </ul>
          <p class={css(styles.prose, styles.hint)}>
            Provinsi Anda tidak ada? Daftar BPHN belum memuat semua provinsi
            baru. Cari di provinsi induknya, misalnya Papua untuk Papua
            Pegunungan. Organisasi di Tarakan tercantum di Kalimantan Timur.
          </p>

          <div class={css(styles.prose)}>
            <h2 id="syarat">Siapa yang bisa dibantu?</h2>
            <p>
              Orang atau kelompok orang miskin yang menghadapi masalah hukum (
              <LawPasal num="1" />
              ). Masalahnya bisa perdata, pidana, atau tata usaha negara, di
              dalam maupun di luar pengadilan (<LawPasal num="4" />
              ).
            </p>
            <h2>Apa yang perlu disiapkan?</h2>
            <ul>
              <li>
                Permohonan tertulis berisi identitas dan uraian singkat masalah
                Anda. Bila tidak bisa menulis, sampaikan secara lisan.
              </li>
              <li>Dokumen yang berkaitan dengan perkara.</li>
              <li>
                Surat keterangan miskin dari lurah, kepala desa, atau pejabat
                yang setingkat.
              </li>
            </ul>
            <p>
              Syarat ini ada di <LawPasal num="14" />. Setelah berkas lengkap,
              organisasi harus menjawab paling lama 3 hari kerja (
              <LawPasal num="15" />
              ).
            </p>
          </div>
          <LegalAidSource {...record} />
        </main>
      )}
    </Show>
  );
};

export default LegalAid;
