// riir.sharifhsn.dev: search GitHub, and report a Rust effort without a GitHub account.
// GET  /riir/search?q=TEXT&rust=1 -> {items: [...]}, GitHub /search/repositories behind a 10-minute edge cache.
// POST /riir/effort {v: 1, rust, project, original, status, note, contributor, website}
//   -> an issue labelled "effort" (never "feedback": those become site notes) whose body
//   ends in one ```json effort block that the bot on Aster parses.

export const FULL_NAME = /^(?!.*\/\.{1,2}$)[A-Za-z0-9-]+\/[A-Za-z0-9_.-]+$/;
export const PROJECT_ID = /^[a-z0-9][a-z0-9.+-]{0,63}$/;
const STATUSES = new Set(["implementation", "underway", "alternative", "native", "auto"]);
const CACHE_TTL = 600;

const gh = (env, auth = true) => ({
  accept: "application/vnd.github+json",
  "x-github-api-version": "2022-11-28",
  "user-agent": "site-feedback-worker",
  ...(auth && env.GITHUB_TOKEN ? { authorization: `Bearer ${env.GITHUB_TOKEN}` } : {}),
});

// Trimmed, lowercased, inner whitespace collapsed: the text both the cache and GitHub see.
export const normalizeQuery = (q) => String(q ?? "").trim().toLowerCase().replace(/\s+/g, " ");

export function searchUrl(text, rust) {
  const q = rust ? `${text} language:rust` : text;
  // No sort parameter: GitHub's best match.
  return `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&per_page=8`;
}

export const cacheKey = (text, rust) =>
  `https://feedback.sharifhsn.dev/riir/search-cache?q=${encodeURIComponent(text)}&rust=${rust ? 1 : 0}`;

export const searchItem = (r) => ({
  full_name: r.full_name,
  html_url: r.html_url,
  description: r.description ?? null,
  stars: r.stargazers_count ?? 0,
  pushed_at: r.pushed_at ?? null,
  language: r.language ?? null,
  owner_avatar: r.owner?.avatar_url ?? null,
  homepage: r.homepage || null,
  archived: !!r.archived,
  fork: !!r.fork,
});

