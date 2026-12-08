import type { TabId } from '../BottomNav'
import { countText } from '../format'
import { moraleBand } from '../crew'
import { RESTRUCTURE_AFTER, RESTRUCTURE_FROM_MONTH, redMonths } from '../portfolio/restructuring'
import type { GameState } from '../game'

export type NoteKind = 'info' | 'warn' | 'bad'
export type Note = { key: string; kind: NoteKind; icon: string; action: string; run: () => void; text: string }

/** The notices behind the office's notes chip: summer leave, debt, low morale. */
export function homeNotes(state: GameState, go: (tab: TabId) => void): Note[] {
  const pf = state.portfolio
  const notes: Note[] = []
  const leaveCount = pf?.employees.filter((employee) => employee.leave && employee.leave.month >= state.month).length ?? 0
  if (leaveCount > 0) {
    notes.push({ key: 'leave', kind: 'info', icon: 'i', action: 'Ekip', run: () => go('team'), text: `${countText(leaveCount)} çalışanın yaz izni takvimde. İzinleri Haziran, Temmuz ve Ağustos’a dağıtabilirsin.` })
  }
  const red = pf ? redMonths(pf) : 0
  if (pf && state.month >= RESTRUCTURE_FROM_MONTH && (state.cash < 0 || red > 0)) {
    notes.push({ key: 'debt', kind: 'bad', icon: '!', action: 'İşletme', run: () => go('finance'), text: red > 0 ? `Eksi bakiyede ${red}. ay: ${RESTRUCTURE_AFTER} ay üst üste eksiyle kapatırsan şirket yeniden yapılandırılır; borç taksitlenir, itibar düşer, bir müşteri ve son işe alınan çalışan ayrılır.` : 'Kasa eksiye düştü. Ay sonunda da eksideysen yeniden yapılandırma sayacı başlar.' })
  }
  const sad = pf ? [...pf.employees].filter((e) => moraleBand(e.morale) === 'low').sort((a, b) => a.morale - b.morale) : []
  if (sad.length > 0) {
    const names = sad.slice(0, 2).map((e) => `${e.name.split(' ')[0]} (${e.morale})`).join(', ') + (sad.length > 2 ? ` +${sad.length - 2}` : '')
    notes.push({ key: 'morale', kind: sad[0].morale < 25 ? 'bad' : 'warn', icon: '♥', action: 'Ekip', run: () => go('team'), text: `Morali düşük: ${names}. Düşük moral kapasiteyi azaltır, hatayı artırır; ${pf?.tekir ? 'bir çay molası' : 'mesaiyi hafifletmek'} iyi gelir.` })
  }
  return notes
}

/** The most serious kind among the notes; it colours the chip. */
export function worstKind(notes: Note[]): NoteKind {
  return notes.some((n) => n.kind === 'bad') ? 'bad' : notes.some((n) => n.kind === 'warn') ? 'warn' : 'info'
}
