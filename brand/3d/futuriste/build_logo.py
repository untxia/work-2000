"""Génère le logo Work 2000 en 3D (SVG vectoriel, sans police externe)."""
import sys
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

OUT = sys.argv[1] if len(sys.argv) > 1 else "."

# ---------- glyphes en tracés ----------
def load(path, **axes):
    f = TTFont(path)
    if axes:
        f = instancer.instantiateVariableFont(f, axes)
    return f

def text_path(font, text, size, tracking=0.0, x0=0.0):
    """Renvoie (d, largeur) pour `text`, baseline à y=0, y vers le bas."""
    gs, cmap, upm = font.getGlyphSet(), font.getBestCmap(), font["head"].unitsPerEm
    sc, x, ds = size / upm, x0, []
    for ch in text:
        name = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[name].draw(TransformPen(pen, (sc, 0, 0, -sc, x, 0)))
        ds.append(pen.getCommands())
        x += gs[name].width * sc + tracking
    return " ".join(ds), x - x0 - tracking

W_FONT = load("LibreBaskervilleItalic.ttf", wght=700)
T_FONT = load("Jura.ttf", wght=500)

# ---------- lettres du nom (traits arrondis, hauteur 100) ----------
S = 12  # épaisseur du trait
LET = {
    "W": ("M7 8 L20 92 L35 36 L50 92 L63 8", 70),
    "O": ("M7 22 Q7 8 21 8 H37 Q51 8 51 22 V78 Q51 92 37 92 H21 Q7 92 7 78 Z", 58),
    "R": ("M7 92 V8 H33 Q51 8 51 27 Q51 46 33 46 H7 M29 46 L53 92", 60),
    "K": ("M7 8 V92 M51 8 L9 56 M23 40 L53 92", 60),
    "2": ("M7 26 Q7 8 27 8 Q51 8 51 28 Q51 46 7 92 H53", 60),
    "0": ("M7 22 Q7 8 21 8 H37 Q51 8 51 22 V78 Q51 92 37 92 H21 Q7 92 7 78 Z", 58),
}
GAP = 10

def layout(word, dot_after=None, dot_w=30):
    x, parts = 0, []
    for i, ch in enumerate(word):
        d, w = LET[ch]
        parts.append((x, d))
        x += w + GAP
        if dot_after is not None and i == dot_after:
            x += dot_w
    return parts, x - GAP

parts_a, wa = layout("WORK")
dot_x = wa + GAP + 15
parts_b, wb = layout("2000")
b_off = wa + GAP + 30 + GAP
total_w = b_off + wb

def glyphs(prefix=""):
    out = []
    for x, d in parts_a:
        out.append(f'<path transform="translate({x:.1f} 0)" d="{d}"/>')
    for x, d in parts_b:
        out.append(f'<path transform="translate({x + b_off:.1f} 0)" d="{d}"/>')
    return "\n    ".join(out)

# ---------- éléments communs ----------
BLUE_HI, BLUE_MID, BLUE_LO = "#52b0f0", "#2078b8", "#134a78"
NAVY_HI, NAVY_MID, NAVY_LO = "#34478f", "#203060", "#121b3d"
ORANGE_HI, ORANGE_LO = "#ff8a3d", "#c4490f"

DEFS = f"""
  <defs>
    <linearGradient id="faceBlue" x1="0.1" y1="0" x2="0.9" y2="1">
      <stop offset="0" stop-color="#7fdcff"/><stop offset="0.45" stop-color="#2a8fe0"/><stop offset="1" stop-color="#1450a0"/>
    </linearGradient>
    <linearGradient id="sideBlue" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1f74b4"/><stop offset="0.5" stop-color="#175b92"/><stop offset="1" stop-color="#0c3558"/>
    </linearGradient>
    <linearGradient id="gloss" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="bevel" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.75"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/>
      <stop offset="1" stop-color="#08243f" stop-opacity="0.6"/>
    </linearGradient>
    <linearGradient id="wFace" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d5deea"/>
    </linearGradient>
    <linearGradient id="navyFace" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5a78ec"/><stop offset="0.45" stop-color="#2a42a6"/><stop offset="1" stop-color="#121d58"/>
    </linearGradient>
    <linearGradient id="orange" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="{ORANGE_HI}"/><stop offset="1" stop-color="{ORANGE_LO}"/>
    </linearGradient>
    <linearGradient id="neon" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#b8f3ff"/><stop offset="0.5" stop-color="#4fd8ff"/><stop offset="1" stop-color="#2b7bff"/>
    </linearGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.5" stop-color="#fff" stop-opacity="0.38"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="line" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#4fd8ff" stop-opacity="0"/><stop offset="1" stop-color="#4fd8ff"/>
    </linearGradient>
    <filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <filter id="glowS" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <clipPath id="topHalf"><rect x="-20" y="-20" width="900" height="68"/></clipPath>
    <filter id="blur6" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="blur2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.6"/></filter>
    <clipPath id="faceClip"><rect x="-56" y="-56" width="112" height="112" rx="22"/></clipPath>
  </defs>"""

