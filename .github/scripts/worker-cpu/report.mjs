// Turn the CPU check's raw evidence into one table per source.
// - tail.jsonl: `wrangler tail --format json` events (url, cpuTime in ms, wallTime, outcome). A
//   request with ?cold=<round> was the first one after a redeploy, so it ran on a fresh isolate.
// - slots.jsonl (load.mjs) joined with graphql.json: per-minute cpuTime quantiles and max, in µs.
//
// Usage: node report.mjs <dir>

import { existsSync, readFileSync } from "node:fs";

const dir = process.argv[2];
const MICROSECONDS = 1000;

const lines = (name) =>
  existsSync(`${dir}/${name}`)
    ? readFileSync(`${dir}/${name}`, "utf8")
        .split("\n")
        .filter((line) => line.trim().startsWith("{"))
        .map((line) => JSON.parse(line))
    : [];

const quantile = (sorted, q) =>
  sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

const summary = (values) => {
  const sorted = values.toSorted((a, b) => a - b);
  return `n=${sorted.length} p50=${quantile(sorted, 0.5)} p99=${quantile(sorted, 0.99)} max=${sorted.at(-1)}`;
};

const tail = lines("tail.jsonl").filter(
  (event) => event.event?.request?.url !== undefined
);
console.log(`## Tail events (cpuTime and wallTime in ms): ${tail.length} events`);
if (tail.length > 0 && tail[0].cpuTime === undefined) {
  console.log(`tail events carry no cpuTime; keys: ${Object.keys(tail[0]).join(", ")}`);
}

const groups = new Map();
for (const event of tail) {
  const url = new URL(event.event.request.url);
  const kind = url.searchParams.has("cold") ? "cold" : "warm";
  const query = url.searchParams.get("q");
  const key = `${kind} ${url.pathname}${query === null ? "" : `?q=${query.slice(0, 24)}`}`;
  groups.set(key, [...(groups.get(key) ?? []), event]);
}
for (const [key, events] of [...groups].toSorted()) {
  const outcomes = [...new Set(events.map((event) => event.outcome))].join(",");
  console.log(
    `${key} cpu ${summary(events.map((event) => event.cpuTime))} wall ${summary(events.map((event) => event.wallTime))} outcome=${outcomes}`
  );
}
const everyCold = tail.filter((event) =>
  new URL(event.event.request.url).searchParams.has("cold")
);
if (everyCold.length > 0) {
  console.log(`ALL cold (fresh isolate) cpu ${summary(everyCold.map((event) => event.cpuTime))}`);
}

const graphql = existsSync(`${dir}/graphql.json`)
  ? JSON.parse(readFileSync(`${dir}/graphql.json`, "utf8"))
  : undefined;
console.log("\n## GraphQL workersInvocationsAdaptive per load slot (cpuTime in ms)");
if (graphql?.errors) {
  console.log(`GraphQL errors: ${JSON.stringify(graphql.errors)}`);
}
const ms = (object) =>
  Object.fromEntries(
    Object.entries(object ?? {}).map(([name, micro]) => [name, +(micro / MICROSECONDS).toFixed(2)])
  );
const rows = graphql?.data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive ?? [];
for (const slot of lines("slots.jsonl")) {
  const inSlot = rows.filter(
    (row) => row.dimensions.datetimeMinute === slot.minute.replace(".000Z", "Z")
  );
  for (const row of inSlot) {
    console.log(
      `${decodeURIComponent(slot.path).slice(0, 48)} requests=${row.sum.requests} errors=${row.sum.errors} status=${row.dimensions.status} ${JSON.stringify(ms(row.quantiles))} max=${JSON.stringify(ms(row.max))}`
    );
  }
  if (inSlot.length === 0) {
    console.log(`${slot.path} ${slot.minute} no analytics row`);
  }
}
