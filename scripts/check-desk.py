"""Drive the home desktop and the résumé pane in headless Chrome and screenshot
each state. Run after `scripts/shoot.sh` (which writes the pages it reads):

    scripts/shoot.sh -o OUT index resume
    ~/.cache/software-trace/browser-tools/bin/python -I scripts/check-desk.py OUT

Pages are served from OUT/site (and /static from the checkout) at a made-up
https origin through Playwright routing, since headless Chrome on Aster won't
load loopback http and file:// can't fetch the Space's parts. WebGPU runs on
SwiftShader. Fails on a console error or a state that doesn't appear.
"""

import mimetypes
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

CHROME = Path.home() / ".local/opt/google-chrome/chrome"
STATIC = Path(__file__).resolve().parent.parent / "static"
ORIGIN = "https://sharifhsn.test"
WEBGPU = ["--enable-unsafe-webgpu", "--enable-features=Vulkan", "--use-vulkan=swiftshader",
          "--use-webgpu-adapter=swiftshader", "--use-angle=swiftshader"]


def main() -> int:
    out = Path(sys.argv[1]).resolve()
    site = out / "site"
    errors: list[str] = []

    def serve(route):
        path = route.request.url[len(ORIGIN):].split("?")[0]
        if path.endswith("/"):
            path += "index.html"
        f = STATIC / path[len("/static/"):] if path.startswith("/static/") else site / path.lstrip("/")
        if not f.is_file():
            return route.fulfill(status=404, body="")
        kind = mimetypes.guess_type(str(f))[0] or "application/octet-stream"
        route.fulfill(status=200, body=f.read_bytes(), content_type=kind)

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=str(CHROME), args=WEBGPU)

        def page(width: int, height: int, path: str, gpu: bool = True):
            pg = browser.new_page(viewport={"width": width, "height": height})
            pg.on("console", lambda m: m.type == "error" and errors.append(f"{path}: {m.text}"))
            pg.on("pageerror", lambda e: errors.append(f"{path}: {e}"))
            if not gpu:
                pg.add_init_script("Object.defineProperty(navigator, 'gpu', { value: undefined })")
            pg.route(f"{ORIGIN}/**", serve)
            pg.goto(f"{ORIGIN}/{path.removesuffix('index.html')}", wait_until="load")
            return pg

        def shot(pg, name: str, selector: str | None = None) -> None:
            target = pg.locator(selector) if selector else pg
            target.screenshot(path=str(out / f"{name}.png"))
            print(out / f"{name}.png")

        # Desktop: the desk fills the window and the Space draws every project.
        home = page(1920, 931, "index.html")
        home.wait_for_selector('.desk[data-view="space"]', timeout=60000)
        home.wait_for_timeout(1500)
        box = home.locator(".desk").bounding_box()
        assert box and box["height"] == 931, f"desk is not the viewport: {box}"
        assert home.evaluate("document.documentElement.scrollHeight") <= 931, "home scrolls"
        assert home.locator(".space-label").count() == 8, "a project has no label"
        assert home.locator(".dock a[rel=me]").count() == 4, "profiles missing from the dock"
        assert home.locator(".docs").is_hidden(), "documents drawn twice (the menu bar has them)"
        shot(home, "space-1920")
        # Hovering a plot lights its label; a click opens its window, Escape closes it.
        canvas = home.locator("canvas.space").bounding_box()
        label = home.locator(".space-label.f-wedeo").bounding_box()
        home.mouse.move(label["x"] + label["width"] / 2, label["y"] - 60)
        home.wait_for_selector(".space-label.f-wedeo.is-hot")
        shot(home, "space-1920-hover")
        home.mouse.click(label["x"] + label["width"] / 2, label["y"] - 60)
        home.wait_for_selector(".desk-window:not([hidden])")
        assert home.locator(".window-host").inner_text() == "wedeo.sharifhsn.dev"
        shot(home, "space-1920-window")
        home.keyboard.press("Escape")
        assert home.locator(".desk-window").is_hidden()
        # Keyboard: a focused folder lights its plot.
        home.locator(".folder.f-cargo").focus()
        home.wait_for_selector(".space-label.f-cargo.is-hot")
        assert canvas["height"] > 800
        home.close()   # each live canvas costs SwiftShader a CPU; keep one at a time

        mid = page(1280, 800, "index.html")
        mid.wait_for_selector('.desk[data-view="space"]', timeout=60000)
        mid.wait_for_timeout(1500)
        assert mid.evaluate("document.documentElement.scrollHeight") <= 800, "home scrolls at 1280"
        shot(mid, "space-1280")
        mid.close()

        # Without WebGPU: the folders, with the documents and their windows.
        flat = page(1920, 931, "index.html", gpu=False)
        assert flat.locator(".desk").get_attribute("data-view") == "folders"
        assert flat.locator("canvas.space").is_hidden()
        shot(flat, "desk-1920-folders")
        flat.locator(".folder.f-wedeo").click()
        flat.wait_for_selector(".desk-window:not([hidden])")
        assert flat.locator(".window-host").inner_text() == "wedeo.sharifhsn.dev"
        flat.keyboard.press("Escape")
        flat.locator('.doc[data-doc="experiments"]').click()
        flat.wait_for_selector('.desk-window:not([hidden]) [data-pane="experiments"]:not([hidden])')
        assert flat.locator('[data-pane="experiments"] a').count() == 5
        shot(flat, "desk-1920-experiments")
        flat.locator('.doc[data-doc="writing"]').click()
        assert flat.locator('[data-pane="writing"]').is_visible()
        flat.keyboard.press("Escape")
        flat.close()

        # Phone: the Space in a tall layout over the profiles; documents are a dock; a tap goes to the site.
        phone = page(390, 844, "index.html")
        phone.wait_for_selector('.desk[data-view="space"]', timeout=60000)
        phone.wait_for_timeout(1500)
        assert phone.locator(".docs").evaluate("e => getComputedStyle(e).position") == "fixed"
        shot(phone, "space-390")
        tag = phone.locator(".space-label.f-wedeo").bounding_box()
        with phone.expect_request(lambda r: "wedeo.sharifhsn.dev" in r.url):
            phone.mouse.click(tag["x"] + tag["width"] / 2, tag["y"] - 35)
        phone.close()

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
