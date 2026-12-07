"""Named characters of Payroll Tycoon: standing sprites, the seated senior expert and portrait busts.

Everything here draws at logical (1x) resolution onto a pixelib.Canvas and has no dependency on the office
scene globals, so generate_assets.py can place a figure on any floor canvas by giving its feet position and,
for the 2x and 3x sets, upscale the result (EPX, Scale3x) and redraw the eyes with fine_face.

These people are never recoloured at runtime, so they use their own fixed palette (the Tekir Abi and intern
sprites in generate_assets.py keep the shared one).
"""
from pixlib import Canvas, hexc

INK = hexc('#1a2838')
WHITE = hexc('#fbf8f1')
CREAM = hexc('#f3eee5')
CREAM_D = hexc('#d9cfbd')
NAVY = hexc('#24364b')
SLATE = hexc('#486a87')
SLATE_D = hexc('#34506a')
SLATE_L = hexc('#6b8aa6')
CORAL = hexc('#e59b74')
CORAL_D = hexc('#c97a55')
SAGE = hexc('#b7c77b')
SAGE_D = hexc('#8aa05a')
MINT = hexc('#9ccfc2')
GLASS = hexc('#f3d9a8')
SKY_L = hexc('#c6e4ea')
FROST = hexc('#dae8e7')
FROST_D = hexc('#bcd3d4')
FROST_DD = hexc('#9fbcc0')
WOOD = hexc('#d9a671')
WOOD_D = hexc('#a87a50')
WOOD_DD = hexc('#7d5638')
GOLD = hexc('#e0b04a')
GOLD_D = hexc('#b98a1c')


def shade(c, f):
    r, g, b, a = c
    return (max(0, min(255, int(r * f))), max(0, min(255, int(g * f))), max(0, min(255, int(b * f))), a)


def mix(a, b, t):
    return tuple(int(a[i] * (1 - t) + b[i] * t) for i in range(3)) + (255,)


class Person:
    """Fixed look of one named character."""

    def __init__(self, **kw):
        self.__dict__.update(kw)
        self.skin_d = shade(self.skin, 0.84)
        self.blush = mix(self.skin, CORAL, 0.25)
        self.top_d = shade(self.top, 0.78)
        self.top_l = mix(self.top, WHITE, 0.25)
        self.hair_d = shade(self.hair, 0.8)


PEOPLE = {
    'Nermin': Person(skin=hexc('#e3ac86'), hair=hexc('#2f2522'), hair_l=hexc('#52413a'), top=hexc('#7b3f61'),
                     bottom=hexc('#2b3a52'), shoe=INK, build='f'),
    'Cem': Person(skin=hexc('#c98a62'), hair=hexc('#22262e'), hair_l=hexc('#3f4757'), top=hexc('#2f7377'),
                  bottom=SLATE_D, shoe=WHITE, build='m'),
    'Elif': Person(skin=hexc('#f0b890'), hair=hexc('#a24a2c'), hair_l=hexc('#cf7048'), top=hexc('#e0b04a'),
                   bottom=hexc('#2b3a52'), shoe=INK, build='f'),
    'Derya': Person(skin=hexc('#d39a70'), hair=hexc('#caa45c'), hair_l=hexc('#e6c985'), top=hexc('#3f7a5e'),
                    bottom=hexc('#2b3a52'), shoe=INK, build='f'),
    'Koksal': Person(skin=hexc('#e6b08a'), hair=hexc('#b9bdc6'), hair_l=hexc('#e3e6ea'), top=hexc('#2b3d5a'),
                     bottom=NAVY, shoe=INK, build='m'),
}


# ----------------------------------------------------------------------------- helpers
def block(cv, x, y, w, h, fill, hi=None, lo=None):
    """Outlined rectangle with an optional light left and shadow right edge (light comes from the top left)."""
    cv.rect(x, y, w, h, INK)
    cv.rect(x + 1, y + 1, w - 2, h - 2, fill)
    if hi is not None and w > 3:
        cv.rect(x + 1, y + 1, 1, h - 2, hi)
    if lo is not None and w > 3:
        cv.rect(x + w - 2, y + 1, 1, h - 2, lo)


