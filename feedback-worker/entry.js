// The default public handler and Durable Object stay separate from the
// named, service-binding-only RIIR reader. No HTTP route exposes the reader.
export { default, Hub } from "./worker.js";
import { RpcTarget, WorkerEntrypoint } from "cloudflare:workers";

const API = "https://api.github.com";
const repoPath = /^\/repos\/([a-z0-9-]+\/[a-z0-9_.-]+)(?:\/pulls(?:\/[1-9]\d*\/(files|reviews))?)?$/i;
const isPublic = repo => repo?.private === false && repo.visibility === "public";
const project = ({ name, html_url, description, language, fork, archived }) =>
  ({ name, html_url, description: description?.slice(0, 500), language, fork, archived });

class PublicReads extends RpcTarget {
  #token;
  #seen = new Set();
  #remaining = 7;
  constructor(token) {
    super();
    this.#token = token;
  }

  async read(input) {
    if (typeof input !== "string" || input.length > 512 || !input.startsWith(API + "/")) return { error: "invalid_url" };
    const url = new URL(input);
    if (url.origin !== API || url.href !== input || url.hash) return { error: "invalid_url" };
    const match = repoPath.exec(url.pathname);
    const search = url.pathname === "/search/repositories";
    const key = match?.[1].toLowerCase();
    const pulls = match && url.pathname !== "/repos/" + match[1];
    if (search) {
      const q = url.searchParams.get("q");
      if (!/^[a-z0-9_.+-]{1,120} (?:in:name -language:Rust|in:name,description language:Rust)$/i.test(q || ""))
        return { error: "invalid_query" };
      url.search = new URLSearchParams({ q: q + " is:public", per_page: "5" });
    } else if (!key || ["..", "."].includes(key.split("/")[1])) {
      return { error: "invalid_repo" };
    } else if (pulls) {
      if (!this.#seen.has(key)) return { error: "not_verified_public" };
      url.search = match[2] ? "per_page=10" : "state=closed&per_page=5";
    } else {
      url.search = "";
    }
    if (!this.#token) return { error: "auth_missing" };
    if (this.#remaining-- <= 0) return { error: "budget" };
    try {
      const response = await fetch(url.href, {
        method: "GET", redirect: "manual", signal: AbortSignal.timeout(6000),
        headers: { authorization: "Bearer " + this.#token, "user-agent": "RIIR-package-discovery/1.0",
          accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28" },
      });
      const { status, headers } = response;
      const rate = {};
      for (const name of ["x-ratelimit-limit", "x-ratelimit-remaining", "x-ratelimit-reset", "retry-after"]) {
        const value = headers.get(name);
        if (value && /^\d{1,12}$/.test(value)) rate[name] = Number(value);
      }
      if (!response.ok) return { status, rate, error: "http_" + status };
      const reader = response.body.getReader(), chunks = [];
      let size = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > 600000) {
          await reader.cancel();
          return { status, rate, error: "size_limit" };
        }
        chunks.push(value);
      }
      const raw = await new Response(new Blob(chunks)).json();
      let data;
      if (search) {
        const hits = raw.items.filter(isPublic).slice(0, 5);
        for (const r of hits) this.#seen.add(r.full_name.toLowerCase());
        data = { items: hits.map(project) };
      } else if (!pulls) {
        if (!isPublic(raw) || raw.full_name.toLowerCase() !== key) return { error: "not_verified_public" };
        this.#seen.add(key);
        data = project(raw);
      } else if (match[2] === "files") {
        data = raw.slice(0, 4).map(({ filename, patch }) => ({ filename, patch: patch?.slice(0, 850) }));
      } else if (match[2] === "reviews") {
        data = raw.slice(0, 10).map(({ state }) => ({ state }));
      } else {
        data = raw.slice(0, 5).map(({ number, merged_at, html_url, title }) => ({ number, merged_at, html_url, title }));
      }
      return { status, rate, data };
    } catch {
      return { error: "unavailable" };
    }
  }
}

export class RiirGithub extends WorkerEntrypoint {
  open() {
    return new PublicReads(this.env.GITHUB_TOKEN);
  }
}
