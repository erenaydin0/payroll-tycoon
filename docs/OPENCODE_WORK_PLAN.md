# Payroll Tycoon OpenCode çalışma planı

Tarih: 30 Kasım 2026  
Durum: İlk oynanabilir P0 hazır; son kabul ayrıntıları IMPLEMENTATION_LOG.md içinde

Yönetici bu sohbetteki Codex'tir. Kapsamı, mimari sınırları ve kabul koşullarını belirler; OpenCode üzerinden küçük görevler verir; çıkan değişiklikleri inceler ve doğrulamayı kendisi yürütür. İlk P0 için iki model yeterlidir: bir uygulayıcı ve farklı bir modelle ikinci inceleme. Model sayısını artırmak başlangıç hedefi değildir.

Kullanıcının ek talimatı: Yönetici uygulama kodu yazmaz veya düzeltmez. Kaynak kodu, testler ve uygulama yapılandırması uygulayıcı modellerce üretilir; bulunan hata yine uygulayıcıya görev olarak döner. Yönetici görev dokümanlarını, doğrulama kayıtlarını ve görsel üretimini yönetebilir, komutları çalıştırabilir ve yerel sürüm kayıtlarını oluşturabilir. MiMo/DeepSeek sorunlarında kullanıcı Luna'yı yedek uygulayıcı olarak yetkilendirdi.

## 1. İlk model tercihi

### DeepSeek V4.1 Flash Oyun mantığı ve teknik uygulayıcı

Kimlik: `opencode/deepseek-v4.1-flash-free`.

İlk tercihim bordro durum geçişleri, para hesabı, çift tahsilat koruması, ay kapanışı, kayıt ve bunların deterministik testleri için DeepSeek'tir. MiMo'nun arayüz ve entegrasyon değişikliklerine ikinci inceleme de yapabilir.

OpenCode'un gerçek `run` oturumundan alınan küçük aylık kapanış fonksiyonu yöneticinin 13 kontrolünün tamamını geçti. Bu örnekte yanıtın sunucuda tamamlanması yaklaşık 235 saniye sürdü. Özellikle zararla kapanan ayın tekrar işlenmemesi koşulunu doğru ele aldı. Bu tek örnek tam proje başarısını veya genel model üstünlüğünü kanıtlamaz; ardından gerçek proje görevinde oyun/kayıt modülleri, iki inceleme düzeltmesi ve 29 test tamamlandı.

### MiMo V2.6 Flash Arayüz ve küçük uygulama işleri

Kimlik: `opencode/mimo-v2.6-flash-free`.

React/CSS ekranları, yatay mobil yerleşim, PNG katmanlarının bağlanması, küçük proje kurulumu ve görsel düzeltmeler için öneriyorum. Ekonomi ve kayıt kurallarını ayrı tutarak MiMo'nun bu alanları değiştirmesine gerek bırakmayacağız.

Aynı küçük örnekte yanıt yaklaşık 73 saniyede tamamlandı ve 13 kontrolden 12'sini geçti. Zararla kapanmış ayı yeniden işleme kontrolünde, zaten kapanmış ay için erken dönüşten önce negatif kasa doğrulaması yaptığı için hata verdi. Yönetici bunu doğrudan kabul etmek yerine düzeltme görevi olarak geri verecektir. Tek denemede daha erken yanıt vermesi genel bir hız sıralaması değildir.

Yerel katalog ve Xiaomi model kartı görüntü girdisi desteği bildiriyor. Ekran görüntüsü incelemesinde de kullanılabilir; ancak gerçek görsel girdi ve CSS kalitesi henüz test edilmedi. Kaynak PNG üretimini bu modele atamayacağız.

### Luna Kullanıcının onayladığı yedek uygulayıcı

MiMo veya DeepSeek bir görevi sonuçlandıramazsa, araç/servis sorunu yaşarsa veya iki düzeltme turunda ilerleyemezse sınırları belirli iş Luna'ya aktarılabilir. Aynı dosyaların iki modelce eşzamanlı değiştirilmesine izin verilmez. Yönetici işi durdurup mevcut değişiklikleri inceler ve kalan kabul koşullarıyla devreder. Luna, MiMo'nun görsel bileşen görevinde kapsam dışı raster araç hazırlığına yönelmesinden sonra PT-P0-03A'yı devralıp tamamladı; ayrıca oyun/kayıt modüllerine yalnızca okuyarak ikinci inceleme yaptı.

### Beam Free Araştırılmış alternatif

