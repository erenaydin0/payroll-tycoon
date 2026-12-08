import { useEffect, useState } from 'react'
import type { AccountDispatch } from '../../account/accountReducer'
import { adPlacementRow, adRowNote, adRowShown } from '../../account/adsView'
import type { Wallet } from '../../account/wallet'
import { SheetNote } from '../../app/SheetNote'
import { adNote, useAdWatcher } from '../../app/useAdWatcher'
import { catalogEntry } from '../../portfolio'
import { tl } from '../../format'
import type { GameState } from '../../game'
import { ads, adsEnabled } from '../../platform'
import type { CardId } from '../../portfolio/negotiation'
import SectorIcon from '../../SectorIcon'
import Sheet from '../../Sheet'
import { tableOutcome, tableView, type TableOutcome, type TableView } from '../../sales/view'
import { KaseButton } from '../team/parts'
import { useSales } from './useSales'
import './sales.css'

const PLAYED = ['TABLE_MOVE', 'TABLE_DEAL', 'TABLE_WALKED'] as const
const utcOffset = () => -new Date().getTimezoneOffset()

type Props = { state: GameState; wallet: Wallet; dispatch: AccountDispatch; now: () => number; onKase: () => void; onClose: () => void }

/**
 * The negotiation table: the client and the bars in the upper half, the hand of five cards along the bottom (thumb reach).
 * The talk lives in the game (`portfolio.sales.table`), so closing the sheet and opening it again continues it. A card is
 * picked with one tap and played with the second tap on it or the Oyna button. The end of the talk (a deal or a
 * walk-away) is read before the card is sent and kept here, because the game forgets the table at that moment.
 */
export default function TableSheet({ state, wallet, dispatch, now, onKase, onClose }: Props) {
  const view = tableView(state)
  const [picked, setPicked] = useState<CardId | null>(null)
  const [result, setResult] = useState<TableOutcome | null>(null)
  const { note, show, buy, run } = useSales(state, wallet, dispatch)
  const { watch, watching } = useAdWatcher(dispatch, state, wallet, now)
  const chance = adPlacementRow('second-chance', { game: state, wallet, now: now(), utcOffset: utcOffset(), isAdReady: ads.isAvailable })

  useEffect(() => { if (!view && !result) onClose() }, [view, result, onClose])
  // A second chance sat the client down again: back to the table.
  useEffect(() => { if (view && result?.status === 'walked') setResult(null) }, [view, result])

  const play = (card: CardId) => {
    const outcome = tableOutcome(state, card)
    if (run({ type: 'PLAY_CARD', card }, { quiet: true, done: PLAYED })) {
      setPicked(null)
      if (outcome) setResult(outcome)
    }
  }
  const again = async () => show(adNote(await watch('second-chance'), 'İkinci şans: müşteri bir tur daha dinleyecek.'))

  if (result) {
    return (
      <Sheet full title="Pazarlık sonucu" onClose={onClose} footer={
        <div className="sl-foot-stack">
          {result.status === 'walked' && adRowShown(chance, adsEnabled()) && (
            <>
              <button type="button" className="chip chip-solid sl-big" disabled={!chance.available || watching} onClick={() => { void again() }}>
                {chance.vipSkip ? 'İkinci şans' : 'Reklam izle: bir tur daha'}
              </button>
              <small>{adRowNote(chance)}</small>
            </>
          )}
          <button type="button" className="chip sl-big" onClick={onClose}>Tamam</button>
        </div>
      }>
        <ResultPanel result={result} />
        <SheetNote note={note} />
      </Sheet>
    )
  }
  if (!view) return null
  const card = view.hand.find((h) => h.card === picked) ?? null
  return (
    <Sheet full title="Pazarlık masası" onClose={onClose} footer={
      <div className="sl-hand-wrap">
        <p className="sl-pick" aria-live="polite">{card ? <><b>{card.name}:</b> {card.text}{card.counters && view.objection ? ' Açık itirazı karşılar.' : ''}</> : 'Bir kart seç, sonra tekrar dokun ya da Oyna.'}</p>
        <div className="sl-hand" role="group" aria-label="Elindeki kartlar">
          {view.hand.map((h) => (
            <button key={h.card} type="button" className={`sl-card${picked === h.card ? ' is-picked' : ''}${h.counters ? ' is-counter' : ''}${h.fan ? ' is-fan' : ''}`} aria-pressed={picked === h.card}
              onClick={() => (picked === h.card ? play(h.card) : setPicked(h.card))}>
              <span className="sl-card-top"><b>{h.name}</b>{h.points !== null && <i>+{h.points}{h.fan ? ' ★' : ''}</i>}</span>
              <span className="sl-card-short">{h.counters ? 'İtirazı karşılar' : h.short}</span>
            </button>
          ))}
        </div>
        <button type="button" className="chip chip-solid sl-play" disabled={!card || !!view.closed} onClick={() => card && play(card.card)}>Oyna</button>
      </div>
    }>
      <TableBody view={view} state={state} wallet={wallet} onKoksal={() => { buy({ type: 'KOKSAL_AGAIN' }) }} onKase={onKase} onLeave={() => { run({ type: 'DECLINE_LEAD', id: view.id }, { quiet: true }); onClose() }} />
      <SheetNote note={note} />
    </Sheet>
  )
}

