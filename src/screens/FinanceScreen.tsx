import { ChevronIcon } from '../sheetIcons'
import PrepaymentPanel from './PrepaymentPanel'
import { serviceFee } from '../portfolio/prepayment'
import EmptyState from '../EmptyState'
import { FINE_CHANCE, INSURANCE_COVERAGE, INSURANCE_PREMIUM_PER_CLIENT, insurancePremium } from '../management'
import { useState } from 'react'
import LateSection from './LateSection'
import IncentiveLines from './IncentiveLines'
import IncentivesPanel from './IncentivesPanel'
import ScreenTabs from './ScreenTabs'
import CompanyStanding from './CompanyStanding'
import CreditPanel from './CreditPanel'
import { forecast } from '../forecast'
import './finance.css'
import { canDecide, type GameAction, type GameState } from '../game'
import { sbText, percentOf, signedTl, tl } from '../format'
import { catalogEntry, clientWorkload } from '../portfolio'
import { CORPORATE_TAX_PERCENT } from '../economy'
import { SPENDING_LINES as SPENDING_LINE_LABELS } from '../game/spendingLines'
import { CREDIT_LINE_LABELS, creditExpenseRows, rentFree } from '../game/creditLines'
import { INDEX_BASE, inflationPercent, priceIndex, risePercent, yearOf } from '../inflation'

const CONCENTRATION_WARNING_PERCENT = 35
const BUSINESS_TABS = [{ id: 'finance', label: 'Finans' }, { id: 'credit', label: 'Krediler' }, { id: 'rivals', label: 'Rakipler' }] as const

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
  const [tab, setTab] = useState<'finance' | 'credit' | 'rivals'>('finance')
  return (
    <div className="screen">
      <header className="screen-head"><h2>İşletme</h2></header>
      <ScreenTabs id="business" label="İşletme bölümleri" tabs={BUSINESS_TABS} active={tab} onChange={setTab}>
        {tab === 'finance' ? <FinancePanel state={state} dispatch={dispatch} />
          : tab === 'credit' ? <CreditPanel state={state} dispatch={dispatch} />
          : state.portfolio
            ? <LateSection market state={state} dispatch={dispatch} />
            : <p className="screen-note">İlk müşterinle sözleşme imzaladığında rakip firmaları görebilirsin.</p>}
      </ScreenTabs>
    </div>
  )
}

const amountTone = (value: number) => value > 0 ? 'gain' : value < 0 ? 'loss' : 'neutral'

function FinanceAmount({ label, value, total = false, signed = true }: { label: string; value: number; total?: boolean; signed?: boolean }) {
  return <div className={total ? `report-total finance-total finance-total-${amountTone(value)}` : 'finance-row'}>
    <span>{label}</span><strong className={`finance-amount-${signed ? amountTone(value) : 'neutral'}`}>{signed && value !== 0 ? signedTl(value) : tl(value)}</strong>
  </div>
}

