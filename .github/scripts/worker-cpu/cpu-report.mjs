// Turn the CPU check's raw evidence into one table per source.
// - tail.jsonl: `wrangler tail --format json` events; keeps url, cpuTime, wallTime, outcome.
// - slots.jsonl: load.mjs output; joined with graphql.json (per-minute cpuTime quantiles).
// A request with ?cold=<round> was made right after a redeploy (a fresh isolate); ?identity asked
// for no compression.
//
// Usage: node cpu-report.mjs <dir>

import { readFileSync, existsSync } from "node:fs";

const dir = process.argv[2];
const lines = (name) =>
  existsSync(`${dir}/${name}`)
    ? readFileSync(`${dir}/${name}`, "utf8")
        .split("\n")
        .filter((line) => line.trim().startsWith("{"))
        .map((line) => JSON.parse(line))
    : [];

const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];
const summary = (values) => {
  const sorted = values.toSorted((a, b) => a - b);
  return `n=${sorted.length} p50=${quantile(sorted, 0.5)} p99=${quantile(sorted, 0.99)} max=${sorted.at(-1)}`;
};

const tail = lines("tail.jsonl").filter((event) => event.event?.request?.url !== undefined);
console.log(`## Tail events (cpuTime ms per invocation): ${tail.length} events`);
if (tail.length > 0 && tail[0].cpuTime === undefined) {
  console.log(`tail events carry no cpuTime field; keys: ${Object.keys(tail[0]).join(", ")}`);
}
const byPath = new Map();
for (const event of tail) {
  const url = new URL(event.event.request.url);
  const kind = url.searchParams.has("cold") ? " cold" : url.searchParams.has("identity") ? " identity" : " warm";
  const key = `${url.pathname}${kind}`;
  byPath.set(key, [...(byPath.get(key) ?? []), event]);
}
for (const [path, events] of [...byPath].toSorted()) {
  const outcomes = [...new Set(events.map((event) => event.outcome))].join(",");
  console.log(
    `${path} cpu ${summary(events.map((event) => event.cpuTime))} wall ${summary(events.map((event) => event.wallTime))} outcome=${outcomes}`
  );
}

const graphql = existsSync(`${dir}/graphql.json`)
  ? JSON.parse(readFileSync(`${dir}/graphql.json`, "utf8"))
  : undefined;
console.log("\n## GraphQL workersInvocationsAdaptive (cpuTime µs) per load slot");
if (graphql?.errors) {
  console.log(`GraphQL errors: ${JSON.stringify(graphql.errors)}`);
}
const rows = graphql?.data?.viewer?.accounts?.[0]?.workersInvocationsAdaptive ?? [];
for (const slot of lines("slots.jsonl")) {
  const inSlot = rows.filter((row) => row.dimensions.datetimeMinute === slot.minute.replace(".000Z", "Z"));
  for (const row of inSlot) {
    console.log(
      `${slot.path} ${slot.minute} requests=${row.sum.requests} errors=${row.sum.errors} status=${row.dimensions.status} ${JSON.stringify(row.quantiles)} max=${JSON.stringify(row.max ?? null)}`
    );
  }
  if (inSlot.length === 0) {
    console.log(`${slot.path} ${slot.minute} no analytics row`);
  }
}
