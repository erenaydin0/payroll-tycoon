import { useRef, useState } from 'react'
import Avatar from './Avatar'
import {
  ACCESSORIES_BY_STYLE, ACCESSORY_LABELS, BEARD_LABELS, BROW_LABELS, FRAME_LABELS, HAIR_COLORS, HAIR_LABELS, HAIRSTYLES_BY_STYLE, OUTFIT_COLORS, OUTFIT_LABELS,
  PATTERN_LABELS, SCARF_COLORS, SCARF_LABELS, SKIN_COLORS, SKIN_LABELS, SKIN_ORDER, TOPS_BY_STYLE,
  fitLook, hairstyleLabel, lockedIn, randomLook, topLabel, withoutLocks, type Look, type LookLock, type LookPart, type LookSkin, type LookStyle,
} from './look'

type Tab = 'face' | 'hair' | 'outfit' | 'extra'
const TABS: readonly [Tab, string][] = [['face', 'Yüz'], ['hair', 'Saç'], ['outfit', 'Kıyafet'], ['extra', 'Aksesuar']]

type Props = {
  look: Look
  onChange: (look: Look) => void
  /** Who is being dressed: the founder or an employee (only the wording changes). */
  who?: 'founder' | 'employee'
  /** The office floor: some items open on a higher floor. */
  officeLevel?: number
}

/** Locked choices cannot be kept: the caller disables its save button while this is true. */
export function hasLocks(look: Look, officeLevel = 1): boolean {
  return lockedIn(look, officeLevel).length > 0
}

const lockText = (lock: LookLock) => (lock.kase !== undefined ? `${lock.kase} Kaşe` : `${lock.level}. kat`)

function Swatches({ title, colors, labels, value, onPick, order, none }: { title: string; colors: readonly string[]; labels: readonly string[]; value: number; onPick: (index: number) => void; order?: readonly number[]; none?: boolean }) {
  const indices = order ?? colors.map((_, i) => i)
  return (
    <div className="creator-field">
      <span className="creator-label">{title}<small>{value < 0 ? 'Yok' : labels[value]}</small></span>
      <div className="creator-swatches" role="radiogroup" aria-label={title}>
        {none && <button type="button" role="radio" aria-checked={value < 0} aria-label={`${title}: Yok`} title="Yok" onClick={() => onPick(-1)}><i className="swatch-none" /></button>}
        {indices.map((index) => (
          <button key={index} type="button" role="radio" aria-checked={value === index} aria-label={`${title}: ${labels[index]}`} title={labels[index]} onClick={() => onPick(index)}><i style={{ backgroundColor: colors[index] }} /></button>
        ))}
      </div>
    </div>
  )
}

