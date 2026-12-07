#!/usr/bin/env python3
"""Checks the generated art in public/assets against the pixel-art rules and the manifest.

Run:  python3 tools/pixel/check_assets.py [assets folder] [--no-regen]   (exit code 1 when anything fails)

The art exists at every resolution manifest.json promises (1x in the folder, 2x in x2/, 3x in x3/, same file names), and
the 5x (x5/) and 7x (x7/) sets for the floors manifest.json -> sets gives them to (floors 1 and 2; busts and the cup go
with floor 1).
Per file and resolution: the file exists, its size is its logical rect (manifest.json -> layers) times the resolution,
the rect lies on its floor's canvas, alpha is only 0 or 255 and the number of opaque colours stays within the palette
limit. Per floor and resolution: the union of colours stays within the floor limit (upscaling adds no colours, so every
resolution has the same budget). Overall: no stray files, the 1x list and strip data match the images, src/art/artRects.ts
matches the manifest, every resolution and the folder stay under their byte budgets, and (unless --no-regen) running
the generator again into a temporary folder gives byte-identical files.
"""
import hashlib
import json
import os
import re
import struct
import subprocess
import sys
import tempfile
import zlib

SMALL = {'OvertimeCup': (11, 13), 'Bust_': (40, 48)}
# Files drawn before the opaque-only rule: they carry one translucent shadow colour. New files must not.
LEGACY_ALPHA = {'PT_PIX_OvertimeCup_v001.png', 'PT_PIX_S2_Decor_HappyHour_v001.png', 'PT_PIX_S4_Decor_HappyHour_v001.png'}
MAX_COLORS_ROOM = 80          # a room layer (walls, floor, window, rugs)
MAX_COLORS_LAYER = 40         # any other layer (furniture, a person, a bust)
MAX_COLORS_FLOOR = 180        # all opaque colours of one floor together: recolour sources, three skin tones and the named cast (about 40)
# Bytes per resolution (measured Dec 2026: 1x 161 KB, 2x 331 KB, 3x 530 KB for every floor; 5x 158 KB for floors 1 and 2,
# 7x 125 KB for floor 1; layers cropped to their opaque bounds) and for the whole folder; the 2 MB folder limit predates the
# fine sets and still holds.
MAX_BYTES = {1: 512 * 1024, 2: 768 * 1024, 3: 1024 * 1024, 5: 256 * 1024, 7: 256 * 1024}
MAX_TOTAL_BYTES = 2 * 1024 * 1024
HERE = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.join(HERE, '..', '..')


def read_png(path):
    """(width, height, rows of (r, g, b, a)) of an 8-bit RGBA PNG such as the generator writes."""
    data = open(path, 'rb').read()
    assert data[:8] == b'\x89PNG\r\n\x1a\n', 'not a PNG'
    i, idat = 8, b''
    while i < len(data):
        n = struct.unpack('>I', data[i:i + 4])[0]
        tag, body = data[i + 4:i + 8], data[i + 8:i + 8 + n]
        if tag == b'IHDR':
            w, h, depth, ctype = struct.unpack('>IIBB', body[:10])
            assert (depth, ctype) == (8, 6), 'expected 8-bit RGBA'
        elif tag == b'IDAT':
            idat += body
        i += 12 + n
    raw = zlib.decompress(idat)
    stride = w * 4 + 1
    rows = []
    for y in range(h):
        line = raw[y * stride:(y + 1) * stride]
        assert line[0] == 0, 'filtered rows are not supported'
        rows.append([tuple(line[1 + x * 4:5 + x * 4]) for x in range(w)])
    return w, h, rows


def png_size(path):
    with open(path, 'rb') as f:
        head = f.read(24)
    return struct.unpack('>II', head[16:24])


def floor_of(name):
    m = re.match(r'PT_PIX_(S\d_)', name)
    return m.group(1) if m else 'S1_'


def pngs(folder):
    return sorted(f for f in os.listdir(folder) if f.endswith('.png')) if os.path.isdir(folder) else []


