export const protocolPage = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Feedback Protocol — Working Draft v0.4 | feedback.sharifhsn.dev</title>
  <style>
    :root {
      --bg-ground: #0d0b0d;
      --ink-primary: #e4e4e4;
      --ink-secondary: #aaaaaa;
      --ink-muted: #999999;
      --ink-subtle: #888888;
      --ink-label: #777777;
      --rule: #292529;
      --card-bg: #151315;
      --card-border: #242124;
      --card-border-hover: #302930;
      --connector-line: #222222;
      --connector-arrow: #302930;
      --pill-nocost-bg: #242024;
      --pill-nocost-border: #353035;
      --pill-nocost-text: #b597be;
      --lilac-repo: #b595bd;
      --lilac-link: #b495bd;
      --lilac-cost: #ba9ec5;
      --lilac-suggested: #b095bd;
      --status-shipped-bg: #439ccb;
      --status-shipped-ink: #16242d;
      --divider-footer: #393036;

      --font-serif: 'Tinos', Georgia, serif;
      --font-sans: 'Roboto', -apple-system, BlinkMacSystemFont, sans-serif;
      --font-mono: 'Roboto Mono', ui-monospace, SFMono-Regular, monospace;
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    html {
      background-color: var(--bg-ground);
      color: var(--ink-primary);
      font-family: var(--font-sans);
      font-size: 14px;
      line-height: 1.5;
      scroll-behavior: smooth;
      -webkit-font-smoothing: antialiased;
    }

    body {
      margin: 0;
      background-color: var(--bg-ground);
      color: var(--ink-primary);
    }

    /* Skip link for keyboard accessibility */
    .skip-link {
      position: absolute;
      top: -48px;
      left: 16px;
      background: var(--card-bg);
      color: var(--ink-primary);
      border: 1px solid var(--lilac-link);
      padding: 8px 14px;
      font-family: var(--font-mono);
      font-size: 12px;
      text-decoration: none;
      z-index: 100;
    }
    .skip-link:focus {
      top: 12px;
    }

    /* Focus styles */
    a:focus-visible {
      outline: 2px solid var(--lilac-link);
      outline-offset: 3px;
      border-radius: 2px;
    }

    /* Header */
    .site-header {
      height: 70px;
      padding: 0 30px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }

    .site-domain button { border:0; padding:0; width:22px; height:28px; background:none; cursor:pointer; vertical-align:middle }
    .site-domain button::after { content:""; display:inline-block; width:8px; height:8px; border-radius:50%; background:#9be564 }
    .site-domain a { color:inherit; text-decoration:none }
    .site-domain {
      font-family: var(--font-sans);
      font-size: 14px;
      font-weight: 400;
      color: var(--ink-primary);
      text-decoration: none;
    }

    .repo-link {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-family: var(--font-mono);
      font-size: 12px;
      line-height: 17px;
      color: var(--lilac-repo);
      text-decoration: none;
      padding-bottom: 3px;
      border-bottom: 1px solid var(--rule);
      transition: border-color 150ms ease;
    }

    .repo-link:hover {
      border-bottom-color: var(--lilac-repo);
    }

    /* Main centered specification column */
    .spec-column {
      width: 100%;
      max-width: 950px;
      margin: 0 auto;
    }

    /* Hero / Title block */
    .spec-hero {
      text-align: center;
      padding: 30px 0 46px;
    }

    .spec-status-line {
      margin: 0;
      font-size: 13px;
      line-height: 19.5px;
      color: var(--ink-secondary);
    }

    .spec-title {
      margin: 22px 0 0;
      font-family: var(--font-serif);
      font-weight: 400;
      font-size: 50px;
      line-height: 54px;
      letter-spacing: -1.8px;
      color: var(--ink-primary);
    }

    .spec-title .line {
      display: block;
    }

    .spec-intro {
      margin: 23px auto 0;
      max-width: 540px;
      font-size: 13px;
      line-height: 19.5px;
      color: var(--ink-secondary);
    }

    /* Accessible Anchor Navigation */
    .spec-nav {
      margin: 26px auto 0;
      max-width: 760px;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 8px 18px;
    }

    .spec-nav a {
      display: inline-flex;
      align-items: center;
      min-height: 32px;
      font-family: var(--font-mono);
      font-size: 12px;
      line-height: 17px;
      color: var(--lilac-link);
      text-decoration: none;
      border-bottom: 1px solid transparent;
      transition: border-color 150ms ease;
    }

    .spec-nav a:hover {
      border-bottom-color: var(--lilac-link);
    }

    /* Ruled Chapters */
    .chapter {
      padding-top: 5px;
      margin-bottom: 54px;
      scroll-margin-top: 24px;
    }

    .chapter-rule {
      height: 1px;
      width: 100%;
      background-color: var(--rule);
      transform-origin: left center;
    }

    .chapter-header {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 12px;
      margin-top: 18px;
    }

    .chapter-label {
      margin: 0;
      font-family: var(--font-sans);
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.7px;
      color: var(--ink-label);
    }

    .section-anchor {
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--ink-label);
      text-decoration: none;
      padding: 4px 6px;
      border-radius: 4px;
      transition: color 150ms ease;
    }

    .section-anchor:hover {
      color: var(--lilac-link);
    }

    .chapter:target .chapter-label {
      color: var(--lilac-link);
    }

    /* Prose blocks */
    .prose-grid {
      margin-top: 40px;
      display: grid;
      grid-template-columns: 350px 340px;
      gap: 36px 55px;
    }

    .prose-block {
      margin: 0;
    }

    .prose-lead {
      margin: 0 0 10px;
      font-family: var(--font-serif);
      font-weight: 400;
      font-size: 14px;
      line-height: 21px;
      color: var(--ink-primary);
    }

    .prose-body {
      margin: 0;
      font-family: var(--font-sans);
      font-weight: 400;
      font-size: 14px;
      line-height: 21px;
      color: var(--ink-secondary);
    }

    .prose-body + .prose-body {
      margin-top: 12px;
    }

    code {
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--ink-primary);
      background-color: var(--card-bg);
      border: 1px solid var(--card-border);
      padding: 1px 5px;
      border-radius: 4px;
    }

    /* Sequence Diagram Grid (3 columns, 280px each, 55px gutter) */
    .diagram-stage {
      margin-top: 38px;
    }

    .diagram-stage-title {
      margin: 0 0 18px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--ink-muted);
    }

    .diagram-grid {
      display: grid;
      grid-template-columns: repeat(3, 280px);
      gap: 55px;
      align-items: start;
    }

    .diagram-col {
      display: flex;
      flex-direction: column;
      align-items: stretch;
    }

    .proto-card {
      background-color: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 12px;
      padding: 23px;
      transition: border-color 150ms ease;
    }

    .proto-card:hover {
      border-color: var(--card-border-hover);
    }

    .card-title {
      margin: 0;
      font-family: var(--font-sans);
      font-size: 12px;
      font-weight: 700;
      color: var(--ink-primary);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .card-actor {
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 400;
      color: var(--ink-label);
    }

    .card-copy {
      margin: 18px 0 0;
      font-size: 13px;
      line-height: 19.5px;
      color: var(--ink-secondary);
    }

    .card-copy + .card-copy {
      margin-top: 12px;
    }

    .card-meta {
      margin: 18px 0 0;
      font-family: var(--font-mono);
      font-size: 11px;
      line-height: 17px;
      color: var(--ink-secondary);
      background-color: var(--bg-ground);
      border: 1px solid var(--card-border);
      border-radius: 6px;
      padding: 10px 12px;
      overflow-wrap: anywhere;
    }

    .card-meta .k {
      color: var(--ink-label);
    }

    .card-meta .v {
      color: var(--ink-primary);
    }

    .card-footer {
      margin-top: 18px;
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 8px;
    }

    .cost-amount {
      font-family: var(--font-mono);
      font-size: 12px;
      line-height: 17px;
      color: var(--lilac-cost);
    }

    .pill-nocost {
      display: inline-block;
      font-family: var(--font-mono);
      font-size: 11px;
      line-height: 15px;
      color: var(--pill-nocost-text);
      background-color: var(--pill-nocost-bg);
      border: 1px solid var(--pill-nocost-border);
      border-radius: 20px;
      padding: 3px 8px;
    }

    /* Dashed vertical connector */
    .connector {
      display: flex;
      flex-direction: column;
      align-items: center;
      margin: 0 auto;
    }

    .connector-line {
      width: 1px;
      height: 20px;
      border-left: 1px dashed var(--connector-line);
    }

    .connector-arrow {
      width: 0;
      height: 0;
      border-left: 4px solid transparent;
      border-right: 4px solid transparent;
      border-top: 5px solid var(--connector-arrow);
    }

    /* Transcript / Wire reference */
    .wire-block {
      margin-top: 28px;
      background-color: var(--card-bg);
      border: 1px solid var(--card-border);
      border-radius: 12px;
      padding: 20px 23px;
    }

    .wire-label {
      margin: 0 0 12px;
      font-family: var(--font-mono);
      font-size: 11px;
      color: var(--ink-label);
      text-transform: uppercase;
      letter-spacing: 0.6px;
    }

    .wire-pre {
      margin: 0;
      font-family: var(--font-mono);
      font-size: 12px;
      line-height: 19px;
      color: var(--ink-secondary);
      overflow-x: auto;
      white-space: pre;
    }

    .wire-pre .hi {
      color: var(--ink-primary);
    }

    .wire-pre .ac {
      color: var(--lilac-cost);
    }

    /* Two-column spec cards (Actors, Implementation, Unresolved) */
    .spec-cards-2 {
      margin-top: 32px;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 24px;
    }

    /* Visibility matrix table */
    .spec-table-wrap {
      margin-top: 32px;
      overflow-x: auto;
    }

    .spec-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
      line-height: 19.5px;
    }

    .spec-table th {
      text-align: left;
      font-weight: 400;
      font-size: 12px;
      color: var(--ink-primary);
      padding: 0 14px 10px 0;
      border-bottom: 1px solid var(--rule);
    }

    .spec-table td {
      padding: 14px 14px 14px 0;
      color: var(--ink-secondary);
      border-bottom: 1px solid var(--card-border);
      vertical-align: top;
    }

    .spec-table td:first-child {
      color: var(--ink-primary);
      font-family: var(--font-mono);
      font-size: 12px;
      white-space: nowrap;
    }

    /* Status Band (Full width) */
    .status-band {
      width: 100%;
      border-top: 1px solid var(--rule);
      border-bottom: 1px solid var(--rule);
      padding: 28px 0 35px;
      margin-top: 54px;
      scroll-margin-top: 24px;
    }

    .status-inner {
      max-width: 950px;
      margin: 0 auto;
      display: grid;
      grid-template-columns: 130px 1fr;
      gap: 28px;
      align-items: start;
    }

    .status-aside-label {
      margin: 0;
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: var(--ink-label);
    }

    .status-aside-copy {
      margin: 20px 0 0;
      font-size: 13px;
      line-height: 19.5px;
      color: var(--ink-muted);
    }

    .status-table {
      width: 100%;
      border-collapse: collapse;
    }

    .status-table thead th {
      font-size: 12px;
      font-weight: 400;
      color: var(--ink-primary);
      text-align: left;
      padding-bottom: 10px;
      border-bottom: 1px solid var(--rule);
    }

    .status-table thead th:last-child {
      text-align: right;
    }

    .status-table tbody tr {
      border-bottom: 1px solid var(--card-border);
    }

    .status-table tbody tr:last-child {
      border-bottom: none;
    }

    .status-table tbody td {
      padding: 15px 0;
      vertical-align: middle;
    }

    .status-table tbody td:last-child {
      text-align: right;
      white-space: nowrap;
      padding-left: 16px;
    }

    .feature-name {
      color: var(--ink-primary);
      font-size: 13px;
      margin-right: 18px;
    }

    .feature-desc {
      color: var(--ink-muted);
      font-size: 13px;
      transition: color 150ms ease;
    }

    .status-table tbody tr:hover .feature-desc {
      color: var(--ink-primary);
    }

    .pill-shipped {
      display: inline-block;
      font-family: var(--font-mono);
      font-size: 11px;
      line-height: 15px;
      background-color: var(--status-shipped-bg);
      color: var(--status-shipped-ink);
      border-radius: 20px;
      padding: 3px 10px;
    }

    .pill-suggested {
      display: inline-block;
      font-family: var(--font-mono);
      font-size: 11px;
      line-height: 15px;
      color: var(--lilac-suggested);
      background-color: transparent;
      border: 1px solid var(--lilac-suggested);
      border-radius: 20px;
      padding: 2px 9px;
    }

    /* Footer */
    .site-footer {
      text-align: center;
      padding: 70px 20px 40px;
    }

    .footer-mark {
      display: inline-block;
      width: 10px;
      height: 10px;
      border: 1px solid var(--ink-label);
    }

    .footer-updated {
      margin: 16px 0 0;
      font-family: var(--font-mono);
      font-size: 12px;
      color: var(--ink-subtle);
    }

    .footer-revisions {
      list-style: none;
      padding: 0;
      margin: 40px 0 0;
      display: flex;
      flex-direction: column;
      gap: 12px;
      font-family: var(--font-mono);
      font-size: 12px;
    }

    .footer-revisions .rev-tag {
      color: var(--lilac-link);
      margin-right: 10px;
    }

    .footer-revisions .rev-date {
      color: var(--ink-label);
    }

    .footer-divider {
      width: 1px;
      height: 8px;
      background-color: var(--divider-footer);
      margin: 20px auto;
    }

    .footer-links {
      display: flex;
      justify-content: center;
      gap: 28px;
      font-size: 12px;
    }

    .footer-links a {
      color: var(--ink-primary);
      text-decoration: none;
      border-bottom: 1px solid transparent;
      transition: border-color 150ms ease;
    }

    .footer-links a:hover {
      border-bottom-color: var(--ink-primary);
    }

    .footer-copy {
      margin: 24px 0 0;
      font-size: 12px;
      color: var(--ink-subtle);
    }

    /* Motion (progressive enhancement) */
    .js-ready .reveal-card {
      opacity: 0;
      transform: translateY(8px);
      transition: opacity 400ms ease, transform 400ms ease;
    }

    .js-ready .reveal-card.is-visible {
      opacity: 1;
      transform: translateY(0);
    }

    @media (prefers-reduced-motion: reduce) {
      html {
        scroll-behavior: auto;
      }
      .js-ready .reveal-card {
        opacity: 1;
        transform: none;
        transition: none;
      }
    }

    /* Responsive: Tablet & narrow desktop */
    @media (max-width: 1010px) {
      .spec-column,
      .status-inner {
        padding-left: 24px;
        padding-right: 24px;
      }
      .diagram-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: 24px;
      }
      .prose-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 32px;
      }
    }

    /* Responsive: Phone (700px and below) */
    @media (max-width: 700px) {
      .site-header {
        height: 65px;
        padding: 0 20px;
      }
      .site-domain {
        font-size: 12px;
      }
      .spec-column,
      .status-inner {
        padding-left: 20px;
        padding-right: 20px;
      }
      .spec-title {
        font-size: 36px;
        line-height: 40px;
        letter-spacing: -1.2px;
      }
      .spec-status-line,
      .spec-intro {
        font-size: 12px;
        line-height: 18px;
      }
      .spec-nav {
        gap: 6px 14px;
      }
      .spec-nav a {
        min-height: 36px;
      }
      .prose-grid {
        grid-template-columns: 1fr;
        gap: 28px;
      }
      .diagram-grid {
        grid-template-columns: 1fr;
        gap: 20px;
      }
      .spec-cards-2 {
        grid-template-columns: 1fr;
        gap: 16px;
      }
      .status-inner {
        grid-template-columns: 1fr;
        gap: 24px;
      }
      .feature-name {
        display: block;
        margin-right: 0;
        margin-bottom: 4px;
      }
      .feature-desc {
        display: block;
        font-size: 12px;
      }
      .footer-links {
        gap: 18px;
        font-size: 11px;
      }
    }
  .diagram-col,.proto-card,.prose-block,.spec-column,.wire-block,.spec-table-wrap {min-width:0} .card-meta,.card-title,.section-anchor,.feature-desc{overflow-wrap:anywhere} @media(max-width:700px){.spec-table{min-width:620px}.status-table{table-layout:fixed;width:100%}.wire-pre{white-space:pre-wrap;overflow-wrap:anywhere}}