function FinancePanel({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const [showAll, setShowAll] = useState(false)
  const pf = state.portfolio
  const fees = pf ? pf.clients.map((client) => ({ id: client.id, fee: serviceFee(pf, client), workload: clientWorkload(client) })) : []
  const { expected, rent, living, salaries, sgk, licences, repair, maintenance, licence, branch, premium, fixed, debt, credit, incentives, interest, tax, profit, afterTax, benefits, marketing, cashChange } = forecast(state)
  const ranked = [...fees].sort((a, b) => b.fee / b.workload - a.fee / a.workload)
  const hasMore = ranked.length > 4
  const visible = ranked.map((row, index) => ({ ...row, rank: index + 1 }))
    .filter(({ rank }) => showAll || !hasMore || rank <= 2 || rank > ranked.length - 2)
  const top = fees.reduce((best, row) => (row.fee > best.fee ? row : best), { id: '', fee: 0 })
  const share = expected > 0 ? Math.round((top.fee / expected) * 100) : 0
  const closed = state.phase === 'monthReport'
  const report = closed && pf ? pf.history.find((row) => row.month === state.month) : undefined
  const endingCash = !closed && pf ? state.monthStartingCash + cashChange : null
  const net = closed ? report?.net : pf ? afterTax : undefined
  const coverage = fixed > 0 ? Math.round(expected / fixed * 100) : 100

  const history = pf
    ? [...pf.history].reverse().map((r) => ({ month: r.month, net: r.net, cash: r.endingCash }))
    : [...state.reports].reverse().map((r) => ({ month: r.month, net: r.net, cash: r.endingCash }))

  return (
    <>
      <dl className={`cash-hero business-cash${endingCash !== null ? ' has-forecast' : ''}`}>
        <div><dt>Kasadaki para</dt><dd>{tl(state.cash)}</dd></div>
        {net !== undefined && <div className="business-net"><dt>Bu ay net</dt><dd className={`business-net-${amountTone(net)}`}>{signedTl(net)}</dd></div>}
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
          {closed && !report ? <EmptyState quip="Defteri aradım, bu ayın sayfası yok.">Bu ayın kayıtlı finans raporu bulunamadı.</EmptyState> : <div className="report-card finance-report">
            {report ? <>
              <FinanceAmount label="Gerçekleşen gelir" value={report.income} />
              {report.eventNet !== 0 && <FinanceAmount label="Olay etkisi" value={report.eventNet} />}
              {report.goalBonus !== 0 && <FinanceAmount label="Hedef bonusu" value={report.goalBonus} />}
              {report.interest > 0 && <FinanceAmount label="Mevduat faizi" value={report.interest} />}
              {!!report.insurance?.fine && <FinanceAmount label="SGK / vergi idari cezası" value={-report.insurance.fine} />}
              {!!report.insurance?.covered && <FinanceAmount label="Sigorta ödemesi" value={report.insurance.covered} />}
              {!!report.insurance?.premium && <FinanceAmount label="Poliçe primi" value={-report.insurance.premium} />}
              {report.penalty !== 0 && <FinanceAmount label="Hata telafileri" value={-report.penalty} />}
              {rentFree(report.upkeep ?? 0) ? <FinanceAmount label={CREDIT_LINE_LABELS.noRent} value={0} signed={false} /> : <FinanceAmount label="Kira" value={-report.rent} />}
              <FinanceAmount label="Kurucu gideri" value={-report.founder} />
              <FinanceAmount label="Maaşlar (brüt)" value={-report.salary} />
              <FinanceAmount label="SGK işveren payı" value={-report.sgk} />
              <FinanceAmount label="Lisanslar" value={-report.licences} />
              {!!report.devMaintenance && <FinanceAmount label="Program bakımı" value={-report.devMaintenance} />}
              {!!report.benefits && <FinanceAmount label={SPENDING_LINE_LABELS.benefits} value={-report.benefits} />}
              {!!report.marketing && <FinanceAmount label={SPENDING_LINE_LABELS.marketing} value={-report.marketing} />}
              {!!report.repair && <FinanceAmount label={`Dizüstü tamiri: ${report.repairs?.join(', ') ?? ''}`} value={-report.repair} />}
              {creditExpenseRows({ kmh: report.credit?.kmh ?? 0, late: report.credit?.late ?? 0, interest: report.credit?.interest ?? 0, upkeep: report.upkeep ?? 0 }).map((row) => <FinanceAmount key={row.id} label={row.label} value={row.value} />)}
              {report.moveCost > 0 && <FinanceAmount label="Tek seferlik gider" value={-report.moveCost} />}
              <IncentiveLines lines={report.incentives} variant="finance" />
              {report.tax > 0 && <FinanceAmount label="Kurumlar vergisi" value={-report.tax} />}
              <FinanceAmount label="Gerçekleşen net" value={report.net} total />
              {!!report.windfall && <FinanceAmount label="Dönüş ödülü (2×)" value={report.windfall} />}
              {!!report.debtPayment && <FinanceAmount label="Yeniden yapılandırma taksiti" value={-report.debtPayment} />}
              {!!report.credit?.principal && <FinanceAmount label={CREDIT_LINE_LABELS.principal} value={-report.credit.principal} />}
              {report.prepayment && <>
                {report.prepayment.received > 0 && <FinanceAmount label="Peşin tahsilat" value={report.prepayment.received} />}
                {report.prepayment.applied > 0 && <FinanceAmount label="Peşin ödemeden karşılanan gelir" value={report.prepayment.applied} signed={false} />}
                {report.prepayment.refunded > 0 && <FinanceAmount label="Peşin ödeme iadesi" value={-report.prepayment.refunded} />}
                <FinanceAmount label="Kasadaki değişim" value={report.endingCash - report.startingCash} total />
              </>}
            </> : <>
              <FinanceAmount label="Beklenen gelir" value={expected} />
              <FinanceAmount label="Bunun bu ay faturalanan kısmı (dahil)" value={pf.collected} signed={false} />
              {pf.eventNet !== 0 && <FinanceAmount label="Olay etkisi" value={pf.eventNet} />}
              {licence !== 0 && <FinanceAmount label="Program lisans geliri" value={licence} />}
              {branch !== 0 && <FinanceAmount label="Şube net sonucu" value={branch} />}
              {rentFree(credit.upkeep) ? <FinanceAmount label={CREDIT_LINE_LABELS.noRent} value={0} signed={false} /> : <FinanceAmount label="Kira" value={-rent} />}
              <FinanceAmount label="Kurucu gideri" value={-living} />
              <FinanceAmount label="Maaşlar (brüt)" value={-salaries} />
              <FinanceAmount label="SGK işveren payı" value={-sgk} />
              <FinanceAmount label="Lisanslar" value={-licences} />
              {maintenance > 0 && <FinanceAmount label="Program bakımı" value={-maintenance} />}
              {benefits > 0 && <FinanceAmount label={SPENDING_LINE_LABELS.benefits} value={-benefits} />}
              {marketing > 0 && <FinanceAmount label={SPENDING_LINE_LABELS.marketing} value={-marketing} />}
              {repair > 0 && <FinanceAmount label="Dizüstü tamiri" value={-repair} />}
              {creditExpenseRows(credit).map((row) => <FinanceAmount key={row.id} label={`${row.label} (tahmini)`} value={row.value} />)}
              {premium > 0 && <FinanceAmount label="Poliçe primi" value={-premium} />}
              {pf.oneOff > 0 && <FinanceAmount label="Tek seferlik gider" value={-pf.oneOff} />}
              {!!pf.prepaymentCash?.received && <FinanceAmount label="Kasaya giren peşin ödeme" value={pf.prepaymentCash.received} />}
              {!!pf.prepaymentCash?.refunded && <FinanceAmount label="Kasadan çıkan iade" value={-pf.prepaymentCash.refunded} />}
              <IncentiveLines lines={incentives?.lines} variant="finance" />
              {interest > 0 && <FinanceAmount label="Mevduat faizi (tahmini)" value={interest} />}
              {pf.level >= 2 && <>
                <FinanceAmount label="Vergi öncesi kâr" value={profit} />
                <FinanceAmount label={`Tahmini kurumlar vergisi (kârın %${CORPORATE_TAX_PERCENT}'si)`} value={-tax} />
              </>}
              <FinanceAmount label={pf.level >= 2 ? 'Vergi sonrası tahmini net' : 'Tahmini net'} value={afterTax} total />
              {debt > 0 && <FinanceAmount label="Yeniden yapılandırma taksiti (ay sonunda)" value={-debt} />}
              {credit.principal > 0 && <FinanceAmount label={`${CREDIT_LINE_LABELS.principal} (ay sonunda)`} value={-credit.principal} />}
              {!!pf.windfall && <FinanceAmount label="Dönüş ödülü (2×, kasaya girdi)" value={pf.windfall} />}
            </>}
          </div>}
          {priceIndex(pf.seed, state.month) > INDEX_BASE && <p className="screen-note">Fiyatlar oyunun başından beri %{risePercent(INDEX_BASE, priceIndex(pf.seed, state.month))} arttı. Bu yılın enflasyonu %{inflationPercent(pf.seed, yearOf(state.month))}; kira, maaş ve ücretler Ocak'ta buna göre yükselir.</p>}
          {incentives && <IncentivesPanel status={incentives} booked={report?.incentives} month={state.month} level={pf.level} />}
          {share > CONCENTRATION_WARNING_PERCENT && fees.length > 1 && (
            <p className="feedback feedback-warning">Gelirinin {percentOf(share)} tek müşteriden ({catalogEntry(top.id)?.name}). Büyük müşteriye bağımlılık riskli.</p>
          )}
        </>
      )}

      {pf && <section className="team-card management-card" aria-label="Mesleki sorumluluk sigortası">
        <strong>Mesleki sorumluluk sigortası</strong>
        <small>Hatalı bordroların olduğu aylarda ağır idari ceza ihtimali %{FINE_CHANCE}. Poliçe cezanın %{INSURANCE_COVERAGE}’ini karşılar.</small>
        {closed
          ? <small>Aylık tarife müşteri başına {tl(INSURANCE_PREMIUM_PER_CLIENT)}.</small>
          : <small>Bu ayın primi {pf.clients.length} müşteri × {tl(INSURANCE_PREMIUM_PER_CLIENT)} = <b>{tl(insurancePremium(pf.clients.length))}</b>.</small>}
        <button type="button" className="chip" disabled={!canDecide(state)} onClick={() => dispatch({ type: 'SET_INSURANCE', insured: !pf.insured })}>{pf.insured ? 'Poliçeyi kapat' : 'Poliçeyi başlat'}</button>
        {!closed && <small>Prim ay sonunda, o an poliçe açıksa ödenir; ceza da ay sonunda hesaplanır.</small>}
      </section>}
      {ranked.length > 0 && <section aria-label="Müşteri kârlılığı">
        <h3 className="section-label">MÜŞTERİ KÂRLILIĞI</h3>
        <small>Gelir / sb. Müşteriler sb başına getiriye göre sıralanır.</small>
        <ol id="profitability-list" className="management-list profitability-list">
          {visible.map(({ id, fee, workload, rank }) => <li key={id} value={rank}>
            <span className="profitability-rank" aria-hidden="true">{rank}</span>
            <div><strong>{catalogEntry(id)?.name}</strong><small>{tl(fee)} / {sbText(workload)}</small></div>
            <b>{tl(Math.round(fee / workload))} / sb</b>
          </li>)}
        </ol>
        {hasMore && <button type="button" className="chip profitability-toggle" aria-controls="profitability-list" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
          {showAll ? 'Özeti göster' : `Tümünü gör (${ranked.length})`}<ChevronIcon />
        </button>}
      </section>}
      {pf && <CompanyStanding state={state} />}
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
