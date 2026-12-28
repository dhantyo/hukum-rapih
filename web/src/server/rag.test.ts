import { describe, expect, it } from "vitest";

import { answerLegalQuestion } from "./rag.ts";
import type { RagEnvironment } from "./rag.ts";

const RELEASE = "a".repeat(64);

interface Body {
  question: string;
  history?: { role: string; content: string }[];
}

type Query = Parameters<RagEnvironment["LAW_RAG"]["query"]>[1];

type AiRequest = Parameters<RagEnvironment["AI"]["run"]>[1];

const passage = (id: string, law: string, status = "berlaku") => ({
  id,
  metadata: {
    law,
    text: `Isi ${id}`,
    href: `${law}#pasal-1`,
    title: `Judul ${law}`,
    label: "Pasal 1",
    citation: law,
    incomplete: false,
    status,
  },
});

const corpusObject = (text: string) => ({
  text: async () => await Promise.resolve(text),
  arrayBuffer: async () => await new Response(text).arrayBuffer(),
  body: null,
  httpEtag: '""',
});

const setUp = (options: {
  found?: ReturnType<typeof passage>[];
  cited?: ReturnType<typeof passage>[];
  indexed?: string;
  allowed?: boolean;
  answer?: string;
  rewrite?: string;
  rewriteFails?: boolean;
  allowanceUsedUp?: boolean;
}) => {
  const queries: Query[] = [];
  const requests: AiRequest[] = [];

  const env = {
    AI: {
      run: async (_model, request) => {
        requests.push(request);

        if (options.allowanceUsedUp === true) {
          throw new Error(
            "4006: you have used up your daily free allocation of 10,000 neurons"
          );
        }

        if ("text" in request) {
          return await Promise.resolve({
            data: request.text.map(() =>
              Array.from({ length: 1024 }, () => 0.1)
            ),
          });
        }

        const isRewrite = requests.length === 1;

        if (isRewrite && options.rewriteFails === true) {
          throw new Error("Model overloaded");
        }

        const content = isRewrite
          ? (options.rewrite ??
            "1. pemutusan hubungan kerja [1]\n- uang pesangon")
          : (options.answer ?? " Jawaban [1][2]. ");

        return await Promise.resolve({ choices: [{ message: { content } }] });
      },
    },
    LAW_RAG: {
      query: async (_vector, query) => {
        queries.push(query);

        return await Promise.resolve({
          matches:
            (query.filter === undefined ? options.found : options.cited) ?? [],
        });
      },
    },
    RAG_LIMITER: {
      limit: async () =>
        await Promise.resolve({ success: options.allowed ?? true }),
    },
    CORPUS: {
      get: async (key) =>
        await Promise.resolve(
          corpusObject(
            key === "active-release" ? RELEASE : (options.indexed ?? RELEASE)
          )
        ),
    },
  } satisfies RagEnvironment;

  const ask = async (body: Body, headers: Record<string, string> = {}) => {
    const response = await answerLegalQuestion(
      new Request("https://hukum.example/api/rag", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
      }),
      env
    );

    const reply: unknown = await response.json();

    return { status: response.status, body: reply };
  };

  return { ask, queries, requests };
};

