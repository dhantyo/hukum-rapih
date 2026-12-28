import type { CorpusBucket } from "../src/server/corpus.ts";
import worker from "../worker.ts";

const MARKERS = new Set(["active-release", "rag-active-release"]);
const TEST_RELEASE = "chat-test";

// WARNING: always says the index is current, which holds only because `chat-test.sh` deploys after it has indexed.
const markersOnly = {
  get: async (key) => {
    if (!MARKERS.has(key)) {
      return await Promise.resolve(null);
    }

    const marker = new Response(TEST_RELEASE);

    return {
      text: async () => await marker.text(),
      arrayBuffer: async () => await marker.arrayBuffer(),
      body: marker.body,
      httpEtag: `"${TEST_RELEASE}"`,
    };
  },
} satisfies CorpusBucket;

type Fetch = typeof worker.fetch;

export default {
  fetch: async (
    request: Parameters<Fetch>[0],
    env: Omit<Parameters<Fetch>[1], "CORPUS">,
    context?: Parameters<Fetch>[2]
  ) => await worker.fetch(request, { ...env, CORPUS: markersOnly }, context),
};
