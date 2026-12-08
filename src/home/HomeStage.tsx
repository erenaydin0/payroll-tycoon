import { useState, type ReactNode } from 'react'
import OfficeScene from '../OfficeScene'
import { countText } from '../format'
import { PROGRAM_POINTS, programDone } from '../dev'
import { CITIES } from '../branch'
import type { TabId } from '../BottomNav'
import type { GameState } from '../game'
import type { Look } from '../look'
import { sfx } from '../sound'
import { sceneGearOf } from '../shop'
import { founderGearView } from '../portfolio/capacity'
import { portfolioMonth } from '../portfolio/model'
import { useElementSize } from '../useElementSize'
import type { Ping } from './useSceneReactions'

const BRANCH_STAFF = ['Ayşe Koç', 'Murat Sever', 'Seda Gür', 'Kaan Ateş', 'Derya Işık'] as const
/** The box keeps 50 px above and below the scene for the chips and the toast (styles.css .home-stage__box). */
const CHIP_ROOM = 100
const COINS = Array.from({ length: 9 }, (_, i) => ({ x: 14 + ((i * 37) % 72), d: (i % 5) * 180 + Math.floor(i / 5) * 90 }))

type View = 'payroll' | 'dev' | 'branch'

type Props = {
  state: GameState
  look: Look
  progress: number
  moods: Record<string, 'low' | 'high'>
  pings: Ping[]
  closing: boolean
  onPerson: (id: string) => void
  /** Tekir's cat is in the office (E3): a tap pets it. */
  onPetCat?: () => void
  go: (tab: TabId) => void
  /** The chips over the scene (reputation, offers, notices, goals). */
  chips: ReactNode
  /** The current toast, shown at the foot of the office picture. */
  notice?: ReactNode
  /** Over the whole picture: the closed-office sign. */
  overlay?: ReactNode
}

/** The office picture with what sits on it: the headquarters' view arrows, the month-close coins, chips and the toast. */
export default function HomeStage({ state, look, progress, moods, pings, closing, onPerson, onPetCat, go, chips, notice, overlay }: Props) {
  const pf = state.portfolio
  const [view, setView] = useState<View>('payroll')
  const [stage, size] = useElementSize<HTMLElement>()
  const views: View[] = pf?.branch ? ['payroll', 'dev', 'branch'] : ['payroll', 'dev']
  return (
    <section ref={stage} className="home-stage" aria-label="Ofis">
      <div className="home-stage__box">
      <OfficeScene
        progress={progress}
        completed={state.phase === 'monthReport'}
        month={state.month}
        look={look}
        level={pf?.level ?? 1}
        view={views.includes(view) ? view : 'payroll'}
        devs={pf?.dev.team.map((d) => ({ id: d.id, name: d.name })) ?? []}
        branchStaff={pf?.branch ? [{ id: pf.branch.manager.id, name: pf.branch.manager.name }, ...BRANCH_STAFF.slice(0, Math.min(5, Math.ceil(pf.branch.clients / 3))).map((name) => ({ id: name, name }))] : []}
        employees={pf?.employees.map((e) => e.name) ?? []}
        employeeIds={pf?.employees.map((e) => e.id) ?? []}
        employeeLooks={pf?.employees.map((e) => e.look) ?? []}
        founderGear={pf ? sceneGearOf(founderGearView(pf), portfolioMonth(pf)) : undefined}
        employeeGear={pf?.employees.map((e) => sceneGearOf(e.gear, portfolioMonth(pf))) ?? []}
        moods={moods}
        pings={pings}
        decor={pf?.decor ?? []}
        sales={pf?.perks.includes('sales') ?? false}
        coffeeCups={pf && pf.overtime > 0 ? pf.week + pf.overtime - 1 : 0}
        happyHour={(pf?.capBonus ?? 0) > 0}
        companyName={state.profile?.companyName}
        founderName={state.profile?.founderName}
        cast={[pf?.tekir && 'tekir', pf?.koksal && 'koksal', ...(pf?.staff ?? [])].filter((id): id is string => Boolean(id))}
        intern={(pf?.intern ?? 0) > 0}
        onPersonActivate={view !== 'payroll' ? undefined : (id) => { sfx('tap'); onPerson(id) }}
        onPetCat={view === 'payroll' && pf?.cat !== undefined ? () => { sfx('tap'); onPetCat?.() } : undefined}
        caption={false}
        maxHeight={size ? size.height - CHIP_ROOM : undefined}
      />
      {pf && pf.level >= 5 && (
        <>
          <button type="button" className="scene-arrow scene-arrow--left" onClick={() => setView(views[(views.indexOf(view) + views.length - 1) % views.length])} aria-label="Önceki ofis">‹</button>
          <button type="button" className="scene-arrow scene-arrow--right" onClick={() => setView(views[(views.indexOf(view) + 1) % views.length])} aria-label="Sonraki ofis">›</button>
          <button type="button" className="scene-view-chip is-bottom" onClick={() => go('team')}>
            {view === 'dev' ? `Yazılım ofisi · ${programDone(pf.dev) ? 'program hazır' : pf.dev.started ? `program %${Math.round((pf.dev.points / PROGRAM_POINTS) * 100)}` : `${countText(pf.dev.team.length)} kişi`}` : view === 'branch' && pf.branch ? `${CITIES[pf.branch.city].label} şubesi · ${countText(pf.branch.clients)} müşteri` : 'Genel Merkez · Bordro'}
          </button>
        </>
      )}
      {closing && <div className="coin-rise" aria-hidden="true">{COINS.map((c, i) => <i key={i} style={{ left: `${c.x}%`, animationDelay: `${c.d}ms` }}>₺</i>)}</div>}
      {chips}
      {overlay}
      </div>
      <div className="toast-live home-toast" role="status" aria-live="polite">{notice}</div>
    </section>
  )
}