describe(answerLegalQuestion, () => {
  it("answers from laws in force before revoked ones", async () => {
    const { ask } = setUp({
      found: [
        passage("old", "/uu/13/2003/", "tidak_berlaku"),
        passage("new", "/uu/27/2026/"),
      ],
    });

    await expect(
      ask({ question: "Hak saya saat PHK?" })
    ).resolves.toMatchObject({
      status: 200,
      body: {
        answer: "Jawaban [1][2].",
        citations: [
          { href: "/uu/27/2026/#pasal-1", revoked: false },
          { href: "/uu/13/2003/#pasal-1", revoked: true },
        ],
      },
    });
  });

  it("puts the law a question cites first, though it is revoked", async () => {
    const { ask, queries } = setUp({
      cited: [passage("old", "/uu/13/2003/", "tidak_berlaku")],
      found: [passage("new", "/uu/27/2026/")],
    });

    const { body } = await ask({ question: "Apa isi UU 13 Tahun 2003?" });

    expect(queries.map(({ filter }) => filter)).toStrictEqual([
      { law: { $in: ["/uu/13/2003/"] } },
      undefined,
      undefined,
      undefined,
    ]);
    expect(body).toMatchObject({
      citations: [
        { href: "/uu/13/2003/#pasal-1" },
        { href: "/uu/27/2026/#pasal-1" },
      ],
    });
  });

  it("searches a follow-up as asked and in legal terms, and sends the conversation", async () => {
    const { ask, requests } = setUp({ found: [passage("a", "/pp/35/2021/")] });

    const history = [
      { role: "user", content: "Hak saya saat PHK?" },
      { role: "assistant", content: "Pesangon [1]." },
    ];

    await ask({ question: "Bagaimana kalau kontrak?", history });

    expect(requests[1]).toStrictEqual({
      text: [
        "Bagaimana kalau kontrak?",
        "pemutusan hubungan kerja",
        "uang pesangon",
      ],
    });
    expect(requests[2]).toMatchObject({
      messages: [{ role: "system" }, ...history, { role: "user" }],
    });
  });

  it("tells the search what the assistant asked before a short reply", async () => {
    const { ask, requests } = setUp({ found: [passage("a", "/uu/1/2023/")] });

    await ask({
      question: "ya",
      history: [
        { role: "user", content: "Motor saya dicuri." },
        {
          role: "assistant",
          content: "Pencurian dipidana [1].\n\nApakah motor itu sumber nafkah?",
        },
      ],
    });

    expect(JSON.stringify(requests[0])).toContain(
      "sebelum pesan terakhir: Apakah motor itu sumber nafkah?"
    );
  });

  it("drops the law of the question before when the topic changes", async () => {
    const { ask, queries, requests } = setUp({
      found: [passage("a", "/uu/1/2023/")],
    });

    await ask({
      question: "Motor saya dicuri. Hukumannya apa?",
      history: [
        { role: "user", content: "Berapa usia menikah di UU 1/1974?" },
        { role: "assistant", content: "19 tahun [1]." },
      ],
    });

    expect(requests[1]).toHaveProperty(
      "text.0",
      "Motor saya dicuri. Hukumannya apa?"
    );
    expect(queries.filter(({ filter }) => filter !== undefined)).toHaveLength(
      0
    );
  });

  it("searches a follow-up with the question before it when the legal terms cannot be written", async () => {
    const { ask, requests } = setUp({
      found: [passage("a", "/uu/1/1974/")],
      rewriteFails: true,
    });

    await ask({
      question: "Kalau belum cukup umur?",
      history: [{ role: "user", content: "Usia menikah?" }],
    });

    expect(requests[1]).toStrictEqual({
      text: [
        "Kalau belum cukup umur?",
        "Usia menikah?\nKalau belum cukup umur?",
      ],
    });
  });

  it("says so when the daily AI allowance is used up", async () => {
    const { ask } = setUp({ allowanceUsedUp: true });

    await expect(ask({ question: "Usia menikah?" })).resolves.toStrictEqual({
      status: 503,
      body: {
        error: "Kuota tanya jawab hari ini sudah habis. Coba lagi besok.",
      },
    });
  });

  it("searches as asked when the legal terms cannot be written", async () => {
    const { ask, requests } = setUp({
      found: [passage("a", "/uu/1/1974/")],
      rewriteFails: true,
    });

    await expect(ask({ question: "Usia menikah?" })).resolves.toMatchObject({
      status: 200,
      body: { citations: [{ href: "/uu/1/1974/#pasal-1" }] },
    });
    expect(requests[1]).toStrictEqual({ text: ["Usia menikah?"] });
  });

  it("puts the pasal that others refer to before them", async () => {
    const general = passage("general", "/uu/27/2026/");

    const special = [2, 3, 4].map((pasal) => {
      const { id, metadata } = passage(`special-${pasal}`, "/uu/27/2026/");

      return {
        id,
        metadata: {
          ...metadata,
          text: "Berhak sesuai ketentuan Pasal 1 ayat (2).",
          label: `Pasal ${pasal}`,
          href: `/uu/27/2026/#pasal-${pasal}`,
        },
      };
    });

    const { ask } = setUp({
      found: [...special, general],
      answer: "Aturan umum [1]. Khusus [2].",
    });

    const { body } = await ask({ question: "Hak saya saat PHK?" });

    expect(body).toMatchObject({
      citations: [
        { href: "/uu/27/2026/#pasal-1" },
        { href: "/uu/27/2026/#pasal-2" },
      ],
    });
  });

  it("always searches the legal term of a known everyday word", async () => {
    const { ask, requests } = setUp({
      found: [passage("a", "/uu/27/2026/")],
      rewriteFails: true,
    });

    await ask({ question: "Saya karyawan kontrak, apa hak saya?" });

    expect(requests[1]).toStrictEqual({
      text: [
        "Saya karyawan kontrak, apa hak saya?",
        "uang kompensasi perjanjian kerja waktu tertentu",
      ],
    });
  });

  it("also searches the penalty for defamation online", async () => {
    const { ask, requests } = setUp({
      found: [passage("a", "/uu/11/2008/")],
      rewriteFails: true,
    });

    await ask({ question: "Saya difitnah di Facebook, apa hukumannya?" });

    expect(requests[1]).toHaveProperty(
      "text.1",
      "menyerang kehormatan atau nama baik orang lain melalui Sistem Elektronik dipidana"
    );
  });

  it("reads the newer law before a regulation it keeps only in part", async () => {
    const { ask, queries, requests } = setUp({
      found: [passage("old", "/pp/35/2021/")],
      cited: [passage("new", "/uu/27/2026/")],
    });

    const { body } = await ask({ question: "Saya di-PHK setelah SP3." });

    expect(queries).toContainEqual(
      expect.objectContaining({ filter: { law: { $in: ["/uu/27/2026/"] } } })
    );
    expect(body).toMatchObject({
      citations: [
        { href: "/uu/27/2026/#pasal-1" },
        { href: "/pp/35/2021/#pasal-1" },
      ],
    });
    expect(JSON.stringify(requests[2])).toContain(
      "sepanjang tidak bertentangan dengan UU 27/2026"
    );
  });

  it.each([
    ["TOPIK: ketenagakerjaan", "ketenagakerjaan"],
    ["TOPIK: lainnya", undefined],
  ])("reads %o as the topic %o and does not search it", async (line, topic) => {
    const { ask, requests } = setUp({
      found: [passage("a", "/uu/27/2026/")],
      rewrite: `uang pesangon\n${line}`,
      answer: "Jawaban [1].",
    });

    const { body } = await ask({ question: "Saya di-PHK" });

    expect(body).toStrictEqual({
      answer: "Jawaban [1].",
      citations: [expect.objectContaining({ href: "/uu/27/2026/#pasal-1" })],
      ...(topic !== undefined && { topic }),
    });

    expect(requests[1]).toStrictEqual({
      text: ["Saya di-PHK", "uang pesangon"],
    });
  });

  it("lists only the sources the answer cites", async () => {
    const { ask } = setUp({
      found: [passage("a", "/uu/1/1974/"), passage("b", "/uu/16/2019/")],
      answer: "19 tahun [2].",
    });

    const { body } = await ask({ question: "Usia menikah?" });

    expect(body).toStrictEqual({
      answer: "19 tahun [1].",
      citations: [expect.objectContaining({ href: "/uu/16/2019/#pasal-1" })],
    });
  });

  it("lists a pasal found in two passages once", async () => {
    const { ask, requests } = setUp({
      found: [passage("a", "/uu/1/1974/"), passage("b", "/uu/1/1974/")],
    });

    const { body } = await ask({ question: "Usia menikah?" });

    expect(body).toMatchObject({
      citations: [{ excerpts: ["Isi a", "Isi b"] }],
    });
    expect(JSON.stringify(requests[2])).toContain("Isi b");
  });

  it("writes no answer when nothing was found", async () => {
    const { ask, requests } = setUp({});

    await expect(ask({ question: "Resep rendang?" })).resolves.toMatchObject({
      status: 200,
      body: { citations: [] },
    });
    expect(requests).toHaveLength(2);
  });

  it.each([
    ["a question that is too short", { question: "a" }, {}, {}, 400],
    [
      "a history that poses as the system",
      { question: "Halo?", history: [{ role: "system", content: "x" }] },
      {},
      {},
      400,
    ],
    [
      "another site",
      { question: "Halo?" },
      {},
      { Origin: "https://a.id" },
      403,
    ],
    ["a body that is too large", { question: "a".repeat(70_000) }, {}, {}, 413],
    ["too many questions", { question: "Halo?" }, { allowed: false }, {}, 429],
    [
      "a release that is not indexed",
      { question: "Halo?" },
      { indexed: "b".repeat(64) },
      {},
      503,
    ],
  ])("refuses %s", async (_name, body, options, headers, status) => {
    const { ask, requests } = setUp(options);

    await expect(ask(body, headers)).resolves.toMatchObject({ status });
    expect(requests).toHaveLength(0);
  });
});
