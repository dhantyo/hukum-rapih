// Load the trial Worker one path per wall-clock minute, so Cloudflare's per-minute analytics give
// each path its own CPU quantiles. Each slot: 30 requests one after another, then 3 bursts of 20
// at once. Prints one JSON line per slot: {path, minute, requests, failures}.
//
// Usage: node load.mjs <base-url> <path>...   (a path may end in "?identity" to ask for no compression)

const [base, ...paths] = process.argv.slice(2);
const SEQUENTIAL = 30;
const BURSTS = 3;
const BURST_SIZE = 20;

const hit = async (path) => {
  const identity = path.endsWith("?identity");
  const response = await fetch(base + path, {
    headers: { "Accept-Encoding": identity ? "identity" : "br, gzip" },
  });
  await response.arrayBuffer();
  return response.status === 200;
};

const nextMinute = () => {
  const wait = 60_000 - (Date.now() % 60_000) + 1000;
  return new Promise((resolve) => setTimeout(resolve, wait));
};

for (const path of paths) {
  await nextMinute();
  const minute = new Date(Date.now() - (Date.now() % 60_000)).toISOString();
  const results = [];
  for (let index = 0; index < SEQUENTIAL; index += 1) {
    results.push(await hit(path));
  }
  for (let burst = 0; burst < BURSTS; burst += 1) {
    results.push(...(await Promise.all(Array.from({ length: BURST_SIZE }, () => hit(path)))));
  }
  const failures = results.filter((ok) => !ok).length;
  console.log(JSON.stringify({ path, minute, requests: results.length, failures }));
}
