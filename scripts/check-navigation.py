"""Run under aster-visual. Override only the two candidate files unless --live."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path.home() / 'lain/host/aster-web'))
from aster_chrome import graphical_page

root = Path(__file__).resolve().parents[1]
with graphical_page() as page:
    warnings = []
    page.on('console', lambda m: warnings.append(m.text) if 'speculation' in m.text.lower() else None)
    if '--live' not in sys.argv:
        for name in ('site-pet.js','pet.js'):
            page.route('**/static/site-pet/'+name+'*',lambda route,request,n=name: route.fulfill(path=root/'static/site-pet'/n))
    for host,path in [('wedeo.','/player/'),('lev.','/cpu/'),('vm.','/instructions'),('riir.','/scoreboard/'),('areweguiyet.','/software/'),('','/blog/'),('cargo.',None),('imre.',None)]:
        page.goto('https://'+host+'sharifhsn.dev/',wait_until='domcontentloaded')
        page.wait_for_function('!!window.__sitePet',timeout=6000)
        assert page.locator('link[href*="/site-pet/site-pet.css"]').count()==1
        rules = page.locator('script[type="speculationrules"]')
        assert rules.count()==(0 if host in ('cargo.', '') else 1),host
        if not host:
            page.locator('a[href="/blog/"]').first.hover(timeout=4000)
            page.locator('link[rel="prefetch"][href$="/blog/"]').wait_for(state='attached',timeout=3000)
        elif path:
            assert page.evaluate('''path => {
              const rule=JSON.parse(document.querySelector('script[type="speculationrules"]').textContent).prefetch[0];
              return rule.where.and[0].href_matches.includes(location.origin+path) &&
                [...document.querySelectorAll(rule.where.and[1].selector_matches)].some(a=>a.pathname===path);
            }''',path),host
        print(host or 'main','ok')
    assert not warnings,warnings
