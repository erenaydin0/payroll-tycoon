# PAYROLL TYCOON
## Oyun Tasarım Belgesi (GDD) v1.2 — web sürümünün güncel hâli

**Tarih:** 2 Aralık 2026
**Durum:** Canlı, oynanabilir web prototipi (https://payroll-tycoon.vercel.app, `main` dalından otomatik yayın)
**Platform:** Mobil öncelikli tarayıcı oyunu (React 19 + TypeScript + Vite), tek oyunculu, yerel kayıt
**Bu belge:** v1.1'in (Unity, 10 seviye, yatay ekran) yerini oyunun gerçek durumu için alır. v1.1 arşiv olarak kalır; oradaki Unity, SaaS, IT departmanı ve 6–10. seviyeler **kapsam dışıdır**. Ayrıntılı uygulama notları `docs/IMPLEMENTATION_LOG.md`, sıradaki işler `docs/ROADMAP_NOTES.md` içindedir.

---

## 1. Özet

Oyuncu küçük bir bordro bürosu kurar: müşteri alır, bordroyu zamanında teslim eder, ekip kurar, ofisi büyütür. Beş ofis seviyesi vardır; sonunda genel merkez, kendi bordro programı, yazılımcı ekibi, fuarlar ve bir şube ofisi gelir. Oyunun ana gerilimi kapasite (ekibin ayda çıkarabileceği iş) ile müşteri yükü arasındaki dengedir. Kasa üç ay üst üste eksi kapanırsa şirket iflas eder.

Ton: hafif ofis mizahı, karar mekanikleri ciddi. Müşteriler gerçek firmaların parodi adlarıyla gelir (düşük seviyede Türkiye, ileride yabancı devler).

## 2. Zaman ve oynanış döngüsü

**Ay turu.** Oyun aylık ilerler. Bir ayın iki bölümü vardır:

1. **Ay başı (karar anı).** Tüm kararlar burada: teklif kabul/ret, işe alım, yatırım, eğitim, ekipman, çay planı, **mesai ayarı**, müşteriye **öncelik**, yazılım ve şube işleri, fuar ve etkinlik alımları. Ay başı dışında bu kararlar kapalıdır.
2. **"Ayı çalış".** Tek düğme dört haftayı sırayla oynatır (ekranda dört çubuk ilerler). Teslimler, ödeme günleri ve gecikmeler arka planda hesaplanır. **Bir olay kartı çıkarsa ay durur**; kartı yanıtlayınca "Devam et" ile ay biter.
3. **Ay raporu.** Gelir, giderler, olay ve lisans geliri, hedef bonusu, hata telafisi, net ve kasa. Sonra "Sonraki aya geç".

Haftalar oyuncunun karar verdiği birimler değil, simülasyonun iç ayrıntısıdır: her müşterinin bir **ödeme günü haftası** (2–4) vardır; iş o haftanın sonuna kadar bitmezse gecikir (bitse bile %25 indirimle ödenir; ay sonunda bitmemişse yapılan oranda ödenir). Ücretler ay sonunda kasaya geçer.

**Öncelik:** Bir müşteriye "bu ayın önceliği" verilirse her haftanın ilk kapasitesi ona ayrılır; ay kapanınca sıfırlanır.

**Mesai ayarı (ay başında, ücretsiz):**

| Plan | Kapasite | Hata riski | Ay sonu moral |
|---|---|---|---|
| Normal tempo | — | — | — |
| Yoğun mesai | +%12 | +4 | −3 |
| Çok yoğun mesai | +%25 | +10 | −8 |

**Olay kartları:** İlk portföy ayından sonra 2.–4. haftalarda haftalık %30 çekim, ayda en fazla bir kart (acil bordro, hastalık, arıza, rakip teklifi, tavsiyeyle müşteri, zam talebi, tahsilat sorunu, bayram yoğunluğu, Tekin Abi çayı, terfi, stajyer, müşteri ziyareti vb.). Çekim kayıtlı tohumdan deterministiktir.

## 3. Çekirdek kurallar

- **Para:** kuruş cinsinden tam sayı. Ödemeler ve olay paraları ay sonunda işlenir; satın almalar anında düşer.
- **Kapasite:** kurucu 48 puan/ay + çalışanlar + ekipman/perk + yardımcılar (Göksel Bey, stajyer, kendi programımız) ± çay planı, Happy Hour, takvim (Ocak, bayram vb.), mesai. İş yükü = müşterinin bordro sayısı ve karmaşıklığından hesaplanan puan.
- **Doluluk** = iş yükü / kapasite. Ekranda sadece **Rahat / Dolu / Taşıyor** olarak görünür (ayrıntı sayfasında yüzde ve hata riski). %85 üstünde verim ve hata payı kötüleşir.
- **Hata riski:** ekip hata oranı, doluluk, olay etkisi ve mesaiyle belirlenir; hata, ay sonunda müşteriye telafi ücreti ve memnuniyet kaybı getirir.
- **İtibar (0–100):** teslim kalitesi, fuarlar ve başarımlarla artar; büyük müşteri tekliflerini ve ofis yükseltmelerini açar.
- **Müşteri memnuniyeti:** gecikme ve hata düşürür; çok düşen müşteri ayrılır. Zam pazarlığı her Ocak ayı başındadır.
- **Moral ve ekip:** her çalışanın bir özelliği ve morali var; gecikme, aşırı yük, mesai moralı düşürür; çay molası, Happy Hour, eğitim, pasta yükseltir. Düşük moral kapasiteyi azaltır. Terfi, mentorluk, yıllık maaş pazarlığı vardır.
- **İflas:** ay sonunu üst üste 3 kez eksi kasayla kapatmak (ilk 6 ay öğrenme dönemi sayılır) oyunu bitirir; yeni oyun başlatılır ya da yedek yüklenir.

## 4. Ofis seviyeleri

| Seviye | Ofis | Koltuk | Kira/ay | En çok müşteri | Yükseltme şartı |
|---|---|---|---|---|---|
| 1 | Tek kişilik oda | 0 | 350 TL | 6 | Başlangıç |
| 2 | Küçük bordro ofisi | 2 | 1.000 TL | 9 | 5 müşteri, 25.000 TL kasa |
| 3 | Büyüyen ofis | 4 | 3.000 TL | 12 | 8 müşteri, 80.000 TL, itibar 50 |
| 4 | Teknoloji ekibi (Göksel Bey) | 6 | 6.000 TL | 15 | 11 müşteri, 150.000 TL, itibar 70 |
| 5 | Genel merkez | 6 | 10.000 TL | 18 | 13 müşteri, 250.000 TL, itibar 85 |

Tekin Abi (çay, atmosfer) 2. seviyeden itibaren ofiste; çay planı ayrı küçük bir karardır. Müşteri ziyareti, yıllık stajyer ve ekipman/masa/dekor yatırımları ofisi büyütür ve sahneye görünür (masada monitör, koltuk vb.).

## 5. Seviye 5: yazılım ofisi, fuarlar, şube

**Yazılım ofisi (ikinci sahne, ekrandaki ‹ › oklarıyla geçilir).** En çok 6 yazılımcı, 5 seviye (Stajyer → Mimar), seviyeye göre maaş ve proje puanı; 8 ayda bir otomatik terfi. Kendi bordro programı 90 puanlık bir projedir (başlangıç ücreti 25.000 TL); bitince kapasite verir, hata azaltır ve diğer bordro bürolarına lisans geliri sağlar (aylık gelir ve bakım gideri). Ardından tek tek modüller: İzin, Fazla Mesai, Müşteri Portalı, Mobil Uygulama, Yapay Zekâ Asistanı (kapasite, hata, lisans veya memnuniyet etkileri).

**Etkinlikler ve fuarlar.** Yılda dört fuar kendi takvim ayında açılır: CHRO Summit (Mart), İK Zirvesi (Haziran), New HR Summit (Eylül), GPA – Global Payroll Association (Aralık). Etki: itibar, tüm müşterilerde memnuniyet ve ertesi ay ek teklif. Ofis partileri (yılbaşı, gezi, eğitim kampı) moral ve eğitim verir. Sonuna doğru **rakip baskısı** (Kartal Bordro) artar; kampanya ile geri çevrilir.

**Şube ofisi (üçüncü sahne).** 5 şehirden biri (İzmir, Ankara, Bursa, Antalya [mevsimsel], Gaziantep), açılış 300.000 TL ve 80 itibar. Oyuncu şubeyi oynamaz: müdür seçer (5 seviye), aylık net sonucu ay raporunda görür, ara sıra çıkan sorunlara (personel, şikâyet, denetim) müdahale eder.

## 6. Müşteri kataloğu

82 parodi müşteri, beş kademe: düşük seviyede Türk firmalarının parodileri; seviye 3–4'te daha büyük markalar; seviye 5'te yabancı devler. Her müşterinin sektörü, bordro sayısı, karmaşıklığı, ödeme günü ve ücreti vardır. Teklifler ayda birkaç tane gelir; itibar ve fuarlar sayıyı ve kaliteyi artırır.

## 7. Arayüz

- **Ana ekran:** ortada ofis sahnesi (ofis seviyesine göre; 5. seviyede oklarla üç ofis), altında iki küçük durum düğmesi (**Ekip** durumu, **Mesai**), ipucu çubukları ve tek büyük düğme (**Ayı çalış / Devam et / Sonraki aya geç**). Çalışana dokununca kişi kartı açılır. Sahnedeki teslim etiketine dokununca müşteri ayrıntısı ve öncelik seçeneği açılır.
- **Sekmeler:** Ofis, Müşteriler, Ekip, Finans, Yatırım (+ Profil).
- Kısa açıklamalar koç kartlarıyla verilir; ay raporu ay kapanınca kendiliğinden açılır.

## 8. Teknik

Saf `gameReducer` (UI'dan bağımsız; kod `src/game/` ve `src/portfolio/` altında alan bazında dosyalara bölünmüş), sürümlü yerel kayıt (eski biçimler için göç yok), sıkı kayıt doğrulaması, 189 birim testi ve çok politikalı denge simülasyonu (`src/balance.test.ts`: idle, careful, investor, grinder, managed). Piksel sanat varlıkları `tools/pixel/generate_assets.py` ile üretilir.

## 9. Denge notları (simülasyon, 100–200 tohum)

- Makul oyuncu 3./4./5. seviyeye ortanca 25./42./63. ayda ulaşır.
- Şube açan oyuncunun 144. aydaki ortanca kasası yaklaşık %16 yüksektir.
- Geç oyunda her şeyi satın alıp önlem almayan oyuncunun %15–37'si bir noktada iflasa gider; bu bilinçli bir zorluktur.
- Ortalama makul oyun 24. ayda iflas etmez; hiçbir şey yapmayan oyuncunun ~%6,5'i 24. ayda iflas eder.

## 10. Açık işler ve sonraki fikirler

1. **İş dağıtım tahtası:** ay başında hangi çalışanın hangi müşteriye bakacağını seçmek; uzmanlık ve eşleşme (kullanıcı onayladı, ayar çekilecek).
2. Telefonda gerçek oyun testi: tıklama alanları, taşmalar, yeni ekranlar (bu belge sırasında tarayıcıda görsel doğrulama yapılamadı).
3. Yazılımcılara moral ve rakibin yazılımcı kapması.
4. Otomatik taşma testleri (Playwright).
5. Müşteri karakter notları (etkisiz, sadece eğlence) — şimdilik hayır.
