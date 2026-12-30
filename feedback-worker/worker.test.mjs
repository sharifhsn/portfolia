// node --test: runs the Worker's fetch handler with a fake GitHub.
// OLD_WORKER=path compares the old format against the previous Worker byte for byte.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";
import { cacheKey, effortIssue, normalizeQuery, searchUrl, validateEffort } from "./riir.js";

const filed = [];
// GET requests (search, repo checks) go to `gets`, which a test replaces; POSTs file issues.
const fetched = [];
let gets = async () => new Response("{}", { status: 500 });
let issueStatus = 201;
globalThis.fetch = async (url, init = {}) => {
  if ((init.method || "GET") === "GET") return fetched.push({ url, headers: init.headers }), gets(url, init);
  filed.push({ url, ...JSON.parse(init.body) });
  if (issueStatus !== 201) return new Response("no", { status: issueStatus });
  return new Response(JSON.stringify({ number: filed.length, html_url: `https://github.com/x/y/issues/${filed.length}` }), { status: 201 });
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

test("the film beta accepts drafts and files a beta-labelled note", async () => {
  const site = "oai-app-beta";
  const origin = "https://oai-app.beta.sharifhsn.dev";
  assert.equal((await post("/reports/draft", { site, offer: {} }, origin)).status, 200);
  const res = await post("/issues", { ...OLD, site, url: origin + "/" }, origin);
  assert.equal(res.status, 201);
  assert.deepEqual(filed.at(-1).labels, ["feedback", site]);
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

// ---- riir.sharifhsn.dev: search and Rust efforts ----

const RIIR = "https://riir.sharifhsn.dev";
const get = (path, origin = RIIR, e = env) =>
  worker.fetch(new Request(`https://feedback.sharifhsn.dev${path}`, { headers: { origin } }), e);
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const GH_REPO = { full_name: "BurntSushi/ripgrep", name: "ripgrep", html_url: "https://github.com/BurntSushi/ripgrep", description: "rg", stargazers_count: 50000,
  pushed_at: "2026-12-01T00:00:00Z", language: "Rust", owner: { avatar_url: "https://avatars.githubusercontent.com/u/1" }, homepage: "", archived: false, fork: false, private: false, extra: 1 };
const EFFORT = { v: 1, rust: { full_name: "BurntSushi/ripgrep" }, project: "grep", original: null, status: "implementation", note: "fast", contributor: "@someone", website: "" };

test("search queries: trimmed and lowercased for the cache, language:rust only with rust=1, 8 per page, best match", () => {
  assert.equal(normalizeQuery("  RipGrep \t Fast "), "ripgrep fast");
  assert.equal(cacheKey("ripgrep", true), "https://feedback.sharifhsn.dev/riir/search-cache?q=ripgrep&rust=1");
  assert.equal(cacheKey("ripgrep", false), "https://feedback.sharifhsn.dev/riir/search-cache?q=ripgrep&rust=0");
  const u = new URL(searchUrl("ripgrep", true));
  assert.equal(u.pathname, "/search/repositories");
  assert.equal(u.searchParams.get("q"), "ripgrep language:rust");
  assert.equal(u.searchParams.get("per_page"), "8");
  assert.equal(u.searchParams.get("sort"), null);
  assert.equal(new URL(searchUrl("grep", false)).searchParams.get("q"), "grep");
});

test("search answers the trimmed items, caches by normalised query, and sets CORS and cache-control", async () => {
  const store = new Map();
  globalThis.caches = { default: { match: async (r) => store.get(r.url)?.clone(), put: async (r, res) => void store.set(r.url, res) } };
  fetched.length = 0;
  gets = async () => json({ items: [GH_REPO] });
  const a = await get("/riir/search?q=%20RipGrep%20&rust=1");
  assert.equal(a.status, 200);
  assert.equal(a.headers.get("access-control-allow-origin"), RIIR);
  assert.match(a.headers.get("access-control-allow-methods"), /GET/);
  assert.equal(a.headers.get("cache-control"), "public, max-age=300");
  const body = await a.json();
  assert.deepEqual(body.items[0], { full_name: "BurntSushi/ripgrep", html_url: "https://github.com/BurntSushi/ripgrep", description: "rg", stars: 50000,
    pushed_at: "2026-12-01T00:00:00Z", language: "Rust", owner_avatar: "https://avatars.githubusercontent.com/u/1", homepage: null, archived: false, fork: false });
  assert.equal(fetched[0].headers.authorization, "Bearer t");
  const b = await get("/riir/search?q=ripgrep&rust=1");
  assert.deepEqual(await b.json(), body);
  assert.equal(fetched.length, 1, "second call is served from the cache");
  await get("/riir/search?q=ripgrep");
  assert.equal(fetched.length, 2, "rust and any-language searches are cached apart");
  assert.equal(new URL(fetched[1].url).searchParams.get("q"), "ripgrep");
  delete globalThis.caches;
});

test("search refuses bad queries, rate limits, and turns GitHub's limits into busy", async () => {
  assert.equal((await get("/riir/search?q=a")).status, 400);
  assert.equal((await get("/riir/search?q=%20%20")).status, 400);
  assert.equal((await get(`/riir/search?q=${"x".repeat(101)}`)).status, 400);
  assert.equal((await get("/riir/search?q=ripgrep", "https://evil.example")).status, 403);
  const limited = await get("/riir/search?q=ripgrep", RIIR, { ...env, SEARCH_LIMIT: { limit: async () => ({ success: false }) } });
  assert.equal(limited.status, 429);
  assert.deepEqual(await limited.json(), { error: "slow down" });
  for (const status of [403, 429]) {
    gets = async () => json({ message: "rate limit" }, status);
    const r = await get("/riir/search?q=ripgrep");
    assert.equal(r.status, 503);
    assert.deepEqual(await r.json(), { error: "busy" });
  }
  fetched.length = 0;
  gets = async () => json({ items: [] });
  await get("/riir/search?q=ripgrep", RIIR, { ...env, GITHUB_TOKEN: undefined });
  assert.equal(fetched[0].headers.authorization, undefined, "no token: unauthenticated");
});

test("effort validation refuses bad shapes with 400 before any GitHub call", async () => {
  const bad = [
    {}, { ...EFFORT, v: 2 }, { ...EFFORT, rust: null }, { ...EFFORT, rust: { full_name: "ripgrep" } }, { ...EFFORT, rust: { full_name: "a/b/c" } },
    { ...EFFORT, rust: { full_name: "a b/c" } }, { ...EFFORT, status: "done" }, { ...EFFORT, project: "Bad_Id" }, { ...EFFORT, project: "-x" },
    { ...EFFORT, project: null, original: null }, { ...EFFORT, project: null, original: {} }, { ...EFFORT, project: null, original: { url: "javascript:alert(1)" } },
    { ...EFFORT, project: null, original: { full_name: "nope" } }, { ...EFFORT, note: "x".repeat(401) }, { ...EFFORT, contributor: "x".repeat(41) },
    { ...EFFORT, note: 5 }, { ...EFFORT, contributor: "a\nb" }, { ...EFFORT, project: null, original: "grep" },
  ];
  for (const b of bad) assert.ok(validateEffort(b).error, JSON.stringify(b));
  fetched.length = 0;
  filed.length = 0;
  for (const b of bad) {
    const r = await post("/riir/effort", b, RIIR);
    assert.equal(r.status, 400, JSON.stringify(b));
    assert.equal(typeof (await r.json()).error, "string");
  }
  const notJson = await worker.fetch(new Request("https://feedback.sharifhsn.dev/riir/effort", { method: "POST", body: "{", headers: { origin: RIIR } }), env);
  assert.equal(notJson.status, 400);
  assert.equal(fetched.length + filed.length, 0);
  assert.equal((await post("/riir/effort", EFFORT, "https://evil.example")).status, 403);
});

test("the effort honeypot answers ok and files nothing", async () => {
  fetched.length = 0;
  filed.length = 0;
  const r = await post("/riir/effort", { ...EFFORT, website: "http://spam" }, RIIR);
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { ok: true });
  assert.equal(fetched.length + filed.length, 0);
});

test("effort uses the /issues rate limit", async () => {
  const limited = await worker.fetch(new Request("https://feedback.sharifhsn.dev/riir/effort", { method: "POST", body: JSON.stringify(EFFORT), headers: { origin: RIIR } }),
    { ...env, LIMIT: { limit: async () => ({ success: false }) } });
  assert.equal(limited.status, 429);
  assert.deepEqual(await limited.json(), { error: "slow down" });
});

test("effort checks the repo: missing, private, fork and non-Rust are refused; 30% Rust by bytes passes", async () => {
  const cases = [
    [{ status: 404 }, null, 422, "not found"],
    [{ ...GH_REPO, private: true }, null, 422, "not found"],
    [{ ...GH_REPO, fork: true }, null, 422, "not rust"],
    [{ ...GH_REPO, language: "C" }, { C: 80, Rust: 20 }, 422, "not rust"],
    [{ ...GH_REPO, language: "C" }, { C: 70, Rust: 30 }, 201, null],
  ];
  for (const [repo, langs, status, error] of cases) {
    gets = async (url) => url.endsWith("/languages") ? json(langs) : repo.status ? json({}, repo.status) : json(repo);
    const r = await post("/riir/effort", EFFORT, RIIR);
    assert.equal(r.status, status, JSON.stringify(repo));
    if (error) assert.deepEqual(await r.json(), { error });
  }
});

test("an effort files one 'effort' issue with a parseable json effort block", async () => {
  gets = async () => json(GH_REPO);
  filed.length = 0;
  const r = await post("/riir/effort", EFFORT, RIIR);
  assert.equal(r.status, 201);
  assert.deepEqual(await r.json(), { ok: true, number: 1, url: "https://github.com/x/y/issues/1" });
  const issue = filed[0];
  assert.equal(issue.url, "https://api.github.com/repos/sharifhsn/rust-rewrite-index/issues");
  assert.deepEqual(issue.labels, ["effort"]);
  assert.equal(issue.title, "Rust effort: BurntSushi/ripgrep → grep");
  const blocks = [...issue.body.matchAll(/```json effort\n([\s\S]*?)\n```/g)];
  assert.equal(blocks.length, 1);
  assert.equal(issue.body.split("\n")[0], "Reported on riir.sharifhsn.dev: https://github.com/BurntSushi/ripgrep is a full rewrite of `grep`.");
  const rec = JSON.parse(blocks[0][1]);
  assert.deepEqual(Object.keys(rec), ["project", "original", "name", "url", "status", "note", "contributor", "submitted"]);
  assert.deepEqual({ ...rec, submitted: 0 }, { project: "grep", original: null, name: "ripgrep", url: "https://github.com/BurntSushi/ripgrep",
    status: "implementation", note: "fast", contributor: "someone", submitted: 0 });
  assert.match(rec.submitted, /^\d{4}-\d{2}-\d{2}$/);
});

test("an effort for a project not in the index names the original, and backticks can't break the fence", () => {
  const { effort } = validateEffort({ ...EFFORT, project: null, original: { full_name: "coreutils/coreutils" }, status: "underway", note: "```\nbreak", contributor: "" });
  const { title, body } = effortIssue(effort, GH_REPO, Date.UTC(2026, 11, 9));
  assert.equal(title, "Rust effort: BurntSushi/ripgrep → coreutils");
  assert.match(body, /^Reported on riir\.sharifhsn\.dev: https:\/\/github\.com\/BurntSushi\/ripgrep is a partial rewrite of a project not yet in the index\.\n\n```json effort\n/);
  assert.equal(body.match(/```/g).length, 2);
  const rec = JSON.parse(body.match(/```json effort\n([\s\S]*?)\n```/)[1]);
  assert.deepEqual(rec.original, { full_name: "coreutils/coreutils", url: "https://github.com/coreutils/coreutils", name: "coreutils" });
  assert.equal(rec.note, "```\nbreak");
  assert.equal(rec.contributor, null);
  assert.equal(rec.submitted, "2026-12-09");
  const typed = validateEffort({ ...EFFORT, project: null, original: { name: "GNU grep", url: "https://www.gnu.org/software/grep/" } }).effort;
  assert.equal(effortIssue(typed, GH_REPO).title, "Rust effort: BurntSushi/ripgrep → GNU grep");
});

test("when GitHub won't file an effort it is queued with its label, and the cron files it as is", async () => {
  gets = async () => json(GH_REPO);
  const queued = new Map();
  const qenv = { ...env, QUEUE: { put: async (k, v) => void queued.set(k, v), list: async () => ({ keys: [...queued.keys()].map((name) => ({ name })) }),
    get: async (k) => JSON.parse(queued.get(k)), delete: async (k) => void queued.delete(k) } };
  issueStatus = 502;
  const r = await worker.fetch(new Request("https://feedback.sharifhsn.dev/riir/effort", { method: "POST", body: JSON.stringify(EFFORT), headers: { origin: RIIR } }), qenv);
  issueStatus = 201;
  assert.equal(r.status, 202);
  assert.deepEqual(await r.json(), { ok: true, queued: true });
  filed.length = 0;
  await worker.scheduled({}, qenv);
  assert.deepEqual(filed[0].labels, ["effort"]);
  assert.match(filed[0].body, /```json effort/);
  assert.equal(queued.size, 0);
});

// hub.js with a fake Durable Object context: sockets, tags, storage.
import { Hub, MAX_PER_IP } from "./hub.js";
function fakeHub() {
  const socks = [], store = new Map();
  const ctx = {
    storage: { get: async (k) => store.get(k), put: async (k, v) => store.set(k, v) },
    acceptWebSocket: (ws, tags) => socks.push({ ws, tags }),
    getWebSockets: (tag) => socks.filter((s) => !tag || s.tags.includes(tag)).map((s) => s.ws),
    setWebSocketAutoResponse: () => {},
  };
  return { hub: new Hub(ctx, {}), socks };
}
class FakeSocket { constructor() { this.sent = []; } send(m) { this.sent.push(JSON.parse(m)); } close() {} }
globalThis.WebSocketPair ??= class { constructor() { this[0] = new FakeSocket(); this[1] = new FakeSocket(); } };
const OrigResponse = Response;
after(() => { globalThis.Response = OrigResponse; });
const watch = (hub, ip, after = 0) => hub.fetch(new Request(`https://hub/watch?after=${after}`, { headers: { upgrade: "websocket", "cf-connecting-ip": ip } }));

test("hub: a filed note reaches every watcher, and a late watcher gets the backlog", async () => {
  globalThis.Response = class extends OrigResponse { constructor(b, i = {}) { super(b, { ...i, status: i.status === 101 ? 200 : i.status }); this.webSocket = i.webSocket; } };
    const { hub, socks } = fakeHub();
    await watch(hub, "1.1.1.1");
    await hub.fetch(new Request("https://hub/notify", { method: "POST", body: JSON.stringify({ repo: "r", number: 7, site: "bench", created: 1000 }) }));
    assert.deepEqual(socks[0].ws.sent, [[{ repo: "r", number: 7, site: "bench", created: 1000 }]]);
    await watch(hub, "2.2.2.2", 999);
    assert.deepEqual(socks[1].ws.sent, [[{ repo: "r", number: 7, site: "bench", created: 1000 }]]);
    await watch(hub, "3.3.3.3", 1000);
    assert.deepEqual(socks[2].ws.sent, []);
  globalThis.Response = OrigResponse;
});

test("hub: at most MAX_PER_IP sockets per address", async () => {
  globalThis.Response = class extends OrigResponse { constructor(b, i = {}) { super(b, { ...i, status: i.status === 101 ? 200 : i.status }); } };
    const { hub } = fakeHub();
    for (let i = 0; i < MAX_PER_IP; i++) assert.equal((await watch(hub, "9.9.9.9")).status, 200);
    assert.equal((await watch(hub, "9.9.9.9")).status, 429);
    assert.equal((await watch(hub, "8.8.8.8")).status, 200);
  globalThis.Response = OrigResponse;
});

test("filing a note notifies the hub, and /watch goes to the hub", async () => {
  const seen = [];
  const hubEnv = { ...env, HUB: { idFromName: (n) => n, get: () => ({ fetch: async (r, i) => { seen.push(typeof r === "string" ? JSON.parse(i.body) : new URL(r.url).pathname); return new Response(null, { status: 204 }); } }) } };
  const res = await worker.fetch(new Request("https://feedback.sharifhsn.dev/issues", { method: "POST", body: JSON.stringify({ ...OLD, site: "bench" }), headers: { origin: "https://bomain.sharifhsn.dev" } }), hubEnv, { waitUntil: (p) => p });
  assert.equal(res.status, 201);
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(seen[0].site, "bench");
  assert.equal(seen[0].repo, "sharifhsn/site-feedback");
  await worker.fetch(new Request("https://feedback.sharifhsn.dev/watch", { headers: { upgrade: "websocket" } }), hubEnv, {});
  assert.equal(seen[1], "/watch");
});

test("public site feedback uses a separate site label and the standard draft", async () => {
  for (const site of ["vm", "lev", "blood", "feedback", "passkey", "scratch", "oai-app"]) {
    const origin = "https://" + site + ".sharifhsn.dev";
    assert.equal((await post("/reports/draft", { site, offer: {} }, origin)).status, 200);
    const result = await post("/issues", {site, comment: "example", url: origin + "/"}, origin);
    assert.equal(result.status, 201);
    assert.deepEqual(filed.at(-1).labels, ["feedback", site]);
  }
});

test("standalone feedback uses fixed public locations and never reflects query strings", async () => {
  for (const site of ["passkey", "scratch", "oai-app", "workspace"]) {
    const res = await worker.fetch(new Request("https://feedback.sharifhsn.dev/for/" + site + "?invite=PRIVATE"), env);
    assert.equal(res.status, site === "workspace" ? 404 : 200);
    const html = await res.text();
    assert.doesNotMatch(html, /PRIVATE|location.href|document.referrer/);
    if (res.ok) assert.ok(html.includes("https://" + site + ".sharifhsn.dev/"));
  }
});

test("reviewed layout edits retain units and redact sensitive values", async () => {
  const edits = [{property:"width", before:"183.64px", after:"200px"},
    {property:"text", before:"user@example.org", after:"Updated"}];
  const r = await post("/issues", {...OLD, v:1, changes:edits, request:"Update layout"});
  assert.equal(r.status,201);
  const report=filed.at(-1).body;
  assert.match(report,/Reviewed changes/);
  assert.match(report,/183.64px/);
  assert.match(report,/200px/);
  assert.doesNotMatch(report,/user@example.org/);
});

test("the homepage links all example sites and keeps the protocol addressable", async () => {
  const get = (path, method = "GET") => worker.fetch(new Request("https://feedback.sharifhsn.dev" + path, {method}), env);
  const home = await (await get("/")).text();
  assert.match(home, /<h1>Feedback<\/h1>/);
  assert.match(home, /href="\/protocol"/);
  assert.match(home, /data-site="feedback"/);
  assert.match(home, /mcp --reporter/);
  assert.match(await (await get("/protocol")).text(), /Feedback Protocol — Working Draft/);
  for (const scene of ["trail", "contacts", "docs"]) {
    const path = "/demo/" + scene;
    assert.ok(home.includes('href="' + path + '"'));
    assert.ok(home.includes('src="/examples/' + scene + '.webp"'));
    const res = await get(path + "?text=DO_NOT_REFLECT");
    assert.equal(res.status, 200);
    const html = await res.text();
    assert.match(html, /createFeedbackInspector/);
    assert.match(html, /connect-src 'none'/);
    assert.doesNotMatch(html, /DO_NOT_REFLECT|\/issues|site-pet\.js/);
    const head = await get(path, "HEAD");
    assert.equal(head.status, 200);
    assert.equal(await head.text(), "");
  }
  assert.equal((await get("/demo/unknown")).status, 404);
  assert.equal((await get("/demo/trail", "POST")).status, 404);
});

test("exact pasted URL uses the public repository endpoint and keeps private results out", async () => {
  globalThis.caches = undefined;
  gets = async url => {
    assert.equal(url, "https://api.github.com/repos/burntsushi/ripgrep");
    return json(GH_REPO);
  };
  const r = await get("/riir/search?q=https://github.com/BurntSushi/ripgrep.git&rust=1");
  assert.equal((await r.json()).items[0].full_name, GH_REPO.full_name);
  gets = async () => json({ ...GH_REPO, private: true });
  assert.deepEqual((await (await get("/riir/search?q=hidden/repo")).json()).items, []);
});

test("a checked Rust repo can request classification, native indexing or an alternative", async () => {
  gets = async () => json(GH_REPO);
  for (const status of ["auto", "native", "alternative"]) {
    const project = status === "alternative" ? "grep" : null;
    const r = await post("/riir/effort", { ...EFFORT, project, status }, RIIR);
    assert.equal(r.status, 201);
    const body = filed.at(-1).body;
    assert.equal(JSON.parse(body.split("```json effort\n")[1].split("\n```")[0]).status, status);
    assert.doesNotMatch(body, /partial rewrite|full rewrite|undefined/);
  }
  assert.ok(validateEffort({ ...EFFORT, status: "native" }).error);
  assert.ok(validateEffort({ ...EFFORT, rust: { full_name: "abc/.." } }).error);
  assert.ok(validateEffort({ ...EFFORT, project: null, status: "alternative" }).error);
  gets = async () => json({ ...GH_REPO, archived: true });
  assert.equal((await post("/riir/effort", EFFORT, RIIR)).status, 422);
});

test("reviewed paragraphs reach GitHub past the old 600-character cutoff", async () => {
  const before = "Text ".repeat(770) + "before";
  const after = "Text ".repeat(770) + "after";
  const res = await post("/issues", {...OLD, v:1, changes:[{property:"text", before, after}]});
  assert.equal(res.status, 201);
  const body = filed.at(-1).body;
  assert.ok(body.includes(before) && body.includes(after));
});

test("reviewed inline formatting retains long excerpts and redacts private text", async () => {
  const after = 'Italic “' + 'Word '.repeat(190) + 'final phrase”';
  const changes = [{property:"formatting", before:"Bold “user@example.org”", after}];
  const res = await post("/issues", {...OLD, v:1, changes});
  assert.equal(res.status, 201);
  const body = filed.at(-1).body;
  assert.ok(body.includes(after) && body.includes('"formatting"'));
  assert.doesNotMatch(body,/user@example.org/);
});

function batchFixture() {
  const kv = new Map();
  const notified = [];
  const testEnv = {
    ...env,
    QUEUE: {
      put: async (k,v) => kv.set(k,v),
      get: async k => kv.has(k) ? JSON.parse(kv.get(k)) : null,
      list: async ({prefix}) => ({keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name}))}),
      delete: async k=>kv.delete(k),
    },
    HUB: {idFromName: n=>n,get: ()=>({fetch:async (url,init)=>notified.push(JSON.parse(init.body))})},
  };
  const notes = [
    {request:"Rename the title", url:"https://imre.sharifhsn.dev/?token=private", selector:"h1", changes:[{property:"text",before:"Title",after:"Imre"}]},
    {request:"Move the diagram", url:"https://imre.sharifhsn.dev/intro/", region:{x:20,y:10,w:200,h:88}, quote:"user@example.org", context:[{type:"errors",entries:[{message:"Missing image"}]}]},
  ];
  const send = (args={}) => worker.fetch(new Request("https://feedback.sharifhsn.dev/issues",{
    method:"POST",headers:{origin:"https://imre.sharifhsn.dev","content-type":"application/json"},
    body:JSON.stringify({site:"imre",v:1,batchId:"070d1306-bd9a-415d-b094-a481335cfeca",notes,...args})
  }),testEnv);
  return {send,notes,notified,testEnv,kv};
}

test("multiple annotations create one routed issue and a retry shares its receipt", async()=>{
  const {send,notified} = batchFixture();
  filed.length=0;
  const [first,second] = await Promise.all([send(),send()]);
  assert.equal(first.status,201);
  assert.deepEqual(await first.json(),await second.json());
  assert.equal((await send()).status,201);
  assert.equal(filed.length,1);
  assert.equal(notified.length,1);
  assert.equal(notified[0].site,"imre");
  const issue=filed[0];
  assert.deepEqual(issue.labels,["feedback","imre"]);
  assert.match(issue.title,/^\[imre\] 2 notes/);
  assert.match(issue.body,/Note 1[\s\S]*Rename the title[\s\S]*"after": "Imre"[\s\S]*Note 2[\s\S]*Move the diagram[\s\S]*200×88[\s\S]*Missing image/);
  assert.doesNotMatch(issue.body,/token=private|user@example.org/);
});

test("malformed, mixed-site or oversized batches never file a partial issue", async()=>{
  const {send,notes}=batchFixture();
  const n=filed.length;
  for (const bad of [[],null,[...notes,null],[...notes,{site:'lev',request:'x'}],[...notes,{request:'  '}]])
    assert.equal((await send({notes:bad})).status,400);
  assert.equal((await send({notes:Array(35).fill({request:"x".repeat(2000)})})).status,413);
  assert.equal(filed.length,n);
});

test("batch fallback and RIIR routing operate on the entire issue", async()=>{
  const {send,kv,testEnv}=batchFixture();
  issueStatus=502;
  try {
    assert.equal((await send({site:'riir'})).status,202);
    assert.equal((await send({site:'riir'})).status,202);
  } finally {issueStatus=201}
  assert.equal([...kv.keys()].filter(k=>k.startsWith('pending:')).length,1);
  const n=filed.length;
  await worker.scheduled({},testEnv);
  assert.equal(filed.length,n+1);
  assert.deepEqual(filed.at(-1).labels,['feedback']);
  assert.match(filed.at(-1).url,/rust-rewrite-index/);
  assert.match(filed.at(-1).body,/Note 2/);
});

test("a Clay project's sandboxed frame files under its Clay page", async () => {
  for (const [site, exp] of [["von-neumann-go", "von-neumann-machine-go-remix-7dad5"], ["von-neumann-c", "bomain-uv-18667-remix-7967b"]]) {
    const pre = await worker.fetch(new Request("https://feedback.sharifhsn.dev/issues", { method: "OPTIONS", headers: { origin: "null" } }), env);
    assert.equal(pre.headers.get("access-control-allow-origin"), "null");
    const draft = await post("/reports/draft", { v: 1, site, url: "about:srcdoc", offer: { state: true } }, "null");
    assert.deepEqual((await draft.json()).wants.map((w) => w.type), ["environment", "state"]);
    filed.length = 0;
    const res = await post("/issues", { v: 1, site, url: "about:srcdoc", selector: "#regs", quote: "rax", request: "Test", viewport: "900x600",
      context: [{ type: "state", data: { example: "Multiply", step: 4 } }] }, "null");
    assert.equal(res.status, 201);
    assert.deepEqual(filed[0].labels, ["feedback", site]);
    assert.ok(filed[0].body.includes(`**Page:** https://clay.now/?exp=${exp}\n`));
    assert.match(filed[0].body, /Multiply/);
  }
});

test("a sandboxed frame cannot file for other sites or reach other routes", async () => {
  filed.length = 0;
  for (const site of ["bomain", "bench", "unknown", "constructor", undefined]) {
    assert.equal((await post("/issues", { v: 1, site, request: "x" }, "null")).status, 403);
    assert.equal((await post("/reports/draft", { v: 1, site, offer: {} }, "null")).status, 403);
  }
  assert.equal((await post("/riir/effort", {}, "null")).status, 403);
  assert.equal((await worker.fetch(new Request("https://feedback.sharifhsn.dev/riir/search?q=x", { headers: { origin: "null" } }), env)).status, 403);
  assert.equal((await post("/issues", { v: 1, site: "von-neumann-go", request: "x" }, "https://example.com")).status, 403);
  assert.equal(filed.length, 0);
});

test("Freeman Alley sends the note alone and returns the same receipt on retry", async () => {
  const receipts = new Map();
  const config = { ...env, QUEUE: { get: key => receipts.get(key), put: (key, value) => receipts.set(key, JSON.parse(value)) } };
  const submit = (origin, data) => worker.fetch(new Request("https://feedback.sharifhsn.dev/issues", {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(data)
  }), config);
  const site = "freeman";
  const origin = "https://freeman.sharifhsn.dev";
  const alias = "https://freeman-alley.sharif-haason.workers.dev";
  const data = { v: 1, site, request: "The jump button is hard to reach", batchId: crypto.randomUUID(),
    url: origin + "/#private", context: [{ type: "state", text: "private" }], player: "private" };
  const before = filed.length;
  assert.equal((await submit(origin, { ...data, request: "a".repeat(40) })).status, 400);
  assert.equal((await submit(alias, { ...data, site: "main" })).status, 403);
  assert.equal((await submit("https://imre.sharifhsn.dev", data)).status, 403);
  for (const url of [origin, alias]) {
    const response = await submit(url, data);
    assert.equal(response.status, 201);
    assert.equal((await response.json()).number, before + 1);
  }
  assert.equal(filed.length, before + 1);
  const issue = filed.at(-1);
  assert.deepEqual(issue.labels, ["feedback", "freeman"]);
  assert.equal(issue.title, "[freeman] " + data.request);
  assert.match(issue.url, /sharifhsn\/site-feedback\/issues$/);
  assert.equal(issue.body, "> " + data.request + "\n\n**Game:** " + origin + "/");
});
