import PrepaymentPanel from './PrepaymentPanel'
import { serviceFee } from '../portfolio/prepayment'
import EmptyState from '../EmptyState'
import { INSURANCE_PREMIUM, INSURANCE_COVERAGE, FINE_CHANCE } from '../management'
import { useState } from 'react'
import LateSection from './LateSection'
import ScreenTabs from './ScreenTabs'
import { forecast } from '../forecast'
import './finance.css'
import type { GameAction, GameState } from '../game'
import { percentOf, signedTl, tl } from '../format'
import { catalogEntry, clientWorkload, priceIndexPercent } from '../portfolio'

const CONCENTRATION_WARNING_PERCENT = 35
const BUSINESS_TABS = [{ id: 'finance', label: 'Finans' }, { id: 'rivals', label: 'Rakipler' }] as const

interface ChartPoint { month: number; net: number; cash: number }

function CashChart({ points }: { points: ChartPoint[] }) {
  if (points.length === 0) return null
  if (points.length < 2) return <p className="empty-note">Grafik için en az iki kapanmış ay gerekir.</p>
  const W = 360
  const n = points.length
  const slot = W / n
  const barW = Math.min(slot * 0.62, 28)
  const maxAbs = Math.max(1, ...points.map((p) => Math.abs(p.net)))
  const half = 34
  const mid = half
  const cashMin = Math.min(...points.map((p) => p.cash))
  const cashMax = Math.max(...points.map((p) => p.cash))
  const span = Math.max(1, cashMax - cashMin)
  const cx = (i: number) => slot * i + slot / 2
  const cy = (v: number) => 4 + (1 - (v - cashMin) / span) * 40
  const first = points[0]
  const last = points[n - 1]
  return (
    <div className="cash-chart" role="img" aria-label={`Son ${n} ayın net sonucu ve kasa grafiği`}>
      <div className="cash-chart__row">
        <small>AYLIK NET</small>
        <svg viewBox={`0 0 ${W} ${half * 2}`} preserveAspectRatio="none">
          <line x1="0" x2={W} y1={mid} y2={mid} stroke="var(--slate)" strokeWidth="1" opacity=".5" />
          {points.map((p, i) => {
            const h = Math.max(1, (Math.abs(p.net) / maxAbs) * (half - 2))
            return <rect key={p.month} x={cx(i) - barW / 2} width={barW} y={p.net >= 0 ? mid - h : mid} height={h} rx="2" fill={p.net >= 0 ? 'var(--sage)' : 'var(--coral)'} />
          })}
        </svg>
      </div>
      <div className="cash-chart__row">
        <small>KASA</small>
        <svg viewBox={`0 0 ${W} 48`}>
          <polyline points={points.map((p, i) => `${cx(i)},${cy(p.cash)}`).join(' ')} fill="none" stroke="var(--slate)" strokeWidth="2" strokeLinejoin="round" />
          {points.map((p, i) => <circle key={p.month} cx={cx(i)} cy={cy(p.cash)} r="3" fill="var(--navy)" />)}
        </svg>
      </div>
      <div className="cash-chart__axis"><span>{first.month}. ay</span><span>{last.month}. ay</span></div>
      <div className="cash-chart__legend">
        <span>Son net <strong className={last.net < 0 ? 'neg' : 'pos'}>{signedTl(last.net)}</strong></span>
        <span>Kasa <strong>{tl(last.cash)}</strong></span>
      </div>
    </div>
  )
}

