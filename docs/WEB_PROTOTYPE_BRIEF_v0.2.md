# Payroll Tycoon Web Prototype Brief v0.2

Tarih: 30 Kasım 2026  
Durum: İlk geliştirme için çalışma kapsamı  
Hedef: Dikey öncelikli mobil tarayıcı; yatay mobil ve masaüstü tarayıcı da desteklenir (30 Kas 2026 kararı)

İlk teslim, sıcak bir izometrik ofiste tek kurucunun tek müşteriye ait bordroyu hazırladığı, tahsilatı yaptığı ve oyun ayını kapattığı bir prototiptir. Küçük bir görsel seti özenli üretmek ve bu döngüyü tamamlamak önceliklidir. İlk prototipin kapsamını bu belge belirler; bütün oyunun büyüme vizyonunu GDD v1.1 korur.

## 1. Dayanaklar ve değişiklikler

Kaynaklar `docs/reference/Payroll_Tycoon_GDD_v1_1.md`, aynı belgenin PDF kopyası ve `Payroll_Tycoon_Art_Direction_Guide_v1_0.pdf` dosyalarıdır. Tasarım sohbetindeki web yaklaşımı ve kullanıcı tarafından kabul edilen hızlı prototip önerisi birlikte değerlendirilmiştir.

GDD'nin Unity ve C# önerisi bu teknik denemede React, TypeScript ve Vite ile değiştirilir. Bu karar tam oyunun başka motora taşındığı veya bütün platformların doğrulandığı anlamına gelmez.

GDD'deki yatay mobil hedef, Seviye 1'de tek kurucu, kağıt bordro ve Tekin Abi'nin yalnızca Seviye 2'de görünmesi korunur. İlk müşteri sayısı, GDD'deki 1–3 aralığının alt sınırı olan 1'dir.

Sanat rehberinin bütün P0 üretim listesini ilk teslimde tamamlamayacağız. Yürüyüş, yön setleri ve kapsamlı animasyonlar ertelenir. Zaman da ilk denemede rehberli işlem adımlarıyla ilerler; gerçek zamanlı 1×/3× akış ve kapasite dengesi bu teslimle doğrulanmaz.

## 2. İlk oyuncu deneyimi

1. Oyuncu 6×5 mantıksal hücreye göre düzenlenmiş tek odalı ofisi ve kurucuyu görür.
2. İlk müşterinin bedeli, dosyası ve teslim hedefi açılır. Sözleşme kabul edilir.
3. Evrak kontrolünde belirgin bir eksik veya tutarsız bilgi seçilir ve düzeltilebilir.
4. Kağıt hesap fişinde kurgusal temel ücret, ek ödeme ve kesintiden net tutar seçilir. Gerçek SGK/vergi hesabı yapılmaz.
5. Son kontrol ve teslim onayı verilir. Hata varsa düşük maliyetli düzeltme seçeneği gösterilir.
6. Fatura tahsil edilir. Aynı işlem ikinci kez para üretemez.
7. Ay sonunda ofis ve kurucu giderleri bir kez düşülür. Gelir, gider, sonuç ve kasa raporu açılır.
8. Oyuncu sonraki aya geçebilir veya yarıda çıkıp kaydından devam edebilir.

İlk ayın 4–7 dakika sürmesi, GDD'den alınan bir oyun testi hedefidir; geliştirme süresi taahhüdü değildir. Refleks baskısı ve tekrarlı sayı girişi gerekmez. P0'da bir bordro dosyası vardır, diğer müşterilere ait sahte etkileşimler eklenmez.

## 3. Görsel üretim

**Stil güncellemesi (30 Kas 2026):** Sanat dili artık 2:1 izometrik pixel art'tır (bkz. `ART_ASSETS_v0.2_PIXEL.md`); aşağıdaki low-poly, PNG boyutu ve ImageGen ifadeleri eski sürüm içindir. Sanat dili 2D izometrik, mat, yumuşak low-poly görünümüdür. Kaynak oran 2:1, zemin tile ölçüsü 256×128 pikseldir. Işık üst-soldan gelir; gölgeler kısa, yumuşak ve alt-sağa yönelir. Kalın siyah kontur ve fotoğraf dokusu kullanılmaz.

Korunan palet:

