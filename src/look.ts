/** Character appearance: shared by the founder, employees and the creator screen. Cosmetic only. */

/** 'm' man (broad, square shoulders), 'f' woman (narrow shoulders, waist). Each has its own hairstyles, beards, headscarves and garments. */
export type LookStyle = 'm' | 'f'
export type LookSkin = 1 | 2 | 3 | 4 | 5 | 6

export interface Look {
  style: LookStyle
  skin: LookSkin
  hair: number // index into HAIR_COLORS (also brows and beard)
  hairstyle: number // index into HAIRSTYLE_LABELS
  outfit: number // index into OUTFIT_COLORS
  glasses: boolean
  // Look v2 (December 2026). Older saves lack them; lookOf fills values that keep the old appearance.
  pattern: number // index into PATTERN_LABELS (0 = plain)
  top: number // index into TOP_LABELS
  brows: number // index into BROW_LABELS
  beard: number // index into BEARD_LABELS (0 = none)
  scarf: number // 0 = none, otherwise 1 + index into SCARF_COLORS
  frame: number // index into FRAME_LABELS (used while glasses is on)
  accessory: number // index into ACCESSORY_LABELS (0 = none)
}

export const SKIN_COLORS = ['#f0b890', '#d39a70', '#9a6847', '#f1d6b8', '#b57e57', '#6e4630'] as const
export const SKIN_LABELS = ['Açık', 'Buğday', 'Koyu', 'Çok açık', 'Esmer', 'Çok koyu'] as const
/** Swatch order from the lightest to the darkest (indices into SKIN_COLORS). */
export const SKIN_ORDER = [3, 0, 1, 4, 2, 5] as const
export const HAIR_COLORS = ['#6b3f2a', '#3d2a22', '#1f2228', '#b78d4f', '#9a5a3c', '#a0785a', '#8d8a86', '#d9d5cd'] as const
export const HAIR_LABELS = ['Kahve', 'Koyu kahve', 'Siyah', 'Sarı', 'Kızıl', 'Kumral', 'Kır', 'Beyaz'] as const
export const HAIRSTYLE_LABELS = ['Klasik', 'Yana taralı', 'Kıvırcık', 'Topuz', 'Uzun', 'Kısa', 'Omuz hizası', 'Kel', 'At kuyruğu'] as const
export const BROW_LABELS = ['Doğal', 'Kalın', 'İnce'] as const
export const BEARD_LABELS = ['Yok', 'Bıyık', 'Keçi sakalı', 'Kirli sakal', 'Tam sakal'] as const
export const SCARF_COLORS = ['#8e4a52', '#424a63', '#c9b79c', '#6f8f6a', '#b07e82', '#5e9fa8'] as const
export const SCARF_LABELS = ['Bordo', 'Lacivert', 'Bej', 'Yeşil', 'Gül', 'Turkuaz'] as const
export const OUTFIT_COLORS = ['#5e9fa8', '#e6ebec', '#6a8ab0', '#6f8f6a', '#b07e82', '#424a63', '#8e4a52', '#c09a4a', '#8a8f96'] as const
export const OUTFIT_LABELS = ['Turkuaz', 'Beyaz', 'Mavi', 'Yeşil', 'Gül', 'Lacivert', 'Bordo', 'Hardal', 'Gri'] as const
export const PATTERN_LABELS = ['Düz', 'İnce çizgili', 'Ekoseli', 'Yatay çizgili', 'Baklava desenli', 'Puantiyeli', 'Çapraz çizgili'] as const
export const TOP_LABELS = ['Gömlek ve kravat', 'Bluz', 'Gömlek', 'Kazak', 'Ceket', 'Takım elbise'] as const
export const FRAME_LABELS = ['İnce çerçeve', 'Kalın çerçeve', 'Altın çerçeve', 'Güneş gözlüğü'] as const
export const ACCESSORY_LABELS = ['Yok', 'Kulaklık', 'Kulakta kalem', 'Yaka kartı', 'İnci kolye', 'Altın rozet'] as const

// ---------------------------------------------------------------- what each body may wear
/** Hairstyles offered for each body, in the creator's order (indices into HAIRSTYLE_LABELS). 6 is an old save's bob: women show it as 0. */
export const HAIRSTYLES_BY_STYLE: Record<LookStyle, readonly number[]> = { m: [0, 1, 5, 2, 7], f: [0, 1, 2, 4, 3, 8] }
/** Garments offered for each body (indices into TOP_LABELS). */
export const TOPS_BY_STYLE: Record<LookStyle, readonly number[]> = { m: [0, 2, 3, 4, 5], f: [1, 2, 3, 4, 5] }
/** Accessories offered for each body (indices into ACCESSORY_LABELS). */
export const ACCESSORIES_BY_STYLE: Record<LookStyle, readonly number[]> = { m: [0, 1, 2, 3, 5], f: [0, 1, 2, 3, 4, 5] }