Kimlik: `opencode/beam-free`.

Reflection'ın model kartı yazılım mühendisliği, terminal/araç kullanımı ve çok adımlı işleri hedeflediğini belirtiyor. Bu nedenle bir uygulayıcı yedeği olarak değerlendirilebilir. Ancak tek seferlik API denemesi kullanım limiti verdi ve gerçek CLI görevi denenmedi. Çalıştığı doğrulanmış DeepSeek/MiMo ikilisinin önüne koymak için proje içi kanıt yok.

### Diğer modeller

Big Pickle yedek inceleme adayı olabilir; ancak resmi katalog kimliğini açıklanmayan bir model olarak tanımlıyor ve denemede kullanım limiti verdi. İlk seçeneğim değil. Nemotron Super VL görüntü inceleme adayıdır; bu çalışmada kalite veya çağrı testi yapılmadı. Diğer katalog girdileri yalnızca listelendi, yeteneklerine göre puanlanmadı.

Bu kurulumda görüntü üreten bir model doğrulanmadı. Görüntü okuyabilme desteği, PNG sprite üretme desteği değildir. Oyun görsellerinin üretimini yönetici ayrı bir görsel üretim aracıyla yürütür; OpenCode modelleri entegrasyon ve incelemeyi üstlenir.

## 2. Yerel erişim kontrolü

Kurulum: OpenCode 2.4.2. Komut satırı aracı uygulamanın içindedir:

`/Applications/OpenCode.app/Contents/Resources/opencode-cli`

`models` ve `GET /api/model` 11 model listeledi. Katalogdaki modellerin tümü sıfır token fiyatı bildiriyor. `auth list`, CLI'nin gördüğü kurulumda bağlı sağlayıcı oturumu bulunmadığını döndürdü. Bu, başka uygulama veya hesapta abonelik olmadığı anlamına gelmez.

Yalnızca kurgusal veriyle aynı küçük değerlendirme istendi: saf JavaScript aylık kapanış fonksiyonu, girdi değişmezliği, güvenli tamsayılar, tek seferlik tahsilat/gider ve üç mobil arayüz kararı. Proje belgeleri veya kodu test modellerine gönderilmedi. Tek seferlik üretim API'sinde modellerin dosya/araç erişimi yoktur.

Gözlenen sonuçlar:

- Beam, DeepSeek ve Big Pickle: sağlayıcı `rate_limit`, durum 429, “Free usage limit reached” yanıtı. Yerel API bunu HTTP 502 olarak iletti.
- MiMo: tek seferlik API'de model bulunamadı, HTTP 404.
- DeepSeek ve MiMo: `run` komutundaki istemciler 45 saniyede kapandı; sunucu oturumları çalışmaya devam edip sırasıyla yaklaşık 235 ve 73 saniyede tamamlandı. İstemci zaman aşımı model hatası veya oturumun durduğu anlamına gelmiyor.
- Oturumlar `/private/tmp/payroll-opencode-probe` yolunda bulundu. macOS'ta `/tmp` aynı yere işaret etse de OpenCode'un tam yol filtresi iki yazımı eşleştirmiyor. Yalnızca `/tmp` ile yapılan boş arama sonucu, oturum yok diye yorumlanmamalı.
- İki sonuç da geçerli JSON ve çalıştırılabilir JavaScript içeriyordu; üçer arayüz kararı verdiler ve araç çağrısı yapmadılar. Yönetici kodu ayrı Node VM bağlamında kontrol etti: DeepSeek 13/13, MiMo 12/13. İki oturum için durdurma kontrolü çalışan ajan olmadığını bildirdi. Geçici klasörde dosya oluşmadı.

Sonuç: Gerçek CLI oturumlarıyla metin/kod yanıtı alma doğrulandı. Tek seferlik üretim API'sinin hataları, aynı modelin normal OpenCode oturumunda çalışmadığını göstermiyor. Bu ilk değerlendirmeden sonra MiMo proje iskeletini, DeepSeek oyun/kayıt modüllerini yazdı; Luna sahne ve oynanabilir ekranı tamamladı. Yönetici tarayıcıda bir ayı ve sonraki aya geçişi kontrol etti. Kontrol sonuçları `evidence/opencode_check_2026-11-30.json`, yalnızca nihai yanıtlar `evidence/model_probe_answers.json` içindedir. Gizli düşünce metinleri kaydedilmedi. Kontroller `node docs/evidence/check_model_probe.mjs` ile tekrar çalıştırılabilir; bu bir oyun testi değildir.

