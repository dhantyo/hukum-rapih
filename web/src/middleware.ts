import type { StartMiddleware } from "@solidjs/vite-plugin";

import { collectionComparison } from "./server/middleware/collection-comparison.ts";
import { publicLawCache } from "./server/middleware/public-law-cache.ts";
import { releaseData } from "./server/middleware/release-data.ts";

export default [
  collectionComparison,
  releaseData,
  publicLawCache,
] satisfies StartMiddleware[];
