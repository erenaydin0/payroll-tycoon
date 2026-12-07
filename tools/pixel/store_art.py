#!/usr/bin/env python3
"""Store art for Payroll Tycoon: the app icon, the Android adaptive icon layers and the splash image.

Run:  npm run store-art  (python3 tools/pixel/store_art.py)   writes public/icons AND the native projects:
          ios/ app icon (1024, RGB, no alpha) and launch logo; android/ adaptive, monochrome, legacy and round
          launcher icons, splash icon and notification icon per density.
      python3 tools/pixel/store_art.py <folder>     writes only the web/store set into <folder>
generate_assets.py calls write_all() as well when it regenerates the repository's own folders.

Everything is pixel art on a small master grid that is only ever enlarged by a whole number, so every art pixel stays a
sharp square at any size: the app icon is a 64x64 master (x16 = 1024), the adaptive foreground and background are 128x128
masters (x8), and the splash is a logo drawn in units that are enlarged x24 and centred on a flat navy 2732x2732 canvas.
No anti-aliasing, alpha is 0 or 255 only.

Native sizes are chosen so that each is a whole multiple of a master wherever possible: the Android adaptive layers
(108 dp) use a 54-pixel master (x2 x3 x4 x6 x8 for mdpi..xxxhdpi), the splash icon a 60 master (4 dp per art pixel),
the notification icon a 12 master. The only exception is the legacy square/round launcher icon (48/72/96/144 px):
those are nearest-neighbour samples of the 64 master (no smoothing, no new colours; a few art pixels are 1 px wider).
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


def background_grid(g):
    """The same navy-and-skyline background on a g x g art grid (g need not be 64): coordinates of the 64 grid are scaled
    and rounded, so it can be enlarged by a whole number later. For g = 64 it equals background(64)."""
    s = g / 64
    cv = Canvas(g, g)
    for y in range(g):
        for x in range(g):
            t = (x + y) / s
            cv.set(x, y, NAVY_L if t < 30 else NAVY_D if t > 100 else NAVY)
    towers = ((2, 8, 11), (11, 7, 15), (19, 9, 9), (28, 8, 13), (37, 10, 17), (47, 8, 10), (55, 9, 14))
    for (x0, w, h) in towers:
        x0, w, h = round(x0 * s), round(w * s), round(h * s)
        cv.rect(x0, g - h, w, h, INK)
        for wy in range(g - h + 2, g - 1, 3):
            for wx in range(x0 + 2, x0 + w - 1, 3):
                if (wx + wy) % 4 != 1:
                    cv.set(wx, wy, WIN)
    return cv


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


def png(path, width, height, rows, alpha=True):
    """Write an 8-bit PNG from an iterable of raw rows (bytes): RGBA, or RGB when alpha is False."""
    raw = bytearray()
    for r in rows:
        raw.append(0)
        raw.extend(r)

    def chunk(tag, data):
        body = tag + data
        return struct.pack('>I', len(data)) + body + struct.pack('>I', zlib.crc32(body) & 0xFFFFFFFF)
    with open(path, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, 8, 6 if alpha else 2, 0, 0, 0))
                + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b''))


def splash_logo():
    """The logo (mark above a two-line wordmark) on a transparent canvas, one art pixel per grid pixel."""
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
    return logo


def splash(size=2732, unit=24):
    """The logo in `unit` px per art pixel, centred on flat navy."""
    logo = splash_logo()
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
    maskable = over(adaptive_background(), adaptive_foreground())      # 128 master: the mark sits inside the 80 % safe circle
    maskable.save(os.path.join(folder, 'icon-maskable-512.png'), 4)
    size, rows = splash()
    png(os.path.join(folder, 'splash-2732.png'), size, size, rows)


REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
TEAL_ACCENT = '#5e9fa8'        # notification accent (iconColor): mid-tone, readable on light and dark shades
NAVY_HEX = '#24364b'
DENSITIES = (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4))


def rows_of(cv, k=1, alpha=True):
    """Raw PNG rows of a canvas enlarged k times (nearest neighbour, whole number)."""
    out = []
    for y in range(cv.h * k):
        row = cv.px[y // k]
        buf = bytearray()
        for px in row:
            buf.extend((bytes(px) if alpha else bytes(px[:3])) * k)
        out.append(bytes(buf))
    return out


def save(cv, path, k=1, alpha=True):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    png(path, cv.w * k, cv.h * k, rows_of(cv, k, alpha), alpha)


def sample(cv, size):
    """Nearest-neighbour sample of a square canvas at an exact size (used only where no whole multiple exists)."""
    out = Canvas(size, size)
    for y in range(size):
        for x in range(size):
            out.px[y][x] = cv.px[y * cv.h // size][x * cv.w // size]
    return out


def over(base, top):
    """top pasted over base (same size), opaque pixels of top only."""
    out = Canvas(base.w, base.h)
    for y in range(base.h):
        for x in range(base.w):
            out.px[y][x] = top.px[y][x] if top.px[y][x][3] else base.px[y][x]
    return out


def silhouette(mark, cut):
    """Single-colour silhouette of the logo mark (white, alpha 0/255) with the lira, the text lines and a one pixel gap
    around the coin cut out so the payslip and the coin still read as two shapes."""
    out = Canvas(mark.w, mark.h)
    cx = cy = 17.5
    for y in range(mark.h):
        for x in range(mark.w):
            px = mark.px[y][x]
            if not px[3]:
                continue
            d = (x + .5 - cx) ** 2 + (y + .5 - cy) ** 2
            gap = 8.6 ** 2 < d <= 9.6 ** 2
            if px in cut or gap:
                continue
            out.px[y][x] = (255, 255, 255, 255)
    return out


def monochrome():
    """Android 13 themed icon layer, 54 grid (108 dp): the silhouette of the mark, centred like the colour foreground."""
    mark = motif()
    cut = {LIRA, SLATE_L, hexc('#8aa05a')}
    cv = Canvas(54, 54)
    place(cv, silhouette(mark, cut), 14, 14, 1)
    return cv


def notification_icon():
    """24 dp status bar glyph on a 12 grid (x2 x3 x4 x6 x8): white on transparent. A payslip with a coin laid over its
    lower right corner, drawn as a simple silhouette because the full mark is too fine for 24 dp."""
    cv = Canvas(12, 12)
    cx = cy = 8
    for y in range(12):
        for x in range(12):
            d = (x + .5 - cx) ** 2 + (y + .5 - cy) ** 2
            sheet = 0 <= x <= 7 and 0 <= y <= 9
            text = sheet and y in (2, 4) and 1 <= x <= 5
            coin = d <= 3.9 ** 2
            gap = d <= 4.9 ** 2
            lira = coin and ((x == 7 and 5 <= y <= 10) or (y in (7, 9) and 6 <= x <= 9))
            if (coin and not lira) or (sheet and not text and not gap):
                cv.px[y][x] = (255, 255, 255, 255)
    return cv


def splash_icon():
    """Android 12 splash icon: the mark on a 60 grid (240 dp at 4 dp per art pixel), transparent; the mark's corners stay
    inside the 160 dp circle the system masks an icon without its own background to."""
    cv = Canvas(60, 60)
    place(cv, motif(), 17, 17, 1)
    return cv


def circle_mask(cv):
    out = Canvas(cv.w, cv.h)
    r = cv.w / 2
    for y in range(cv.h):
        for x in range(cv.w):
            if (x + .5 - r) ** 2 + (y + .5 - r) ** 2 <= r * r:
                out.px[y][x] = cv.px[y][x]
    return out


def write_xml(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        f.write(text)


def write_native(repo=REPO):
    ios = os.path.join(repo, 'ios', 'App', 'App', 'Assets.xcassets')
    # iOS: App Store icons must have no alpha channel, so write an RGB PNG.
    save(app_icon(), os.path.join(ios, 'AppIcon.appiconset', 'AppIcon-512@2x.png'), 16, alpha=False)
    logo = splash_logo()
    for name, k in (('splash-logo.png', 4), ('splash-logo@2x.png', 8), ('splash-logo@3x.png', 12)):
        save(logo, os.path.join(ios, 'Splash.imageset', name), k)

    res = os.path.join(repo, 'android', 'app', 'src', 'main', 'res')
    master = app_icon()
    fg54, bg54, mono54 = Canvas(54, 54), background_grid(54), monochrome()
    place(fg54, motif(), 14, 14, 1)
    for d, f in DENSITIES:
        mip = os.path.join(res, 'mipmap-' + d)
        k = int(f * 2)                                   # 54 grid x 2f = 108 dp x f px
        save(fg54, os.path.join(mip, 'ic_launcher_foreground.png'), k)
        save(bg54, os.path.join(mip, 'ic_launcher_background.png'), k)
        save(mono54, os.path.join(mip, 'ic_launcher_monochrome.png'), k)
        size = int(48 * f)
        legacy = enlarge(master, 3) if size == 192 else sample(master, size)
        save(legacy, os.path.join(mip, 'ic_launcher.png'))
        save(circle_mask(legacy), os.path.join(mip, 'ic_launcher_round.png'))
        save(splash_icon(), os.path.join(res, 'drawable-' + d, 'splash_icon.png'), int(4 * f))
        save(notification_icon(), os.path.join(res, 'drawable-' + d, 'ic_stat_payroll.png'), int(2 * f))
    adaptive = ('<?xml version="1.0" encoding="utf-8"?>\n'
                '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
                '    <background android:drawable="@mipmap/ic_launcher_background"/>\n'
                '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
                '    <monochrome android:drawable="@mipmap/ic_launcher_monochrome"/>\n'
                '</adaptive-icon>\n')
    for name in ('ic_launcher.xml', 'ic_launcher_round.xml'):
        write_xml(os.path.join(res, 'mipmap-anydpi-v26', name), adaptive)
    write_xml(os.path.join(res, 'values', 'colors.xml'),
              '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n'
              '    <color name="splash_background">%s</color>\n'
              '    <color name="notification_accent">%s</color>\n</resources>\n' % (NAVY_HEX, TEAL_ACCENT))


def enlarge(cv, k):
    out = Canvas(cv.w * k, cv.h * k)
    for y in range(out.h):
        for x in range(out.w):
            out.px[y][x] = cv.px[y // k][x // k]
    return out


if __name__ == '__main__':
    if len(sys.argv) > 1:
        write_all(sys.argv[1])
    else:
        write_all(os.path.join(REPO, 'public', 'icons'))
        write_native()
