#!/usr/bin/env python3
"""Generates the Payroll Tycoon office pixel art (2:1 isometric) at every resolution the game can show.

Run:  python3 tools/pixel/generate_assets.py [outdir]
Writes 1x files to outdir (default public/assets), 2x and 3x files with the same names to outdir/x2 and outdir/x3, the
5x (floors 1-2) and 7x (floor 1) sets to outdir/x5 and outdir/x7 (SETS), manifest.json and, for the default outdir,
src/art/artRects.ts. Set PREVIEW=/path/preview.png (and PREVIEW_RES=1, 2, 3, 5 or 7)
to also write composite previews of every floor.
Every layer is drawn on its floor's canvas and cropped to its opaque bounds in whole art (logical) pixels; the rect
(x, y, w, h in art pixels) is the same at every resolution and is listed in manifest.json -> layers.
"""
import copy
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
from pixlib import Canvas, hexc  # noqa: E402
import characters  # noqa: E402

W, H = 240, 160
DX, DY = 20, 10          # half tile: 2:1 isometric
BX, BY = 110, 62         # screen position of the back corner on the floor
U, V = 5.0, 4.0          # room size in tiles (u: right wall length, v: left wall length)
WALL_OLD = 42            # the wall height before the taller-walls change (canvases and positions are measured from it)
WALL = int(os.environ.get('WALL', 64))   # wall height in px: about 1.45x a standing person (44 px); door height stays 35
GROW = WALL - WALL_OLD   # canvas rows added on top; BY grows by the same amount so the floor keeps its place
TK = 1 + GROW / 45        # skyline towers grow with the taller windows
WT = WALL - 9            # top of the glass in a window (its frame adds 2, the cornice starts above that)
THICK = 4                # floor slab thickness
RES = 1                  # physical pixels per logical pixel of the set being drawn (see SETS)
LEVEL = 1                # 1: single-person office (240x160), 2: small payroll office (280x190)
SLOT = 1.7               # tiles between two neighbouring work slots along u (34 px, 17 px); a desk is one slot long
# Work positions as (du, dv) tile offsets from the origin desk, founder first (src/layout.ts mirrors this).
POS = {
    1: [(0, 0)],
    2: [(0, 0), (1.7, 0), (3.4, 0)],
    3: [(4.6, 0), (0, 0), (1.7, 0), (3.0, 3.0), (4.7, 3.0)],
    # level 4: founder front right, Goksel Bey front left, six employee seats
    4: [(7.0, 3.0), (0, 3.0), (0, 0), (1.7, 0), (3.4, 0), (5.1, 0), (3.0, 3.0), (4.7, 3.0)],
}
POS[5] = POS[4]           # level 5 (the headquarters) keeps the top floor's seating, so wiring it only changes the cap
# The sets each floor is drawn at; the game shows the finest one that divides its device scale (src/sceneFit.ts). Floors 1
# and 2 also have 5x and floor 1 7x: phones that fit those floors at 5 or 7 device px per art px would otherwise show 1x.
SETS = {1: (1, 2, 3, 5, 7), 2: (1, 2, 3, 5), 3: (1, 2, 3), 4: (1, 2, 3), 5: (1, 2, 3)}
RESOLUTIONS = tuple(sorted({r for sets in SETS.values() for r in sets}))
FOLDER = {1: '', 2: 'x2', 3: 'x3', 5: 'x5', 7: 'x7'}
DESK_U0 = 1.275          # desk start; centred under the seated person


def use_scene(level, res=1):
    """Switch the module-level scene geometry and the resolution it is drawn at. Level 1 matches the original assets exactly."""
    global W, H, BX, BY, U, V, LEVEL, RES, FOUNDER_X, FOUNDER_Y, HEAD_X, HEAD_Y, SHOULDER_L, SHOULDER_R
    LEVEL = level
    RES = res
    if level == 1:
        W, H, BX, BY, U, V = 240, 160 + GROW, 110, 62 + GROW, 5.0, 4.0
    elif level == 2:
        W, H, BX, BY, U, V = 290, 188 + GROW, 112, 48 + GROW, 7.8, 5.0
    elif level == 3:
        W, H, BX, BY, U, V = 346, 220 + GROW, 152, 48 + GROW, 9.0, 7.0
    else:                # levels 4 and 5 share the 390x(238 + GROW) canvas
        W, H, BX, BY, U, V = 390, 238 + GROW, 156, 48 + GROW, 11.0, 7.2
    FOUNDER_X, FOUNDER_Y = 125 + (BX - 110), 52 + (BY - 62)
    HEAD_X, HEAD_Y = FOUNDER_X - 8, FOUNDER_Y + 7
    SHOULDER_L = (FOUNDER_X - 11, FOUNDER_Y + 27)
    SHOULDER_R = (FOUNDER_X + 11, FOUNDER_Y + 27)



def P(u, v, z=0.0):
    x, y = BX + DX * (u - v), BY + DY * (u + v) - z
    if RES == 1:
        return (int(round(x)), int(round(y)))
    return (round(x * RES) / RES, round(y * RES) / RES)   # keep the physical precision


def P1(u, v, z=0.0):
    """P rounded to whole art pixels, whatever the resolution: anchors of figures drawn at 1x and upscaled."""
    return (int(round(BX + DX * (u - v))), int(round(BY + DY * (u + v) - z)))


def smooth_hires(draw):
    """Character art (pixel sprites and small rects) is drawn at logical resolution and upscaled (EPX at 2x, Scale3x
    at 3x) on a fine set, so faces and figures get rounded contours instead of res x res blocks."""
    def wrapped(*args):
        global RES
        if RES == 1:
            return draw(*args)
        res, RES = RES, 1
        try:
            cv = draw(*args)
        finally:
            RES = res
        return cv.upscale(RES)
    return wrapped


def shade(c, f):
    r, g, b, a = c
    return (max(0, min(255, int(r * f))), max(0, min(255, int(g * f))), max(0, min(255, int(b * f))), a)


C = {k: hexc(v) for k, v in {
    'ink': '#1a2838', 'navy': '#24364b', 'slate': '#486a87', 'slate_d': '#34506a', 'slate_l': '#6b8aa6',
    'teal': '#5e9fa8', 'teal_d': '#46808a', 'teal_l': '#86bdc4',
    'cream': '#f3eee5', 'cream_d': '#d9cfbd', 'cream_dd': '#bfb39d',
    'frost': '#dae8e7', 'frost_d': '#bcd3d4', 'frost_dd': '#9fbcc0',
    'coral': '#e59b74', 'coral_d': '#c97a55', 'sage': '#b7c77b', 'sage_d': '#8aa05a',
    'wood': '#d9a671', 'wood_m': '#c99568', 'wood_d': '#a87a50', 'wood_dd': '#7d5638',
    'sky': '#a9d3de', 'sky_l': '#c6e4ea', 'city': '#7ea5bf', 'city_d': '#6a8fa9',
    'leaf': '#7fa24a', 'leaf_d': '#5c7f34', 'leaf_l': '#a9c46a', 'pot': '#c9825b', 'pot_d': '#a8643f',
    'skin': '#f0b890', 'skin_d': '#d99770', 'hair': '#6b3f2a', 'hair_l': '#8a5a3c',
    'glass': '#f3d9a8', 'white': '#fbf8f1',
}.items()}


def quad(cv, pts3, fill, outline=None):
    cv.poly([P(*p) for p in pts3], fill, outline)


def box(cv, u0, u1, v0, v1, z0, z1, top, left, right, outline):
    """Isometric box. left = +v face (lit), right = +u face (shadow)."""
    quad(cv, [(u0, v1, z0), (u1, v1, z0), (u1, v1, z1), (u0, v1, z1)], left, outline)
    quad(cv, [(u1, v0, z0), (u1, v1, z0), (u1, v1, z1), (u1, v0, z1)], right, outline)
    quad(cv, [(u0, v0, z1), (u1, v0, z1), (u1, v1, z1), (u0, v1, z1)], top, outline)


def mask_of(pts3):
    m = Canvas(W, H, RES)
    m.poly([P(*p) for p in pts3], (1, 1, 1, 255))
    return m


def darken_poly(cv, pts3, f, skip=None):
    """Shade the polygon's pixels by f; pixels of the `skip` mask (an earlier shadow that touches this one) stay as they are,
    so a shared edge is never shaded twice (that made a colour of its own at 3x)."""
    m = mask_of(pts3)
    for y in range(m.h):
        for x in range(m.w):
            if m.px[y][x][3] and cv.px[y][x][3] and not (skip and skip.px[y][x][3]):
                cv.px[y][x] = shade(cv.px[y][x], f)
    return m


