import { Meta } from "@solidjs/meta";
import type { JSX } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { createMemo, For, Show } from "solid-js";
import ArrowRight from "~icons/ph/arrow-right";
import Briefcase from "~icons/ph/briefcase";
import CarProfile from "~icons/ph/car-profile";
import Fingerprint from "~icons/ph/fingerprint";
import FirstAidKit from "~icons/ph/first-aid-kit";
import HouseLine from "~icons/ph/house-line";
import ShieldCheck from "~icons/ph/shield-check";
import ShoppingBag from "~icons/ph/shopping-bag";
import UsersThree from "~icons/ph/users-three";

import { BillBanners, LawCards } from "../components/law-cards.tsx";
import { slashed } from "../lib/paths.ts";
import { draftBillsQuery, overviewQuery } from "../lib/queries.ts";
import { regulationsUrl } from "../lib/regulations.ts";
import { Router } from "../router.tsx";
import { card } from "../styles/card.ts";
import { css } from "../styles/css.ts";
import { linkStyles } from "../styles/link.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  hero: {
    paddingBlockEnd: space.s6,
    maxWidth: "60rem",
  },
  title: {
    fontSize: `clamp(${size.xl}, 5vw, ${size.xxl})`,
    marginBlockEnd: space.s2,
  },
  lead: { margin: 0, color: color.textMuted, fontSize: size.lg },
  section: { paddingBlockEnd: `calc(${space.s6} + ${space.s5})` },
  head: {
    alignItems: "center",
    columnGap: space.s4,
    display: "flex",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBlockEnd: space.s3,
  },
  heading: { margin: 0 },
  all: {
    marginBlock: `calc((${size.tap} - 1.5em) / -2)`,
    textDecoration: { default: "none", ":hover": "underline" },
    alignItems: "center",
    color: color.text,
    columnGap: space.s2,
    display: "inline-flex",
    fontSize: size.sm,
    minBlockSize: size.tap,
  },
});

const NEWEST_LAWS = 4;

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

const Section = (props: {
  title: string;
  all?: { href: string; label: string };
  children: JSX.Element;
}) => (
  <section class={css(styles.section)}>
    <div class={css(styles.head)}>
      <h2 class={css(styles.heading)}>{props.title}</h2>
      <Show when={props.all}>
        {(all) => (
          <a class={css(linkStyles.base, styles.all)} href={all().href}>
            {all().label}
            <ArrowRight width="16" height="16" aria-hidden="true" />
          </a>
        )}
      </Show>
    </div>
    {props.children}
  </section>
);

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
          Cari peraturan dari masalah sehari-hari, atau temukan UU dan pasal
          yang Anda butuhkan.
        </p>
      </section>

      <Show when={drafts().length > 0}>
        <section class={css(styles.section)} aria-label="Sedang panas dibahas">
          <BillBanners bills={drafts()} />
        </section>
      </Show>
      <Section
        title="Masalah sehari-hari"
        all={{ href: slashed(Router.paths.topik), label: "Semua topik" }}
      >
        <ul class={css(card.grid)}>
          <For each={PROBLEMS}>
            {({ label, query, icon: Icon }) => (
              <li>
                <a
                  class={css(linkStyles.base, card.base)}
                  href={regulationsUrl({ q: query, status: "berlaku" })}
                >
                  <Icon
                    class={css(card.icon)}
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
      </Section>
      <Section
        title="Peraturan terbaru"
        all={{
          href: slashed(Router.paths.peraturan),
          label: "Semua peraturan",
        }}
      >
        <LawCards laws={overview().latest.slice(0, NEWEST_LAWS)} />
      </Section>
    </main>
  );
};

export default Home;
