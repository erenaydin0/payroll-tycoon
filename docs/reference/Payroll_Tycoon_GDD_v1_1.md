# PAYROLL TYCOON
## Game Design Document (GDD) v1.1

**Tarih:** 09.11.2026  
**Durum:** Tasarım tabanı / üretime hazırlık — v1.1 kapsam güncellemesi  
**Hedef platformlar:** Android ve iOS (yatay ekran), Steam (Windows; macOS hedefi ayrıca doğrulanacak)  
**Sanat yönü:** 2D izometrik, stilize ofis simülasyonu  
**Önerilen teknoloji:** Unity 6 + C# + resmî Unity AI ajan eklentisi / MCP  
**Oynanış:** Tek oyunculu, duraklatılabilir zaman akışı, yönetim simülasyonu  
**İlgili belge:** Payroll Tycoon — Tycoon Benchmark ve Mekanik Araştırması v1.0

> **Kararların niteliği:** Kullanıcının doğrudan belirttiği fikirler **[KARAR]**, önerilen ve henüz oyun testiyle onaylanmamış tasarımlar **[ÖNERİ]**, nicel parametreler **[DENGE TASLAĞI]** olarak düşünülmelidir. Bu v1.1 bir üretim tasarım belgesidir; tamamlanmış oyunun özellik listesi değildir. Yeni oranlar ve eşikler prototipte test edilecek hipotezlerdir.

---

## v1.1 değişiklik özeti (09.11.2026)

| Durum | Eklenen / netleştirilen konu | Karmaşıklığı düşük tutan çözüm | Hedef paket |
|---|---|---|---|
| **YENİ — [KARAR]** | Tek kişilik Sistem Destek (S3) | Cihaz arızaları zaman olay kartı; ayrı tamir mini oyunu yok | P1+ / P2 |
| **YENİ — [KARAR]** | Ücretli Happy Hour (S2) | Haftalık +%3 verimlilik, nakit gideri, cooldown | P1+ |
| **YENİ — [KARAR]** | Global Payroll Expo ve 3 stand (S3+) | Tek etkinlik ekranı; standlar satış fırsatı üretir | P2 |
| **NETLEŞTİRİLDİ — [ÖNERİ]** | Tek tuşla çalışan eğitimi | Maaş/skill sistemini kullanır, yeni departman yok | P1+ / P2 |
| **NETLEŞTİRİLDİ — [ÖNERİ]** | Büyük müşteriye bağımlılık göstergesi | Finans panelinde sadece uyarı/oran, ayrı kriz sistemi yok | P1+ |

**Sürüm prensibi:** P0 çekirdek bordro prototipi değişmez. Yeni etkinlikler bağımsız mini oyun, yeni harita veya karmaşık yapay zekâ gerektirmeyen, mevcut zaman / çalışan / satış / finans sistemlerinden beslenen modüllerdir. P1+ etiketli maddeler P1 çekirdek oynanışı tamamlandıktan sonra geliştirilebilir; ilk yayın adayı kapsamı P2'ye taşınabilir.

---

# 1. Yönetici özeti

**Tek cümlelik oyun vaadi:** Bir odada kağıt üzerinde bordro hesaplayan tek kişilik bir işletmeden, operasyon ve satış ekipleri yöneten, kendi bordro yazılımını geliştiren ve abonelik satan küresel bir payroll şirketine dönüş.

**Ana ilerleme hissi:** Oyuncunun bizzat yapmak zorunda olduğu işler önce çalışanlara, ardından süreç otomasyonlarına ve nihayet ürünleşmiş SaaS modüllerine devredilir. Her otomasyon yeni bir maliyet, risk veya stratejik seçenek yaratır.

**Üç ayak:** (1) Aylık bordro operasyonu ve müşterilere söz verilen hizmet seviyesi, (2) işe alım, kapasite ve ofis yönetimi, (3) IT araştırması ve outsourcing'den SaaS'a büyüme.

**Özgünlük iddiası:** Oyun gerçek bordro mevzuatını taklit etmeyi değil, bordro hizmeti sektöründeki operasyonel baskı, müşteri ilişkileri ve otomasyon ekonomisini erişilebilir karar mekaniklerine dönüştürmeyi hedefler.

**Hedef oyuncu:** Game Dev Tycoon / Startup Company tarzı hafif-orta derinlikte işletme simülasyonu sevenler; gerçek bordro bilmek ön koşul değildir. 15–30 dakikalık PC oturumlarına ve 5–15 dakikalık mobil oturumlara uyumlu olmalıdır.

**Kapsam dışı:** İlk sürümde gerçek bordro mevzuatı motoru, gerçek müşteri verileri, multiplayer, online-only, blockchain/kripto, gerçek para ile bordro işlemi, reklamla hızlandırma ve karmaşık karakter yaşam simülasyonu yoktur.

# 2. Tasarım ilkeleri ve çekirdek döngü

1. **Yaptır → devret → otomatikleştir:** Aynı sıkıcı etkileşim oyunun tamamında tekrarlanmamalı.
2. **Bilgilendirilmiş karar:** Hata ve müşteri kaybı gibi olaylar açıklanabilir nedenlerden doğmalı; sürpriz yalnızca sonuç çeşitliliği sağlamalı.
3. **Okunabilir ekonomi:** Müşteri başına katkı, departman kapasitesi, nakit akışı ve risk göstergeleri en fazla iki dokunuşta görülebilmeli.
4. **İki iş modelinin sinerjisi:** İç kullanım yazılımı outsourcing maliyetini düşürür; aynı teknoloji ayrı SaaS gelirine açılır.
5. **Görsel büyüme:** Her yeni ofis seviyesinde oda, mobilya, çalışan yoğunluğu ve yazılım ekipmanları somut değişir.
6. **Oyuncu hatayı onarabilmeli:** Tek bir başarısız olay geri dönülemez finansal ölüm spiraline neden olmamalı.
7. **Mobil öncelikli etkileşim:** Tüm önemli kararlar fare ve dokunmatik olarak tamamlanabilmeli; sürükleyip bırakma zorunlu değil.

**Ana döngü:** Müşteri adayı edin → teklif/sözleşme yap → bordro dosyası oluştur → çalışanlara ve araçlara iş ata → kalite/teslim riskini yönet → bordroyu kapat → fatura ve itibar sonuçlarını gör → maaş/ofis/araştırma yatırımı yap → yeni müşteriye açıl.

**İkincil döngüler:** Personel işe al/eğit/elde tut; ofis/masa kapasitesi artır; IT araştırması yürüt; SaaS aboneliklerini büyüt; olay/şikâyet/rakip aksiyonlarına tepki ver; bütçe uygunken Happy Hour veya sektör fuarına katıl; küçük cihaz arızalarını sistem desteğiyle yönet.

# 3. Zaman, oturum ve aylık kapanış

**[ÖNERİ]** Yönetimin merkezinde **aylık bordro dönemi** bulunur. Bir oyun ayı, etkinlik süresini açık gösterebilmek için **dört oyun haftasına** bölünür (gerçek takvim simülasyonu değil). Bir dönem, okunabilir altı aşamada yürür: ① müşteri edinimi ve sözleşme, ② veri toplama, ③ hesaplama, ④ kontrol/düzeltme, ⑤ onay ve teslim, ⑥ tahsilat / yenileme / ay sonu raporu.

- Zaman modeli: Duraklat, 1× ve 3×; olay kartları açıldığında oyun otomatik duraklayabilir. İlk ekonomiyi sabit adımlı simülasyon tick'leri yürütür, animasyonlar görseldir. `monthIndex` (0+), `weekInMonth` (1–4), `tickInWeek` tek saat kaynağından üretilir; haftalık buff süreleri buradan hesaplanır.
- **[DENGE TASLAĞI]** İlk dönemin rehberli oynanışı 4–7 dakika, sonraki normal dönemler 3–6 dakika hedefler. Sayılar prototip testinde ayarlanacak.
- Aylık rapor: Gelir (outsourcing + SaaS), personel/ofis/IT giderleri, kâr, nakit, müşteri memnuniyeti, teslim doğruluğu, gecikme, itibar, müşteri kazanımı/kaybı.
- Her dönemde mutlak felaket olayı çıkarılmaz. Oyuncu kararlarını sindirebilsin diye sistem uyarıları yoğunluk sınırıyla gösterilir.
- Mobilde kısa oturum: Kesin kayıt / otomatik kayıt; dönem ortasında güvenle çıkıp devam etme. Happy Hour haftası, fuar rezervasyonu, sistem arızası ve fırsat sona erme tarihi kayıt/yükleme sonrası aynı kalmalıdır.

# 4. Oyun başlangıcı ve ilk 20 dakika

