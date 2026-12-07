/**
 * Dev server only (?gallery): every office drawing, character and sector icon on one page,
 * so new art can be checked without playing a game to that point. Production builds leave it out.
 */
import { useState } from 'react'
import './Gallery.css'
import OfficeScene, { type SceneGear } from './OfficeScene'
import Avatar from './Avatar'
import SectorIcon, { BY_SECTOR } from './SectorIcon'
import { ACCESSORIES_BY_STYLE, ACCESSORY_LABELS, BEARD_LABELS, BROW_LABELS, DEFAULT_LOOK, FRAME_LABELS, HAIRSTYLES_BY_STYLE, HAIR_LABELS, OUTFIT_LABELS, PATTERN_LABELS, SCARF_LABELS, SKIN_LABELS, TOPS_BY_STYLE, employeeLook, hairstyleLabel, topLabel, type Look } from './look'
import { CANDIDATE_NAMES, OFFICE_NAMES, type OfficeLevel } from './portfolio'
import { DECOR_IDS } from './shop'
import { CAST } from './cast'
import { spriteScale } from './sceneFit'
import { useDevicePixelRatio } from './useDevicePixelRatio'

type Fill = 'empty' | 'half' | 'full'
type Scene = { key: string; title: string; level: OfficeLevel; view?: 'payroll' | 'dev' | 'branch' }

const SCENES: Scene[] = [
  ...([1, 2, 3, 4, 5] as OfficeLevel[]).map((level) => ({ key: `L${level}`, title: `L${level} · ${OFFICE_NAMES[level]}`, level })),
  { key: 'L5-dev', title: 'L5 · Yazılım ofisi', level: 5, view: 'dev' },
  { key: 'L5-branch', title: 'L5 · Şube', level: 5, view: 'branch' },
]
const PEOPLE = CANDIDATE_NAMES.slice(0, 12).map((name, i) => ({ id: `g${i}`, name }))

function teamFor(level: OfficeLevel, fill: Fill) {
  const cap = level === 1 ? 0 : level === 2 ? 4 : level === 3 ? 8 : 12
  const count = fill === 'empty' ? 0 : fill === 'half' ? Math.ceil(cap / 2) : cap
  return PEOPLE.slice(0, count)
}

const ALL_PIECES: SceneGear['pieces'] = ['keyboard', 'monitor', 'headset', 'chair', 'standing']
const GEAR_SETS: { key: string; label: string; gear: SceneGear }[] = [
  { key: 'none', label: 'Bilgisayar yok', gear: { computer: 'none', pieces: [] } },
  { key: 'used', label: 'İkinci el dizüstü', gear: { computer: 'used', pieces: [] } },
  { key: 'new', label: 'Yeni dizüstü', gear: { computer: 'new', pieces: [] } },
  { key: 'keyboard', label: 'Klavye ve mouse', gear: { computer: 'new', pieces: ['keyboard'] } },
  { key: 'monitor', label: 'İkinci monitör', gear: { computer: 'new', pieces: ['monitor'] } },
  { key: 'headset', label: 'Kulaklık', gear: { computer: 'new', pieces: ['headset'] } },
  { key: 'chair', label: 'Ergonomik koltuk', gear: { computer: 'new', pieces: ['chair'] } },
  { key: 'standing', label: 'Ayakta masa', gear: { computer: 'new', pieces: ['standing'] } },
  { key: 'full', label: 'Tam set', gear: { computer: 'new', pieces: ALL_PIECES } },
]
const GEAR_CHOICES: Record<string, SceneGear | undefined> = {
  unknown: undefined,
  none: GEAR_SETS[0].gear,
  used: { computer: 'used', pieces: ['keyboard', 'headset'] },
  new: GEAR_SETS[2].gear,
  full: GEAR_SETS[8].gear,
}

/** One desk cut out of the second floor's scene, at 1x or 2x, so every piece can be checked up close. */
function GearDesk({ gear, zoom: requested }: { gear: SceneGear; zoom: number }) {
  const canvas = { w: 290, x: 112 - 56, y: 70 - 14 }
  // Whole device pixels per art pixel (the floor is stored at 2x, so an even count), like Avatar: every length below is then whole too.
  const zoom = spriteScale(requested, useDevicePixelRatio(), 2)
  return (
    <div className="gallery__gear-desk" style={{ width: 100 * zoom, height: 90 * zoom }}>
      <div style={{ width: canvas.w * zoom, marginLeft: -canvas.x * zoom, marginTop: -canvas.y * zoom }}>
        <OfficeScene progress={0.4} completed={false} month={12} level={2} founderName="Kurucu" employees={[]} employeeIds={[]} founderGear={gear} caption={false} />
      </div>
    </div>
  )
}

