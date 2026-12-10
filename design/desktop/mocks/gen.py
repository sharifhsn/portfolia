"""Write the desktop design mocks as SVG (1600 x 1000). Render them with ../stills (FFrames).

    python3 -I gen.py OUT_DIR
"""

import math
import pathlib
import sys

FILM = pathlib.Path.home() / ".local/state/lain-career/openai-hiring-20261125/direct-film/assets"
W, H = 1600, 1000
FONT = "DejaVu Sans"

# Public subdomains (deploy-site list, Dec 9) plus the top-level résumé and writing.
SITES = [
    ("bomain", "Bomain", "cube"),
    ("softmap", "SoftMap", "map"),
    ("imre", "Imre", "chip"),
    ("cargo", "Cargo", "crate"),
    ("wedeo", "Wedeo", "play"),
    ("triage", "Triage", "list"),
    ("riir", "RIIR", "swap"),
    ("areweguiyet", "Rust GUI", "window"),
    ("abc", "abc", "abc"),
]
TOP = [("resume", "Résumé", "doc"), ("blog", "Writing", "lines"), ("experiments", "Experiments", "flask")]

# One accent per project; the field stays neutral.
ACCENT = {
    "bomain": "#2f7d6d", "softmap": "#3b6ea8", "imre": "#b5532a", "cargo": "#8a6d1f",
    "wedeo": "#7a3f8f", "triage": "#2c6e49", "riir": "#a33b3b", "areweguiyet": "#4a5a6a",
    "abc": "#555555", "resume": "#181715", "blog": "#181715", "experiments": "#181715",
}


def img(path: str, x, y, w, h, extra="", fit="xMidYMid slice"):
    assert (FILM / path).exists(), path
    # a line of its own: the stills renderer swaps it for an FFrames image
    return f'\n<photo src="{path}" x="{x}" y="{y}" width="{w}" height="{h}" preserveAspectRatio="{fit}" {extra}/>\n'


def text(x, y, s, size=14, fill="#181715", weight=400, anchor="start", extra=""):
    s = s.replace("&", "&amp;").replace("<", "&lt;")
    return (f'<text x="{x}" y="{y}" font-family="{FONT}" font-size="{size}" font-weight="{weight}" '
            f'fill="{fill}" text-anchor="{anchor}" {extra}>{s}</text>')