| Zaman aralığı (hedef) | Oyuncu eylemi | Öğrenilen kavram | Geri bildirim |
|---|---|---|---|
| 0–2 dk | Tek odalı ofisi görür; ilk müşteriye ait örnek dosyayı açar | Müşteri, bordro, teslim tarihi | Kağıt yığını ve ilerleme çubuğu |
| 2–5 dk | Kısa manuel hesaplama/evrak kontrol mini görevini yapar | Kalite, doğruluk | İlk bordro tamamlandı |
| 5–8 dk | Faturayı tahsil eder, düşük riskli ikinci teklifi kabul eder | Nakit ve müşteri değeri | Aylık rapor ve itibar |
| 8–13 dk | İş yükü artar; uyarı ile manuel işin sınırını görür | Kapasite ve iş birikimi | Gecikme göstergesi |
| 13–20 dk | Seviye 2 koşullarını karşılar; taşınır; ilk çalışanı işe alır | Delegasyon ve masa kararı | Yeni izometrik ofis; Tekin Abi gelir |

Bu zamanlar teslim garantisi değil, oyun testi hedefidir. Eğitim akışında yalnızca gösterilen düğmeler tıklanabilir bir kilit sistemi kullanılmamalı; atlanabilir kısa yönlendirme tercih edilir.

# 5. Ofis seviyeleri, açılma koşulları ve görsel dönüşüm

**[KARAR]** Tekin Abi yalnızca **Seviye 2'de** görünür. Seviye 1'de yoktur. Seviye 2'de “Office Boy” işleviyle atmosfer ve güven hissi katar; ilk sürümde üretim bonusu, ücret, personel kontenjanı veya işe alma ekranı yoktur.

Açılma şartları **[DENGE TASLAĞI]** olup aşağıdaki eşikler kalıcı veriye gömülmek yerine ayarlanabilir veri tablosunda tutulacaktır.

| Seviye | Ofis kimliği | Yeni mekanikler | Örnek açılma şartı / görsel ödül |
|---|---|---|---|
| 1 | Tek kişilik oda | Kurucu; kağıt hesap; ilk müşteri; temel finans | Başlangıç; 1 masa, evrak ve küçük oda |
| 2 | Küçük bordro ofisi | İlk operasyon çalışanı; iş atama; masa satın al/hot-desk; Tekin Abi; **Happy Hour** | 2 müşteri + ilk dönemi teslim; geniş oda, Tekin Abi giriş sahnesi |
| 3 | Büyüyen outsourcing | Satış departmanı; satış aday havuzu; pazarlık; şikâyet; **1 kişilik Sistem Destek**; **global fuara giriş/stand 1** | 4 müşteri + olumlu nakit; satış köşesi ve küçük sistem masası |
| 4 | Teknoloji ekibi | IT departmanı; geliştirici; araştırma projesi; iç yazılım prototipi | 6 müşteri + finansal tampon; IT masaları |
| 5 | İlk ürün lansmanı | Temel bordro uygulamasının üretim sürümü; iç otomasyon; ilk SaaS satışı; **stand 2** | Bordro motoru projesi tamam; ürün sunum alanı |
| 6 | Güvenilir teknoloji şirketi | İzin + fazla mesai modülleri; fiziksel güvenlik; IT güvenliği ilk adımı | Belirli MRR + kalite eşiği; güvenlik noktası |
| 7 | Ölçeklenen servis şirketi | Avans; müşteri destek departmanı; gelişmiş SLA; **stand 3** | Artan portföy ve destek talebi; destek masaları |
| 8 | Kurumsal platform | Masraf modülü; kurumsal paket; hesap yöneticileri | Kurumsal sözleşme ve kârlılık eşiği |
| 9 | Çok ofisli şirket | Entegrasyon/API; ikinci ofis; liderlere iş devri | Kârlı yüksek kapasite, iki lokasyon |
| 10 | Küresel payroll şirketi | Yeni ülke ve pazarlar; şirket satın alma / büyük rekabet | Uzun dönem hedefleri; merkez kampüsü |

**Seviye ve araştırma ayrımı:** Bir ofis seviyesi bir özelliğin *yapılabilir* olduğunu gösterir; teknoloji düğümünü ayrıca araştırmak, geliştirmek ve yayına almak gerekir. Oyuncu tüm modüllere tek tuşla ulaşmamalıdır.

# 6. Manuel bordro mini oyunu ve otomasyona geçiş

**[KARAR]** Seviye 1'de kurucu bordroyu kağıt üzerinde hesaplıyor hissi vermelidir. Gerçek SGK/vergi mevzuatını hesaplatmayacağız: oyun içi örnek belgelerde basitleştirilmiş gelir/ek ödeme/kesinti kartları bulunur.

**Mini oyun M1 — Evrak kontrolü [ÖNERİ]:** Gelen dosyada eksik imza, yanlış personel sayısı veya tutarsız fazla mesai kartı işaretlenir. Süre 20–45 sn. Sonuç: kalite puanı ve tekrar iş yükü.

**Mini oyun M2 — Bordro hesap fişi [ÖNERİ]:** 2–4 kısa sayısal kartın net sonucunu seçme veya sürükleyip yerleştirme. Tekrarlı veri girişi yoktur. Başarısızlık cezası düşük; oyuncu kısa öğretici alır.

**Mini oyun M3 — Son kontrol / teslim [ÖNERİ]:** 3 dosya içinden riskli olanı seçme, onaya gönderme. Ay sonu kapanışında 10–30 sn.

**Aşamalı azaltma:** Seviye 2'de işler çalışana atanabilir; Seviye 3'te tekrarlı görevler toplu onaylanabilir; Seviye 5'te bordro motoru otomatik hesaplar. Mini oyunlar isteğe bağlı “kalite denetimi” veya özel olay kartı olarak kalabilir. Oyun, hızlı refleks veya gerçek aritmetik becerisini stratejinin önüne koymaz.

**Anti-tekrar koşulu:** Oyuncu bir mini oyunu üç kez başarıyla tamamladıysa erişilebilir “otomatik çöz / devret” seçeneği açılabilir; tek tip görevi bir dönemde zorunlu en fazla 1–2 kez göster.

# 7. Müşteri ve sözleşme modeli

**Müşteri arketipleri:** Mikro işletme, KOBİ, hizmet şirketi, perakende zinciri, üretim şirketi, büyük holding. Her biri çalışan sayısı, değişken bordro oranı, teslim hassasiyeti, fiyat duyarlılığı, SaaS yatkınlığı ve şikâyet eğilimi içerir.

**Müşteri alanları:** ID, isim, sektör, headcount, complexity (0.8–2.0), relationship (0–100), contractPrice, serviceTier, SLA, payrollWorkload, assignedEmployees, activeModules, contractTerm, renewalDate, churnRisk, paymentReliability.

**Sözleşme seçenekleri:** Fiyat; hizmet paketi (yalın bordro / bordro + kontrol / premium SLA); teslim hedefi; hizmet kapsamı; ödeme vadesi. Çok ucuz teklif kazanma olasılığını artırır ancak marjı aşındırır. Sürekli zarar ettiren sözleşmeyi yeniden fiyatlama veya kapatma seçeneği olmalı.

**Örnek [DENGE TASLAĞI]:** Müşteri A: 40 kişi, karmaşıklık 1.2, kişi başı baz ücret 60 oyun birimi → aylık outsourcing ücret = 40 × 60 × 1.2 = 2.880 birim (sözleşme paketi / indirim etkiler). Gerçek piyasa fiyatı değildir.

**İtibar:** On-time delivery, doğruluk, çözülme süresi, müşteri kaybı ve pazarlık adaletiyle birikir. Yüksek itibar kaliteli teklif havuzunu açar; tek gecikmede aşırı çökmez.

**[v1.1 / ÖNERİ] Portföy yoğunlaşma uyarısı (kolay):** `concentration = biggestClientMonthlyRevenue / max(1, totalClientMonthlyRevenue)`. Tek müşterinin gelir payı örneğin %35'i aşınca Finans/Müşteriler ekranında “Büyük müşteriye bağımlılık” uyarısı çıkar. **Yeni rastgele müşteri kaybı olayı veya otomatik ceza eklenmez**; yalnızca mevcut portföy bilgisini anlaşılır hâle getirir. Expo'nun ürettiği fırsatlar bu yoğunlaşmayı azaltmak için kullanılabilir.

# 8. Operasyon departmanı ve kapasite yönetimi

**[KARAR]** Tek bir operasyon uzmanı birden fazla müşteri yönetebilir; temel sınırlayıcı “müşteri sayısı” değil **iş yükü puanı**dır.

**[DENGE TASLAĞI]**

- Bir müşteri dönemi iş yükü: `W_client = (baseCase + headcount × perPerson × complexity) × variableFactor × manualToolFactor`.
- `manualToolFactor` başlangıçta 1.0; yazılım modülleriyle örneğin 0.75 ve sonra 0.55 olabilir. Artışlar üst üste kontrolsüz çarpılmamalı.
- Bir çalışanın kapasitesi: `C_employee = baseCapacity × skillFactor × motivationFactor × workstationFactor × toolFactor`.
- Portföy dağıtımında `utilization = Σ assignedWorkload / Σ capacity`.
- Risk önce %85–90 doluluktan sonra hissedilmeli; %100'ü aşınca gecikme ve hata eğrisi daha hızlı yükselmeli.
- Birden çok müşteri yönetiminde bağlam değiştirme cezası düşük ve sınırlı tutulmalı; yüksek çalışan becerisi bu cezayı azaltabilir.

