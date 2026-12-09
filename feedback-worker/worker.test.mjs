// node --test: runs the Worker's fetch handler with a fake GitHub.
// OLD_WORKER=path compares the old format against the previous Worker byte for byte.
import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

const filed = [];
globalThis.fetch = async (url, init) => {
  filed.push({ url, ...JSON.parse(init.body) });
  return new Response(JSON.stringify({ number: filed.length }), { status: 201 });
};
const env = { GITHUB_TOKEN: "t", REPO: "sharifhsn/site-feedback", REPOS: { riir: "sharifhsn/rust-rewrite-index" }, QUEUE: { put: async () => {} } };
const post = (path, body, origin = "https://bomain.sharifhsn.dev") =>
  worker.fetch(new Request(`https://feedback.sharifhsn.dev${path}`, {
    method: "POST", body: JSON.stringify(body),
    headers: { origin, "content-type": "application/json", "user-agent": "TestBrowser/1.0" },
  }), env);

const OLD = { site: "bomain", url: "https://bomain.sharifhsn.dev/vm/", selector: "#stage", quote: "Step 3", comment: "The arrow points the wrong way\nsecond line", viewport: "1440×900", website: "" };

test("the old format files exactly as the previous Worker did", async (t) => {
  if (!process.env.OLD_WORKER) return t.skip("set OLD_WORKER");
  const old = (await import(process.env.OLD_WORKER)).default;
  for (const body of [OLD, { ...OLD, region: { x: 1, y: 2, w: 30, h: 40 }, scroll: { x: 0, y: 5 }, dpr: 2, elements: ["canvas#stage"] }, { ...OLD, site: "riir" }]) {
    filed.length = 0;
    const a = await (await post("/issues", body)).json();
    const req = new Request("https://feedback.sharifhsn.dev/issues", { method: "POST", body: JSON.stringify(body), headers: { origin: "https://bomain.sharifhsn.dev", "user-agent": "TestBrowser/1.0" } });
    const b = await (await old.fetch(req, env)).json();
    assert.deepEqual(filed[0], filed[1]);
    assert.deepEqual({ ...a, number: 0 }, { ...b, number: 0 });
  }
});

test("a draft for bomain asks for the page's errors and a follow-up question", async () => {
  const res = await post("/reports/draft", { v: 1, site: "bomain", url: "https://bomain.sharifhsn.dev/", offer: { console: { error: 2, warn: 0 }, errors: 1, csp: 1, resources: { failed: 0, slow: 0 }, environment: true, state: true } });
  const d = await res.json();
  assert.equal(d.request.policy, "human_only");
  assert.deepEqual(d.wants.map((w) => w.type), ["console", "errors", "csp", "environment", "state"]);
  assert.equal(d.question.id, "before-error");
});

test("a draft for a site without a template gets the defaults and no question", async () => {
  const d = await (await post("/reports/draft", { v: 1, site: "wedeo", offer: { console: { error: 1 }, csp: 3 } }, "https://wedeo.sharifhsn.dev")).json();
  assert.deepEqual(d.wants.map((w) => w.type), ["console", "environment"]);
  assert.equal(d.question, null);
});

test("private or unknown sites are refused on both routes", async () => {
  assert.equal((await post("/reports/draft", { v: 1, site: "workspace", offer: {} })).status, 400);
  assert.equal((await post("/issues", { v: 1, site: "workspace", request: "x" })).status, 400);
  assert.equal((await post("/issues", { ...OLD }, "https://evil.example")).status, 403);
});

test("a v1 report puts the visitor's words first and the context below, redacted and collapsed", async () => {
  filed.length = 0;
  const res = await post("/issues", {
    v: 1, site: "bomain", url: "https://bomain.sharifhsn.dev/vm/?session=abc#x", website: "", viewport: "1440×900",
    request: "The page went blank after I picked the TLB. Mail me at sharif@example.com",
    comment: "The page went blank after I picked the TLB. Mail me at sharif@example.com",
    answer: { id: "before-error", text: "I clicked step 4" },
    context: [
      { type: "console", entries: [{ level: "error", t: 5321, text: "GPU lost, token=ghp_abcdefghijklmnopqrstuvwxyz0123" }, { level: "log", t: 1, text: "dropped" }] },
      { type: "csp", entries: [{ t: 900, directive: "img-src", blocked: "https://cdn.example/a.png?sig=secret", source: "https://bomain.sharifhsn.dev/lib/v1/bomain.js:12", disposition: "enforce" }] },
      { type: "environment", ua: "Chrome/146", viewport: "1440×900", dpr: 2, language: "en-US", color_scheme: "dark", webgpu: { vendor: "apple", architecture: "metal-3" } },
      { type: "state", data: { page: "/vm/", step: 4, picked: "TLB" } },
      { type: "made-up", data: 1 },
    ],
  });
  assert.equal(res.status, 201);
  const issue = filed[0];
  assert.equal(issue.title, "[bomain] The page went blank after I picked the TLB. Mail me at sharif@\u200bexample…");
  assert.deepEqual(issue.labels, ["feedback", "bomain"]);
  assert.ok(issue.body.startsWith("The page went blank after I picked the TLB."), "request first, unquoted");
  assert.match(issue.body, /\*\*What did you do just before the error\?\*\*\nI clicked step 4/);
  assert.match(issue.body, /\*\*Page:\*\* https:\/\/bomain\.sharifhsn\.dev\/vm\/\n/);
  assert.match(issue.body, /<details><summary>Console errors and warnings \(1\)<\/summary>/);
  assert.match(issue.body, /\+5\.3 s  error  GPU lost, token=<token>/);
  assert.match(issue.body, /blocked https:\/\/cdn\.example\/a\.png by img-src/);
  assert.match(issue.body, /WebGPU: apple, metal-3/);
  assert.match(issue.body, /<summary>Where you were in Bomain<\/summary>/);
  assert.match(issue.body, /^The page went blank after I picked the TLB\. Mail me at sharif@\u200bexample\.com/, "the visitor's words are not redacted");
  for (const leak of ["ghp_", "sig=secret", "session=abc", "dropped", "made-up", "**Browser:**"]) assert.ok(!issue.body.includes(leak), leak);
});

