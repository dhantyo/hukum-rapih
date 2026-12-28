import { Meta } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import type { RouteProps } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { createMemo, Show } from "solid-js";
import * as v from "valibot";

import { Breadcrumbs } from "../components/breadcrumbs.tsx";
import { FilterSelect } from "../components/filter-select.tsx";
import { HelpNav } from "../components/help-nav.tsx";
import { LawFirmList } from "../components/law-firm-list.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { TopicGrid } from "../components/topic-grid.tsx";
import { useHydrated } from "../lib/after-hydration.ts";
import { matchingFirms } from "../lib/law-firm-search.ts";
import { lawyerTopicOptions } from "../lib/lawyer-topics.ts";
import { lawFirmsUrl, queryOf, slashed } from "../lib/paths.ts";
import { lawFirmsQuery } from "../lib/queries.ts";
import { lawFirmsSearch } from "../lib/schemas.ts";
import type { LawFirmsSearch } from "../lib/schemas.ts";
import { Router } from "../router.tsx";
import type { LawFirms as LawFirmsRecord } from "../server/records/law-firms.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import NotFound from "./not-found.tsx";

const NO_FILTER: LawFirmsSearch = { topik: "", provinsi: "" };

const styles = stylex.create({
  lead: { color: color.textMuted, maxWidth: size.measure },
  prose: { maxWidth: size.measure },
  filters: {
    gap: space.s3,
    display: "flex",
    flexWrap: "wrap",
    marginBlockStart: space.s5,
  },
  count: {
    marginBlock: space.s3,
    color: color.textMuted,
    display: "block",
    fontSize: size.sm,
  },
  note: {
    color: color.textMuted,
    fontSize: size.sm,
    marginBlockStart: space.s4,
    maxWidth: size.measure,
  },
});

const LegalAidLink = (props: { children: string }) => (
  <a class={linkClass} href={slashed(Router.paths["bantuan-hukum"])}>
    {props.children}
  </a>
);

const Finder = (props: { record: LawFirmsRecord; search: LawFirmsSearch }) => {
  const navigate = useNavigate();

  const found = createMemo(() =>
    matchingFirms(props.record.firms, props.search)
  );

  const show = (next: LawFirmsSearch) => {
    navigate(lawFirmsUrl(next), { replace: true, scroll: false });
  };

  return (
    <>
      <Show when={props.search.topik === ""}>
        <h2>Apa masalah Anda?</h2>
        <TopicGrid provinsi={props.search.provinsi} />
      </Show>
      <section class={css(styles.filters)} aria-label="Filter kantor hukum">
        <FilterSelect
          label="Masalah Anda"
          allLabel="Semua masalah"
          options={lawyerTopicOptions}
          value={props.search.topik}
          onPick={(topik) => {
            show(v.parse(lawFirmsSearch, { ...props.search, topik }));
          }}
        />
        <FilterSelect
          label="Provinsi"
          allLabel="Semua provinsi"
          options={props.record.provinces.map(({ slug, name }) => ({
            value: slug,
            label: name,
          }))}
          value={props.search.provinsi}
          onPick={(provinsi) => {
            show({ ...props.search, provinsi });
          }}
        />
      </section>
      <output class={css(styles.count)}>
        <Show
          when={found().length > 0}
          fallback="Belum ada kantor hukum yang cocok di daftar ini."
        >
          {found().length} kantor hukum
        </Show>
      </output>
      <Show
        when={found().length > 0}
        fallback={
          <p class={css(styles.prose)}>
            <a
              class={linkClass}
              href={lawFirmsUrl({ ...props.search, provinsi: "" })}
            >
              Cari di semua provinsi
            </a>{" "}
            atau lihat{" "}
            <LegalAidLink>organisasi bantuan hukum gratis</LegalAidLink>.
          </p>
        }
      >
        <LawFirmList firms={found()} topic={props.search.topik} />
      </Show>
    </>
  );
};

/** Law firms by the reader's problem and province (decision 0107). The chat links here with both chosen. */
const LawFirms = (props: RouteProps<"/kantor-hukum">) => {
  const record = createMemo(async () => await lawFirmsQuery());
  const hydrated = useHydrated();

  // WARNING: prerendered pages have no query string, so the filters apply only after hydration.
  const search = createMemo(() =>
    hydrated()
      ? v.parse(lawFirmsSearch, queryOf(props.location.search))
      : NO_FILTER
  );

  return (
    <Show when={record()} fallback={<NotFound />} keyed>
      {(firms) => (
        <main>
          <Breadcrumbs
            crumbs={[
              { href: slashed(Router.paths.tanya), label: "Tanya" },
              { label: "Kantor hukum" },
            ]}
          />
          <HelpNav />
          <PageTitle>Kantor hukum</PageTitle>
          <Meta
            name="description"
            content="Kantor hukum di Indonesia menurut masalah dan provinsi, dengan bidang dan kontak dari situs resminya."
          />
          <h1>Kantor hukum</h1>
          <p class={css(styles.lead)}>
            Pilih masalah Anda untuk melihat kantor yang menanganinya. Kantor
            hukum memungut biaya, jadi tanyakan biayanya lebih dulu. Tidak mampu
            membayar? Lihat <LegalAidLink>bantuan hukum gratis</LegalAidLink>.
          </p>
          <Finder record={firms} search={search()} />
          <p class={css(styles.note)}>
            Bidang dan kontak disalin dari situs setiap kantor. Daftar ini belum
            lengkap, urut abjad, dan bukan peringkat atau rekomendasi. Hukum
            Rapih tidak menerima bayaran dari kantor mana pun dan tidak
            memeriksa izin advokatnya.
          </p>
        </main>
      )}
    </Show>
  );
};

export default LawFirms;