**Örnek kapasite hesabı:** 60 baz kapasite × 1.10 beceri × 0.95 ortak masa × 1.00 motivasyon = 62.7. Oyuncu iki adet 20 ve bir 15 iş yükü puanlı müşteri atayabilir; portföy %88 doludur.

**Operasyon ekranı:** Solda çalışanlar (kapasite / kalite / moral), sağda müşteriler (yük / kalan süre / risk), ortada atama alanı. Mobilde iki sütun yanyana sığmıyorsa sekmeli seçim kullanılmalı.

**Gecikme davranışı:** Zamanında kapatılan dönemde sözleşme ücreti ve memnuniyet korunur; gecikmede küçük telafi maliyeti veya müşteri ilişkisi kaybı oluşur. Tahsilat gecikmesi ve şikâyet aynı olaydan iki kez cezalandırılmamalı.

# 9. İşe alım, personel kalitesi, ücret ve motivasyon

**[KARAR]** Her departmanda daha iyi çalışan daha yüksek potansiyel getirmelidir; ancak pahalı, zor bulunur ve yönetim beklentileri yüksek olabilir.

**Çalışan veri modeli:** id, ad, department, role, skill(1–100), speed, precision, communication, creativity, experience, salaryDemand, morale, stress, loyalty, trait[0..2], trainingProgress, workstationId, schedule, activeAssignments.

| Departman | Yüksek kalitenin getirisi | Maliyet / denge unsuru |
|---|---|---|
| Operasyon | Daha hızlı ve daha doğru bordro | Maaş ve sınırlı kapasite |
| Satış | Daha değerli lead, dönüşüm, pazarlık | Maaş + komisyon; operasyonu boğabilme |
| IT | Daha hızlı geliştirilen modül, daha az bug | Maaş, teknik borç / bakım |
| Destek | Kısa yanıt, daha az churn | Çözüm kapasitesi ve iş yükü |
| HR (ileri) | İşe alım havuzu, eğitim, personel tutma | Bölüm maliyeti |
| Güvenlik | Daha yüksek olay engelleme | Sürekli maaş, riskin sıfırlanmaması |

**Çalışan nitelikleri:** “Titiz” doğruluk +%6 hız −%3; “İkna edici” satış kazanma +%5; “Mentor” ekip eğitim +%4; “Çabuk yorulan” yüksek dolulukta moral daha hızlı düşer. Bunlar taslak örneklerdir; negatif özellikler komik ama cezalandırıcı olmayacak.

**İşe alım:** Aday listesi her dönemde yenilenir; önceden görülen uzmanlık, maaş beklentisi ve 1–2 eğilim vardır. Kalite ve maliyet birlikte karşılaştırılır. Oyuncu deneme süresi / eğitim / terfi / zam / işten çıkarma kararları verir.

**[v1.1 / ÖNERİ] Basit çalışan eğitimi:** S2'den itibaren Personel kartında “Eğitime gönder” butonu. Nakit bedelini ödeyince seçilen tek uzmanlık değeri **+2 puan** (100 tavan); aynı personele **üç oyun ayından önce** tekrar eğitim yok. Eğitime özel sahne, eğitmen karakteri veya eşzamanlı ders simülasyonu yapılmaz. Maliyet [DENGE TASLAĞI] `200 + currentSkill × 5` oyun birimi; eğitim harcaması finans raporuna ayrı gider olarak yansır. Satış ve sistem destek becerilerinde de aynı ortak kural kullanılabilir.

**Şikâyet sonrası işten çıkarma:** Mümkün ancak çoğunlukla otomatik olarak en iyi seçenek olmamalı: boşalan işin dağıtımı, yeni işe alım maliyeti ve ekip moral etkisi açıkça gösterilmeli. Risk nedeninde aşırı iş yükü varsa çalışanı cezalandırmak sorunun kökünü çözmez.

# 10. Masa ve ofis mekaniği

**[KARAR]** Çalışan işe alırken yeni masa satın alma veya mevcut masayı paylaşma tercih edilir. Ortak masa küçük verim kaybı yaratır.

**[ÖNERİ]** Masa paylaşımı “hot-desk” mantığıyla modellenir: Bir masa iki çalışana atanabilir; animasyonda aynı anda aynı sandalyede bulunmazlar, çalışma vardiyası/zaman aralığı bölüşülür. Paylaşan her çalışanın üretkenliği başlangıçta **×0.95**. Üçüncü kişinin aynı masayı paylaşması kapalıdır; aşırı kalabalık dengeleme için ileride açılabilir.

| Koşul | Örnek çarpan | Not |
|---|---:|---|
| Standart kişisel masa | 1.00 | Referans |
| Hot-desk paylaşımlı | 0.95 | Bir masa / iki personel |
| Konforlu ergonomik ekipman | 1.05 | Ücretli yükseltme |
| Aşırı kalabalık / gürültü | 0.90 | Başka nedenlerle çifte düşürme sınırlandırılmalı |

**Ofis görseli:** Izgara/snap tabanlı mobilya yerleşimi, oda düzeyinde hazır prefabrik modüller; serbest bina mimarisi **MVP dışı**. Çalışanların izometrik masalara yürüdüğü basit animasyon; gerçek iş hesapları görselleştirmeden bağımsızdır. Masa taşırken kayıt bozulmaz.

# 11. Satış departmanı

**[KARAR]** Yüksek kaliteli satışçı daha iyi müşteri getirmelidir. Bunun tek başına kazanmayı garantilememesi için üç aşamalı huni önerilir: Lead edinimi → teklif hazırlığı → pazarlık/kapanış.

- Lead değeri müşteri potansiyeli, piyasa ve satıcının uzmanlığına bağlıdır. İyi satışçı aday havuzunun üst değer dilimine erişir; sınırsız lead üretmez.
- Satış kazanımı teklif fiyatı, itibar, müşteri ihtiyacı, satıcı becerisi, servis kapasitesi ve rekabet üzerinden hesaplanır.
- **[DENGE TASLAĞI]** `p_win = clamp(0.05, 0.85, 0.20 + 0.003×salesSkill + reputationBonus − pricePenalty − capacityPenalty − competitionPenalty)`; parametreler testte ayarlanır.
- Müşteri kazanınca operasyon kapasitesi üzerindeki beklenen yük teklif aşamasında gösterilir: “Yeni anlaşmayla ekip doluluğu %82 → %107”.
- Oyuncunun stratejisi: Daha az ama yüksek marjlı müşteri mi, çok sayıda küçük müşteri mi? İkisi de oynanabilir kalmalı. **v1.1:** Fuar standı doğrudan sözleşme imzalamaz; buraya yalnızca ek `Lead` kayıtları sağlar ve satış çalışanı / kurucunun normal teklif sürecine girer. Böylece fuar etkinliği mevcut satış sistemini yeniden kullanır.

# 12. Sistem Destek: tek kişi ve düşük etkili cihaz arızaları [v1.1]

**[KARAR]** Seviye 3'te **Sistem Destek** rolü açılır; departman kontenjanı **tam olarak 1 çalışanla sınırlıdır**. Seviye 4'te açılan yazılım geliştiricisi / IT departmanından farklıdır: Sistem destek bordro motoru geliştirme puanı üretmez, yalnızca günlük ofis ekipman sorunlarını daha hızlı çözer. Seviye 1 kağıt dönemi boyunca bilgisayar arızası olayı yoktur. Seviye 2'de operasyon çalışanlarının temel ofis bilgisayarları kullanılmaya başlayınca çok düşük olasılıklı arızalar görülebilir.

**İşleyiş (düşük geliştirme maliyeti):**

1. `EquipmentIncidentSystem`, kullanılan iş istasyonu başına dönemsel küçük bir arıza ihtimalini bir kez kontrol eder. Başlangıç oranı [DENGE TASLAĞI] **aktif masa başına ayda %8**; bütün ofis için **haftada en fazla 1, ayda en fazla 2** arıza. Yeni oyuncunun ilk iki öğretici haftasında bu olay kapalıdır.
2. Olay tek bir operasyon personelinin kapasitesini geçici azaltır. Normal bir olay **o çalışanın aylık efektif kapasitesinden %1–2** götürebilir; oyuncu alarm yağmuruna tutulmaz. Bir personele ait toplam arıza kaybı **ayda %3'ü aşmaz**.
3. Sistem destek çalışanı varsa arıza çözüm süresi kısalır; efektif kapasite kaybı başlangıçta **%0,25–0,6** aralığına düşer. Daha kaliteli personel daha hızlı çözer. **Arıza oluşma olasılığı ve tamir başarısı ayrı parametredir.**
4. Sistem personeli yoksa arıza kendi kendine / dış servisle çözülür. Oyuncu isterse küçük bir **dış servis ücreti** ödeyerek beklenen kaybı azaltabilir; bu işlem zorunlu değildir.
5. Oyun mantığında arıza `WorkstationId`, `AffectedEmployeeId`, `StartedTick`, `ResolveTick`, `CapacityLoss`, `ResolutionMode` alanlarıyla temsil edilir. Kare kare fizik simülasyonu veya ekipmana tıklayıp tamir mini oyunu **yoktur**.