</style>
<script defer src="https://sharifhsn.dev/static/site-pet/site-pet.js?v=2" data-site="feedback" data-name="Feedback Protocol" data-pet="owl"></script>
</head>
<body>
  <a href="#main-content" class="skip-link">Skip to specification</a>

  <header class="site-header">
    <span class="site-domain brand" id="top"><a href="#top">feedback</a><button type="button" title="Feedback" aria-label="Give feedback" data-site-pet-dot></button><a href="https://sharifhsn.dev/">sharifhsn.dev</a></span>
    <a href="https://github.com/sharifhsn/site-feedback/issues/new?title=Feedback+Protocol+discussion" class="repo-link" rel="noopener noreferrer">
      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <polygon points="7.5,2 16.5,2 22,7.5 22,16.5 16.5,22 7.5,22 2,16.5 2,7.5"></polygon>
      </svg>
      <span>Discuss the draft</span>
    </a>
  </header>

  <main id="main-content">
    <div class="spec-column">
      <!-- Specification Title & Anchor Navigation -->
      <section class="spec-hero" aria-labelledby="spec-heading">
        <h1 class="spec-title" id="spec-heading">
          <span class="line">Feedback Protocol</span>
          <span class="line">Working Draft v0.4</span>
        </h1>
        <p class="spec-intro">A project tells a coding agent what would help reproduce a bug. The person who hit it decides which evidence to share. Their own words lead the report.</p>

        <nav class="spec-nav" aria-label="Specification sections">
          <a href="#overview">Overview</a>
          <a href="#actors">Actors</a>
          <a href="#exchange">Worked Exchange</a>
          <a href="#consent">Consent</a>
          <a href="#visibility">Visibility</a>
          <a href="#unresolved">Unresolved</a>
          <a href="#implementation">Implementation</a>
          <a href="#status">Status</a>
        </nav>
      </section>

      <!-- 01 OVERVIEW -->
      <section class="chapter" id="overview" aria-labelledby="heading-overview">
        <div class="chapter-rule"></div>
        <div class="chapter-header">
          <h2 class="chapter-label" id="heading-overview">Overview</h2>
          <a href="#overview" class="section-anchor" aria-label="Link to Overview section">#overview</a>
        </div>

        <div class="prose-grid">
          <div class="prose-block">
            <p class="prose-lead">The project defines the questions.</p>
            <p class="prose-body">
              Feedback Protocol defines a narrow exchange between a reporter's environment and a project's MCP server. The reporter opens a report with a plain description and failing command. Its template returns named requests for evidence, each with an estimated size and collection time. A known issue can lead directly to a fix or a request to retry a newer version.
            </p>
          </div>
          <div class="prose-block">
            <p class="prose-lead">The reporter chooses the evidence.</p>
            <p class="prose-body">
              Before any artifact or log leaves the machine, the human selects disclosure granularity and approves the plan. Only approved evidence is attached or uploaded. Optional follow-up checks requested at submission can be declined without losing the report.
            </p>
          </div>
        </div>
      </section>

      <!-- 02 ACTORS -->
      <section class="chapter" id="actors" aria-labelledby="heading-actors">
        <div class="chapter-rule"></div>
        <div class="chapter-header">
          <h2 class="chapter-label" id="heading-actors">Actors</h2>
          <a href="#actors" class="section-anchor" aria-label="Link to Actors section">#actors</a>
        </div>

        <div class="spec-cards-2">
          <article class="proto-card">
            <h3 class="card-title">Reporter <span class="card-actor">human</span></h3>
            <p class="card-copy">
              Describes the failure, reviews the costed diagnostic plan, selects log visibility (<code>full</code>, <code>summary</code>, or <code>none</code>), and approves or declines follow-up requests such as <code>proxy-tls</code>.
            </p>
          </article>

          <article class="proto-card">
            <h3 class="card-title">Client / Agent <span class="card-actor">local</span></h3>
            <p class="card-copy">
              Runs in the reporter's environment. Invokes protocol tools, measures local artifact byte sizes, enforces the reporter's disclosure choices, and uploads only approved evidence.
            </p>
          </article>

          <article class="proto-card">
            <h3 class="card-title">Project MCP Server <span class="card-actor">project</span></h3>
            <p class="card-copy">
              Defines what diagnostic evidence is useful for a given failure category. Returns the plan from <code>report_open</code> and updates it on <code>report_refine</code>, validates attachments, and packages the final report.
            </p>
          </article>

          <article class="proto-card">
            <h3 class="card-title">Maintainer <span class="card-actor">recipient</span></h3>
            <p class="card-copy">
              Reads the issue and its redacted summaries. Authorized maintainers can search retained full logs by artifact ID.
            </p>
          </article>
        </div>
      </section>

      <!-- 03 WORKED EXCHANGE -->
      <section class="chapter" id="exchange" aria-labelledby="heading-exchange">
        <div class="chapter-rule"></div>
        <div class="chapter-header">
          <h2 class="chapter-label" id="heading-exchange">Worked Exchange</h2>
          <a href="#exchange" class="section-anchor" aria-label="Link to Worked Exchange section">#exchange</a>
        </div>

        <div class="prose-grid">
          <div class="prose-block">
            <p class="prose-lead">A dependency resolution failure in <code>uv sync</code>.</p>
            <p class="prose-body">
              The Linux end-to-end test traces an example report from <code>report_open</code> through <code>report_submit</code>, including byte-size reporting, human log disclosure selection, and declining an optional TLS follow-up.
            </p>
          </div>
          <div class="prose-block">
            <p class="prose-lead">What “cost” measures</p>
            <p class="prose-body">
              The template estimates bytes and seconds. In this test the client supplies a measured lockfile size of 48,213 bytes. The uv template is a research example.
            </p>
          </div>
        </div>

        <!-- Stage A: Open, Refine, Approve -->
        <div class="diagram-stage" id="exchange-open">
          <p class="diagram-stage-title">
            <span>Stage A · Open, refine, and approve</span>
            <a href="#exchange-open" class="section-anchor">#exchange-open</a>
          </p>

          <div class="diagram-grid">
            <!-- Col 1: report_open -->
            <div class="diagram-col">
              <article class="proto-card reveal-card">
                <h3 class="card-title">report_open <span class="card-actor">reporter → server</span></h3>
                <p class="card-copy">
                  The reporter opens a report with the failure category, plain description, and the command that failed.
                </p>
                <div class="card-meta">
                  <div><span class="k">category:</span> <span class="v">"resolution"</span></div>
                  <div><span class="k">details:</span> <span class="v">"uv sync fails: No solution found when resolving dependencies"</span></div>
                  <div><span class="k">command:</span> <span class="v">"uv sync"</span></div>
                </div>
              </article>
            </div>

            <!-- Col 2: report_refine -->
            <div class="diagram-col">
              <article class="proto-card reveal-card">
                <h3 class="card-title">report_refine <span class="card-actor">client → server</span></h3>
                <p class="card-copy">
                  The client sends local measurements. The server returns the updated plan for the reporter to review.
                </p>
                <div class="card-meta">
                  <div><span class="k">lockfile:</span> <span class="v">48213 bytes</span></div>
                  <div><span class="k">requested:</span> <span class="v">uv.lock, resolver logs</span></div>
                  <div><span class="k">log_modes:</span> <span class="v">full | summary | none</span></div>
                </div>
              </article>
            </div>

            <!-- Col 3: report_approve -->
            <div class="diagram-col">
              <article class="proto-card reveal-card">
                <h3 class="card-title">report_approve <span class="card-actor">human decision</span></h3>
                <p class="card-copy">
                  The person reviews the plan and chooses what to disclose: opts into <code>full</code>, <code>summary</code>, or <code>none</code> on logs, and approves the lockfile.
                </p>
                <div class="card-meta">
                  <div><span class="k">lockfile:</span> <span class="v">approved (48213 bytes)</span></div>
                  <div><span class="k">logs:</span> <span class="v">"full"</span></div>
                </div>
              </article>
            </div>
          </div>
        </div>

        <!-- Stage B: Attach/Upload, Submit, Decline & Finish -->
        <div class="diagram-stage" id="exchange-submit">
          <p class="diagram-stage-title">
            <span>Stage B · Attach approved evidence, submit, and handle optional follow-up</span>
            <a href="#exchange-submit" class="section-anchor">#exchange-submit</a>
          </p>

          <div class="diagram-grid">
            <!-- Col 1: report_attach / upload -->
            <div class="diagram-col">
              <article class="proto-card reveal-card">
                <h3 class="card-title">report_attach / upload <span class="card-actor">client → server</span></h3>
                <p class="card-copy">
                  Carries only the human-approved evidence: the 48,213-byte lockfile and the approved verbose log. Short text uses report_attach. Larger output streams directly to the upload URL returned after approval.
                </p>
                <div class="card-meta">
                  <div><span class="k">artifact:</span> <span class="v">uv.lock (48213 bytes)</span></div>
                  <div><span class="k">logs:</span> <span class="v">full (redacted)</span></div>
                </div>
              </article>
            </div>

            <!-- Col 2: report_submit -->
            <div class="diagram-col">
              <article class="proto-card reveal-card">
                <h3 class="card-title">report_submit <span class="card-actor">server check</span></h3>
                <p class="card-copy">
                  During submission validation, a TLS warning is detected. The server requests an optional <code>proxy-tls</code> diagnostic check.
                </p>
                <div class="card-meta">
                  <div><span class="k">warning:</span> <span class="v">tls_verify_warning</span></div>
                  <div><span class="k">followup:</span> <span class="v">"proxy-tls" (optional)</span></div>
                </div>
              </article>
            </div>

            <!-- Col 3: decline & finish -->
            <div class="diagram-col">
              <article class="proto-card reveal-card">
                <h3 class="card-title">decline &amp; finish <span class="card-actor">human → maintainer</span></h3>
                <p class="card-copy">
                  The reporter declines <code>proxy-tls</code> and finishes submission. The maintainer receives the report with the approved evidence and a link or report ID for the retained artifacts.
                </p>
                <div class="card-meta">
                  <div><span class="k">proxy-tls:</span> <span class="v">declined</span></div>
                  <div><span class="k">state:</span> <span class="v">filed</span></div>
                </div>
              </article>
            </div>
          </div>
        </div>

        <!-- Compact wire transcript -->
        <div class="wire-block">
          <p class="wire-label">MCP tool arguments · R stands for the returned report ID</p>
          <pre class="wire-pre">report_open    {&quot;category&quot;:&quot;resolution&quot;,&quot;details&quot;:&quot;uv sync fails: No solution found when resolving dependencies&quot;,&quot;command&quot;:&quot;uv sync&quot;}
               → report ID and asks with estimated bytes and seconds
