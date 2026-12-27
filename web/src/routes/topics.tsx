import { Meta } from "@solidjs/meta";
import * as stylex from "@stylexjs/stylex";
import { createMemo } from "solid-js";

import { Breadcrumbs } from "../components/breadcrumbs.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { TopicList } from "../components/topic-list.tsx";
import { topicsQuery } from "../lib/queries.ts";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { color, size } from "../styles/tokens.stylex.ts";

const styles = stylex.create({
  lead: { color: color.textMuted, maxWidth: size.measure },
});

/** The top topics (decision 0064): BPK's subjects and the topics of `data/topik/`. */
const Topics = () => {
  const index = createMemo(async () => await topicsQuery());

  return (
    <main>
      <PageTitle>Topik</PageTitle>
      <Meta
        name="description"
        content="Undang-undang Indonesia menurut topik."
      />
      <Breadcrumbs crumbs={[{ label: "Topik" }]} />
      <h1>Topik</h1>
      <p class={css(styles.lead)}>
        Topik utama adalah subjek yang diberikan{" "}
        <a class={linkClass} href="https://peraturan.bpk.go.id">
          peraturan.bpk.go.id
        </a>{" "}
        untuk setiap undang-undang, ditulis seperti aslinya.
      </p>
      <TopicList topics={index().topics} />
    </main>
  );
};

export default Topics;
