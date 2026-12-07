#!/usr/bin/env python3
"""Checks every PNG in public/assets against the pixel-art rules and the manifest.

Run:  python3 tools/pixel/check_assets.py [assets folder]   (exit code 1 when anything fails)

Per file: the canvas size matches the floor the file belongs to (a whole-number multiple, because floor 2 is stored at 2x),
alpha is only 0 or 255, and the number of opaque colours stays within the palette limit. Per floor: the union of colours
stays within the floor limit. Overall: manifest.json lists exactly the PNG files in the folder with the right sizes, strip
metadata matches its strip images, and the folder stays under 2 MB.
"""
import json
import os
import re
import struct
import sys
import zlib

# Canvas of each floor prefix, in art pixels. '' is the first floor, whose room file is PT_PIX_Room_S1.
CANVAS = {'S1_': (240, 182), 'S2_': (290, 210), 'S3_': (346, 242), 'S4_': (390, 260), 'S5_': (390, 260), 'S6_': (390, 260), 'S7_': (390, 260)}   # wall height 64 adds 22 rows (WALL in generate_assets.py)
SMALL = {'OvertimeCup': (11, 13), 'Bust_': (40, 48)}
# Files drawn before the opaque-only rule: they carry one translucent shadow colour. New files must not.
LEGACY_ALPHA = {'PT_PIX_OvertimeCup_v001.png', 'PT_PIX_S2_Decor_HappyHour_v001.png', 'PT_PIX_S4_Decor_HappyHour_v001.png'}
MAX_COLORS_ROOM = 80          # a room layer (walls, floor, window, rugs)
MAX_COLORS_LAYER = 40         # any other layer (furniture, a person, a bust)
MAX_COLORS_FLOOR = 180        # all opaque colours of one floor together: recolour sources, three skin tones and the named cast (about 40)
MAX_TOTAL_BYTES = 2 * 1024 * 1024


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


def check(folder):
    errors, notes = [], []
    manifest = json.load(open(os.path.join(folder, 'manifest.json')))
    listed = {a['filename']: a['dimensions'] for a in manifest['assets']}
    files = sorted(f for f in os.listdir(folder) if f.endswith('.png'))
    for f in files:
        if f not in listed:
            errors.append(f'{f}: not in manifest.json')
    for f in listed:
        if f not in files:
            errors.append(f'{f}: in manifest.json but missing on disk')
    floor_colors = {}
    total = os.path.getsize(os.path.join(folder, 'manifest.json'))
    for f in files:
        path = os.path.join(folder, f)
        total += os.path.getsize(path)
        w, h, rows = read_png(path)
        if f in listed and (listed[f]['width'], listed[f]['height']) != (w, h):
            errors.append(f'{f}: manifest says {listed[f]["width"]}x{listed[f]["height"]}, file is {w}x{h}')
        floor = floor_of(f)
        strip = '_strip_' in f
        small = next((size for key, size in SMALL.items() if key in f), None)
        if strip:
            meta = manifest.get('strips', {}).get(f)
            if not meta:
                errors.append(f'{f}: strip has no metadata in manifest.json')
            else:
                k = meta['pixelsPerArtPixel']
                cw, ch = CANVAS[floor]
                if (w, h) != (meta['frameWidth'] * meta['frameCount'], meta['frameHeight']):
                    errors.append(f'{f}: size {w}x{h} does not match its frame data')
                if meta['offset']['x'] + meta['frameWidth'] > cw * k or meta['offset']['y'] + meta['frameHeight'] > ch * k:
                    errors.append(f'{f}: frame lies outside the {cw * k}x{ch * k} canvas')
                for fr in meta['frames']:
                    if fr not in listed:
                        errors.append(f'{f}: frame {fr} is not in manifest.json')
        elif small:
            if (w, h) != small:
                errors.append(f'{f}: expected {small[0]}x{small[1]}, got {w}x{h}')
        else:
            cw, ch = CANVAS[floor]
            k = w // cw
            if k < 1 or (w, h) != (cw * k, ch * k):
                errors.append(f'{f}: {w}x{h} is not a whole multiple of the {floor} canvas {cw}x{ch}')
        opaque, partial = set(), 0
        for row in rows:
            for px in row:
                if px[3] == 255:
                    opaque.add(px)
                elif px[3] != 0:
                    partial += 1
        if partial:
            if f in LEGACY_ALPHA:
                notes.append(f'{f}: {partial} translucent pixels (legacy shadow, allowed)')
            else:
                errors.append(f'{f}: {partial} pixels with alpha other than 0 or 255')
        limit = MAX_COLORS_ROOM if 'Room' in f else MAX_COLORS_LAYER
        if len(opaque) > limit:
            errors.append(f'{f}: {len(opaque)} colours, limit {limit}')
        if not strip and not small:
            floor_colors.setdefault(floor, set()).update(opaque)
    for floor, colors in sorted(floor_colors.items()):
        notes.append(f'{floor}: {len(colors)} colours in total')
        if len(colors) > MAX_COLORS_FLOOR:
            errors.append(f'{floor}: {len(colors)} colours over the floor limit {MAX_COLORS_FLOOR}')
    notes.append(f'{len(files)} PNG files, {total / 1024:.0f} KB in total')
    if total >= MAX_TOTAL_BYTES:
        errors.append(f'folder is {total} bytes, limit {MAX_TOTAL_BYTES}')
    return errors, notes


def main():
    folder = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'assets')
    errors, notes = check(folder)
    for n in notes:
        print('note:', n)
    for e in errors:
        print('FAIL:', e)
    print('FAILED' if errors else 'OK: all checks passed')
    sys.exit(1 if errors else 0)


if __name__ == '__main__':
    main()
