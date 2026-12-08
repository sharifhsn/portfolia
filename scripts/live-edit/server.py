#!/usr/bin/env python3
"""Live editor for sharifhsn.dev.

Runs the portfolia preview server behind a small proxy that adds an editing
bar to every page. Text you change on the page is written back into the
source file it came from (templates, Rust strings, TOML or Markdown), the
site is rebuilt, and the page reloads. The Publish panel commits the edits and
pushes them to origin/main, which deploys the site through GitHub Actions.

Usage: python3 scripts/live-edit/server.py [--port 8096]
Then open http://127.0.0.1:8096/ in Chrome.
"""

from __future__ import annotations

import argparse
import html
import http.client
import json
import os
import re
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
CARGO = "/home/lain/.local/bin/cargo"
CHILD_PORT = 0  # picked fresh for each preview launch
BRANCH_TARGET = "main"

# Ohm's proc-macro reuse ("all") skips re-expanding Askama templates, so
# template edits would never reach the page. "audited" re-expands them.
BUILD_ENV = dict(os.environ, CARGO_UNSTABLE_OHM_PROC_MACRO_TRUST="audited")

SEARCH_GLOBS = [
    "templates/**/*.html",
    "src/**/*.rs",
    "content/**/*.md",
    "content/**/*.toml",
    "static/site-pet/*.js",
    "static/js/*.js",
]
SKIP_FILES = {"src/render_dump.rs"}


# --------------------------------------------------------------------------
# Locating edited text in the source tree


def source_files() -> list[Path]:
    seen: dict[Path, None] = {}
    for pattern in SEARCH_GLOBS:
        for path in sorted(REPO.glob(pattern)):
            rel = path.relative_to(REPO).as_posix()
            if rel in SKIP_FILES or not path.is_file():
                continue
            if path.stat().st_size > 2_000_000:
                continue
            seen[path] = None
    return list(seen)


SEP = r"(?:\s|&nbsp;|\\\n)+"

CHAR_ALTS = {
    "&": r"(?:&amp;|&)",
    "<": r"(?:&lt;|<)",
    ">": r"(?:&gt;|>)",
    '"': r'(?:&quot;|\\"|")',
    "'": r"(?:&#39;|&#x27;|&apos;|')",
    "’": r"(?:’|&rsquo;|&#8217;|')",
    "‘": r"(?:‘|&lsquo;|&#8216;|')",
    "“": r'(?:“|&ldquo;|\\"|")',
    "”": r'(?:”|&rdquo;|\\"|")',
    "—": r"(?:—|&mdash;|&#8212;|---)",
    "–": r"(?:–|&ndash;|&#8211;|--)",
    "…": r"(?:…|&hellip;|\.\.\.)",
    " ": r"(?: |&nbsp;| )",
}


def token_pattern(token: str) -> str:
    return "".join(CHAR_ALTS.get(ch, re.escape(ch)) for ch in token)


def tokens(text: str) -> list[str]:
    return text.replace(" ", " ").split()


def test_region_start(rel: str, text: str) -> int:
    """Rust files keep their tests at the bottom; matches there are ignored."""
    if not rel.endswith(".rs"):
        return len(text)
    marker = text.find("#[cfg(test)]")
    return marker if marker >= 0 else len(text)


def find_matches(old_tokens: list[str]) -> list[dict]:
    body = SEP.join(f"({token_pattern(t)})" for t in old_tokens)
    head = r"(?<!\w)" if re.match(r"\w", old_tokens[0]) else ""
    tail = r"(?!\w)" if re.search(r"\w$", old_tokens[-1]) else ""
    pattern = re.compile(head + body + tail)
    found = []
    for path in source_files():
        rel = path.relative_to(REPO).as_posix()
        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        limit = test_region_start(rel, text)
        for match in pattern.finditer(text):
            if match.start() >= limit:
                break
            line = text.count("\n", 0, match.start()) + 1
            line_start = text.rfind("\n", 0, match.start()) + 1
            line_end = text.find("\n", match.end())
            snippet = text[line_start : line_end if line_end >= 0 else len(text)]
            found.append(
                {
                    "file": rel,
                    "line": line,
                    "start": match.start(),
                    "spans": [match.span(i + 1) for i in range(len(old_tokens))],
                    "snippet": snippet.strip()[:240],
                    "whole": is_whole(text, match.start(), match.end()),
                }
            )
    return found


