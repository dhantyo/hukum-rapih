import type { StartMiddleware } from "@solidjs/vite-plugin";

import { collectionComparison } from "./server/middleware/collection-comparison.ts";
import { pictures } from "./server/middleware/pictures.ts";
import { publicLawCache } from "./server/middleware/public-law-cache.ts";
import { releaseData } from "./server/middleware/release-data.ts";

export default [
  collectionComparison,
  releaseData,
  pictures,
  publicLawCache,
] satisfies StartMiddleware[];