export default function FinanceScreen({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const [tab, setTab] = useState<'finance' | 'rivals'>('finance')
  return (
    <div className="screen">
      <header className="screen-head"><h2>İşletme</h2></header>
      <ScreenTabs id="business" label="İşletme bölümleri" tabs={BUSINESS_TABS} active={tab} onChange={setTab}>
        {tab === 'finance' ? <FinancePanel state={state} dispatch={dispatch} /> : state.portfolio
          ? <LateSection market state={state} dispatch={dispatch} />
          : <p className="screen-note">İlk müşterinle sözleşme imzaladığında rakip firmaları görebilirsin.</p>}
      </ScreenTabs>
    </div>
  )
}

function FinancePanel({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const pf = state.portfolio
  const fees = pf ? pf.clients.map((client) => ({ id: client.id, fee: serviceFee(pf, client), workload: clientWorkload(client) })) : []
  const { expected, rent, living, salaries, licence, branch, premium, fixed, net: forecastNet, cashChange } = forecast(state)
  const ranked = [...fees].sort((a, b) => b.fee / b.workload - a.fee / a.workload)
  const top = fees.reduce((best, row) => (row.fee > best.fee ? row : best), { id: '', fee: 0 })
  const share = expected > 0 ? Math.round((top.fee / expected) * 100) : 0
  const closed = state.phase === 'monthReport'
  const report = closed && pf ? pf.history.find((row) => row.month === state.month) : undefined
  const endingCash = !closed && pf ? state.monthStartingCash + cashChange : null
  const coverage = fixed > 0 ? Math.round(expected / fixed * 100) : 100

  const history = pf
    ? [...pf.history].reverse().map((r) => ({ month: r.month, net: r.net, cash: r.endingCash }))
    : [...state.reports].reverse().map((r) => ({ month: r.month, net: r.net, cash: r.endingCash }))

  return (
    <>
      <dl className="cash-hero business-cash">
        <div><dt>Kasadaki para</dt><dd>{tl(state.cash)}</dd></div>
        {endingCash !== null && <div><dt>Tahmini ay sonu kasası</dt><dd>{tl(endingCash)}</dd></div>}
      </dl>

      {pf && pf.clients.length > 0 && <PrepaymentPanel pf={pf} month={state.month} open={!closed} dispatch={dispatch} />}
      {pf && (
        <>
          {!closed && <div className="team-card break-even">
            <div><strong>Sabit giderleri karşılama</strong><b>%{coverage}</b></div>
            <span className="bar" aria-hidden="true"><span style={{ width: `${Math.min(100, coverage)}%`, background: coverage < 100 ? 'var(--coral)' : undefined }} /></span>
            <small>{tl(expected)} müşteri geliri / {tl(fixed)} sabit gider</small>
            {expected < fixed && <small className="neg">Başa baş için {tl(fixed - expected)} daha müşteri geliri gerekiyor.</small>}
          </div>}
          <h3 className="section-label">{closed ? `${state.month}. AY SONUCU` : `${state.month}. AY BEKLENTİSİ`}</h3>
          {closed && !report ? <EmptyState quip="Defteri aradım, bu ayın sayfası yok.">Bu ayın kayıtlı finans raporu bulunamadı.</EmptyState> : <div className="report-card">
            {report ? <>
              <div><span>Gerçekleşen gelir</span><strong>{signedTl(report.income)}</strong></div>
              {report.eventNet !== 0 && <div><span>Olay etkisi</span><strong>{signedTl(report.eventNet)}</strong></div>}
              {report.goalBonus !== 0 && <div><span>Hedef bonusu</span><strong>{signedTl(report.goalBonus)}</strong></div>}
              {!!report.insurance?.fine && <div><span>SGK / vergi idari cezası</span><strong>{signedTl(-report.insurance.fine)}</strong></div>}
              {!!report.insurance?.covered && <div><span>Sigorta ödemesi</span><strong>{signedTl(report.insurance.covered)}</strong></div>}
              {!!report.insurance?.premium && <div><span>Poliçe primi</span><strong>{signedTl(-report.insurance.premium)}</strong></div>}
              {report.penalty !== 0 && <div><span>Hata telafileri</span><strong>{signedTl(-report.penalty)}</strong></div>}
              <div><span>Kira</span><strong>{signedTl(-report.rent)}</strong></div>
              <div><span>Kurucu gideri</span><strong>{signedTl(-report.founder)}</strong></div>
              {report.salary > 0 && <div><span>Çalışan maaşları</span><strong>{signedTl(-report.salary)}</strong></div>}
              {report.moveCost > 0 && <div><span>Tek seferlik gider</span><strong>{signedTl(-report.moveCost)}</strong></div>}
              <div className="report-total"><span>Gerçekleşen net</span><strong>{signedTl(report.net)}</strong></div>
              {report.prepayment && <>
                {report.prepayment.received > 0 && <div><span>Peşin tahsilat</span><strong>{signedTl(report.prepayment.received)}</strong></div>}
                {report.prepayment.applied > 0 && <div><span>Peşin ödemeden karşılanan gelir</span><strong>{tl(report.prepayment.applied)}</strong></div>}
                {report.prepayment.refunded > 0 && <div><span>Peşin ödeme iadesi</span><strong>{signedTl(-report.prepayment.refunded)}</strong></div>}
                <div className="report-total"><span>Kasadaki değişim</span><strong>{signedTl(report.endingCash - report.startingCash)}</strong></div>
              </>}
            </> : <>
              <div><span>Beklenen gelir</span><strong>{signedTl(expected)}</strong></div>
              <div><span>Bu ay teslim edilip faturalanan</span><strong>{signedTl(pf.collected)}</strong></div>
              {pf.eventNet !== 0 && <div><span>Olay etkisi</span><strong>{signedTl(pf.eventNet)}</strong></div>}
              {licence !== 0 && <div><span>Program lisans geliri</span><strong>{signedTl(licence)}</strong></div>}
              {branch !== 0 && <div><span>Şube net sonucu</span><strong>{signedTl(branch)}</strong></div>}
              <div><span>Kira</span><strong>{signedTl(-rent)}</strong></div>
              <div><span>Kurucu gideri</span><strong>{signedTl(-living)}</strong></div>
              {salaries > 0 && <div><span>Çalışan maaşları</span><strong>{signedTl(-salaries)}</strong></div>}
              {premium > 0 && <div><span>Poliçe primi</span><strong>{signedTl(-premium)}</strong></div>}
              {pf.oneOff > 0 && <div><span>Tek seferlik gider</span><strong>{signedTl(-pf.oneOff)}</strong></div>}
              {!!pf.prepaymentCash?.received && <div><span>Kasaya giren peşin ödeme</span><strong>{signedTl(pf.prepaymentCash.received)}</strong></div>}
              {!!pf.prepaymentCash?.refunded && <div><span>Kasadan çıkan iade</span><strong>{signedTl(-pf.prepaymentCash.refunded)}</strong></div>}
              <div className="report-total"><span>Tahmini net</span><strong>{signedTl(forecastNet)}</strong></div>
            </>}
          </div>}
          {priceIndexPercent(state.month) > 100 && <p className="screen-note">Kira ve yaşam giderin enflasyonla %{priceIndexPercent(state.month) - 100} arttı (her üç ayda +%5).</p>}
          {share > CONCENTRATION_WARNING_PERCENT && fees.length > 1 && (
            <p className="feedback feedback-warning">Gelirinin {percentOf(share)} tek müşteriden ({catalogEntry(top.id)?.name}). Büyük müşteriye bağımlılık riskli.</p>
          )}
        </>
      )}

      {pf && <section className="team-card management-card" aria-label="Mesleki sorumluluk sigortası">
        <strong>Mesleki sorumluluk sigortası</strong>
        <small>Hatalı bordroların olduğu aylarda ağır idari ceza ihtimali %{FINE_CHANCE}. Poliçe cezanın %{INSURANCE_COVERAGE}’ini karşılar. Aylık prim {tl(INSURANCE_PREMIUM)}.</small>
        <button type="button" className="chip" disabled={closed || pf.week !== 1 || !!pf.event} onClick={() => dispatch({ type: 'SET_INSURANCE', insured: !pf.insured })}>{pf.insured ? 'Poliçeyi kapat' : 'Poliçeyi başlat'}</button>
        {(closed || pf.week !== 1) && <small>Poliçe ay başında değiştirilir.</small>}
      </section>}
      {ranked.length > 0 && <section aria-label="Müşteri kârlılığı">
        <h3 className="section-label">MÜŞTERİ KÂRLILIĞI</h3>
        <small>Gelir / iş puanı. Müşteriler puan başına getiriye göre sıralanır.</small>
        <ol className="management-list">
          {ranked.map(({ id, fee, workload }) => <li key={id}><div><strong>{catalogEntry(id)?.name}</strong><small>{tl(fee)} / {workload} puan</small></div><b>{tl(Math.round(fee / workload))} / puan</b></li>)}
        </ol>
      </section>}
      <h3 className="section-label">SON AYLAR</h3>
      <CashChart points={[...history].reverse().slice(-12)} />
      {history.length === 0 && <EmptyState quip="Rakamlar ay sonunu bekliyor, ben de çayı.">Henüz kapanmış ay yok.</EmptyState>}
      <div className="card-list">
        {history.slice(0, 8).map((row) => (
          <div key={row.month} className="history-row">
            <span>{row.month}. ay</span>
            <strong className={row.net < 0 ? 'neg' : 'pos'}>{signedTl(row.net)}</strong>
            <small>kasa {tl(row.cash)}</small>
          </div>
        ))}
      </div>
    </>
  )
}
