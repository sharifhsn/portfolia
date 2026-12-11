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
        assert home.locator(".space-label").count() == 7, "a project has no label"
        assert home.locator(".dock a[rel=me]").count() == 4, "profiles missing from the dock"
        assert home.locator(".docs").is_hidden(), "documents drawn twice (the menu bar has them)"
        shot(home, "space-1920")
        assert home.locator(".space-poster").is_hidden(), "the still stays over the live scene"
        # Hovering a structure lights its label; a click flies there and shows
        # the line and Open; a second click opens the site.
        label = home.locator(".space-label.f-wedeo").bounding_box()
        target = (label["x"] + label["width"] / 2, label["y"] + label["height"] + 50)
        home.mouse.move(*target)
        home.wait_for_selector(".space-label.f-wedeo.is-hot")
        shot(home, "space-1920-hover")
        home.mouse.click(*target)
        home.wait_for_selector(".space-label.f-wedeo.is-focus .space-open")
        assert home.evaluate("location.hash") == "#wedeo"
        home.wait_for_timeout(2500)
        shown = home.locator(".space-part:not([hidden])").all_inner_texts()
        assert {"FFmpeg", "H.264", "VP9", "Opus", "Player", "MKV"} <= set(shown), f"Wedeo's parts: {shown}"
        shot(home, "space-1920-wedeo")
        home.keyboard.press("Escape")
        home.wait_for_selector(".space-label.f-wedeo:not(.is-focus)")
        # Keyboard: a focused folder flies to its structure.
        home.locator(".folder.f-cargo").focus()
        home.wait_for_selector(".space-label.f-cargo.is-focus")
        home.close()   # each live canvas costs SwiftShader a CPU; keep one at a time

        mid = page(1280, 800, "index.html#imre")
        mid.wait_for_selector(".space-label.f-imre.is-focus", timeout=60000)
        mid.wait_for_timeout(2500)
        shown = mid.locator(".space-part:not([hidden])").all_inner_texts()
        assert {"Python", "LLVM", ".NET", "WebAssembly"} <= set(shown), f"Imre's parts: {shown}"
        assert "FFmpeg" not in shown, "another structure's parts show"

        assert mid.evaluate("document.documentElement.scrollHeight") <= 800, "home scrolls at 1280"
        shot(mid, "space-1280-imre")
        mid.close()

        # Without WebGPU: the FFrames still with every label a link.
        flat = page(1920, 931, "index.html", gpu=False)
        flat.wait_for_selector(".desk.space-still .space-label")
        assert flat.locator(".space-poster").is_visible()
        assert flat.locator("canvas.space").is_hidden()
        assert flat.locator(".space-label:not([hidden])").count() == 7
        shot(flat, "space-1920-still")
        with flat.expect_request(lambda r: "wedeo.sharifhsn.dev" in r.url):
            flat.locator(".space-label.f-wedeo").click()
        flat.close()

        # Phone: the Space in a tall layout over the profiles; documents are a dock; a tap goes to the site.
        phone = page(390, 844, "index.html")
        phone.wait_for_selector('.desk[data-view="space"]', timeout=60000)
        phone.wait_for_timeout(1500)
        assert phone.locator(".docs").evaluate("e => getComputedStyle(e).position") == "fixed"
        shot(phone, "space-390")
        tag = phone.locator(".space-label.f-wedeo").bounding_box()
        spot = (tag["x"] + tag["width"] / 2, tag["y"] + tag["height"] + 18)
        phone.mouse.click(*spot)
        phone.wait_for_selector(".space-label.f-wedeo.is-focus")
        phone.wait_for_timeout(2500)
        shot(phone, "space-390-wedeo")
        with phone.expect_request(lambda r: "wedeo.sharifhsn.dev" in r.url):
            phone.locator(".space-label.f-wedeo .space-open").click()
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
