// POST /issues {site, url, selector, quote, comment, viewport, website}
// -> a GitHub issue labelled "feedback". Sites listed in env.REPOS get their own
// repo; everything else goes to env.REPO with the site's name as a second label.
// `website` is a honeypot field that people never see; bots fill it.

const SITES = new Set(["main", "riir", "bomain", "wedeo", "imre", "cargo"]);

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
    const body = [
      quoteBlock(comment),
      "",
      `**Page:** ${page}`,
      `**Element:** \`${selector.replace(/`/g, "'")}\``,
      quote ? `**Element text:**\n${quoteBlock(quote)}\n` : null,
      `**Viewport:** ${clip(data.viewport, 20)}`,
      `**Browser:** ${clip(request.headers.get("user-agent"), 200)}`,
      "",
      "_Filed by the site pet on sharifhsn.dev._",
    ].filter((l) => l !== null).join("\n");

    const ownRepo = env.REPOS?.[site];
    const repo = ownRepo || env.REPO;
    const labels = ownRepo ? ["feedback"] : ["feedback", site];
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
    if (!gh.ok) {
      console.log("github", gh.status, await gh.text());
      return reply(502, { error: "github" });
    }
    const issue = await gh.json();
    return reply(201, { ok: true, number: issue.number });
  },
};