test("a site that doesn't want a type drops it, and a made-up question is ignored", async () => {
  filed.length = 0;
  await post("/issues", { v: 1, site: "wedeo", url: "https://wedeo.sharifhsn.dev/", request: "Video stutters", answer: { id: "x", text: "fake question" }, viewport: "800×600",
    context: [{ type: "csp", entries: [{ directive: "img-src", blocked: "https://a.example/" }] }] }, "https://wedeo.sharifhsn.dev");
  const body = filed[0].body;
  assert.ok(!body.includes("security policy") && !body.includes("fake question"));
  assert.match(body, /\*\*Browser:\*\* TestBrowser\/1\.0/);
});

test("a huge report is cut to fit GitHub's limit", async () => {
  filed.length = 0;
  const entries = Array.from({ length: 50 }, (_, i) => ({ level: "error", t: i, text: "x".repeat(500) }));
  const errors = Array.from({ length: 20 }, () => ({ message: "m".repeat(500), stack: "s".repeat(1500) }));
  await post("/issues", { v: 1, site: "bomain", url: "https://bomain.sharifhsn.dev/", request: "big", context: [{ type: "console", entries }, { type: "errors", entries: errors }] });
  assert.ok(filed[0].body.length <= 60100, String(filed[0].body.length));
});

test("the pet's real shapes render: failed element loads, truncated state, no WebGPU", async () => {
  filed.length = 0;
  await post("/issues", { v: 1, site: "bomain", url: "https://bomain.sharifhsn.dev/", request: "shapes", comment: "shapes",
    context: [
      { type: "resources", failed: [{ url: "https://bomain.sharifhsn.dev/missing.png?x=1", kind: "img", status: 0 }] },
      { type: "environment", ua: "Firefox/140", viewport: "800×600", dpr: 1, webgpu: "unavailable" },
      { type: "state", data: { truncated: "{\"page\":\"/vm/\"" } },
    ] });
  const body = filed[0].body;
  assert.match(body, /failed  no response  img  https:\/\/bomain\.sharifhsn\.dev\/missing\.png\n/);
  assert.match(body, /WebGPU: unavailable/);
  assert.match(body, /"truncated"/);
});

test("drafts have their own rate limit, separate from /issues", async () => {
  const used = [];
  const limited = { ...env, LIMIT: { limit: async () => (used.push("issues"), { success: true }) }, DRAFT_LIMIT: { limit: async () => (used.push("draft"), { success: false }) } };
  const res = await worker.fetch(new Request("https://feedback.sharifhsn.dev/reports/draft", { method: "POST", body: JSON.stringify({ v: 1, site: "bomain", offer: {} }), headers: { origin: "https://bomain.sharifhsn.dev" } }), limited);
  assert.equal(res.status, 429);
  assert.deepEqual(used, ["draft"]);
});

test("Chrome's 'Uncaught Error:' messages aren't prefixed twice", async () => {
  filed.length = 0;
  await post("/issues", { v: 1, site: "bomain", url: "https://bomain.sharifhsn.dev/", request: "x", comment: "x",
    context: [{ type: "errors", entries: [{ kind: "error", t: 1, message: "Uncaught Error: boom" }, { kind: "rejection", t: 2, message: "nope" }] }] });
  assert.match(filed[0].body, /\+0\.0 s  Uncaught Error: boom\n/);
  assert.match(filed[0].body, /\+0\.0 s  Unhandled rejection: nope/);
});

test("a page's pick renders as a collapsed, redacted 'What was picked'", async () => {
  filed.length = 0;
  await post("/issues", { v: 1, site: "bomain", url: "https://bomain.sharifhsn.dev/vm/", request: "wrong label", comment: "wrong label", quote: "TLB",
    pick: { site: "bomain", part: { id: "tlb", label: "TLB", kind: "cache" }, path: ["CPU", "TLB"], text: "TLB, see https://x.example/a?k=secret" } });
  const body = filed[0].body;
  assert.match(body, /<details><summary>What was picked<\/summary>\n\n```json\n\{\n  "site": "bomain"/);
  assert.ok(body.includes('"label": "TLB"') && !body.includes("k=secret"));
});
