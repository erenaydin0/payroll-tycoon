/**
 * The one table of everything Kaşe can buy (docs/MOBIL_GECIS.md 8.2). Kaşe never buys TL: no row here adds cash, and
 * no code path may turn Kaşe into money (docs/UYGULAMA_PLANI.md, "Para kazanma").
 *
 * `kind`: 'unlock' is owned for good on the account (themes, characters, looks, offices); 'service' is used up when
 * bought (speed-ups, checks, extra candidates). `available: false` marks rows whose effect is not built yet: they are
 * listed so the price list is complete, but buying them is refused until their system exists (`needs` says which).
 */
import { FINISH_KASE_PER_WEEK, VACATION_KASE, VACATION_MAX_DAYS } from '../game/clock'
import { THEMES } from '../theme/themes'
import { PEOPLE_KASE } from '../portfolio/recruiting'
import { SALES_KASE } from '../portfolio/sales'
import { CAST_KASE } from '../portfolio/castRules'

export type KaseItemKind = 'service' | 'unlock'

export interface KaseItem {
  id: string
  name: string
  price: number // Kaşe; for 'finish-month' the price of one remaining week
  kind: KaseItemKind
  available: boolean
  needs?: string // what has to be built before the row can be bought
}

/** Theme prices (design range 120–250): the dark theme is the cheapest, the warmest the dearest. */
export const THEME_KASE: Readonly<Record<string, number>> = { gece: 120, sepya: 150, nane: 150, gunbatimi: 250 }

export const themeItemId = (themeId: string): string => `theme:${themeId}`

const later = (id: string, name: string, price: number, kind: KaseItemKind, needs: string): KaseItem => ({ id, name, price, kind, available: false, needs })

export const KASE_ITEMS: readonly KaseItem[] = [
  { id: 'finish-month', name: 'Sayacı bitir (kalan her hafta)', price: FINISH_KASE_PER_WEEK, kind: 'service', available: true },
  { id: 'vacation', name: `Tatil modu (${VACATION_MAX_DAYS} gün)`, price: VACATION_KASE, kind: 'service', available: true },
  ...THEMES.filter((theme) => THEME_KASE[theme.id] !== undefined).map((theme): KaseItem => ({ id: themeItemId(theme.id), name: `Tema: ${theme.name}`, price: THEME_KASE[theme.id], kind: 'unlock', available: true })),
  { id: 'reference-check', name: 'Referans kontrolü (gizli özelliği gör)', price: PEOPLE_KASE.reference, kind: 'service', available: true },
  { id: 'candidate-refresh', name: 'Aday listesini yenile', price: PEOPLE_KASE.refresh, kind: 'service', available: true },
  { id: 'prep-file', name: 'Hazırlık dosyası (pazarlıktan önce müşterinin kartı)', price: SALES_KASE.prep, kind: 'service', available: true },
  { id: 'elif-reminder', name: 'Elif: hatırlatma araması', price: SALES_KASE.recall, kind: 'service', available: true },
  { id: 'cem-night', name: 'Cem: gece bakımı (ayda bir)', price: CAST_KASE.night, kind: 'service', available: true },
  // Closed on purpose (E3): a tax cut bought with Kaşe is TL bought with Kaşe (UYGULAMA_PLANI.md "Para kazanma").
  later('nermin-yearend', 'Nermin Hanım: yıl sonu kapanışı', 20, 'service', 'satılmıyor: Kaşe ile vergi indirimi doğrudan para olurdu'),
  { id: 'new-lead', name: 'Yeni fırsat ara (ayda bir)', price: SALES_KASE.search, kind: 'service', available: true },
  // Closed on purpose (E3): waiving the error compensation and half the late fee is TL bought with Kaşe.
  later('koksal-audit', 'Köksal Bey denetimi', 25, 'service', 'satılmıyor: hata telafisini ve gecikme cezasını silmek doğrudan para olurdu'),
  { id: 'derya-fair', name: 'Derya Hanım: kariyer fuarı', price: PEOPLE_KASE.fair, kind: 'service', available: true },
  { id: 'second-intern', name: 'İkinci stajyer', price: PEOPLE_KASE.secondIntern, kind: 'service', available: true },
  { id: 'koksal-table', name: 'Masada Köksal Bey (ikinci kez)', price: SALES_KASE.koksal, kind: 'service', available: true },
  { id: 'headhunter', name: 'Yetenek avcısı (seçilen uzmanlıkta en az Nadir aday)', price: PEOPLE_KASE.headhunter, kind: 'service', available: true },
  { id: 'headhunter-epic', name: 'Yetenek avcısı (seçilen uzmanlıkta en az Epik aday)', price: PEOPLE_KASE.headhunterEpic, kind: 'service', available: true },
  { id: 'tekir', name: 'Tekir Abi', price: PEOPLE_KASE.tekir, kind: 'unlock', available: true },
  { id: 'tekir-brew', name: 'Tekir Abi özel demleme', price: CAST_KASE.brew, kind: 'unlock', available: true },
  { id: 'tekir-cat', name: 'Tekir’in kedisi', price: CAST_KASE.cat, kind: 'unlock', available: true },
  { id: 'koksal-advisor', name: 'Köksal Bey danışman (3 ay)', price: CAST_KASE.advisor, kind: 'service', available: true },
  later('look:gold-frame', 'Kurucu görünümü: altın çerçeve', 10, 'unlock', 'kurucu süsleri (karakter oluşturucu)'),
  later('look:gold-badge', 'Kurucu görünümü: altın rozet', 15, 'unlock', 'kurucu süsleri (karakter oluşturucu)'),
  later('office:alt-2', 'Alternatif ofis (2. kat)', 250, 'unlock', 'alternatif ofisler (1.1 sürümü)'),
  later('office:alt-3', 'Alternatif ofis (3. kat)', 350, 'unlock', 'alternatif ofisler (1.1 sürümü)'),
  later('office:alt-4', 'Alternatif ofis (4. kat)', 450, 'unlock', 'alternatif ofisler (1.1 sürümü)'),
  later('office:alt-5', 'Alternatif ofis (5. kat)', 600, 'unlock', 'alternatif ofisler (1.1 sürümü)'),
  { id: 'create:rare', name: 'Çalışan oluştur: Nadir', price: PEOPLE_KASE.create.rare, kind: 'service', available: true },
  { id: 'create:epic', name: 'Çalışan oluştur: Epik', price: PEOPLE_KASE.create.epic, kind: 'service', available: true },
  { id: 'create:legendary', name: 'Çalışan oluştur: Efsanevi', price: PEOPLE_KASE.create.legendary, kind: 'service', available: true },
]

export function kaseItem(id: string): KaseItem | undefined {
  return KASE_ITEMS.find((item) => item.id === id)
}

export const isUnlockId = (id: unknown): id is string => typeof id === 'string' && kaseItem(id)?.kind === 'unlock'
