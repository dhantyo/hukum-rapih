import type { StartMiddleware } from "@solidjs/vite-plugin";

import { collectionComparison } from "./server/middleware/collection-comparison.ts";
import { plainSearch } from "./server/middleware/plain-search.tsx";
import { publicLawCache } from "./server/middleware/public-law-cache.ts";
import { releaseData } from "./server/middleware/release-data.ts";
import { trailingSlash } from "./server/middleware/trailing-slash.ts";

export default [
  trailingSlash,
  plainSearch,
  collectionComparison,
  releaseData,
  publicLawCache,
] satisfies StartMiddleware[];
