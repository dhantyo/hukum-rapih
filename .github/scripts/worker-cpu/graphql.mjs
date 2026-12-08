// Read the trial Worker's per-minute CPU time from the Workers Analytics GraphQL API.
// Introspects the dataset first and asks for every cpuTime field it offers (quantiles and max),
// so the query keeps working when Cloudflare adds or renames one.
// Needs CLOUDFLARE_API_TOKEN with Account Analytics Read, and CLOUDFLARE_ACCOUNT_ID.
//
// Usage: node graphql.mjs <script-name> <start-iso> <end-iso>   (prints the JSON response)

const [scriptName, start, end] = process.argv.slice(2);
const { CLOUDFLARE_API_TOKEN: token, CLOUDFLARE_ACCOUNT_ID: accountTag } = process.env;

const ask = async (query, variables = {}) => {
  const response = await fetch("https://api.cloudflare.com/client/v4/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables }),
  });
  return await response.json();
};

const fieldsOf = async (name) => {
  const result = await ask(`{ __type(name: "${name}") { fields { name } } }`);
  return result.data?.__type?.fields?.map((field) => field.name) ?? [];
};

const groups = await fieldsOf("AccountWorkersInvocationsAdaptive");
const quantiles = (await fieldsOf("AccountWorkersInvocationsAdaptiveQuantiles")).filter((field) =>
  field.startsWith("cpuTime")
);
const max = groups.includes("max")
  ? (await fieldsOf("AccountWorkersInvocationsAdaptiveMax")).filter((field) => field.startsWith("cpuTime"))
  : [];

const query = `query ($accountTag: string, $scriptName: string, $start: Time, $end: Time) {
  viewer { accounts(filter: { accountTag: $accountTag }) {
    workersInvocationsAdaptive(limit: 1000, orderBy: [datetimeMinute_ASC],
      filter: { scriptName: $scriptName, datetime_geq: $start, datetime_leq: $end }) {
      dimensions { datetimeMinute status }
      sum { requests errors }
      quantiles { ${quantiles.join(" ") || "cpuTimeP50 cpuTimeP99"} }
      ${max.length > 0 ? `max { ${max.join(" ")} }` : ""}
    }
  } }
}`;

const result = await ask(query, { accountTag, scriptName, start, end });
console.log(JSON.stringify({ introspected: { groups, quantiles, max }, ...result }, null, 2));
