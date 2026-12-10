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

        # Desktop: a folder opens its window; a second click would navigate.
        home = page(1440, 1100, "index.html")
        home.locator(".folder.f-wedeo").click()
        home.wait_for_selector(".desk-window:not([hidden])")
        assert home.locator(".window-host").inner_text() == "wedeo.sharifhsn.dev"
        shot(home, "desk-window", ".desk")
        home.keyboard.press("Escape")
        assert home.locator(".desk-window").is_hidden()
        # World view, remembered across a reload.
        home.locator('.desk-views [data-view="world"]').click()
        home.wait_for_timeout(300)
        shot(home, "desk-world", ".desk")
        home.reload()
        home.wait_for_load_state("load")
        assert home.locator(".desk").get_attribute("data-view") == "world", "view not remembered"
        home.locator('.desk-views [data-view="folders"]').click()

        # Phone: folders are a list and follow their link.
        phone = page(390, 900, "index.html")
        shot(phone, "desk-phone", ".desk")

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
