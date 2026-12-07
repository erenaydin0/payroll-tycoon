#!/usr/bin/env python3
"""Store art for Payroll Tycoon: the app icon, the Android adaptive icon layers and the splash image.

Run:  python3 tools/pixel/store_art.py [output folder]     (default: public/icons)
generate_assets.py calls write_all() as well when it regenerates the repository's own folders.

Everything is pixel art on a small master grid that is only ever enlarged by a whole number, so every art pixel stays a
sharp square at any size: the app icon is a 64x64 master (x16 = 1024), the adaptive foreground and background are 128x128
masters (x8), and the splash is a logo drawn in units that are enlarged x24 and centred on a flat navy 2732x2732 canvas.
No anti-aliasing, alpha is 0 or 255 only.
"""
import os
import struct
import sys
import zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pixlib import Canvas, hexc  # noqa: E402

INK = hexc('#1a2838')
NAVY = hexc('#24364b')
NAVY_L = hexc('#2d445c')
NAVY_D = hexc('#1f2f42')
TEAL = hexc('#5e9fa8')
CREAM = hexc('#f3eee5')
CREAM_D = hexc('#d9cfbd')
SLATE_L = hexc('#8a97a6')
SAGE = hexc('#b7c77b')
GOLD = hexc('#e8b83a')
GOLD_L = hexc('#f6d46a')
GOLD_D = hexc('#b98a1c')
LIRA = hexc('#7a5410')
WIN = hexc('#e0b04a')

# The lira sign: a stem with a foot and two slanted strokes through it. (x, y) pixels of a 7 x 10 glyph.
LIRA_PIXELS = ([(x, y) for x in (2, 3) for y in range(10)] + [(x, 9) for x in range(2, 7)]
               + [(0, 5), (1, 5), (2, 4), (3, 4), (4, 3), (5, 3), (6, 2)]
               + [(0, 7), (1, 7), (2, 6), (3, 6), (4, 5), (5, 5), (6, 4)])

FONT = {
    'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    'N': ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
}


def motif():
    """The logo mark on a 26 x 26 grid: a payslip with a gold lira coin laid over its lower right corner."""
    cv = Canvas(26, 26)
    cv.rect(1, 1, 16, 22, INK)                       # payslip sheet
    cv.rect(2, 2, 14, 20, CREAM)
    cv.rect(15, 2, 1, 20, CREAM_D)
    cv.rect(2, 21, 14, 1, CREAM_D)
    cv.rect(2, 2, 14, 4, TEAL)                       # header band with a logo block
    cv.rect(3, 3, 3, 2, CREAM)
    cv.rect(7, 3, 6, 1, CREAM)
    for y, w in ((8, 12), (10, 12), (12, 9)):        # text lines
        cv.rect(3, y, w, 1, SLATE_L)
    cv.rect(3, 15, 12, 3, SAGE)                      # the net pay strip
    cv.rect(3, 15, 12, 1, hexc('#8aa05a'))
    cv.rect(3, 19, 7, 1, SLATE_L)
    cx = cy = 17.5                                   # the coin
    for y in range(26):
        for x in range(26):
            d = (x + .5 - cx) ** 2 + (y + .5 - cy) ** 2
            if d <= 8.6 ** 2:
                col = INK
                if d <= 7.6 ** 2:
                    col = GOLD
                    if d > 5.6 ** 2:
                        col = GOLD_L if x + y < 31 else GOLD_D if x + y > 38 else GOLD
                cv.set(x, y, col)
    for (x, y) in LIRA_PIXELS:
        cv.set(14 + x, 13 + y, LIRA)
    return cv


def background(n):
    """Navy with a soft diagonal light from the top left and a low skyline of lit windows along the bottom.
    n is the grid size, a multiple of 64; everything is drawn on the 64 grid and enlarged by n // 64."""
    k = n // 64
    cv = Canvas(n, n)
    for y in range(n):
        for x in range(n):
            t = (x + y) / k
            cv.set(x, y, NAVY_L if t < 30 else NAVY_D if t > 100 else NAVY)
    towers = ((2, 8, 11), (11, 7, 15), (19, 9, 9), (28, 8, 13), (37, 10, 17), (47, 8, 10), (55, 9, 14))
    for (x0, w, h) in towers:
        cv.rect(x0 * k, (64 - h) * k, w * k, h * k, INK)
        for wy in range(64 - h + 2, 63, 3):
            for wx in range(x0 + 2, x0 + w - 1, 3):
                if (wx + wy) % 4 != 1:
                    cv.rect(wx * k, wy * k, k, k, WIN)
    return cv