def is_whole(text: str, start: int, end: int) -> bool:
    """True when the match is the entire content of an element or string."""
    before = text[:start].rstrip()[-1:]
    after = text[end:].lstrip()[:1]
    return before in (">", '"') and after in ("<", '"')


def escape_for(rel: str, value: str) -> str:
    if rel.endswith(".html"):
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
    if rel.endswith(".rs") or rel.endswith(".toml") or rel.endswith(".js"):
        return value.replace("\\", "\\\\").replace('"', '\\"')
    return value


def common_affixes(old: list[str], new: list[str]) -> tuple[int, int]:
    prefix = 0
    while prefix < min(len(old), len(new)) and old[prefix] == new[prefix]:
        prefix += 1
    suffix = 0
    while (
        suffix < min(len(old), len(new)) - prefix
        and old[-1 - suffix] == new[-1 - suffix]
    ):
        suffix += 1
    return prefix, suffix


def splice(text: str, spans: list[tuple[int, int]], old: list[str], new: list[str], rel: str) -> str:
    prefix, suffix = common_affixes(old, new)
    middle = escape_for(rel, " ".join(new[prefix : len(new) - suffix]))
    removed = len(old) - prefix - suffix
    if removed > 0:
        start = spans[prefix][0]
        end = spans[prefix + removed - 1][1]
        if not middle:
            # Deleting words: also drop one separator so no double space remains.
            if prefix > 0:
                start = spans[prefix - 1][1]
            elif prefix + removed < len(spans):
                end = spans[prefix + removed][0]
        return text[:start] + middle + text[end:]
    # Pure insertion between two kept words.
    if prefix > 0:
        at = spans[prefix - 1][1]
        return text[:at] + " " + middle + text[at:]
    at = spans[0][0]
    return text[:at] + middle + " " + text[at:]


class EditLog:
    """Keeps file contents before each edit so edits can be undone."""

    def __init__(self) -> None:
        self.stack: list[tuple[str, str, str]] = []  # (rel, before, label)
        self.lock = threading.Lock()

    def write(self, rel: str, before: str, after: str, label: str) -> None:
        with self.lock:
            self.stack.append((rel, before, label))
            (REPO / rel).write_text(after, encoding="utf-8")

    def undo(self) -> dict | None:
        with self.lock:
            if not self.stack:
                return None
            rel, before, label = self.stack.pop()
            (REPO / rel).write_text(before, encoding="utf-8")
            return {"file": rel, "label": label}


EDITS = EditLog()


def apply_change(old_text: str, new_text: str, choice: dict | None = None) -> dict:
    old, new = tokens(old_text), tokens(new_text)
    if old == new:
        return {"status": "unchanged"}
    if not old:
        return {"status": "not_found", "reason": "That text was empty before, so there is nothing to find in the source."}
    matches = find_matches(old)
    if choice is not None:
        matches = [
            m for m in matches
            if m["file"] == choice.get("file") and (choice.get("all") or m["start"] == choice.get("start"))
        ]
    if not matches:
        return {"status": "not_found", "reason": "Couldn't find this text in the site's source files."}
    if len(matches) > 1 and choice is None:
        whole = [m for m in matches if m["whole"]]
        if len(whole) == 1:
            matches = whole
    if len(matches) > 1 and choice is None:
        return {
            "status": "ambiguous",
            "old": old_text,
            "new": new_text,
            "candidates": [
                {k: m[k] for k in ("file", "line", "start", "snippet")} for m in matches
            ],
        }
    # Apply from the end of each file so earlier offsets stay valid.
    by_file: dict[str, list[dict]] = {}
    for m in matches:
        by_file.setdefault(m["file"], []).append(m)
    applied = []
    label = " ".join(new) or "(deleted)"
    for rel, items in by_file.items():
        path = REPO / rel
        before = path.read_text(encoding="utf-8")
        text = before
        for m in sorted(items, key=lambda m: m["start"], reverse=True):
            text = splice(text, m["spans"], old, new, rel)
        EDITS.write(rel, before, text, label[:60])
        applied.extend(f"{rel}:{m['line']}" for m in items)
    return {"status": "applied", "where": applied}


# --------------------------------------------------------------------------
# Building and running the preview server


