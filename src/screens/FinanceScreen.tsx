import { FOUNDER_MONTHLY_EXPENSE, MONTHLY_RENT, type GameState } from '../game'
import { signedTl, tl } from '../format'
import { FOUNDER_LIVING, RENT, catalogEntry, clientFee, indexed, priceIndexPercent, salaryTotal } from '../portfolio'

const CONCENTRATION_WARNING_PERCENT = 35

export default function FinanceScreen({ state }: { state: GameState }) {
  const pf = state.portfolio
  const fees = pf ? pf.clients.map((client) => ({ id: client.id, fee: clientFee(client) })) : []
  const expected = fees.reduce((sum, row) => sum + row.fee, 0)
  const rent = pf ? indexed(RENT[pf.level], state.month) : MONTHLY_RENT
  const living = pf ? indexed(FOUNDER_LIVING, state.month) : FOUNDER_MONTHLY_EXPENSE
  const salaries = pf ? salaryTotal(pf) : 0
  const fixed = rent + living + salaries
  const top = fees.reduce((best, row) => (row.fee > best.fee ? row : best), { id: '', fee: 0 })
  const share = expected > 0 ? Math.round((top.fee / expected) * 100) : 0
  const closed = state.phase === 'monthReport' || state.phase === 'report'
  const report = closed && pf ? pf.history.find((row) => row.month === state.month) : undefined

  const history = pf
    ? [...pf.history].reverse().map((r) => ({ month: r.month, net: r.net, cash: r.endingCash }))
    : [...state.reports].reverse().map((r) => ({ month: r.month, net: r.net, cash: r.endingCash }))

  return (
    <div className="screen">
      <header className="screen-head"><h2>Finans</h2></header>
      <div className="cash-hero"><small>KASA</small><strong>{tl(state.cash)}</strong></div>

      {pf && (
        <>
          <h3 className="section-label">{closed ? `${state.month}. AY SONUCU` : `${state.month}. AY BEKLENTİSİ`}</h3>
          {closed && !report ? <p className="empty-note">Bu ayın kayıtlı finans raporu bulunamadı.</p> : <div className="report-card">
            {report ? <>
              <div><span>Gerçekleşen gelir</span><strong>{signedTl(report.income)}</strong></div>
              {report.eventNet !== 0 && <div><span>Olay etkisi</span><strong>{signedTl(report.eventNet)}</strong></div>}
              {report.goalBonus !== 0 && <div><span>Hedef bonusu</span><strong>{signedTl(report.goalBonus)}</strong></div>}
              {report.penalty !== 0 && <div><span>Hata telafileri</span><strong>{signedTl(-report.penalty)}</strong></div>}
              <div><span>Kira</span><strong>{signedTl(-report.rent)}</strong></div>
              <div><span>Kurucu gideri</span><strong>{signedTl(-report.founder)}</strong></div>
              {report.salary > 0 && <div><span>Çalışan maaşları</span><strong>{signedTl(-report.salary)}</strong></div>}
              {report.moveCost > 0 && <div><span>Tek seferlik gider</span><strong>{signedTl(-report.moveCost)}</strong></div>}
              <div className="report-total"><span>Gerçekleşen net</span><strong>{signedTl(report.net)}</strong></div>
            </> : <>
              <div><span>Beklenen gelir</span><strong>{signedTl(expected)}</strong></div>
              <div><span>Bu ay teslim edilip faturalanan</span><strong>{signedTl(pf.collected)}</strong></div>
              {pf.eventNet !== 0 && <div><span>Olay etkisi</span><strong>{signedTl(pf.eventNet)}</strong></div>}
              <div><span>Kira</span><strong>{signedTl(-rent)}</strong></div>
              <div><span>Kurucu gideri</span><strong>{signedTl(-living)}</strong></div>
              {salaries > 0 && <div><span>Çalışan maaşları</span><strong>{signedTl(-salaries)}</strong></div>}
              {pf.oneOff > 0 && <div><span>Tek seferlik gider</span><strong>{signedTl(-pf.oneOff)}</strong></div>}
              <div className="report-total"><span>Tahmini net</span><strong>{signedTl(expected + pf.eventNet - fixed - pf.oneOff)}</strong></div>
            </>}
          </div>}
          {priceIndexPercent(state.month) > 100 && <p className="screen-note">Kira ve yaşam giderin enflasyonla %{priceIndexPercent(state.month) - 100} arttı (her üç ayda +%5).</p>}
          {share > CONCENTRATION_WARNING_PERCENT && fees.length > 1 && (
            <p className="feedback feedback-warning">Gelirinin %{share}'i tek müşteriden ({catalogEntry(top.id)?.name}). Büyük müşteriye bağımlılık riskli.</p>
          )}
        </>
      )}

      <h3 className="section-label">SON AYLAR</h3>
      {history.length === 0 && <p className="empty-note">Henüz kapanmış ay yok.</p>}
      <div className="card-list">
        {history.slice(0, 8).map((row) => (
          <div key={row.month} className="history-row">
            <span>{row.month}. ay</span>
            <strong className={row.net < 0 ? 'neg' : 'pos'}>{signedTl(row.net)}</strong>
            <small>kasa {tl(row.cash)}</small>
          </div>
        ))}
      </div>
    </div>
  )
}