def check(folder):
    errors, notes = [], []
    manifest = json.load(open(os.path.join(folder, 'manifest.json')))
    resolutions = manifest.get('resolutions', [1])
    sets = manifest.get('sets', {})  # floor prefix -> its resolutions (a floor not listed has every one)
    folders = {int(k): v for k, v in manifest.get('folders', {'1': ''}).items()}
    canvases = {k: (v['width'], v['height']) for k, v in manifest['canvases'].items()}
    rects = manifest.get('layers', {})
    strips = manifest.get('strips', {})
    expected = set(rects) | set(strips)
    listed = {a['filename']: a['dimensions'] for a in manifest['assets']}
    if set(listed) != set(pngs(folder)):
        errors.append(f'manifest.json assets list {len(listed)} files, the 1x folder has {len(pngs(folder))}')
    total = os.path.getsize(os.path.join(folder, 'manifest.json'))
    for r in resolutions:
        where = os.path.join(folder, folders[r])
        files = pngs(where)
        here = {f for f in expected if r in sets.get(floor_of(f), resolutions)}
        for f in sorted(here - set(files)):
            errors.append(f'{r}x {f}: missing')
        for f in sorted(set(files) - here):
            errors.append(f'{r}x {f}: not in manifest.json' if f not in expected else f'{r}x {f}: its floor has no {r}x set')
        floor_colors, size = {}, 0
        for f in files:
            if f not in expected:
                continue
            path = os.path.join(where, f)
            size += os.path.getsize(path)
            w, h, rows = read_png(path)
            if r == 1 and f in listed and (listed[f]['width'], listed[f]['height']) != (w, h):
                errors.append(f'{f}: manifest says {listed[f]["width"]}x{listed[f]["height"]}, file is {w}x{h}')
            floor = floor_of(f)
            small = next((s for key, s in SMALL.items() if key in f), None)
            if f in strips:
                meta = strips[f]
                cw, ch = canvases[floor]
                if (w, h) != (meta['frameWidth'] * meta['frameCount'] * r, meta['frameHeight'] * r):
                    errors.append(f'{r}x {f}: size {w}x{h} does not match its frame data')
                if meta['offset']['x'] + meta['frameWidth'] > cw or meta['offset']['y'] + meta['frameHeight'] > ch:
                    errors.append(f'{f}: frame lies outside the {cw}x{ch} canvas')
                for fr in meta['frames']:
                    if fr not in rects:
                        errors.append(f'{f}: frame {fr} is not in manifest.json')
            else:
                rect = rects[f]
                if (w, h) != (rect['w'] * r, rect['h'] * r):
                    errors.append(f'{r}x {f}: {w}x{h}, expected its {rect["w"]}x{rect["h"]} rect times {r}')
                if small:
                    if (rect['w'], rect['h']) != small or rect['x'] or rect['y']:
                        errors.append(f'{f}: expected a {small[0]}x{small[1]} canvas of its own')
                else:
                    cw, ch = canvases[floor]
                    if rect['x'] < 0 or rect['y'] < 0 or rect['x'] + rect['w'] > cw or rect['y'] + rect['h'] > ch:
                        errors.append(f'{f}: rect {rect} lies outside the {floor} canvas {cw}x{ch}')
            opaque, partial = set(), 0
            for row in rows:
                for px in row:
                    if px[3] == 255:
                        opaque.add(px)
                    elif px[3] != 0:
                        partial += 1
            if partial and f not in LEGACY_ALPHA:
                errors.append(f'{r}x {f}: {partial} pixels with alpha other than 0 or 255')
            limit = MAX_COLORS_ROOM if 'Room' in f else MAX_COLORS_LAYER
            if len(opaque) > limit:
                errors.append(f'{r}x {f}: {len(opaque)} colours, limit {limit}')
            if f not in strips and not small:
                floor_colors.setdefault(floor, set()).update(opaque)
        for floor, colors in sorted(floor_colors.items()):
            if len(colors) > MAX_COLORS_FLOOR:
                errors.append(f'{r}x {floor}: {len(colors)} colours over the floor limit {MAX_COLORS_FLOOR}')
        notes.append(f'{r}x: {len(files)} PNG files, {size / 1024:.0f} KB; colours per floor ' + ', '.join(f'{k}{len(v)}' for k, v in sorted(floor_colors.items())))
        if size >= MAX_BYTES.get(r, 0):
            errors.append(f'{r}x files are {size} bytes, limit {MAX_BYTES.get(r, 0)}')
        total += size
    notes.append(f'{total / 1024:.0f} KB in total')
    if total >= MAX_TOTAL_BYTES:
        errors.append(f'folder is {total} bytes, limit {MAX_TOTAL_BYTES}')
    return errors, notes


def check_rects_ts(folder, errors):
    """src/art/artRects.ts must carry exactly the manifest's layer rects (the game places cropped layers with it)."""
    path = os.path.join(REPO, 'src', 'art', 'artRects.ts')
    manifest = json.load(open(os.path.join(folder, 'manifest.json')))
    want = {name[len('PT_PIX_'):-len('_v001.png')]: [b['x'], b['y'], b['w'], b['h']] for name, b in manifest.get('layers', {}).items()}
    got = {m.group(1): [int(v) for v in m.group(2).split(', ')] for m in re.finditer(r"'([^']+)': \[([\d, ]+)\]", open(path).read())} if os.path.exists(path) else {}
    if got != want:
        errors.append('src/art/artRects.ts does not match manifest.json (run the generator)')


def digest(folder):
    out = {}
    for root, _, files in os.walk(folder):
        for f in files:
            if f.endswith('.png') or f == 'manifest.json':
                path = os.path.join(root, f)
                out[os.path.relpath(path, folder)] = hashlib.sha256(open(path, 'rb').read()).hexdigest()
    return out


def check_regenerates(folder, errors):
    """The generator is deterministic: drawing everything again gives the same bytes."""
    with tempfile.TemporaryDirectory() as tmp:
        run = subprocess.run([sys.executable, os.path.join(HERE, 'generate_assets.py'), tmp, '--no-store'], capture_output=True, text=True)
        if run.returncode:
            errors.append(f'generator failed: {run.stderr.strip()[-300:]}')
            return
        fresh, ours = digest(tmp), digest(folder)
        changed = sorted(f for f in set(fresh) | set(ours) if fresh.get(f) != ours.get(f))
        if changed:
            errors.append(f'{len(changed)} files differ from a fresh run of the generator (first: {changed[0]})')


def main():
    flags = [a for a in sys.argv[1:] if a.startswith('--')]
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    folder = args[0] if args else os.path.join(REPO, 'public', 'assets')
    errors, notes = check(folder)
    if not args:
        check_rects_ts(folder, errors)
    if '--no-regen' not in flags:
        check_regenerates(folder, errors)
    for n in notes:
        print('note:', n)
    for e in errors:
        print('FAIL:', e)
    print('FAILED' if errors else 'OK: all checks passed')
    sys.exit(1 if errors else 0)


if __name__ == '__main__':
    main()