def glyph(kind, cx, cy, s, color):
    """A small single-weight pictogram centred on (cx, cy), size s."""
    h = s / 2
    st = f'stroke="{color}" stroke-width="{max(1.6, s / 14):.1f}" fill="none" stroke-linecap="round" stroke-linejoin="round"'
    if kind == "cube":
        a = h * 0.85
        top = f"{cx},{cy - a} {cx + a},{cy - a / 2} {cx},{cy} {cx - a},{cy - a / 2}"
        return (f'<polygon points="{top}" {st}/>'
                f'<polyline points="{cx - a},{cy - a / 2} {cx - a},{cy + a / 2} {cx},{cy + a} {cx + a},{cy + a / 2} {cx + a},{cy - a / 2}" {st}/>'
                f'<line x1="{cx}" y1="{cy}" x2="{cx}" y2="{cy + a}" {st}/>')
    if kind == "map":
        pts = [(cx - h * .8, cy + h * .5), (cx - h * .2, cy - h * .5), (cx + h * .3, cy + h * .2), (cx + h * .8, cy - h * .6)]
        out = f'<polyline points="{" ".join(f"{x},{y}" for x, y in pts)}" {st}/>'
        return out + "".join(f'<circle cx="{x}" cy="{y}" r="{s / 12}" fill="{color}"/>' for x, y in pts)
    if kind == "chip":
        r = h * .55
        out = f'<rect x="{cx - r}" y="{cy - r}" width="{2 * r}" height="{2 * r}" rx="2" {st}/>'
        for i in (-1, 0, 1):
            d = i * r * .6
            out += (f'<line x1="{cx + d}" y1="{cy - r}" x2="{cx + d}" y2="{cy - h * .85}" {st}/>'
                    f'<line x1="{cx + d}" y1="{cy + r}" x2="{cx + d}" y2="{cy + h * .85}" {st}/>'
                    f'<line x1="{cx - r}" y1="{cy + d}" x2="{cx - h * .85}" y2="{cy + d}" {st}/>'
                    f'<line x1="{cx + r}" y1="{cy + d}" x2="{cx + h * .85}" y2="{cy + d}" {st}/>')
        return out
    if kind == "crate":
        r = h * .75
        return (f'<rect x="{cx - r}" y="{cy - r * .7}" width="{2 * r}" height="{1.4 * r}" {st}/>'
                f'<line x1="{cx - r}" y1="{cy - r * .7}" x2="{cx + r}" y2="{cy + r * .7}" {st}/>'
                f'<line x1="{cx + r}" y1="{cy - r * .7}" x2="{cx - r}" y2="{cy + r * .7}" {st}/>')
    if kind == "play":
        r = h * .7
        return f'<polygon points="{cx - r * .6},{cy - r} {cx + r},{cy} {cx - r * .6},{cy + r}" {st}/>'
    if kind in ("list", "lines"):
        out = ""
        for i, k in enumerate((-.5, 0, .5)):
            y = cy + k * h * 1.2
            x0 = cx - h * .8
            if kind == "list":
                out += f'<circle cx="{x0}" cy="{y}" r="{s / 14}" fill="{color}"/>'
                x0 += h * .35
            out += f'<line x1="{x0}" y1="{y}" x2="{cx + h * (.8 if i < 2 else .3)}" y2="{y}" {st}/>'
        return out
    if kind == "swap":
        r = h * .7
        return (f'<polyline points="{cx - r},{cy - r * .4} {cx + r},{cy - r * .4} {cx + r * .6},{cy - r * .8}" {st}/>'
                f'<polyline points="{cx + r},{cy + r * .4} {cx - r},{cy + r * .4} {cx - r * .6},{cy + r * .8}" {st}/>')
    if kind == "window":
        r = h * .8
        return (f'<rect x="{cx - r}" y="{cy - r * .75}" width="{2 * r}" height="{1.5 * r}" rx="2" {st}/>'
                f'<line x1="{cx - r}" y1="{cy - r * .4}" x2="{cx + r}" y2="{cy - r * .4}" {st}/>')
    if kind == "abc":
        return text(cx, cy + s * .14, "abc", s * .42, color, 600, "middle")
    if kind == "doc":
        r = h * .7
        out = f'<path d="M{cx - r * .75} {cy - r} H{cx + r * .4} L{cx + r * .75} {cy - r * .6} V{cy + r} H{cx - r * .75} Z" {st}/>'
        for k in (-.4, 0, .4):
            out += f'<line x1="{cx - r * .45}" y1="{cy + k * r}" x2="{cx + r * .45}" y2="{cy + k * r}" {st}/>'
        return out
    if kind == "flask":
        r = h * .75
        return f'<path d="M{cx - r * .3} {cy - r} V{cy - r * .2} L{cx - r} {cy + r} H{cx + r} L{cx + r * .3} {cy - r * .2} V{cy - r}" {st}/>'
    return ""


def svg(body, bg):
    return f'<rect width="{W}" height="{H}" fill="{bg}"/>{body}'


def cursor(x, y):
    return (f'<path d="M{x} {y} l0 22 l6 -5 l4 9 l4 -2 l-4 -9 l8 0 Z" fill="#fff" stroke="#111" stroke-width="1.4" '
            f'stroke-linejoin="round"/>')


def tooltip(x, y, label):
    w = len(label) * 7.4 + 18
    return (f'<rect x="{x}" y="{y}" width="{w}" height="24" rx="4" fill="#181715"/>'
            + text(x + 9, y + 16.5, label, 12, "#fff"))


