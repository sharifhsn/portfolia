"""aster-visual -- python3 scripts/check-helper.py [live URL]"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path.home() / "lain/host/aster-web"))
from aster_chrome import graphical_page

root = Path(__file__).resolve().parents[1]
url = sys.argv[1] if len(sys.argv)>1 else 'https://example.test/'
with graphical_page() as page:
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    if len(sys.argv)==1:
        def serve(route):
            path = route.request.url.split('?')[0].removeprefix(url)
            if not path:
                route.fulfill(content_type='text/html',body='<span data-site-mark></span><script data-site="fixture" src="/static/site-pet/site-pet.js" defer></script>')
            elif path.startswith('static/') and '..' not in path:
                route.fulfill(path=root/path)
            else:
                route.abort()
        page.route('**/*',serve)
    page.goto(url)
    dot = page.locator('.sp-dot, [data-site-pet-dot]').first
    dot.wait_for()
    script = page.locator('script[src*="/site-pet/inspector.js"]')
    assert script.count()==0
    for _ in range(2):
        dot.click(timeout=4000)
        page.get_by_text('Give feedback', exact=True).first.wait_for(timeout=4000)
        page.wait_for_function('!!window.createFeedbackInspector',timeout=4000)
        assert script.count()==1
        dot.click()
    if len(sys.argv)==1:
        page.evaluate("""sessionStorage.setItem('feedback:notes:fixture',JSON.stringify({items:[{note:'sample'}]}))""")
        page.reload()
        page.locator('feedback-queue').wait_for(timeout=4000)
        page.evaluate('sessionStorage.clear()')
        page.route('**/inspector.js*',lambda route:route.abort())
        page.reload()
        dot.click()
        page.get_by_text('Give feedback',exact=True).click()
        page.keyboard.press('Escape')
    assert not errors, errors
    print(url,'passed')
