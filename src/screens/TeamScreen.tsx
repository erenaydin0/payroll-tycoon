import { useState } from 'react'
import { HOT_DESK, OFFICES, employerCost, headcountLimit } from '../economy'
import './lists.css'
import { canDecide, type GameState } from '../game'
import type { Wallet } from '../account/wallet'
import { countText, sbText, tl, tlShort } from '../format'
import { PlusIcon } from '../sheetIcons'
import { KOKSAL } from '../portfolio/castRules'
import { hireSlots, payrollHeadcount, SPECIALTIES, boardOpen, employeeSpecialty, founderSpecialty } from '../portfolio'
import UpgradeCard from '../UpgradeCard'
import BulkHire from './BulkHire'
import DevPanel from './DevPanel'
import BranchPanel from './BranchPanel'
import { titleOf, INTERN_CAPACITY, MAX_LEVEL, TEA_PLANS } from '../crew'
import { koksalPay, internMonthlyPay, tekirPay } from '../prices'
import HelpButton from '../HelpButton'
import EmptyState from '../EmptyState'
import Avatar from '../Avatar'
import { lookFor, lookOf } from '../look'
import BoardSheet from './BoardSheet'
import { TeamGearComplete } from './GearPanel'
import CastSection from './team/CastSection'
import { Lazy, lazyView } from '../app/lazy'
import PersonRow from './team/PersonRow'
import PersonSheet from './team/PersonSheet'
import TeamNews from './team/TeamNews'
import TeamSummary from './team/TeamSummary'
import { DressSheet, LeaveSheet, type Dressing } from './team/TeamSheets'
import type { PeopleDispatch } from './team/usePeopleBuy'

const HiringSheet = lazyView(() => import('./team/HiringSheet'))

type Props = { state: GameState; wallet: Wallet; dispatch: PeopleDispatch; onKase: () => void }

