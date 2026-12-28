import { Meta } from "@solidjs/meta";
import type { RouteProps } from "@solidjs/router";
import * as stylex from "@stylexjs/stylex";
import { createMemo, Show } from "solid-js";

import { Breadcrumbs } from "../components/breadcrumbs.tsx";
import { HelpNav } from "../components/help-nav.tsx";
import { LegalAidList } from "../components/legal-aid-list.tsx";
import { LegalAidSource } from "../components/legal-aid-source.tsx";
import { PageTitle } from "../components/page-title.tsx";
import { slashed } from "../lib/paths.ts";
import { provinceLegalAidQuery } from "../lib/queries.ts";
import { Router } from "../router.tsx";
import { css } from "../styles/css.ts";
import { linkClass } from "../styles/link.ts";
import { size, space } from "../styles/tokens.stylex.ts";
import NotFound from "./not-found.tsx";

const LEGAL_AID_PATH = slashed(Router.paths["bantuan-hukum"]);

const styles = stylex.create({
  title: { marginBlockEnd: space.s2, marginBlockStart: space.s4 },
  prose: { maxWidth: size.measure },
});

/** The accredited legal aid organisations of one province (decision 0106). */
const LegalAidProvince = (props: RouteProps<"/bantuan-hukum/:provinsi">) => {
  const province = createMemo(
    async () => await provinceLegalAidQuery(props.params.provinsi)
  );

  return (
    <Show when={province()} fallback={<NotFound />} keyed>
      {(record) => (
        <main>
          <Breadcrumbs
            crumbs={[
              { href: slashed(Router.paths.tanya), label: "Tanya" },
              { href: LEGAL_AID_PATH, label: "Bantuan hukum gratis" },
              { label: record.name },
            ]}
          />
          <HelpNav />
          <PageTitle>{`Bantuan hukum gratis: ${record.name}`}</PageTitle>
          <Meta
            name="description"
            content={`Organisasi bantuan hukum terakreditasi di ${record.name}, dengan alamat dan kontaknya.`}
          />
          <h1 class={css(styles.title)}>{record.name}</h1>
          <p class={css(styles.prose)}>
            Bantuan ini gratis bagi orang yang tidak mampu.{" "}
            <a class={linkClass} href={`${LEGAL_AID_PATH}#syarat`}>
              Lihat syarat dan berkasnya
            </a>
            .
          </p>
          <LegalAidList organisations={record.organisations} />
          <LegalAidSource {...record} />
        </main>
      )}
    </Show>
  );
};

export default LegalAidProvince;