class Preview:
    def __init__(self) -> None:
        self.child: subprocess.Popen | None = None
        self.version = 0
        self.state = "starting"
        self.error = ""
        self.wanted = threading.Event()
        self.lock = threading.Lock()
        threading.Thread(target=self.loop, daemon=True).start()
        self.wanted.set()

    def request_build(self) -> None:
        self.wanted.set()

    def loop(self) -> None:
        while True:
            self.wanted.wait()
            self.wanted.clear()
            self.state = "building"
            result = subprocess.run(
                [CARGO, "build", "-j2", "--bin", "portfolia"],
                cwd=REPO,
                env=BUILD_ENV,
                capture_output=True,
                text=True,
            )
            if self.wanted.is_set():
                continue  # another edit arrived during the build; build again
            if result.returncode != 0:
                self.state = "error"
                self.error = cargo_errors(result.stderr)
                continue
            self.restart_child()

    def restart_child(self) -> None:
        with self.lock:
            if self.child and self.child.poll() is None:
                self.child.send_signal(signal.SIGTERM)
                try:
                    self.child.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    self.child.kill()
            port = free_port()
            env = dict(os.environ, PORTFOLIA_BIND=f"127.0.0.1:{port}")
            if not shutil.which("typst"):
                env["PATH"] = f"{HERE / 'bin'}:{env.get('PATH', '')}"
            self.child = subprocess.Popen(
                [str(REPO / "target/debug/portfolia")],
                cwd=REPO,
                env=env,
                stdout=subprocess.DEVNULL,
                preexec_fn=die_with_parent,
                stderr=open(REPO / "target/live-edit.log", "w"),
            )
        for _ in range(300):
            if self.child.poll() is not None:
                self.state = "error"
                self.error = "The preview server stopped right after starting."
                return
            try:
                socket.create_connection(("127.0.0.1", port), timeout=0.2).close()
                break
            except OSError:
                time.sleep(0.1)
        global CHILD_PORT
        CHILD_PORT = port
        self.error = ""
        self.version += 1
        self.state = "ready"

    def stop(self) -> None:
        if self.child and self.child.poll() is None:
            self.child.terminate()


def free_port() -> int:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        return sock.getsockname()[1]


def die_with_parent() -> None:
    """Stop the preview server if the editor exits for any reason."""
    import ctypes

    PR_SET_PDEATHSIG = 1
    ctypes.CDLL("libc.so.6", use_errno=True).prctl(PR_SET_PDEATHSIG, signal.SIGTERM)


def cargo_errors(stderr: str) -> str:
    lines = [l for l in stderr.splitlines() if not l.startswith("warning")]
    errors = [i for i, l in enumerate(lines) if l.startswith("error")]
    start = errors[0] if errors else max(0, len(lines) - 30)
    return "\n".join(lines[start : start + 30])


PREVIEW: Preview | None = None


# --------------------------------------------------------------------------
# Git: review and publish


def git(*args: str, check: bool = True) -> str:
    result = subprocess.run(["git", *args], cwd=REPO, capture_output=True, text=True)
    if check and result.returncode != 0:
        raise RuntimeError((result.stderr or result.stdout).strip())
    return result.stdout


def changed_files() -> list[str]:
    return [l for l in git("diff", "--name-only").splitlines() if l]


def pending() -> dict:
    files = changed_files()
    try:
        waiting = git("log", "--format=%h %s", f"origin/{BRANCH_TARGET}..HEAD").splitlines()
    except RuntimeError:
        waiting = []
    return {
        "files": files,
        "diff": git("diff", "--no-color", "--unified=1")[:200_000],
        "commits": waiting,
        "undo": len(EDITS.stack),
        "publish": PUBLISH.snapshot(),
    }


