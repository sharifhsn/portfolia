// What each site wants in a report: the Feedback MCP "template" for the site pet.
// Only these sites file anywhere: every one of them is public. Private pages
// (the tailnet Workspace) file through feedback-router's local inbox on Aster
// and never reach this Worker.

export const SITES = new Set(["meta", "orbit", "freeman", "main", "platform", "vm", "lev", "blood", "feedback", "passkey", "scratch", "oai-app", "riir", "bomain", "softmap", "wedeo", "imre", "cargo", "triage", "library", "areweguiyet", "oai-app-beta", "bench",
  "von-neumann-go", "von-neumann-c"]);

// Projects on clay.now run in a sandboxed frame: the browser sends the origin "null" and the
// frame cannot see its own address. "null" may file only for these sites, under this page.
export const CLAY = {
  "von-neumann-go": "https://clay.now/?exp=von-neumann-machine-go-remix-7dad5",
  "von-neumann-c": "https://clay.now/?exp=bomain-uv-18667-remix-7967b",
};

// Every type the pet can gather, with the label the visitor sees.
const TYPES = {
  console: { label: "Console errors and warnings", levels: ["error", "warn"], max: 50 },
  errors: { label: "Uncaught errors", max: 20 },
  csp: { label: "Blocked by the page's security policy", max: 20 },
  resources: { label: "Failed or slow downloads", slow_ms: 2000, max: 20 },
  environment: { label: "Browser, screen and graphics card" },
  state: { label: "Where you were on the page" },
};

const DEFAULT = {
  request: { policy: "human_only", label: "What went wrong?" },
  wants: ["console", "errors", "resources", "environment"],
  question: null,
};

const MACHINE = {
  request: { policy: "human_only", label: "What went wrong?" },
  wants: ["console", "errors", "resources", "environment", "state"],
  labels: { state: "Machine state" },
};

const TEMPLATES = {
  freeman: { request: { policy: "human_only", label: "Feedback" }, wants: [], question: null },
  "von-neumann-go": MACHINE,
  "von-neumann-c": MACHINE,
  bomain: {
    request: { policy: "human_only", label: "What went wrong?" },
    wants: ["console", "errors", "csp", "resources", "environment", "state"],
    labels: { state: "Where you were in Bomain" },
    // Asked only when the page has seen an error.
    question: (offer) =>
      count(offer.errors) + count(offer.console?.error) + count(offer.csp) > 0
        ? { id: "before-error", text: "What did you do just before the error?" }
        : null,
  },
};

export function template(site) {
  return TEMPLATES[site] || DEFAULT;
}

function count(v) {
  return Math.max(0, Math.floor(Number(v) || 0));
}

// Has the page got anything of this type to send?
function offered(type, offer) {
  const o = offer?.[type];
  if (type === "console") return count(o?.error) + count(o?.warn) > 0;
  if (type === "resources") return count(o?.failed) + count(o?.slow) > 0;
  if (type === "environment") return true;
  if (type === "state") return o === true;
  return count(o) > 0;
}

// The server's answer to a draft: what to show the visitor and send.
export function negotiate(site, offer) {
  const t = template(site);
  const wants = t.wants
    .filter((type) => offered(type, offer))
    .map((type) => ({ type, ...TYPES[type], ...(t.labels?.[type] ? { label: t.labels[type] } : {}) }));
  const question = typeof t.question === "function" ? t.question(offer || {}) : t.question;
  return { v: 1, request: t.request, wants, question };
}

// The limits for each type the site accepts, or null when it doesn't want it.
export function accepts(site, type) {
  const t = template(site);
  if (!t.wants.includes(type)) return null;
  return { ...TYPES[type], ...(t.labels?.[type] ? { label: t.labels[type] } : {}) };
}

export function questionFor(site, id) {
  const t = template(site);
  if (t === DEFAULT || typeof t.question !== "function") return null;
  // Questions are fixed per template; look up the text by id so the issue never shows text the client made up.
  const q = t.question({ errors: 1 });
  return q && q.id === id ? q : null;
}
