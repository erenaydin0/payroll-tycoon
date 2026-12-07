"""Tiny dependency-free pixel canvas: polygons, lines, ASCII sprites, PNG export."""
import struct
import zlib


def hexc(value, alpha=255):
    value = value.lstrip('#')
    return (int(value[0:2], 16), int(value[2:4], 16), int(value[4:6], 16), alpha)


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
        """Rows of logical pixels."""
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch != '.' and ch != ' ':
                    self.set(ox + i, oy + j, palette[ch])

    def sprite_hi(self, ox, oy, rows, palette):
        """Rows of physical pixels, placed at a logical origin."""
        x0, y0 = self._p(ox), self._p(oy)
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch != '.' and ch != ' ':
                    self.put(x0 + i, y0 + j, palette[ch])

    def epx(self):
        """This canvas (res 1) doubled with the Scale2x/EPX rule: diagonal steps are rounded, flat areas stay flat
        and no new colours appear, so recolouring by exact colour still works."""
        assert self.res == 1
        out = Canvas(self.w, self.h, 2)
        g = self.px
        for y in range(self.h):
            for x in range(self.w):
                p = g[y][x]
                a = g[y - 1][x] if y > 0 else p
                b = g[y][x + 1] if x + 1 < self.w else p
                c = g[y][x - 1] if x > 0 else p
                d = g[y + 1][x] if y + 1 < self.h else p
                e1 = a if (c == a and c != d and a != b) else p
                e2 = b if (a == b and a != c and b != d) else p
                e3 = c if (d == c and d != b and c != a) else p
                e4 = d if (b == d and b != a and d != c) else p
                out.px[2 * y][2 * x], out.px[2 * y][2 * x + 1] = e1, e2
                out.px[2 * y + 1][2 * x], out.px[2 * y + 1][2 * x + 1] = e3, e4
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