- Payroll Navy `#24364B`: başlıklar ve koyu yüzeyler.
- Office Teal `#5E9FA8`: operasyon vurguları.
- Frost Blue `#DAE8E7`: açık duvar ve ikincil yüzeyler.
- Paper Cream `#F3EEE5`: evrak ve arayüz zemini.
- Warm Coral `#E59B74`: sınırlı insan ve durum vurgusu.
- Sage Lime `#B7C77B`: büyüme ve başarı vurgusu.
- Honey Wood `#C99568`: masa ve ahşap yüzey.
- Slate Blue `#486A87`: sandalye ve ikincil arayüz.

İlk set: zemin, arka duvarlar/kapı/pencere, masa, sandalye, oturan kurucu, küçük dolap, hesap makinesi, kağıt yığını ve bir bitki. Masa, karakter ve oynanışla değişen evrak ayrı katmanlardır. Kağıt yığınının az/orta/çok durumu ve tamamlanma damgası oyun durumunu yansıtır.

Önce masa, dolap, kurucu ve zemin birlikte değerlendirilir. Açı ve ölçek tutarlıysa oda tamamlanır. İlk karakter sabit oturan pozdadır; gerekirse hafif nefes veya çalışma hareketi eklenir. Her kareyi bağımsız AI üretimiyle çoğaltmak yerine tutarlı tek karakter referansı kullanılır.

Rehberin kapağındaki bütün sahne atmosfer referansıdır. O sahneden otomatik parçalar kesilip üretim sprite'ı sayılmaz. Ayrı sprite'lar tek tek üretilip perspektif, gerçek alfa, kenar, gölge ve ölçek açısından incelenir. İlk asset denemesi yapılmadan konseptle aynı kalite garanti edilmez.

PNG'ler RGBA ve yeterli şeffaf kenar boşluğu içerir. Adlandırma `PT_FUR_Desk_Basic_NE_v001.png` benzeri rehber düzenini izler. Her varlık için kaynak/üretim yöntemi, kullanım izni, boyut, footprint, ayak/zemin pivotu ve sürüm kaydedilir. Unity PPU ayarları web'e aynen taşınmaz; aynı mantıksal ölçek ve pivot web koordinatlarında korunur. Gerçek 3D üretimi ve Blender kurulumu başlangıç bağımlılığı değildir.

## 4. Mobil arayüz

**Karar değişikliği (30 Kas 2026):** Oyun dikey öncelikli tasarlanır; yatay ve masaüstü de desteklenir. Dikeyde ofis sahnesi üstte, görev paneli altta durur ve ana eylem düğmesi panel altında sabit kalır. Yön, en/boy oranıyla seçilir; “yatay çevir” ekranı yoktur. GDD'deki “yalnızca yatay” kararı bu prototip için geçersizdir; GDD ayrıca güncellenmelidir.

Ofis merkezde kalır. Üst şeritte para, dönem ve ilerleme görünür. P0 yalnızca Müşteri, Bordro ve Finans işlemlerini sunar. Görev açıldığında sağ panel gelir; kısa ekranlarda panel ofisin üstüne açılabilir. Ayrıntılı yedi sekmeli GDD arayüzü sonraki seviyelerle büyür.

Önemli eylemler yaklaşık 44–48 CSS px dokunma alanıyla başlar ve gerçek cihazda kontrol edilir. Küçük dekorlar zorunlu dokunma hedefi olmaz. Hover ve sürükleme gerekli değildir. Çentik/güvenli alanlar, fare ve klavye odağı, metin büyüklüğü ve hareket azaltma dikkate alınır.

Rehberin metin için 4.5:1 kontrast hedefi korunur. Örneğin beyaz metin ile Office Teal yaklaşık 3:1 verir; bu eşleşme küçük düğme yazısında kullanılmaz. Slate Blue üzerinde Paper Cream yaklaşık 4.93:1 verir. Renk dışında metin/ikon geri bildirimi de bulunur.

## 5. Teknik sınırlar

Başlangıç yığını React + TypeScript + Vite'dır. Az sayıda PNG katmanı ve paneller React/CSS ile gösterilir. Tam oyun motoru, özel event bus, servis katmanları veya veri tabanı başlangıçta gerekmez.

