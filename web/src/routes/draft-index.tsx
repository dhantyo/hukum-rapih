import { Meta } from "@solidjs/meta";
import { createMemo } from "solid-js";

import { DraftRows } from "../components/law-rows.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { draftBillsQuery } from "../lib/queries.ts";

const DraftIndex = () => {
  const bills = createMemo(async () => await draftBillsQuery());

  return (
    <main>
      <PageTitle>Sedang dibahas</PageTitle>
      <Meta
        name="description"
        content="Rancangan undang-undang yang sedang dibahas, dengan setiap versi drafnya."
      />
      <h1>Sedang dibahas</h1>
      <DraftRows drafts={bills()} />
    </main>
  );
};

export default DraftIndex;