| Sistem desteği | Olay başına örnek kapasite kaybı | Ekonomi etkisi |
|---|---:|---|
| Destek yok, normal arıza | %1–2 (etkilenen çalışan) | Ufak teslim/kapasite baskısı |
| Destek yok, dış servis | %0,5–1,0 + servis ücreti | Nakit ↔ hız tercihi |
| Yeni sistem uzmanı | %0,4–0,6 | Aylık personel maliyeti |
| Deneyimli sistem uzmanı | %0,25–0,4 | Daha yüksek maaş, daha hızlı çözüm |

**UI:** Ofis çalışanının yanında küçük “bilgisayar arızası” ikonu; sistem uzmanının yanında tamir süreci görseli; önemli olmayan vakalar haftalık özet paneline gruplanır. `Sistem Destek: 0/1` veya `1/1` gösterilir. Tekin Abi sistem desteği personeli değildir ve bu istatistikleri değiştirmez.

**Denge hedefi:** Bir arıza **tek başına büyük müşterinin kaybına neden olmamalı**. Gerçek teslim tarihi riskine etki edecekse düşük ve açıklanabilir bir çarpan olarak uygulanmalı; aynı kesinti hem kapasite kaybı hem ayrıca sabit gecikme cezası şeklinde iki kere sayılmamalıdır. Sistemi ilk kez işe almak düşük ölçekli ofis için zorunlu olmamalı, çalışan ve masa sayısı arttıkça makul bir seçenek hâline gelmelidir.

# 13. IT departmanı, araştırma ve bordro SaaS

**[KARAR]** IT Seviye 4'te açılır; yazılımcı işe alınır ve ilk temel bordro uygulaması **projeyle geliştirilir**. Uygulama Seviye 5 eşiğinde kullanıma / SaaS satışına hazır hale gelir. Sonraki ofis seviyelerinde izin-fazla mesai, avans ve masraf modülleri açılır.

**Ürün geliştirme durumları:** Kilitli → araştırılabilir → tasarımda → geliştirmede → testte → yayında → bakımda. Her aşama IT kapasitesi tüketir. Görevler özellik puanı, kalite puanı ve borç puanı üretir.

**Teknoloji ağacı:**

| Teknoloji | İlk açılma | Operasyon etkisi | SaaS etkisi |
|---|---|---|---|
| Temel bordro motoru | S4 araştırma / S5 lansman | Manuel iş yükünü düşürür | Payroll Basic paketi |
| İzin yönetimi | S6 | Devamsızlık/veri toplama yükünü azaltır | Modül ek satışı |
| Fazla mesai | S6 | Değişken ödeme hata riskini düşürür | Modül ek satışı |
| Avans | S7 | Avans kayıtlarını otomatikleştirir | Üst paket yükseltmesi |
| Masraf | S8 | Masraf talebi ve kontrol süresini azaltır | Enterprise paketine katkı |
| API/entegrasyon | S9 | Veri aktarımı süresini azaltır | Kurumsal satışta avantaj |
| Gelişmiş güvenlik | S6+ | Sızıntı olasılığını düşürür | Kurumsal güven puanı |

**SaaS müşteri yolculuğu:** Potansiyel müşteri → deneme/sunum → abonelik → onboarding → aktif abonelik → yenileme/upgrade/churn. SaaS müşteri sayısı ile bordro outsourcing müşteri sayısı ayrı listelenir; bir müşteri **hibrit** olarak iki hizmeti birlikte satın alabilir.

**Abonelik ekonomisi [DENGE TASLAĞI]:** `MRR = Σ(active seats × packageSeatPrice × discount) + moduleAddOns − credits`. Bu ölçüm aylık tahmini gelir; nakde dönüşme vadeleri ayrı.

**Hata yönetimi:** Yazılım sürümü iyi ise hız artar. Yetersiz test birikmiş teknik borç ve bug riskini artırır; oyuncu geliştirme, bakım ve QA arasında IT kapasitesi paylaştırır. Bir bug her müşteriyi otomatik olarak mahvetmez; risk kapsamı, önem düzeyi ve çözüm süresiyle sınırlandırılır.

# 14. Müşteri desteği, şikâyetler ve SLA

**Şikâyet nedenleri:** Geciken teslim, bordro hatası, eksik veri yüzünden gecikme, yavaş destek, SaaS kesintisi, fiyat anlaşmazlığı. Olayın arayüzünde “neden ve etkileyen faktörler” mutlaka görünür.

**Kararlar:** İş yükünü yeniden dağıt; ek kontrol yaptır; çalışana eğitim ver; müşteriye indirim/telafi sun; farklı çalışana ata; sözleşmeyi yeniden müzakere et; çalışanın işine son ver. İlk üçü sıklıkla makul çözüm olmalıdır.

**SLA seviyesi:** Standart: daha rahat hedef, düşük fiyat; Premium: yüksek fiyat, yüksek doğruluk / daha kısa çözüm beklentisi; Enterprise: yüksek gelir, cezai şartlar ve ilişkisel risk. Kontrat düzenli raporları müşteri yenileme şansını etkiler.

**Şikâyet hesaplama [ÖNERİ]:** Risk çarpanları personel doluluğu, çalışan hassasiyeti, yazılım kalite skoru ve geçikme miktarı ile oluşur. Uygulanacak olayların ay başına toplamı sınırlanır. İyi bir oyuncu sıfır risk değil, öngörülebilir düşük risk yakalayabilmelidir.

# 15. Güvenlik ve rekabet olayları

**[KARAR]** Rakipler fikir çalmaya çalışabilir; güvenlik görevlisi belirli bir seviyeden (öneri: **S6**) sonra alınır ve olayı engelleme şansı çalışanın kalitesine bağlıdır.

| Savunma | Örnek koşullu engelleme olasılığı |
|---|---:|
| Güvenlik yok / temel erişim kontrolü | %20 |
| Standart güvenlik görevlisi | %65 |
| Deneyimli güvenlik görevlisi | %85 |
| Güvenlik + IT güvenlik kontrolü | %95 |

**Önemli ayrım:** Bu oranlar bir **girişim oluştuktan sonra** savunma testinin başarı şansıdır. Rakip girişiminin görülme ihtimali ayrı, düşük frekanslı ve görünür risk faktörlerine bağlı tutulur. Girişim ile başarı aynı rastgele zarla hesaplanmaz.

**Rakip davranışları:** Müşteriye daha iyi fiyat verme; uzman çalışan ayartma; yeni modül piyasaya sürme; fiziksel ziyaret sırasında rakip fikir çalma girişimi (oyunsu, mizahi); kamuya açık ürün karşılaştırmaları. Başarılı sızıntı geçici pazar avantajı / ertelenen IT proje getirisi yaratır; tüm şirketin nakdini aniden silmez.

**İleride:** Güvenlik kameraları, ziyaretçi kartı, NDAs ve erişim hakları; bunların gerçek hayattaki riskleri aşırı basitleştirmeden komik olay kartlarıyla anlatımı.

# 16. Tekin Abi — özel karakter sözleşmesi

**[KARAR]**

- Seviye 1'de görünmez.
- Seviye 2'ye ilk taşınma sonrasında ofise girişini belirten kısa bir sahne / diyalogla gelir.
- İsim: **Tekin Abi**. Rol etiketi: **Office Boy**.
- Başlangıçta görevi görseldir; yetenek puanı, maaş gideri, iş kuyruğu, personel limiti ve kazanma bonusu YOKTUR.
- Animasyon seti: çay taşıma, koridorda dolaşma, ara sıra kapı açma; NPC çarpışmaları ve ses tasarımı düşük maliyetli.
- [ÖNERİ] Seviye 6+ mizahi kısa olaylarda görünür; bu yalnızca anlatı katmanıdır, başlangıç kararı değiştirilmez.

**Kabul ölçütü:** Yeni oyun S1'de Tekin Abi yok; S2 geçişinden sonra Tekin Abi görünür ve hiçbir ekonomi hesabına etki etmez. Sistem Destek işe alımı, Happy Hour etkinliği veya fuar standı Tekin Abi'nin rolünü değiştirmez.

# 17. Mini oyun portföyü ve görev yoğunluğu

| Kod | Mini görev / etkileşim | Ana beceri | Açıldığı aşama | Tekrar ve otomasyon |
|---|---|---|---|---|
| M1 | Kağıt bordro / kısa hesap | Dikkat / örüntü | S1 | S2'den sonra delege edilebilir |
| M2 | Eksik belge avı | Kontrol / öncelik | S1 | Ara sıra denetim görevi |
| M3 | Müşteri teklif pazarlığı | Risk / değer dengesi | S3 | Otomatik satışçıya devredilebilir |
| M4 | Ay sonu öncelik sıralama | Kapasite planlama | S2 | 1 tık iş atama ile hızlandırılır |
| M5 | Yazılım sprint planlama | Hız / kalite / borç | S4 | Proje yöneticisi açılınca kolaylaşır |
| M6 | Bug triage | Öncelik / maliyet | S5 | QA departmanıyla seyrekleşir |
| M7 | Şikâyet görüşmesi | Sebep / çözüm | S3 | Destek ekibiyle otomasyon |
| M8 | Güvenlik olayı | Hazırlık / önlem | S6 | Nadir olay kartı |
| E1 | Global Payroll Expo stand seçimi | Pazarlama bütçesi / fırsat seçimi | S3 | Dört ayda bir, isteğe bağlı |
| E2 | Happy Hour düzenleme | Bütçe / kısa süreli verimlilik | S2 | Ayda en fazla bir, bir hafta sürer |
| E3 | Sistem arıza bildirimi | Personel yatırımının değerini görme | S2 (destek S3) | Otomatik çözülür; oynanabilir mini oyun değil |

