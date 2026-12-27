import { Meta } from "@solidjs/meta";
import * as stylex from "@stylexjs/stylex";
import { createMemo, For } from "solid-js";
import Briefcase from "~icons/ph/briefcase";
import CarProfile from "~icons/ph/car-profile";
import Fingerprint from "~icons/ph/fingerprint";
import FirstAidKit from "~icons/ph/first-aid-kit";
import HouseLine from "~icons/ph/house-line";
import ShieldCheck from "~icons/ph/shield-check";
import ShoppingBag from "~icons/ph/shopping-bag";
import UsersThree from "~icons/ph/users-three";

import { DraftRows, LawRows } from "../components/law-rows.tsx";
import { slashed } from "../lib/paths.ts";
import { draftBillsQuery, overviewQuery } from "../lib/queries.ts";
import { SEARCH_EXAMPLES } from "../lib/quick-search.ts";
import { BILLS_URL, regulationsUrl } from "../lib/regulations.ts";
import { Router } from "../router.tsx";
import { css } from "../styles/css.ts";
import { linkClass, linkStyles } from "../styles/link.ts";
import { color, media, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  hero: {
    paddingBlock: `${space.s5} ${space.s6}`,
    maxWidth: "46rem",
  },
  title: {
    fontSize: `clamp(${size.xl}, 5vw, ${size.xxl})`,
    marginBlockEnd: space.s2,
  },
  lead: { margin: 0, color: color.textMuted, fontSize: size.lg },
  examples: {
    margin: `${space.s4} 0 0`,
    color: color.textMuted,
    columnGap: space.s4,
    display: "flex",
    flexWrap: "wrap",
    fontSize: size.sm,
  },
  example: { paddingBlock: space.s2 },
  problems: { paddingBlockEnd: space.s7 },
  heading: { marginBlock: `0 ${space.s4}` },
  grid: {
    margin: 0,
    padding: 0,
    gap: space.s3,
    listStyle: "none",
    display: "grid",
    gridTemplateColumns: {
      [media.phone]: "1fr",
      [media.tablet]: "1fr 1fr",
      default: "repeat(4, 1fr)",
    },
  },
  problem: {
    padding: space.s4,
    borderColor: { default: color.line, ":hover": color.text },
    borderRadius: size.radius,
    borderStyle: "solid",
    borderWidth: 1,
    gap: space.s3,
    textDecoration: "none",
    alignItems: "center",
    blockSize: "100%",
    boxSizing: "border-box",
    color: color.text,
    display: "flex",
    fontWeight: 600,
    minBlockSize: size.tap,
  },
  icon: { flexShrink: 0 },
  columns: {
    gap: space.s7,
    display: "grid",
    gridTemplateColumns: { [media.tablet]: "1fr", default: "2fr 1fr" },
  },
  small: { fontSize: size.sm },
});

const PROBLEMS = [
  {
    label: "Kerja dan PHK",
    query: "pemutusan hubungan kerja",
    icon: Briefcase,
  },
  { label: "Perkawinan dan perceraian", query: "perkawinan", icon: UsersThree },
  {
    label: "Kekerasan dalam rumah tangga",
    query: "kekerasan dalam rumah tangga",
    icon: ShieldCheck,
  },
  {
    label: "Tanah dan sertipikat",
    query: "pendaftaran tanah",
    icon: HouseLine,
  },
  {
    label: "Lalu lintas",
    query: "lalu lintas dan angkutan jalan",
    icon: CarProfile,
  },
  {
    label: "Hak konsumen",
    query: "perlindungan konsumen",
    icon: ShoppingBag,
  },
  { label: "Jaminan kesehatan", query: "jaminan kesehatan", icon: FirstAidKit },
  {
    label: "Data pribadi",
    query: "pelindungan data pribadi",
    icon: Fingerprint,
  },
];

const Home = () => {
  const overview = createMemo(async () => await overviewQuery());
  const drafts = createMemo(async () => await draftBillsQuery());

  return (
    <main>
      <Meta
        name="description"
        content="Teks hukum Indonesia yang bersih dan mudah dibaca, serta rancangan undang-undang yang sedang dibahas."
      />
      <section class={css(styles.hero)}>
        <h1 class={css(styles.title)}>Hukum Indonesia, mudah dibaca.</h1>
        <p class={css(styles.lead)}>
          Pilih masalah Anda di bawah, atau ketik di “Cari peraturan” di atas.
        </p>
      </section>

      <section class={css(styles.problems)}>
        <h2 class={css(styles.heading)}>Cari menurut masalah</h2>
        <ul class={css(styles.grid)}>
          <For each={PROBLEMS}>
            {({ label, query, icon: Icon }) => (
              <li>
                <a
                  class={css(linkStyles.base, styles.problem)}
                  href={regulationsUrl({ q: query, status: "berlaku" })}
                >
                  <Icon
                    class={css(styles.icon)}
                    width="24"
                    height="24"
                    aria-hidden="true"
                  />
                  {label}
                </a>
              </li>
            )}
          </For>
        </ul>
        <p class={css(styles.examples)}>
          <span class={css(styles.example)}>Contoh pencarian:</span>
          <For each={SEARCH_EXAMPLES}>
            {(example) => (
              <a
                class={css(linkStyles.base, styles.example)}
                href={regulationsUrl({ q: example })}
              >
                {example}
              </a>
            )}
          </For>
        </p>
      </section>

      <div class={css(styles.columns)}>
        <section>
          <h2>Peraturan terbaru</h2>
          <LawRows laws={overview().latest} />
          <p class={css(styles.small)}>
            <a class={linkClass} href={slashed(Router.paths.peraturan)}>
              Semua peraturan
            </a>
          </p>
        </section>
        <section>
          <h2>Sedang dibahas</h2>
          <DraftRows drafts={drafts()} />
          <p class={css(styles.small)}>
            <a class={linkClass} href={BILLS_URL}>
              Semua yang sedang dibahas
            </a>
          </p>
        </section>
      </div>
    </main>
  );
};

export default Home;