/** A row of picture tiles: each shows the character wearing that option. `options` limits and orders the indices shown. */
function Tiles({ title, labels, value, preview, onPick, part, officeLevel, crop = 'head', note, options }: {
  title: string; labels: readonly string[] | ((index: number) => string); value: number; preview: (index: number) => Look; onPick: (index: number) => void
  part?: LookPart; officeLevel: number; crop?: 'head' | 'portrait'; note?: string; options?: readonly number[]
}) {
  const labelOf = (index: number) => (typeof labels === 'function' ? labels(index) : labels[index])
  const indices = options ?? (typeof labels === 'function' ? [] : labels.map((_, i) => i))
  return (
    <div className="creator-field">
      <span className="creator-label">{title}<small>{labelOf(value)}</small></span>
      {note && <p className="creator-note">{note}</p>}
      <div className={`creator-tiles creator-tiles--${crop}`} role="radiogroup" aria-label={title}>
        {indices.map((index) => {
          const label = labelOf(index)
          const lock = part ? lockedIn(preview(index), officeLevel).find((l) => l.part === part) : undefined
          return (
            <button key={index} type="button" role="radio" aria-checked={value === index} className={lock ? 'is-locked' : ''} onClick={() => onPick(index)}>
              <Avatar look={preview(index)} scale={2} crop={crop} label={label} />
              <span>{label}</span>
              {lock && <b className="creator-lock">🔒 {lockText(lock)}</b>}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function Chips({ title, labels, value, onPick, className = '' }: { title: string; labels: readonly string[]; value: number; onPick: (index: number) => void; className?: string }) {
  return (
    <div className="creator-field">
      <span className="creator-label">{title}</span>
      <div className={`creator-chips ${className}`.trim()} role="radiogroup" aria-label={title}>
        {labels.map((label, index) => (
          <button key={label} type="button" role="radio" aria-checked={value === index} onClick={() => onPick(index)}>
            <i data-pattern={className ? index : undefined} />{label}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Layered character creator: a live preview over four tabs (face, hair, outfit, accessories), random and undo. */
export default function CharacterCreator({ look, onChange, who = 'founder', officeLevel = 1 }: Props) {
  const [tab, setTab] = useState<Tab>('face')
  const history = useRef<Look[]>([])
  const [, setDepth] = useState(0)
  const change = (next: Look) => {
    history.current = [...history.current.slice(-19), look]
    setDepth(history.current.length)
    onChange(next)
  }
  const set = <K extends keyof Look>(key: K, value: Look[K]) => change({ ...look, [key]: value })
  const undo = () => {
    const previous = history.current.pop()
    setDepth(history.current.length)
    if (previous) onChange(previous)
  }
  // Each body keeps its own parts: switching swaps the other body's hair, beard, scarf and garment for the nearest own one.
  const setBody = (style: LookStyle) => { if (style !== look.style) change(fitLook({ ...look, style })) }
  const male = look.style === 'm'
  const locks = lockedIn(look, officeLevel)
  const with_ = (patch: Partial<Look>) => ({ ...look, ...patch })

  return (
    <section className="creator" aria-label={who === 'founder' ? 'Kurucu karakteri' : 'Çalışan görünümü'}>
      <div className="creator-head">
      <div className="creator-stage">
        <div className="creator-preview"><Avatar look={look} alive scale={4} label={who === 'founder' ? 'Kurucu önizlemesi' : 'Çalışan önizlemesi'} /></div>
        <div className="creator-actions">
          <button type="button" className="chip" onClick={() => change(randomLook(Math.random, look.style))}>🎲 Rastgele</button>
          <button type="button" className="chip" onClick={undo} disabled={history.current.length === 0}>↶ Geri al</button>
          {/* An employee's body is their gender, which the incentive rules read (SET_EMPLOYEE_LOOK: BODY_FIXED); the founder may still change it. */}
          {who === 'founder' && <div className="segmented creator-body" role="radiogroup" aria-label="Cinsiyet">
            {([['f', 'Kadın'], ['m', 'Erkek']] as const).map(([value, label]) => (
              <button key={value} type="button" role="radio" aria-checked={look.style === value} onClick={() => setBody(value)}>{label}</button>
            ))}
          </div>}
        </div>
      </div>

      <div className="creator-tabs" role="tablist" aria-label="Görünüm bölümleri">
        {TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      </div>

      <div className="creator-panel" role="tabpanel">
        {tab === 'face' && (
          <>
            <Swatches title="Ten rengi" colors={SKIN_COLORS} labels={SKIN_LABELS} order={SKIN_ORDER} value={look.skin - 1} onPick={(i) => set('skin', (i + 1) as LookSkin)} />
            <Chips title="Kaş" labels={BROW_LABELS} value={look.brows} onPick={(i) => set('brows', i)} />
            {male && <Tiles title="Sakal ve bıyık" labels={BEARD_LABELS} value={look.beard} preview={(beard) => with_({ beard })} onPick={(i) => set('beard', i)} officeLevel={officeLevel} />}
          </>
        )}
        {tab === 'hair' && (
          <>
            <Swatches title="Saç rengi" colors={HAIR_COLORS} labels={HAIR_LABELS} value={look.hair} onPick={(i) => set('hair', i)} />
            <Tiles title="Saç şekli" labels={(i) => hairstyleLabel(look.style, i)} options={HAIRSTYLES_BY_STYLE[look.style]} value={look.hairstyle} preview={(hairstyle) => with_({ hairstyle, scarf: 0 })} onPick={(i) => change(with_({ hairstyle: i, scarf: 0 }))} officeLevel={officeLevel} note={look.scarf ? 'Başörtüsü saçı örtüyor; bir saç şekli seçersen başörtüsü çıkar.' : undefined} />
            {!male && <Swatches title="Başörtüsü" colors={SCARF_COLORS} labels={SCARF_LABELS} value={look.scarf - 1} none onPick={(i) => set('scarf', i + 1)} />}
          </>
        )}
        {tab === 'outfit' && (
          <>
            <Tiles title="Kıyafet" labels={(i) => topLabel(look.style, i)} options={TOPS_BY_STYLE[look.style]} value={look.top} part="top" crop="portrait" preview={(top) => with_({ top })} onPick={(i) => set('top', i)} officeLevel={officeLevel} />
            <Swatches title="Renk" colors={OUTFIT_COLORS} labels={OUTFIT_LABELS} value={look.outfit} onPick={(i) => set('outfit', i)} />
            <Chips title="Desen" labels={PATTERN_LABELS} value={look.pattern} onPick={(i) => set('pattern', i)} className="creator-patterns" />
          </>
        )}
        {tab === 'extra' && (
          <>
            <Tiles title="Gözlük" labels={['Yok', ...FRAME_LABELS]} value={look.glasses ? look.frame + 1 : 0} part="frame" preview={(i) => with_(i === 0 ? { glasses: false } : { glasses: true, frame: i - 1 })}
              onPick={(i) => change(with_(i === 0 ? { glasses: false } : { glasses: true, frame: i - 1 }))} officeLevel={officeLevel} />
            <Tiles title="Aksesuar" labels={ACCESSORY_LABELS} options={ACCESSORIES_BY_STYLE[look.style]} value={look.accessory} part="accessory" crop="portrait" preview={(accessory) => with_({ accessory })} onPick={(i) => set('accessory', i)} officeLevel={officeLevel} />
          </>
        )}
      </div>

      {locks.length > 0 && (
        <div className="creator-locks" role="status">
          {locks.map((lock) => (
            <p key={lock.label}>🔒 <strong>{lock.label}</strong> · {lock.kase !== undefined ? `${lock.kase} Kaşe. Kaşe vitrini açılınca alınır; şimdilik yalnızca üstünde deniyorsun.` : `${lock.level}. katta açılır; şimdilik yalnızca üstünde deniyorsun.`}</p>
          ))}
          <button type="button" className="chip" onClick={() => change(withoutLocks(look, officeLevel))}>Kilitli parçaları çıkar</button>
        </div>
      )}
    </section>
  )
}
