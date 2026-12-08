import type { StartMiddleware } from "@solidjs/vite-plugin";

import { collectionComparison } from "./server/middleware/collection-comparison.ts";
import { pageRelease } from "./server/middleware/page-release.ts";
import { releaseData } from "./server/middleware/release-data.ts";
import { trailingSlash } from "./server/middleware/trailing-slash.ts";

export default [
  trailingSlash,
  collectionComparison,
  releaseData,
  pageRelease,
] satisfies StartMiddleware[];