**Tasarım kuralı:** E1–E3 **etkinlik / olay** olarak sınıflanır; ayrı tam ekran mini oyun değildir. Bunlar dahil, görevlerin hiçbiri yüksek refleks gerektiren arcade mini oyun değildir. Temel çekim noktası anlamlı seçimdir. Devredilebilir / atlanabilir olmalı; aynı aylık kapanışta 3'ten fazla zorunlu mini görev gösterilmemeli. Kötü sonuç kurtarılabilir olmalı.

# 18. Mini etkinlikler: Global Payroll Expo ve Happy Hour [v1.1]

## 18.1 Global Payroll Expo — üç stand seviyesi

**[KARAR]** Oyunda bordro endüstrisi için uluslararası bir fuar bulunur. Çalışma adı **Global Payroll Expo**; “Global Payroll Association” ifadesi kullanıcı referansıdır, gerçek kurum adı/marka olarak kullanılacaksa isim ve marka uygunluğu daha sonra kontrol edilmelidir. Oyuncu standa ücret ödeyerek katılır; elde ettiği fayda **doğrudan müşteri sayısına ekleme değil, satış fırsatı (qualified lead)** oluşturmadır.

**[ÖNERİ]** Fuarlar **dört oyun ayında bir** düzenlenir. Takvimde **bir ay önceden** duyurulur; katılım istemiyorsa para kaybetmez. Seviye 3'te erişilir. Seçenekler aynı ekranda üç stand kartı olarak gösterilir; ayrı fuar haritası, karmaşık ziyaretçi yürüyüş AI'ı veya stand inşa editörü bu sürümde yoktur.

| Stand | Ofis seviyesi | Örnek tek seferlik bedel [DENGE TASLAĞI] | Etkinlikten gelen fırsat aralığı | Görsel |
|---|---|---:|---|---|
| **Stand 1 — Mini** | S3+ | 1.000 oyun birimi | 2–3 qualified lead | Basit masa + banner |
| **Stand 2 — Profesyonel** | S5+ | 3.200 oyun birimi | 4–6 qualified lead | Ekran, 2 panel, küçük görüşme alanı |
| **Stand 3 — Premium** | S7+ | 7.500 oyun birimi | 7–10 qualified lead | Geniş stand, sunum ekranı, özel görüşme alanı |

**İki aşamalı sonuç:** `(1) Stand → yeni fırsat`, `(2) Satış yeteneği + teklif + itibar + operasyon kapasitesi → kazanılan sözleşme`. Fuar tek başına otomatik kazanım garantisi vermez. Açılan SaaS modülü yoksa fuar fırsatları outsourcing odaklıdır; S5 sonrası ilgi alanına göre SaaS fırsatları da gelebilir. Daha yüksek stand, aday sayısı ve ortalama potansiyel kalitesini artırabilir; **gerçek kazanılan müşteri sayısı** satış performansıyla belirlenir.

**Kolay uygulama:** Oyuncu etkinlik kartında bütçesine göre bir stand seçer; nakitten ücret bir kez düşer, seeded rasgeleliğe göre geçerli `Lead` nesneleri oluşturulur ve mevcut `SalesSystem` kuyruğuna eklenir. Fırsatlar **en fazla iki oyun ayı** geçerli olur; stoklanıp sınırsız büyümez. Sadece bir stand seçilebilir; sonuç ekranında “9 fırsat, 3 teklif gönderildi, 1 müşteri kazanıldı” gibi ayrı göstergeler yer alır. Etkinlik tamamlandıktan sonra stand yükseltme veya ikinci ücret tahsilatı yapılamaz.

**Denge kısıtları:** Kurumsal müşteriler için itibar/seviye kilitleri stand ile baypas edilmez; mevcut kapasitesi yetersiz oyuncuya fırsat kazandırmak kriz doğurabilir ama otomatik kabul ettirmez. Stand maliyeti ve beklenen *net* müşteri getirisi denge simülasyonunda kontrol edilir. 3. standın oyuncu için her koşulda en iyi seçim olması engellenir; küçük ofis için ilk stand maliyet/yarar açısından makul kalır.

## 18.2 Happy Hour — ofis içi ücretli mini etkinlik

**[KARAR]** Oyuncu **S2'den itibaren**, bütçesi uygunsa **Happy Hour** düzenleyebilir. Etkinlik anında nakitten ödeme düşülür ve katılan ofis çalışanlarının üretkenliğine **yalnızca ilgili oyun haftasında küçük bir bonus** gelir. NPC eğlence mini oyunu, sosyal ilişki simülasyonu veya dekorasyon ekranı eklenmez.

- **Zaman:** Haftalık plan panelinden etkinlik seçilir; **ayda en fazla bir kez** uygulanır. Bonus düzenlendiği haftanın sonunda otomatik biter; sonraki aya taşınmaz. Etkinlik aynı hafta içinde ikinci kez satın alınamaz.
- **Ücret [DENGE TASLAĞI]:** `HappyHourCost = 200 + 50 × EligibleEmployeeCount` (oyun birimi). Oyuncu butona basmadan önce toplam ücreti ve nakit sonrası bakiyesini görür. **Tekin Abi ücret hesabına katılmaz**; çalışan sayısını artırmaz.
- **Buff [DENGE TASLAĞI]:** İlgili hafta için `HappyHourProductivityMultiplier = 1.03` (**+%3**). Operasyon, satış, IT ve sistem destek çalışanlarının temel üretkenlik hesaplarına **en son tek kez** uygulanır; güvenlik engelleme yüzdesine, müşteri itibarına veya kalıcı skill puanına eklenmez. Bu aşamada ikinci bir kalıcı moral bonusu yoktur.
- **Koruma:** Mutlaka peşin ödeme; kredi kullanımı veya negatif bakiye yok. Buff süresi oyun saatine bağlıdır; oyunu kapatıp açınca yeniden başlamaz. Birden fazla Happy Hour üst üste bindirilmez.
- **Görsel:** Masaların yakınında kısa animasyon / küçük kutlama ikonları ve üst şeritte “Happy Hour +%3, bu haftanın sonuna kadar” göstergesi. Tekin Abi arka planda görünebilir ama ekonomi etkisi yoktur.

**Tasarım amacı:** Yoğun bordro haftasında kısa süreli, bütçeye bağlı küçük avantaj. Happy Hour doğru zamanlamada fayda sağlayabilir, ancak **zararı telafi eden sınırsız buff** veya zorunlu her-hafta satın alımı olmamalıdır.

## 18.3 Etkinlik takvimi, finans ve UI

- **Ortak haftalık sistem:** `SimulationClock` ay/hafta referansını sağlar. Birden çok zamanlayıcı yazılmaz; `EventSystem` yalnızca olay kurallarını saklar.
- **Etkinlik panosu:** S2'de Happy Hour butonu; S3'te duyurulan global fuar; kartta açılma şartı, maliyet, tahmini kazanım ve bitiş zamanı okunabilir.
- **Finans muhasebesi:** Fuar bedeli `MarketingSpend`, Happy Hour `OfficeEventsSpend`, harici cihaz servisi `IncidentCosts`; yeni kalemler nakit iki kez azaltmaz. Sistem çalışanı maaşı `Salaries` içindedir.
- **Sıklık:** Aynı haftada en fazla **1 büyük sunulan olay kartı** (kritik son teslim krizi hariç). Happy Hour ve fuar oyuncunun seçtiği isteğe bağlı etkinliklerdir, zorunlu mini oyun sayılmaz.
- **Kayıt:** `ExpoParticipation(eventId, standTier, paid, generatedLeadIds, processed)` ve `HappyHourState(weekId, paid, expiresAtTick, bonusApplied)` kayıt içinde tutulur. Kaydet/yükle sonra çift ödeme, çift müşteri üretimi veya buff uzaması olmamalıdır.

## 18.4 Karmaşıklık sınırı ve sonraki sürümler

**Bu sürümde yok:** Ayrı izometrik fuar mekânı, gerçek NPC ziyaretçi hareketleri, 3D stand yerleştirme, real-time pitch mini oyunu, stand görevlisi atama çizelgesi, Happy Hour için eşya/dekor/yiyecek envanteri, arkadaşlık göstergesi, arıza için manuel kablo tamiri mini oyunu. Böylece yeni fikirler mevcut `GameClock + Sales + Finance + EmployeeCapacity + Event` servisleri üzerinden yürür.

# 19. Ekonomi ve denge taslağı

## 19.1 Kaynaklar

