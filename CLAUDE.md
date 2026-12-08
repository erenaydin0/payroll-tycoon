# Payroll Tycoon: Claude için çalışma notları

Türkçe bir bordro tycoon oyunu: React 19, TypeScript, Vite. Hedef, Capacitor ile paketlenmiş bir **mobil mağaza oyunu** (dikey telefon, dokunmatik, pixel art). Kullanıcı Türkçe yazıyor; kullanıcıya dönük her mesaj Türkçe. Kod, tanımlayıcılar ve commit mesajları İngilizce; arayüz metinleri Türkçe.

## Önce bunları oku
| Dosya | Ne zaman |
|---|---|
| `docs/UYGULAMA_PLANI.md` | Her işten önce: aşamalar, görevler, kararlar, plandan sapmalar |
| `docs/dev/MIMARI.md` | Oyun çekirdeğine (durum, reducer, kayıt, zaman) dokunmadan önce |
| `docs/dev/KOD_STANDARTLARI.md` | Kod yazmadan önce |
| `docs/dev/EKONOMI_KURALLARI.md` | Para, denge, bot ya da ölçüm kapısına dokunmadan önce |
| `docs/dev/TEST_STRATEJISI.md` | Test yazmadan ve "bitti" demeden önce |
| `docs/dev/MOBIL.md` | Ekran, dokunma, paketleme, yaşam döngüsü işlerinde |
| `docs/dev/PIXEL_ART.md` | Çizim, sprite, sahne ve ölçekleme işlerinde |
| `docs/MOBIL_GECIS.md`, `docs/EKONOMI_PLANI.md` | Tasarımın kaynağı (ne yapılacak). Çelişkide `UYGULAMA_PLANI.md` içindeki karar geçerli |

## Çalışma kuralları
- İşi yap, doğrula (`npx tsc -b`, `npx vitest run`, `npm run build`), sonra bildir. Push yalnızca kullanıcı "Pushla" deyince yapılır.
- Her git işinden önce `git fetch`. `.claude/` klasörü asla commit edilmez.
- Ana çalışma dalı `mobil-v1`. Alt ajanlar kendi çalışma kopyalarında (worktree) kendi dallarında çalışır, anlamlı commit'ler atar, push etmez. Birleştirmeyi orkestratör yapar.
- Geri alınamayan işler (veri silme, mağazaya ya da üretime çıkış, zorla push) yapılmaz; hazırlanıp kullanıcıya bırakılır.
- Ekranlar 360, 390 ve 430 px genişlikte kontrol edilir (`npm run screens`). Masaüstü görünümü önemsiz, yatay yön desteklenmez.
- Kullanıcıya kapanış mesajı bir soru ve seçeneklerle biter.

## Kayıt: temiz başlangıç
Henüz oyuncu yok. Kayıt şeklini bozan değişiklikte `src/save.ts` içindeki `SAVE_VERSION` artırılır; eski kayıt yeni oyun olarak açılır. Göç (migration) kodu yazılmaz. Kaşe cüzdanı ayrı anahtarda durur ve bu kuraldan etkilenmez.

## Komutlar
- `npm run dev` (Vite, 5173) · `npm test` · `npm run typecheck` · `npm run build`
- `npm run size`: derlemeden sonra JS parçalarının boyları; ana paket 450 kB, açılışta yüklenen toplam (ana paket + React) 680 kB ya da tek parça 700 kB aşılınca hata verir (`tools/size.mjs`, `docs/dev/MOBIL.md`).
- `npm run balance`: 260 aylık denge raporu, uzun sürer (`src/**/*.report.ts`).
- `npm run screens [-- süzgeç]`: Playwright ile 360/390/430 px ekran görüntüleri, `shots/` altına.
- Ekran senaryoları: `?scenario=N&stop=&tab=&tips=off` (`tools/screens/scenario.ts`); alan betikleri `tools/screens/*.mjs` (`first-session`, `sales`, `shop`, `notifications`, `theme`, `contrast`, ...), ortak bekleme `ready.mjs`. Ayrıntı `docs/dev/TEST_STRATEJISI.md`.
- `npm run cap:sync` · `npm run ios` · `npm run android` (Capacitor, `docs/dev/MOBIL.md`) · `npm run themes` (tema CSS'i üretir) · `npm run store-art` (mağaza görselleri).
- `.claude/launch.json` (commit edilmez): `{ "version": "0.0.1", "configurations": [{ "name": "dev", "runtimeExecutable": "npm", "runtimeArgs": ["run", "dev", "--", "--port", "5173"], "port": 5173 }] }`

## Durum
Güncel durum, sıradaki iş ve açık riskler `docs/UYGULAMA_PLANI.md` dosyasının başındaki "Durum" tablosunda tutulur. Bu dosyada durum tekrarlanmaz.