def face(cv, x, top, p, eyes_dy=0):
    """11 x 12 head with the feet-centre column x. Returns nothing; hair is added by the caller."""
    block(cv, x - 5, top, 11, 12, p.skin)
    cv.rect(x - 4, top + 9, 9, 2, p.skin)
    cv.rect(x + 3, top + 2, 2, 8, p.skin_d)
    cv.rect(x - 3, top + 6 + eyes_dy, 2, 2, INK)
    cv.rect(x + 1, top + 6 + eyes_dy, 2, 2, INK)
    cv.set(x - 3, top + 6 + eyes_dy, INK)
    cv.set(x - 4, top + 8, p.blush)
    cv.set(x + 4, top + 8, p.blush)
    cv.rect(x - 1, top + 8, 2, 1, p.skin_d)


def legs(cv, x, top, p, frame, skirt, bottom_y, shoe_y):
    off = {'a': (-5, 1), 'b': (-4, 0)}[frame]
    for o in off:
        cv.rect(x + o, bottom_y, 4, shoe_y - bottom_y, p.bottom)
        cv.rect(x + o - 1, shoe_y, 6, 2, p.shoe if p.shoe != WHITE else WHITE)
        cv.rect(x + o - 1, shoe_y + 1, 6, 1, INK)
    if skirt:
        pass


# ----------------------------------------------------------------------------- standing characters
def nermin(cv, x, y, frame):
    """Accountant: plum blazer, dark bob, a pencil behind the ear and a big calculator held at the chest."""
    p = PEOPLE['Nermin']
    top = y - 44
    bob = 1 if frame == 'b' else 0
    # legs under a pencil skirt
    cv.rect(x - 4, top + 36, 3, 6, p.skin)
    cv.rect(x + 1, top + 36, 3, 6, p.skin)
    cv.rect(x - 5, top + 42, 4, 2, INK)
    cv.rect(x + 1, top + 42, 4, 2, INK)
    block(cv, x - 7, top + 28, 15, 9, p.bottom, SLATE_D, NAVY)
    # blazer
    block(cv, x - 7, top + 14 - bob, 15, 17, p.top, p.top_l, p.top_d)
    cv.rect(x - 2, top + 15 - bob, 5, 8, CREAM)                 # blouse
    cv.line((x - 2, top + 15 - bob), (x, top + 21 - bob), p.top_d)
    cv.line((x + 2, top + 15 - bob), (x, top + 21 - bob), p.top_d)
    cv.rect(x - 7, top + 29, 15, 1, p.top_d)
    # left arm hangs, right arm holds the calculator
    block(cv, x - 10, top + 15 - bob, 4, 13, p.top, p.top_l, p.top_d)
    cv.rect(x - 9, top + 28 - bob, 3, 3, p.skin)
    block(cv, x + 7, top + 15 - bob, 4, 7, p.top, p.top_l, p.top_d)
    cv.rect(x + 8, top + 22 - bob, 3, 2, p.skin)
    # the calculator
    cx, cy = x + 5, top + 16 - bob
    block(cv, cx, cy, 11, 13, CREAM_D, WHITE, FROST_DD)
    cv.rect(cx + 2, cy + 2, 7, 3, SAGE if frame == 'a' else MINT)
    cv.rect(cx + 2, cy + 2, 7, 1, SAGE_D)
    for r in range(3):
        for c in range(3):
            col = CORAL_D if (r == 2 and c == 2) else SLATE_L
            if frame == 'b' and r == 1 and c == 1:
                col = WHITE
            cv.rect(cx + 2 + c * 3, cy + 6 + r * 2, 2, 1, col)
    cv.rect(x + 7, top + 22 - bob, 3, 2, p.skin)
    # neck and head
    cv.rect(x - 2, top + 12 - bob, 4, 3, p.skin_d)
    face(cv, x, top - bob, p)
    cv.rect(x - 5, top + 1 - bob, 11, 4, p.hair)                # bob haircut
    cv.rect(x - 3, top + 1 - bob, 5, 1, p.hair_l)
    cv.rect(x - 5, top + 1 - bob, 2, 11, p.hair)
    cv.rect(x + 4, top + 1 - bob, 2, 11, p.hair)
    cv.rect(x - 5, top + 5 - bob, 3, 1, p.hair_l)
    cv.rect(x + 3, top - bob, 3, 1, INK)
    cv.rect(x + 6, top + 3 - bob, 2, 1, CORAL_D)                # pencil behind the ear
    cv.rect(x + 6, top + 4 - bob, 1, 3, GOLD)
    cv.rect(x - 5, top - bob, 11, 1, INK)
    cv.rect(x - 5, top + 11 - bob, 11, 1, INK)
    return cv


