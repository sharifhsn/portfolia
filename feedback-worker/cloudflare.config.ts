// Files feedback from the site pet (static/site-pet/site-pet.js) as GitHub issues.
// The token is a fine-grained PAT with Issues: write on REPO and every repo in REPOS:
//   cf workers secrets update GITHUB_TOKEN
// Notes GitHub refuses (or that arrive before the token is set) wait in the
// QUEUE KV namespace; the cron files them every 15 minutes.
// Deploy with `deploy-site feedback` on Aster.
import { bindings, defineConfig, exports, triggers } from "cf/config";

export default defineConfig({
	worker: {
		name: "site-feedback",
		compatibilityDate: "2026-11-01",
		entrypoint: "entry.js",
		assets: { notFoundHandling: "none" },
		workersDev: true,
		domains: ["feedback.sharifhsn.dev"],
		exports: { Hub: exports.durableObject({ storage: "sqlite" }), RiirGithub: exports.worker() },
		triggers: [triggers.scheduled({ schedule: "*/15 * * * *" })],
		env: {
			REPO: bindings.text("sharifhsn/site-feedback"),
			REPOS: bindings.json({ riir: "sharifhsn/rust-rewrite-index" }),
			QUEUE: bindings.kv({ id: "74070cdc15e64e47b682994856a6ffaa" }),
			LIMIT: bindings.rateLimit({ namespace: "1001", simple: { limit: 5, period: 60 } }),
			DRAFT_LIMIT: bindings.rateLimit({ namespace: "1002", simple: { limit: 30, period: 60 } }),
			SEARCH_LIMIT: bindings.rateLimit({ namespace: "1003", simple: { limit: 30, period: 60 } }),
			// hub.js: pushes new notes to Aster's fast lane.
			HUB: bindings.durableObject({ exportName: "Hub", worker: "site-feedback" }),
		},
	},
});
