// Measure the user-isolate CPU of each request to a local `wrangler dev` with the V8 inspector
// profiler: start a profile, make one request and read its body, stop, sum the non-idle samples.
// The first request of each page after a restart is the cold one.
//
// Usage: node profile-local.mjs <base-url> <inspector-port> <runs> <path>...

const [base, port, runsText, ...paths] = process.argv.slice(2);
const runs = Number(runsText);

// The wrangler inspector proxy accepts only a DevTools origin.
const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const socket = new WebSocket(targets[0].webSocketDebuggerUrl, {
  headers: { Origin: "https://devtools.devprod.cloudflare.dev" },
});
await new Promise((resolve, reject) => {
  socket.addEventListener("open", resolve);
  socket.addEventListener("error", reject);
});

let nextId = 1;
const pending = new Map();
socket.addEventListener("message", (message) => {
  const data = JSON.parse(message.data);
  pending.get(data.id)?.(data.result);
});
const send = (method, params = {}) =>
  new Promise((resolve) => {
    const id = nextId++;
    pending.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });

const busyMs = ({ profile }) => {
  const idle = new Set(
    profile.nodes.filter((node) => node.callFrame.functionName === "(idle)").map((node) => node.id)
  );
  let busy = 0;
  profile.samples.forEach((node, index) => {
    if (!idle.has(node)) busy += profile.timeDeltas[index] ?? 0;
  });
  return busy / 1000;
};

await send("Profiler.enable");
await send("Profiler.setSamplingInterval", { interval: 50 });

const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

for (const path of paths) {
  const samples = [];
  let bytes = 0;
  for (let run = 0; run < runs; run += 1) {
    await send("Profiler.start");
    const response = await fetch(base + path, { headers: { "Accept-Encoding": "gzip, br" } });
    bytes = (await response.arrayBuffer()).byteLength;
    samples.push(busyMs(await send("Profiler.stop")));
  }
  const first = samples[0];
  const warm = samples.slice(1).sort((a, b) => a - b);
  console.log(
    [
      path,
      `bytes=${bytes}`,
      `first=${first.toFixed(2)}`,
      `warm p50=${quantile(warm, 0.5).toFixed(2)}`,
      `p99=${quantile(warm, 0.99).toFixed(2)}`,
      `max=${warm.at(-1).toFixed(2)}`,
    ].join(" ")
  );
}
socket.close();
process.exit(0);
