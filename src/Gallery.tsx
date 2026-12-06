/**
 * Dev server only (?gallery): every office drawing, character and sector icon on one page,
 * so new art can be checked without playing a game to that point. Production builds leave it out.
 */
import { useState } from 'react'
import './Gallery.css'
import OfficeScene from './OfficeScene'
import Avatar from './Avatar'
import SectorIcon, { BY_SECTOR } from './SectorIcon'
import { DEFAULT_LOOK, GOKSEL_LOOK, HAIRSTYLE_LABELS, HAIR_LABELS, OUTFIT_LABELS, SKIN_LABELS, employeeLook, type Look } from './look'
import { CANDIDATE_NAMES, OFFICE_NAMES, SEATS, TEAM_CAP, type OfficeLevel } from './portfolio'
import { DECOR_IDS, DESK_IDS, NO_GEAR, type Gear } from './shop'

type Fill = 'empty' | 'half' | 'full'
type Scene = { key: string; title: string; level: OfficeLevel; view?: 'payroll' | 'dev' | 'branch' }

const SCENES: Scene[] = [
  ...([1, 2, 3, 4, 5] as OfficeLevel[]).map((level) => ({ key: `L${level}`, title: `L${level} · ${OFFICE_NAMES[level]}`, level })),
  { key: 'L5-dev', title: 'L5 · Yazılım ofisi', level: 5, view: 'dev' },
  { key: 'L5-branch', title: 'L5 · Şube', level: 5, view: 'branch' },
]
const PEOPLE = CANDIDATE_NAMES.slice(0, 12).map((name, i) => ({ id: `g${i}`, name }))

function teamFor(level: OfficeLevel, fill: Fill) {
  const cap = TEAM_CAP[level]
  const count = fill === 'empty' ? 0 : fill === 'half' ? Math.ceil(cap / 2) : cap
  const desks = fill === 'empty' ? 0 : fill === 'half' ? Math.ceil(SEATS[level] / 2) : SEATS[level]
  return { people: PEOPLE.slice(0, count), desks }
}

function gearFor(gearLevel: number): Gear {
  const gear = { ...NO_GEAR }
  for (const id of DESK_IDS) gear[id] = gearLevel
  return gear
}

export default function Gallery() {
  const [fill, setFill] = useState<Fill>('full')
  const [gear, setGear] = useState(2)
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
            <select value={gear} onChange={(e) => setGear(Number(e.target.value))}>
              <option value={0}>Yok</option>
              <option value={1}>Koltuk</option>
              <option value={2}>Koltuk + monitör</option>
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
          const { people, desks } = teamFor(scene.level, fill)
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
                desks={desks}
                gear={gearFor(gear)}
                decor={extras ? [...DECOR_IDS] : []}
                sales={extras}
                tekin={extras}
                goksel={extras && scene.level >= 4}
                intern={extras}
                coffeeCups={extras ? 3 : 0}
                happyHour={happyHour}
                moods={names.length > 1 ? { [names[0]]: 'high', [names[1]]: 'low' } : {}}
                devs={PEOPLE.slice(0, fill === 'empty' ? 0 : fill === 'half' ? 3 : 6)}
                branchStaff={PEOPLE.slice(6, fill === 'empty' ? 6 : fill === 'half' ? 9 : 12)}
                caption={false}
              />
              <figcaption>{scene.title} · {scene.view && scene.view !== 'payroll' ? `${fill === 'empty' ? 0 : fill === 'half' ? 3 : 6} kişi` : `${names.length} çalışan, ${desks} masa`}</figcaption>
            </figure>
          )
        })}
      </section>

      <h2>Karakterler</h2>
      <Row title="Saç modeli (Klasik dışındakiler kadın ve erkekte aynı başı kullanır)">
        {HAIRSTYLE_LABELS.flatMap((label, hairstyle) => (hairstyle === 0 ? (['f', 'm'] as const) : (['f'] as const)).map((style) => <Portrait key={`${label}${style}`} look={{ ...DEFAULT_LOOK, style, hairstyle }} label={hairstyle === 0 ? `${label} ${style === 'f' ? 'kadın' : 'erkek'}` : label} />))}
      </Row>
      <Row title="Ten">{SKIN_LABELS.map((label, i) => <Portrait key={label} look={{ ...DEFAULT_LOOK, skin: (i + 1) as Look['skin'] }} label={label} />)}</Row>
      <Row title="Saç rengi">{HAIR_LABELS.map((label, hair) => <Portrait key={label} look={{ ...DEFAULT_LOOK, hair }} label={label} />)}</Row>
      <Row title="Kıyafet">{OUTFIT_LABELS.map((label, outfit) => <Portrait key={label} look={{ ...DEFAULT_LOOK, outfit }} label={label} />)}</Row>
      <Row title="Gözlük">{(['f', 'm'] as const).map((style) => <Portrait key={style} look={{ ...DEFAULT_LOOK, style, glasses: true }} label={`Gözlüklü ${style === 'f' ? 'kadın' : 'erkek'}`} />)}</Row>
      <Row title="Oyundakiler">
        <Portrait look={GOKSEL_LOOK} label="Köksal Bey" />
        <figure className="gallery__portrait"><Avatar tekin scale={2} label="Tekir Abi" /><figcaption>Tekir Abi</figcaption></figure>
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

function Portrait({ look, label }: { look: Look; label: string }) {
  return <figure className="gallery__portrait"><Avatar look={look} scale={2} label={label} /><figcaption>{label}</figcaption></figure>
}

function groupSectors(): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [sector, art] of Object.entries(BY_SECTOR)) (out[art] ??= []).push(sector)
  return out
}
