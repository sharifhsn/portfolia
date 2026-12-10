"""Drive the home desktop and the résumé pane in headless Chrome and screenshot
each state. Run after `scripts/shoot.sh` (which writes the pages it reads):

    scripts/shoot.sh -o OUT index resume
    ~/.cache/software-trace/browser-tools/bin/python -I scripts/check-desk.py OUT

Pages load from OUT/site over file://, the only scheme headless Chrome loads on
Aster. Fails on a console error or a state that doesn't appear.
"""

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

CHROME = Path.home() / ".local/opt/google-chrome/chrome"


def main() -> int:
    out = Path(sys.argv[1]).resolve()
    site = out / "site"
    errors: list[str] = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=str(CHROME), args=["--allow-file-access-from-files"])

        def page(width: int, height: int, path: str):
            pg = browser.new_page(viewport={"width": width, "height": height})
            pg.on("console", lambda m: m.type == "error" and errors.append(f"{path}: {m.text}"))
            pg.on("pageerror", lambda e: errors.append(f"{path}: {e}"))
            pg.goto((site / path).as_uri())
            pg.wait_for_load_state("load")
            return pg

        def shot(pg, name: str, selector: str | None = None) -> None:
            target = pg.locator(selector) if selector else pg
            target.screenshot(path=str(out / f"{name}.png"))
            print(out / f"{name}.png")

        # Desktop: the desk fills the window; a folder opens its window.
        home = page(1920, 931, "index.html")
        box = home.locator(".desk").bounding_box()
        assert box and box["height"] == 931, f"desk is not the viewport: {box}"
        assert home.evaluate("document.documentElement.scrollHeight") <= 931, "home scrolls"
        assert home.locator(".menubar .desk-views").is_visible(), "toggle not in the menu bar"
        assert home.locator(".dock a[rel=me]").count() == 4, "profiles missing from the dock"
        shot(home, "desk-1920-folders")
        home.locator(".folder.f-wedeo").click()
        home.wait_for_selector(".desk-window:not([hidden])")
        assert home.locator(".window-host").inner_text() == "wedeo.sharifhsn.dev"
        shot(home, "desk-1920-window")
        home.keyboard.press("Escape")
        assert home.locator(".desk-window").is_hidden()
        # Writing and Experiments open a window listing their entries.
        home.locator('.doc[data-doc="experiments"]').click()
        home.wait_for_selector('.desk-window:not([hidden]) [data-pane="experiments"]:not([hidden])')
        assert home.locator('[data-pane="experiments"] a').count() == 5
        assert home.locator('.desk-window [data-pane="site"]').is_hidden()
        shot(home, "desk-1920-experiments")
        home.locator('.doc[data-doc="writing"]').click()
        assert home.locator('[data-pane="writing"]').is_visible()
        home.keyboard.press("Escape")
        # World view, remembered across a reload, filling the stage.
        home.locator('.desk-views [data-view="world"]').click()
        home.wait_for_timeout(300)
        shot(home, "desk-1920-world")
        home.reload()
        home.wait_for_load_state("load")
        assert home.locator(".desk").get_attribute("data-view") == "world", "view not remembered"
        assert home.locator(".world-stage").bounding_box()["height"] > 800, "world does not fill the stage"
        home.locator('.desk-views [data-view="folders"]').click()

        mid = page(1280, 800, "index.html")
        assert mid.evaluate("document.documentElement.scrollHeight") <= 800, "home scrolls at 1280"
        shot(mid, "desk-1280-folders")
        mid.locator('.desk-views [data-view="world"]').click()
        mid.wait_for_timeout(300)
        shot(mid, "desk-1280-world")
        mid.locator('.desk-views [data-view="folders"]').click()

        # Phone: a launcher; folders follow their link, documents are a dock.
        phone = page(390, 844, "index.html")
        assert phone.locator(".desk-views").is_hidden()
        assert phone.locator(".folder").count() == 9
        assert phone.locator(".docs").evaluate("e => getComputedStyle(e).position") == "fixed"
        shot(phone, "desk-390")
        phone.evaluate("addEventListener('click', e => { window.prevented = e.defaultPrevented; e.preventDefault(); })")
        phone.locator(".folder.f-wedeo").click()
        assert phone.evaluate("window.prevented") is False, "phones opened a window instead of the site"

        # Résumé: a line opens its work in the pane; arrows step plates.
        resume = page(1440, 1000, "resume/index.html")
        shot(resume, "resume-index")
        resume.locator('a.entry[data-visual="monark"]').click()
        resume.wait_for_selector("#v-monark.is-open")
        resume.keyboard.press("ArrowRight")
        assert "Rebalance" in resume.locator("#v-monark .steps .label").inner_text()
        shot(resume, "resume-open")
        resume.keyboard.press("Escape")
        assert resume.locator("#v-monark").is_hidden()

        # Narrow: the pane opens under the line.
        narrow = page(390, 900, "resume/index.html")
        narrow.locator('a.entry[data-visual="willow"]').click()
        narrow.wait_for_selector("#v-willow.is-open")
        assert narrow.locator(".resume-content .resume-pane").count() == 1, "pane did not move under the line"
        narrow.locator("#v-willow").scroll_into_view_if_needed()
        shot(narrow, "resume-narrow")

        # Print keeps the plain sheet.
        resume.emulate_media(media="print")
        assert resume.locator(".resume-pane").is_hidden()
        browser.close()
    for e in errors:
        print("error:", e, file=sys.stderr)
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