report_refine  {&quot;report&quot;:&quot;R&quot;,&quot;facts&quot;:{&quot;lockfile&quot;:{&quot;bytes&quot;:48213}}}
report_approve {&quot;report&quot;:&quot;R&quot;}
               → human form → approved asks and upload instructions
report_attach  {&quot;report&quot;:&quot;R&quot;,&quot;ask&quot;:&quot;lockfile&quot;,&quot;text&quot;:&quot;version = 1\\n&quot;}
               → larger verbose log uses its approved upload URL
report_submit  {&quot;report&quot;:&quot;R&quot;}
               → added: [&quot;proxy-tls&quot;]
report_approve {&quot;report&quot;:&quot;R&quot;}
               → human declines proxy-tls → approved: []
report_submit  {&quot;report&quot;:&quot;R&quot;}
               → issue URL</pre>
        </div>
      </section>

      <!-- 04 CONSENT -->
      <section class="chapter" id="consent" aria-labelledby="heading-consent">
        <div class="chapter-rule"></div>
        <div class="chapter-header">
          <h2 class="chapter-label" id="heading-consent">Consent</h2>
          <a href="#consent" class="section-anchor" aria-label="Link to Consent section">#consent</a>
        </div>

        <div class="prose-grid">
          <div class="prose-block">
            <p class="prose-lead">No silent collection.</p>
            <p class="prose-body">
              <code>report_open</code> transmits only the reporter's stated category, details, and command string. A diagnostic ask must be approved before collection and upload. Sensitive items start unchecked. An agent cannot supply the human’s form answer.
            </p>
          </div>
          <div class="prose-block">
            <p class="prose-lead">What “summary” discloses</p>
            <p class="prose-body">
              In this prototype, both full and summary modes stream input to the project server for redaction. Full keeps redacted line chunks. Summary discards those chunks and keeps excerpts and counts. Declining an item skips its upload.
            </p>
          </div>
        </div>
      </section>

      <!-- 05 OUTPUT VISIBILITY -->
      <section class="chapter" id="visibility" aria-labelledby="heading-visibility">
        <div class="chapter-rule"></div>
        <div class="chapter-header">
          <h2 class="chapter-label" id="heading-visibility">Output Visibility</h2>
          <a href="#visibility" class="section-anchor" aria-label="Link to Output Visibility section">#visibility</a>
        </div>

        <div class="spec-table-wrap">
          <table class="spec-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Reporter sees</th>
                <th>Project MCP server sees</th>
                <th>Maintainer receives</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>report_open</td>
                <td>Submitted category, details, command</td>
                <td>Category, details, command only</td>
                <td>Nothing yet</td>
              </tr>
              <tr>
                <td>report_refine</td>
                <td>Diagnostic plan, exact byte sizes (e.g. 48,213 B), cost estimate</td>
                <td>Metadata required to build plan</td>
                <td>Nothing yet</td>
              </tr>
              <tr>
                <td>report_approve</td>
                <td>Selected log mode (<code>full</code> / <code>summary</code> / <code>none</code>) and file list</td>
                <td>Approval manifest only</td>
                <td>Nothing yet</td>
              </tr>
              <tr>
                <td>report_attach</td>
                <td>Approved item and collection command</td>
                <td>Approved artifacts and chosen log tier</td>
                <td>Pending submission</td>
              </tr>
              <tr>
                <td>report_submit</td>
                <td>Optional follow-up prompt (e.g. <code>proxy-tls</code>) and final receipt</td>
                <td>Follow-up decision (approve or decline)</td>
                <td>Issue with reporter text and redacted evidence summaries</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- 06 UNRESOLVED RULES -->
      <section class="chapter" id="unresolved" aria-labelledby="heading-unresolved">
        <div class="chapter-rule"></div>
        <div class="chapter-header">
          <h2 class="chapter-label" id="heading-unresolved">Unresolved Rules</h2>
          <a href="#unresolved" class="section-anchor" aria-label="Link to Unresolved Rules section">#unresolved</a>
        </div>

        <div class="prose-grid">
          <div class="prose-block">
            <p class="prose-lead">Retry and idempotency semantics.</p>
            <p class="prose-body">
              Submitting an already filed report returns its existing issue URL. The draft still leaves open idempotency keys, partial upload resumption for large attachments, or maximum retry counts when <code>report_attach</code> or <code>report_submit</code> fails mid-flight.
            </p>
          </div>
          <div class="prose-block">
            <p class="prose-lead">Retention and draft expiry.</p>
            <p class="prose-body">
              Retention windows for abandoned drafts, uploaded artifacts, and post-submission purge requests are currently undefined. A project should publish its retention period and deletion policy. What minimum guarantee should every implementation make?
            </p>
          </div>
        </div>
      </section>

      <!-- 07 IMPLEMENTATION -->
      <section class="chapter" id="implementation" aria-labelledby="heading-implementation">
        <div class="chapter-rule"></div>
        <div class="chapter-header">
          <h2 class="chapter-label" id="heading-implementation">Implementation</h2>
          <a href="#implementation" class="section-anchor" aria-label="Link to Implementation section">#implementation</a>
        </div>

        <div class="spec-cards-2">
          <article class="proto-card">
            <h3 class="card-title">Linux research prototype <span class="pill-shipped">Implemented</span></h3>
            <p class="card-copy">
              A local Linux research prototype implements the MCP tool loop (<code>report_open</code>, <code>report_refine</code>, <code>report_approve</code>, <code>report_attach</code>, <code>report_submit</code>) for protocol evaluation.
            </p>
            <div class="card-meta">
              <div><span class="k">public_mcp_endpoint:</span> <span class="v">none advertised</span></div>
              <div><span class="k">environment:</span> <span class="v">Linux local research</span></div>
            </div>
          </article>

          <article class="proto-card">
            <h3 class="card-title">Website dot adapter <span class="pill-shipped">Implemented</span></h3>
            <p class="card-copy">
              The dot sends counts of available context to POST /reports/draft. The site returns the fields it wants. After review, POST /issues files the visitor’s words and selected context. These HTTP routes are live on this domain.
            </p>
            <div class="card-meta">
              <div><span class="k">draft:</span> <span class="v">POST /reports/draft</span></div>
              <div><span class="k">issue:</span> <span class="v">POST /issues</span></div>
              <div><span class="k">mcp_endpoint:</span> <span class="v">not advertised</span></div>
            </div>
          </article>
        </div>
      </section>
    </div>

    <!-- STATUS BAND -->
    <section class="status-band" id="status" aria-labelledby="heading-status">
      <div class="status-inner">
        <div>
          <h2 class="status-aside-label" id="heading-status">Status</h2>
          <p class="status-aside-copy">
            What is implemented in v0.4-draft versus what remains open for discussion.
          </p>
        </div>

        <table class="status-table">
          <thead>
            <tr>
              <th>Component</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <span class="feature-name">Linux research prototype</span>
                <span class="feature-desc">Local MCP tool loop for protocol testing</span>
              </td>
              <td><span class="pill-shipped">Implemented</span></td>
            </tr>
            <tr>
              <td>
                <span class="feature-name">Core lifecycle</span>
                <span class="feature-desc">report_open, report_refine, report_approve, report_attach, report_submit</span>
              </td>
              <td><span class="pill-shipped">Implemented</span></td>
            </tr>
            <tr>
              <td>
                <span class="feature-name">Log disclosure modes</span>
                <span class="feature-desc">Human opt-in for full, summary, or none</span>
              </td>
              <td><span class="pill-shipped">Implemented</span></td>
            </tr>
            <tr>
              <td>
                <span class="feature-name">Optional follow-up decline</span>
                <span class="feature-desc">Decline proxy-tls after TLS warning and finish submission</span>
              </td>
              <td><span class="pill-shipped">Implemented</span></td>
            </tr>
            <tr>
              <td>
                <span class="feature-name">Website dot adapter</span>
                <span class="feature-desc">HTTP adapter at POST /reports/draft and POST /issues</span>
              </td>
              <td><span class="pill-shipped">Implemented</span></td>
            </tr>
            <tr>
              <td>
                <span class="feature-name">Retry &amp; idempotency rules</span>
                <span class="feature-desc">Standardized partial upload recovery and retry limits</span>
              </td>
              <td><span class="pill-suggested">Suggested</span></td>
            </tr>
            <tr>
              <td>
                <span class="feature-name">Retention &amp; purge policy</span>
                <span class="feature-desc">Draft expiry windows and artifact deletion guarantees</span>
              </td>
              <td><span class="pill-suggested">Suggested</span></td>
            </tr>

          </tbody>
        </table>
      </div>
    </section>
  </main>

  <footer class="site-footer">
    <div class="footer-mark" aria-hidden="true"></div>
    <p class="footer-updated">Working draft v0.4 · feedback.sharifhsn.dev</p>

    <div class="footer-divider" aria-hidden="true"></div>

    <div class="footer-links">
      <a href="https://github.com/sharifhsn/site-feedback/issues/new?title=Feedback+Protocol+discussion" rel="noopener noreferrer">Discuss the draft</a>
      <a href="#top">Back to top</a>
    </div>
  </footer>


</body>
</html>`;