function TableBody({ view, state, wallet, onKoksal, onKase, onLeave }: { view: TableView; state: GameState; wallet: Wallet; onKoksal: () => void; onKase: () => void; onLeave: () => void }) {
  const entry = catalogEntry(view.id)
  const last = view.log.at(-1)
  const patience = Array.from({ length: view.patience }, (_, i) => i < view.roundsLeft)
  const percent = Math.min(100, Math.round((view.persuasion / view.bar) * 100))
  return (
    <div className="sl-table">
      <header className="sl-client">
        <SectorIcon sector={entry?.sector ?? ''} size={48} />
        <div><strong>{view.name}</strong><small>{view.kindLabel}{entry ? ` · ${entry.sector}` : ''}</small></div>
      </header>
      {view.personality
        ? <p className="sl-speech"><b>Kişilik: {view.personality.label}</b> <span>{view.hint.words}</span></p>
        : <p className="sl-speech">{view.hint.words} <small>{view.hint.options.join(' ya da ')} olabilir. İlk kart gerçeği gösterir.</small></p>}
      {view.budgetBand && <p className="sl-note">Hazırlık dosyası: bütçe liste fiyatının %{view.budgetBand.low}–%{view.budgetBand.high}'i.</p>}
      <div className="sl-meter">
        <div className="sl-meter-head"><span>Sabır</span><b>{view.roundsLeft} tur kaldı</b></div>
        <div className="sl-pips" role="img" aria-label={`Sabır: ${view.roundsLeft} tur kaldı`}>{patience.map((on, i) => <i key={i} className={on ? 'is-on' : ''} />)}</div>
      </div>
      <div className="sl-meter">
        <div className="sl-meter-head"><span>İkna</span><b>{view.persuasion}/{view.bar}</b></div>
        <div className="sl-bar" role="progressbar" aria-label="İkna çubuğu" aria-valuemin={0} aria-valuemax={view.bar} aria-valuenow={view.persuasion}>
          <i style={{ transform: `scaleX(${percent / 100})` }} />
          <b className="sl-bar-mark" style={{ left: `${view.lastWord.bar}%` }} aria-hidden="true" />
        </div>
        <small>Sabır biterken ikna {view.lastWord.bar} ve üstündeyse müşteri son teklifini yapar (fiyat %{view.lastWord.cut} düşer); altındaysa kalkar.</small>
      </div>
      <div className="sl-price">
        <span>{view.priceText}</span>
        <b>{tl(view.fees.now)}/ay</b>
        {view.fees.now !== view.fees.list && <small>{view.kind === 'new' || view.kind === 'rival' ? 'Liste fiyatı' : 'Bu yılın fiyatı'} {tl(view.fees.list)}/ay</small>}
      </div>
      {view.objection && <div className="sl-objection" role="alert"><b>İtiraz: {view.objection.label}</b><span className="sl-line">{view.objection.line}</span><small>Çerçeveli kartlar itirazı karşılar.</small></div>}
      {last && <p key={view.round} className="sl-reaction"><b>{last.name}:</b> +{last.points} ikna{last.fan ? ' ★' : ''}. {last.reaction}</p>}
      {view.koksalAgain.available && <KaseButton price={view.koksalAgain.kase} balance={wallet.balance} label="Köksal Bey'i yeniden çağır" solid={false} onBuy={onKoksal} onKase={onKase} />}
      {view.closed && <div className="sl-closed"><p>{view.closed}</p><button type="button" className="chip" onClick={onLeave}>Masadan kalk</button></div>}
      {state.phase !== 'week' && <p className="screen-note">Pazarlık hafta içinde yapılır.</p>}
    </div>
  )
}

function ResultPanel({ result }: { result: TableOutcome }) {
  return (
    <section className={`sl-result is-${result.status}`} aria-label="Pazarlık sonucu">
      <h3>{result.title}</h3>
      <ul>{result.lines.map((line) => <li key={line}>{line}</li>)}</ul>
      {result.status === 'deal' && (result.kind === 'new' || result.kind === 'rival') && (
        <dl className="sl-fees"><div><dt>Anlaşılan</dt><dd>{tl(result.fee)}/ay</dd></div><div><dt>Liste</dt><dd>{tl(result.list)}/ay</dd></div></dl>
      )}
    </section>
  )
}