def cem(cv, x, y, frame):
    """IT: dark teal tee, messy black hair, an open laptop held in front and a coral cable coil on the shoulder."""
    p = PEOPLE['Cem']
    top = y - 46
    bob = 1 if frame == 'b' else 0
    legs(cv, x, top, p, 'a', False, top + 33, top + 44)
    # cable coil on the left hip
    cv.rect(x - 13, top + 17 - bob, 7, 8, INK)
    cv.rect(x - 12, top + 18 - bob, 5, 6, CORAL)
    cv.rect(x - 11, top + 19 - bob, 3, 4, FROST_D)
    cv.rect(x - 11, top + 19 - bob, 1, 1, CORAL_D)
    # tee with a lanyard
    block(cv, x - 7, top + 14 - bob, 15, 20, p.top, p.top_l, p.top_d)
    cv.rect(x - 1, top + 14 - bob, 3, 2, p.skin_d)
    cv.rect(x - 3, top + 14 - bob, 1, 6, CORAL)
    cv.rect(x + 3, top + 14 - bob, 1, 6, CORAL)
    # arms around the laptop
    block(cv, x - 10, top + 15 - bob, 4, 11, p.top, p.top_l, p.top_d)
    block(cv, x + 7, top + 15 - bob, 4, 11, p.top, p.top_l, p.top_d)
    # laptop seen from the back of the lid, with a screen glow over the edge
    block(cv, x - 8, top + 23 - bob, 17, 9, FROST, WHITE, FROST_DD)
    cv.rect(x - 7, top + 22 - bob, 15, 1, MINT if frame == 'a' else GLASS)
    cv.rect(x - 2, top + 26 - bob, 3, 3, CORAL_D)               # sticker
    cv.set(x + 4, top + 27 - bob, INK)
    # hands on the keys
    cv.rect(x - 10, top + 26 - bob, 3, 3, p.skin)
    cv.rect(x + 8, top + 26 - bob, 3, 3, p.skin)
    if frame == 'b':
        cv.rect(x - 10, top + 25 - bob, 3, 1, p.skin)
    # headphones around the neck, head
    cv.rect(x - 6, top + 12 - bob, 13, 2, INK)
    cv.rect(x - 2, top + 12 - bob, 4, 3, p.skin_d)
    face(cv, x, top - bob, p)
    cv.rect(x - 5, top + 1 - bob, 11, 4, p.hair)
    cv.rect(x - 5, top + 5 - bob, 2, 3, p.hair)
    cv.rect(x + 4, top + 5 - bob, 2, 3, p.hair)
    for sx in (-4, -1, 2):                                      # messy tufts
        cv.rect(x + sx, top - 1 - bob, 2, 2, p.hair)
    cv.rect(x - 4, top + 1 - bob, 3, 1, p.hair_l)
    cv.rect(x - 5, top + 11 - bob, 11, 1, INK)
    return cv