def place(dst, src, ox, oy, k):
    """Paste src enlarged k times at (ox, oy), opaque pixels only."""
    for y in range(src.h):
        for x in range(src.w):
            px = src.px[y][x]
            if px[3]:
                dst.rect(ox + x * k, oy + y * k, k, k, px)


def app_icon():
    cv = background(64)
    place(cv, motif(), 6, 6, 2)
    return cv


def adaptive_foreground():
    """128 x 128 master, transparent; the mark spans 52 px, its corners 35 px from the centre: inside the round safe zone
    (66 dp of the 108 dp layer = radius 39 px). Art pixels are as large as in the full icon (16 px at 1024)."""
    cv = Canvas(128, 128)
    place(cv, motif(), 38, 38, 2)
    return cv


def adaptive_background():
    return background(128)


def box_down(cv, size):
    """Preview only: average the master down to a small size (not shipped as art)."""
    out = Canvas(size, size)
    f = cv.w / size
    for y in range(size):
        for x in range(size):
            acc = [0, 0, 0]
            n = 0
            for yy in range(int(y * f), int((y + 1) * f)):
                for xx in range(int(x * f), int((x + 1) * f)):
                    p = cv.px[yy][xx]
                    acc = [acc[i] + p[i] for i in range(3)]
                    n += 1
            out.px[y][x] = tuple(int(a / n) for a in acc) + (255,)
    return out


def png(path, width, height, rows):
    """Write an 8-bit RGBA PNG from an iterable of raw RGBA rows (bytes)."""
    raw = bytearray()
    for r in rows:
        raw.append(0)
        raw.extend(r)

    def chunk(tag, data):
        body = tag + data
        return struct.pack('>I', len(data)) + body + struct.pack('>I', zlib.crc32(body) & 0xFFFFFFFF)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b''))


def splash(size=2732, unit=24):
    """The logo (mark above a two-line wordmark) in `unit` px per art pixel, centred on flat navy."""
    mark = motif()
    lines = ('PAYROLL', 'TYCOON')
    width = max(len(l) * 6 - 1 for l in lines)
    logo = Canvas(width, 26 + 4 + 7 + 3 + 7)
    logo.rect(0, 0, width, logo.h, (0, 0, 0, 0))
    place(logo, mark, (width - 26) // 2, 0, 1)
    y = 30
    for line in lines:
        x0 = (width - (len(line) * 6 - 1)) // 2
        for i, ch in enumerate(line):
            for gy, row in enumerate(FONT[ch]):
                for gx, c in enumerate(row):
                    if c == '#':
                        logo.set(x0 + i * 6 + gx + 1, y + gy + 1, INK)      # shadow
        for i, ch in enumerate(line):
            for gy, row in enumerate(FONT[ch]):
                for gx, c in enumerate(row):
                    if c == '#':
                        logo.set(x0 + i * 6 + gx, y + gy, CREAM)
        y += 10
    ox = (size - logo.w * unit) // 2
    oy = (size - logo.h * unit) // 2
    bg = bytes(NAVY) * size
    rows = []
    for y in range(size):
        ly = (y - oy) // unit
        if y < oy or ly >= logo.h:
            rows.append(bg)
            continue
        line = bytearray(bytes(NAVY) * ox)
        for x in range(logo.w):
            px = logo.px[ly][x]
            line.extend((bytes(px) if px[3] else bytes(NAVY)) * unit)
        line.extend(bytes(NAVY) * (size - len(line) // 4))
        rows.append(bytes(line))
    return size, rows


def write_all(folder):
    os.makedirs(folder, exist_ok=True)
    app_icon().save(os.path.join(folder, 'app-icon-1024.png'), 16)
    adaptive_foreground().save(os.path.join(folder, 'adaptive-foreground-1024.png'), 8)
    adaptive_background().save(os.path.join(folder, 'adaptive-background-1024.png'), 8)
    master = app_icon()
    master.save(os.path.join(folder, 'icon-512.png'), 8)       # the web app icons: whole-number enlargements of the master
    master.save(os.path.join(folder, 'icon-192.png'), 3)
    small = Canvas(180, 180)                                    # 180 is not a multiple of 64: nearest-neighbour, a few art pixels are 1 px wider
    for y in range(180):
        for x in range(180):
            small.px[y][x] = master.px[y * 64 // 180][x * 64 // 180]
    small.save(os.path.join(folder, 'icon-180.png'))
    size, rows = splash()
    png(os.path.join(folder, 'splash-2732.png'), size, size, rows)


if __name__ == '__main__':
    write_all(sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'icons'))
