const examples = [
  ["trail", "Edit a heading", "Trail guide with the text and color inspector beside the selected heading", 1470, 972],
  ["contacts", "Leave a note", "Contacts table with a question attached to the Company column", 1260, 492],
  ["docs", "Review a change", "Documentation with the original and proposed commands", 1260, 552],
];

const setup = [
  ["Self-hosting", "Requires repository access, Git and Node 22.13+. Replace both URLs.", `npm install git+ssh://git@github.com/sharifhsn/feedback.git
npx feedback init https://example.org https://reports.example.org
npx feedback serve`],
  ["HTML, React, Vue", "In the shared HTML template", '<script defer src="https://reports.example.org/widget.js"></script>'],
  ["Next.js", "In the root layout, import Script from next/script.", '<Script src="https://reports.example.org/widget.js" strategy="afterInteractive" />'],
  ["WordPress", "In functions.php", `add_action('wp_enqueue_scripts', function () {
  wp_enqueue_script('feedback', 'https://reports.example.org/widget.js', [], null, true);
});`],
  ["GitHub", 'Set github = "owner/repo" under [project] in feedback.toml and sign in with gh.', `npx feedback list
npx feedback github REPORT_ID`],
  ["Agents", "MCP stdio · Site repository", `npx feedback mcp --reporter`],
];

function instructions([name, hint, code], index) {
  return `<details${index === 0 ? " open" : ""}>
    <summary>${name}</summary>
    <p>${hint}</p>
    <div class="sample"><pre><code>${code.replaceAll("<", "&lt;")}</code></pre><button type="button" hidden aria-label="Copy ${name} example">Copy</button></div>
    ${index === 0 ? '<p>Proxy the reports domain to 127.0.0.1:8787 over HTTPS. Store FEEDBACK_DATA outside the web root.</p>' : ""}
    ${name === "Agents" ? '<p>Omit <code>--reporter</code> for maintainer access to the inbox.</p>' : ""}
  </details>`;
}