def elif_(cv, x, y, frame):
    """Front desk: marigold cardigan, auburn ponytail and a headset with a microphone."""
    p = PEOPLE['Elif']
    top = y - 44
    bob = 1 if frame == 'b' else 0
    cv.rect(x - 4, top + 35, 3, 7, p.skin)
    cv.rect(x + 1, top + 35, 3, 7, p.skin)
    cv.rect(x - 5, top + 42, 4, 2, INK)
    cv.rect(x + 1, top + 42, 4, 2, INK)
    block(cv, x - 6, top + 28, 13, 8, p.bottom, SLATE_D, NAVY)
    # ponytail swings behind
    tail = 0 if frame == 'a' else 1
    cv.rect(x + 5, top + 3, 4 + tail, 9, INK)
    cv.rect(x + 5, top + 4, 3 + tail, 7, p.hair)
    cv.rect(x + 5, top + 4, 1, 4, p.hair_l)
    # cardigan over a white blouse
    block(cv, x - 7, top + 14 - bob, 15, 16, p.top, p.top_l, p.top_d)
    cv.rect(x - 3, top + 15 - bob, 7, 7, WHITE)
    cv.rect(x, top + 15 - bob, 1, 14, p.top_d)
    cv.set(x - 1, top + 22 - bob, GOLD_D)
    # arms: the right one lifts to the microphone in frame b
    block(cv, x - 10, top + 15 - bob, 4, 12, p.top, p.top_l, p.top_d)
    cv.rect(x - 9, top + 27 - bob, 3, 3, p.skin)
    if frame == 'a':
        block(cv, x + 8, top + 15, 4, 12, p.top, p.top_l, p.top_d)
        cv.rect(x + 9, top + 27, 3, 3, p.skin)
    else:
        block(cv, x + 7, top + 14 - bob, 4, 8, p.top, p.top_l, p.top_d)
        cv.rect(x + 7, top + 21 - bob, 3, 3, p.skin)
        cv.rect(x + 6, top + 18 - bob, 2, 4, p.skin)
    cv.rect(x - 2, top + 12 - bob, 4, 3, p.skin_d)
    face(cv, x, top - bob, p)
    cv.rect(x - 5, top + 1 - bob, 11, 4, p.hair)
    cv.rect(x - 3, top + 1 - bob, 4, 1, p.hair_l)
    cv.rect(x - 5, top + 4 - bob, 2, 5, p.hair)
    cv.rect(x + 4, top + 4 - bob, 2, 3, p.hair)
    cv.rect(x - 5, top - bob, 11, 1, INK)
    cv.rect(x - 5, top + 11 - bob, 11, 1, INK)
    # headset: band over the head, a coral ear cup and a mic boom to the mouth
    cv.rect(x - 6, top + 1 - bob, 1, 7, INK)
    cv.rect(x + 6, top + 1 - bob, 1, 7, INK)
    cv.rect(x - 5, top - 1 - bob, 11, 1, INK)
    cv.rect(x - 7, top + 5 - bob, 3, 5, CORAL)
    cv.rect(x - 7, top + 5 - bob, 3, 1, INK)
    cv.rect(x - 7, top + 9 - bob, 3, 1, INK)
    cv.rect(x - 7, top + 5 - bob, 1, 5, INK)
    cv.rect(x - 6, top + 10 - bob, 1, 2, INK)
    cv.rect(x - 5, top + 11 - bob, 4, 1, INK)
    cv.rect(x - 2, top + 10 - bob, 2, 2, INK)
    cv.set(x - 2, top + 10 - bob, CORAL)
    return cv


def derya(cv, x, y, frame):
    """HR manager: green blazer, a blonde bun and a clipboard held against the chest."""
    p = PEOPLE['Derya']
    top = y - 44
    bob = 1 if frame == 'b' else 0
    cv.rect(x - 4, top + 35, 3, 7, p.skin)
    cv.rect(x + 1, top + 35, 3, 7, p.skin)
    cv.rect(x - 5, top + 42, 4, 2, INK)
    cv.rect(x + 1, top + 42, 4, 2, INK)
    block(cv, x - 7, top + 28, 15, 8, p.bottom, SLATE_D, NAVY)
    block(cv, x - 7, top + 14 - bob, 15, 16, p.top, p.top_l, p.top_d)
    cv.rect(x - 2, top + 15 - bob, 5, 6, CREAM)
    cv.line((x - 2, top + 15 - bob), (x, top + 20 - bob), p.top_d)
    cv.line((x + 2, top + 15 - bob), (x, top + 20 - bob), p.top_d)
    cv.rect(x - 8, top + 15 - bob, 1, 1, GOLD)                   # lapel pin
    block(cv, x - 10, top + 15 - bob, 4, 12, p.top, p.top_l, p.top_d)
    cv.rect(x - 9, top + 27 - bob, 3, 3, p.skin)
    # clipboard across the chest
    cx, cy = x - 6, top + 18 - bob
    block(cv, cx, cy, 14, 15, WOOD, WOOD, WOOD_D)
    cv.rect(cx + 2, cy + 3, 10, 11, WHITE)
    cv.rect(cx + 5, cy, 4, 3, GOLD_D)                            # clip
    cv.rect(cx + 6, cy + 1, 2, 1, GOLD)
    rows = (4, 6, 8, 10) if frame == 'a' else (5, 7, 9, 11)
    for i, r in enumerate(rows):
        cv.rect(cx + 3, cy + r, 8 if i % 2 == 0 else 6, 1, SLATE_L)
    cv.rect(cx + 3, cy + rows[0], 2, 1, CORAL_D)
    # right hand with a pen
    block(cv, x + 7, top + 17 - bob, 4, 8, p.top, p.top_l, p.top_d)
    pen_y = 25 if frame == 'a' else 22
    cv.rect(x + 7, top + pen_y - bob, 3, 3, p.skin)
    cv.rect(x + 9, top + pen_y - 3 - bob, 1, 4, INK)
    # head with the bun
    cv.rect(x - 2, top + 12 - bob, 4, 3, p.skin_d)
    face(cv, x, top - bob, p)
    cv.rect(x - 5, top + 1 - bob, 11, 4, p.hair)
    cv.rect(x - 3, top + 1 - bob, 5, 1, p.hair_l)
    cv.rect(x - 5, top + 4 - bob, 2, 4, p.hair)
    cv.rect(x + 4, top + 4 - bob, 2, 4, p.hair)
    cv.rect(x - 5, top - bob, 11, 1, INK)
    cv.rect(x - 5, top + 11 - bob, 11, 1, INK)
    cv.rect(x - 3, top - 5 - bob, 7, 6, INK)                    # bun
    cv.rect(x - 2, top - 4 - bob, 5, 4, p.hair)
    cv.rect(x - 1, top - 4 - bob, 2, 1, p.hair_l)
    return cv