1. Nakit: Ayrılmamış para, borç / maaş ve ofis giderlerinin rezervi.
2. Outsourcing MRR: Müşteri sözleşmelerinden tahakkuk eden düzenli gelir.
3. SaaS MRR: Aktif aboneliklerin aylık gelir beklentisi.
4. İtibar (0–100): Kalite ve ilişki kaynaklı pazar çarpanı.
5. Operasyon kapasitesi: Dönem başına tamamlanabilir iş yükü.
6. IT geliştirme puanı: Yazılım projelerini ilerleten kaynak.
7. Kalite / teknik borç: Risk, hız ve bakım maliyeti üzerinde etki.
8. Çalışan morali / stres: Performans ve ayrılma riski.

## 19.2 Aylık kârlılık

`NetResult = CollectedOutsourcing + CollectedSaaS − Salaries − OfficeRent − EquipmentAmortization − Hosting − SalesSpend − OfficeEventsSpend − TrainingSpend − IncidentCosts − DebtService`. Fuar bedeli **SalesSpend** altında, sistem çalışanı maaşı **Salaries** altında sayılır; aynı gider iki defa eklenmez.

**İlk dönem örneği [DENGE TASLAĞI]:** 2 küçük müşteri × 1.500 gelir = 3.000; kira 350 + kurucu işletme gideri 450 + hata telafisi 0 = 800 → 2.200 faaliyet katkısı. Yeni bordro uzmanı maaşı 1.100 olduğunda üç müşteriye ulaşma ihtimali açılır. Bu rakamlar **oyun birimidir**, Türkiye bordro ücretleri veya gerçek maaşlar değildir.

## 19.3 Kapanış riskleri

- Doluluk %0–85: Düşük baz risk.
- Doluluk %85–100: Dikkat gerektiren risk artışı.
- Doluluk %100 üstü: Gecikme ve tekrar iş artışı; ancak ilk taşma direkt büyük müşteri kaybına yol açmaz.
- Yanlış hesap nedeniyle oluşan işin ikinci maliyeti (rework) görünür olsun.
- SaaS modülleri operasyonu iyileştirdiğinde müşterinin ücretini otomatik düşürmesin; marj artışı veya fiyat rekabeti oyuncunun kararına bağlı olsun.

## 19.4 Büyümeyi frenleme ve öğrenme

- Nakitte en az 1 aylık gider rezervi göster, 2+ aylık gider rezervi teşvik edilsin.
- Piyasa fırsatları kalitesine göre sınırlı, ancak aynı senaryo hep aynı sırada çıkmamalı.
- Yeni departman açmanın hem sabit maliyeti hem ilerleme getirisi olsun.
- Çok yüksek becerili çalışan ilk dönemlerde erişilemez; ortalama çalışan eğitimi makul alternatif sunmalı.
- Ofis seviyesinde tek metrik “para” olmasın: müşteri, itibar, kalite ve AR-GE gereksinimleri kapsansın.
- Matematiksel formüller oyun testinde kapalı kutu yerine ayrıntılı telemetri ile incelenebilsin. **v1.1:** Fuardan gelen lead başına maliyet, Happy Hour’un o haftaki efektif kapasite getirisi ve sistem destek yatırımının önlediği kayıp kapasite ayrı raporlanmalı. Bu üç özellik şirketi tek başına sonsuz büyütmemeli.

# 20. Pazar, rakip AI ve olay motoru

**Önerilen pazar modeli:** Her müşteri arketipi için talep, fiyat duyarlılığı ve kalite beklentisi. Rakipler basit profillerden oluşur: ucuzcu, teknoloji odaklı, kurumsal, agresif satışçı. Simülasyon ekonomisi ilk sürümde tam “rakip şirket yönetim oyunu” değil, sınırlı müşteri/iş gücü baskısı üretir.

**Olay aileleri:** (a) müşteri verisinde eksiklik, (b) büyük müşteri fırsatı, (c) bordro son teslim tarihi, (d) personel ayrılma / zam isteği, (e) yazılım sürüm hatası, (f) rakip indirim / bilgi girişimi, (g) mevzuat güncellemesi temalı araştırma zorunluluğu, (h) Tekin Abi'nin mizahi ofis olayı, **(i) düşük etkili cihaz arızası, (j) isteğe bağlı Happy Hour ve (k) dönemsel global fuar**. Son üçü v1.1'de standart olay çerçevesiyle uygulanır.

**Adil RNG:** Her kayıt için seed saklanır; olay koşulu, tetikleme cooldown'u ve potansiyel zarar sınırı vardır. Kötü olay aynı oyuncuya peş peşe gelmesin. Gösterilen olasılık varsa simülasyon da ona uymalı. Bir hata tetiklendiğinde oyuncuya en az bir kurtarma eylemi verilmeli.

# 21. Kullanıcı arayüzü ve kontrol

**[KARAR]** Telefon *yalnızca yatay ekran* (landscape). PC için pencere/tam ekran; ana tasarım 16:9, 16:10 ve geniş ekran uyumu test edilecek. UI, güvenli alanları (kamera çentiği) ve ölçeklendirmeyi dikkate alır.

**Ana ekran iskeleti:**

- Üst şerit: Nakit | aylık net | itibar | aktif müşteri | **ay/hafta göstergesi** | dönem ilerlemesi | durdur/1×/3×.
- Orta: Pan ve zoom yapılabilen 2D izometrik ofis; çalışanlar, masalar ve küçük statü baloncukları.
- Alt: **Müşteriler, Operasyon, Personel, Satış, IT, Finans, Ofis** sekmeleri. Açılmayan sekmeler kilitli ve açıklamalı. **v1.1:** Yeni ana sekme eklenmez; Happy Hour “Ofis / Etkinlikler”, fuar “Satış / Etkinlikler”, sistem uzmanı “Personel / Sistem Destek” altında görünür.
- Sağ/sol açılır çekmece: Olay/şikâyet kartları ve görev listesi; uzun tablolar ofis üzerine yarı opak tam sayfa panel olarak açılır.

**Mobil:** Tek dokunma seçer; pinch zoom ve iki parmak pan; kritik butonlar büyük dokunma alanı; sürükleme alternatifli. **PC:** Sol tık / sağ tık, fare tekerleği, Esc kapat, Space pause, 1/2/3 hız, kolay yeniden bağlanabilir kısayollar.

**Erişilebilirlik:** Renk dışında ikon/metin etiketleri; altyazı, arayüz ölçeği, hareket/animasyon azaltma, sayı biçimi; yüksek kontrast; mini oyun zaman baskısı kapatılabilir.

**Varlık stratejisi:** Tek izometrik açı, tutarlı tile ölçüsü, 2D sprite atlasları; her sprite için aynı ışık/gölge yönü, izometrik occlusion ve sorting kuralı. İlk prototipte geçici geometrik sprite, sonra lisansı kayıtlı özgün varlıklar.

# 22. Teknik tasarım ve AI-first üretim

**Stack:** Unity 6, C#, 2D Tilemap / Isometric Grid, UI Canvas, ScriptableObject konfigürasyonu, JSON kayıtları, GitHub kaynak kontrolü, Unity EditMode ve PlayMode testleri. Unity'nin 2026 resmî ajan/MCP aracı editör bağlamına erişebiliyor; sürüm ve abonelik koşulları kurulurken doğrulanmalıdır. Kaynak: https://unity.com/features/ai

**Çekirdek mimari:**

- `GameState`: şirket, zaman, para, müşteriler, çalışanlar, ofis, teknoloji ilerlemesi, olay seed'i.
- `SimulationClock`: bağımsız hız / pause / tick; yalnızca tek kaynak zaman tutar.
- `PayrollOperationsSystem`: müşteri yükü, çalışan kapasitesi, iş dağıtımı, teslim ve hata.
- `SalesSystem`: aday havuzu, teklif, pazarlık, sözleşme; **v1.1** fuar kaynak etiketli `Lead` nesnelerini normal dönüşüm hunisinde işler.
- `PeopleSystem`: işe alım, eğitim, işten çıkarma, moral, hot-desk; **v1.1** tek tık eğitim cooldown'u ve sınırlı sistem destek rolü.
- `ResearchSystem`: bağımlı teknolojiler, proje puanı, kalite ve sürüm.
- `SaaSSystem`: abonelik, paket, churn, destek yükü, hosting.
- `EventSystem`: koşul, cooldown, seed, sonuç ve müdahale eylemleri; **v1.1** `ExpoEvent`, `HappyHourEvent` ve düşük etkili `EquipmentIncident` olaylarını koordine eder.
- `FinanceSystem`: sözleşme tahakkuku, tahsilat, gider, nakit kapanışı; **v1.1** pazarlama/Happy Hour/eğitim/servis harcaması kategorilerini ayrı izler.
- `ProgressionSystem`: ofis seviyesi ve özellik kilidi; **v1.1** S2/S3/S5/S7 etkinlik ve stand kilitleri.
- `SaveService`: sürümlü JSON, atomik yazma, en az 3 otomatik kayıt noktası; **v1.1** etkinlik katılımı, buff bitişi, arıza durumu ve eğitim cooldown'u alanlarını içerir.
- `Presentation`: sahne, animasyon, panel, ses ve izometrik karakterler; iş kurallarından ayrı.