class Publisher:
    def __init__(self) -> None:
        self.state = "idle"
        self.log: list[str] = []
        self.run_url = ""
        self.lock = threading.Lock()

    def snapshot(self) -> dict:
        return {"state": self.state, "log": self.log[-12:], "run_url": self.run_url}

    def start(self, message: str) -> str | None:
        with self.lock:
            if self.state in ("pushing", "deploying"):
                return "A publish is already running."
            self.state = "pushing"
            self.log = []
            self.run_url = ""
        threading.Thread(target=self.run, args=(message,), daemon=True).start()
        return None

    def say(self, line: str) -> None:
        self.log.append(line)

    def run(self, message: str) -> None:
        try:
            files = changed_files()
            if files:
                git("add", "--", *files)
                git("commit", "-q", "-m", f"{message}\n\nEdited in the live editor.")
                self.say(f"Committed {len(files)} file{'s' if len(files) != 1 else ''}.")
            git("fetch", "-q", "origin", BRANCH_TARGET)
            behind = subprocess.run(
                ["git", "merge-base", "--is-ancestor", f"origin/{BRANCH_TARGET}", "HEAD"],
                cwd=REPO,
            ).returncode
            if behind != 0:
                raise RuntimeError(
                    "The live site has changes that aren't in this copy. Nothing was pushed."
                )
            sha = git("rev-parse", "HEAD").strip()
            if git("rev-parse", f"origin/{BRANCH_TARGET}").strip() == sha:
                self.say("Nothing new to publish.")
                self.state = "done"
                return
            git("push", "-q", "origin", f"HEAD:{BRANCH_TARGET}")
            self.say("Pushed. Waiting for the deploy to start.")
            self.state = "deploying"
            self.watch(sha)
        except Exception as exc:  # noqa: BLE001 - shown to the person
            self.say(str(exc))
            self.state = "failed"

    def watch(self, sha: str) -> None:
        run_id = None
        for _ in range(60):
            out = subprocess.run(
                ["gh", "run", "list", "-R", "sharifhsn/portfolia", "--commit", sha,
                 "--json", "databaseId,status,conclusion,url", "--limit", "1"],
                capture_output=True, text=True,
            ).stdout
            runs = json.loads(out or "[]")
            if runs:
                run = runs[0]
                run_id = run["databaseId"]
                self.run_url = run["url"]
                if run["status"] == "completed":
                    if run["conclusion"] == "success":
                        self.say("Live on sharifhsn.dev.")
                        self.state = "done"
                    else:
                        self.say(f"The deploy failed ({run['conclusion']}).")
                        self.state = "failed"
                    return
            time.sleep(10)
        self.say("Still deploying after 10 minutes. Check GitHub Actions." if run_id else "No deploy run appeared.")
        self.state = "failed"


PUBLISH = Publisher()


# --------------------------------------------------------------------------
# HTTP


KEY_FILE = REPO / "target/live-edit.key"


def access_key() -> str:
    if KEY_FILE.exists():
        return KEY_FILE.read_text().strip()
    key = secrets.token_urlsafe(18)
    KEY_FILE.write_text(key)
    KEY_FILE.chmod(0o600)
    return key


KEY = ""