def fine_eyes(cv, r, eyes, skin, brow):
    """On a canvas upscaled to r physical pixels per art pixel, replace the blocky 2x2 eyes with finer ones: each eye
    block is cleared to skin and gets an r x r eye with a highlight on its upper right and a one-pixel brow above it,
    shifted outward. eyes: the art-pixel top-left corners of the 2x2 eye blocks, left eye first. At r = 2 this is the
    original 2x face of the second floor; r = 1 leaves the canvas alone."""
    if r == 1:
        return
    inset = (2 * r - r) // 2
    for i, (lx, ly) in enumerate(eyes):
        bx, by = lx * r, ly * r
        for dx in range(2 * r):
            for dy in range(2 * r):
                cv.put(bx + dx, by + dy, skin)
        ex, ey = bx + inset, by + inset
        for dx in range(r):
            for dy in range(r):
                cv.put(ex + dx, ey + dy, INK)
        cv.put(ex + r - 1, ey, WHITE)
        if brow is not None:
            for x in (range(ex - 1, ex + r) if i == 0 else range(ex, ex + r + 1)):
                cv.put(x, ey - 3, brow)


# Head top of each standing figure above its feet (face() draws the eyes 6 rows below it); frame b bobs one row up.
HEAD_TOP = {'Nermin': 44, 'Cem': 46, 'Elif': 44, 'Derya': 44}


def fine_face(cv, r, name, x, y, frame):
    """Finer eyes and brows for a standing figure on an upscaled canvas; x, y are its feet in art pixels."""
    p = PEOPLE[name]
    top = y - HEAD_TOP[name] - (1 if frame == 'b' else 0)
    fine_eyes(cv, r, [(x - 3, top + 6), (x + 1, top + 6)], p.skin, p.hair)


STANDING = {'Nermin': nermin, 'Cem': cem, 'Elif': elif_, 'Derya': derya}


# ----------------------------------------------------------------------------- Koksal Bey, seated
def koksal_body(cv, fx, fy, frame):
    """The seated senior expert: navy suit, white shirt, light blue tie, silver hair and round glasses.
    Same anchor as the founder sprites (fx, fy = FOUNDER_X / FOUNDER_Y of the floor, already moved to his seat)."""
    p = PEOPLE['Koksal']
    cx, top = fx, fy
    suit, suit_d, suit_l = p.top, shade(p.top, 0.78), mix(p.top, WHITE, 0.2)
    cv.poly([(cx - 6, top + 21), (cx + 6, top + 21), (cx + 12, top + 23), (cx + 14, top + 26), (cx + 14, top + 32), (cx + 12, top + 44),
             (cx - 12, top + 44), (cx - 14, top + 32), (cx - 14, top + 26), (cx - 12, top + 23)], suit, INK)
    cv.rect(cx - 13, top + 26, 3, 8, suit_l)
    cv.rect(cx + 10, top + 26, 3, 15, suit_d)
    # shirt, collar, tie and the pocket square
    cv.poly([(cx - 5, top + 21), (cx + 5, top + 21), (cx, top + 33)], WHITE, INK)
    cv.rect(cx - 1, top + 23, 3, 11, hexc('#7fa6c9'))
    cv.rect(cx - 1, top + 22, 3, 2, hexc('#5d86ab'))
    cv.rect(cx + 6, top + 29, 3, 2, WHITE)
    # the head: a 16 x 15 sprite on the founder's head anchor
    hx, hy = fx - 8, fy + 7
    pal = {'o': INK, 'h': p.hair, 'H': p.hair_l, 'b': p.hair_d, 'e': INK, 'p': CORAL_D, 's': p.skin, 'd': p.skin_d, 'k': p.blush}
    rows = [
        "....oooooooo....",
        "...ohhHHhhhho...",
        "..ohhhhhhhhhho..",
        "..ohhsssssshho..",
        "..ohssssssssho..",
        "..ossbbssbbsso..",
        ".dosseesseessod.",
        ".doskssssssksod.",
        ".dossssssssssod.",
        "..ossssppsssso..",
        "..osssssssssso..",
        "...osssssssso...",
        "....oooooooo....",
        ".....dddddd.....",
        ".....dssssd.....",
    ]
    cv.sprite(hx, hy, rows, pal)
    # round wire glasses: a gold ring around each light lens with one pupil
    for ex in (hx + 4, hx + 8):
        cv.rect(ex, hy + 5, 4, 1, GOLD_D)
        cv.set(ex, hy + 6, GOLD_D)
        cv.set(ex + 3, hy + 6, GOLD_D)
        cv.set(ex + 1, hy + 6, SKY_L)
        cv.set(ex + 2, hy + 6, INK)
        cv.rect(ex + 1, hy + 7, 2, 1, GOLD_D)
    return cv