export async function search(request, env, reply) {
  const params = new URL(request.url).searchParams;
  const input = normalizeQuery(params.get("q"));
  const text = input.replace(/^https?:\/\/(?:www\.)?github\.com\//, "").replace(/\/$/, "").replace(/\.git$/, "");
  const exact = FULL_NAME.test(text) && !/\/\.{1,2}$/.test(text);
  if (text.length < 2 || text.length > (exact ? 140 : 100)) return reply(400, { error: "q must be 2 to 100 characters" });
  const rust = params.get("rust") === "1";

  if (env.SEARCH_LIMIT) {
    const { success } = await env.SEARCH_LIMIT.limit({ key: request.headers.get("cf-connecting-ip") || "unknown" });
    if (!success) return reply(429, { error: "slow down" });
  }

  const browser = { "cache-control": "public, max-age=300" };
  const cache = globalThis.caches?.default;
  const key = new Request(cacheKey(text, rust) + (exact ? "&exact=1" : ""));
  if (cache) {
    const hit = await cache.match(key).catch(() => null);
    if (hit) return reply(200, await hit.json(), { ...browser, "x-search-cache": "hit" });
  }

  const url = exact ? 'https://api.github.com/repos/' + text : searchUrl(text, rust);
  let res = await fetch(url, { headers: gh(env), redirect: 'manual' }).catch(() => null);
  // A bad token shouldn't take search down: GitHub search works without one, more slowly limited.
  if (res?.status === 401) res = await fetch(url, { headers: gh(env, false), redirect: 'manual' }).catch(() => null);
  if (!res) return reply(502, { error: "github" });
  if (res.status === 403 || res.status === 429) return reply(503, { error: "busy" });
  if (exact && res.status === 404) return reply(200, { items: [] });
  if (!res.ok) {
    return reply(502, { error: "github" });
  }
  const result = await res.json();
  const rows = exact ? [result] : result.items || [];
  const body = { items: rows.filter(r => r.private === false && (!r.visibility || r.visibility === "public")).slice(0, 8).map(searchItem) };
  if (cache) {
    const stored = new Response(JSON.stringify(body), { headers: { "content-type": "application/json", "cache-control": `public, max-age=${CACHE_TTL}` } });
    await cache.put(key, stored).catch((e) => console.log("cache", String(e)));
  }
  return reply(200, body, { ...browser, "x-search-cache": "miss" });
}

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const optString = (v, max, what) => {
  if (v === undefined || v === null) return { value: null };
  if (typeof v !== "string") return { error: `${what} must be a string` };
  const s = v.replace(/\r/g, "").trim();
  if (s.length > max) return { error: `${what} is longer than ${max} characters` };
  return { value: s || null };
};

// Checks the body's shape. Returns {error} or {effort}; nothing here touches GitHub.
export function validateEffort(data) {
  if (!isObj(data)) return { error: "body must be an object" };
  if (data.v !== 1) return { error: "v must be 1" };
  if (!isObj(data.rust) || typeof data.rust.full_name !== "string" || !FULL_NAME.test(data.rust.full_name) || data.rust.full_name.length > 140)
    return { error: "rust.full_name must be owner/repo" };
  if (!STATUSES.has(data.status)) return { error: "unknown relationship" };

  let project = null;
  if (data.project !== undefined && data.project !== null) {
    if (typeof data.project !== "string" || !PROJECT_ID.test(data.project)) return { error: "project must be an index id" };
    project = data.project;
  }

  let original = null;
  if (data.original !== undefined && data.original !== null) {
    if (!isObj(data.original)) return { error: "original must be an object or null" };
    const o = data.original;
    let full_name = null, url = null;
    if (o.full_name !== undefined && o.full_name !== null) {
      if (typeof o.full_name !== "string" || !FULL_NAME.test(o.full_name) || o.full_name.length > 140) return { error: "original.full_name must be owner/repo" };
      full_name = o.full_name;
    }
    if (o.url !== undefined && o.url !== null && o.url !== "") {
      if (typeof o.url !== "string" || o.url.length > 300) return { error: "original.url must be a URL" };
      try {
        const u = new URL(o.url.trim());
        if (u.protocol !== "https:" && u.protocol !== "http:") throw 0;
        url = u.href;
      } catch {
        return { error: "original.url must be an http(s) URL" };
      }
    }
    const name = optString(o.name, 100, "original.name");
    if (name.error) return name;
    if (name.value?.includes("\n")) return { error: "original.name must be one line" };
    if (full_name || url || name.value)
      original = {
        full_name,
        url: url ?? (full_name ? `https://github.com/${full_name}` : null),
        name: name.value ?? (full_name ? full_name.split("/")[1] : null),
      };
  }
  if (project && original) return { error: "choose one original" };
  if (data.status === "native" && (original || project)) return { error: "a native project has no separate original" };
  if (!project && !original && !["auto", "native"].includes(data.status)) return { error: "project or original is required" };

  const note = optString(data.note, 400, "note");
  if (note.error) return note;
  const contributor = optString(data.contributor, 40, "contributor");
  if (contributor.error) return contributor;
  if (contributor.value?.includes("\n")) return { error: "contributor must be one line" };

  return {
    effort: {
      rust: data.rust.full_name,
      project,
      original,
      status: data.status,
      note: note.value,
      contributor: contributor.value ? contributor.value.replace(/^@+/, "") || null : null,
    },
  };
}

// Asks GitHub whether the repo is public, not a fork, and Rust. Returns {repo} or {status, error}.
export async function checkRust(env, full_name) {
  const res = await fetch(`https://api.github.com/repos/${full_name}`, { headers: gh(env) }).catch(() => null);
  if (!res) return { status: 503, error: "busy" };
  if (res.status === 404 || res.status === 451) return { status: 422, error: "not found" };
  if (!res.ok) return { status: 503, error: "busy" };
  const repo = await res.json();
  if (repo.private) return { status: 422, error: "not found" };
  if (repo.archived) return { status: 422, error: "archived" };
  if (repo.fork) return { status: 422, error: "not rust" };
  if (repo.language === "Rust") return { repo };
  const langs = await fetch(`https://api.github.com/repos/${repo.full_name}/languages`, { headers: gh(env) }).catch(() => null);
  if (!langs?.ok) return { status: 503, error: "busy" };
  const bytes = await langs.json();
  const total = Object.values(bytes).reduce((a, b) => a + (Number(b) || 0), 0);
  if (total > 0 && (Number(bytes.Rust) || 0) / total >= 0.3) return { repo };
  return { status: 422, error: "not rust" };
}

const today = (now) => new Date(now).toISOString().slice(0, 10);
// Backticks can't close the fence: JSON allows ` inside strings, and nothing else holds them.
const fenced = (obj) => JSON.stringify(obj, null, 2).replace(/`/g, "\\u0060");
const oneLine = (s, n) => String(s).replace(/[\r\n]+/g, " ").replace(/@(?=\w)/g, "@​").slice(0, n);

// The issue for a checked effort. `repo` is GitHub's answer for rust.full_name.
export function effortIssue(effort, repo, now = Date.now()) {
  const record = {
    project: effort.project,
    original: effort.original,
    name: repo.name,
    url: repo.html_url,
    status: effort.status,
    note: effort.note,
    contributor: effort.contributor,
    submitted: today(now),
  };
  const target = effort.project ?? effort.original?.name ?? effort.original?.full_name ?? effort.original?.url;
  const project = effort.project ? "`" + effort.project + "`" : oneLine(target || "", 140);
  const relation = {
    native: "a Rust-native project",
    auto: target ? "a possible Rust effort for " + project : "a Rust project for review",
    alternative: "an alternative to " + project,
    implementation: "a full rewrite of " + (effort.project ? project : "a project not yet in the index"),
    underway: "a partial rewrite of " + (effort.project ? project : "a project not yet in the index"),
  }[effort.status];
  const title = oneLine(`Rust effort: ${repo.full_name}` + (target ? " → " + target : ""), 200);

  const body = [
    `Reported on riir.sharifhsn.dev: ${repo.html_url} is ${relation}.`,
    "",
    "```json effort",
    fenced(record),
    "```",
  ].join("\n");
  return { title, body, record };
}