# ---------- A: folders on a plain desktop -------------------------------------------------

def folder(x, y, key, label, kind, selected=False):
    c = ACCENT[key]
    w, h = 96, 74
    out = ""
    if selected:
        out += f'<rect x="{x - 14}" y="{y - 12}" width="{w + 28}" height="{h + 52}" rx="8" fill="#d7dde4"/>'
    if kind == "doc" or key in ("blog", "experiments"):
        # documents on the top-level site: sheet of paper, not folder
        out += (f'<path d="M{x + 22} {y} H{x + 62} L{x + 76} {y + 14} V{y + h} H{x + 22} Z" fill="#fff" stroke="#9aa3ad" stroke-width="1.2"/>'
                f'<path d="M{x + 62} {y} V{y + 14} H{x + 76}" fill="none" stroke="#9aa3ad" stroke-width="1.2"/>')
        out += glyph(kind, x + 49, y + 42, 30, c)
    else:
        out += (f'<path d="M{x} {y + 8} q0 -6 6 -6 h26 l8 8 h50 q6 0 6 6 v{h - 14} q0 6 -6 6 h-84 q-6 0 -6 -6 Z" fill="{c}" opacity=".88"/>'
                f'<rect x="{x}" y="{y + 18}" width="{w}" height="{h - 18}" rx="6" fill="{c}"/>')
        out += glyph(kind, x + w / 2, y + 46, 30, "#fff")
    out += text(x + w / 2, y + h + 24, label, 14, "#181715", 500, "middle")
    return out


def mock_a():
    b = ""
    # menu bar: name left, contact right. Nothing else.
    b += '<rect width="1600" height="34" fill="#f4f6f8"/><line x1="0" y1="34" x2="1600" y2="34" stroke="#d4d9de"/>'
    b += text(20, 22, "Sharif Haason", 14, "#181715", 600)
    for i, s in enumerate(["Email", "X", "GitHub"]):
        b += text(1580 - i * 70, 22, s, 13, "#5c574f", 400, "end")
    # right column: top-level documents, like a Mac desktop's right edge
    for i, (k, lab, kind) in enumerate(TOP):
        b += folder(1440, 80 + i * 140, k, lab, kind, selected=False)
    # project folders: loose grid, left to right
    cols = 5
    for i, (k, lab, kind) in enumerate(SITES):
        r, c = divmod(i, cols)
        b += folder(90 + c * 170, 90 + r * 160, k, lab, kind, selected=(k == "wedeo"))
    # an open window: the folder's live site, shrunk, with its URL as title
    wx, wy, ww, wh = 470, 420, 760, 470
    b += f'<rect x="{wx + 6}" y="{wy + 10}" width="{ww}" height="{wh}" rx="10" fill="#000" opacity=".10"/>'
    b += f'<rect x="{wx}" y="{wy}" width="{ww}" height="{wh}" rx="10" fill="#fff" stroke="#c9cfd6"/>'
    b += f'<path d="M{wx} {wy + 10} q0 -10 10 -10 h{ww - 20} q10 0 10 10 v26 h-{ww} Z" fill="#eef1f4"/>'
    b += f'<line x1="{wx}" y1="{wy + 36}" x2="{wx + ww}" y2="{wy + 36}" stroke="#d4d9de"/>'
    for i, col in enumerate(["#e2615a", "#e8b84a", "#5cb85c"]):
        b += f'<circle cx="{wx + 20 + i * 18}" cy="{wy + 18}" r="6" fill="{col}"/>'
    b += text(wx + ww / 2, wy + 23, "wedeo.sharifhsn.dev", 13, "#5c574f", 400, "middle")
    b += text(wx + ww - 16, wy + 23, "Open ↗", 13, "#1f4b8f", 500, "end")
    # page preview: a video frame + codec rows, in Wedeo's accent (stands in for the live iframe)
    b += f'<rect x="{wx + 24}" y="{wy + 60}" width="430" height="242" fill="#1c1622"/>'
    b += glyph("play", wx + 239, wy + 181, 60, "#fff")
    b += f'<rect x="{wx + 24}" y="{wy + 310}" width="430" height="4" fill="#3a3340"/><rect x="{wx + 24}" y="{wy + 310}" width="170" height="4" fill="{ACCENT["wedeo"]}"/>'
    b += text(wx + 480, wy + 82, "Wedeo", 22, "#181715", 600)
    for i, (k, v) in enumerate([("H.264", 1), ("VP9", 1), ("AV1", 0), ("AAC", 1), ("Opus", 1)]):
        y = wy + 120 + i * 30
        b += text(wx + 480, y, k, 14, "#181715")
        b += f'<circle cx="{wx + 700}" cy="{y - 5}" r="6" fill="{ACCENT["wedeo"] if v else "none"}" stroke="{ACCENT["wedeo"]}" stroke-width="1.5"/>'
    for i in range(4):
        b += f'<rect x="{wx + 24}" y="{wy + 340 + i * 26}" width="{[600, 520, 640, 380][i]}" height="10" rx="5" fill="#eceef1"/>'
    b += cursor(wx + 300, wy - 210)
    return svg(b, "#e9ecef")


