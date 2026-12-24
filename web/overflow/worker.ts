/** An overflow Worker (decision 0076): its assets, reached only through the site Worker's binding. */
interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
}

export default {
  fetch: async (request: Request, env: Env) => await env.ASSETS.fetch(request),
};