def koksal_hands(cv, fx, fy, hand_pts, frame):
    """Forearms and hands over the desk top. hand_pts: ((lx, ly), (rx, ry)) screen points of the two hands on the desk."""
    p = PEOPLE['Koksal']
    suit, suit_d = p.top, shade(p.top, 0.78)
    sh_l, sh_r = (fx - 11, fy + 27), (fx + 11, fy + 27)
    for (sx, sy), (x, y), edge in ((sh_l, hand_pts[0], suit_d), (sh_r, hand_pts[1], suit_d)):
        if frame == 'b' and sx < fx:
            x, y = x - 3, y - 1
        cv.poly([(sx - 2, sy), (sx + 2, sy), (x + 2, y - 2), (x - 2, y - 2)], suit)
        cv.line((sx - 3, sy), (x - 3, y - 2), suit_d)
        cv.line((sx + 3, sy), (x + 3, y - 2), edge)
        cv.rect(x - 2, y - 2, 5, 2, WHITE)                       # shirt cuff
        cv.rect(x - 1, y, 3, 2, p.skin)
        cv.rect(x - 1, y + 2, 3, 1, p.skin_d)
    return cv


# ----------------------------------------------------------------------------- busts (40 x 48)
BUST_W, BUST_H = 40, 48


def _bust_base(p, hair_style, accessory=None):
    cv = Canvas(BUST_W, BUST_H)
    cx = 20
    # shoulders
    for y in range(35, 48):
        half = min(8 + int((y - 35) * 1.1), 19)
        cv.rect(cx - half, y, half * 2 + 1, 1, INK)
        cv.rect(cx - half + 1, y, half * 2 - 1, 1, p.top)
    cv.rect(cx - 17, 41, 3, 7, p.top_l)
    cv.rect(cx + 14, 41, 3, 7, p.top_d)
    # neck
    cv.rect(cx - 4, 29, 9, 8, INK)
    cv.rect(cx - 3, 29, 7, 8, p.skin_d)
    # head (18 x 20, rounded)
    hy = 10 if hair_style != 'bun' else 12
    insets = [5, 3, 2, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 2, 3, 5]
    for i, ins in enumerate(insets):
        y = hy + i
        x0, x1 = cx - 9 + ins, cx + 9 - ins
        cv.rect(x0, y, x1 - x0 + 1, 1, INK)
        cv.rect(x0 + 1, y, x1 - x0 - 1, 1, p.skin)
    cv.rect(cx + 6, hy + 4, 2, 11, p.skin_d)
    cv.rect(cx - 9 + 0, hy + 8, 1, 1, INK)
    # face
    for ex in (cx - 6, cx + 3):
        cv.rect(ex, hy + 8, 3, 4, INK)
        cv.set(ex + 1, hy + 8, WHITE)
        cv.rect(ex, hy + 6, 3, 1, p.hair_d)
    cv.rect(cx - 1, hy + 11, 2, 3, p.skin_d)
    cv.rect(cx - 7, hy + 12, 2, 2, p.blush)
    cv.rect(cx + 5, hy + 12, 2, 2, p.blush)
    cv.rect(cx - 2, hy + 15, 5, 1, CORAL_D)
    return cv, cx, hy


