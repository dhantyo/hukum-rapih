// Trial Worker: measures the CPU of serving a stored page from R2 on real Cloudflare.
// It reads a pointer (cached per isolate for a minute), fetches the page object and returns its
// body stream untouched. Address: /<variant>/<page path>/ with variant raw, gz or br; a gz or br
// object is stored compressed and passed through with its Content-Encoding.
// Not part of the site: deployed only by .github/workflows/r2-pages-trial.yml as web-r2-trial.

interface StoredObject {
  body: ReadableStream<Uint8Array>;
  httpEtag: string;
  text: () => Promise<string>;
}

interface Env {
  CORPUS: { get: (key: string) => Promise<StoredObject | null> };
}

const PREFIX = "trial-r2-pages";
const POINTER_TTL_MS = 60_000;
const ENCODING: Record<string, string | undefined> = {
  raw: undefined,
  gz: "gzip",
  br: "br",
};

let pointer: { release: Promise<string | null>; readAt: number } | undefined;

const activeRelease = (env: Env) => {
  const now = Date.now();
  if (pointer === undefined || now - pointer.readAt > POINTER_TTL_MS) {
    pointer = {
      release: env.CORPUS.get(`${PREFIX}/active-release`).then(
        async (object) => (object === null ? null : (await object.text()).trim())
      ),
      readAt: now,
    };
  }
  return pointer.release;
};

const notFound = () => new Response("Halaman tidak ditemukan.\n", { status: 404 });

export default {
  async fetch(request: Request, env: Env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/noop/") {
      return new Response("ok\n");
    }
    const slash = pathname.indexOf("/", 1);
    const variant = pathname.slice(1, slash);
    if (slash < 0 || !(variant in ENCODING)) {
      return notFound();
    }
    const release = await activeRelease(env);
    const page =
      release === null
        ? null
        : await env.CORPUS.get(
            `${PREFIX}/releases/${release}/pages/${variant}${pathname.slice(slash)}index.html`
          );
    if (page === null) {
      return notFound();
    }
    const encoding = ENCODING[variant];
    const headers = new Headers({
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      ETag: page.httpEtag,
    });
    if (encoding !== undefined) {
      headers.set("Content-Encoding", encoding);
    }
    return new Response(page.body, {
      headers,
      encodeBody: encoding === undefined ? "automatic" : "manual",
    } as ResponseInit);
  },
};