/** A label that reads right for that body: a woman's classic hair is the shoulder-length cut, her suit a two-piece. */
export function hairstyleLabel(style: LookStyle, index: number): string {
  return style === 'f' && index === 0 ? 'Omuz hizası' : HAIRSTYLE_LABELS[index]
}
export function topLabel(style: LookStyle, index: number): string {
  return style === 'f' && index === 5 ? 'Tayyör' : TOP_LABELS[index]
}

// A part the other body wears is swapped for the nearest one of this body (old saves, switching body in the creator).
const MALE_HAIR_FOR: Record<number, number> = { 3: 5, 4: 1, 6: 0, 8: 5 }
const FEMALE_HAIR_FOR: Record<number, number> = { 5: 0, 6: 0, 7: 0 }

/** The same look with only this body's parts: no beard on a woman, no headscarf on a man, and each body's own hair and garments. */
export function fitLook(look: Look): Look {
  const male = look.style === 'm'
  const own = HAIRSTYLES_BY_STYLE[look.style]
  const hairstyle = own.includes(look.hairstyle) ? look.hairstyle : ((male ? MALE_HAIR_FOR : FEMALE_HAIR_FOR)[look.hairstyle] ?? 0)
  const top = TOPS_BY_STYLE[look.style].includes(look.top) ? look.top : male ? 0 : 1
  const accessory = ACCESSORIES_BY_STYLE[look.style].includes(look.accessory) ? look.accessory : 0
  const beard = male ? look.beard : 0
  const scarf = male ? 0 : look.scarf
  if (hairstyle === look.hairstyle && top === look.top && accessory === look.accessory && beard === look.beard && scarf === look.scarf) return look
  return { ...look, hairstyle, top, accessory, beard, scarf }
}

/** The head sprite under the hair overlays: 'f' has the shoulder-length hair drawn in, 'm' is the bare short-hair head.
 * A woman's bob, side part and curls sit on the shoulder-length head; buns, long hair and ponytails on the bare one. */
export function headStyleOf(look: Pick<Look, 'style' | 'hairstyle' | 'scarf'>): LookStyle {
  if (look.scarf) return 'm'
  if (look.style === 'f') return [0, 1, 2, 6].includes(look.hairstyle) ? 'f' : 'm'
  return look.hairstyle === 6 ? 'f' : 'm'
}

// ---------------------------------------------------------------- locked items
export type LookPart = 'top' | 'frame' | 'accessory'
export interface LookLock { part: LookPart; index: number; label: string; kase?: number; level?: number }

/** Items that need something first: a Kaşe price (the Kaşe shop) or an office level. */
export const LOOK_LOCKS: readonly LookLock[] = [
  { part: 'top', index: 5, label: 'Takım elbise', level: 4 },
  { part: 'frame', index: 2, label: 'Altın çerçeve', kase: 10 },
  { part: 'accessory', index: 5, label: 'Altın rozet', kase: 15 },
]

/** Kaşe items have no wallet yet: they can be tried on in the creator but not kept. */
export const KASE_WALLET_OPEN = false

export function lockOf(part: LookPart, index: number): LookLock | undefined {
  return LOOK_LOCKS.find((lock) => lock.part === part && lock.index === index)
}

/** The locks this look still hits, given the office level (a level lock opens on that floor). */
export function lockedIn(look: Look, officeLevel: number): LookLock[] {
  return LOOK_LOCKS.filter((lock) => {
    if (lock.part === 'frame' ? !(look.glasses && look.frame === lock.index) : look[lock.part] !== lock.index) return false
    if (lock.kase !== undefined) return !KASE_WALLET_OPEN
    return officeLevel < (lock.level ?? 0)
  })
}

/** The same look with every locked choice set back to its default. */
export function withoutLocks(look: Look, officeLevel: number): Look {
  let next = look
  for (const lock of lockedIn(look, officeLevel)) next = { ...next, [lock.part]: lock.part === 'top' ? (look.style === 'f' ? 1 : 0) : 0 }
  return next
}

// ---------------------------------------------------------------- defaults and migration
export const DEFAULT_LOOK: Look = { style: 'f', skin: 1, hair: 1, hairstyle: 0, outfit: 0, glasses: false, pattern: 1, top: 1, brows: 0, beard: 0, scarf: 0, frame: 0, accessory: 0 }