def _hair(cv, p, style, cx, hy):
    if style in ('bob', 'ponytail', 'bun'):
        cv.rect(cx - 9, hy, 19, 6, INK)
        cv.rect(cx - 8, hy + 1, 17, 5, p.hair)
        cv.rect(cx - 5, hy + 1, 7, 1, p.hair_l)
        side_len = 15 if style == 'bob' else 9
        for sx in (cx - 9, cx + 9):
            cv.rect(sx, hy, 1, side_len, INK)
        cv.rect(cx - 8, hy + 4, 3, side_len - 4, p.hair)
        cv.rect(cx + 6, hy + 4, 3, side_len - 4, p.hair)
        cv.rect(cx - 8, hy + 5, 2, 1, p.hair_l)
        if style == 'bun':
            cv.rect(cx - 4, hy - 7, 9, 8, INK)
            cv.rect(cx - 5, hy - 5, 11, 5, INK)
            cv.rect(cx - 3, hy - 6, 7, 7, p.hair)
            cv.rect(cx - 4, hy - 4, 9, 4, p.hair)
            cv.rect(cx - 2, hy - 6, 3, 2, p.hair_l)
        if style == 'ponytail':
            for i in range(20):
                w = 7 - min(4, i // 4)
                cv.rect(cx + 8, hy + 3 + i, w, 1, INK)
                cv.rect(cx + 9, hy + 3 + i, w - 2, 1, p.hair)
            cv.rect(cx + 9, hy + 4, 2, 10, p.hair_l)
    elif style == 'messy':
        cv.rect(cx - 9, hy, 19, 6, INK)
        cv.rect(cx - 8, hy + 1, 17, 5, p.hair)
        for tx in (-6, -2, 2, 5):
            cv.rect(cx + tx, hy - 2, 3, 3, INK)
            cv.rect(cx + tx + 1, hy - 1, 1, 2, p.hair)
        cv.rect(cx - 6, hy + 1, 6, 1, p.hair_l)
        cv.rect(cx - 9, hy + 5, 3, 4, p.hair)
        cv.rect(cx + 7, hy + 5, 3, 4, p.hair)
    elif style == 'grey':
        cv.rect(cx - 9, hy, 19, 4, INK)
        cv.rect(cx - 8, hy + 1, 17, 3, p.hair)
        cv.rect(cx - 5, hy + 1, 6, 1, p.hair_l)
        cv.rect(cx - 9, hy + 3, 3, 8, INK)
        cv.rect(cx - 8, hy + 3, 2, 7, p.hair)
        cv.rect(cx + 7, hy + 3, 3, 8, INK)
        cv.rect(cx + 7, hy + 3, 2, 7, p.hair)
        cv.rect(cx - 4, hy + 4, 9, 1, p.skin)                    # receding hairline
        cv.rect(cx - 6, hy + 5, 2, 1, p.skin)


def _glasses(cv, cx, hy, p):
    for ex in (cx - 7, cx + 2):
        cv.rect(ex, hy + 7, 6, 6, INK)
        cv.rect(ex + 1, hy + 8, 4, 4, p.skin)
        cv.rect(ex + 2, hy + 9, 2, 3, INK)
        cv.set(ex + 2, hy + 9, WHITE)
        cv.set(ex + 1, hy + 8, SKY_L)
    cv.rect(cx - 1, hy + 9, 2, 1, INK)
    cv.rect(cx - 9, hy + 9, 2, 1, INK)
    cv.rect(cx + 8, hy + 9, 2, 1, INK)


def bust(name):
    """A 40 x 48 head-and-shoulders portrait for character cards."""
    if name == 'Tekir':
        # same cast as the standing Tekir Abi: grey hair, moustache, slate vest over a white shirt, a tea glass
        p = Person(skin=hexc('#f0b890'), hair=hexc('#aeb2b9'), hair_l=hexc('#d2d5da'), top=hexc('#486a87'))
        cv, cx, hy = _bust_base(p, 'grey')
        _hair(cv, p, 'grey', cx, hy)
        cv.rect(cx - 5, hy + 15, 11, 3, hexc('#5b4636'))
        cv.rect(cx - 2, hy + 14, 5, 1, hexc('#5b4636'))
        cv.rect(cx - 7, hy + 6, 4, 1, hexc('#d2d5da'))
        cv.rect(cx + 3, hy + 6, 4, 1, hexc('#d2d5da'))
        cv.poly([(cx - 6, 36), (cx + 6, 36), (cx, 46)], WHITE, INK)
        cv.rect(cx - 1, 36, 3, 3, CORAL)
        cv.rect(cx, 39, 1, 7, CORAL_D)
        # tea glass in the lower right corner
        cv.rect(30, 38, 7, 9, INK)
        cv.rect(31, 39, 5, 7, CORAL_D)
        cv.rect(31, 39, 5, 1, SKY_L)
        cv.rect(32, 40, 1, 4, hexc('#a85a3a'))
        cv.rect(29, 46, 9, 2, WOOD_D)
        return cv
    p = PEOPLE[name]
    style = {'Nermin': 'bob', 'Cem': 'messy', 'Elif': 'ponytail', 'Derya': 'bun', 'Koksal': 'grey'}[name]
    cv, cx, hy = _bust_base(p, style)
    _hair(cv, p, style, cx, hy)
    if name == 'Nermin':
        cv.poly([(cx - 5, 35), (cx + 5, 35), (cx, 44)], CREAM, INK)
        cv.rect(cx + 8, hy + 4, 2, 6, GOLD)                        # pencil behind the ear
        cv.rect(cx + 8, hy + 3, 2, 1, CORAL_D)
        cv.rect(2, 37, 11, 11, INK)                                # calculator in the corner
        cv.rect(3, 38, 9, 9, CREAM_D)
        cv.rect(4, 39, 7, 3, SAGE)
        for r in range(2):
            for c in range(3):
                cv.rect(4 + c * 3, 43 + r * 2, 2, 1, SLATE_L)
    elif name == 'Cem':
        cv.rect(cx - 10, hy - 5, 21, 2, INK)                       # headphones over the hair
        cv.rect(cx - 11, hy - 4, 2, 11, INK)
        cv.rect(cx + 10, hy - 4, 2, 11, INK)
        cv.rect(cx - 8, hy - 5, 5, 1, SLATE_L)
        cv.rect(cx - 13, hy + 6, 4, 8, INK)
        cv.rect(cx + 9, hy + 6, 4, 8, INK)
        cv.rect(cx - 12, hy + 7, 2, 6, CORAL)
        cv.rect(cx + 10, hy + 7, 2, 6, CORAL_D)
        cv.rect(2, 39, 3, 9, CORAL)                                # cable loop
        cv.rect(33, 41, 5, 7, FROST)
        cv.rect(33, 41, 5, 1, INK)
        cv.rect(34, 43, 2, 2, CORAL_D)
    elif name == 'Elif':
        cv.rect(cx - 5, 35, 11, 4, WHITE)
        # headset
        cv.rect(cx - 10, hy - 2, 21, 2, INK)
        cv.rect(cx - 11, hy - 1, 2, 12, INK)
        cv.rect(cx + 10, hy - 1, 2, 9, INK)
        cv.rect(cx - 12, hy + 8, 4, 7, INK)
        cv.rect(cx - 11, hy + 9, 2, 5, CORAL)
        cv.rect(cx - 10, hy + 15, 1, 3, INK)
        cv.rect(cx - 9, hy + 18, 6, 1, INK)
        cv.rect(cx - 5, hy + 16, 3, 3, INK)
        cv.set(cx - 5, hy + 16, CORAL)
    elif name == 'Derya':
        cv.poly([(cx - 4, 35), (cx + 4, 35), (cx, 42)], CREAM, INK)
        cv.rect(cx + 9, 40, 2, 2, GOLD)
        cv.rect(2, 36, 13, 12, INK)                                # clipboard
        cv.rect(3, 37, 11, 11, WOOD)
        cv.rect(4, 40, 9, 8, WHITE)
        cv.rect(6, 37, 5, 3, GOLD_D)
        for r in (41, 43, 45):
            cv.rect(5, r, 7, 1, SLATE_L)
    elif name == 'Koksal':
        cv.poly([(cx - 6, 35), (cx + 6, 35), (cx, 47)], WHITE, INK)
        cv.rect(cx - 1, 37, 3, 11, hexc('#7fa6c9'))
        cv.rect(cx - 1, 36, 3, 2, hexc('#5d86ab'))
        cv.rect(cx + 9, 42, 5, 3, WHITE)                            # pocket square
        _glasses(cv, cx, hy, p)
        cv.rect(cx - 9, hy + 12, 1, 2, p.hair)
        cv.rect(2, 41, 12, 7, INK)                                 # folder in the corner
        cv.rect(3, 42, 10, 6, SAGE)
        cv.rect(3, 42, 4, 1, SAGE_D)
    return cv
