// A site-pet report in the request/context format (v: 1): the visitor's own
// words, then typed context gathered from the page, rendered as collapsed,
// labelled attachments.

import { accepts, questionFor } from "./sites.js";

const BODY_LIMIT = 60000; // GitHub caps issue bodies at 65,536 characters.

// Strip carriage returns and defuse @mentions so readers can't ping people.
export const clip = (v, n) => String(v ?? "").replace(/\r/g, "").replace(/@(?=\w)/g, "@​").slice(0, n);

// Redaction, applied to every string before it reaches the public issue.
// The pet redacts the same way before showing the visitor; this is the second pass.
const TOKEN = [
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bsk-[A-Za-z0-9_-]{16,}\b/g,
  /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g,
];
const KEYED = /\b(token|key|secret|password|passwd|auth|bearer)(["'\s:=]+)([A-Za-z0-9+/_\-.]{16,})/gi;
const EMAIL = /\b[A-Za-z0-9._%+-]+@\u200b?[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const URL_TAIL = /(\bhttps?:\/\/[^\s?#"'<>()]+)[?#][^\s"'<>()]*/g;

export function redact(s) {
  let out = String(s ?? "");
  out = out.replace(URL_TAIL, "$1");
  for (const re of TOKEN) out = out.replace(re, "<token>");
  out = out.replace(KEYED, (_, k, sep) => `${k}${sep}<token>`);
  out = out.replace(EMAIL, "<email>");
  return out;
}

const text = (v, n) => clip(redact(v), n);
const num = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);
const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
// Text inside a code fence can't close it.
const fenced = (s) => s.replace(/```/g, "ʼʼʼ");
const seconds = (t) => `+${(num(t) / 1000).toFixed(1)} s`;

// Each type: clean the client's item, then render it as a <details> block.
const KINDS = {
  console: {
    clean: (item, lim) => {
      const levels = new Set(lim.levels);
      const entries = list(item.entries, lim.max)
        .filter((e) => levels.has(e?.level))
        .map((e) => ({ level: e.level, t: num(e.t), text: text(e.text, 2000) }));
      return entries.length ? { entries } : null;
    },
    count: (c) => c.entries.length,
    body: (c) => c.entries.map((e) => `${seconds(e.t)}  ${e.level.padEnd(5)}  ${e.text}`).join("\n"),
  },
  errors: {
    clean: (item, lim) => {
      const entries = list(item.entries, lim.max).map((e) => ({
        kind: e?.kind === "rejection" ? "rejection" : "error",
        t: num(e?.t),
        message: text(e?.message, 2000),
        at: e?.source ? `${text(e.source, 300)}:${num(e.line)}:${num(e.col)}` : "",
        stack: text(e?.stack, 2000),
      }));
      return entries.length ? { entries } : null;
    },
    count: (c) => c.entries.length,
    body: (c) =>
      c.entries
        .map((e) => [`${seconds(e.t)}  ${/^Uncaught\b/.test(e.message) ? e.message : `${e.kind === "rejection" ? "Unhandled rejection" : "Error"}: ${e.message}`}`, e.at && `  at ${e.at}`, e.stack]
          .filter(Boolean).join("\n"))
        .join("\n\n"),
  },
  csp: {
    clean: (item, lim) => {
      const entries = list(item.entries, lim.max).map((e) => ({
        t: num(e?.t),
        directive: text(e?.directive, 80),
        blocked: text(e?.blocked, 300),
        source: text(e?.source, 300),
        disposition: e?.disposition === "report" ? "report" : "enforce",
      }));
      return entries.length ? { entries } : null;
    },
    count: (c) => c.entries.length,
    body: (c) =>
      c.entries
        .map((e) => `${seconds(e.t)}  ${e.disposition === "report" ? "reported" : "blocked"} ${e.blocked || "(inline)"} by ${e.directive}${e.source ? `  (from ${e.source})` : ""}`)
        .join("\n"),
  },
  resources: {
    clean: (item, lim) => {
      const failed = list(item.failed, lim.max).map((r) => ({ url: text(r?.url, 300), kind: text(r?.kind, 30), status: num(r?.status) }));
      const slow = list(item.slow, lim.max).map((r) => ({ url: text(r?.url, 300), kind: text(r?.kind, 30), ms: num(r?.ms) }));
      return failed.length || slow.length ? { failed, slow } : null;
    },
    count: (c) => c.failed.length + c.slow.length,
    body: (c) =>
      [
        ...c.failed.map((r) => `failed  ${r.status || "no response"}  ${r.kind}  ${r.url}`),
        ...c.slow.map((r) => `slow    ${(r.ms / 1000).toFixed(1)} s  ${r.kind}  ${r.url}`),
      ].join("\n"),
  },
  environment: {
    clean: (item) => {
      const gpu = item.webgpu && typeof item.webgpu === "object"
        ? ["vendor", "architecture", "device", "description"].map((k) => text(item.webgpu[k], 100)).filter(Boolean).join(", ") || "available"
        : item.webgpu === undefined ? "" : "unavailable";
      return {
        browser: text(item.ua, 300),
        viewport: text(item.viewport, 20),
        dpr: Number(item.dpr) || 1,
        language: text(item.language, 20),
        color: text(item.color_scheme, 10),
        gpu,
      };
    },
    count: () => null,
    body: (c) =>
      [
        `Browser: ${c.browser}`,
        `Viewport: ${c.viewport}, device pixel ratio ${c.dpr}`,
        c.language && `Language: ${c.language}`,
        c.color && `Color scheme: ${c.color}`,
        c.gpu && `WebGPU: ${c.gpu}`,
      ].filter(Boolean).join("\n"),
  },
  pick: {
    count: () => null,
    body: (c) => c.json,
    lang: "json",
  },
  state: {
    clean: (item) => {
      if (!item.data || typeof item.data !== "object") return null;
      const json = text(JSON.stringify(item.data, null, 2), 2000);
      return json.length > 2 ? { json } : null;
    },
    count: () => null,
    body: (c) => c.json,
    lang: "json",
  },
};

// Keep only the types this site accepts, cleaned and capped.
export function cleanContext(site, context) {
  const out = [];
  const seen = new Set();
  for (const item of list(context, 20)) {
    const type = item?.type;
    if (!KINDS[type] || seen.has(type)) continue;
    const lim = accepts(site, type);
    if (!lim) continue;
    const c = KINDS[type].clean(item, lim);
    if (!c) continue;
    seen.add(type);
    out.push({ type, label: lim.label, ...c });
  }
  return out;
}

function details(item) {
  const k = KINDS[item.type];
  const n = k.count(item);
  const summary = n == null ? item.label : `${item.label} (${n})`;
  return `<details><summary>${summary}</summary>\n\n\`\`\`${k.lang || "text"}\n${fenced(k.body(item))}\n\`\`\`\n\n</details>`;
}

// Fewer entries per list until the body fits under GitHub's limit.
function shrink(context) {
  return context.map((c) => {
    const half = (a) => a.slice(0, Math.max(1, Math.floor(a.length / 2)));
    if (c.entries) return { ...c, entries: half(c.entries) };
    if (c.failed) return { ...c, failed: half(c.failed), slow: half(c.slow) };
    return c;
  });
}

// data: the request body from the pet. page/area/browser: lines the Worker already builds.
export function renderV1({ site, data, page, areaLines, browserLines, batch = false }) {
  // The request and the answer are the visitor's own words, shown to them as typed: not redacted.
  const request = clip(data.request ?? data.comment, 2000).trim();
  const q = data.answer && questionFor(site, data.answer.id);
  const answer = q ? clip(data.answer.text, 1000).trim() : "";
  let context = cleanContext(site, data.context);
  // What a page's pick hook (window.sitePetPick, window.bomainPick) said was under the click.
  const pick = data.pick && typeof data.pick === "object" ? text(JSON.stringify(data.pick, null, 2), 2000) : "";
  if (pick.length > 2) context.push({ type: "pick", label: "What was picked", json: pick });

  const edits = list(data.changes, 48).filter(e =>
    typeof e?.property === "string" && /^[a-z-]{1,40}$/.test(e.property) &&
    typeof e.before === "string" && typeof e.after === "string")
    .map(e => {
      const limit = ["text", "formatting"].includes(e.property) ? 4000 : 600;
      return {property:e.property, before:text(e.before,limit), after:text(e.after,limit)};
    });
  const head = [
    request,
    "",
    ...(answer ? [`**${q.text}**`, answer, ""] : []),
    ...(edits.length ? ["**Reviewed changes**", "", "```json", fenced(JSON.stringify(edits, null, 2)), "```", ""] : []),
    `**Page:** ${page}`,
    ...areaLines,
  ];
  const foot = batch ? [] : ["", "_Filed by the site pet on sharifhsn.dev. The request above is in the reporter's own words._"];

  const build = () => {
    const env = context.some((c) => c.type === "environment") ? [] : browserLines;
    const ctx = context.length
      ? ["", "---", "", "#### Context gathered from the page by the site pet", "", "_The reporter saw all of this, redacted, before sending._", "", ...context.map(details)]
      : [];
    return [...head, ...env, ...ctx, ...foot].join("\n");
  };
  let body = build();
  if (batch) return {body}; // The caller rejects oversized batches atomically.
  for (let i = 0; i < 6 && body.length > BODY_LIMIT; i++) {
    context = shrink(context);
    body = build();
  }
  if (body.length > BODY_LIMIT) body = body.slice(0, BODY_LIMIT) + "\n\n_(cut to fit GitHub's limit)_";
  return { request, body, types: context.map((c) => c.type) };
}