export const homePage = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Feedback · Website edits and notes</title>
<meta name="description" content="Select an element, suggest a change and review the diff. Try the widget on three example sites.">
<meta property="og:title" content="Feedback">
<meta property="og:description" content="Suggest edits directly on a website.">
<meta property="og:image" content="https://feedback.sharifhsn.dev/examples/trail.jpg">
<meta property="og:image:alt" content="Editing the heading in a trail guide">
<meta name="twitter:card" content="summary_large_image">
<script>
if (/^#(overview|actors|exchange(-open|-submit)?|consent|visibility|unresolved|implementation|status|spec-heading)$/.test(location.hash)) location.replace('/protocol'+location.hash)
</script>
<style>
:root{color-scheme:dark;background:#101112;color:#f5f6f7;font:16px/1.5 system-ui,sans-serif;--line:#353639;--muted:#b4b7bc;--accent:#9be564}
*{box-sizing:border-box}
body{margin:0}
.wrap{width:min(92%,1240px);margin:auto}
a{color:inherit;text-decoration:none}
a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid var(--accent);outline-offset:4px}
.mast,.mast nav,.brand{display:flex;align-items:center}
.mast{justify-content:space-between;padding:clamp(24px,4vw,58px) 0 32px}
h1,h2{letter-spacing:-.05em;line-height:1.1;margin:0;font-weight:570}
h1{font-size:clamp(28px,3.2vw,46px)}
.brand{gap:0}.brand a{font-size:15px;color:var(--muted);letter-spacing:-.02em}
.brand button{width:31px;height:44px;background:none;border:none;cursor:pointer;padding:0}
.brand button:before{content:"";display:block;width:9px;height:9px;border-radius:50%;background:var(--accent);margin:auto}
.brand button:hover:before{outline:5px solid #9be56430}
.mast nav{gap:26px;font-size:15px}
.mast a:hover,.setup a:hover{color:var(--accent)}
.gallery{display:grid;grid-template-columns:1.44fr 1fr;gap:22px 30px}
.gallery a{display:flex;flex-direction:column;gap:11px;min-width:0;font-size:17px;letter-spacing:-.02em;font-weight:500}
.gallery a:first-child{grid-row:span 2}
.gallery img{width:100%;height:auto;display:block;border-radius:8px;outline:1px solid #ffffff17;outline-offset:-1px}
.gallery span{display:flex;align-items:center;gap:8px}
.gallery span:after,.setup a:after{content:"↗";color:var(--accent)}
.gallery a:hover img{outline:2px solid var(--accent)}
.gallery a:hover span{color:var(--accent)}
.setup{display:grid;grid-template-columns:1fr 2fr;gap:28px;border-top:1px solid var(--line);margin:clamp(50px,6vw,92px) 0 80px;padding-top:30px;scroll-margin-top:20px}
h2{font-size:32px;margin:8px 0 16px}
.setup a{display:inline-block;font-size:15px;color:var(--muted)}
.setup a:after{margin-left:6px}
.setup>div{min-width:0}
.setup details{border-bottom:1px solid var(--line);padding:0 0 2px}
.setup details[open]{padding-bottom:12px}
.setup summary{display:flex;align-items:center;justify-content:space-between;cursor:pointer;font-size:18px;font-weight:500;list-style:none;min-height:57px}
.setup summary::-webkit-details-marker{display:none}
.setup summary:after{content:"+";color:var(--muted);font-size:22px;font-weight:400}
.setup details[open] summary:after{content:"−"}
.setup summary:hover{color:var(--accent)}
.setup p{color:var(--muted);font-size:15px;margin:0 0 12px}
.sample{display:flex;align-items:flex-start;background:#1c1e20;margin:10px 0 16px;gap:12px;padding:16px;border-radius:6px}
.sample button{background:none;color:var(--accent);font:inherit;font-size:14px;border:0;padding:2px;cursor:pointer;margin-left:auto}
.setup pre{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font:14px/1.75 ui-monospace,monospace;min-width:0;user-select:all}
@media(min-width:901px){.gallery a:first-child img{flex:1;min-height:0;object-fit:cover;object-position:center}.gallery a:first-child{contain:size}}
@media(max-width:900px){.gallery{grid-template-columns:1fr 1fr;gap:26px 18px}.gallery a:first-child{grid-column:span 2;grid-row:auto}.setup{grid-template-columns:1fr}.setup>div:first-child{display:flex;align-items:baseline;justify-content:space-between}}
@media(max-width:650px){.brand a{display:none}.mast nav{gap:16px;font-size:14px}.gallery{display:flex;flex-direction:column;gap:25px}.gallery a{font-size:16px;gap:7px}.mast{padding:15px 0 20px}.setup{gap:12px;margin-top:40px;padding-top:16px}.setup h2{font-size:26px}.setup a{font-size:14px}.setup pre{font-size:13px}.sample{flex-direction:column-reverse;padding:12px;gap:6px}.sample button{padding:5px}}
@media(max-width:360px){h1{font-size:24px}.mast nav{gap:12px}.setup>div:first-child{display:block}.setup h2{margin-bottom:6px}}
</style>
<script defer src="https://sharifhsn.dev/static/site-pet/site-pet.js?v=2" data-site="feedback" data-name="Feedback" data-pet="owl"></script>
</head>
<body>
<div class="wrap">
<header class="mast">
  <div class="brand"><h1>Feedback</h1><button data-site-pet-dot aria-label="Give feedback"></button><a href="https://sharifhsn.dev/">sharifhsn.dev</a></div>
  <nav><a href="/protocol">Protocol</a><a href="#install">Install</a></nav>
</header>
<main>
<div class="gallery" role="group" aria-label="Interactive examples">
  ${examples.map(([id,title,alt,w,h],i)=>`<a id="${id}" href="/demo/${id}"><img width="${w}" height="${h}" src="/examples/${id}.webp" alt="${alt}"${i ? ' loading="lazy"' : ""}><span>${title}</span></a>`).join("\n")}
</div>
<section class="setup" id="install">
  <div><h2>Install</h2>
    <a href="https://github.com/sharifhsn/site-feedback/issues/new?title=Feedback+access+request&amp;body=I%27d+like+to+try+Feedback.+My+public+site+is+" rel="noreferrer">Request access on GitHub</a>
  </div>
  <div>${setup.map(instructions).join("\n")}</div>
</section>
</main>
</div>
<script>
if (navigator.clipboard) for (const button of document.querySelectorAll('.sample button')) {
  button.hidden = false
  button.onclick = async () => {
    const code = button.previousElementSibling
    try {
      await navigator.clipboard.writeText(code.textContent)
      button.textContent = 'Copied'
    } catch {
      const range = document.createRange()
      range.selectNodeContents(code)
      const selection = getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      button.textContent = 'Selected'
    }
    setTimeout(() => {button.textContent = 'Copy'}, 1800)
  }
}
</script>
</body></html>`;