def mark(cx, cy, depth=24, steps=24, with_shadow=True, shadow_color="#0b1a35"):
    """Losange 3D centré en (cx, cy) : ombre, tranche extrudée, face dégradée, reflet, W relief."""
    d_w, w_w = text_path(W_FONT, "W", 84)
    wx, wy = -w_w / 2 - 2, 29
    parts = []
    if with_shadow:
        parts.append(f'<ellipse cx="{cx}" cy="{cy + 60 + depth}" rx="84" ry="14" fill="{shadow_color}" opacity="0.45" filter="url(#blur6)"/>')
        parts.append(f'<ellipse cx="{cx}" cy="{cy + 58 + depth}" rx="60" ry="7" fill="#4fd8ff" opacity="0.45" filter="url(#blur6)"/>')
    # tranche : couches empilées vers le bas
    for i in range(steps, 0, -1):
        dy = depth * i / steps
        parts.append(f'<g transform="translate({cx} {cy + dy:.2f}) rotate(45)"><rect x="-56" y="-56" width="112" height="112" rx="22" fill="url(#sideBlue)"/></g>')
    # face
    parts.append(f'<g transform="translate({cx} {cy}) rotate(45)">')
    parts.append('<rect x="-56" y="-56" width="112" height="112" rx="22" fill="url(#faceBlue)"/>')
    parts.append('<g clip-path="url(#faceClip)"><path d="M-56 -56 H56 V-6 Q0 18 -56 6 Z" fill="url(#gloss)"/></g>')
    parts.append('<rect x="-53" y="-53" width="106" height="106" rx="19.5" fill="none" stroke="url(#bevel)" stroke-width="3.2"/>')
    parts.append('<g clip-path="url(#faceClip)"><rect x="-70" y="-14" width="140" height="13" fill="url(#sheen)" transform="rotate(-8)"/></g>')
    parts.append('<rect x="-55.2" y="-55.2" width="110.4" height="110.4" rx="21" fill="none" stroke="url(#neon)" stroke-width="1.8" filter="url(#glowS)"/>')
    parts.append('</g>')
    # W : ombre portée douce, tranche, face
    parts.append(f'<g transform="translate({cx + wx:.1f} {cy + wy})">')
    parts.append(f'<path d="{d_w}" fill="#7fe9ff" opacity="0.55" filter="url(#glow)"/>')
    parts.append(f'<path d="{d_w}" fill="#0a2a4a" opacity="0.5" transform="translate(5 11)" filter="url(#blur2)"/>')
    for i in range(9, 0, -1):
        parts.append(f'<path d="{d_w}" fill="{"#a9b7d0" if i < 4 else "#6f82a6"}" transform="translate({i * 0.35:.2f} {i * 1.0:.1f})"/>')
    parts.append(f'<path d="{d_w}" fill="url(#wFace)"/>')
    parts.append('</g>')
    return "\n  ".join(parts)

def wordmark(scale, x, y, depth=13, steps=13):
    """Nom en traits arrondis avec extrusion ; (x, y) = coin haut-gauche."""
    g = glyphs()
    stroke = f'fill="none" stroke-width="{S}" stroke-linecap="round" stroke-linejoin="round"'
    out = [f'<g transform="translate({x} {y}) scale({scale})">']
    out.append(f'<g {stroke} stroke="#0b1330" opacity="0.42" transform="translate(6 {depth + 8})" filter="url(#blur2)">\n    {g}\n  </g>')
    for i in range(steps, 0, -1):
        dy = depth * i / steps
        c = "#0a1129" if i > steps * 0.66 else ("#111b40" if i > steps * 0.33 else "#1a2756")
        out.append(f'<g {stroke} stroke="{c}" transform="translate(0 {dy:.2f})">\n    {g}\n  </g>')
    out.append(f'<g {stroke} stroke="url(#navyFace)">\n    {g}\n  </g>')
    # liseré de lumière sur le bord haut
    out.append(f'<g fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" stroke="#8fe8ff" opacity="0.95" filter="url(#glowS)" transform="translate(0 -{S/2 - 1.6})">\n    {g}\n  </g>')
    out.append(f'<g fill="none" stroke="#ffffff" stroke-width="{S - 5}" stroke-linecap="round" stroke-linejoin="round" opacity="0.16" clip-path="url(#topHalf)">\n    {g}\n  </g>')
    # point orange : petit losange 3D
    cx, cy = dot_x, 50
    for k in range(8, 0, -1):
        out.append(f'<g transform="translate({cx + k * 0.3:.1f} {cy + k * 1.1:.1f}) rotate(45)"><rect x="-8" y="-8" width="16" height="16" rx="2.5" fill="#7a2a07"/></g>')
    out.append(f'<g transform="translate({cx} {cy}) rotate(45)"><rect x="-8" y="-8" width="16" height="16" rx="2.5" fill="url(#orange)"/></g>')
    out.append(f'<g transform="translate({cx} {cy}) rotate(45)"><rect x="-8" y="-8" width="16" height="16" rx="2.5" fill="#ff8a3d" opacity="0.9" filter="url(#glow)"/></g>')
    out.append('</g>')
    return "\n  ".join(out)