INJECT = (
    '<link rel="stylesheet" href="/__edit/editor.css">'
    '<script src="/__edit/editor.js" defer></script>'
)
HOP_HEADERS = {
    "connection", "keep-alive", "transfer-encoding", "content-length",
    "content-security-policy", "content-encoding", "upgrade",
}


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *_args) -> None:
        pass

    def send_json(self, payload: dict, status: int = 200) -> None:
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def read_json(self) -> dict:
        length = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(length) or b"{}")

    def same_origin(self) -> bool:
        host = self.headers.get("Host", "")
        return self.headers.get("Origin") == f"http://{host}"

    def authorized(self) -> bool:
        cookies = self.headers.get("Cookie", "")
        if f"le_key={KEY}" in [c.strip() for c in cookies.split(";")]:
            return True
        if f"key={KEY}" in self.path.partition("?")[2].split("&"):
            # First visit from the printed link: remember it and drop the key from the URL.
            self.send_response(303)
            self.send_header("Set-Cookie", f"le_key={KEY}; Path=/; HttpOnly; SameSite=Strict; Max-Age=2592000")
            self.send_header("Location", self.path.partition("?")[0])
            self.send_header("Content-Length", "0")
            self.end_headers()
            return False
        body = b"Open the link printed by scripts/live-edit/server.py."
        self.send_response(403)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)
        return False

    def do_GET(self) -> None:
        if not self.authorized():
            return
        if self.path.startswith("/__edit/"):
            return self.editor_get()
        self.proxy()

    def do_HEAD(self) -> None:
        if self.authorized():
            self.proxy()

    def do_POST(self) -> None:
        if not self.authorized():
            return
        if not self.path.startswith("/__edit/"):
            return self.proxy()
        if not self.same_origin():
            return self.send_json({"error": "forbidden"}, 403)
        data = self.read_json()
        route = self.path.split("?")[0]
        if route == "/__edit/save":
            results = [apply_change(c.get("old", ""), c.get("new", "")) for c in data.get("changes", [])]
            if any(r["status"] == "applied" for r in results):
                PREVIEW.request_build()
            return self.send_json({"results": results})
        if route == "/__edit/choose":
            result = apply_change(data.get("old", ""), data.get("new", ""), data.get("choice") or {})
            if result["status"] == "applied":
                PREVIEW.request_build()
            return self.send_json(result)
        if route == "/__edit/undo":
            result = EDITS.undo()
            if result:
                PREVIEW.request_build()
            return self.send_json({"undone": result})
        if route == "/__edit/publish":
            message = (data.get("message") or "").strip() or "Copy edits"
            error = PUBLISH.start(message[:200])
            return self.send_json({"error": error} if error else {"ok": True}, 409 if error else 200)
        self.send_json({"error": "not found"}, 404)

    def editor_get(self) -> None:
        route = self.path.split("?")[0]
        if route == "/__edit/status":
            return self.send_json(
                {
                    "version": PREVIEW.version,
                    "state": PREVIEW.state,
                    "error": PREVIEW.error,
                    "changed": len(changed_files()),
                    "undo": len(EDITS.stack),
                    "publish": PUBLISH.snapshot(),
                }
            )
        if route == "/__edit/pending":
            return self.send_json(pending())
        assets = {"/__edit/editor.js": "text/javascript", "/__edit/editor.css": "text/css"}
        if route in assets:
            body = (HERE / route.rsplit("/", 1)[1]).read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", assets[route] + "; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        self.send_json({"error": "not found"}, 404)

    def proxy(self) -> None:
        body = None
        if self.command == "POST":
            body = self.rfile.read(int(self.headers.get("Content-Length") or 0))
        headers = {k: v for k, v in self.headers.items() if k.lower() not in ("host", "accept-encoding", "connection")}
        try:
            conn = http.client.HTTPConnection("127.0.0.1", CHILD_PORT, timeout=30)
            conn.request(self.command, self.path, body=body, headers=headers)
            resp = conn.getresponse()
            payload = resp.read()
        except OSError:
            return self.waiting_page()
        ctype = resp.getheader("Content-Type", "")
        if "text/html" in ctype:
            text = payload.decode("utf-8", "replace")
            idx = text.rfind("</body>")
            text = text[:idx] + INJECT + text[idx:] if idx >= 0 else text + INJECT
            payload = text.encode()
        self.send_response(resp.status)
        for key, value in resp.getheaders():
            if key.lower() not in HOP_HEADERS:
                self.send_header(key, value)
        if "text/html" in ctype:
            self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(payload)

    def waiting_page(self) -> None:
        detail = html.escape(PREVIEW.error) if PREVIEW.state == "error" else ""
        body = (
            "<!doctype html><meta charset=utf-8><title>Starting</title>"
            "<meta http-equiv=refresh content=2>"
            "<body style='font:16px system-ui;background:#0f1216;color:#e2e6ea;padding:40px'>"
            f"<p>Building the site. This page reloads on its own.</p><pre>{detail}</pre>"
        ).encode()
        self.send_response(503)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


def tailscale_ip() -> str | None:
    try:
        out = subprocess.run(["tailscale", "ip", "-4"], capture_output=True, text=True, timeout=5)
    except (OSError, subprocess.TimeoutExpired):
        return None
    return out.stdout.split()[0] if out.returncode == 0 and out.stdout.strip() else None


def main() -> None:
    global PREVIEW
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--port", type=int, default=8096)
    parser.add_argument(
        "--host",
        default=None,
        help="Address to listen on. Defaults to this machine's Tailscale address, else 127.0.0.1.",
    )
    args = parser.parse_args()
    global KEY
    KEY = access_key()
    host = args.host or tailscale_ip() or "127.0.0.1"
    PREVIEW = Preview()
    server = ThreadingHTTPServer((host, args.port), Handler)
    print(f"Live editor: http://{host}:{args.port}/?key={KEY}", flush=True)
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(0))
    try:
        server.serve_forever()
    except (KeyboardInterrupt, SystemExit):
        pass
    finally:
        PREVIEW.stop()


if __name__ == "__main__":
    sys.exit(main())
