import { handleRequest } from "./dist/server/server.js";
import { isPresent } from "./src/lib/text.ts";
import { overflowShard } from "./src/server/overflow.ts";
import { answerLegalQuestion } from "./src/server/rag.ts";
import type { RagEnvironment } from "./src/server/rag.ts";

interface Fetcher {
  fetch: (request: Request) => Promise<Response>;
}

interface Env extends RagEnvironment {
  CF_VERSION_METADATA?: { id: string };
  /** The overflow Workers (decision 0076); absent outside a deploy, which keeps every file. */
  OVERFLOW_0?: Fetcher;
  OVERFLOW_1?: Fetcher;
  OVERFLOW_2?: Fetcher;
}

const fromOverflow = async (request: Request, env: Env) => {
  const shard = overflowShard(new URL(request.url).pathname);

  const holder =
    shard === undefined
      ? undefined
      : [env.OVERFLOW_0, env.OVERFLOW_1, env.OVERFLOW_2][shard];

  if (holder === undefined) {
    return null;
  }

  const response = await holder.fetch(request);

  return response.status === 404 ? null : response;
};

interface WorkerContext {
  waitUntil: (task: Promise<unknown>) => void;
}

export default {
  async fetch(request: Request, env: Env, context?: WorkerContext) {
    if (new URL(request.url).pathname === "/api/rag") {
      return await answerLegalQuestion(request, env);
    }

    const overflowed = await fromOverflow(request, env);

    if (overflowed !== null) {
      return overflowed;
    }

    const version = env.CF_VERSION_METADATA?.id;

    const cache =
      "caches" in globalThis ? globalThis.caches.default : undefined;

    const publicPages =
      isPresent(version) && cache !== undefined && context !== undefined
        ? {
            version,
            cache,
            defer: (task: Promise<void>) => {
              context.waitUntil(task);
            },
          }
        : undefined;

    return await handleRequest(request, {
      event: { locals: { corpus: env.CORPUS, publicPages } },
    });
  },
};
