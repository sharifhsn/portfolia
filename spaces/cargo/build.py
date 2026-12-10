"""Build the Cargo space (cargo.sharifhsn.dev) into ./dist.

The essay body comes from the published "Making Cargo faster" article, whose
source lives in research/cargo-build-performance-20261107/article. Pass the
path to that article's built dist/ directory (default below). The space shell,
reel animation and field notes are authored here in shell.html.
"""
from pathlib import Path
import hashlib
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

shell = (here / 'shell.html').read_text()
html = shell.replace('{{toc}}', toc).replace('{{article}}', main)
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