# ---------- B: Bomain-style isometric desk --------------------------------------------------

def iso(x, y, z, ox=760, oy=330, u=50):
    return (ox + (x - y) * u * math.cos(math.radians(30)), oy + (x + y) * u * .5 - z * u)


def shade(hexc, k):
    r, g, b = (int(hexc[i:i + 2], 16) for i in (1, 3, 5))
    return f"#{int(r * k):02x}{int(g * k):02x}{int(b * k):02x}"


def iso_box(x, y, z, sx, sy, sz, color, lift=0.0):
    z += lift
    p = lambda a, b_, c: iso(x + a, y + b_, z + c)
    def poly(pts, fill):
        return f'<polygon points="{" ".join(f"{u:.1f},{v:.1f}" for u, v in pts)}" fill="{fill}"/>'
    top = [p(0, 0, sz), p(sx, 0, sz), p(sx, sy, sz), p(0, sy, sz)]
    left = [p(0, sy, 0), p(sx, sy, 0), p(sx, sy, sz), p(0, sy, sz)]
    right = [p(sx, 0, 0), p(sx, sy, 0), p(sx, sy, sz), p(sx, 0, sz)]
    return poly(left, shade(color, .62)) + poly(right, shade(color, .8)) + poly(top, color)


def mock_b():
    b = ""
    # the desk plane
    corners = [iso(-1, -1, 0), iso(12, -1, 0), iso(12, 9, 0), iso(-1, 9, 0)]
    b += f'<polygon points="{" ".join(f"{u:.1f},{v:.1f}" for u, v in corners)}" fill="#18211f"/>'
    for g in range(0, 12):
        a, c = iso(g, -1, 0), iso(g, 9, 0)
        b += f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{c[0]:.1f}" y2="{c[1]:.1f}" stroke="#22302d" stroke-width="1"/>'
    for g in range(0, 9):
        a, c = iso(-1, g, 0), iso(12, g, 0)
        b += f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{c[0]:.1f}" y2="{c[1]:.1f}" stroke="#22302d" stroke-width="1"/>'
    # résumé: a sheet lying on the desk, right of the projects
    sheet = [iso(9, 1, .02), iso(11.2, 1, .02), iso(11.2, 4, .02), iso(9, 4, .02)]
    b += f'<polygon points="{" ".join(f"{u:.1f},{v:.1f}" for u, v in sheet)}" fill="#f4f2ee"/>'
    for i in range(7):
        a, c = iso(9.3, 1.35 + i * .37, .03), iso(10.6 + (i % 3) * .15, 1.35 + i * .37, .03)
        b += f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{c[0]:.1f}" y2="{c[1]:.1f}" stroke="#9aa39f" stroke-width="2"/>'
    labels = []
    lx, ly = iso(11.2, 4, 0)
    labels.append(text(lx + 8, ly + 18, "Résumé", 14, "#e3ece8"))
    # projects: one object each on a 3 x 3 grid; the hovered one lifts, its shadow stays on the desk
    spots = [(gx, gy) for gy in (0, 3, 6) for gx in (0, 3, 6)]
    heights = {"bomain": 1.4, "imre": .5, "cargo": 1.0, "wedeo": .7, "softmap": .3, "triage": .9, "riir": .6,
               "areweguiyet": 1.2, "abc": .4}
    for (k, lab, kind), (gx, gy) in sorted(zip(SITES, spots), key=lambda t: t[1][0] + t[1][1]):
        hover = k == "bomain"
        lift = .5 if hover else 0
        if hover:
            sh = [iso(gx, gy, 0), iso(gx + 1.6, gy, 0), iso(gx + 1.6, gy + 1.6, 0), iso(gx, gy + 1.6, 0)]
            b += f'<polygon points="{" ".join(f"{u:.1f},{v:.1f}" for u, v in sh)}" fill="#000" opacity=".35"/>'
        hgt = heights[k]
        b += iso_box(gx, gy, 0, 1.6, 1.6, hgt, ACCENT[k], lift=lift)
        cx, cy = iso(gx + .8, gy + .8, hgt + lift)
        b += f'<g transform="translate({cx:.1f},{cy:.1f}) scale(1,.58) rotate(45)">{glyph(kind, 0, 0, 34, "#ffffff")}</g>'
        tx, ty = iso(gx + 1.6, gy + 1.6, 0)
        labels.append(text(tx + 8, ty + 18, lab, 14, "#ffffff" if hover else "#c9d6d1", 600 if hover else 400))
        if hover:
            hx, hy = iso(gx + .8, gy + .8, hgt + lift)
    b += "".join(labels)
    b += tooltip(hx + 18, hy - 44, "bomain.sharifhsn.dev")
    b += cursor(hx - 4, hy - 4)
    b += text(40, 52, "Sharif Haason", 18, "#e3ece8", 600)
    for i, s in enumerate(["Writing", "GitHub", "X"]):
        b += text(1560 - i * 78, 52, s, 14, "#9fb2ac", 400, "end")
    return svg(b, "#0e1513")