def lighten_poly(cv, pts3, amount):
    m = mask_of(pts3)
    for y in range(m.h):
        for x in range(m.w):
            if m.px[y][x][3] and cv.px[y][x][3]:
                r, g, b, a = cv.px[y][x]
                cv.px[y][x] = (min(255, r + amount), min(255, g + amount), min(255, b + amount // 2), a)


# --------------------------------------------------------------------------- room
EXTRA = {k: hexc(v) for k, v in {
    'conc': '#a9afb3', 'conc_d': '#8c9296', 'conc_dd': '#6f757a', 'conc_l': '#c0c5c8',
    'dingy_l': '#a9b4ba', 'dingy_ld': '#8e9aa1', 'dingy_r': '#c9c2b2', 'dingy_rd': '#aaa292',
    'crate': '#c19a6b', 'crate_d': '#a37c4f', 'crate_dd': '#85623b', 'rust': '#a5593f',
    'dry': '#b9a35a', 'dry_d': '#8c7a3c', 'bar': '#59636b',
    'carpet': '#6a7b90', 'carpet_d': '#5a6b80', 'carpet_l': '#7c8da2', 'glass_b': '#b9dde6', 'glass_l': '#d9eef2',
    'mint': '#9ccfc2', 'steel': '#aab7c1', 'steel_d': '#8997a3', 'paper': '#f7f4ec',
}.items()}
C.update(EXTRA)


def speckle(cv, pts3, color, density, rnd):
    m = mask_of(pts3)
    for y in range(m.h):
        for x in range(m.w):
            if m.px[y][x][3] and cv.px[y][x][3] and rnd.random() < density:
                cv.px[y][x] = color


def floor_wood(cv):
    n = int(V * 2)
    for k in range(n):
        tone = C['wood'] if k % 2 == 0 else shade(C['wood'], 0.96)
        quad(cv, [(0, k / 2, 0), (U, k / 2, 0), (U, (k + 1) / 2, 0), (0, (k + 1) / 2, 0)], tone)
    for k in range(n + 1):
        cv.line(P(0, k / 2), P(U, k / 2), C['wood_m'])
    for k in range(n):  # staggered butt joints
        u = 0.5 + (0.0 if k % 2 == 0 else 0.75)
        while u < U:
            cv.line(P(u, k / 2), P(u, (k + 1) / 2), C['wood_m'])
            u += 1.5
    quad(cv, [(0, 0, 0), (U, 0, 0), (U, V, 0), (0, V, 0)], None, C['wood_dd'])


def floor_concrete(cv, rnd):
    quad(cv, [(0, 0, 0), (U, 0, 0), (U, V, 0), (0, V, 0)], C['conc'], C['conc_dd'])
    for k in range(1, int(U)):
        cv.line(P(k, 0), P(k, V), C['conc_d'])
    for k in range(1, int(V)):
        cv.line(P(0, k), P(U, k), C['conc_d'])
    speckle(cv, [(0, 0, 0), (U, 0, 0), (U, V, 0), (0, V, 0)], C['conc_d'], 0.05, rnd)
    speckle(cv, [(0, 0, 0), (U, 0, 0), (U, V, 0), (0, V, 0)], C['conc_l'], 0.03, rnd)
    # oil stain and a crack
    quad(cv, [(3.0, 2.6, 0), (3.8, 2.4, 0), (4.2, 3.0, 0), (3.5, 3.4, 0)], C['conc_dd'])
    cv.line(P(0.6, 3.6), P(1.2, 3.2), C['conc_dd'])
    cv.line(P(1.2, 3.2), P(1.1, 2.7), C['conc_dd'])
    cv.line(P(1.1, 2.7), P(1.7, 2.4), C['conc_dd'])
    # a worn doormat in front of the shutter
    quad(cv, [(1.0, 3.35, 0), (2.1, 3.35, 0), (2.1, 3.85, 0), (1.0, 3.85, 0)], C['rust'], C['crate_dd'])


def floor_carpet(cv, rnd):
    quad(cv, [(0, 0, 0), (U, 0, 0), (U, V, 0), (0, V, 0)], C['carpet'])
    for iu in range(int(U)):
        for iv in range(int(V)):
            if (iu + iv) % 2:
                quad(cv, [(iu, iv, 0), (iu + 1, iv, 0), (iu + 1, iv + 1, 0), (iu, iv + 1, 0)], C['carpet_d'])
    speckle(cv, [(0, 0, 0), (U, 0, 0), (U, V, 0), (0, V, 0)], C['carpet_l'], 0.04, rnd)
    quad(cv, [(0, 0, 0), (U, 0, 0), (U, V, 0), (0, V, 0)], None, C['navy'])
    # meeting-area rug
    quad(cv, [(0.9, 4.2, 0), (4.0, 4.2, 0), (4.0, 6.3, 0), (0.9, 6.3, 0)], C['teal'], C['teal_d'])
    quad(cv, [(1.05, 4.35, 0), (3.85, 4.35, 0), (3.85, 6.15, 0), (1.05, 6.15, 0)], None, C['teal_l'])
    # the founder's corner office rug
    quad(cv, [(5.1, 0.5, 0), (8.6, 0.5, 0), (8.6, 3.5, 0), (5.1, 3.5, 0)], C['navy'], C['ink'])


def floor_marble(cv, rnd):
    full = [(0, 0, 0), (U, 0, 0), (U, V, 0), (0, V, 0)]
    quad(cv, full, hexc('#d6dadc'), C['conc_dd'])
    for k in range(1, int(U) + 1):
        cv.line(P(k, 0), P(k, V), hexc('#c3c9cc'))
    for k in range(1, int(V) + 1):
        cv.line(P(0, k), P(U, k), hexc('#c3c9cc'))
    speckle(cv, full, hexc('#ffffff'), 0.012, rnd)
    speckle(cv, full, hexc('#bcc3c7'), 0.015, rnd)
    # a long runner and the lounge rug
    quad(cv, [(0.5, 3.9, 0), (10.5, 3.9, 0), (10.5, 4.25, 0), (0.5, 4.25, 0)], C['navy'])
    quad(cv, [(8.2, 0.2, 0), (10.7, 0.2, 0), (10.7, 3.4, 0), (8.2, 3.4, 0)], C['teal'], C['teal_d'])
    quad(cv, [(8.35, 0.35, 0), (10.55, 0.35, 0), (10.55, 3.25, 0), (8.35, 3.25, 0)], None, C['teal_l'])


def left_window_l2(cv):
    v0, v1, z0, z1 = 0.9, 2.6, 17, WT
    quad(cv, [(0, v0 - .12, z0 - 2), (0, v1 + .12, z0 - 2), (0, v1 + .12, z1 + 2), (0, v0 - .12, z1 + 2)], C['cream'], C['cream_dd'])
    quad(cv, [(0, v0, z0), (0, v1, z0), (0, v1, z1), (0, v0, z1)], C['sky'], C['slate'])
    quad(cv, [(0, v0, z1 - 6), (0, v1, z1 - 6), (0, v1, z1), (0, v0, z1)], C['sky_l'])
    for (a, b, h) in ((0.95, 1.25, 11), (1.3, 1.7, 15), (1.75, 2.05, 9), (2.1, 2.55, 13)):
        h = int(h * TK)
        quad(cv, [(0, a, z0 + 0.5), (0, b, z0 + 0.5), (0, b, z0 + h), (0, a, z0 + h)], C['city'], C['city_d'])
    for (cu, cz, cw) in ((1.0, z1 - 9, 3), (1.12, z1 - 10, 5), (1.2, z1 - 11, 2)):
        x, y = P(0, cu, cz)
        cv.rect(x, y, cw, 1, C['white'])
    cv.line(P(0, (v0 + v1) / 2, z0), P(0, (v0 + v1) / 2, z1), C['cream'])
    quad(cv, [(0, v0 + .04, z1 - 4), (0, v1 - .04, z1 - 4), (0, v1 - .04, z1), (0, v0 + .04, z1)], C['cream_d'])
    cv.line(P(0, v0 + .04, z1 - 4), P(0, v1 - .04, z1 - 4), C['cream_dd'])
    box(cv, -0.2, 0.05, v0 - .2, v1 + .2, z0 - 5, z0 - 2, C['cream'], C['cream_d'], C['cream_dd'], C['cream_dd'])


def door_left(cv, tone=None):
    dv0, dv1, dz = V - 0.95, V - 0.15, 32
    quad(cv, [(0, dv0 - .1, 0), (0, dv1 + .1, 0), (0, dv1 + .1, dz + 3), (0, dv0 - .1, dz + 3)], C['navy'], C['ink'])
    quad(cv, [(0, dv0, 0), (0, dv1, 0), (0, dv1, dz), (0, dv0, dz)], C['slate'], C['slate_d'])
    quad(cv, [(0, dv0 + .1, dz - 15), (0, dv1 - .1, dz - 15), (0, dv1 - .1, dz - 3), (0, dv0 + .1, dz - 3)], C['glass'], C['slate_d'])
    quad(cv, [(0, dv0 + .1, 3), (0, dv1 - .1, 3), (0, dv1 - .1, dz - 19), (0, dv0 + .1, dz - 19)], None, C['slate_d'])
    cv.set(*P(0, dv0 + .18, 14), C['cream'])
    cv.set(*P(0, dv0 + .18, 13), C['cream_dd'])


# --------------------------------------------------------------------------- level 5: the headquarters ("Genel merkez")
C.update({k: hexc(v) for k, v in {
    'brass': '#d4a94a', 'brass_d': '#a8812e', 'brass_l': '#f0d27a',
    'walnut': '#8a5a3c', 'walnut_d': '#6b4430', 'walnut_dd': '#4e3223', 'walnut_l': '#a8744f',
    'cognac': '#a5633a', 'cognac_d': '#7f4a2b', 'cognac_l': '#c78256',
    'trav': '#e8dfcd', 'trav_d': '#ddd3be', 'trav_g': '#cbc0a8', 'trav_l': '#f5efe2',
    'wall5': '#f1e9da', 'wall5_d': '#e0d5bf', 'wall5_dd': '#c9bda4',
    'day0': '#eef8fb', 'day1': '#d3ebf6', 'day2': '#b6dcf0', 'day3': '#99cdeb', 'day4': '#82bfe5', 'day5': '#6fb1dc',
    'tower': '#6e97b6', 'tower_d': '#58809f', 'tower_f': '#a8c5da', 'tower_fd': '#93b3ca', 'win_l': '#e6f3f9',
}.items()})


def floor_travertine(cv, rnd):
    full = [(0, 0, 0), (U, 0, 0), (U, V, 0), (0, V, 0)]
    quad(cv, full, C['trav'], C['trav_g'])
    for iu in range(int(U)):
        for iv in range(int(V) + 1):
            if (iu + iv) % 2 and iv < V:
                quad(cv, [(iu, iv, 0), (iu + 1, iv, 0), (iu + 1, min(iv + 1, V), 0), (iu, min(iv + 1, V), 0)], C['trav_d'])
    for k in range(1, int(U) + 1):
        cv.line(P(k, 0), P(k, V), C['trav_g'])
    for k in range(1, int(V) + 1):
        cv.line(P(0, k), P(U, k), C['trav_g'])
    speckle(cv, full, C['trav_l'], 0.02, rnd)
    speckle(cv, full, C['trav_g'], 0.02, rnd)
    # a brass inlay line inset from the walls
    quad(cv, [(0.3, 0.3, 0), (U - 0.3, 0.3, 0), (U - 0.3, V - 0.3, 0), (0.3, V - 0.3, 0)], None, C['brass'])
    # a navy runner with brass edges along the middle aisle
    quad(cv, [(0.5, 3.85, 0), (7.2, 3.85, 0), (7.2, 4.3, 0), (0.5, 4.3, 0)], C['navy'], C['brass_d'])
    # the executive rug and the lounge rug
    quad(cv, [(7.25, 3.55, 0), (10.8, 3.55, 0), (10.8, 7.1, 0), (7.25, 7.1, 0)], C['navy'], C['ink'])
    quad(cv, [(7.4, 3.7, 0), (10.65, 3.7, 0), (10.65, 6.95, 0), (7.4, 6.95, 0)], None, C['brass'])
    quad(cv, [(8.15, 0.2, 0), (10.8, 0.2, 0), (10.8, 3.3, 0), (8.15, 3.3, 0)], C['teal_d'], C['ink'])
    quad(cv, [(8.3, 0.35, 0), (10.65, 0.35, 0), (10.65, 3.15, 0), (8.3, 3.15, 0)], None, C['brass'])


def sky_window(cv, wall, a, b, z0, z1, seed):
    """A bright daytime skyline behind glass on a wall ('left': along v, 'right': along u), from a to b."""
    def pt(t, z):
        return (0, t, z) if wall == 'left' else (t, 0, z)
    frame = [pt(a - .12, z0 - 2), pt(b + .12, z0 - 2), pt(b + .12, z1 + 2), pt(a - .12, z1 + 2)]
    quad(cv, frame, C['brass'], C['brass_d'])
    bands = [C['day0'], C['day1'], C['day2'], C['day3'], C['day4'], C['day5']]
    bh = (z1 - z0) / len(bands)
    for i, col in enumerate(bands):
        quad(cv, [pt(a, z0 + i * bh), pt(b, z0 + i * bh), pt(b, z0 + (i + 1) * bh + 1), pt(a, z0 + (i + 1) * bh + 1)], col)
    rnd = random.Random(seed)
    # far towers, then near towers with lit window dots
    t = a + 0.05
    while t < b - 0.2:
        w = 0.3 + rnd.random() * 0.25
        h = int((8 + int(rnd.random() * 14)) * TK)
        e = min(b, t + w)
        quad(cv, [pt(t, z0 + 0.5), pt(e, z0 + 0.5), pt(e, z0 + h), pt(t, z0 + h)], C['tower_f'], C['tower_fd'])
        t = e + 0.04 + rnd.random() * 0.1
    t = a + 0.12
    while t < b - 0.25:
        w = 0.35 + rnd.random() * 0.3
        h = int((7 + int(rnd.random() * 16)) * TK)
        e = min(b, t + w)
        quad(cv, [pt(t, z0 + 0.5), pt(e, z0 + 0.5), pt(e, z0 + h), pt(t, z0 + h)], C['tower'], C['tower_d'])
        for zz in range(z0 + 3, z0 + h - 1, 4):
            cv.set(*P(*pt((t + e) / 2, zz)), C['win_l'])
        t = e + 0.1 + rnd.random() * 0.25
    # clouds
    for (ct, cz, cw) in ((a + 0.3, z1 - 8, 4), (a + (b - a) * .55, z1 - 12, 6), (a + (b - a) * .8, z1 - 7, 3)):
        x, y = P(*pt(ct, cz))
        cv.rect(x, y, cw, 1, C['white'])
        cv.rect(x + 1, y - 1, max(2, cw - 2), 1, C['white'])
    # slim brass mullions and a transom
    n = max(2, int((b - a) / 1.25))
    for k in range(1, n):
        m = a + (b - a) * k / n
        cv.line(P(*pt(m, z0)), P(*pt(m, z1)), C['brass'])
    cv.line(P(*pt(a, z0 + (z1 - z0) * .68)), P(*pt(b, z0 + (z1 - z0) * .68)), C['brass'])
    # the sill
    sill = [pt(a - .2, z0 - 5), pt(b + .2, z0 - 5), pt(b + .2, z0 - 2), pt(a - .2, z0 - 2)]
    quad(cv, sill, C['brass_l'], C['brass_d'])


def walls_l5(cv):
    """Left wall: a full-height skyline window. Right wall: walnut panelling, a brass company mark, certificates
    and a second panoramic window over the lounge."""
    sky_window(cv, 'left', 0.3, V - 1.1, 8, WT, 5051)
    door_left(cv)
    quad(cv, [(0, 0, 0), (U, 0, 0), (U, 0, WALL), (0, 0, WALL)], C['wall5'])
    quad(cv, [(0, 0, 0), (U, 0, 0), (U, 0, 14), (0, 0, 14)], C['walnut'])
    quad(cv, [(0, 0, 0), (U, 0, 0), (U, 0, 4), (0, 0, 4)], C['walnut_d'])
    for k in range(1, int(U * 2) + 1):
        cv.line(P(k / 2, 0, 5), P(k / 2, 0, 13), C['walnut_d'])
    cv.line(P(0, 0, 4), P(U, 0, 4), C['walnut_dd'])
    cv.line(P(0, 0, 14), P(U, 0, 14), C['brass'])
    cv.line(P(0, 0, 15), P(U, 0, 15), C['brass_d'])
    for k in range(1, int(U) + 1):
        cv.line(P(k, 0, 16), P(k, 0, WALL - 3), C['wall5_d'])
    # the company mark: a brass coin on a navy plate
    quad(cv, [(1.0, 0, 20), (3.4, 0, 20), (3.4, 0, 37), (1.0, 0, 37)], C['navy'], C['brass_d'])
    quad(cv, [(1.12, 0, 22), (3.28, 0, 22), (3.28, 0, 35), (1.12, 0, 35)], None, C['brass'])
    coin = [(2.2, 0, 25), (2.5, 0, 26.5), (2.5, 0, 30), (2.2, 0, 31.5), (1.9, 0, 30), (1.9, 0, 26.5)]
    cv.poly([P(*p) for p in coin], C['brass'], C['brass_d'])
    quad(cv, [(2.08, 0, 27.5), (2.32, 0, 27.5), (2.32, 0, 29), (2.08, 0, 29)], C['brass_l'])
    quad(cv, [(1.4, 0, 22.5), (3.0, 0, 22.5), (3.0, 0, 23.5), (1.4, 0, 23.5)], C['brass_l'])
    # two framed certificates and a clock
    for (a, b) in ((3.75, 4.5), (4.7, 5.45)):
        quad(cv, [(a, 0, 22), (b, 0, 22), (b, 0, 34), (a, 0, 34)], C['walnut_d'], C['ink'])
        quad(cv, [(a + .07, 0, 23), (b - .07, 0, 23), (b - .07, 0, 33), (a + .07, 0, 33)], C['cream'])
        quad(cv, [(a + .15, 0, 29), (b - .15, 0, 29), (b - .15, 0, 30), (a + .15, 0, 30)], C['slate_l'])
        quad(cv, [(a + .15, 0, 26), (b - .15, 0, 26), (b - .15, 0, 27), (a + .15, 0, 27)], C['slate_l'])
        cv.set(*P((a + b) / 2, 0, 24), C['brass'])
    # panoramic window above the lounge and credenza
    sky_window(cv, 'right', 6.0, U - 0.4, 17, WT, 7077)


def cabinet_l5(cv):
    """A walnut credenza with brass handles and a plant, under the panoramic window."""
    u0, u1, v0, v1, h = 9.85, 10.95, 0.06, 0.92, 14
    box(cv, u0, u1, v0, v1, 0, h, C['walnut_l'], C['walnut'], C['walnut_d'], C['ink'])
    for k in range(2):
        z0, z1 = 2 + k * 6, 7 + k * 6
        quad(cv, [(u0 + .08, v1, z0), (u1 - .08, v1, z0), (u1 - .08, v1, z1), (u0 + .08, v1, z1)], None, C['walnut_dd'])
        mid = (u0 + u1) / 2
        quad(cv, [(mid - .14, v1, z1 - 2), (mid + .14, v1, z1 - 2), (mid + .14, v1, z1 - 1), (mid - .14, v1, z1 - 1)], C['brass_l'])
    box(cv, u0 + .35, u0 + .7, 0.3, 0.66, h, h + 5, C['brass_d'], C['brass'], C['brass_d'], C['ink'])
    cx, cy = P(u0 + .52, 0.48, h + 5)
    cv.sprite(cx - 9, cy - 10, LEAF, {'L': C['leaf_l'], 'g': C['leaf'], 'G': C['leaf_d']})
    # a tall floor plant in the back corner and a second one by the door end
    for (pu, pv) in ((0.35, 0.3), (0.45, 5.6)):
        box(cv, pu, pu + 0.5, pv, pv + 0.5, 0, 9, C['brass_d'], C['brass'], C['brass_d'], C['ink'])
        px, py = P(pu + 0.25, pv + 0.25, 9)
        cv.sprite(px - 9, py - 11, LEAF, {'L': C['leaf_l'], 'g': C['leaf'], 'G': C['leaf_d']})
        cv.sprite(px - 9, py - 17, LEAF, {'L': C['leaf_l'], 'g': C['leaf'], 'G': C['leaf_d']})


def lounge_l5(cv):
    """Cognac leather sofa on brass feet, a glass coffee table and a floor lamp."""
    box(cv, 8.4, 10.1, 0.1, 1.0, 0, 8, C['cognac_l'], C['cognac'], C['cognac_d'], C['ink'])
    box(cv, 8.4, 10.1, 0.1, 0.4, 8, 17, C['cognac'], C['cognac_l'], C['cognac_d'], C['ink'])
    for k in range(3):
        quad(cv, [(8.4 + k * .57, 1.0, 3), (8.4 + (k + 1) * .57, 1.0, 3), (8.4 + (k + 1) * .57, 1.0, 7), (8.4 + k * .57, 1.0, 7)], None, C['cognac_d'])
    box(cv, 8.9, 9.7, 1.9, 2.5, 0, 6, C['glass_l'], C['glass_b'], C['steel_d'], C['ink'])
    box(cv, 8.85, 9.75, 1.85, 2.55, 6, 7, C['brass_l'], C['brass'], C['brass_d'], C['ink'])
    box(cv, 8.9, 9.1, 1.96, 2.2, 7, 9, C['cream'], C['cream_d'], C['cream_dd'], C['ink'])
    # floor lamp beside the sofa: a brass pole with an ink outline and a cream shade
    x, y = P(7.9, 0.5, 0)
    cv.rect(x - 3, y - 2, 7, 3, C['ink'])
    cv.rect(x - 2, y - 1, 5, 1, C['brass_d'])
    cv.rect(x - 1, y - 30, 3, 29, C['ink'])
    cv.rect(x, y - 30, 1, 28, C['brass'])
    cv.poly([(x - 5, y - 31), (x + 5, y - 31), (x + 3, y - 40), (x - 3, y - 40)], C['cream'], C['ink'])
    cv.rect(x - 3, y - 39, 2, 7, C['white'])


def wall_band(cv, wl, wl_dd, wr, wr_dd):
    """The extra wall above eye level: the plain wall colours turn a shade darker above BAND_Z (a calmer upper band) and a
    two-line cornice runs under the rim. Only pixels that carry the wall's own colours change, so windows and decor stay."""
    if LEVEL == 4:
        right_cols, hi, lo = ['#33475e', '#2b3e54'], hexc('#4a6078'), hexc('#26384a')
        right_cols = [hexc(c) for c in right_cols]
    elif LEVEL == 5:
        right_cols, hi, lo = [wr, C['wall5_d']], C['brass'], C['brass_d']
    else:
        right_cols, hi, lo = [wr, shade(wr, 0.985)], shade(wr, 1.05), wr_dd
    left_cols = [wl, shade(wl, 0.975)]
    band = WALL - 14
    for cols, quadpts, (chi, clo), pt in (
            (left_cols, [(0, 0, band), (0, V, band), (0, V, WALL), (0, 0, WALL)], (C['brass'], C['brass_d']) if LEVEL == 5 else (shade(wl, 1.05), wl_dd), lambda t, z: P(0, t, z)),
            (right_cols, [(0, 0, band), (U, 0, band), (U, 0, WALL), (0, 0, WALL)], (hi, lo), lambda t, z: P(t, 0, z))):
        m = mask_of(quadpts)
        for y in range(m.h):
            for x in range(m.w):
                if m.px[y][x][3] and cv.px[y][x] in cols:
                    cv.px[y][x] = shade(cv.px[y][x], 0.94)
        end = V if cols is left_cols else U
        cv.line(pt(0, WALL - 6), pt(end, WALL - 6), clo)
        cv.line(pt(0, WALL - 5), pt(end, WALL - 5), chi)


def right_end_cap(cv, t):
    """The right wall's end face (u = U, v from -t to 0). Its bottom edge rises to the right, and the pixel-centre fill and
    the outline's line did not meet there: transparent holes and loose outline pixels hung under the face like a pillar
    reaching past the floor. Here the bottom edge is one ink line, the face ends on it and its holes are filled."""
    pts = [(U, -t, 0), (U, 0, 0), (U, 0, WALL), (U, -t, WALL)]
    fill, ink = C['slate_d'], C['ink']
    quad(cv, pts, fill)
    before = {(x, y) for y in range(cv.h) for x in range(cv.w) if cv.px[y][x] == ink}
    cv.line(P(U, 0, 0), P(U, -t, 0), ink)
    bottom = {}
    for y in range(cv.h):
        for x in range(cv.w):
            if cv.px[y][x] == ink and (x, y) not in before:
                bottom[x] = max(bottom.get(x, -1), y)
    for x, y in bottom.items():
        # under the edge: no face; above it: close the holes up to the face (transparent pixels only)
        yy = y + 1
        while yy < cv.h and cv.px[yy][x] == fill:
            cv.px[yy][x] = (0, 0, 0, 0)
            yy += 1
        top = y - 1  # only a gap that ends at the face is closed, never open sky above a column the face misses
        while top >= 0 and cv.px[top][x][3] == 0:
            top -= 1
        if top >= 0 and cv.px[top][x] == fill:
            for yy in range(top + 1, y):
                cv.px[yy][x] = fill
    for a, b in ((pts[1], pts[2]), (pts[2], pts[3]), (pts[3], pts[0])):
        cv.line(P(*a), P(*b), ink)


def room():
    cv = Canvas(W, H, RES)
    rnd = random.Random(LEVEL * 101)
    # floor slab sides
    side_l, side_r, side_o = (C['conc_d'], C['conc_dd'], C['conc_dd']) if LEVEL == 1 else \
        (C['navy'], C['ink'], C['ink']) if LEVEL >= 3 else (C['wood_d'], C['wood_dd'], C['wood_dd'])
    if LEVEL == 5:
        side_l, side_r, side_o = C['walnut'], C['walnut_d'], C['ink']
    quad(cv, [(0, V, 0), (U, V, 0), (U, V, -THICK), (0, V, -THICK)], side_l, side_o)
    quad(cv, [(U, 0, 0), (U, V, 0), (U, V, -THICK), (U, 0, -THICK)], side_r, side_o)
    if LEVEL == 1:
        floor_concrete(cv, rnd)
    elif LEVEL == 2:
        floor_wood(cv)
    elif LEVEL == 3:
        floor_carpet(cv, rnd)
    elif LEVEL == 4:
        floor_marble(cv, rnd)
    else:
        floor_travertine(cv, rnd)
    # window light on the floor
    lighten_poly(cv, [(0, 0.9, 0), (0, 2.5, 0), (1.9, 3.3, 0), (1.9, 1.7, 0)], 14 if LEVEL < 3 else 10)
    if LEVEL == 2:
        quad(cv, [(0.75, 0.55, 0), (6.3, 0.55, 0), (6.3, 3.55, 0), (0.75, 3.55, 0)], C['teal'], C['teal_d'])
        quad(cv, [(0.95, 0.75, 0), (6.1, 0.75, 0), (6.1, 3.35, 0), (0.95, 3.35, 0)], None, C['teal_l'])
    # soft shadows (light from top-left, falls to lower right)
    def work_shadows(du, dv):
        if LEVEL == 1:
            desk = darken_poly(cv, [(1.1, 1.75, 0), (3.6, 1.75, 0), (3.6, 3.15, 0), (1.1, 3.15, 0)], 0.80)
        else:
            desk = darken_poly(cv, [(DESK_U0 + du, 1.75 + dv, 0), (DESK_U0 + SLOT + du + .3, 1.75 + dv, 0), (DESK_U0 + SLOT + du + .3, 3.15 + dv, 0), (DESK_U0 + du, 3.15 + dv, 0)], 0.80)
        darken_poly(cv, [(1.7 + du, 0.8 + dv, 0), (2.7 + du, 0.8 + dv, 0), (2.7 + du, 1.7 + dv, 0), (1.7 + du, 1.7 + dv, 0)], 0.84, skip=desk)
    for (du, dv) in POS[LEVEL]:
        work_shadows(du, dv)
    cab_u = {1: 3.45, 2: 6.6, 3: 7.75, 4: 9.85, 5: 9.85}[LEVEL]
    darken_poly(cv, [(cab_u, 0.05, 0), (cab_u + 1.3, 0.05, 0), (cab_u + 1.3, 1.25, 0), (cab_u, 1.25, 0)], 0.82)

    # ---- walls
    wl, wl_d, wl_dd = (C['dingy_l'], C['dingy_ld'], C['conc_dd']) if LEVEL == 1 else (C['frost'], C['frost_d'], C['frost_dd'])
    wr, wr_d, wr_dd = (C['dingy_r'], C['dingy_rd'], C['conc_dd']) if LEVEL == 1 else (C['cream'], C['cream_d'], C['cream_dd'])
    if LEVEL == 5:
        wl, wl_d, wl_dd = C['wall5'], C['wall5_d'], C['wall5_dd']
        wr, wr_d, wr_dd = C['wall5'], C['wall5_d'], C['wall5_dd']
    quad(cv, [(0, 0, 0), (0, V, 0), (0, V, WALL), (0, 0, WALL)], wl)
    quad(cv, [(0, 0, 0), (0, V, 0), (0, V, 4), (0, 0, 4)], wl_d)
    cv.line(P(0, 0, 4), P(0, V, 4), wl_dd)
    for v in range(1, int(V)):
        cv.line(P(0, v, 5), P(0, v, WALL - 3), shade(wl, 0.975))
    quad(cv, [(0, 0, 0), (U, 0, 0), (U, 0, WALL), (0, 0, WALL)], wr)
    quad(cv, [(0, 0, 0), (U, 0, 0), (U, 0, 4), (0, 0, 4)], wr_d)
    cv.line(P(0, 0, 4), P(U, 0, 4), wr_dd)
    for u in range(1, int(U)):
        cv.line(P(u, 0, 5), P(u, 0, WALL - 3), shade(wr, 0.985))

    if LEVEL == 1:
        # damp stains and peeling paint
        for (u0, u1, z0, z1, f) in ((0.2, 1.0, 22, 40, 0.93), (2.6, 3.4, 30, 44, 0.92), (4.1, 4.9, 10, 22, 0.94), (3.9, 4.8, 44, WALL - 7, 0.94)):
            darken_poly(cv, [(u0, 0, z0), (u1, 0, z0), (u1, 0, z1), (u0, 0, z1)], f)
        for (v0, v1, z0, z1, f) in ((0.3, 1.0, 26, 44, 0.93), (3.2, 4.0, 6, 18, 0.94), (1.2, 2.4, 40, WALL - 7, 0.94)):
            darken_poly(cv, [(0, v0, z0), (0, v1, z0), (0, v1, z1), (0, v0, z1)], f)
        # small barred window on the left wall
        v0, v1, z0, z1 = 1.3, 2.3, 20, 33
        quad(cv, [(0, v0 - .1, z0 - 2), (0, v1 + .1, z0 - 2), (0, v1 + .1, z1 + 2), (0, v0 - .1, z1 + 2)], C['conc_dd'], C['ink'])
        quad(cv, [(0, v0, z0), (0, v1, z0), (0, v1, z1), (0, v0, z1)], hexc('#b9c6c9'), C['bar'])
        for vv in (1.55, 1.8, 2.05):
            cv.line(P(0, vv, z0), P(0, vv, z1), C['bar'])
        cv.line(P(0, v0, z0 + 4), P(0, v1, z0 + 8), C['conc_l'])   # crack
        # fuse box and a taped notice
        quad(cv, [(0, 3.1, 14), (0, 3.7, 14), (0, 3.7, 26), (0, 3.1, 26)], C['steel_d'], C['ink'])
        quad(cv, [(0, 3.2, 21), (0, 3.6, 21), (0, 3.6, 24), (0, 3.2, 24)], C['coral'])
        quad(cv, [(0, 3.2, 16), (0, 3.6, 16), (0, 3.6, 19), (0, 3.2, 19)], C['conc_l'])
        quad(cv, [(0, 2.55, 22), (0, 3.0, 22), (0, 3.0, 31), (0, 2.55, 31)], C['paper'], C['conc_dd'])
        for zz in (24, 26, 28):
            cv.line(P(0, 2.6, zz), P(0, 2.95, zz), C['conc_d'])
        # roll-up shutter is the entrance (right wall)
        quad(cv, [(2.35, 0, 0), (4.95, 0, 0), (4.95, 0, 32), (2.35, 0, 32)], C['steel'], C['ink'])
        for zz in range(2, 31, 3):
            cv.line(P(2.4, 0, zz), P(4.9, 0, zz), C['steel_d'])
        quad(cv, [(2.35, 0, 32), (4.95, 0, 32), (4.95, 0, 36), (2.35, 0, 36)], C['conc_dd'], C['ink'])
        quad(cv, [(3.4, 0, 0), (3.6, 0, 0), (3.6, 0, 3), (3.4, 0, 3)], C['rust'])
        # right wall: a faded calendar, a single hanging bulb and tangled cable
        quad(cv, [(0.7, 0, 22), (1.35, 0, 22), (1.35, 0, 32), (0.7, 0, 32)], C['paper'], C['conc_dd'])
        quad(cv, [(0.7, 0, 28), (1.35, 0, 28), (1.35, 0, 32), (0.7, 0, 32)], C['rust'])
        cv.line(P(1.7, 0, WALL - 7), P(1.7, 0, 30), C['ink'])
        bx, by = P(1.7, 0, 29)
        cv.rect(bx - 1, by - 1, 3, 3, hexc('#ffe9a0'))
        cv.line(P(0.2, 0, 4), P(0.5, 0, 9), C['ink'])
        cv.line(P(0.5, 0, 9), P(0.9, 0, 6), C['ink'])
    elif LEVEL == 2:
        left_window_l2(cv)
        door_left(cv)
        u0, u1, z0, z1 = 1.0, 2.1, 20, 33
        quad(cv, [(u0 - .08, 0, z0 - 1), (u1 + .08, 0, z0 - 1), (u1 + .08, 0, z1 + 1), (u0 - .08, 0, z1 + 1)], C['navy'], C['ink'])
        quad(cv, [(u0, 0, z0), (u1, 0, z0), (u1, 0, z1), (u0, 0, z1)], C['cream'])
        quad(cv, [(u0 + .1, 0, z0 + 2), (u0 + .55, 0, z0 + 2), (u0 + .55, 0, z0 + 8), (u0 + .1, 0, z0 + 8)], C['teal'])
        quad(cv, [(u0 + .6, 0, z0 + 2), (u1 - .1, 0, z0 + 2), (u1 - .1, 0, z0 + 6), (u0 + .6, 0, z0 + 6)], C['coral'])
        quad(cv, [(u0 + .1, 0, z0 + 9), (u1 - .1, 0, z0 + 9), (u1 - .1, 0, z0 + 11), (u0 + .1, 0, z0 + 11)], C['slate'])
        box(cv, 4.2, 5.55, 0.0, 0.32, 24, 26, C['wood'], C['wood_m'], C['wood_d'], C['wood_dd'])
        for (ua, ub, hh, col) in ((4.3, 4.52, 8, 'coral'), (4.56, 4.76, 10, 'teal'), (4.8, 5.02, 7, 'sage'),
                                  (5.06, 5.28, 9, 'slate'), (5.32, 5.5, 6, 'coral_d')):
            quad(cv, [(ua, 0.0, 26), (ub, 0.0, 26), (ub, 0.0, 26 + hh), (ua, 0.0, 26 + hh)], C[col], C['ink'])
        # a second framed print and the clock
        quad(cv, [(2.5, 0, 21), (3.4, 0, 21), (3.4, 0, 31), (2.5, 0, 31)], C['wood_d'], C['ink'])
        quad(cv, [(2.58, 0, 22), (3.32, 0, 22), (3.32, 0, 30), (2.58, 0, 30)], C['sky_l'])
        quad(cv, [(2.58, 0, 22), (3.32, 0, 22), (3.32, 0, 25), (2.58, 0, 25)], C['sage'])
        cx_, cy_ = P(6.4, 0.0, 34)
        cv.rect(cx_ - 4, cy_ - 4, 9, 9, C['ink'])
        cv.rect(cx_ - 3, cy_ - 3, 7, 7, C['cream'])
        cv.line((cx_, cy_), (cx_, cy_ - 2), C['ink'])
        cv.line((cx_, cy_), (cx_ + 2, cy_), C['ink'])
    elif LEVEL == 3:
        # glass curtain wall with a skyline (left wall)
        v0, v1, z0, z1 = 0.35, 5.3, 9, WT
        quad(cv, [(0, v0 - .12, z0 - 2), (0, v1 + .12, z0 - 2), (0, v1 + .12, z1 + 2), (0, v0 - .12, z1 + 2)], C['steel'], C['navy'])
        quad(cv, [(0, v0, z0), (0, v1, z0), (0, v1, z1), (0, v0, z1)], C['sky'], C['slate'])
        quad(cv, [(0, v0, z1 - 10), (0, v1, z1 - 10), (0, v1, z1), (0, v0, z1)], C['sky_l'])
        towers = ((0.4, 0.8, 17), (0.85, 1.35, 24), (1.4, 1.75, 13), (1.8, 2.4, 21), (2.45, 2.75, 15), (2.8, 3.3, 26), (3.35, 3.7, 17), (3.75, 4.3, 22), (4.35, 4.7, 14), (4.75, 5.25, 25))
        for (a, b, h) in towers:
            h = int(h * TK)
            quad(cv, [(0, a, z0 + 0.5), (0, b, z0 + 0.5), (0, b, z0 + h), (0, a, z0 + h)], C['city'], C['city_d'])
            for zz in range(z0 + 3, z0 + h - 1, 4):
                cv.set(*P(0, (a + b) / 2, zz), C['glass'])
        for mv in (1.5, 2.65, 3.8, 4.5):
            cv.line(P(0, mv, z0), P(0, mv, z1), C['steel'])
        cv.line(P(0, v0, 24), P(0, v1, 24), C['steel'])
        # glass door at the far end of the left wall
        door_left(cv)
        # right wall: brand panel, whiteboard chart, clock, framed certificates
        quad(cv, [(0.9, 0, 21), (3.0, 0, 21), (3.0, 0, 36), (0.9, 0, 36)], C['navy'], C['ink'])
        quad(cv, [(1.1, 0, 24), (2.8, 0, 24), (2.8, 0, 28), (1.1, 0, 28)], C['teal'])
        quad(cv, [(1.1, 0, 29), (2.2, 0, 29), (2.2, 0, 31), (1.1, 0, 31)], C['coral'])
        quad(cv, [(1.1, 0, 32), (2.5, 0, 32), (2.5, 0, 33), (1.1, 0, 33)], C['cream'])
        quad(cv, [(3.6, 0, 20), (5.7, 0, 20), (5.7, 0, 35), (3.6, 0, 35)], C['white'], C['steel_d'])
        pts = [(3.8, 0, 24), (4.3, 0, 27), (4.7, 0, 26), (5.1, 0, 31), (5.5, 0, 30)]
        for i in range(len(pts) - 1):
            cv.line(P(*pts[i]), P(*pts[i + 1]), C['coral_d'])
        for uu in (3.85, 4.35, 4.85, 5.35):
            quad(cv, [(uu, 0, 21), (uu + .2, 0, 21), (uu + .2, 0, 22 + int(uu * 2) % 6), (uu, 0, 22 + int(uu * 2) % 6)], C['teal'])
        cx_, cy_ = P(6.4, 0.0, 33)
        cv.rect(cx_ - 4, cy_ - 4, 9, 9, C['ink'])
        cv.rect(cx_ - 3, cy_ - 3, 7, 7, C['cream'])
        cv.line((cx_, cy_), (cx_, cy_ - 2), C['ink'])
        cv.line((cx_, cy_), (cx_ + 2, cy_), C['ink'])
        # a wide framed skyline print further along the wall
        quad(cv, [(7.95, 0, 20), (8.85, 0, 20), (8.85, 0, 35), (7.95, 0, 35)], C['wood_d'], C['ink'])
        quad(cv, [(8.0, 0, 21), (8.8, 0, 21), (8.8, 0, 34), (8.0, 0, 34)], C['sky_l'])
        for (ua, ub, hh) in ((8.05, 8.25, 7), (8.3, 8.5, 10), (8.55, 8.7, 6), (8.72, 8.78, 9)):
            quad(cv, [(ua, 0, 21), (ub, 0, 21), (ub, 0, 21 + hh), (ua, 0, 21 + hh)], C['city'], C['city_d'])
        for uu in (6.7, 7.2):
            quad(cv, [(uu, 0, 22), (uu + .4, 0, 22), (uu + .4, 0, 30), (uu, 0, 30)], C['paper'], C['navy'])
            quad(cv, [(uu + .08, 0, 25), (uu + .32, 0, 25), (uu + .32, 0, 28), (uu + .08, 0, 28)], C['coral'] if uu < 7 else C['teal'])
        # meeting table with four chairs, drawn into the room so it stays behind the people
        box(cv, 1.4, 3.3, 4.7, 5.7, 0, 9, C['wood'], C['wood_m'], C['wood_d'], C['wood_dd'])
        for (cu, cv_) in ((1.5, 4.2), (2.35, 4.2), (1.5, 5.8), (2.35, 5.8)):
            box(cv, cu, cu + .5, cv_, cv_ + .45, 0, 7, C['coral'], C['coral'], C['coral_d'], C['ink'])
        # water cooler beside the meeting corner
        box(cv, 0.35, 1.0, 3.0, 3.55, 0, 14, C['steel'], C['steel'], C['steel_d'], C['ink'])
        box(cv, 0.5, 0.85, 3.12, 3.42, 14, 24, C['glass_b'], C['glass_l'], C['glass_b'], C['steel_d'])

    elif LEVEL == 5:
        walls_l5(cv)
    else:
        # level 4: dusk skyline through a full-height window, navy panelled wall with gold, lounge in the back corner
        v0, v1, z0, z1 = 0.3, V - 1.1, 7, WT
        quad(cv, [(0, v0 - .12, z0 - 2), (0, v1 + .12, z0 - 2), (0, v1 + .12, z1 + 2), (0, v0 - .12, z1 + 2)], C['steel'], C['navy'])
        bands = ['#e9a56c', '#efb77f', '#c9a3a8', '#9aa6c4', '#7f93bd', '#6a82b0']
        bh = (z1 - z0) / len(bands)
        for i, col in enumerate(bands):
            quad(cv, [(0, v0, z0 + i * bh), (0, v1, z0 + i * bh), (0, v1, z0 + (i + 1) * bh + 1), (0, v0, z0 + (i + 1) * bh + 1)], hexc(col))
        a = v0 + 0.1
        heights = [15, 22, 12, 26, 18, 30, 14, 24, 17, 28, 13, 21]
        for i, h in enumerate(heights):
            h = int(h * TK)
            b = min(v1, a + 0.45)
            quad(cv, [(0, a, z0 + 0.5), (0, b, z0 + 0.5), (0, b, z0 + h), (0, a, z0 + h)], hexc('#51627f'), hexc('#44546f'))
            for zz in range(z0 + 3, z0 + h - 1, 4):
                cv.set(*P(0, (a + b) / 2, zz), hexc('#ffd98a'))
            a = b + 0.05
            if a >= v1: break
        for mv in (1.6, 2.9, 4.2, 5.5):
            if mv < v1:
                cv.line(P(0, mv, z0), P(0, mv, z1), C['steel'])
        door_left(cv)
        # right wall: navy panels, a gold company mark, shelves with books and awards
        quad(cv, [(0, 0, 0), (U, 0, 0), (U, 0, WALL), (0, 0, WALL)], hexc('#33475e'))
        quad(cv, [(0, 0, 0), (U, 0, 0), (U, 0, 4), (0, 0, 4)], hexc('#26384a'))
        for k in range(1, int(U) + 1):
            cv.line(P(k, 0, 5), P(k, 0, WALL - 3), hexc('#2b3e54'))
        quad(cv, [(1.2, 0, 22), (3.6, 0, 22), (3.6, 0, 37), (1.2, 0, 37)], hexc('#26384a'), C['ink'])
        quad(cv, [(1.5, 0, 25), (3.3, 0, 25), (3.3, 0, 34), (1.5, 0, 34)], hexc('#e0b04a'))
        quad(cv, [(1.8, 0, 27), (3.0, 0, 27), (3.0, 0, 32), (1.8, 0, 32)], hexc('#33475e'))
        quad(cv, [(2.0, 0, 28), (2.8, 0, 28), (2.8, 0, 29), (2.0, 0, 29)], hexc('#e0b04a'))
        box(cv, 4.4, 7.4, 0.0, 0.34, 24, 26, C['wood'], C['wood_m'], C['wood_d'], C['wood_dd'])
        for i, (ua, hh, col) in enumerate(((4.55, 8, 'coral'), (4.8, 10, 'teal'), (5.05, 7, 'sage'), (5.3, 9, 'slate_l'), (5.55, 6, 'coral_d'), (5.8, 9, 'teal_l'), (6.05, 7, 'cream'))):
            quad(cv, [(ua, 0.0, 26), (ua + .2, 0.0, 26), (ua + .2, 0.0, 26 + hh), (ua, 0.0, 26 + hh)], C[col], C['ink'])
        for ux in (6.6, 7.0):
            quad(cv, [(ux, 0.0, 26), (ux + .25, 0.0, 26), (ux + .25, 0.0, 33), (ux, 0.0, 33)], hexc('#e0b04a'), C['ink'])
        cx_, cy_ = P(8.1, 0.0, 34)
        cv.rect(cx_ - 4, cy_ - 4, 9, 9, C['ink'])
        cv.rect(cx_ - 3, cy_ - 3, 7, 7, C['cream'])
        cv.line((cx_, cy_), (cx_, cy_ - 2), C['ink'])
        cv.line((cx_, cy_), (cx_ + 2, cy_), C['ink'])
        # the lounge: a sofa against the right wall and a low table
        box(cv, 8.4, 10.1, 0.1, 1.0, 0, 8, C['coral'], C['coral'], C['coral_d'], C['ink'])
        box(cv, 8.4, 10.1, 0.1, 0.4, 8, 17, C['coral_d'], C['coral'], C['coral_d'], C['ink'])
        box(cv, 8.9, 9.7, 1.9, 2.5, 0, 6, C['wood'], C['wood_m'], C['wood_d'], C['wood_dd'])
    if LEVEL == 5:
        lounge_l5(cv)

    wall_band(cv, wl, wl_dd, wr, wr_dd)

    # wall rims and ends (drawn last so they sit on top)
    t = 0.28
    quad(cv, [(-t, V, 0), (0, V, 0), (0, V, WALL), (-t, V, WALL)], C['slate'], C['ink'])
    right_end_cap(cv, t)
    rim_top = C['brass_l'] if LEVEL == 5 else C['slate_l']
    quad(cv, [(0, 0, WALL), (0, V, WALL), (-t, V, WALL), (-t, -t, WALL)], rim_top, C['ink'])
    quad(cv, [(0, 0, WALL), (U, 0, WALL), (U, -t, WALL), (-t, -t, WALL)], rim_top, C['ink'])
    cv.line(P(0, 0, 0), P(0, 0, WALL), wl_dd)
    return cv


# --------------------------------------------------------------------------- cabinet + plant
LEAF = [
    ".....L..g...L.....",
    "..L..gL.gG..gL..L.",
    ".gL.gggggGg.ggG.g.",
    "gggGgggLgggGgggGgg",
    ".GgggGggggggGgggG.",
    "..GggggGgggggGggG.",
    "...GGgggggGgggGG..",
    ".....GGggGGGgGG...",
]


def cabinet():
    cv = Canvas(W, H, RES)
    if LEVEL == 1:
        # cardboard boxes, a dried-out plant in a cracked pot
        box(cv, 3.45, 4.55, 0.06, 1.0, 0, 15, C['crate'], C['crate'], C['crate_d'], C['ink'])
        quad(cv, [(3.45, 1.0, 6), (4.55, 1.0, 6), (4.55, 1.0, 7), (3.45, 1.0, 7)], C['crate_dd'])
        box(cv, 3.6, 4.35, 0.15, 0.85, 15, 22, C['crate'], C['crate'], C['crate_d'], C['ink'])
        box(cv, 4.6, 5.0, 0.2, 0.9, 0, 9, C['crate_d'], C['crate_d'], C['crate_dd'], C['ink'])
        pot_x, pot_y = P(4.82, 0.55, 9)
        cv.rect(pot_x - 3, pot_y - 3, 7, 4, C['pot_d'])
        dry = [
            "..d..d..",
            ".dD.dD.d",
            "d.dDdD.d",
            ".dDdDdD.",
            "..dDdD..",
        ]
        cv.sprite(pot_x - 4, pot_y - 8, dry, {'d': C['dry'], 'D': C['dry_d']})
        return cv
    if LEVEL == 5:
        cabinet_l5(cv)
        return cv
    shift = {2: 3.1, 3: 4.1, 4: 6.35}[LEVEL]
    u0, u1, v0, v1, h = 3.5 + shift, 4.6 + shift, 0.06, 0.92, 30
    box(cv, u0, u1, v0, v1, 0, h, C['slate_l'], C['slate'], C['slate_d'], C['ink'])
    for k in range(3):
        z0, z1 = 2 + k * 9, 9 + k * 9
        quad(cv, [(u0 + .08, v1, z0), (u1 - .08, v1, z0), (u1 - .08, v1, z1), (u0 + .08, v1, z1)], None, C['slate_d'])
        mid = (u0 + u1) / 2
        quad(cv, [(mid - .12, v1, z1 - 4), (mid + .12, v1, z1 - 4), (mid + .12, v1, z1 - 3), (mid - .12, v1, z1 - 3)], C['cream'])
    box(cv, u0 + .4, u0 + .72, 0.3, 0.66, h, h + 5, C['pot_d'], C['pot'], C['pot_d'], C['ink'])
    cx, cy = P(u0 + .56, 0.48, h + 5)
    cv.sprite(cx - 9, cy - 10, LEAF, {'L': C['leaf_l'], 'g': C['leaf'], 'G': C['leaf_d']})
    if LEVEL >= 3:
        # a big floor plant in the back corner
        box(cv, 0.35, 0.85, 0.3, 0.8, 0, 9, C['pot_d'], C['pot'], C['pot_d'], C['ink'])
        px, py = P(0.6, 0.55, 9)
        cv.sprite(px - 9, py - 11, LEAF, {'L': C['leaf_l'], 'g': C['leaf'], 'G': C['leaf_d']})
        cv.sprite(px - 9, py - 17, LEAF, {'L': C['leaf_l'], 'g': C['leaf'], 'G': C['leaf_d']})
    return cv


# --------------------------------------------------------------------------- decor (levels 2 and 3)
GOLD = {'g': hexc('#e8b83a'), 'G': hexc('#f6d46a'), 'd': hexc('#b98a1c')}
DECOR_SPOTS = {
    2: {'plant': (0.4, 3.3), 'frame': ('left', 3.0, 3.7), 'trophy': (5.2, 4.1)},
    3: {'plant': (0.5, 6.2), 'frame': ('right', 0.2, 0.8), 'trophy': (3.6, 6.2), 'sales': (8.0, 4.4)},
    4: {'plant': (0.5, 6.4), 'frame': ('right', 0.2, 0.8), 'trophy': (6.2, 6.5), 'sales': (10.0, 3.8)},
    5: {'plant': (0.5, 6.4), 'frame': ('right', 0.2, 0.8), 'trophy': (6.2, 6.5), 'sales': (10.0, 3.8)},
}


def decor(item):
    cv = Canvas(W, H, RES)
    spot = DECOR_SPOTS[LEVEL][item]
    if item == 'plant':
        u, v = spot
        box(cv, u, u + 0.5, v, v + 0.5, 0, 9, C['pot_d'], C['pot'], C['pot_d'], C['ink'])
        px, py = P(u + 0.25, v + 0.25, 9)
        cv.sprite(px - 9, py - 11, LEAF, {'L': C['leaf_l'], 'g': C['leaf'], 'G': C['leaf_d']})
    elif item == 'frame':
        side, a, b = spot
        z0, z1 = 21, 33
        if side == 'left':
            quad(cv, [(0, a - .06, z0 - 1), (0, b + .06, z0 - 1), (0, b + .06, z1 + 1), (0, a - .06, z1 + 1)], C['wood_d'], C['ink'])
            quad(cv, [(0, a, z0), (0, b, z0), (0, b, z1), (0, a, z1)], C['cream'])
            quad(cv, [(0, a + .12, z0 + 6), (0, b - .12, z0 + 6), (0, b - .12, z0 + 7), (0, a + .12, z0 + 7)], C['ink'])
            quad(cv, [(0, a + .12, z0 + 9), (0, b - .12, z0 + 9), (0, b - .12, z0 + 10), (0, a + .12, z0 + 10)], C['slate'])
            cv.set(*P(0, (a + b) / 2, z0 + 3), C['coral'])
        else:
            quad(cv, [(a - .06, 0, z0 - 1), (b + .06, 0, z0 - 1), (b + .06, 0, z1 + 1), (a - .06, 0, z1 + 1)], C['wood_d'], C['ink'])
            quad(cv, [(a, 0, z0), (b, 0, z0), (b, 0, z1), (a, 0, z1)], C['cream'])
            quad(cv, [(a + .1, 0, z0 + 6), (b - .1, 0, z0 + 6), (b - .1, 0, z0 + 7), (a + .1, 0, z0 + 7)], C['ink'])
            quad(cv, [(a + .1, 0, z0 + 9), (b - .1, 0, z0 + 9), (b - .1, 0, z0 + 10), (a + .1, 0, z0 + 10)], C['slate'])
            cv.set(*P((a + b) / 2, 0, z0 + 3), C['coral'])
    elif item == 'sales':
        # the sales corner (a shop perk): a roll-up banner behind a small counter with brochures
        u, v = spot
        quad(cv, [(u + .15, v - .05, 0), (u + .75, v - .05, 0), (u + .75, v - .05, 30), (u + .15, v - .05, 30)], C['coral'], C['ink'])
        quad(cv, [(u + .22, v - .05, 22), (u + .68, v - .05, 22), (u + .68, v - .05, 26), (u + .22, v - .05, 26)], C['cream'])
        quad(cv, [(u + .22, v - .05, 15), (u + .68, v - .05, 15), (u + .68, v - .05, 17), (u + .22, v - .05, 17)], C['cream'])
        quad(cv, [(u + .3, v - .05, 6), (u + .6, v - .05, 6), (u + .6, v - .05, 11), (u + .3, v - .05, 11)], C['navy'])
        box(cv, u, u + 0.9, v, v + 0.45, 0, 11, C['teal_l'], C['teal'], C['teal_d'], C['ink'])
        box(cv, u + .15, u + .4, v + .1, v + .3, 11, 13, C['white'], C['cream_d'], C['cream_dd'], C['ink'])
        box(cv, u + .5, u + .75, v + .1, v + .3, 11, 12, C['sage'], C['sage_d'], C['sage_d'], C['ink'])
    else:
        u, v = spot
        box(cv, u, u + 0.4, v, v + 0.4, 0, 7, C['slate_l'], C['slate'], C['slate_d'], C['ink'])
        px, py = P(u + 0.2, v + 0.2, 7)
        cup = [
            "dGggGd.",
            "dgGgggd",
            ".dgGgd.",
            "..dgd..",
            "...g...",
            "..ddd..",
        ]
        cv.sprite(px - 3, py - 6, cup, GOLD)
    return cv


def happy_hour():
    """Party decorations fitted to the payroll rooms' walls and open floor."""
    cv = Canvas(W, H, RES)
    colors = (C['coral'], GOLD['G'], C['teal_l'], hexc('#ac9bce'))

    for left_wall, end in ((True, V - .35), (False, U - .65)):
        start = .35
        flags = round((end - start) / .58)

        def hook(t, drop=0):
            along = start + (end - start) * t
            height = WALL_OLD + 2 - 22 * t * (1 - t) - drop
            return P(0, along, height) if left_wall else P(along, 0, height)

        for i in range(flags):
            a, b = i / flags, (i + 1) / flags
            fill = colors[(i + int(left_wall)) % len(colors)]
            cv.line(hook(a), hook(b), C['wood_dd'])
            cv.poly([hook(a + .08 / flags), hook(b - .14 / flags), hook((a + b) / 2, 9)], fill, shade(fill, .71))
        for t in (0, 1):
            x, y = hook(t)
            cv.rect(x - 1, y - 1, 3, 2, GOLD['d'])

    # A weighted balloon bunch near the entrance, outside the work areas.
    anchor = P(1.15, V - 1.03)
    balloons = [(-10, -27, colors[0]), (10, -27, colors[2]), (0, -36, colors[1])]
    balloon_shape = [
        '...oooo...', '..ollffo..', '.ollffffo.', 'olfffffffo', 'offffffffo',
        'offfffffso', 'offffffsso', '.offfssso.', '..osssoo..', '...ooo....', '....s.....',
    ]
    for dx, dy, fill in balloons:
        x, y = anchor[0] + dx, anchor[1] + dy
        cv.line(anchor, (x + 1, y - 14), C['slate'])
    for dx, dy, fill in balloons:
        x, y = anchor[0] + dx, anchor[1] + dy
        cv.sprite(x - 4, y - 24, balloon_shape, {'o': shade(fill, .62), 'l': C['white'], 'f': fill, 's': shade(fill, .83)})
    cv.rect(anchor[0] - 2, anchor[1] - 2, 5, 3, C['slate_d'])

    # The modern office sets the meeting table. The other rooms use a small buffet table.
    u, v, top = {2: (2.8, 4.03, 16), 3: (1.58, 4.79, 9), 4: (4.65, 6.28, 16), 5: (4.65, 6.28, 16)}[LEVEL]
    if LEVEL != 3:
        if LEVEL != 5:      # the headquarters skips the translucent shadow: every pixel of a new floor is opaque
            quad(cv, [(u, v + .07, 0), (u + 1.60, v + .07, 0), (u + 1.66, v + .83, 0), (u + .08, v + .83, 0)], hexc('#24364b', 70))
        for du, dv in ((.08, .08), (1.36, .08), (.08, .60), (1.36, .60)):
            box(cv, u + du, u + du + .10, v + dv, v + dv + .10, 1, 14, C['wood'], C['wood_d'], C['wood_dd'], C['wood_dd'])
        box(cv, u, u + 1.54, v, v + .77, 13, top, C['cream'], C['wood_m'], C['wood_d'], C['wood_dd'])
    quad(cv, [(u + .31, v, top), (u + .68, v, top), (u + .68, v + .77, top), (u + .31, v + .77, top)], C['coral'])
    cv.line(P(u + .37, v, top), P(u + .37, v + .77, top), C['white'])

    x, y = P(u + .54, v + .42, top)
    cv.poly([(x - 9, y), (x - 4, y - 5), (x + 6, y - 5), (x + 9, y - 2), (x + 4, y + 3), (x - 5, y + 3)], C['white'], C['slate_l'])
    for dx, dy in ((-5, -2), (1, -4), (2, 0)):
        cv.sprite(x + dx - 2, y + dy - 3, ['.gg..', 'gGgGd', 'dggdd', '.dd..'], GOLD)
    for du, dv in ((.91, .20), (1.16, .52), (1.40, .29)):
        x, y = P(u + du, v + dv, top)
        cv.sprite(x - 3, y - 6, ['.tttt..', '.lttt..', '..tt...', '..lt...', '.lttt..', '.sssss.', '..sss..'],
                  {'t': C['coral_d'], 'l': C['white'], 's': C['teal_d']})
    return cv


# --------------------------------------------------------------------------- founder
FOUNDER_X, FOUNDER_Y = 125, 52
SKINS = {1: '#f0b890', 2: '#d39a70', 3: '#9a6847'}
HAIR = {'m': ('#6b3f2a', '#8a5a3c'), 'f': ('#3d2a22', '#5e4234')}


def skin_pal(skin):
    base = hexc(SKINS[skin])
    r, g, bl, al = base
    cr, cg, cb, _ = C['coral']
    blush = (int(r * .8 + cr * .2), int(g * .8 + cg * .2), int(bl * .8 + cb * .2), 255)
    return {'s': base, 'd': shade(base, 0.84), 'k': blush}


HEAD_X, HEAD_Y = FOUNDER_X - 8, FOUNDER_Y + 7   # head sprite origin (16 wide)
EYE_ROW, EYE_COLS = 6, (5, 6, 9, 10)


def chair():
    cv = Canvas(W, H, RES)
    cx, top = FOUNDER_X, FOUNDER_Y
    body, rim = {1: (C['conc_dd'], C['conc_d']), 2: (C['slate'], C['slate_l']), 3: (C['coral_d'], C['coral']), 4: (C['navy'], C['slate']), 5: (C['cognac'], C['cognac_l'])}[LEVEL]
    cv.poly([(cx - 15, top + 13), (cx + 15, top + 13), (cx + 15, top + 36), (cx - 15, top + 36)], body, C['ink'])
    cv.rect(cx - 14, top + 14, 28, 2, rim)
    return cv


SHOULDER_L = (FOUNDER_X - 11, FOUNDER_Y + 27)
SHOULDER_R = (FOUNDER_X + 11, FOUNDER_Y + 27)


def torso(style):
    """Seated upper body. 'm': broad, square shoulders tapering to the waist. 'f': narrow, sloped shoulders,
    a waist and a little flare at the hips. The garment (tie or blouse) is redrawn in the game per Look."""
    cv = Canvas(W, H, RES)
    cx, top = FOUNDER_X, FOUNDER_Y
    if style == 'f':
        cv.poly([(cx - 4, top + 21), (cx + 4, top + 21), (cx + 8, top + 23), (cx + 10, top + 26), (cx + 10, top + 30), (cx + 9, top + 35),
                 (cx + 9, top + 38), (cx + 11, top + 44), (cx - 11, top + 44), (cx - 9, top + 38), (cx - 9, top + 35), (cx - 10, top + 30),
                 (cx - 10, top + 26), (cx - 8, top + 23)], C['teal'], C['ink'])
        cv.rect(cx - 9, top + 26, 2, 5, C['teal_l'])
        cv.rect(cx + 8, top + 26, 2, 5, C['teal_d'])
        # a soft fold under the chest
        cv.rect(cx - 6, top + 31, 4, 1 / RES, C['teal_d'])
        cv.rect(cx + 3, top + 31, 4, 1 / RES, C['teal_d'])
    else:
        cv.poly([(cx - 6, top + 21), (cx + 6, top + 21), (cx + 12, top + 23), (cx + 14, top + 26), (cx + 14, top + 32), (cx + 12, top + 44),
                 (cx - 12, top + 44), (cx - 14, top + 32), (cx - 14, top + 26), (cx - 12, top + 23)], C['teal'], C['ink'])
        cv.rect(cx - 13, top + 26, 3, 8, C['teal_l'])
        cv.rect(cx + 10, top + 26, 3, 15, C['teal_d'])
        # the chest line of a broad build
        cv.rect(cx - 9, top + 32, 6, 1 / RES, C['teal_d'])
        cv.rect(cx + 4, top + 32, 6, 1 / RES, C['teal_d'])
    if style == 'm':
        cv.rect(cx - 1, top + 23, 3, 13, C['coral_d'])                   # tie
        cv.rect(cx - 5, top + 21, 3, 2, C['cream'])                    # collar
        cv.rect(cx + 3, top + 21, 3, 2, C['cream'])
    else:
        cv.poly([(cx - 4, top + 21), (cx + 4, top + 21), (cx, top + 29)], C['cream'])   # open blouse
        cv.rect(cx - 1, top + 28, 3, 2, C['coral'])                    # brooch
    return cv


def _rows(spec):
    rows = []
    for left, mid, right in spec:
        assert len(left) == 3 and len(mid) == 10 and len(right) == 3, (left, mid, right)
        rows.append(left + mid + right)
    return rows


HEAD = {
    'm': _rows([
        ("...", ".oooooooo.", "..."),
        ("...", "ohhHHhhhho", "..."),
        ("..o", "hhhhhhhhhh", "o.."),
        ("..o", "hhsssssshh", "o.."),
        ("..o", "hssssssssh", "o.."),
        ("..o", "ssbbssbbss", "o.."),
        (".do", "sseesseess", "od."),
        (".do", "skssssssks", "od."),
        (".do", "ssssssssss", "od."),
        ("..o", "ssssppssss", "o.."),
        ("..o", "ssssssssss", "o.."),
        ("...", "osssssssso", "..."),
        ("...", ".oooooooo.", "..."),
        ("...", "..dddddd..", "..."),
        ("...", "..dssssd..", "..."),
    ]),
    'f': _rows([
        ("...", "oooooooooo", "..."),
        (".oh", "hhHHhhhhhh", "ho."),
        (".oh", "hhhhhhhhhh", "ho."),
        (".oh", "hhsssssshh", "ho."),
        (".oh", "hssssssssh", "ho."),
        (".oh", "ssbbssbbss", "ho."),
        (".oh", "sseesseess", "ho."),
        (".oh", "skssssssks", "ho."),
        (".oh", "ssssssssss", "ho."),
        (".oh", "ssssppssss", "ho."),
        (".oh", "ssssssssss", "ho."),
        (".oh", "osssssssso", "ho."),
        (".oh", "hooooooooh", "ho."),
        (".oh", "hhdssssdhh", "ho."),
        ("..o", "hhdssssdhh", "o.."),
        (".oh", "hh......hh", "ho."),
        ("..o", "hh......hh", "o.."),
    ]),
}


def head(style, skin):
    cv = Canvas(W, H, RES)
    pal = {'o': C['ink'], 'h': hexc(HAIR[style][0]), 'H': hexc(HAIR[style][1]), 'b': hexc(HAIR[style][0]),
           'e': C['ink'], 'p': C['coral_d']}
    pal.update(skin_pal(skin))
    pal['w'] = C['white']
    if RES == 1:
        cv.sprite(HEAD_X, HEAD_Y, HEAD[style], pal)
        return cv
    # a fine set: the head upscaled, then the face redrawn with physical pixels
    flat = Canvas(W, H)
    flat.sprite(HEAD_X, HEAD_Y, HEAD[style], pal)
    cv = flat.upscale(RES)
    cv.sprite_hi(HEAD_X + 3, HEAD_Y + 5, face_hi(RES)[0], pal)
    return cv


def face_geometry(r):
    """Where the fine face parts sit in the face area (rows 5..10, columns 3..12 of the 16x15 head) at r physical pixels
    per art pixel: eyes r x r at (x0, y0) and mirrored, brows one pixel thin two rows above them. src/recolor.tsx
    (faceGeometry) uses the same numbers for the brows of Look v2; at r = 2 they are the original 2x face."""
    width = 10 * r
    x0 = 2 * r + r // 2
    y0 = (3 * r) // 2
    return {'width': width, 'eye': r, 'x0': x0, 'y0': y0, 'brow_y': y0 - 2, 'mirror': lambda x: width - 1 - x}


def face_hi(r):
    """The face area of a fine head in physical pixels: thin brows, eyes with a highlight, blush, a nose shadow and a
    small smile, and the blink overlay (eye rows only: skin over the open eyes and a lid line). Colours are the head's
    own, so the game's recolouring (skin, hair) applies unchanged; 'w' is a highlight that is never recoloured."""
    g = face_geometry(r)
    width, e, x0, y0, m = g['width'], g['eye'], g['x0'], g['y0'], g['mirror']
    grid = [['s'] * width for _ in range(6 * r)]

    def both(x, y, ch, rows=grid):
        rows[y][x] = ch
        rows[y][m(x)] = ch
    for x in range(x0 - 1, x0 + e):
        both(x, g['brow_y'], 'b')
    for x in range(x0, x0 + e):
        for y in range(y0, y0 + e):
            both(x, y, 'e')
    for x0_ in (x0 + e - 1, m(x0)):                     # highlight on the upper right of each eye
        grid[y0][x0_ + (1 if x0_ == m(x0) else 0) - (1 if x0_ == m(x0) else 0)] = 'w'
    for x in range(r, 2 * r):
        both(x, 3 * r, 'k')                             # blush
    both(width // 2 - 1, 3 * r, 'd')                    # nose shadow
    both(width // 2 - r, 4 * r, 'p')                    # smile: two corners and a bottom row
    for x in range(width // 2 - r + 1, width // 2):
        both(x, 4 * r + 1, 'p')
    blink_rows = [['.'] * width for _ in range(e)]
    for x in range(x0, x0 + e):
        for y in range(e - 1):
            both(x, y, 's', blink_rows)
    for x in range(x0 - 1, x0 + e + 1):
        both(x, e - 1, 'd', blink_rows)
    return [''.join(row) for row in grid], [''.join(row) for row in blink_rows], y0


def blink(skin):
    """Overlay that closes the eyes."""
    cv = Canvas(W, H, RES)
    sp = skin_pal(skin)
    if RES > 1:
        _, rows, y0 = face_hi(RES)
        cv.sprite_hi(HEAD_X + 3, HEAD_Y + 5 + y0 / RES, rows, sp)
        return cv
    for col in EYE_COLS:
        cv.set(HEAD_X + col, HEAD_Y + EYE_ROW, sp['d'])
    return cv


# --------------------------------------------------------------------------- desk
def overtime_cup():
    """Takeaway coffee cup, with its bottom edge on the desktop."""
    cv = Canvas(11, 13)
    cv.sprite(0, 0, [
        '...ddddd...', '..dllllld..', '.dlcccllld.', 'ddllllllldd', '.ddddddddd.',
        '.dLrrrrRrd.', '..dLrrRrd..', '..dLwRwrd..', '..dLrrRrd..', '..dLrrRrd..',
        '...dRRrd...', '...dddddss.', '....ssssss.',
    ], {
        'd': hexc('#51312f'), 'l': hexc('#fff0cb'), 'c': hexc('#79503c'),
        'L': hexc('#fab291'), 'r': hexc('#d26655'), 'R': hexc('#a64239'),
        'w': hexc('#fff0cb'), 's': hexc('#24364b', 78),
    })
    return cv


def desk(span=1):
    """One work slot (span 1) or a shared desk for two neighbouring slots (span 2). Level 1 keeps its scarred table."""
    cv = Canvas(W, H, RES)
    u0, u1, v0, v1, h = 1.0, 3.25, 1.75, 2.75, 16
    if LEVEL == 1:
        # a scarred wooden table with a cardboard drawer and an old CRT screen
        box(cv, u0, u1, v0, v1, 0, h - 3, C['wood_d'], C['wood_d'], C['wood_dd'], C['ink'])
        box(cv, u0 - .06, u1 + .06, v0 - .06, v1 + .06, h - 3, h, C['wood_m'], C['wood_m'], C['wood_d'], C['wood_dd'])
        quad(cv, [(u0 + .3, v1, 2), (u1 - .9, v1, 2), (u1 - .9, v1, h - 6), (u0 + .3, v1, h - 6)], C['crate'], C['ink'])
        quad(cv, [(u1, v0 + .12, 2), (u1, v1 - .12, 2), (u1, v1 - .12, h - 5), (u1, v0 + .12, h - 5)], None, C['ink'])
        cv.line(P(u0 + .5, v1, 6), P(u0 + 1.0, v1, 9), C['wood_dd'])
        box(cv, 1.3, 1.9, 2.0, 2.5, h, h + 7, C['conc_l'], C['conc'], C['conc_dd'], C['ink'])
        quad(cv, [(1.38, 2.5, h + 2), (1.82, 2.5, h + 2), (1.82, 2.5, h + 6), (1.38, 2.5, h + 6)], C['mint'])
        box(cv, 2.9, 3.1, 1.95, 2.15, h, h + 4, C['paper'], C['cream_d'], C['cream_dd'], C['cream_dd'])
        return cv
    u0 = DESK_U0
    u1 = DESK_U0 + SLOT * span
    wood = LEVEL == 2
    top = (C['wood'], C['wood_m'], C['wood_d'], C['wood_dd']) if wood else (C['white'], C['cream'], C['cream_d'], C['cream_dd'])
    body = (C['slate'], C['slate'], C['slate_d']) if wood else (C['slate_d'], C['slate_d'], C['navy'])
    if LEVEL == 5:
        body = (C['walnut'], C['walnut'], C['walnut_d'])
    box(cv, u0, u1, v0, v1, 0, h - 3, *body, C['ink'])
    box(cv, u0 - .06, u1 + .06, v0 - .06, v1 + .06, h - 3, h, *top)
    for k in range(3):
        z0, z1 = 1 + k * 4, 4 + k * 4
        quad(cv, [(u1, v0 + .12, z0), (u1, v1 - .12, z0), (u1, v1 - .12, z1), (u1, v0 + .12, z1)], None, C['ink'])
        mid = (v0 + v1) / 2
        quad(cv, [(u1, mid - .1, z1 - 2), (u1, mid + .1, z1 - 2), (u1, mid + .1, z1 - 1), (u1, mid - .1, z1 - 1)], C['cream'] if wood else C['brass_l'] if LEVEL == 5 else C['teal_l'])
    for i in range(span):
        d = SLOT * i
        quad(cv, [(u0 + .4 + d, v1, 1), (u1 - .5 - SLOT * (span - 1 - i), v1, 1), (u1 - .5 - SLOT * (span - 1 - i), v1, h - 5), (u0 + .4 + d, v1, h - 5)], C['slate_d'] if wood else C['walnut_d'] if LEVEL == 5 else C['navy'], C['ink'])
        # no built-in screen: each person's computer is a separate laptop layer (Laptop_Used / Laptop_New)
        box(cv, 2.7 + d, 2.9 + d, 1.95, 2.15, h, h + 4, C['cream'], C['cream_d'], C['cream_dd'], C['cream_dd'])
    return cv


def _screen(cv, u0, u1, v, top, glow, h=16):
    """A flat panel facing the viewer: ink bezel, lit screen and a small stand."""
    quad(cv, [(u0, v, h + 1), (u1, v, h + 1), (u1, v, h + top), (u0, v, h + top)], C['navy'], C['ink'])
    quad(cv, [(u0 + .05, v, h + 2), (u1 - .05, v, h + 2), (u1 - .05, v, h + top - 1), (u0 + .05, v, h + top - 1)], glow)
    cv.line(P(u0 + .1, v, h + top - 2), P(u0 + .25, v, h + top - 3), C['white'])
    box(cv, (u0 + u1) / 2 - .06, (u0 + u1) / 2 + .06, v, v + .12, h, h + 1, C['ink'], C['navy'], C['navy'], C['ink'])


def gear_monitor():
    """Second screen bought with the equipment: stands behind-left of the laptop, clear of the typing hands."""
    cv = Canvas(W, H, RES)
    _screen(cv, 1.34, 1.84, 1.86, 9, C['sage'] if LEVEL == 2 else C['teal_l'])
    return cv


def gear_monitor_exec():
    """Second screen on the founder's executive desk, left of the big one."""
    cv = Canvas(W, H, RES)
    _screen(cv, 1.05, 1.5, 2.1, 7, C['teal_l'])
    return cv


def chair_ergo():
    """Ergonomic chair: a taller backrest with a bright lumbar band and side arms. Stays behind the person."""
    cv = chair()
    cx, top = FOUNDER_X, FOUNDER_Y
    accent = {1: C['mint'], 2: C['sage'], 3: C['cream'], 4: C['teal_l'], 5: C['brass_l']}[LEVEL]
    cv.poly([(cx - 15, top + 8), (cx + 15, top + 8), (cx + 15, top + 13), (cx - 15, top + 13)], C['slate_d'], C['ink'])
    cv.rect(cx - 13, top + 25, 26, 3, accent)
    cv.rect(cx - 18, top + 22, 3, 9, C['ink'])
    cv.rect(cx + 15, top + 22, 3, 9, C['ink'])
    return cv


# --------------------------------------------------------------------------- per-person gear (levels 2 and up)
def laptop(kind):
    """The person's own computer, in front of the seated person between the two typing hands. People sit behind the desk facing the viewer, so we see the BACK of the lid.
    'used': thick dark-grey lid with a coral sticker and scuffs. 'new': slim light-silver lid with a small logo dot and a thin glow of the screen along the top edge."""
    cv = Canvas(W, H, RES)
    h = 16
    u0, u1 = 2.42, 2.97
    if kind == 'used':
        top = 8
        box(cv, u0, u1, 1.96, 2.2, h, h + top, C['conc'], C['conc_dd'], C['ink'], C['ink'])
        quad(cv, [(u0 + .05, 2.2, h + .8), (u1 - .03, 2.2, h + .8), (u1 - .03, 2.2, h + top - .8), (u0 + .05, 2.2, h + top - .8)], C['conc_d'])
        quad(cv, [(u0 + .2, 2.2, h + 2.2), (u0 + .38, 2.2, h + 2.2), (u0 + .38, 2.2, h + 4.2), (u0 + .2, 2.2, h + 4.2)], C['coral_d'])       # sticker
        cv.line(P(u1 - .3, 2.2, h + 5.8), P(u1 - .12, 2.2, h + 3.6), C['conc'])                                                            # scuff marks
        cv.line(P(u0 + .1, 2.2, h + 1.2), P(u0 + .24, 2.2, h + .8), C['conc'])
        cv.set(*P(u0 + .03, 2.2, h + top - 1), C['conc_l'])                                                                              # worn corner
    else:
        top = 7.5
        box(cv, u0, u1, 2.03, 2.15, h, h + top, C['frost_dd'], C['frost'], C['frost_dd'], C['ink'])
        quad(cv, [(u0 + .04, 2.15, h + .8), (u1 - .03, 2.15, h + .8), (u1 - .03, 2.15, h + top - .6), (u0 + .04, 2.15, h + top - .6)], C['frost'])
        cv.line(P(u0 + .05, 2.15, h + top - .6), P(u1 - .05, 2.15, h + top - .6), C['white'])                                              # light edge
        cv.set(*P((u0 + u1) / 2 - .02, 2.15, h + 4), C['ink'])                                                                           # logo dot
        cv.line(P(u0 + .06, 2.03, h + top + .4), P(u1 - .04, 2.03, h + top + .4), C['mint'])                                              # screen glow behind the lid
        cv.line(P(u0 + .06, 2.03, h + top + .9), P(u1 - .04, 2.03, h + top + .9), C['glass_l'])
    return cv


def gear_keyboard():
    """Keyboard and mouse set in front of the laptop."""
    cv = Canvas(W, H, RES)
    h = 16
    box(cv, 2.5, 2.96, 2.3, 2.47, h, h + 1, C['white'], C['cream_d'], C['cream_dd'], C['ink'])
    for a in (2.58, 2.69, 2.8, 2.9):
        cv.set(*P(a, 2.47, h + 1), C['slate_l'])
    box(cv, 2.32, 2.44, 2.34, 2.46, h, h + 1, C['teal_l'], C['teal'], C['teal_d'], C['ink'])
    return cv


def gear_headset(exec_desk=False):
    """Headset resting on the desk: a tall light band arching over two small coral ear cups with dark rims."""
    cv = Canvas(W, H, RES)
    h = 16
    a = 3.0 if exec_desk else 2.34
    b = 2.58
    top = h + 9
    for da in (0, .5):
        box(cv, a + da, a + da + .13, b, b + .13, h, h + 3, C['coral'], C['coral'], C['coral_d'], C['ink'])
    for (p0, p1) in (((a + .06, h + 3), (a + .06, top - 2)), ((a + .06, top - 2), (a + .18, top)), ((a + .18, top), (a + .44, top)), ((a + .44, top), (a + .56, top - 2)), ((a + .56, top - 2), (a + .56, h + 3))):
        cv.line(P(p0[0], b + .06, p0[1]), P(p1[0], b + .06, p1[1]), C['ink'])
        cv.line(P(p0[0], b + .06, p0[1] + .5), P(p1[0], b + .06, p1[1] + .5), C['cream'])
    return cv


def gear_standing(exec_desk=False):
    """Standing-desk marker at the person's own front edge: a steel pad under the desktop lip with an up and a down arrow, and a light telescopic column beside it."""
    cv = Canvas(W, H, RES)
    h = 16
    c = 2.45 if exec_desk else 2.0                    # centre of the person's own slot on the front edge
    quad(cv, [(c + .22, 2.75, 1), (c + .42, 2.75, 1), (c + .42, 2.75, h - 3), (c + .22, 2.75, h - 3)], C['frost'], C['ink'])
    quad(cv, [(c + .22, 2.75, 6), (c + .42, 2.75, 6), (c + .42, 2.75, 7.5), (c + .22, 2.75, 7.5)], C['steel_d'], C['ink'])
    box(cv, c - .2, c + .16, 2.75, 2.86, h - 6, h - 2, C['steel'], C['frost'], C['steel_d'], C['ink'])
    cv.set(*P(c - .12, 2.86, h - 3), C['mint'])        # up arrow
    cv.set(*P(c - .02, 2.86, h - 3), C['mint'])
    cv.set(*P(c - .07, 2.86, h - 4), C['mint'])
    cv.set(*P(c + .08, 2.86, h - 5), C['coral'])      # down arrow
    return cv


def desk_exec():
    """The founder's own executive desk (level 3 and up): dark wood, leather inlay, a return wing and a big screen."""
    cv = Canvas(W, H, RES)
    h = 16
    u0, u1, v0, v1 = DESK_U0 - 0.3, DESK_U0 + 2.45, 1.75, 2.75
    dark, mid, light = C['wood_dd'], C['wood_d'], C['wood_m']
    box(cv, u0, u1, v0, v1, 0, h - 3, dark, dark, shade(dark, 0.8), C['ink'])
    box(cv, u0 - .06, u1 + .06, v0 - .06, v1 + .06, h - 3, h, mid, light, mid, C['ink'])
    quad(cv, [(u0 + .2, v0 + .1, h), (u1 - .2, v0 + .1, h), (u1 - .2, v1 - .12, h), (u0 + .2, v1 - .12, h)], C['navy'], C['brass_d'] if LEVEL == 5 else C['ink'])
    for k in range(3):
        z0, z1 = 1 + k * 4, 4 + k * 4
        quad(cv, [(u1, v0 + .12, z0), (u1, v1 - .12, z0), (u1, v1 - .12, z1), (u1, v0 + .12, z1)], None, C['ink'])
        mid_v = (v0 + v1) / 2
        quad(cv, [(u1, mid_v - .1, z1 - 2), (u1, mid_v + .1, z1 - 2), (u1, mid_v + .1, z1 - 1), (u1, mid_v - .1, z1 - 1)], C['glass'])
    # big monitor, pen stand and a brass name plate
    box(cv, 1.55, 2.25, 2.1, 2.5, h, h + 6, C['ink'], C['navy'], C['ink'], C['ink'])
    quad(cv, [(1.6, 2.1, h + 1), (2.2, 2.1, h + 1), (2.2, 2.1, h + 5), (1.6, 2.1, h + 5)], C['teal_l'])
    box(cv, 3.4, 3.6, 1.95, 2.15, h, h + 4, C['cream'], C['cream_d'], C['cream_dd'], C['cream_dd'])
    box(cv, 2.55, 3.05, 2.55, 2.68, h, h + 2, C['glass'], C['glass'], C['wood_m'], C['ink'])
    return cv


def desk_analyst():
    """Goksel Bey's own desk (level 4): three monitors in an arc, a lamp and stacked binders."""
    cv = Canvas(W, H, RES)
    h = 16
    u0, u1, v0, v1 = DESK_U0, DESK_U0 + SLOT, 1.75, 2.75
    box(cv, u0, u1, v0, v1, 0, h - 3, *((C['walnut'], C['walnut'], C['walnut_d']) if LEVEL == 5 else (C['slate_d'], C['slate_d'], C['navy'])), C['ink'])
    box(cv, u0 - .06, u1 + .06, v0 - .06, v1 + .06, h - 3, h, C['cream'], C['white'], C['cream_d'], C['cream_dd'])
    for k in range(3):
        z0, z1 = 1 + k * 4, 4 + k * 4
        quad(cv, [(u1, v0 + .12, z0), (u1, v1 - .12, z0), (u1, v1 - .12, z1), (u1, v0 + .12, z1)], None, C['ink'])
    for (a0, a1, hh) in ((1.35, 1.65, 5), (1.72, 2.12, 7), (2.2, 2.5, 5)):
        box(cv, a0, a1, 2.05, 2.4, h, h + hh, C['ink'], C['navy'], C['ink'], C['ink'])
        quad(cv, [(a0 + .04, 2.05, h + 1), (a1 - .04, 2.05, h + 1), (a1 - .04, 2.05, h + hh - 1), (a0 + .04, 2.05, h + hh - 1)], C['mint'])
    box(cv, 2.65, 2.9, 1.9, 2.2, h, h + 5, C['sage'], C['sage_d'], C['sage_d'], C['ink'])      # binders
    box(cv, 1.3, 1.45, 1.85, 2.0, h, h + 7, C['coral'], C['coral_d'], C['coral_d'], C['ink'])   # lamp
    return cv


def hands(skin, frame, style='m'):
    """Two typing/writing frames. Forearms run from that body's shoulders to the hands so nothing floats."""
    cv = Canvas(W, H, RES)
    sp = skin_pal(skin)
    h = 16
    inset = 3 if style == 'f' else -1          # the narrow body's sleeves start closer to the neck
    left, right = (SHOULDER_L[0] + inset, SHOULDER_L[1]), (SHOULDER_R[0] - inset, SHOULDER_R[1])
    spots = {'a': [((2.2, 1.95), (0, 0), left), ((2.95, 1.95), (0, 0), right)],
             'b': [((2.2, 1.95), (-3, -1), left), ((2.95, 1.95), (-1, 1), right)]}[frame]
    for (hu, hv), (ox, oy), (sx, sy) in spots:
        x, y = P(hu, hv, h)
        x, y = x + ox, y + oy
        # sleeve: 5 px wide band from shoulder to wrist
        cv.poly([(sx - 2, sy), (sx + 2, sy), (x + 2, y - 2), (x - 2, y - 2)], C['teal'])
        cv.line((sx - 3, sy), (x - 3, y - 2), C['teal_d'])
        cv.line((sx + 3, sy), (x + 3, y - 2), C['teal_l'] if sx < FOUNDER_X else C['teal_d'])
        cv.rect(x - 2, y - 2, 5, 2, C['teal_d'])                       # cuff
        cv.rect(x - 1, y, 3, 2, sp['s'])
        cv.rect(x - 1, y + 2, 3, 1, sp['d'])
    return cv


# --------------------------------------------------------------------------- paper stacks (1..5)
def papers(count):
    cv = Canvas(W, H, RES)
    h = 16

    def stack(u0, v0, sheets, du=.6, dv=.5):
        hh = 1 + sheets
        box(cv, u0, u0 + du, v0, v0 + dv, h, h + hh, C['white'], C['cream'], C['cream_d'], C['cream_dd'])
        for k in range(h + 2, h + hh, 2):
            cv.line(P(u0, v0 + dv, k), P(u0 + du, v0 + dv, k), C['cream_dd'])

    if LEVEL == 1:                       # the garage keeps its stack beside the old screen
        stack(2.3, 2.05, min(count, 3) + 1)
        if count >= 3:
            stack(2.05, 2.35, count - 1)
        if count >= 5:
            quad(cv, [(2.6, 2.2, h), (2.8, 2.2, h), (2.8, 2.2, h + 6), (2.6, 2.2, h + 6)], C['white'], C['cream_dd'])
        return cv
    # upper floors: the paper stays on the front edge to the person's right (screen left), clear of laptop and hands
    if count >= 5:
        quad(cv, [(1.45, 2.42, h), (1.75, 2.42, h), (1.75, 2.42, h + 6), (1.45, 2.42, h + 6)], C['white'], C['cream_dd'])
    stack(1.3, 2.44, min(count, 3), .5, .3)
    if count >= 3:
        stack(1.84, 2.46, count - 2, .45, .28)
    return cv


# --------------------------------------------------------------------------- Tekir Abi (level 2 only)
def tekir_sprite(frame):
    """Tekir Abi; on a fine set his face gets finer eyes with a highlight and grey brows."""
    cv = _tekir_flat(frame)
    x, y = tekir_origin(whole=True)
    characters.fine_eyes(cv, RES, [(x - 3, y - 46 + 6), (x + 1, y - 46 + 6)], C['skin'], hexc('#aeb2b9'))
    return cv


def tekir_origin(whole=False):
    """Feet position where he enters (near the door); the game walks him along +u. whole: in whole art pixels, as the
    1x figure is drawn (P is already whole inside smooth_hires)."""
    return P1(0.6, V - 0.55, 0) if whole else P(0.6, V - 0.55, 0)


@smooth_hires
def _tekir_flat(frame):
    """Office boy with a tea tray, about 46 px tall so he stands as tall as the seated staff suggest. Frames differ by the legs."""
    cv = Canvas(W, H, RES)
    x, y = tekir_origin()          # feet centre
    top = y - 46
    grey, grey_l = hexc('#aeb2b9'), hexc('#d2d5da')
    mous = hexc('#5b4636')
    # legs and shoes
    lx = {'a': (-5, 1), 'b': (-4, 0)}[frame]
    for off in lx:
        cv.rect(x + off, top + 32, 4, 12, C['navy'])
        cv.rect(x + off - 1, top + 44, 6, 2, C['ink'])
    # torso: white shirt, slate vest, tie
    cv.rect(x - 7, top + 14, 14, 18, C['white'])
    cv.rect(x - 7, top + 14, 14, 1, C['ink'])
    cv.rect(x - 7, top + 14, 1, 18, C['ink'])
    cv.rect(x + 6, top + 14, 1, 18, C['ink'])
    cv.rect(x - 7, top + 31, 14, 1, C['ink'])
    cv.rect(x - 5, top + 15, 10, 16, C['slate'])
    cv.line((x, top + 16), (x, top + 30), C['slate_d'])
    cv.rect(x - 1, top + 14, 3, 3, C['coral'])
    cv.rect(x, top + 17, 1, 7, C['coral_d'])
    # left arm
    cv.rect(x - 10, top + 15, 3, 13, C['white'])
    cv.rect(x - 10, top + 28, 3, 3, C['skin'])
    # right arm holds the tray out front
    cv.rect(x + 7, top + 15, 3, 7, C['white'])
    cv.rect(x + 7, top + 21, 5, 2, C['skin'])
    cv.rect(x + 6, top + 22, 17, 2, C['wood_d'])
    cv.rect(x + 6, top + 24, 17, 1, C['wood_dd'])
    for gx in (x + 9, x + 14, x + 19):
        cv.rect(gx, top + 16, 3, 6, C['coral_d'])        # tea glasses
        cv.rect(gx, top + 16, 3, 1, C['sky_l'])
    # neck and head
    cv.rect(x - 2, top + 12, 4, 3, C['skin_d'])
    cv.rect(x - 5, top, 11, 12, C['skin'])
    cv.rect(x - 5, top, 11, 1, C['ink'])
    cv.rect(x - 5, top, 1, 12, C['ink'])
    cv.rect(x + 5, top, 1, 12, C['ink'])
    cv.rect(x - 5, top + 11, 11, 1, C['ink'])
    cv.rect(x - 5, top + 1, 11, 4, grey)                 # grey hair
    cv.rect(x - 3, top + 1, 4, 1, grey_l)
    cv.rect(x - 5, top + 5, 1, 3, grey)
    cv.rect(x + 5, top + 5, 1, 3, grey)
    cv.rect(x - 3, top + 6, 2, 2, C['ink'])              # eyes
    cv.rect(x + 1, top + 6, 2, 2, C['ink'])
    cv.rect(x - 1, top + 8, 2, 1, C['skin_d'])           # nose
    cv.rect(x - 3, top + 9, 7, 1, mous)
    return cv


def intern(frame):
    """The student intern, with finer eyes on a fine set."""
    cv = _intern_flat(frame)
    x, y = tekir_origin(whole=True)
    characters.fine_eyes(cv, RES, [(x - 2, y - 36 + 5), (x + 1, y - 36 + 5)], C['skin'], hexc('#5b3a29'))
    return cv


@smooth_hires
def _intern_flat(frame):
    """The student intern: shorter and younger than the staff (36 px), hoodie, backpack and a notebook. Frames differ by the legs."""
    cv = Canvas(W, H, RES)
    x, y = tekir_origin()          # feet centre, same reference point as Tekir Abi
    top = y - 36
    hair = hexc('#5b3a29')
    lx = {'a': (-3, 1), 'b': (-2, 0)}[frame]
    for off in lx:
        cv.rect(x + off, top + 26, 3, 8, C['slate_d'])             # jeans
        cv.rect(x + off - 1, top + 34, 5, 2, C['cream'])           # white trainers
        cv.rect(x + off - 1, top + 35, 5, 1, C['ink'])
    # backpack behind the shoulders
    cv.rect(x - 8, top + 14, 4, 11, C['navy'])
    cv.rect(x - 8, top + 14, 4, 1, C['ink'])
    cv.rect(x - 8, top + 24, 4, 1, C['ink'])
    cv.rect(x - 7, top + 18, 2, 2, C['coral'])
    # hoodie
    cv.rect(x - 5, top + 12, 11, 14, C['coral'])
    cv.rect(x - 5, top + 12, 11, 1, C['ink'])
    cv.rect(x - 5, top + 25, 11, 1, C['ink'])
    cv.rect(x - 5, top + 12, 1, 14, C['ink'])
    cv.rect(x + 5, top + 12, 1, 14, C['ink'])
    cv.rect(x - 1, top + 17, 3, 5, C['coral_d'])                   # pocket
    cv.rect(x - 3, top + 12, 2, 4, C['coral_d'])                   # hood strings
    cv.rect(x + 2, top + 12, 2, 4, C['coral_d'])
    # right arm hugs a notebook
    cv.rect(x + 5, top + 14, 3, 7, C['coral_d'])
    cv.rect(x + 6, top + 16, 5, 6, C['cream'])
    cv.rect(x + 6, top + 16, 5, 1, C['ink'])
    cv.rect(x + 6, top + 21, 5, 1, C['ink'])
    cv.rect(x + 10, top + 16, 1, 6, C['ink'])
    cv.rect(x + 7, top + 18, 3, 1, C['slate_l'])
    # left arm
    cv.rect(x - 8, top + 16, 3, 8, C['coral_d'])
    cv.rect(x - 8, top + 24, 3, 2, C['skin'])
    # head: round, young
    cv.rect(x - 4, top, 9, 10, C['skin'])
    cv.rect(x - 4, top, 9, 1, C['ink'])
    cv.rect(x - 4, top, 1, 10, C['ink'])
    cv.rect(x + 4, top, 1, 10, C['ink'])
    cv.rect(x - 4, top + 9, 9, 1, C['ink'])
    cv.rect(x - 4, top + 1, 9, 3, hair)
    cv.rect(x - 4, top + 3, 2, 2, hair)
    cv.rect(x - 2, top + 5, 2, 2, C['ink'])
    cv.rect(x + 1, top + 5, 2, 2, C['ink'])
    cv.rect(x - 1, top + 8, 3, 1, C['coral_d'])                    # smile
    return cv


# --------------------------------------------------------------------------- named characters
# Where each named character stands, as floor tiles (u, v) of that level's scene; the feet centre is P(u, v).
# Tekir Abi keeps the door spot (tekir_origin) on every floor. Koksal Bey sits at the layout's (0, 3) seat on levels 4 and up.
STATIONS = {
    2: {'Nermin': (7.1, 3.3)},
    3: {'Nermin': (8.2, 6.2), 'Cem': (8.4, 3.6), 'Elif': (1.0, 4.4)},
    4: {'Nermin': (4.85, 6.15), 'Cem': (9.7, 2.7), 'Elif': (2.05, 5.95), 'Derya': (8.05, 6.35)},
    5: {'Nermin': (4.85, 6.15), 'Cem': (9.7, 2.7), 'Elif': (2.05, 5.95), 'Derya': (8.05, 6.35)},
}
KOKSAL_SEAT = (0, 3.0)      # POS[4][1]: the front-left seat of the top floors, at an Analyst desk


def _on_canvas(draw):
    """Draw a 1x character onto a fresh canvas of the level and upscale it to the set being drawn."""
    cv = Canvas(W, H)
    draw(cv)
    return cv.upscale(RES)


def station_feet(name):
    return P1(*STATIONS[LEVEL][name], 0)


def koksal_anchor():
    du, dv = KOKSAL_SEAT
    return FOUNDER_X + int(round(20 * (du - dv))), FOUNDER_Y + int(round(10 * (du + dv)))


def koksal_layers(frame):
    """Body (drawn under the desk) and hands (drawn over it) of the seated senior expert."""
    fx, fy = koksal_anchor()
    du, dv = KOKSAL_SEAT
    ox, oy = int(round(20 * (du - dv))), int(round(10 * (du + dv)))
    pts = []
    for hu, hv in ((2.2, 1.95), (2.95, 1.95)):
        x, y = P1(hu, hv, 16)
        pts.append((x + ox, y + oy))
    body = _on_canvas(lambda cv: characters.koksal_body(cv, fx, fy, frame))
    hands = _on_canvas(lambda cv: characters.koksal_hands(cv, fx, fy, pts, frame))
    return body, hands


def add_named(emit, prefix):
    """Tekir Abi (levels 2 and up) and the named staff that appear on the current level."""
    meta = META.setdefault(prefix, {}) if RES == 1 else {}
    tx, ty = tekir_origin(whole=True)
    meta['Tekir'] = {'feet': [tx, ty], 'walks': True, 'layers': ['Tekir_a', 'Tekir_b']}
    for frame in ('a', 'b'):
        emit(f'PT_PIX_{prefix}Tekir_{frame}_v001.png', tekir_sprite(frame))
    if LEVEL >= 4:
        kx, ky = koksal_anchor()
        meta['Koksal'] = {'seat': list(KOKSAL_SEAT), 'anchor': [kx, ky], 'layers': ['Koksal_a', 'Koksal_b', 'Koksal_Hands_a', 'Koksal_Hands_b'],
                          'order': 'chair, Koksal body, Desk_Analyst, Koksal_Hands, laptop and papers'}
        for frame in ('a', 'b'):
            body, hands = koksal_layers(frame)
            emit(f'PT_PIX_{prefix}Koksal_{frame}_v001.png', body)
            emit(f'PT_PIX_{prefix}Koksal_Hands_{frame}_v001.png', hands)
    for name in STATIONS[LEVEL]:
        fx, fy = station_feet(name)
        meta[name] = {'tile': list(STATIONS[LEVEL][name]), 'feet': [fx, fy], 'layers': [f'{name}_a', f'{name}_b']}
        for frame in ('a', 'b'):
            cv = _on_canvas(lambda cv, n=name, f=frame: characters.STANDING[n](cv, fx, fy, f))
            characters.fine_face(cv, RES, name, fx, fy, frame)
            emit(f'PT_PIX_{prefix}{name}_{frame}_v001.png', cv)


BUST_NAMES = ('Tekir', 'Koksal', 'Nermin', 'Cem', 'Elif', 'Derya')
ANIMATED = ('Tekir', 'Intern', 'Nermin', 'Cem', 'Elif', 'Derya', 'Koksal', 'Koksal_Hands')
META = {}          # prefix -> character -> where it was drawn (art pixels), filled while the floors are built
CANVAS_OF = {'': (240, 160 + GROW), 'S2_': (290, 188 + GROW), 'S3_': (346, 220 + GROW), 'S4_': (390, 238 + GROW), 'S5_': (390, 238 + GROW), 'S6_': (390, 238 + GROW), 'S7_': (390, 238 + GROW)}


def crop_layer(cv):
    """(pixels, box): the layer cropped to its opaque bounds rounded out to whole art pixels. pixels is a res-1 canvas of
    physical pixels; box is (x0, y0, x1, y1) in art pixels (x1, y1 exclusive)."""
    r = cv.res
    b = cv.bounds() or (0, 0, 1, 1)
    box = (b[0] // r, b[1] // r, -(-b[2] // r), -(-b[3] // r))
    return cv.crop(box[0] * r, box[1] * r, (box[2] - box[0]) * r, (box[3] - box[1]) * r), box


def pad_to(layer, box, r):
    """The cropped pixels of a layer moved onto a larger art-pixel box (the union of every resolution's box)."""
    pixels, own = layer
    return pixels.crop((box[0] - own[0]) * r, (box[1] - own[1]) * r, (box[2] - box[0]) * r, (box[3] - box[1]) * r)


def union(boxes):
    return (min(b[0] for b in boxes), min(b[1] for b in boxes), max(b[2] for b in boxes), max(b[3] for b in boxes))


def build(prefix, emit):
    """Every layer of the current level (use_scene) at the current resolution, handed to emit(name, canvas)."""
    emit(f'PT_PIX_{prefix}Room_v001.png' if prefix else 'PT_PIX_Room_S1_v001.png', room())
    emit(f'PT_PIX_{prefix}Cabinet_Plant_v001.png', cabinet())
    emit(f'PT_PIX_{prefix}Chair_v001.png', chair())
    emit(f'PT_PIX_{prefix}Desk_Basic_v001.png', desk())
    if LEVEL >= 2:
        emit(f'PT_PIX_{prefix}Desk_Wide_v001.png', desk(2))
        emit(f'PT_PIX_{prefix}Gear_Monitor_v001.png', gear_monitor())
        emit(f'PT_PIX_{prefix}Chair_Ergo_v001.png', chair_ergo())
        emit(f'PT_PIX_{prefix}Laptop_Used_v001.png', laptop('used'))
        emit(f'PT_PIX_{prefix}Laptop_New_v001.png', laptop('new'))
        emit(f'PT_PIX_{prefix}Gear_Keyboard_v001.png', gear_keyboard())
        emit(f'PT_PIX_{prefix}Gear_Headset_v001.png', gear_headset())
        emit(f'PT_PIX_{prefix}Gear_Standing_v001.png', gear_standing())
    if LEVEL >= 3:
        emit(f'PT_PIX_{prefix}Gear_MonitorExec_v001.png', gear_monitor_exec())
        emit(f'PT_PIX_{prefix}Desk_Exec_v001.png', desk_exec())
        emit(f'PT_PIX_{prefix}Gear_HeadsetExec_v001.png', gear_headset(True))
        emit(f'PT_PIX_{prefix}Gear_StandingExec_v001.png', gear_standing(True))
    if LEVEL >= 4:
        emit(f'PT_PIX_{prefix}Desk_Analyst_v001.png', desk_analyst())
    if LEVEL >= 3:
        emit(f'PT_PIX_{prefix}Intern_a_v001.png', intern('a'))
        emit(f'PT_PIX_{prefix}Intern_b_v001.png', intern('b'))
    for style in ('m', 'f'):
        emit(f'PT_PIX_{prefix}Torso_{style}_v001.png', torso(style))
        for skin in SKINS:
            emit(f'PT_PIX_{prefix}Head_{style}{skin}_v001.png', head(style, skin))
    for skin in SKINS:
        emit(f'PT_PIX_{prefix}Blink_{skin}_v001.png', blink(skin))
        for frame in ('a', 'b'):
            emit(f'PT_PIX_{prefix}Hands_{skin}{frame}_v001.png', hands(skin, frame))
            emit(f'PT_PIX_{prefix}Hands_f{skin}{frame}_v001.png', hands(skin, frame, 'f'))
    for i in range(1, 6):
        emit(f'PT_PIX_{prefix}PaperStack_{i}_v001.png', papers(i))
    if LEVEL >= 2:
        for item in ('plant', 'frame', 'trophy'):
            emit(f'PT_PIX_{prefix}Decor_{item}_v001.png', decor(item))
        emit(f'PT_PIX_{prefix}Decor_HappyHour_v001.png', happy_hour())
    if LEVEL >= 3:
        emit(f'PT_PIX_{prefix}Decor_sales_v001.png', decor('sales'))
    if LEVEL >= 2:
        add_named(emit, prefix)


# The software office (S5_) and the branch (S6_) reuse the top floor's furniture; only the room is recoloured.
TEAM_SKIP = ('Tekir', 'Intern', 'Decor', 'Nermin', 'Cem_', 'Elif', 'Derya', 'Koksal')
TEAM_ROOM = {
    'S5_': lambda r, g, b: (int(r * .42 + 8), int(g * .46 + 14), int(b * .62 + 36)),             # dark, screen-lit
    'S6_': lambda r, g, b: (min(255, int(r * 1.04 + 22)), min(255, int(g * .98 + 10)), int(b * .8)),  # warm, sandy
}


def team_office(top, prefix):
    """The S4_ layers of one resolution renamed to prefix, with the room recoloured."""
    out = {}
    for name, (pixels, box) in top.items():
        if any(key in name for key in TEAM_SKIP):
            continue
        new = name.replace('PT_PIX_S4_', f'PT_PIX_{prefix}')
        if new.endswith('_Room_v001.png'):
            pixels = copy.deepcopy(pixels)
            tone = TEAM_ROOM[prefix]
            for row in pixels.px:
                for x, (r, g, b, al) in enumerate(row):
                    if al:
                        row[x] = tone(r, g, b) + (al,)
        out[new] = (pixels, box)
    return out


def keep_palette(fine, base):
    """A room drawn finer can hit a pixel two shadows share that the 1x room has not (one 3x pixel pair on S7 did, an 81st
    colour). Such a colour is replaced by the nearest colour of the 1x room, so every set keeps the room's palette."""
    palette = {p for row in base.px for p in row if p[3]}
    swap = {}
    for row in fine.px:
        for x, p in enumerate(row):
            if p[3] and p not in palette:
                if p not in swap:
                    swap[p] = min(palette, key=lambda q: sum((a - b) ** 2 for a, b in zip(p[:3], q[:3])))
                row[x] = swap[p]


def draw_floor(level, prefix, r):
    """{file name: (pixels, box)} of one floor at resolution r (floor 4 also yields the software office and the branch)."""
    use_scene(level, r)
    layers = {}
    build(prefix, lambda name, cv: layers.__setitem__(name, crop_layer(cv)))
    if level == 4:
        top = dict(layers)
        for team in ('S5_', 'S6_'):
            layers.update(team_office(top, team))
    return layers


def make_strips(sets, boxes):
    """One horizontal strip per animated character and floor: its frames (_a, _b) side by side, cropped to the union of
    their boxes. Returns {strip name: ({r: canvas}, metadata in art pixels)}."""
    plan = {}
    for name in sorted(boxes):
        for base in ANIMATED:
            tail = f'{base}_a_v001.png'
            other = name.replace('_a_v001', '_b_v001')
            if not name.endswith('_' + tail) or other not in boxes:
                continue
            frames = [name, other]
            box = union([boxes[f] for f in frames])
            w, h = box[2] - box[0], box[3] - box[1]
            images = {}
            for r, layers in sets.items():
                strip = Canvas(w * r * len(frames), h * r)
                for i, f in enumerate(frames):
                    pixels = pad_to(layers[f], box, r)
                    for y in range(h * r):
                        strip.px[y][i * w * r:(i + 1) * w * r] = pixels.px[y]
                images[r] = strip
            plan[f'{name[:-len(tail) - 1]}_{base}_strip_v001.png'] = (images, {
                'frames': frames, 'frameCount': len(frames), 'frameWidth': w, 'frameHeight': h,
                'offset': {'x': box[0], 'y': box[1]}, 'loop': 'steps(%d)' % len(frames)})
    return plan


def write_manifest(out, rects, strip_plan):
    """manifest.json: where every layer sits on its floor canvas (art pixels, the same at every resolution), the folder
    of each resolution, strip frame data, where the named characters stand and every 1x file with its size."""
    import json
    sys.path.insert(0, os.path.dirname(__file__))
    from check_assets import png_size
    files = sorted(f for f in os.listdir(out) if f.startswith('PT_PIX_') and f.endswith('.png'))
    assets = []
    for f in files:
        w, h = png_size(os.path.join(out, f))
        assets.append({'filename': f, 'dimensions': {'width': w, 'height': h}, 'version': 'v001'})
    manifest = {
        'source': {
            'method': 'Procedurally drawn pixel art (tools/pixel/generate_assets.py), original work, no external assets',
            'date': '2026-12-07',
            'style': '2:1 isometric pixel art, 64 px walls; every floor layer is cropped to its opaque bounds and placed by its rect on the floor canvas '
                     '(S1_ first floor, S2_..S4_ floors, S5_ software team, S6_ branch, S7_ headquarters); busts 40x48',
        },
        'resolutions': list(RESOLUTIONS),
        'sets': {(prefix or 'S1_'): list(SETS[level]) for level, prefix in FLOORS} | {'S5_': list(SETS[4]), 'S6_': list(SETS[4])},
        'folders': {str(r): (FOLDER[r] + '/' if FOLDER[r] else '') for r in RESOLUTIONS},
        'canvases': {(k or 'S1_'): {'width': v[0], 'height': v[1]} for k, v in CANVAS_OF.items()},
        'characters': META,
        'layers': {name: {'x': b[0], 'y': b[1], 'w': b[2] - b[0], 'h': b[3] - b[1]} for name, b in sorted(rects.items())},
        'strips': {f: dict(meta, filename=f) for f, (_, meta) in sorted(strip_plan.items())},
        'assets': assets,
    }
    with open(os.path.join(out, 'manifest.json'), 'w') as fh:
        json.dump(manifest, fh, indent=2)
        fh.write('\n')


def write_rects_ts(path, rects):
    """src/art/artRects.ts: the layer rects the game needs to place cropped layers, keyed by file stem."""
    lines = [
        '// Generated by tools/pixel/generate_assets.py from the art it draws. Do not edit by hand.',
        '// Where each art layer sits on its floor canvas, in art pixels: [x, y, width, height]. The same at every resolution.',
        'export const ART_RECTS: Readonly<Record<string, readonly [number, number, number, number]>> = {',
    ]
    for name, b in sorted(rects.items()):
        lines.append(f"  '{name[len('PT_PIX_'):-len('_v001.png')]}': [{b[0]}, {b[1]}, {b[2] - b[0]}, {b[3] - b[1]}],")
    lines.append('}')
    with open(path, 'w') as fh:
        fh.write('\n'.join(lines) + '\n')


FLOORS = ((1, ''), (2, 'S2_'), (3, 'S3_'), (4, 'S4_'), (5, 'S7_'))


def main():
    flags = [a for a in sys.argv[1:] if a.startswith('--')]
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    repo = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
    out = args[0] if args else os.path.join(repo, 'public', 'assets')
    strips = '--no-strips' not in flags
    for r in RESOLUTIONS:
        os.makedirs(os.path.join(out, FOLDER[r]), exist_ok=True)

    def save(name, r, cv):
        cv.save(os.path.join(out, FOLDER[r], name))

    preview_res = int(os.environ.get('PREVIEW_RES', '3'))
    previews = {}
    rects, strip_plan = {}, {}
    for level, prefix in FLOORS:
        sets = {r: draw_floor(level, prefix, r) for r in SETS[level]}
        boxes = {name: union([sets[r][name][1] for r in SETS[level]]) for name in sets[1]}
        for name in sets[1]:
            if '_Room_' in name:
                for r in SETS[level][1:]:
                    keep_palette(sets[r][name][0], sets[1][name][0])
        for r, layers in sets.items():
            assert set(layers) == set(boxes), f'level {level} at {r}x draws other layers than at 1x'
            for name, layer in layers.items():
                save(name, r, pad_to(layer, boxes[name], r))
        rects.update(boxes)
        plan = make_strips(sets, boxes)
        if strips:
            for name, (images, _) in plan.items():
                for r, cv in images.items():
                    save(name, r, cv)
            strip_plan.update(plan)
        if os.environ.get('PREVIEW') and preview_res in sets:
            previews[level] = ({name: (pad_to(layer, boxes[name], preview_res), boxes[name]) for name, layer in sets[preview_res].items()}, prefix)
    # sprites on a canvas of their own (busts, the coffee cup): drawn at 1x and upscaled, never cropped. They go with the
    # first floor's sets, like the portrait layers (Torso_*, Head_*) the cards draw beside them.
    own = {f'PT_PIX_Bust_{n}_v001.png': characters.bust(n) for n in BUST_NAMES}
    own['PT_PIX_OvertimeCup_v001.png'] = overtime_cup()
    for name, cv in own.items():
        for r in SETS[1]:
            save(name, r, cv.upscale(r))
        rects[name] = (0, 0, cv.w, cv.h)
    write_manifest(out, rects, strip_plan)
    if not args:
        write_rects_ts(os.path.join(repo, 'src', 'art', 'artRects.ts'), rects)
    store_dir = next((f.split('=', 1)[1] for f in flags if f.startswith('--store=')), None)
    if store_dir is None and not args and '--no-store' not in flags:
        store_dir = os.path.join(repo, 'public', 'icons')
    if store_dir:
        import store_art
        store_art.write_all(store_dir)
    if os.environ.get('PREVIEW'):
        write_previews(os.environ['PREVIEW'], previews, preview_res)


def write_previews(path, previews, r):
    """Stack the layers the way OfficeScene does, back to front, for a quick look at every floor (zoom: PREVIEW_SCALE)."""
    V_OF = {1: 4.0, 2: 5.0, 3: 7.0, 4: 7.2, 5: 7.2}
    zoom = int(os.environ.get('PREVIEW_SCALE', '1'))

    def blit(comp, layers, name, dx=0, dy=0):
        pixels, box = layers[name]
        ox, oy = box[0] * r + dx, box[1] * r + dy
        for y, row in enumerate(pixels.px):
            if 0 <= y + oy < comp.h:
                for x, px in enumerate(row):
                    if px[3] and 0 <= x + ox < comp.w:
                        comp.px[y + oy][x + ox] = px

    def compose(level, seats, named=(), koksal=False, tekir=True, intern=False, decor=(), out=None, frame='a'):
        layers, prefix = previews[level]
        use_scene(level, r)
        room_name = 'PT_PIX_Room_S1_v001.png' if level == 1 else f'PT_PIX_{prefix}Room_v001.png'
        comp = Canvas(W * r, H * r)
        blit(comp, layers, room_name)
        blit(comp, layers, f'PT_PIX_{prefix}Cabinet_Plant_v001.png')
        for item in decor:
            blit(comp, layers, f'PT_PIX_{prefix}Decor_{item}_v001.png')
        items = []
        for (i, style, skin, kind) in seats:
            du, dv = POS[level][i]
            items.append((du + dv + 3.7, 'seat', (i, style, skin, kind)))
        if koksal:
            items.append((KOKSAL_SEAT[0] + KOKSAL_SEAT[1] + 3.7, 'koksal', None))
        for name in named:
            u, v = STATIONS[level][name]
            items.append((u + v, 'named', name))
        if tekir:
            items.append((0.6 + (V_OF[level] - 0.55), 'tekir', None))
        if intern:
            items.append((8.0, 'intern', None))
        items.sort(key=lambda t: t[0])
        for _, kind_, data in items:
            if kind_ == 'seat':
                i, style, skin, dkind = data
                du, dv = POS[level][i]
                dx, dy = r * int(round(20 * (du - dv))), r * int(round(10 * (du + dv)))
                for part in ('Chair', f'Torso_{style}', f'Head_{style}{skin}'):
                    blit(comp, layers, f'PT_PIX_{prefix}{part}_v001.png', dx, dy)
                if dkind:
                    blit(comp, layers, f'PT_PIX_{prefix}Desk_{dkind}_v001.png', dx, dy)
                    if level >= 2:
                        blit(comp, layers, f'PT_PIX_{prefix}Laptop_New_v001.png', dx, dy)
                    hand = f'Hands_{skin}{frame}' if style == 'm' else f'Hands_f{skin}{frame}'
                    blit(comp, layers, f'PT_PIX_{prefix}{hand}_v001.png', dx, dy)
                    blit(comp, layers, f'PT_PIX_{prefix}PaperStack_3_v001.png', dx, dy)
            elif kind_ == 'koksal':
                dx, dy = r * int(round(20 * (KOKSAL_SEAT[0] - KOKSAL_SEAT[1]))), r * int(round(10 * (KOKSAL_SEAT[0] + KOKSAL_SEAT[1])))
                blit(comp, layers, f'PT_PIX_{prefix}Chair_v001.png', dx, dy)
                blit(comp, layers, f'PT_PIX_{prefix}Koksal_{frame}_v001.png')
                blit(comp, layers, f'PT_PIX_{prefix}Desk_Analyst_v001.png', dx, dy)
                blit(comp, layers, f'PT_PIX_{prefix}Koksal_Hands_{frame}_v001.png')
                blit(comp, layers, f'PT_PIX_{prefix}PaperStack_2_v001.png', dx, dy)
            elif kind_ == 'named':
                blit(comp, layers, f'PT_PIX_{prefix}{data}_{frame}_v001.png')
            elif kind_ == 'tekir':
                blit(comp, layers, f'PT_PIX_{prefix}Tekir_{frame}_v001.png')
            else:
                iu, iv = 4.0 - 0.6, 4.0 - (V_OF[level] - 0.55)
                blit(comp, layers, f'PT_PIX_{prefix}Intern_{frame}_v001.png', r * int(round(20 * (iu - iv))), r * int(round(10 * (iu + iv))))
        comp.save(out, zoom)

    base = path.replace('.png', '')
    crew45 = [(0, 'f', 2, 'Exec'), (2, 'm', 2, 'Wide'), (3, 'f', 1, None), (4, 'm', 1, 'Wide'), (5, 'f', 3, None), (6, 'm', 2, 'Wide'), (7, 'f', 1, None)]
    if 1 in previews:
        compose(1, [(0, 'm', 1, 'Basic')], out=path, tekir=False)
    if 2 in previews:
        compose(2, [(0, 'f', 2, 'Basic'), (1, 'm', 3, 'Wide'), (2, 'f', 1, None)], named=('Nermin',), out=f'{base}_s2.png')
    if 3 in previews:
        compose(3, [(0, 'f', 2, 'Exec'), (1, 'm', 3, 'Wide'), (2, 'f', 1, None), (3, 'm', 2, 'Wide'), (4, 'f', 3, None)], named=('Nermin', 'Cem', 'Elif'), intern=True, out=f'{base}_s3.png')
    if 4 in previews:
        compose(4, crew45, named=('Nermin', 'Cem', 'Elif', 'Derya'), koksal=True, intern=True, decor=('plant', 'trophy'), out=f'{base}_s4.png')
    if 5 in previews:
        compose(5, crew45, named=('Nermin', 'Cem', 'Elif', 'Derya'), koksal=True, intern=True, decor=('plant', 'trophy'), out=f'{base}_s7.png')


if __name__ == '__main__':
    main()
