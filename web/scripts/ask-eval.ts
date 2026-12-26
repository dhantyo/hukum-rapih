import { readFile } from "node:fs/promises";
import path from "node:path";

import * as v from "valibot";

import { isPagefind } from "../src/lib/pagefind.ts";
import { findPasal } from "../src/lib/pasal-answers.ts";

const [directory] = process.argv.slice(2);

if (directory === undefined) {
  throw new Error("usage: ask-eval.ts <index-dir>");
}

const questions = v.parse(
  v.array(
    v.object({
      set: v.picklist(["practice", "blind"]),
      question: v.string(),
      answers: v.array(v.string()),
    })
  ),
  JSON.parse(
    await readFile(
      new URL("../fixtures/ask/questions.json", import.meta.url),
      "utf-8"
    )
  )
);

globalThis.fetch = async (input) => {
  const url = new URL(input instanceof Request ? input.url : input);

  return new Response(await readFile(path.join(directory, url.pathname)));
};

const index: unknown = await import(path.resolve(directory, "pagefind.js"));

if (!isPagefind(index)) {
  throw new Error(`${directory} holds no Pagefind index`);
}

await index.options({ basePath: "http://index/" });

await index.init();

for (const set of ["practice", "blind"] as const) {
  const asked = questions.filter((question) => question.set === set);
  const answerable = asked.filter(({ answers }) => answers.length > 0);
  let first = 0;
  let shown = 0;
  let refused = 0;

  for (const { question, answers } of asked) {
    // oxlint-disable-next-line no-await-in-loop -- one question at a time keeps the report in order.
    const found = await findPasal(index, question);
    const place = found.findIndex(({ url }) => answers.includes(url));

    if (answers.length === 0) {
      refused += found.length === 0 ? 1 : 0;
    } else {
      first += place === 0 ? 1 : 0;
      shown += place === -1 ? 0 : 1;
    }

    console.log(
      `${set}\t${answers.length === 0 ? "none" : place + 1}\t${question}\t${found.map(({ url }) => url).join(" ")}`
    );
  }

  console.log(
    `${set}: right pasal first ${first}/${answerable.length}, among those shown ${shown}/${answerable.length}; found nothing where there is nothing ${refused}/${asked.length - answerable.length}`
  );
}
