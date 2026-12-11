// POST /issues {site, url, selector, quote, comment, viewport, website}
// -> a GitHub issue labelled "feedback". With v: 1 the body is the request/context
// format (report.js): the visitor's own words, then typed context from the page.
// POST /reports/draft {v: 1, site, url, offer} -> what this site wants (sites.js). Sites listed in env.REPOS get their own
// repo; everything else goes to env.REPO with the site's name as a second label.
// `website` is a honeypot field that people never see; bots fill it.
// GET /riir/search and POST /riir/effort serve riir.sharifhsn.dev: see riir.js.

import { SITES, negotiate } from "./sites.js";
import { protocolPage } from "./protocol-page.js";
import { clip, redact, renderV1 } from "./report.js";
import { checkRust, effortIssue, search, validateEffort } from "./riir.js";
export { Hub } from "./hub.js";

function allowedOrigin(origin) {
  try {
    const host = new URL(origin).hostname;
    return host === "sharifhsn.dev" || host.endsWith(".sharifhsn.dev") || host === "localhost";
  } catch {
    return false;
  }
}

const quoteBlock = (s) => s.split("\n").map((l) => `> ${l}`).join("\n");

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get("origin") || "";
    const cors = allowedOrigin(origin)
      ? { "access-control-allow-origin": origin, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400", vary: "origin" }
      : {};
    const reply = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers, ...cors } });

    const { pathname } = new URL(request.url);
    if (request.method === "GET" && /^\/frames\/[a-f0-9-]{36}\.jpg$/.test(pathname)) {
      const image = await env.QUEUE.get("image:" + pathname.slice(8), "arrayBuffer");
      return image ? new Response(image, { headers: { "content-type": "image/jpeg",
        "x-content-type-options": "nosniff", "content-security-policy": "default-src 'none'; sandbox",
        "cache-control": "public, max-age=86400" } }) : reply(404, {error:"missing image"});
    }
    if (pathname === "/" && (request.method === "GET" || request.method === "HEAD")) {
      return new Response(request.method === "GET" ? protocolPage : null, {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "public, max-age=60",
          "x-content-type-options": "nosniff",
          "referrer-policy": "no-referrer",
        },
      });
    }
    // Aster's fast lane listens here for new notes (hub.js). Same-origin only matters for browsers;
    // the socket carries nothing that GitHub doesn't already show.
    if (pathname === "/watch" && request.method === "GET" && env.HUB) {
      if (env.DRAFT_LIMIT) {
        const { success } = await env.DRAFT_LIMIT.limit({ key: request.headers.get("cf-connecting-ip") || "unknown" });
        if (!success) return new Response("slow down", { status: 429 });
      }
      return env.HUB.get(env.HUB.idFromName("hub")).fetch(request);
    }
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const route = `${request.method} ${pathname}`;
    if (!["POST /issues", "POST /reports/draft", "GET /riir/search", "POST /riir/effort"].includes(route)) return reply(404, { error: "not found" });
    if (!cors["access-control-allow-origin"]) return reply(403, { error: "origin" });
    if (route === "GET /riir/search") return search(request, env, reply);
    if (route === "POST /riir/effort") return effort(request, env, reply);

    // A draft: no content, only counts of what the page could send. Nothing is stored.
    if (pathname === "/reports/draft") {
      let draft;
      try {
        draft = await request.json();
      } catch {
        return reply(400, { error: "json" });
      }
      if (!SITES.has(draft?.site)) return reply(400, { error: "unknown site" });
      // Its own, looser limit, so opening the composer never uses up the /issues limit.
      if (env.DRAFT_LIMIT) {
        const { success } = await env.DRAFT_LIMIT.limit({ key: request.headers.get("cf-connecting-ip") || "unknown" });
        if (!success) return reply(429, { error: "slow down" });
      }
      return reply(200, negotiate(draft.site, draft.offer));
    }

    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    if (env.LIMIT) {
      const { success } = await env.LIMIT.limit({ key: ip });
      if (!success) return reply(429, { error: "slow down" });
    }

    let data;
    try {
      data = await request.json();
    } catch {
      return reply(400, { error: "json" });
    }
    if (data.website) return reply(200, { ok: true }); // honeypot
    const site = SITES.has(data.site) ? data.site : null;
    const v1 = data.v === 1;
    const comment = clip(v1 ? (data.request ?? data.comment) : data.comment, 2000).trim(); // their own words: never redacted
    if (!site || !comment) return reply(400, { error: "missing site or comment" });

    let page = clip(data.url, 500);
    try {
      const u = new URL(page);
      if (!allowedOrigin(u.origin)) page = "(unknown page)";
    } catch {
      page = "(unknown page)";
    }
    const selector = clip(data.selector, 400);
    const quote = clip(data.quote, 400).trim();
    const title = `[${site}] ${comment.split("\n")[0].slice(0, 70)}${comment.length > 70 ? "…" : ""}`;
    // A dragged area: page coordinates in CSS pixels, plus the elements under it.
    const num = (v) => Math.round(Number(v) || 0);
    const r = data.region && typeof data.region === "object" ? data.region : null;
    const area = r
      ? `**Area:** x ${num(r.x)}, y ${num(r.y)}, ${num(r.w)}×${num(r.h)} CSS px on the page ` +
        `(scrolled to ${num(data.scroll?.x)}, ${num(data.scroll?.y)}; device pixel ratio ${Number(data.dpr) || 1}). ` +
        `To see it, open the page at the viewport below, scroll there and capture that rectangle.`
      : null;
    const under = Array.isArray(data.elements)
      ? data.elements.slice(0, 8).map((e) => `- \`${clip(e, 300).replace(/`/g, "'")}\``).join("\n")
      : "";
    const browserLines = [`**Viewport:** ${clip(data.viewport, 20)}`, `**Browser:** ${clip(request.headers.get("user-agent"), 200)}`];
    const areaLines = [
      r ? area : selector ? `**Element:** \`${selector.replace(/`/g, "'")}\`` : null,
      r && under ? `**Elements in the area:**\n${under}\n` : null,
      quote ? `**${r ? "Text in the area" : "Element text"}:**\n${quoteBlock(quote)}\n` : null,
    ].filter((l) => l !== null);
    if (data.player || data.frameImage) {
      if (!v1 || site !== "oai-app-beta" || origin !== "https://oai-app.beta.sharifhsn.dev")
        return reply(400, {error:"film attachment"});
      if (data.player) {
        const p = data.player;
        const field = (v, max) => typeof v === "string" ? redact(v).replace(/[^\p{L}\p{N} ._:·/-]/gu, "").slice(0, max) : "";
        const time = Number.isFinite(p.time) && p.time >= 0 ? p.time + " s" : "";
        areaLines.push("**Player:** " + [field(p.chapter, 100), time, field(p.variant, 160)].filter(Boolean).join(" · "));
      }
      if (data.frameImage) {
        const image = data.frameImage;
        if (typeof image !== "string" || image.length > 1000000 ||
            !image.startsWith("data:image/jpeg;base64,/9j/")) return reply(400, {error:"invalid frame"});
        let bytes;
        try { bytes = Uint8Array.from(atob(image.slice(23)), c => c.charCodeAt(0)); }
        catch { return reply(400, {error:"invalid frame"}); }
        if (bytes.at(-2) !== 255 || bytes.at(-1) !== 217) return reply(400, {error:"invalid JPEG"});
        const name = crypto.randomUUID() + ".jpg";
        await env.QUEUE.put("image:" + name, bytes.buffer);
        areaLines.push("![Reviewed film capture](https://feedback.sharifhsn.dev/frames/" + name + ")");
      }
    }
    const body = v1 ? renderV1({ site, data, page: redact(page), areaLines, browserLines }).body : [
      quoteBlock(comment),
      "",
      `**Page:** ${page}`,
      r ? area : `**Element:** \`${selector.replace(/`/g, "'")}\``,
      r && under ? `**Elements in the area:**\n${under}\n` : null,
      quote ? `**${r ? "Text in the area" : "Element text"}:**\n${quoteBlock(quote)}\n` : null,
      `**Viewport:** ${clip(data.viewport, 20)}`,
      `**Browser:** ${clip(request.headers.get("user-agent"), 200)}`,
      "",
      "_Filed by the site pet on sharifhsn.dev._",
    ].filter((l) => l !== null).join("\n");

    const ownRepo = env.REPOS?.[site];
    const repo = ownRepo || env.REPO;
    const labels = ownRepo ? ["feedback"] : ["feedback", site];
    const issue = { repo, title, body, labels };
    const filed = await fileIssue(env, issue);
    if (filed.number) {
      if (env.HUB) {
        const note = { repo, number: filed.number, site, created: Date.now() };
        const push = env.HUB.get(env.HUB.idFromName("hub")).fetch("https://hub/notify", { method: "POST", body: JSON.stringify(note) }).catch((e) => console.log("hub", String(e)));
        if (ctx?.waitUntil) ctx.waitUntil(push); else await push;
      }
      return reply(201, { ok: true, number: filed.number });
    }
    return queue(env, issue, reply);
  },

  // Every 15 minutes, file the notes that are waiting.
  async scheduled(_event, env) {
    if (!env.GITHUB_TOKEN) return console.log("queue: no GITHUB_TOKEN yet");
    const { keys } = await env.QUEUE.list({ prefix: "pending:", limit: 50 });
    for (const { name } of keys) {
      const issue = await env.QUEUE.get(name, "json");
      if (!issue) continue;
      const filed = await fileIssue(env, issue);
      if (filed.number) await env.QUEUE.delete(name);
      else if (filed.status === 401 || filed.status === 403) return; // token problem: stop, retry next run
    }
  },
};

