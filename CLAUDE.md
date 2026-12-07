# Payroll Tycoon: Claude için çalışma notları

Türkçe bir bordro tycoon oyunu: React 19, TypeScript, Vite ve mobil PWA. Kullanıcı Türkçe yazıyor; cevaplar da Türkçe.

## Çalışma kuralları
- İşi yap, doğrula (`npx tsc -b` ve `npx vitest run`), sonra "Pushlayayım mı?" diye sor. Push yalnızca kullanıcı "Pushla" deyince yapılır.
- Her git işinden önce `git fetch`.
- `.claude/` klasörü asla commit edilmez.
- Dal ve PR akışı: iş bir dalda yapılır, kullanıcı isteyince PR açılıp main'e birleştirilir.
- Kullanıcı çoğu zaman telefondan (Remote Control) takip ediyor. Ekranlar 390 px genişlikte kontrol edilir, ekran görüntüleri kullanıcıya gönderilir. Masaüstü görünümü önemsiz.
- Kapanış mesajı bir soru ve seçeneklerle biter.

## Kayıt: temiz başlangıç
Henüz oyuncu yok. Kayıt şeklini bozan bir değişiklikte `src/save.ts` içindeki `SAVE_VERSION` artırılır; eski kayıt yeni oyun olarak açılır. Göç (migration) kodu yazılmaz. Oyun mağazaya çıkınca bu kural yeniden düşünülür.

## Geliştirme sunucusu
`.claude/launch.json` (commit edilmez, yeni makinede yeniden oluştur):
```json
{ "version": "0.0.1", "configurations": [
  { "name": "dev", "runtimeExecutable": "npm", "runtimeArgs": ["run", "dev", "--", "--port", "5173"], "port": 5173 } ] }
```
Ekran senaryoları: `?scenario=N&stop=&tab=&tips=off` (`tools/screens/scenario.ts`, dengeleme botunun `policies.managed` politikasını oynuyor).

## Yol haritası
- 4. kat: Köksal Bey (eski adı Göksel). 5. kat: kendi bordro programımız ve yazılım departmanı. Ayrıntılar `docs/ROADMAP_NOTES.md` dosyasında.
- Ekonomi planı `docs/EKONOMI_PLANI.md` dosyasında; mobil geçiş planı `docs/MOBIL_GECIS.md` dosyasında.

## Durum (2026-12-07)
`ekonomi-olcek` dalında E1 (yeni ölçek ekonomi) bitti ve GitHub'a gönderildi; henüz PR yok. Sıradaki önerilen iş, ekonomiyi bitirip hepsini tek PR ile göndermek. Sıra şöyle:
1. **E1 açıkları:** İflas açığı kapandı: 2. kata taşınmada 35 itibar şartı var. 2., 3. ve 5. kat müşteri kataloğu büyüdü. Kalan açık: 2. ve 3. katta alt katlardan kalan küçük müşteriler 25 yerin çoğunu tutuyor. Ayrıntılar `docs/EKONOMI_PLANI.md` dosyasında, "E1 açıkları" başlığında.
2. **E2 · Takvim ve vergiler:** Enflasyon yolu, Ocak'ta asgari ücret ve maaş artışı, 2. kattan itibaren %22 kurumlar vergisi, gerçek kıdem tazminatı, yıllık izin. "Her 3 ayda %5" (PRICE_STEP) endeksi kalkıyor.
3. **E3 · Teşvikler:** 2. ve 3. katta Teşvikler paneli.
4. **E5 · Harcama yerleri:** Yan haklar, sertifikalar, pazarlama, belgeler, fırsat kartları.
5. **E4 · Kredi ve bina:** Kredi, KOSGEB, kredi notu; 4. ve 5. katta bina satın alma.

Ekonomiden sonra v1.0'ın kalanı: Zaman (gerçek zamanlı aylar), uçsuz hedefler, Kaşe ve başarımlar, karakterler ve çalışan kartları, müşteri kazanma ve pazarlık masası, palet temaları, mağaza paketi (Capacitor, reklam, uygulama içi satın alma, bildirimler).
