"""Tiny dependency-free pixel canvas: polygons, lines, ASCII sprites, PNG export."""
import struct
import zlib


def hexc(value, alpha=255):
    value = value.lstrip('#')
    return (int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16), alpha)


def corner_cell(i, j, k):
    """Whether cell (i, j), counted from a block's corner, lies in that corner's triangle at k cells per pixel: the cells
    whose centres sit inside the corner cut by the line through the middles of the two sides (EPX's one cell at k = 2)."""
    return 2 * (i + j) + 2 <= k


class Canvas:
    """A pixel canvas in logical coordinates. res > 1 stores res x res physical pixels per logical pixel:
    polygon edges and lines are drawn at the physical resolution (finer), while set, rect and sprite keep
    their logical size. sprite_hi draws a sprite whose rows are physical pixels (for redrawn, finer art)."""

    def __init__(self, width, height, res=1):
        self.res = res
        self.w, self.h = width * res, height * res          # physical size
        self.px = [[(0, 0, 0, 0)] * self.w for _ in range(self.h)]

    def _p(self, v):
        return int(round(v * self.res))

    def put(self, x, y, color):
        """One physical pixel."""
        if 0 <= x < self.w and 0 <= y < self.h and color is not None:
            self.px[y][x] = color

    def set(self, x, y, color):
        """One logical pixel (res x res physical pixels)."""
        x0, y0 = self._p(x), self._p(y)
        for yy in range(y0, y0 + self.res):
            for xx in range(x0, x0 + self.res):
                self.put(xx, yy, color)

    def get(self, x, y):
        x, y = self._p(x), self._p(y)
        return self.px[y][x] if 0 <= x < self.w and 0 <= y < self.h else (0, 0, 0, 0)

    def line(self, a, b, color):
        """A one-physical-pixel line between two logical points."""
        x0, y0, x1, y1 = self._p(a[0]), self._p(a[1]), self._p(b[0]), self._p(b[1])
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
        err = dx + dy
        while True:
            self.put(x0, y0, color)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def poly(self, pts, fill=None, outline=None):
        if fill is not None:
            phys = [(x * self.res, y * self.res) for x, y in pts]
            ys = [p[1] for p in phys]
            for y in range(int(round(min(ys))), int(round(max(ys))) + 1):
                cy = y + 0.5
                xs = []
                for i in range(len(phys)):
                    (x0, y0), (x1, y1) = phys[i], phys[(i + 1) % len(phys)]
                    if y0 == y1:
                        continue
                    if min(y0, y1) <= cy < max(y0, y1):
                        xs.append(x0 + (cy - y0) * (x1 - x0) / (y1 - y0))
                xs.sort()
                for i in range(0, len(xs) - 1, 2):
                    a = int(round(xs[i] - 0.5 + 0.0001))
                    b = int(round(xs[i + 1] - 0.5 - 0.0001))
                    for x in range(a, b + 1):
                        self.put(x, y, fill)
        if outline is not None:
            for i in range(len(pts)):
                self.line(pts[i], pts[(i + 1) % len(pts)], outline)

    def rect(self, x, y, w, h, color):
        x0, y0 = self._p(x), self._p(y)
        for yy in range(y0, y0 + int(round(h * self.res))):
            for xx in range(x0, x0 + int(round(w * self.res))):
                self.put(xx, yy, color)

    def sprite(self, ox, oy, rows, palette):
        """Rows of logical pixels. On a fine canvas (res > 1) the sprite is drawn at 1x and upscaled (EPX at 2x,
        Scale3x at 3x), so leaves and small props get rounded contours instead of res x res blocks."""
        if self.res == 1:
            for j, row in enumerate(rows):
                for i, ch in enumerate(row):
                    if ch != '.' and ch != ' ':
                        self.set(ox + i, oy + j, palette[ch])
            return
        flat = Canvas(max(len(r) for r in rows) + 2, len(rows) + 2)
        flat.sprite(1, 1, rows, palette)
        fine = flat.upscale(self.res)
        x0, y0 = self._p(ox) - self.res, self._p(oy) - self.res
        for y, row in enumerate(fine.px):
            for x, p in enumerate(row):
                if p[3]:
                    self.put(x0 + x, y0 + y, p)

    def sprite_hi(self, ox, oy, rows, palette):
        """Rows of physical pixels, placed at a logical origin."""
        x0, y0 = self._p(ox), self._p(oy)
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch != '.' and ch != ' ':
                    self.put(x0 + i, y0 + j, palette[ch])

    def bounds(self):
        """(x0, y0, x1, y1) of the opaque pixels in physical pixels (x1, y1 exclusive), or None when empty."""
        ys = [y for y, row in enumerate(self.px) if any(p[3] for p in row)]
        if not ys:
            return None
        x0, x1 = self.w, 0
        for y in ys:
            row = self.px[y]
            x0 = min(x0, next(x for x, p in enumerate(row) if p[3]))
            x1 = max(x1, self.w - next(x for x, p in enumerate(reversed(row)) if p[3]))
        return x0, ys[0], x1, ys[-1] + 1

    def upscale(self, k):
        """This canvas (res 1) at k physical pixels per pixel: EPX/Scale2x at 2, AdvMAME3x/Scale3x at 3, and at any other
        k the EPX corner rule over a triangle (`corner_cell`). Diagonal steps are rounded, flat areas stay flat and no
        new colours appear, so recolouring by exact colour still works. Only the opaque area (plus a one-pixel ring) is
        computed: a pixel whose neighbours are all empty stays empty. src/recolor.tsx `upscaleGrid` mirrors this."""
        assert self.res == 1 and k >= 1
        out = Canvas(self.w, self.h, k)
        box = self.bounds()
        if box is None:
            return out
        g, w, h = self.px, self.w, self.h
        for y in range(max(0, box[1] - 1), min(h, box[3] + 1)):
            up, row, down = g[y - 1] if y > 0 else None, g[y], g[y + 1] if y + 1 < h else None
            for x in range(max(0, box[0] - 1), min(w, box[2] + 1)):
                e = row[x]
                b = up[x] if up else e
                d = row[x - 1] if x > 0 else e
                f = row[x + 1] if x + 1 < w else e
                hh = down[x] if down else e
                if k == 1:
                    out.px[y][x] = e
                    continue
                if k not in (2, 3):
                    # EPX's four corner tests; a corner that passes takes its neighbour's colour over a triangle of cells
                    corners = (b if (d == b and d != hh and b != f) else None, f if (b == f and b != d and f != hh) else None,
                               d if (hh == d and hh != f and d != b) else None, hh if (f == hh and f != b and hh != d) else None)
                    for j in range(k):
                        line = out.px[k * y + j]
                        for i in range(k):
                            line[k * x + i] = e
                        for (cx, cy), c in zip(((0, 0), (1, 0), (0, 1), (1, 1)), corners):
                            if c is None:
                                continue
                            dj = j if cy == 0 else k - 1 - j
                            for i in range(k):
                                di = i if cx == 0 else k - 1 - i
                                if corner_cell(di, dj, k):
                                    line[k * x + i] = c
                    continue
                if k == 2:
                    # EPX names: a above, b right, c left, d below
                    out.px[2 * y][2 * x] = b if (d == b and d != hh and b != f) else e
                    out.px[2 * y][2 * x + 1] = f if (b == f and b != d and f != hh) else e
                    out.px[2 * y + 1][2 * x] = d if (hh == d and hh != f and d != b) else e
                    out.px[2 * y + 1][2 * x + 1] = hh if (f == hh and f != b and hh != d) else e
                    continue
                a = up[x - 1] if up and x > 0 else e
                c = up[x + 1] if up and x + 1 < w else e
                gg = down[x - 1] if down and x > 0 else e
                i = down[x + 1] if down and x + 1 < w else e
                db, bf, dh, hf = d == b, b == f, d == hh, hh == f
                o0 = d if (db and b != f and d != hh) else e
                o1 = b if ((db and b != f and d != hh and e != c) or (bf and b != d and f != hh and e != a)) else e
                o2 = f if (bf and b != d and f != hh) else e
                o3 = d if ((db and b != f and d != hh and e != gg) or (dh and d != b and hh != f and e != a)) else e
                o5 = f if ((bf and b != d and f != hh and e != i) or (hf and d != hh and b != f and e != c)) else e
                o6 = d if (dh and d != b and hh != f) else e
                o7 = hh if ((dh and d != b and hh != f and e != i) or (hf and d != hh and b != f and e != gg)) else e
                o8 = f if (hf and d != hh and b != f) else e
                r0, r1, r2 = out.px[3 * y], out.px[3 * y + 1], out.px[3 * y + 2]
                r0[3 * x], r0[3 * x + 1], r0[3 * x + 2] = o0, o1, o2
                r1[3 * x], r1[3 * x + 1], r1[3 * x + 2] = o3, e, o5
                r2[3 * x], r2[3 * x + 1], r2[3 * x + 2] = o6, o7, o8
        return out

    def epx(self):
        return self.upscale(2)

    def crop(self, x0, y0, w, h):
        """A res-1 canvas holding the physical pixels from (x0, y0), w x h; outside this canvas is transparent."""
        out = Canvas(w, h)
        for y in range(h):
            sy = y0 + y
            if 0 <= sy < self.h:
                src = self.px[sy]
                dst = out.px[y]
                for x in range(max(0, -x0), min(w, self.w - x0)):
                    dst[x] = src[x0 + x]
        return out

    def save(self, path, scale=1):
        w, h = self.w * scale, self.h * scale
        raw = bytearray()
        for y in range(h):
            raw.append(0)
            row = self.px[y // scale]
            for x in range(w):
                raw.extend(row[x // scale])

        def chunk(tag, data):
            body = tag + data
            return struct.pack('>I', len(data)) + body + struct.pack('>I', zlib.crc32(body) & 0xFFFFFFFF)

        png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
        png += chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b'')
        with open(path, 'wb') as f:
            f.write(png)
