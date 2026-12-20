// Loads the shared wordmark and feedback pet (pet.js) on sharifhsn.dev and
// its subdomains:
//
//   <script src="https://sharifhsn.dev/static/site-pet/site-pet.js?v=2"
//           data-site="wedeo" data-name="Wedeo" data-pet="owl" defer></script>
//
// Cloudflare keeps scripts at its edge for hours and every subdomain pins
// this file's URL, so this file stays small and stable. It fetches pet.js
// and site-pet.css under a key that changes every 10 minutes, so a change
// to the pet reaches every site within 10 minutes of a deploy.
//
// It also starts recording page problems the reader may choose to attach to
// a note: console errors and warnings, uncaught errors, blocked content and
// failed downloads. Nothing leaves the page unless the reader sends a note
// and keeps those items ticked.
(() => {
  if (window.__sitePetLog) return;
  const log = (window.__sitePetLog = { console: [], errors: [], csp: [], failed: [] });
  const t = () => Math.round(performance.now());
  const push = (list, item, max) => { list.push(item); if (list.length > max) list.shift(); };
  const text = (v) => {
    try { return v instanceof Error ? `${v.name}: ${v.message}` : typeof v === "string" ? v : JSON.stringify(v); }
    catch { return String(v); }
  };
  for (const level of ["error", "warn"]) {
    const orig = console[level];
    console[level] = function (...args) {
      try { push(log.console, { level, t: t(), text: args.map(text).join(" ").slice(0, 500) }, 50); } catch {}
      return orig.apply(this, args);
    };
  }
  addEventListener("error", (e) => {
    try {
      const el = e.target;
      if (el && el !== window && el.localName) {
        push(log.failed, { url: el.currentSrc || el.src || el.href || "", kind: el.localName, status: 0 }, 20);
      } else {
        push(log.errors, { kind: "error", t: t(), message: String(e.message).slice(0, 500), source: e.filename || "",
          line: e.lineno || 0, col: e.colno || 0, stack: String(e.error?.stack || "").slice(0, 1500) }, 20);
      }
    } catch {}
  }, true);
  addEventListener("unhandledrejection", (e) => {
    try {
      const r = e.reason;
      push(log.errors, { kind: "rejection", t: t(), message: text(r).slice(0, 500), source: "", line: 0, col: 0,
        stack: String(r?.stack || "").slice(0, 1500) }, 20);
    } catch {}
  });
  addEventListener("securitypolicyviolation", (e) => {
    try {
      push(log.csp, { t: t(), directive: e.effectiveDirective || e.violatedDirective, blocked: e.blockedURI || "",
        source: e.sourceFile ? `${e.sourceFile}:${e.lineNumber}` : "", disposition: e.disposition || "enforce" }, 20);
    } catch {}
  });
})();

(() => {
  const me = document.currentScript;
  if (!me || window.__sitePetLoader) return;
  window.__sitePetLoader = true;
  const key = "?t=" + Math.floor(Date.now() / 600000);
  const asset = name => new URL(name + key, me.src).href;
  // Discover styles at the same time as the helper, before its JS executes.
  const sheet = document.createElement("link");
  sheet.rel = "stylesheet";
  sheet.href = asset("site-pet.css");
  document.head.append(sheet);
  const pet = document.createElement("script");
  Object.assign(pet.dataset, me.dataset);
  pet.src = asset("pet.js");
  document.head.append(pet);
})();
