import type { RouteProps } from "@solidjs/router";
import * as v from "valibot";

import { lawUrl } from "../lib/paths.ts";
import { compareSearch } from "../lib/schemas.ts";
import { LawAddress } from "./law.tsx";

const LawVersionPage = (props: RouteProps<"/uu/:nomor/:tahun/:versi">) => (
  <LawAddress
    path={lawUrl(props.params)}
    version={props.params.versi}
    search={() => v.parse(compareSearch, props.location.query)}
  />
);

export default LawVersionPage;
