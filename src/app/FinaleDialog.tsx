import ConfirmChip from '../ConfirmChip'
import { FINALE_MONTH, anniversaryHeadline, finaleSummary } from '../finale'
import { tl } from '../format'
import type { GameAction, GameState } from '../game'
import Dialog from './Dialog'

/**
 * The ten-year finale (month 120). Self-contained so the time phase can remove it in one place:
 * App shows it while `finaleDue(state)` holds.
 */
export default function FinaleDialog({ state, dispatch, onFresh }: { state: GameState; dispatch: (action: GameAction) => void; onFresh: () => void }) {
  const sum = finaleSummary(state, tl)!
  return (
    <Dialog className="sheet event-sheet finale-sheet" role="dialog" label="On yıl doldu" backdropClass="sheet-backdrop event-backdrop">
      <div className="event-head"><span className="eyebrow">BORDRO GAZETESİ · {FINALE_MONTH / 12}. YIL</span><h2>{sum.title.title}</h2></div>
      <div className="sheet-body">
        <h3>{anniversaryHeadline(state.month)}</h3>
        <p className="event-body">{state.profile?.companyName ?? 'Şirket'} garajda başladı, on yılı geride bıraktı. {sum.title.blurb}</p>
        <p className="finale-score"><span>Puan</span><strong>{sum.score}</strong></p>
        <dl className="scene-facts">{sum.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>
        <div className="event-choices">
          <button type="button" className="event-choice" onClick={() => dispatch({ type: 'NEXT_MONTH' })}><strong>Sonsuz Mod’a geç</strong><ul><li>Şirketin seninle kalır, oyun sürer</li></ul></button>
        </div>
        <p className="finale-fresh">Yeni bir garajla, yeni bir on yıl? <ConfirmChip label="Yeni oyun başlat" confirmLabel="Evet, sil" onConfirm={onFresh} /></p>
      </div>
    </Dialog>
  )
}
