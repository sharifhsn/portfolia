// POST /issues {site, url, selector, quote, comment, viewport, website}
// -> a GitHub issue labelled "feedback". Sites listed in env.REPOS get their own
// repo; everything else goes to env.REPO with the site's name as a second label.
// `website` is a honeypot field that people never see; bots fill it.

const SITES = new Set(["main", "riir", "bomain", "softmap", "abc", "wedeo", "imre", "cargo", "triage", "library"]);

function allowedOrigin(origin) {
  try {
    const host = new URL(origin).hostname;
    return host === "sharifhsn.dev" || host.endsWith(".sharifhsn.dev") || host === "localhost";
  } catch {
    return false;
  }
}

// Strip carriage returns and defuse @mentions so readers can't ping people.
const clip = (v, n) => String(v ?? "").replace(/\r/g, "").replace(/@(?=\w)/g, "@\u200b").slice(0, n);
const quoteBlock = (s) => s.split("\n").map((l) => `> ${l}`).join("\n");

export default {
  async fetch(request, env) {
    const origin = request.headers.get("origin") || "";
    const cors = allowedOrigin(origin)
      ? { "access-control-allow-origin": origin, "access-control-allow-methods": "POST", "access-control-allow-headers": "content-type", "access-control-max-age": "86400", vary: "origin" }
      : {};
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors } });

    const { pathname } = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (pathname !== "/issues" || request.method !== "POST") return reply(404, { error: "not found" });
    if (!cors["access-control-allow-origin"]) return reply(403, { error: "origin" });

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
    const comment = clip(data.comment, 2000).trim();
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
    const body = [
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
    if (filed.number) return reply(201, { ok: true, number: filed.number });
    // GitHub refused or is unreachable: keep the note and file it later.
    try {
      await env.QUEUE.put(`pending:${Date.now()}:${crypto.randomUUID()}`, JSON.stringify(issue));
    } catch (e) {
      console.log("queue", String(e));
      return reply(503, { error: "unavailable" });
    }
    return reply(202, { ok: true, queued: true });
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
    if (gh.ok) return { number: (await gh.json()).number };
    console.log("github", gh.status, (await gh.text()).slice(0, 300));
    return { status: gh.status };
  } catch (e) {
    console.log("github fetch", String(e));
    return { status: 0 };
  }
}