def tagline(cx, y, size, color):
    d, w = text_path(T_FONT, "au cœur de l’emploi", size, tracking=size * 0.12)
    ly, g = y - size * 0.32, 18
    xl, xr = cx - w / 2 - g, cx + w / 2 + g
    lines = (f'<rect x="{xl - 90:.1f}" y="{ly - 0.7:.1f}" width="90" height="1.4" fill="url(#line)"/>'
             f'<g transform="translate({2 * cx:.1f} 0) scale(-1 1)"><rect x="{xl - 90:.1f}" y="{ly - 0.7:.1f}" width="90" height="1.4" fill="url(#line)"/></g>'
             f'<g transform="translate({xl:.1f} {ly:.1f}) rotate(45)"><rect x="-3" y="-3" width="6" height="6" fill="#4fd8ff" filter="url(#glowS)"/></g>'
             f'<g transform="translate({xr:.1f} {ly:.1f}) rotate(45)"><rect x="-3" y="-3" width="6" height="6" fill="#4fd8ff" filter="url(#glowS)"/></g>')
    return lines + f'<path transform="translate({cx - w / 2:.1f} {y})" d="{d}" fill="{color}"/>'

def svg(vw, vh, body, bg=None, title="Work 2000, au cœur de l’emploi"):
    rect = f'<rect width="{vw}" height="{vh}" fill="{bg}"/>' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{vw}" height="{vh}" viewBox="0 0 {vw} {vh}" role="img" aria-label="{title}">\n'
            f'  <title>{title}</title>{DEFS}\n  {rect}\n  {body}\n</svg>\n')

# ---------- assemblage ----------
VW, VH = 680, 400
scale = 520 / total_w
name_x = (VW - 520) / 2
lock_body = "\n  ".join([
    mark(VW / 2, 104),
    wordmark(scale, name_x, 240),
    tagline(VW / 2, 372, 30, "#1b6aa5"),
])
light = svg(VW, VH, lock_body)
open(f"{OUT}/logo-3d.svg", "w", encoding="utf-8").write(light)
dark = light
for a, b in [
    ('<stop offset="0" stop-color="#5a78ec"/><stop offset="0.45" stop-color="#2a42a6"/><stop offset="1" stop-color="#121d58"/>', '<stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#dfe9ff"/><stop offset="1" stop-color="#9fb4e6"/>'),
    ('stroke="#0a1129"', 'stroke="#4f5f8c"'), ('stroke="#111b40"', 'stroke="#6678a8"'), ('stroke="#1a2756"', 'stroke="#8a9bc6"'),
    ('stroke="#8fe8ff" opacity="0.95"', 'stroke="#c8f6ff" opacity="1"'),
    ('stroke="#0b1330" opacity="0.42"', 'stroke="#050a1c" opacity="0.6"'),
    ('fill="#1b6aa5"/>', 'fill="#a8d0f2"/>'), ('fill="#0b1a35" opacity="0.45"', 'fill="#050a1c" opacity="0.65"'),
]:
    assert a in dark, a
    dark = dark.replace(a, b)
i = dark.index("</defs>") + len("</defs>")
dark = dark[:i] + f'  <rect width="{VW}" height="{VH}" fill="#263163"/>' + dark[i:]
open(f"{OUT}/logo-3d-on-navy.svg", "w", encoding="utf-8").write(dark)
open(f"{OUT}/logo-3d-mark.svg", "w", encoding="utf-8").write(svg(200, 205, mark(100, 82, depth=24), title="Work 2000"))
print("largeur nom:", round(total_w, 1), "scale", round(scale, 3))