// GitHub refused or is unreachable: keep the issue (labels and all) and let the cron file it.
async function queue(env, issue, reply) {
  try {
    await env.QUEUE.put(`pending:${Date.now()}:${crypto.randomUUID()}`, JSON.stringify(issue));
  } catch (e) {
    console.log("queue", String(e));
    return reply(503, { error: "unavailable" });
  }
  return reply(202, { ok: true, queued: true });
}

// POST /riir/effort: a Rust rewrite reported by someone with no GitHub account.
async function effort(request, env, reply) {
  if (env.LIMIT) {
    const { success } = await env.LIMIT.limit({ key: request.headers.get("cf-connecting-ip") || "unknown" });
    if (!success) return reply(429, { error: "slow down" });
  }
  let data;
  try {
    data = await request.json();
  } catch {
    return reply(400, { error: "json" });
  }
  if (data?.website) return reply(200, { ok: true }); // honeypot
  const { error, effort } = validateEffort(data);
  if (error) return reply(400, { error });
  const checked = await checkRust(env, effort.rust);
  if (checked.error) return reply(checked.status, { error: checked.error });
  const { title, body } = effortIssue(effort, checked.repo);
  const issue = { repo: env.REPOS.riir, title, body, labels: ["effort"] };
  const filed = await fileIssue(env, issue);
  if (filed.number) return reply(201, { ok: true, number: filed.number, url: filed.url });
  return queue(env, issue, reply);
}

async function fileIssue(env, { repo, title, body, labels }) {
  if (!env.GITHUB_TOKEN) {
    console.log("github: no GITHUB_TOKEN set, queueing");
    return { status: 0 };
  }
  try {
    const gh = await fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.GITHUB_TOKEN}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "site-feedback-worker",
      },
      body: JSON.stringify({ title, body, labels }),
    });
    if (gh.ok) {
      const { number, html_url } = await gh.json();
      return { number, url: html_url };
    }
    console.log("github", gh.status, (await gh.text()).slice(0, 300));
    return { status: gh.status };
  } catch (e) {
    console.log("github fetch", String(e));
    return { status: 0 };
  }
}