İlk küçük uygulama görevi DeepSeek/MiMo'nun gerçek CLI oturumuyla başlatılabilir. Tek seferlik API yerine oturum takibi kullanılır. Gizli anahtarlar dokümanlara yazılmaz. Bu çalışma sırasında yeni abonelik, ücretli model çağrısı veya varsayılan model değişikliği yapılmadı. Model erişimi ve ücretsiz fiyatlar görev başlangıcında yeniden kontrol edilir.

## 3. İlk görev sırası

### PT-P0-01 Proje iskeleti

Uygulayıcı MiMo, teknik sınırları yönetici belirler. React + TypeScript + Vite ile çalışabilir en küçük proje. Oyun durumunun ve birincil eylemlerin küçük tipleri tanımlanır. Sunucu, auth, veri tabanı veya oyun motoru eklenmez. Önce yerel Git ile başlangıç kaydı oluşturulur; uzaktaki depoya gönderim bu görevin parçası değildir.

Kabul: geliştirme sunucusu açılır; üretim derlemesi ve TypeScript kontrolü geçer; kaynak belgeler değişmez. Paket yöneticisi ve kilit dosyası tek olur. Kullanılan komutlar README'ye gerçek çalıştırma sonucuna göre yazılır.

### PT-P0-02 Oyun kuralları

Uygulayıcı adayı DeepSeek. İlk müşteri, evrak/hesap/onay aşamaları, düzeltme, ödeme ve ay kapanışı uygulanır. UI'dan bağımsız küçük TypeScript modülleri kullanılır. Proje tipleri gereksiz yere genişletilmez.

Kabul: gelir/gider, yanlış sıradaki işlem, çift dokunma, tekrar kapanış ve girdi değişmezliği testleri geçer. Bir sonraki ayda aynı müşterinin yeni dosya ve ödeme kimliği önceki dönemden ayrılır.

### PT-P0-03 Görsel oda ve görev arayüzü

Görselleri yönetici üretip inceler; MiMo entegrasyonu yapar. Sabit oda, kurucu ve ayrı evrak katmanları, müşteri/bordro/finans paneli ve yatay mobil yerleşim eklenir. Önceki görevin oyun kuralları yeniden UI içinde yazılmaz.

Kabul: tek kurucu, doğru izometrik stil ve palet; okunur evrak; çalışan/Tekin Abi yok; 44–48 px civarı dokunma hedefleri; dikey çevirme ekranı; güvenli alanlar; klavye odağı ve hareket azaltma. Görsel uyum yönetici tarafından ekran görüntüsüyle kontrol edilir.

### PT-P0-04 Kayıt ve kurtarma

Uygulayıcı adayı DeepSeek. Sürümlü kayıt, son üç geçerli nokta, JSON dışa/içe aktarma ve açıklamalı hata/kurtarma davranışı eklenir.

Kabul: dönem ortasında yenileme aynı durumu getirir; bozuk, eksik ve desteklenmeyen sürümlü veriler sessiz sıfırlama yapmaz; yedek geri yüklenir; save/load tahsilat veya gideri yeniden uygulamaz. İçe aktarma güvenilmeyen girdi olarak doğrulanır.

### PT-P0-05 Bağımsız inceleme ve kabul

MiMo'nun arayüz değişikliklerini DeepSeek, DeepSeek'in ekonomi/kayıt değişikliklerini MiMo yalnızca okuyarak inceler. Sorunlar dosya/satır, etki ve yeniden üretme adımıyla bildirilir. Düzeltme ayrı küçük görev olarak asıl uygulayıcıya gider. Her iki durumda da son kabul yöneticiye aittir.

Yönetici diff'i inceler, kontrolleri kendisi çalıştırır, müşteri kabulünden sonraki aya kadar tarayıcı akışını tamamlar. Gerçek iPhone/Android kontrolünü yapamadıysa bu doğrulamayı yapılmış saymaz. Uygulayıcının özeti ve ikinci modelin olumlu yorumu, bu kabulün yerine geçmez.

## 4. Her modele verilen görev biçimi

Her görev yalnızca gerekli brief bölümlerini ve ilgili dosyaları taşır:

1. Amaç ve oyuncunun gözleyeceği sonuç.
2. İzin verilen dosyalar ve değişmemesi gereken ortak tipler.
3. Önceki görevden gelen mevcut davranış ve gerekli bağlam.
4. Somut kabul koşulları ve çalıştırılacak kontroller.
5. Kapsam dışında kalan özellikler ve bağımlılıklar.
6. Sonuç: değişen dosyalar, gerçekten çalıştırılan komutlar, sonuçları ve kalan sorunlar.