/** Köksal Bey's former generic look. He is drawn from his own sprites now; this only identifies him for Avatar's preloading (src/app/usePreloadPeople.ts) until that hook asks for his bust by name. */
export const GOKSEL_LOOK: Look = { style: 'm', skin: 2, hair: 6, hairstyle: 1, outfit: 5, glasses: true, pattern: 6, top: 5, brows: 1, beard: 1, scarf: 0, frame: 1, accessory: 0 }

export type LooseLook = { style: LookStyle; skin: number; hair?: number; hairstyle?: number; outfit?: number; glasses?: boolean } & Partial<Record<'pattern' | 'top' | 'brows' | 'beard' | 'scarf' | 'frame' | 'accessory', number>>

const inRange = (value: unknown, max: number): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) < max

/** A full look from a saved profile; older saves lack hair, outfit and glasses, and every v2 part. */
export function lookOf(source: LooseLook): Look {
  const style: LookStyle = source.style === 'm' ? 'm' : 'f'
  const outfit = inRange(source.outfit, OUTFIT_COLORS.length) ? source.outfit : 0
  return fitLook({
    style,
    skin: (inRange(source.skin - 1, SKIN_COLORS.length) ? source.skin : 1) as LookSkin,
    hair: inRange(source.hair, HAIR_COLORS.length) ? source.hair : style === 'm' ? 0 : 1,
    hairstyle: inRange(source.hairstyle, HAIRSTYLE_LABELS.length) ? source.hairstyle : 0,
    outfit,
    glasses: source.glasses === true,
    // Before v2 every outfit colour had its own pattern (colour i wore pattern i + 1).
    pattern: inRange(source.pattern, PATTERN_LABELS.length) ? source.pattern : Math.min(outfit, 5) + 1,
    top: inRange(source.top, TOP_LABELS.length) ? source.top : style === 'f' ? 1 : 0,
    brows: inRange(source.brows, BROW_LABELS.length) ? source.brows : 0,
    beard: inRange(source.beard, BEARD_LABELS.length) ? source.beard : 0,
    scarf: inRange(source.scarf, SCARF_COLORS.length + 1) ? source.scarf : 0,
    frame: inRange(source.frame, FRAME_LABELS.length) ? source.frame : 0,
    accessory: inRange(source.accessory, ACCESSORY_LABELS.length) ? source.accessory : 0,
  })
}

const LOOK_RANGES = {
  skin: SKIN_COLORS.length, hair: HAIR_COLORS.length, hairstyle: HAIRSTYLE_LABELS.length, outfit: OUTFIT_COLORS.length,
  pattern: PATTERN_LABELS.length, top: TOP_LABELS.length, brows: BROW_LABELS.length, beard: BEARD_LABELS.length,
  scarf: SCARF_COLORS.length + 1, frame: FRAME_LABELS.length, accessory: ACCESSORY_LABELS.length,
} as const
export type LookIndexKey = keyof typeof LOOK_RANGES
export const LOOK_V2_KEYS = ['pattern', 'top', 'brows', 'beard', 'scarf', 'frame', 'accessory'] as const

export const isLookIndex = Object.fromEntries(
  (Object.keys(LOOK_RANGES) as LookIndexKey[]).map((key) => [key, (value: unknown): value is number => inRange(value, LOOK_RANGES[key])]),
) as Record<LookIndexKey, (value: unknown) => value is number>

/** A stored look (employee saves): every key present and in range. */
export function isLook(value: unknown): value is Look {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const look = value as Record<string, unknown>
  const keys = Object.keys(look)
  const expected = ['style', 'glasses', ...Object.keys(LOOK_RANGES)]
  if (keys.length !== expected.length || !expected.every((key) => keys.includes(key))) return false
  return (look.style === 'm' || look.style === 'f') && typeof look.glasses === 'boolean' &&
    isLookIndex.skin((look.skin as number) - 1) && (Object.keys(LOOK_RANGES) as LookIndexKey[]).every((key) => key === 'skin' || isLookIndex[key](look[key]))
}

const pick = (rand: () => number, n: number) => Math.floor(rand() * n)

