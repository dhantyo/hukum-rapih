import type { RouteProps } from "@solidjs/router";
import { dynamic } from "@solidjs/web";
import * as stylex from "@stylexjs/stylex";
import { createMemo, Show } from "solid-js";

import { Breadcrumbs } from "../components/breadcrumbs.tsx";
import { LineageChart } from "../components/lineage-chart.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { TopicList } from "../components/topic-list.tsx";
import { slashed } from "../lib/paths.ts";
import { topicQuery } from "../lib/queries.ts";
import { getTopicLawsView } from "../lib/topic-laws-view.tsx";
import { Router } from "../router.tsx";
import { css } from "../styles/css.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import NotFound from "./not-found.tsx";

const styles = stylex.create({
  title: { marginBlockEnd: space.s2, marginBlockStart: space.s2 },
  source: { margin: 0, color: color.textMuted, fontSize: size.sm },
  section: { marginBlockStart: space.s6 },
});

/**
 * A topic's page (decision 0064): the topics above it, the tags under it, how its laws replaced and
 * changed each other over time (decision 0065), then every law in it, newest first. An everyday topic
 * (decision 0106), which alone has `subjects`, shows its chosen laws in their order, then those subjects.
 */
const TopicPage = (props: RouteProps<"/topik/:slug">) => {
  const topic = createMemo(async () => await topicQuery(props.params.slug));
  const Laws = dynamic(async () => await getTopicLawsView(props.params.slug));

  return (
    <Show when={topic()} fallback={<NotFound />} keyed>
      {(record) => (
        <main>
          <PageTitle>{record.name}</PageTitle>
          <Breadcrumbs
            crumbs={[
              { href: slashed(Router.paths.topik), label: "Topik" },
              ...record.path.map((above) => ({
                href: above.href,
                label: above.name,
              })),
              { label: record.name },
            ]}
          />
          <h1 class={css(styles.title)}>{record.name}</h1>
          <Show when={record.fromBpk}>
            <p class={css(styles.source)}>Subjek menurut peraturan.bpk.go.id</p>
          </Show>
          <Show when={record.subjects.length > 0}>
            <p class={css(styles.source)}>
              Peraturan utama yang dipilih oleh Hukum Rapih, bukan daftar
              lengkap dan bukan nasihat hukum.
            </p>
          </Show>
          <Show when={record.children.length > 0}>
            <section class={css(styles.section)}>
              <h2>Di dalam topik ini</h2>
              <TopicList topics={record.children} />
            </section>
          </Show>
          <Show when={record.timeline.length > 0}>
            <section class={css(styles.section)}>
              <h2>Riwayat pengaturan</h2>
              <LineageChart entries={record.timeline} />
            </section>
          </Show>
          <section class={css(styles.section)}>
            <h2>{record.lawCount} peraturan</h2>
            <Laws />
          </section>
          <Show when={record.subjects.length > 0}>
            <section class={css(styles.section)}>
              <h2>Daftar lengkap menurut BPK</h2>
              <TopicList topics={record.subjects} />
            </section>
          </Show>
        </main>
      )}
    </Show>
  );
};

export default TopicPage;
