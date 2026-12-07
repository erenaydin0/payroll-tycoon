import { MODULE_CAPACITY_PERCENT, OWN_PROGRAM_MULTIPLIER } from '../economy'
import { canDecide, type GameAction, type GameState } from '../game'
import { tl } from '../format'
import Avatar from '../Avatar'
import HelpButton from '../HelpButton'
import ConfirmChip from '../ConfirmChip'
import { employeeLook } from '../look'
import {
  DEV_MAX,
  MODULES,
  MODULE_IDS,
  DEV_MAX_LEVEL,
  DEV_PROMOTION_MONTHS,
  PROGRAM_LICENCE,
  PROGRAM_ERROR,
  PROGRAM_MAINTENANCE,
  PROGRAM_POINTS,
  devCandidatesFor,
  devPoints,
  devTitle,
  monthsLeft,
  moduleMonthsLeft,
  programDone,
  teamPoints,
} from '../dev'
import { devPay, modulePrice, programPrice, servicePrice } from '../prices'

/** The software office on the team screen: the payroll program project, the programmers and this month's applicants. */
export default function DevPanel({ state, dispatch }: { state: GameState; dispatch: (action: GameAction) => void }) {
  const pf = state.portfolio!
  const { dev } = pf
  const open = canDecide(state)
  const done = programDone(dev)
  const left = monthsLeft(dev)
  const programCost = programPrice(pf, state.month)
  const atPrices = (amount: number) => servicePrice(pf, state.month, amount)
  const candidates = dev.team.length < DEV_MAX ? devCandidatesFor(pf.seed, state.month, dev.team.map((d) => d.id)) : []
  return (
    <section className="dev-panel" aria-label="Yazılım ofisi">
      <h3 className="section-label">YAZILIM OFİSİ</h3>
      <div className="client-card program-card">
        <div className="client-top">
          <div><strong>Kendi bordro programımız</strong><small>{done ? 'Çalışıyor' : dev.started ? 'Geliştiriliyor' : 'Henüz başlamadı'}</small></div>
          <span className={`tag${done ? ' tag-ok' : ''}`}>{done ? 'Hazır' : dev.started ? `%${Math.round((dev.points / PROGRAM_POINTS) * 100)}` : tl(programCost)}</span>
        </div>
        {dev.started && !done && (
          <>
            <div className="bar" role="meter" aria-valuemin={0} aria-valuemax={PROGRAM_POINTS} aria-valuenow={dev.points}><span style={{ width: `${(dev.points / PROGRAM_POINTS) * 100}%` }} /></div>
            <small>{dev.points}/{PROGRAM_POINTS} puan · ekip ayda +{teamPoints(dev)} puan üretiyor{left === null ? ' · projede kimse yok' : ` · yaklaşık ${left} ay`}.</small>
          </>
        )}
        <small className="muted">
          {done
            ? `Basit Bordro Programı'nın yerini aldı: kapasite ×${OWN_PROGRAM_MULTIPLIER}, hata payı −${PROGRAM_ERROR}. Başka ofislere lisanslayarak ayda ${tl(atPrices(PROGRAM_LICENCE))} kazanırsın; lisans ve sunucu gideri ayda ${tl(atPrices(PROGRAM_MAINTENANCE))}. Artık yazılımcıları isteğine göre azaltabilirsin.`
            : `Bittiğinde bordro işini hızlandırır: kapasite ×${OWN_PROGRAM_MULTIPLIER}, hata payı −${PROGRAM_ERROR} ve başka ofislere lisanslayarak ayda ${tl(atPrices(PROGRAM_LICENCE))} gelir (aylık bakım ${tl(atPrices(PROGRAM_MAINTENANCE))}). Toplam ${PROGRAM_POINTS} iş puanı gerekir; yazılımcılar her ay seviyelerine göre puan ekler. Bitene kadar maaşlar ödenir ama gelir getirmez.`}
        </small>
        {!dev.started && (
          <div className="client-actions">
            <small>{dev.team.length === 0 ? 'Önce en az bir yazılımcı al.' : 'Proje istediğin an başlatılır; puanlar her ay başında eklenir.'}</small>
            <button type="button" className="chip chip-solid" disabled={!open || dev.team.length === 0 || state.cash < programCost} onClick={() => dispatch({ type: 'START_PROGRAM' })}>Projeyi başlat · {tl(programCost)}</button>
          </div>
        )}
      </div>

      {done && (
        <>
          <h3 className="section-label">MODÜL PROJELERİ</h3>
          {MODULE_IDS.map((id) => {
            const spec = MODULES[id]
            const ready = dev.modules.includes(id)
            const running = dev.module?.id === id
            const price = modulePrice(pf, state.month, id)
            const effects = [`kapasite +%${MODULE_CAPACITY_PERCENT}`, spec.error > 0 ? `hata payı −${spec.error}` : '', spec.licence > 0 ? `lisans +${tl(atPrices(spec.licence))}/ay` : '', spec.loyalty > 0 ? `memnuniyet +${spec.loyalty}/ay` : ''].filter(Boolean).join(', ')
            return (
              <div key={id} className="client-card">
                <div className="client-top"><div><strong>{spec.label}</strong><small>{ready ? 'Hazır' : running ? 'Geliştiriliyor' : `${spec.points} puan`}</small></div><span className={`tag${ready ? ' tag-ok' : ''}`}>{ready ? 'Hazır' : running ? `%${Math.round((dev.module!.points / spec.points) * 100)}` : tl(price)}</span></div>
                {running && <div className="bar" role="meter" aria-valuemin={0} aria-valuemax={spec.points} aria-valuenow={dev.module!.points}><span style={{ width: `${(dev.module!.points / spec.points) * 100}%` }} /></div>}
                <small className="muted">{spec.blurb} Etki: {effects}.{spec.maintenance > 0 ? ` Bakım ${tl(atPrices(spec.maintenance))}/ay.` : ''}{running ? ` Yaklaşık ${moduleMonthsLeft(dev) ?? '?'} ay kaldı.` : ''}</small>
                {!ready && !running && <div className="client-actions"><small>{dev.module ? 'Ekip başka bir modülde.' : 'Puanlar her ay başında eklenir.'}</small><button type="button" className="chip chip-solid" disabled={!open || !!dev.module || dev.team.length === 0 || state.cash < price} onClick={() => dispatch({ type: 'START_MODULE', moduleId: id })}>Başlat · {tl(price)}</button></div>}
              </div>
            )
          })}
        </>
      )}

      <h3 className="section-label">YAZILIMCILAR</h3>
      {dev.team.map((d) => (
        <div key={d.id} className="client-card">
          <div className="member">
            <Avatar look={employeeLook(d.name)} scale={2} label={d.name} />
            <div className="client-top"><div><strong>{d.name}</strong><small>{devTitle(d.level)} {'★'.repeat(d.level)}{'☆'.repeat(DEV_MAX_LEVEL - d.level)}</small></div><span className="tag">{tl(devPay(pf, state.month, d))}/ay</span></div>
          </div>
          <small className="muted">Ayda +{devPoints(d)} proje puanı. {d.level < DEV_MAX_LEVEL ? `Bir sonraki unvana ${DEV_PROMOTION_MONTHS - (d.tenure % DEV_PROMOTION_MONTHS)} ay var.` : 'Takımın mimarı.'}</small>
          {open && <div className="client-actions"><small>Çıkarırsan çalıştığı her yıl için bir aylık maaş kıdem tazminatı ödersin (ilk yıl dolmadan yok).</small><ConfirmChip label="Yolları ayır" className="chip" onConfirm={() => dispatch({ type: 'FIRE_DEV', devId: d.id })} /></div>}
        </div>
      ))}
      {dev.team.length === 0 && <p className="empty-note">Yazılım ofisi boş. Aşağıdaki adaylardan birini al.</p>}

      {candidates.length > 0 && (
        <>
          <h3 className="section-label">BU AYKİ YAZILIMCI ADAYLARI <HelpButton title="Yazılımcılar"><p>Yazılımcıların da unvanları var: Stajyer yazılımcıdan Mimara. Seviyeleri arttıkça ayda daha çok proje puanı üretirler ama maaşları da artar. Çalışanlar sekiz ayda bir otomatik terfi eder.</p></HelpButton></h3>
          {candidates.map((c) => (
            <div key={c.id} className="client-card">
              <div className="member">
                <Avatar look={employeeLook(c.name)} scale={2} label={c.name} />
                <div className="client-top"><div><strong>{c.name}</strong><small>{devTitle(c.level)}</small></div><span className="tag">{tl(devPay(pf, state.month, c))}/ay</span></div>
              </div>
              <div className="client-actions">
                <small>Ayda +{devPoints(c)} proje puanı</small>
                <button type="button" className="chip chip-solid" disabled={!open} onClick={() => dispatch({ type: 'HIRE_DEV', candidateId: c.id })}>İşe al</button>
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  )
}
