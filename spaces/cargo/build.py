"""Build the Cargo space (cargo.sharifhsn.dev) into ./dist.

The essay body comes from the published "Making Cargo faster" article, whose
source lives in research/cargo-build-performance-20261107/article. Pass the
path to that article's built dist/ directory (default below). The space shell,
reel animation and field notes are authored here in shell.html.
"""
from pathlib import Path
import hashlib
import json
import re
import shutil
import sys

here = Path(__file__).resolve().parent
default_src = Path('/home/lain/lain/research/cargo-build-performance-20261107/article/dist')
src = Path(sys.argv[1]) if len(sys.argv) > 1 else default_src
out = here / 'dist'
out.mkdir(exist_ok=True)

article = (src / 'index.html').read_text()
main = re.search(r'<main id="article">(.*)</main>', article, re.S).group(1)
main = re.sub(r'<footer>.*?</footer>', '', main, flags=re.S).strip()
toc = re.search(r'<nav class="sidebar"[^>]*>.*?<ol>(.*?)</ol>', article, re.S).group(1).strip()

# Choose the median run for each prefix so its visible pieces add up to the total.
import csv
from html import escape
samples = {}
with (here / 'worktrees.csv').open() as stream:
    for row in csv.DictReader(stream):
        samples.setdefault(row['tool'], []).append([
            float(row[step + '_ms']) for step in ('build', 'edit', 'check', 'test')
        ])
shutil.copyfile(here / 'worktrees.csv', out / 'worktrees.csv')

def chart(count):
    rows = []
    for tool, trials in samples.items():
        assert len(trials) == 3
        parts = sorted((t[:count] for t in trials), key=sum)[1]
        marks = ''
        for label, value in zip(('Build', 'Rebuild', 'Check', 'Test'), parts):
            marks += f'<i style="width:{value / 17:.4f}%" title="{label} {value} ms"></i>'
        rows.append(f'<div class="wt-row"><span>{escape(tool)}</span><span>{sum(parts):,.0f} ms</span>'
                    f'<div class="wt-track">{marks}</div></div>')
    return ''.join(rows)

charts = chart(4) + ''.join(f'<template id="wt-{i}">{chart(i)}</template>' for i in range(1, 5))

receipts = here / 'workspace-checks.json'
shutil.copyfile(receipts, out / receipts.name)
cases = json.loads(receipts.read_text())['cases']
crates = ['itoa', 'ryu', 'memchr', 'display', 'regex-lite', 'CLI']
for case in cases:
    assert set(case['result']) == set(crates)
choices = ''.join('<option' + (' selected' if i == 2 else '') + '>' +
                  escape(case['change']) + '</option>' for i, case in enumerate(cases))
nodes = ''
for crate in crates:
    status = escape(cases[2]['result'][crate])
    nodes += (f'<div>{crate}<span data-crate="{crate}" '
              f'data-status="{status}">{status}</span></div>')
records = json.dumps(cases).replace('<', r'\u003c')

shell = (here / 'shell.html').read_text()
shell = shell.replace('{{choices}}', choices).replace('{{nodes}}', nodes).replace('{{records}}', records)
# Compare the two release binaries within each project. Each pair has its own scale.
import statistics
native_file = here / "native-checks.json"
shutil.copyfile(native_file, out / native_file.name)
native = json.loads(native_file.read_text())
def native_chart(phase):
    rows = []
    for case in native["workloads"]:
        measurements = case["rounds"]
        if phase == "second" and case["title"] != "Xilem Core":
            continue

        def count(arm):
            values = [sum(v["instructions"] for step, v in r[arm].items()
                          if phase in (step, "total", "second")) for r in measurements]
            if phase == "second":
                extra = native["xilem_second_edit"]
                values = [values[i-1] + n for i, n in zip(extra["rounds"], extra[arm], strict=True)]
            return statistics.median(values) / 1e9

        times = [count("installed"), count("candidate")]
        rows.append(f'<h4>{escape(case["title"])}</h4>')
        for label,billions in zip(("Installed", "Candidate"),times):
            width = 100*billions/max(times)
            rows.append(f'<div class="nat-row"><span>{label}</span>'
                        f'<i style="width:{width:.4f}%"></i>'
                        f'<span>{billions:.2f} B</span></div>')
    return ''.join(rows)
shell = shell.replace('{{native_second}}', native_chart('second'))
shell = shell.replace('{{native_first}}', native_chart('fresh')).replace('{{native_warm}}', native_chart('warm')).replace('{{native_total}}', native_chart('total'))

dep_file = here / "dependency-checks.json"
shutil.copyfile(dep_file, out / dep_file.name)
dep = json.loads(dep_file.read_text())
for phase in ("total", "fresh", "warm", "next"):
    rows = []
    for case in dep["workloads"]:
        pairs = [r for r in case["rounds"] if r["included"]]
        if not pairs:
            continue
        values = [
            statistics.median(sum(v["instructions"] for step, v in r[arm].items()
                                  if phase in (step, "total")) for r in pairs) / 1e9
            for arm in ("installed", "candidate")
        ]
        count = len(pairs)
        rows.append(f'<h4>{escape(case["title"])} · {count} {"pair" if count == 1 else "pairs"}</h4>')
        for label, value in zip(("Installed", "Replay"), values, strict=True):
            rows.append(f'<div class="nat-row"><span>{label}</span>'
                        f'<i style="width:{100 * value / max(values):.4f}%"></i>'
                        f'<span>{value:.3f} B</span></div>')
    assert rows
    shell = shell.replace("{{dep_" + phase + "}}", "".join(rows))

html = shell.replace('{{worktrees}}', charts).replace('{{toc}}', toc).replace('{{article}}', main)
assert '{{' not in html
(out / 'index.html').write_text(html)

# Public companions of the current deployment, repointed at the custom domain.
domain = 'https://cargo.sharifhsn.dev'
for name in ('article.md', '53ab1ad5067525353fb731b0352f84df.txt'):
    shutil.copyfile(src / name, out / name)
for name in ('llms.txt', 'robots.txt', 'sitemap.xml'):
    text = (src / name).read_text().replace('https://cargo-build-architecture.pages.dev', domain)
    (out / name).write_text(text)
(out / '_headers').write_text((here / '_headers').read_text())
(out / '404.html').write_text((here / '404.html').read_text())
# Link-preview card, loop and touch icon (site-previews kit), served at /og/.
shutil.copytree(here / 'og', out / 'og', dirs_exist_ok=True)

print(f'source {src / "index.html"} sha256 {hashlib.sha256(article.encode()).hexdigest()[:16]}')
print(f'built {out / "index.html"}: {len(html.encode()):,} bytes')