**Ayar verisi:** `ClientArchetype`, `EmployeeTrait`, `OfficeLevelDefinition`, `ResearchNode`, `ServicePackage`, `EventDefinition`, `ExpoTierDefinition`, `HappyHourDefinition`, `EquipmentIncidentDefinition`, `BalanceConfig` örneklerinde veri-kod ayrımı. UI rakamları çekirdek `GameState` üzerinden güncellenir; UI doğrudan para hesabı yapmaz.

**Performans:** Sahnedeki çalışan görünürleri yüksek sayıya çıktığında animasyon LOD / pooling; her çalışan için her kare ağır pathfinding çalıştırma; ekonomi her frame yerine simülasyon tick'leri ile hesaplanır. İlk sürümde 30+ gerçek zamanlı yürüyen karakter gerekmiyor.

**AI çalışma protokolü:** (1) küçük issue ve kabul kriteri yaz, (2) ajan C# ve gerekli sahne değişikliklerini yapsın, (3) derleme ve testleri çalıştırsın, (4) gerçek cihazda kısa oynanış kontrolü, (5) ekran görüntüsü ve ekonomi loguyla değerlendirme, (6) pull request ve bir sonraki iş. Üçüncü parti AI'ın değiştirdiği dosyalar için diff ve lisans denetimi gerekir.

**Test katmanları:** Saf C# formül testleri; deterministik 12-ay simülasyon testleri; Save/Load migrasyon testi; sahne yükleme smoke testleri; Android/iOS güvenli alan kontrolleri; Steam PC kontrol testleri.

**v1.1 bağımlılık zinciri:** `SimulationClock(hafta)` → `FinanceSystem(peşin ücret)` → `EventSystem(fuar/happy hour)` → `SalesSystem(lead)` ve `PeopleSystem(kapasite buff)`; `EquipmentIncidentSystem` → `PayrollOperationsSystem` kapasite çarpanı. Yeni modüller oyun saatini ve nakdi kendileri değiştiremez; event action sonucu idempotent olmalıdır.

# 23. Kapsam katmanları: prototip, vertical slice, v1.0, sonrası

| Kapsam | Dahil | Kesinlikle dahil değil |
|---|---|---|
| P0: Mekanik prototip | 1 oda, kağıt bordro mini görevi, 1–3 müşteri, tahsilat, 1 ay kapanışı | **Yeni etkinlik yok:** Happy Hour, fuar ve sistem destek P0 dışı; SaaS, satış AI, rakipler yok |
| P1: Vertical slice | S1–S3, Tekin Abi S2, işe alma/atama, masa paylaşımı, satış, şikâyet, ilerleme ve kayıt; **P1+ isteğe bağlı:** Happy Hour ve basit eğitim | Fuar üç stand, ayrı etkinlik sahneleri, çok ofis, tam teknoloji ağacı |
| P2: İlk satılabilir sürüm adayı | S1–S6; IT, temel payroll SaaS, izin/fazla mesai, güvenlik; **Sistem Destek ve kısıtlı arızalar; Happy Hour; fuar standı 1–2; portföy uyarısı** | S7 stand 3, etkinlik haritası, tüm pazarlar / şirket satın alma / MP |
| P3: Genişleme | S7–S10; **fuar standı 3**, avans, masraf, destek, entegrasyon, ikinci ofis, büyük rakipler | Gerçek mevzuat ayrıntıları, ayrıntılı etkinlik haritaları |

**Bu belge tüm vizyonu tanımlar; P0/P1'in geliştirme sırasını değiştirmez.** S1–S3 döngüsü eğlenceli değilse SaaS sistemine başlamayacağız.

# 24. Üretim yol haritası ve örnek backlog

**Aşama A — Ön üretim (game design freeze):** GDD, benchmark, ekran şeması, ekonomi simülasyonu, varlık stili ve doğrulama hedefleri. Çıktı: önceliklendirilmiş backlog ve test tablosu.

**Aşama B — P0 prototipi:** Unity repo, izometrik sahne, `GameState`, saat, müşteri modeli, manuel bordro görevi, kapanış raporu, kayıt. Bitti ölçütü: oyuncu tek ofiste müşteri kabul edip dönemi bitirir; çıkıp devam edebilir.

**Aşama C — P1 vertical slice:** Seviye 2-3, Tekin Abi, çalışan adayı, masa hot-desk, birden fazla müşteri atama, satış ve şikâyet; bu çekirdek bittiğinde **tek buton eğitim** ve **Happy Hour** P1+ olarak eklenebilir. Bitti ölçütü: operasyon doluluğu yönetilebilir; önemli seçimler ekonomiye yansır.

**Aşama D — IT/SaaS:** Seviye 4-6, sprint/araştırma, temel motor, SaaS aboneliği, izin-fazla mesai, yazılım kalite hatası; **v1.1 Sistem Destek + kısıtlı arıza olayları** (sadece S3 kilidiyle), **fuar takvimi ve stand 1–2** satış sistemi tamamlandıktan sonra eklenir. Bitti ölçütü: yazılıma yatırım outsourcing maliyetini ve yeni MRR'ı izlenebilir biçimde değiştirir.

**Aşama E — Güvenlik / içerik / büyüme:** Güvenlik, rakip olayları, yeni müşteri arketipleri, müşteri destek ve sonraki modül ağacı; S7 ile **fuar standı 3** ve diğer düşük maliyetli olay kartları. Bitti ölçütü: oyun sistemleri birbirini etkiler ama tek olay oyun bitirmez.

**Aşama F — Yayın kalitesi:** Kontroller, dokunmatik UX, ses, performans, denge, açılış rehberi, Steam/mağaza gereksinimleri, yedekleme. Bitti ölçütü: hedef cihazlarda çökmeyen build, yeni oyuncunun yardım almadan ilk dönemi kapatması.

## 24.1 Örnek hikâyeler ve kabul kriterleri

- **PT-001 Kağıt bordro:** Yeni oyunda ilk dosya açılır; 3 adımlık mini görev doğru/yanlış geri bildirim verir; çözüm `GameState`e yalnızca bir kez uygulanır; sahne yeniden yüklemede tamamlanma korunur.
- **PT-002 Ay kapanışı:** Dönemde teslim edilmeyen dosyalar gecikme olarak işaretlenir; gelir/gider raporu her defasında aynı seed ve aksiyonlarda aynı sonucu üretir.
- **PT-003 Ofis S2:** Ön şartlar tamamlanınca yükseltme seçilir, yeni oda yüklenir, Tekin Abi görünür; S1'de kesinlikle görünmez; ekonomiyi değiştirmez.
- **PT-004 İşe alım:** Adayın maaşı, becerileri ve masa ihtiyacı görünür; bütçe yetmezse açıklamalı engel; istihdam sonrası kapasite ve maaş yükü güncellenir.
- **PT-005 Ortak masa:** Bir masaya en fazla iki çalışan atanır; ikisinin verim çarpanı 0.95; görselde aynı sandalye üzerinde eş zamanlı çakışma yoktur.
- **PT-006 Çoklu müşteri:** Uzman kapasitesini aşmadan üç müşteri alabilir; doluluk gösterilir; müşteri çıkarılınca yük anında güncellenir.
- **PT-007 Satış:** Beceri ve fiyat, fırsat sınıfına ve kazanma olasılığına etkili; teklif kabulünde beklenen operasyon doluluğu görünür.
- **PT-008 Şikâyet:** Kök neden, en az üç çözüm eylemi ve işten çıkarma seçeneği görünür; maliyet / itibar etkileri hesaplanır.
- **PT-009 IT kilidi:** S3'te IT açılmaz; S4'te geliştirici ve proje açılır; araştırma tamamlanmadan otomasyon bonusu uygulanmaz.
- **PT-010 SaaS:** S5 bordro motoru yayınlanmadan abonelik satılamaz; yayınlandıktan sonra MRR ve hosting gideri ay kapanışında görünür.
- **PT-011 Güvenlik:** S6 sonrası görevli alınabilir; saldırı üretimi ile engelleme zarları bağımsız; sonuçlar kayıtta deterministiktir.
- **PT-012 Cihazlar:** Landscape telefon güvenli alanında hiçbir birincil işlem kontrolü kesilmez; PC'de aynı oyun fareyle oynanır.
- **PT-013 Haftalık saat:** Dört hafta / ay geçişi tek `SimulationClock` ile yürür; pause ve 3× buff süresini yanlış uzatmaz; kaydet-yükle haftayı korur.
- **PT-014 Happy Hour:** S1'de kapalı; S2'de maliyet görünür; peşin ödeme bir kez alınır; +%3 çarpan yalnızca ilgili hafta uygulanır; aynı ay ikinci satın alma engellenir; Tekin Abi masrafa katılmaz.
- **PT-015 Expo stand 1–3:** S3'te mini, S5'te profesyonel, S7'de premium stand açılır; aynı fuarda tek stand alınabilir; satın alım bir kere yapılır; lead sayısı doğru aralıktadır, **sözleşmeler otomatik kazanılmaz**.
- **PT-016 Expo dönüşüm ve kayıt:** Fuar lead'leri iki oyun ayı içinde normal satış hunisinden geçer; başlatma/yeniden yükleme lead kopyalamaz; bütçe yetmezse fuar katılımı engellenir.
- **PT-017 Sistem Destek:** S3'te kontenjan **1/1**'dir; işe alınan kişi yazılım geliştirme puanı üretmez; arızada etkilenen çalışanın kaybı konfigüre edilen küçük üst sınırı aşmaz; ekibin olması bu kaybı azaltır.
- **PT-018 Eğitim:** Her çalışan 3 aylık cooldown ile tek beceride +2 (maks. 100) alır; eğitim ücreti bir kez tahsil edilir; tekrarlanan save/load ekstra artış üretmez.
- **PT-019 Portföy göstergesi:** En büyük müşteri gelir payı %35 sınırını aştığında uyarı çıkar, azaldığında kaybolur; uyarı tek başına otomatik ceza/olay yaratmaz.

