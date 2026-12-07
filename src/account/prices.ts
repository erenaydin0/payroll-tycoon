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
  later('reference-check', 'Referans kontrolü (gizli özelliği gör)', 5, 'service', 'çalışan kartı ve gizli özellikler (E1)'),
  later('candidate-refresh', 'Aday listesini yenile', 10, 'service', 'aday kaynakları ve acıma sayacı (E1)'),
  later('prep-file', 'Hazırlık dosyası (pazarlıktan önce müşterinin kartı)', 10, 'service', 'pazarlık masası (F1)'),
  later('elif-reminder', 'Elif: hatırlatma araması', 10, 'service', 'adlı kadro: Elif (E1)'),
  later('cem-night', 'Cem: gece bakımı', 15, 'service', 'adlı kadro: Cem (E1)'),
  later('nermin-yearend', 'Nermin Hanım: yıl sonu kapanışı', 20, 'service', 'adlı kadro: Nermin Hanım (E1)'),
  later('new-lead', 'Yeni fırsat ara', 10, 'service', 'fırsat hunisi (F1)'),
  later('koksal-audit', 'Köksal Bey denetimi', 25, 'service', 'Köksal Bey güncellemesi (E1)'),
  later('derya-fair', 'Derya Hanım: kariyer fuarı', 30, 'service', 'adlı kadro: Derya Hanım (E1)'),
  later('second-intern', 'İkinci stajyer', 30, 'service', 'aday kaynakları (E1)'),
  later('koksal-table', 'Masada Köksal Bey (ikinci kez)', 40, 'service', 'pazarlık masası (F1)'),
  later('headhunter', 'Yetenek avcısı (seçilen uzmanlıkta en az Nadir aday)', 60, 'service', 'nadirlik ve uzmanlık (E1)'),
  later('tekir', 'Tekir Abi', 100, 'unlock', 'Tekir Abi’nin Kaşe ile gelmesi (E1; bugün TL ile işe alınıyor)'),
  later('tekir-brew', 'Tekir Abi özel demleme', 120, 'unlock', 'Tekir Abi güncellemesi (E1)'),
  later('tekir-cat', 'Tekir’in kedisi', 150, 'unlock', 'kedi ve sevme etkileşimi (E1)'),
  later('koksal-advisor', 'Köksal Bey danışman (3 ay)', 200, 'service', 'Köksal Bey vekilliği (E1)'),
  later('look:gold-frame', 'Kurucu görünümü: altın çerçeve', 10, 'unlock', 'kurucu süsleri (karakter oluşturucu)'),
  later('look:gold-badge', 'Kurucu görünümü: altın rozet', 15, 'unlock', 'kurucu süsleri (karakter oluşturucu)'),
  later('office:alt-2', 'Alternatif ofis (2. kat)', 250, 'unlock', 'alternatif ofisler (1.1 sürümü)'),
  later('office:alt-3', 'Alternatif ofis (3. kat)', 350, 'unlock', 'alternatif ofisler (1.1 sürümü)'),
  later('office:alt-4', 'Alternatif ofis (4. kat)', 450, 'unlock', 'alternatif ofisler (1.1 sürümü)'),
  later('office:alt-5', 'Alternatif ofis (5. kat)', 600, 'unlock', 'alternatif ofisler (1.1 sürümü)'),
  later('create:rare', 'Çalışan oluştur: Nadir', 150, 'service', 'nadirlik (E1)'),
  later('create:epic', 'Çalışan oluştur: Epik', 400, 'service', 'nadirlik (E1)'),
  later('create:legendary', 'Çalışan oluştur: Efsanevi', 1_000, 'service', 'nadirlik (E1)'),
]

export function kaseItem(id: string): KaseItem | undefined {
  return KASE_ITEMS.find((item) => item.id === id)
}

export const isUnlockId = (id: unknown): id is string => typeof id === 'string' && kaseItem(id)?.kind === 'unlock'