export default function Gallery() {
  const [fill, setFill] = useState<Fill>('full')
  const [gear, setGear] = useState('full')
  const [extras, setExtras] = useState(true)
  const [happyHour, setHappyHour] = useState(false)
  const [progress, setProgress] = useState(0.6)
  const [completed, setCompleted] = useState(false)
  const [width, setWidth] = useState(360)

  return (
    <main className="gallery">
      <header className="gallery__head">
        <h1>Çizim galerisi</h1>
        <p>Geliştirme sunucusuna özel. Kayıtlı oyuna dokunmaz.</p>
        <div className="gallery__controls">
          <label>Ekip
            <select value={fill} onChange={(e) => setFill(e.target.value as Fill)}>
              <option value="empty">Yalnız kurucu</option>
              <option value="half">Yarı dolu</option>
              <option value="full">Tam dolu</option>
            </select>
          </label>
          <label>Ekipman
            <select value={gear} onChange={(e) => setGear(e.target.value)}>
              <option value="unknown">Veri yok (yeni dizüstü)</option>
              <option value="none">Bilgisayar yok</option>
              <option value="used">İkinci el + klavye + kulaklık</option>
              <option value="new">Yeni dizüstü</option>
              <option value="full">Tam set</option>
            </select>
          </label>
          <label><input type="checkbox" checked={extras} onChange={(e) => setExtras(e.target.checked)} /> Süs, Tekir Abi, Köksal Bey, stajyer, satış köşesi, kahve</label>
          <label><input type="checkbox" checked={happyHour} onChange={(e) => setHappyHour(e.target.checked)} /> Happy Hour</label>
          <label><input type="checkbox" checked={completed} onChange={(e) => setCompleted(e.target.checked)} /> Tamamlandı</label>
          <label>İlerleme <input type="range" min={0} max={1} step={0.2} value={progress} onChange={(e) => setProgress(Number(e.target.value))} /></label>
          <label>Genişlik <input type="range" min={280} max={720} step={20} value={width} onChange={(e) => setWidth(Number(e.target.value))} /> {width}px</label>
        </div>
      </header>

      <h2>Ofisler</h2>
      <section className="gallery__grid" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${width}px, 1fr))` }}>
        {SCENES.map((scene) => {
          const people = teamFor(scene.level, fill)
          const names = people.map((p) => p.name)
          return (
            <figure key={scene.key} className="gallery__card" data-scene={scene.key}>
              <OfficeScene
                progress={progress}
                completed={completed}
                month={12}
                level={scene.level}
                view={scene.view}
                companyName="Galeri Bordro"
                founderName="Kurucu"
                look={DEFAULT_LOOK}
                employees={names}
                employeeIds={people.map((p) => p.id)}
                founderGear={GEAR_CHOICES[gear]}
                employeeGear={names.map(() => GEAR_CHOICES[gear])}
                decor={extras ? [...DECOR_IDS] : []}
                sales={extras}
                cast={extras ? CAST.map((member) => member.id) : []}
                intern={extras}
                coffeeCups={extras ? 3 : 0}
                happyHour={happyHour}
                moods={names.length > 1 ? { [names[0]]: 'high', [names[1]]: 'low' } : {}}
                devs={PEOPLE.slice(0, fill === 'empty' ? 0 : fill === 'half' ? 3 : 6)}
                branchStaff={PEOPLE.slice(6, fill === 'empty' ? 6 : fill === 'half' ? 9 : 12)}
                caption={false}
              />
              <figcaption>{scene.title} · {scene.view && scene.view !== 'payroll' ? `${fill === 'empty' ? 0 : fill === 'half' ? 3 : 6} kişi` : `${names.length} çalışan`}</figcaption>
            </figure>
          )
        })}
      </section>

      <h2>Kişi başı ekipman</h2>
      {([1, 2] as const).map((zoom) => (
        <section className="gallery__row" key={zoom} data-gear-zoom={zoom}>
          <h3>{zoom}× (ikinci kat masası)</h3>
          <div className="gallery__strip">
            {GEAR_SETS.map((set) => (
              <figure key={set.key} className="gallery__portrait gallery__portrait--gear"><GearDesk gear={set.gear} zoom={zoom} /><figcaption>{set.label}</figcaption></figure>
            ))}
          </div>
        </section>
      ))}
      <h2>Karakterler</h2>
      {([false, true] as const).map((hires) => (
        <section key={String(hires)}>
          <h3>{hires ? 'Yüksek çözünürlük (2. ofis, oluşturucu önizlemesi)' : 'Garaj çözünürlüğü'}</h3>
          <Row title="Saç modeli">{(['f', 'm'] as const).flatMap((style) => HAIRSTYLES_BY_STYLE[style].map((hairstyle) => <Portrait hires={hires} key={`${hairstyle}${style}`} look={{ ...DEFAULT_LOOK, style, hairstyle, top: style === 'f' ? 1 : 0 }} label={`${hairstyleLabel(style, hairstyle)} ${style === 'f' ? 'K' : 'E'}`} />))}</Row>
          <Row title="Sakal ve kaş">{BEARD_LABELS.flatMap((label, beard) => BROW_LABELS.slice(0, beard === 0 ? 3 : 1).map((brow, brows) => <Portrait hires={hires} key={`${label}${brow}`} look={{ ...DEFAULT_LOOK, style: 'm', top: 0, hair: 2, beard, brows }} label={beard === 0 ? `Kaş: ${brow}` : label} />))}</Row>
          <Row title="Başörtüsü">{SCARF_LABELS.map((label, i) => <Portrait hires={hires} key={label} look={{ ...DEFAULT_LOOK, scarf: i + 1, outfit: (i + 2) % 9 }} label={label} />)}</Row>
          <Row title="Kıyafet tipi">{(['m', 'f'] as const).flatMap((style) => TOPS_BY_STYLE[style].map((top) => <Portrait hires={hires} key={`${top}${style}`} look={{ ...DEFAULT_LOOK, style, hairstyle: 0, top, pattern: 0, outfit: 5 }} label={`${topLabel(style, top)} ${style === 'f' ? 'K' : 'E'}`} />))}</Row>
          <Row title="Renk ve desen">{PATTERN_LABELS.map((label, pattern) => <Portrait hires={hires} key={label} look={{ ...DEFAULT_LOOK, pattern, outfit: pattern + 1 }} label={`${OUTFIT_LABELS[pattern + 1]} · ${label}`} />)}</Row>
          <Row title="Gözlük">{FRAME_LABELS.map((label, frame) => <Portrait hires={hires} key={label} look={{ ...DEFAULT_LOOK, glasses: true, frame }} label={label} />)}</Row>
          <Row title="Aksesuar">{(['f', 'm'] as const).flatMap((style) => ACCESSORIES_BY_STYLE[style].slice(1).map((accessory) => <Portrait hires={hires} key={`${accessory}${style}`} look={{ ...DEFAULT_LOOK, style, top: style === 'm' ? 4 : 1, accessory }} label={`${ACCESSORY_LABELS[accessory]} ${style === 'f' ? 'K' : 'E'}`} />))}</Row>
          <Row title="Ten ve saç rengi">{SKIN_LABELS.map((label, i) => <Portrait hires={hires} key={label} look={{ ...DEFAULT_LOOK, skin: (i + 1) as Look['skin'], hair: i + 2 }} label={`${label} · ${HAIR_LABELS[i + 2]}`} />)}</Row>
        </section>
      ))}
      <Row title="Oyundakiler">
        <figure className="gallery__portrait"><Avatar person="koksal" scale={2} label="Köksal Bey" /><figcaption>Köksal Bey</figcaption></figure>
        <figure className="gallery__portrait"><Avatar person="tekir" scale={2} label="Tekir Abi" /><figcaption>Tekir Abi</figcaption></figure>
        {CANDIDATE_NAMES.map((name) => <Portrait key={name} look={employeeLook(name)} label={name} />)}
      </Row>

      <h2>Sektör ikonları</h2>
      <Row title="Her çizim ve onu kullanan sektörler">
        {Object.entries(groupSectors()).map(([art, sectors]) => (
          <figure key={art} className="gallery__portrait"><SectorIcon sector={sectors[0]} size={48} /><figcaption>{art}: {sectors.join(', ')}</figcaption></figure>
        ))}
        <figure className="gallery__portrait"><SectorIcon sector="Bilinmeyen" size={48} /><figcaption>Bilinmeyen sektör</figcaption></figure>
      </Row>
    </main>
  )
}

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="gallery__row">
      <h3>{title}</h3>
      <div className="gallery__strip">{children}</div>
    </section>
  )
}

function Portrait({ look, label, hires = false }: { look: Look; label: string; hires?: boolean }) {
  return <figure className="gallery__portrait"><Avatar look={look} scale={hires ? 4 : 2} hires={hires} label={label} /><figcaption>{label}</figcaption></figure>
}

function groupSectors(): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [sector, art] of Object.entries(BY_SECTOR)) (out[art] ??= []).push(sector)
  return out
}
