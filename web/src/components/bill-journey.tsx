import * as stylex from "@stylexjs/stylex";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@ui-sdk/solid/collapsible";
import CaretDown from "~icons/ph/caret-down";

import type { DraftBill } from "../server/records/draft.ts";
import { css } from "../styles/css.ts";
import { disclosure } from "../styles/markers.stylex.ts";
import { motion } from "../styles/motion.stylex.ts";
import { panel } from "../styles/panel.ts";
import { color, size, space } from "../styles/tokens.stylex.ts";
import { DraftDocuments } from "./draft-documents.tsx";
import { DraftStages } from "./draft-stages.tsx";

const OPEN = stylex.when.ancestor(":is([data-open])", disclosure);

const styles = stylex.create({
  heading: { marginBlockEnd: space.s2 },
  fold: {
    borderBlockStyle: "solid",
    borderBlockColor: color.line,
    borderBlockWidth: 1,
    marginBlockStart: space.s4,
  },
  trigger: {
    font: "inherit",
    padding: 0,
    borderWidth: 0,
    gap: space.s3,
    alignItems: "center",
    backgroundColor: "transparent",
    color: color.text,
    cursor: "pointer",
    display: "flex",
    fontSize: size.sm,
    inlineSize: "100%",
    minBlockSize: size.tap,
    outlineColor: color.accent,
    outlineOffset: { default: null, ":focus-visible": 2 },
    outlineStyle: { default: null, ":focus-visible": "solid" },
    outlineWidth: { default: null, ":focus-visible": 3 },
    textAlign: "start",
  },
  title: { flexShrink: 0, fontWeight: 600 },
  preview: {
    overflow: "hidden",
    color: color.textMuted,
    display: { [OPEN]: "none", default: null },
    minInlineSize: 0,
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  chevron: {
    transition: { default: "transform 0.15s", [motion.reduced]: "none" },
    color: color.textMuted,
    flexShrink: 0,
    marginInlineStart: "auto",
    transform: { [OPEN]: "rotate(180deg)", default: null },
  },
  body: {
    gap: space.s5,
    paddingBlock: `${space.s3} ${space.s5}`,
    display: "grid",
    fontSize: size.sm,
  },
});

/** A bill's stages and its documents, behind one closed line that says how many there are (decision 0107). */
export const BillJourney = (props: {
  stages: DraftBill["stages"];
  slug: string;
  documents: DraftBill["documents"];
}) => (
  <Collapsible class={css(styles.fold)}>
    <CollapsibleTrigger class={css(styles.trigger, disclosure)}>
      <span class={css(styles.title)}>Perjalanan dan dokumen</span>
      <span class={css(styles.preview)}>
        {props.stages.length} tahap · {props.documents.length} dokumen
      </span>
      <CaretDown
        class={css(styles.chevron)}
        width="14"
        height="14"
        aria-hidden="true"
      />
    </CollapsibleTrigger>
    <CollapsiblePanel hiddenUntilFound>
      <div class={css(styles.body)}>
        <section>
          <h2 class={css(panel.title, styles.heading)}>Perjalanan</h2>
          <DraftStages stages={props.stages} />
        </section>
        <section>
          <h2 class={css(panel.title, styles.heading)}>Dokumen dan versi</h2>
          <DraftDocuments slug={props.slug} documents={props.documents} />
        </section>
      </div>
    </CollapsiblePanel>
  </Collapsible>
);
