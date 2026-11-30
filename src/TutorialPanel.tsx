import type { GameState } from './game'
import { catalogEntry, feeFor } from './portfolio'
import { tl } from './format'
import { starterCatalogId } from './game'

/** The only step left before the real game: the player has set up the company and now chooses the first client. */
export default function TutorialPanel({ state }: { state: GameState }) {
  const entry = catalogEntry(starterCatalogId(state.client.id))
  return (
    <>
      <h2>Ofisin hazır</h2>
      <p>Küçük bir garajda başlıyorsun. İlk müşterini seç; sözleşmeyi imzalayınca ilk haftan başlar. Her hafta işi yap, ay sonunda parayı ve itibarı topla.</p>
      <div className="contract-card">
        <div><span>SEÇİLİ MÜŞTERİ</span><strong>{state.client.name}</strong></div>
        {entry && <div><span>AYLIK BEDEL</span><strong>{tl(feeFor(entry, entry.payrolls))}</strong></div>}
        {entry && <div><span>TESLİM</span><strong>{entry.payrolls} bordro · {entry.deadline}. hafta</strong></div>}
      </div>
    </>
  )
}