Oyun kuralları saf TypeScript fonksiyonlarında kalır. Tek oyun durumu ayı, haftayı/aşamayı, müşteri ve bordro durumunu, para hareketlerini ve kapanışı taşır. Para hesabı arayüz bileşenlerinde tekrarlanmaz; kuruş benzeri en küçük oyun birimi tam sayıdır. İlk akış için React reducer yeterlidir.

Kaydetme her anlamlı işlemden sonra yapılır. Küçük, sürümlü JSON durumu localStorage'da tutulur. Son üç geçerli kayıt noktası, JSON yedeğini dışa/içe aktarma, bozuk/eski kayıt doğrulama ve sessizce veri silmeden kurtarma seçeneği bulunur. Kayıt geçerli sonuçlar arasından seçilir; yarım yazılmış yeni kayıt, son geçerli kaydı geçersiz kılmamalıdır. Tarayıcı verisi silinirse dış yedek olmadan ilerleme kaybolabilir. Cihazlar arası eşitleme yoktur.

İlk sahne sabit yerleşimlidir. PNG'ler yerleştirme sırası ve pivotlarına göre katmanlanır. Serbest taşıma, yürüyüş, pathfinding ve dinamik kamera ertelenir. Phaser ancak hareketli karakter, dinamik sıralama veya pan/zoom gerektiğinde küçük bir sahne denemesiyle eklenir; saf TypeScript kuralları korunur.

## 6. Teslimatlar ve kabul koşulları

### Teslimat 1 Görsel temel

Aynı açı, palet ve ölçekle küçük oda seti. 720p telefon görünümünde okunabilir kurucu, masa ve evrak. Gerçek alfa ve temiz kenarlar. Kaynak ve varlık kayıtları. İlk odada başka çalışan veya Tekin Abi yok.

### Teslimat 2 Oynanabilir ay

Yeni oyun, müşteri kabulü, üç adımlı bordro, düzeltme, teslim, tahsilat, gider ve dönem raporu bir akışta çalışır. Sonuçlar sahne animasyonuna bağlı değildir. Çift dokunma çift tahsilat/kapanış üretmez. Yenileme sonrası süreç doğru aşamadan sürer.

### Teslimat 3 Telefon ve kayıt güvenilirliği

Yatay iPhone ve Android üzerinde kritik düğmeler erişilir. 16:9 ve 16:10 masaüstü görünümü çalışır. Dikey çevirme ekranı görünür. Kayıt, üç kurtarma noktası, eski/bozuk veri ve dış yedek dönüşü kontrol edilir. GDD'nin 30 FPS taban hedefi sahne ölçümüyle değerlendirilir; ölçülmeyen cihaz için başarı iddia edilmez.

Para ve durum geçişleri için küçük deterministik testler, kayıt geri yükleme testleri ve müşteri kabulünden sonraki aya kadar bir tarayıcı akış testi gerekir. Ekran görüntüsüyle görsel kontrol yapılır. Sadece başarılı derleme, oynanışın veya mobil kullanımın doğrulandığı anlamına gelmez.

## 7. Sonraki kapsam

P0 sonuçları iyi ise Seviye 2, ilk çalışan, iş devri ve Tekin Abi'ye geçilir. Hareketli sahne gerektiğinde Phaser denemesi yapılır. Kurulum ve çevrimdışı açılış için PWA daha sonra eklenir; service worker, önbellek sürümü ve kayıt uyumu birlikte sınanır. Mobil mağaza için Capacitor; masaüstü paketleme için uygun bir kabuk sonraki aşamada değerlendirilir.

İlk teslimde sunucu, hesap açma, bulut kayıt, ödeme, mağaza entegrasyonu, gerçek mevzuat, SaaS, satış AI, rakipler, fuar, Happy Hour, sistem destek, mobilya editörü ve çok ofis bulunmaz.

## 8. Görev devri

Yönetici kapsamı ve kabul koşullarını yazar. Uygulayıcı model yalnızca atanmış işi ve dosyaları değiştirir. Yönetici diff'i inceler, testleri kendi çalıştırır ve sonucu görsel olarak kontrol eder. Modelin “tamamlandı” demesi tek başına kabul değildir. Model seçimi ve görev sırası `OPENCODE_WORK_PLAN.md` içinde tutulur.