Örnek görev özeti: “PT-P0-02: briefteki ilk müşteri için saf TypeScript durum geçişlerini uygula. Yalnızca oyun mantığı ve ilgili testleri değiştir. UI, paketler ve kaynak dokümanlara dokunma. Aynı tahsilat ve ay kapanışı iki kez uygulanamasın. Hatalı aşama işlemini reddet. Testleri çalıştır ve gerçek çıktısını bildir.”

## 5. Yöneticinin çalışma düzeni

İlk P0'da aynı anda tek uygulayıcı dosya değiştirir. Farklı model ikinci görüş için kullanılır. Bağımsız dosyalar ve kararlı tipler oluşmadan ortak klasörde paralel yazma yapılmaz. Gerektiğinde bağımsız işler ayrı dallar/çalışma kopyalarıyla ayrılır.

OpenCode görevinin oturum kimliği kaydedilir. Terminalden yanıt hemen gelmezse aynı görev yeniden başlatılmaz; mevcut oturumun durumu ve mesajları izlenir. Klasör filtreleri gerçek mutlak yoluyla kullanılır. Vazgeçilen görev açıkça durdurulur; yalnızca terminal istemcisini kapatmanın ajanı durdurduğu varsayılmaz.

Model bir işi bitirdiğinde yönetici değişiklik kapsamını kontrol eder, gereksiz bağımlılıkları ve yeni özellikleri uygulayıcıya ayıklatır, gerçek kontrolleri çalıştırır. Başarısız kontrolü gizlemek için test silmek veya beklentiyi gevşetmek kabul edilmez. İki düzeltme turunda ilerleme olmazsa görev küçültülür veya kullanıcı tarafından yetkilendirilen Luna'ya devredilir. Yönetici bu sırada uygulama kodunu kendisi yamamaz.

Model çıktısındaki komutlar körlemesine yürütülmez. Genel otomatik izin açılmaz. Kaynak belgeler görev sırasında yeniden yazılmaz. Gereksiz bütün depo bağlamı yerine küçük görev bağlamı aktarılır. Yayınlama, ücretli hizmet etkinleştirme ve kullanıcı hesaplarına giriş ayrı, somut işlemlerdir.

## 6. Kaynaklar

30 Kasım 2026 tarihinde incelendi. Model kartlarındaki performans ifadeleri sağlayıcı beyanıdır; farklı test düzenlerindeki puanlar doğrudan sıralamaya çevrilmedi.

- [Reflection Beam model kartı](https://reflection.ai/beam-model-card): kodlama, araç kullanımı ve çok adımlı iş hedefi.
- [DeepSeek V4.1 Flash 1017 model kartı](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1017): güncel serinin kodlama ve ajan görevleri açıklaması. OpenCode uç noktasının hangi ağırlık sürümünü çalıştırdığı ayrıca doğrulanmadı.
- [Xiaomi MiMo V2.6 Flash RL model kartı](https://huggingface.co/XiaomiMiMo/MiMo-V2.6-Flash-RL): çok modlu girdi ve kodlama/ajan kullanım alanı.
- [OpenCode model kataloğu](https://opencode.ai/docs/console/models/): kimlikler, fiyatlar ve ücretsiz erişimin süreli olması.
- [OpenCode model yapılandırması](https://opencode.ai/docs/models/): sağlayıcı/model seçimi ve yetenekler.
- [OpenCode API](https://opencode.ai/docs/api): model listesi ve tek seferlik metin üretimi.

Gerçekleşen dağılım: DeepSeek oyun mantığı, kayıt ve 29 test; MiMo proje iskeleti; Luna sahne, React/CSS entegrasyonu ve kayıt modüllerine ikinci inceleme; yönetici planlama, görsel üretim, bağımsız doğrulama ve kabul. MiMo sonraki iki görsel/entegrasyon görevinde yeterli ilerleme göstermediği için oturumlar açıkça durdurulup Luna'ya devredildi. Sonraki küçük UI görevlerinde Luna öncelikli, DeepSeek saf mantık/kayıt işlerinde kullanılabilir. Beam yalnızca araştırılmış bir alternatiftir. Ayrıntılı doğrulama ve açık kalan cihaz/dosya aktarımı kontrolleri IMPLEMENTATION_LOG.md içindedir.