# ---------- C: the résumé is the desktop ---------------------------------------------------

RESUME = [
    ("h", "Professional History"),
    ("e", "Monark Markets", "Product Engineer", "omnibus"),
    ("e", "OurFirm.ai", "Data Engineer", "sdny"),
    ("e", "El Mashta LLC", "AI Engineer", "catvton"),
    ("e", "Cloudnosys, Inc", "DevSecOps Engineer", "aws"),
    ("h", "Projects & Awards"),
    ("e", "Implied Willow Tree for Derivatives", "Quantitative Research Capstone", "iwt"),
    ("e", "High Frequency Trading Competition", "University Competition", None),
    ("e", "Hornet Trading Contest", "Class Project", "hornet"),
    ("e", "NBA Defensive Impact Analysis", "Personal Project", "nba"),
    ("h", "Open Source"),
    ("e", "Imre", "Compiler backends", "imre"),
    ("e", "Cargo", "Build performance", "cargo"),
    ("e", "Wedeo", "Rust media toolkit", "wedeo"),
    ("h", "Education"),
    ("e", "Stevens Institute of Technology", "M.S. Financial Engineering", None),
    ("e", "Rutgers University", "B.S. Computer Science", None),
]


def paper(x, y, w, hover=None, dense=False):
    """The résumé sheet. Returns (svg, {key: (y_mid)}) for entries with a visual."""
    out = f'<rect x="{x + 4}" y="{y + 6}" width="{w}" height="{H - y + 40}" fill="#000" opacity=".06"/>'
    out += f'<rect x="{x}" y="{y}" width="{w}" height="{H - y + 40}" fill="#fff" stroke="#e1ddd6"/>'
    yy = y + 56
    out += text(x + w / 2, yy, "Sharif Haason", 26, "#181715", 600, "middle")
    yy += 24
    out += text(x + w / 2, yy, "New York, NY · github.com/sharifhsn · sharifhsn.dev", 12, "#5c574f", 400, "middle")
    yy += 22
    ys = {}
    for row in RESUME:
        if row[0] == "h":
            yy += 26
            out += text(x + 40, yy, row[1], 14, "#181715", 600)
            out += f'<line x1="{x + 40}" y1="{yy + 7}" x2="{x + w - 40}" y2="{yy + 7}" stroke="#181715" stroke-width="1"/>'
            yy += 12
            continue
        _, name, role, key = row
        yy += 26
        if key is not None and key == hover:
            out += f'<rect x="{x + 30}" y="{yy - 18}" width="{w - 60}" height="{26 + (30 if not dense else 0)}" fill="#eaf0fa"/>'
        fs = 12.5 if dense else 13.5
        out += (f'<text x="{x + 40}" y="{yy}" font-family="{FONT}" font-size="{fs}">'
                f'<tspan font-weight="600" fill="#181715">{name}</tspan>'
                f'<tspan dx="10" fill="#5c574f" font-style="italic">{role}</tspan></text>')
        if key:
            # a small mark in the margin: this line opens something
            out += f'<circle cx="{x + w - 46}" cy="{yy - 5}" r="4" fill="{"#1f4b8f" if key == hover else "#c3ccd8"}"/>'
            ys[key] = yy - 5
        if not dense:
            for i in range(2):
                yy += 15
                out += f'<rect x="{x + 52}" y="{yy - 8}" width="{[w - 140, w - 220][i]}" height="6" rx="3" fill="#eceae6"/>'
    return out, ys


