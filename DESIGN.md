# Payroll Tycoon

**Hayal:** Garajdaki tek kişilik bordro bürosunu on yılda genel merkezli bir bordro şirketine büyüt; müşteriyi, ekibi ve kasayı aynı anda ayakta tut.

**Döngü:** ay başı (planla) → 4 hafta (çalış) → ay sonu (rapor).
- **Ay başı (1. hafta):** teklif kabul et, işe al, masa/ekipman al, eğitim ver, iş dağıt, mesai ve çay planı seç, ofis taşı. Bu kararlar yalnızca 1. haftada açıktır.
- **Haftalar:** "Bordroları hesapla" ile bir hafta işlenir; kapasite haftalara bölünür, teslim tarihleri gelir. Arada olay kartı çıkarsa oyuncu seçer.
- **Ay sonu:** tahsilat, kira, kurucu gideri ve maaşlar düşer; gecikme ve hata müşteri memnuniyetini ve itibarı bozar; hedef bonusları ödenir. Rapor kapanınca yeni ay başlar.

**Eylemler:**
1. **Müşteri seç:** teklif kabul et, bırak, Ocak'ta zam pazarlığı yap, sadık müşteriye peşin ödeme teklif et.
2. **Ekip kur:** işe al, kov, eğit, masa al, departman ve iş dağıtımı yap, izin planla.
3. **Kapasiteyi ayarla:** mesai temposu, çay planı, Happy Hour, ekipman.
4. **Yatırım yap:** ofis taşı, program ve satış köşesi al, etkinlik ve fuarlara katıl, rakibe karşı kampanya yap.
5. **Olaylara cevap ver:** her kartın iki seçeneği var, bedelleri ve kazançları kartta yazılı.
6. **Son katlar (L5):** yazılım ekibi kur, kendi bordro programını ve modüllerini geliştir, şube aç.

**Kazanma / kaybetme:**
- **Kazanma:** 120. ayın raporunda oyun şirketi puanlar (ofis, itibar, kasa, başarımlar, program, şube) ve bir unvan verir. Oyuncu Sonsuz Mod'da devam edebilir ya da yeni bir garajla baştan başlar.
- **Kaybetme:** 7. aydan sonra üst üste 3 ay eksi kasayla kapanırsa iflas. Ara cezalar: iki ay üst üste geciken ya da memnuniyeti 15'e düşen müşteri gider.

**Çeşitlilik (5. oyunu 1.'den farklı yapan):**
- Şirket adından gelen seed: teklifler, adaylar, olaylar ve rakiplerin gidişi.
- Kurucu tipi (Eski Müfettiş, İyi Hatip / Satışçı, Sistemci) ve ilk müşteri seçimi.
- Takvim: Ocak, Temmuz ve Aralık yoğun; yaz izinleri; yıl başı zam pazarlığı.
- Beş rakip firma kendi hızında büyür; baskıları arttıkça strateji değişir.
- Bedeli olan kararlar: kasayı bir sonraki ofise mi saklamalı, yoksa ekibe ve etkinliğe mi harcamalı? Mesai kapasite getirir, hata ve moral götürür.

**Oturum:** bir ay 1–3 dakika (tahmin, ölçülmedi). Tam hikâye 120 ay; birçok oturuma yayılır, her ay başı otomatik kaydedilir (son 12 ay geri alınabilir).

**İlk sayılar** (oyundaki değerler; kaynak `src/portfolio/model.ts`, `src/shop.ts`, `src/crew.ts`, `src/rivals.ts`):

| şey | değer |
|---|---|
| Başlangıç kasası / itibarı | 5.000 TL / 12 |
| Kurucu kapasitesi / aylık geçimi | 48 puan / 1.100 TL (her 3 ayda %5 artar) |
| Kira L1–L5 | 350 / 1.000 / 3.000 / 6.000 / 10.000 TL (kira da her 3 ayda %5 artar) |
| L2 şartı | 5 müşteri, 25.000 TL kasa, gecikmesiz ay · taşınma 6.000 TL |
| L3 şartı | 8 müşteri, 80.000 TL, 50 itibar · 25.000 TL |
| L4 şartı | 11 müşteri, 150.000 TL, 70 itibar · 60.000 TL |
| L5 şartı | 13 müşteri, 250.000 TL, 85 itibar · 100.000 TL |
| Masa / çalışan sınırı | L2 2/4 · L3 4/8 · L4–L5 6/12 (masa başına 2, paylaşan −%5 kapasite) |
| Masa fiyatı | 8.000 TL'den başlar, her masa 2.000 TL daha pahalı |
| Çalışan (kapasite / maaş) | Yeni mezun 26 / 800 · Dengeli 34 / 1.200 · Deneyimli 42 / 1.750 · Hızlı ama yorulur 40 / 1.350 TL |
| Tekir Abi / Köksal Bey | 800 TL/ay / 4.000 TL/ay (L4'te gelir) |
| Doluluk eşiği | %85: üstünde verim düşer, hata riski ve yorgunluk artar |
| Mesai | Yoğun +%12 kapasite, +4 risk, −3 moral · Çok yoğun +%25, +10, −8 |
| Hata / gecikme bedeli | ücretin %25'i |
| Müşteri memnuniyeti | 50'den başlar; ay sonunda zamanında +4, gecikme −12, hata −8, her ay −2; 15'e düşen gider |
| Olay kartı | ay başında %20, diğer haftalarda %30 şans; ayda en fazla 1 |
| Aylık hedef bonusu | 150–300 TL |
| Rakip baskısı | %30–50 arası her müşteriye ayda −3 memnuniyet; %50 üstünde doğrudan teklif yarışı |
| Peşin ödeme | memnuniyeti en az 85 olan müşteri, 3 ay peşin, %10 indirim, yılda bir |
| Program / şube | 25.000 TL / 300.000 TL (L5) |
| Final | 120. ay |

**Botlara göre bugünkü durum** (`npm run balance`, 20 seed, Aralık 2026):
- Akıllı oynayan botların çoğu 2. ofise 11–16. ayda taşınıyor. 24. aya kadar 3. ofise ancak üçte biri ulaşıyor.
- 96. ayda botların yalnızca dörtte biri Yönetim katında (L4), yaklaşık yedide biri Genel merkezde (L5).
- Uzun oyunda itibar medyanı 2–7'ye düşüyor ve rakip baskısı medyanı 0 görünüyor.

Bunlar denge için açık sorular, karar değil.