# 25. Dengeleme KPI'ları ve doğrulama planı

| Hedef | Başlangıç ölçütü [DENGE TASLAĞI] | Test yöntemi |
|---|---|---|
| İlk tamamlanmış bordro | Öğreticisiz oyuncu < 7 dk | 5–10 yeni oyuncu testi |
| İlk personel işe alımı | İlk 20–30 dk içinde ulaşılabilir | Yönlendirmesiz oturum kayıtları |
| Mini oyun tekrar yorgunluğu | Zorunlu tekrar < 3 / dönem | 60 dk test ve görüşme |
| Kaybedilebilir ama kurtarılabilir ekonomi | Yanlış tek seçim anında iflasa yol açmaz | 100 seeded 12-ay koşusu |
| Risk okunabilirliği | Oyuncu gecikme sebebini doğru açıklar | Kısa görev-sonrası soru |
| Kaydet/yükle | İş sonuçları değişmez | 100 otomatik kayıt geri yükleme |
| Performans | Hedef cihazlarda stabil 30 FPS taban; daha yüksek hedef cihaz bazlı | Low-/mid-range telefon ölçümü |
| UI kullanılabilirliği | Bütün kritik dokunma hedefleri erişilebilir | Farklı en-boy oranlarında manuel QA |
| Fuar yatırımının algılanması | Oyuncu “lead ≠ kazanılan müşteri” farkını anlar | 10 kişilik kontrollü test, 12 aylık seeded ekonomi |
| Happy Hour etkisi | Haftalık verim +%3, ayda en fazla bir | Simülasyon formül testi, kayıt/yükle testi |
| Sistem arızasının etkisi | Tek olay çalışan aylık kapasitesinde max %2; personel ayı max %3 | 1000 seed × 12 aylık stres testi |
| Sistem çalışanı üst sınırı | Aynı anda yalnızca 1 sistem uzmanı | İşe alma/işten çıkarma testleri |

**Ekonomi testi:** 1000 farklı seed için 24 aylık otomatik oyun simülasyonu; agresif satış, kontrollü büyüme, önce IT gibi politika botları karşılaştırılır. Nakit-eksi ve kapasite taşması dağılımı incelenir. Bütün stratejiler eşit olmasın, ancak tek baskın meta kalmasın.

# 26. Ticari model, yayın ve riskler

**[ÖNERİ]** Önce tek oyunculu premium oyun; zorunlu reklam, pay-to-win veya bekleme süresi satın alma yok. Steam ve mobil fiyatlandırma ayrı değerlendirilebilir. V1.0'da mağaza entegrasyonunun ekonomi tasarımını bozmasına izin verme.

**Platform yolu:** Önce tek Unity kod tabanında PC + Android prototipi; ardından gerçek iOS testleri. Mac derlemesi / Apple cihaz imzalama, Steamworks, başarımlar ve Steam Cloud daha sonraki paketleme adımlarında ele alınır. Aynı oyun kaydı formatı mümkün olduğunca platform bağımsız olsun.

**Başlıca riskler ve önlemler:**

| Risk | Etki | Önlem |
|---|---|---|
| Manuel mini oyun sıkıcı / tekrarlı | Yüksek | 3 kez sonra devretme ve atlama; ilk 15 dk test |
| Çok fazla alt sistem aynı anda | Yüksek | Seviye kilitleri ve aşamalı onboarding; v1.1 etkinlikleri P0 dışı tut |
| AI kodu zor bakım / çakışan sistemler | Yüksek | Mimari sınırlar, test, küçük PR, kod inceleme |
| Tutarsız izometrik sprite | Yüksek | Tek sanat rehberi, tile ölçüsü, lisans kontrolü |
| Ekonomi kendiliğinden sonsuz büyür | Yüksek | Maliyet eğrisi, müşteri talebi, fuar lead son kullanma süresi, 1000 seed deneyi |
| Şikâyet / güvenlik RNG haksız hissedilir | Orta | Olasılık açıklaması, cooldown ve zararın üst sınırı |
| Mobil UI PC bilgileriyle boğulur | Yüksek | Bağlamsal paneller, tek Etkinlikler alt paneli, okunabilir font ve gerçek cihaz testi |
| Yasal telif / karakter / lisans | Orta | Özgün karakter ve varlıklar, asset kayıt defteri |

# 27. Açık kararlar ve v1.2 gündemi

1. Oyunun mizah tonu: hafif ofis komedisi mi, daha gerçekçi kurumsal mı? [ÖNERİ: hafif mizahi ama kararlar ciddi]
2. Kurucunun avatarı özelleştirilebilir mi? [ÖNERİ: önce sabit karakter]
3. Oyunun para birimi ve ülke kurgusu? [ÖNERİ: kurgusal küresel para birimi; gerçek mevzuattan kaçın]
4. Seviye geçişlerinin sayısal eşikleri ve bölüm süreleri testle belirlenecek.
5. Mini oyunu tamamen kapatma / otomatik hesap seçeneğinin açılma zamanı testle belirlenecek.
6. İlk lansman P2 (S1–S6) mı yoksa dar P1 + erken erişim mi? Oynanabilir test sonucu karar verilecek.
7. Tekin Abi'nin görsel kimliği ve diyalogları özgün tasarlanacak, henüz referans resmi yok.
8. Bir müşterinin hem outsourcing hem SaaS satın almasının fiyat / operasyon etkisi prototiple dengelenecek.
9. [v1.2 adayı] Fuar için tek ekran yerine özgün izometrik fuar alanı gerçekten değer katıyor mu? Önce kart tabanlı sürümün işe yaradığı kanıtlanmalı.
10. [v1.2 adayı] Happy Hour bonusu her departmanda +%3 mü kalmalı, yoksa yalnızca operasyon mu? İlk sürüm tek çarpanlıdır.
11. [v1.2 adayı] Sistem arızaları masa sayısına göre ne sıklıkta görülmeli? İlk sürümde olay ayda 2 ile sınırlıdır.

# Ek A — Doğrudan alınan temel kararların kontrol listesi

- [x] Mobil yatay ekran; Steam PC hedefi.
- [x] 2D izometrik ofis; küçük odadan büyük ofise görünür büyüme.
- [x] Başlangıçta kağıt üzerinde manuel bordro; yazılım yok.
- [x] Seviye 2'de Tekin Abi (Seviye 1'de **yok**); başlangıçta işlevsiz.
- [x] İş yükü artınca çalışan alımı ve ofis büyümesi.
- [x] Tek uzman birden fazla müşteri yönetebilir.
- [x] Personel kalitesinin tüm departmanlarda anlamlı etkisi.
- [x] Satış ekibi daha yüksek nitelikli ve kârlı müşterilere erişir.
- [x] Şikâyet, işten çıkarma ve alternatif müdahaleler.
- [x] Masa satın alma / paylaşımlı masa / hafif verim cezası.
- [x] Seviye 4 IT ekibi; kendi temel bordro yazılımını geliştirme.
- [x] Seviye 5 yazılımın operasyon ve SaaS etkisi.
- [x] İzin, fazla mesai, avans ve masraf modüllerinin aşamalı açılması.
- [x] Daha üst seviyelerde güvenlik ve rakip bilgi sızdırma girişimleri.
- [x] Olasılıkların ayrı modellenmesi ve denge testleri.
- [x] **v1.1:** Happy Hour (S2), ücretli ve tek haftalık küçük buff; aylık cooldown.
- [x] **v1.1:** Global Payroll Expo (S3+) ve üç ücretli stand seviyesi; daha çok **lead**, otomatik kazanılan müşteri değil.
- [x] **v1.1:** Sistem Destek (S3) bir kişiyle sınırlı; küçük cihaz arızalarını hızlı kapatır.
- [x] **v1.1:** Basit çalışan eğitiminin maliyet/cooldown kuralı; portföy yoğunlaşma göstergesi.
- [x] **v1.1:** Yeni özellikler çekirdek P0 kapsamına alınmaz; ayrı event sahnesi gerektirmez.

# Ek B — Kaynak ve araştırma notu

Bu belgedeki sektör/oyun karşılaştırmalarının geniş kaynak listesi ve oyun-oyun analizleri eşlik eden **Tycoon Benchmark ve Mekanik Araştırması v1.0** belgesindedir. Unity AI araçlarına dair güncel açıklama: https://unity.com/features/ai . Bu GDD'deki bütün örnek rakamlar ve oyun süreleri **tasarım hipotezi**dir, dış kaynaklarla doğrulanmış piyasa ölçümleri değildir.