def mock_c():
    b = ""
    b += text(40, 46, "Sharif Haason", 16, "#181715", 600)
    px, pw = 540, 520
    p, ys = paper(px, 80, pw, hover=None, dense=True)
    b += p
    # projects sit in the margins; lines tie résumé entries to their project
    left = [("imre", "Imre", "chip"), ("cargo", "Cargo", "crate"), ("wedeo", "Wedeo", "play")]
    right = [("bomain", "Bomain", "cube"), ("softmap", "SoftMap", "map"), ("triage", "Triage", "list"),
             ("riir", "RIIR", "swap"), ("areweguiyet", "Rust GUI", "window"), ("abc", "abc", "abc")]
    tied_left = {"imre": ys.get("imre"), "cargo": ys.get("cargo"), "wedeo": ys.get("wedeo")}
    for i, (k, lab, kind) in enumerate(left):
        ix, iy = 330, 600 + i * 110
        ty = tied_left[k]
        b += f'<path d="M{ix + 70} {iy + 30} C{ix + 160} {iy + 30} {px - 80} {ty} {px + 30} {ty}" fill="none" stroke="{ACCENT[k]}" stroke-width="1.4" opacity=".7"/>'
        b += f'<rect x="{ix}" y="{iy}" width="60" height="60" rx="12" fill="{ACCENT[k]}"/>' + glyph(kind, ix + 30, iy + 30, 28, "#fff")
        b += text(ix - 12, iy + 35, lab, 14, "#181715", 500, "end")
    for i, (k, lab, kind) in enumerate(right):
        r, c = divmod(i, 2)
        ix, iy = 1130 + c * 150, 120 + r * 130
        b += f'<rect x="{ix}" y="{iy}" width="60" height="60" rx="12" fill="{ACCENT[k]}"/>' + glyph(kind, ix + 30, iy + 30, 28, "#fff")
        b += text(ix + 30, iy + 84, lab, 14, "#181715", 500, "middle")
    # film assets for earlier jobs sit as thumbnails on the left
    thumbs = [("omnibus", "resume/omnibus/model-440.png"), ("sdny", "resume/work/sdny-judge-focus.jpg"),
              ("iwt", "resume/work/iwt-tree.jpg"), ("nba", "resume/work/nba-notebook.jpg")]
    for i, (k, path) in enumerate(thumbs):
        tx, ty = 70 + (i % 2) * 220, 120 + (i // 2) * 170
        rot = f'rotate({[-3, 2, 2, -2][i]} {tx + 95} {ty + 60})'
        b += f'<rect x="{tx - 6}" y="{ty - 6}" width="202" height="132" fill="#fff" stroke="#dcd7cf" transform="{rot}"/>'
        b += img(path, tx, ty, 190, 120, f'transform="{rot}"')
        y2 = ys[k]
        b += f'<path d="M{tx + 196} {ty + 60} C{tx + 300} {ty + 60} {px - 60} {y2} {px + 30} {y2}" fill="none" stroke="#7d8794" stroke-width="1.2" stroke-dasharray="3 4"/>'
    return svg(b, "#f2f1ee")


# ---------- D: the interactive résumé, one entry open -------------------------------------

def mock_d():
    b = ""
    b += '<rect width="1600" height="54" fill="#fff"/><line x1="0" y1="54" x2="1600" y2="54" stroke="#e6e0d6"/>'
    b += text(32, 34, "Sharif Haason", 15, "#181715", 600)
    b += text(1568, 34, "PDF", 13, "#1f4b8f", 500, "end")
    b += text(1510, 34, "Print", 13, "#1f4b8f", 500, "end")
    p, ys = paper(80, 90, 700, hover="omnibus", dense=False)
    b += p
    # visual pane: the Omnibus plate from the film, at full size, with its steps as dots
    vx, vy, vw, vh = 840, 110, 700, 440
    b += f'<rect x="{vx}" y="{vy}" width="{vw}" height="{vh}" fill="#fff"/>'
    b += img("resume/omnibus/model.png", vx, vy, vw, vh, fit="xMidYMid meet")
    b += f'<rect x="{vx}" y="{vy}" width="{vw}" height="{vh}" fill="none" stroke="#d8d3ca"/>'
    for i in range(4):
        b += f'<circle cx="{vx + 20 + i * 22}" cy="{vy + vh + 26}" r="5" fill="{"#181715" if i == 0 else "#d0cbc2"}"/>'
    b += text(vx + 120, vy + vh + 31, "Model", 13, "#181715", 500)
    b += text(vx + vw, vy + vh + 31, "→", 18, "#181715", 400, "end")
    # siblings: the other plates for this entry, small, under the main one
    for i, path in enumerate(["resume/omnibus/rebalance-440.png", "resume/omnibus/orders.png", "resume/omnibus/match.png", "resume/omnibus/submit.png"]):
        tx = vx + i * 178
        b += img(path, tx, vy + vh + 56, 166, 104, f'opacity="{1 if i == 0 else .75}"')
        b += f'<rect x="{tx}" y="{vy + vh + 56}" width="166" height="104" fill="none" stroke="#d8d3ca"/>'
    # a connector from the hovered line to the pane
    y0 = ys["omnibus"]
    b += f'<path d="M{80 + 700 - 40} {y0} H{vx - 14}" stroke="#1f4b8f" stroke-width="1.5"/>'
    b += f'<circle cx="{vx - 14}" cy="{y0}" r="3" fill="#1f4b8f"/>'
    b += cursor(380, y0 + 4)
    return svg(b, "#f7f6f3")


def main():
    out = pathlib.Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for name, fn in [("a-folders", mock_a), ("b-desk", mock_b), ("c-resume-desk", mock_c), ("d-resume-open", mock_d)]:
        (out / f"{name}.svg").write_text(fn())


if __name__ == "__main__":
    main()