export default function TeamScreen({ state, wallet, dispatch, onKase }: Props) {
  const pf = state.portfolio
  const [leaveOpen, setLeaveOpen] = useState(false)
  const [hiring, setHiring] = useState(false)
  const [bulk, setBulk] = useState(false)
  const [board, setBoard] = useState(false)
  const [open, setOpen] = useState<string | null>(null)
  const [dressing, setDressing] = useState<Dressing | null>(null)
  if (!pf) {
    return (
      <div className="screen">
        <header className="screen-head"><h2>Ekip</h2></header>
        <EmptyState quip="Şimdilik ofiste bir sen, bir ben varız.">İlk ayı tamamlayınca ekibini kurabilirsin. Önce kendi başına çalışırsın.</EmptyState>
      </div>
    )
  }
  const hasLeaves = pf.employees.some((employee) => employee.leave && employee.leave.month >= state.month)
  const canEdit = canDecide(state)
  const canDistribute = (pf.clients.length > 0 || pf.level === 5) && boardOpen(pf)
  const founderName = state.profile?.founderName ?? 'Kurucu'
  const rowOf = (employee: (typeof pf.employees)[number], group = false) => (
    <PersonRow key={employee.id} id={`emp-${employee.id}`} avatar={<Avatar look={lookFor(employee)} scale={1} label={employee.name} />}
      name={employee.name} stars={group ? undefined : employee.level} employee={group ? undefined : employee}
      line={SPECIALTIES[employeeSpecialty(employee)].label} morale={employee.morale} pf={pf} personId={employee.id} gear={!group} onOpen={() => setOpen(employee.id)} />
  )
  return (
    <div className="screen team-screen">
      <header className="screen-head">
        <h2>Ekip</h2>
        {pf.level === 1
          ? <button type="button" className="head-action is-locked" onClick={() => setHiring(true)} aria-label="İşe alım kilitli: 2. seviye ofiste açılır"><span aria-hidden="true">🔒</span> İşe al · 2. seviye</button>
          : hireSlots(pf) === 0
          ? <button type="button" className="head-action is-locked" onClick={() => setHiring(true)}><span aria-hidden="true">🔒</span> Ekip dolu · {countText(payrollHeadcount(pf))}/{countText(headcountLimit(pf.level))}</button>
          : <button type="button" className="head-action" onClick={() => setHiring(true)}><PlusIcon /> İşe al</button>}
      </header>
      <p className="screen-note">{countText(payrollHeadcount(pf))} / {countText(OFFICES[pf.level].people)} kişi{pf.level >= HOT_DESK.fromLevel && ` · paylaşımlı masayla en fazla ${countText(headcountLimit(pf.level))} kişi, herkes −%${Math.abs(HOT_DESK.capacityPercent)} kapasite`}</p>
      {pf.level >= 3 && <button type="button" className="chip" onClick={() => setBulk(true)}>Toplu işe alım</button>}
      {bulk && <BulkHire state={state} pf={pf} dispatch={dispatch} close={() => setBulk(false)} />}
      <TeamNews pf={pf} month={state.month} onOpen={setOpen} />
      <TeamSummary pf={pf} canEdit={canEdit} onBoard={canDistribute ? () => setBoard(true) : undefined} />
      {hasLeaves && <button type="button" className="row-button january-link" onClick={() => setLeaveOpen(true)}>Yıllık izin takvimi <span className="tag">{countText(pf.employees.filter((e) => e.leave && e.leave.month >= state.month).length)} çalışan</span></button>}
      {leaveOpen && <LeaveSheet state={state} pf={pf} canEdit={canEdit} dispatch={dispatch} onClose={() => setLeaveOpen(false)} />}
      {board && <BoardSheet state={state} dispatch={dispatch} onClose={() => setBoard(false)} />}
      {dressing && <DressSheet pf={pf} dressing={dressing} dispatch={dispatch} onChange={setDressing} onClose={() => setDressing(null)} />}
      {hiring && <Lazy onClose={() => setHiring(false)}><HiringSheet state={state} pf={pf} wallet={wallet} dispatch={dispatch} onKase={onKase} onClose={() => setHiring(false)} /></Lazy>}
      {pf.employees.length > 0 && (
        <div className="team-list-heading">
          <h3>Çalışanlar</h3>
          <span>İş / kapasite <HelpButton title="İş ve kapasite"><p>İlk sayı kişiye atanan iş yükünü, ikinci sayı kapasitesini gösterir. Atanmayan işler ve boş kapasite ortak havuzda buluşur.</p></HelpButton></span>
        </div>
      )}
      <TeamGearComplete state={state} pf={pf} dispatch={dispatch} />
      <div className="row-list">
        <PersonRow avatar={state.profile ? <Avatar look={lookOf(state.profile)} scale={1} label={founderName} /> : null} name={founderName} tag="Sen"
          line={SPECIALTIES[founderSpecialty(pf)].label} pf={pf} personId="founder" gear onOpen={() => setOpen('founder')} />
        {payrollHeadcount(pf) <= 20 && pf.employees.map((employee) => rowOf(employee))}
        {payrollHeadcount(pf) > 20 && Array.from({ length: MAX_LEVEL }, (_, i) => i + 1).map((level) => {
          const group = pf.employees.filter((employee) => employee.level === level)
          if (!group.length) return null
          return <details key={level} className="team-group"><summary><strong>{titleOf(level)} · {countText(group.length)} kişi</strong><span>{tlShort(group.reduce((sum, employee) => sum + employerCost(employee.salary), 0))}/ay</span></summary>
            {group.map((employee) => rowOf(employee, true))}
          </details>
        })}
        {pf.level >= 2 && pf.employees.length === 0 && <EmptyState quip="Masalar boş, çay soğuyor. Birini işe al da dem tazelensin.">Masalar boş. Bir uzman al; aylık maaşı gider yazılır.</EmptyState>}
        {pf.tekir && <PersonRow avatar={<Avatar person="tekir" scale={0.9} label="Tekir Abi" />} name="Tekir Abi" line={pf.tea > 0 ? `Çaycı · ${TEA_PLANS[pf.tea].label}` : 'Çaycı · çay molası seçilebilir'}
          side={<span className="row-status is-ok">{tl(tekirPay(pf, state.month))}/ay</span>} onOpen={() => setOpen('tekir')} />}
        {pf.koksal && <PersonRow avatar={<Avatar person="koksal" scale={1} label="Köksal Bey" />} name="Köksal Bey" line={`Genel müdür yardımcısı · kapasite +%${KOKSAL.capacityPercent}`} side={<span className="row-status">{tl(koksalPay(pf, state.month))}</span>} onOpen={() => setOpen('koksal')} />}
        {pf.intern > 0 && <PersonRow avatar={<span className="row-glyph" aria-hidden="true">🎒</span>} name="Stajyer" line={`${pf.intern} ay daha · +${sbText(INTERN_CAPACITY)}`} side={<span className="row-status">{tl(internMonthlyPay(pf, state.month))}</span>} onOpen={() => setOpen('intern')} />}
      </div>
      {pf.level === 1 && <p className="screen-note">İşe alım 2. seviye ofiste açılır.</p>}
      <CastSection state={state} pf={pf} wallet={wallet} dispatch={dispatch} onKase={onKase} onOpenPerson={setOpen} />
      {open && <PersonSheet state={state} pf={pf} open={open} canEdit={canEdit} dispatch={dispatch} onClose={() => setOpen(null)}
        onRestyle={(id) => { const e = pf.employees.find((x) => x.id === id); if (e) setDressing({ id, name: e.name, look: lookFor(e) }) }} />}
      {pf.level < 5 && <UpgradeCard state={state} dispatch={dispatch} open={canEdit} />}
      {pf.level >= 5 && <DevPanel state={state} dispatch={dispatch} />}
      {pf.level >= 5 && <BranchPanel state={state} dispatch={dispatch} />}
    </div>
  )
}