/** A random look without locked items; `body` keeps the body (the creator's dice keep the chosen one). */
export function randomLook(rand: () => number, body?: LookStyle): Look {
  const roll = rand()
  const style: LookStyle = body ?? (roll < 0.5 ? 'm' : 'f')
  const glasses = rand() < 0.35
  const hairstyles = HAIRSTYLES_BY_STYLE[style].filter((index) => index !== 7 || rand() < 0.5) // bald only now and then
  const hairstyle = hairstyles[pick(rand, hairstyles.length)]
  const look: Look = {
    style,
    skin: (1 + pick(rand, SKIN_COLORS.length)) as LookSkin,
    hair: rand() < 0.15 ? 6 + pick(rand, 2) : pick(rand, 6),
    hairstyle,
    outfit: pick(rand, OUTFIT_COLORS.length),
    glasses,
    pattern: rand() < 0.4 ? 0 : pick(rand, PATTERN_LABELS.length),
    top: style === 'f' ? [1, 2, 3, 4][pick(rand, 4)] : [0, 2, 3, 4][pick(rand, 4)],
    brows: pick(rand, BROW_LABELS.length),
    beard: style === 'm' && rand() < 0.45 ? 1 + pick(rand, BEARD_LABELS.length - 1) : 0,
    scarf: style === 'f' && rand() < 0.2 ? 1 + pick(rand, SCARF_COLORS.length) : 0,
    frame: glasses ? [0, 1, 3][pick(rand, 3)] : 0,
    accessory: rand() < 0.3 ? (style === 'f' ? [1, 2, 3, 4] : [1, 2, 3])[pick(rand, style === 'f' ? 4 : 3)] : 0,
  }
  return fitLook(look)
}

export const FEMALE_FIRST_NAMES: ReadonlySet<string> = new Set(['Ayşe', 'Elif', 'Zeynep', 'Selin', 'Ece', 'Gizem', 'Naz', 'Pınar', 'Nermin', 'Derya'])

/** The body a name stands for: the first name decides. A person's gender in the rules is this body (see portfolio/people.ts). */
const bodies = new Map<string, LookStyle>()
/** The body follows the first name. Called for every person in every rule pass, so the answers are kept. */
export function bodyOfName(name: string): LookStyle {
  let body = bodies.get(name)
  if (body === undefined) {
    const space = name.indexOf(' ')
    body = FEMALE_FIRST_NAMES.has(space < 0 ? name : name.slice(0, space)) ? 'f' : 'm'
    bodies.set(name, body)
  }
  return body
}

/** A stable look for an employee, derived from the name (the first name picks the body). Saved looks win (see lookFor). */
export function employeeLook(name: string): Look {
  let hash = 0
  for (const char of name) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) % 99_991
  const style = bodyOfName(name)
  // The first five fields keep their pre-v2 formulas so existing employees keep their faces; the v2 parts are added on top.
  const outfit = Math.floor(hash / 13) % 6
  const hairstyle = Math.floor(hash / 19) % 5
  const beardRoll = Math.floor(hash / 37) % 6
  return fitLook({
    style,
    skin: ((hash % 4) + 1) as LookSkin,
    hair: Math.floor(hash / 7) % 5,
    hairstyle,
    outfit,
    glasses: Math.floor(hash / 29) % 4 === 0,
    pattern: outfit + 1,
    top: style === 'f' ? [1, 1, 2, 3][Math.floor(hash / 43) % 4] : [0, 0, 2, 3, 4][Math.floor(hash / 43) % 5],
    brows: Math.floor(hash / 47) % BROW_LABELS.length,
    beard: style === 'm' && beardRoll < 4 ? beardRoll + 1 : 0,
    scarf: style === 'f' && Math.floor(hash / 53) % 5 === 0 ? 1 + (Math.floor(hash / 59) % SCARF_COLORS.length) : 0,
    frame: Math.floor(hash / 61) % 2,
    accessory: [0, 0, 1, 2, 3, 4][Math.floor(hash / 67) % 6],
  })
}

/** A person's look: the one picked in the creator if saved, otherwise the stable one from the name. */
export function lookFor(person: { name: string; look?: Look }): Look {
  return person.look ? fitLook(person.look) : employeeLook(person.name)
}

/** Ages at which the founder's hair turns grey, white, and reading glasses appear (cosmetic only). */
export const AGEING = { grey: 50, glasses: 55, white: 65 } as const
const GREY_HAIR = 6
const WHITE_HAIR = 7

/** The founder's look at an age: greying hair from AGEING.grey, glasses from AGEING.glasses, white hair from AGEING.white. */
export function agedLook(look: Look, age: number): Look {
  const hair = age >= AGEING.white ? WHITE_HAIR : age >= AGEING.grey && look.hair !== WHITE_HAIR ? GREY_HAIR : look.hair
  const glasses = look.glasses || age >= AGEING.glasses
  return hair === look.hair && glasses === look.glasses ? look : { ...look, hair, glasses }
}
