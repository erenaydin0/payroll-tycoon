/**
 * The words of the client story cards (stories.ts): each chapter's body and its two choice labels, keyed by the
 * chapter's title. Only the event card shows them, so they load with it (storyView.ts), not at startup.
 */
const TEXTS: Readonly<Record<string, { body: string; labels: readonly [string, string] }>> = {
  'Fırının ikinci şubesi': {
    body: 'Mavi Fırın’ın ustası heyecanlı: “Yan mahalleye ikinci şubeyi açıyoruz! Orada da hamur bizden, bordro sizden olsun mu?”',
    labels: ['Şubeyi de üstlen', 'Şimdilik tek şube kalsın'],
  },
  'Fırında toplu fiyat': {
    body: 'İki şube iyi gidiyor. Usta hesap yapmış: “Bu kadar bordroya biraz toplu indirim yapsanız, olmaz mı?”',
    labels: ['Küçük indirim ver', 'Fiyatı koru'],
  },
  'Rakip ofis kapıda': {
    body: 'Mavi Fırın’a başka bir ofis “biz daha ucuza yaparız” demiş. Usta bunu çay bardağının yanına koydu.',
    labels: ['Fiyatta esnek ol', 'Fiyatı koru'],
  },
  'Usta arkadaşını getirdi': {
    body: 'Fırıncı memnun: “Bizim simitçi de bordro derdinde, ona senden bahsettim. Bu akşam uğrar.”',
    labels: ['Simitçiyi ağırla', 'Teşekkür et, kartını bırak'],
  },
  'Fırıncı kırgın': {
    body: 'Mavi Fırın’ın ustası yan masada başka bir ofisin kartını çevirip duruyor. Bir şey söylemiyor, hepsi bu.',
    labels: ['Gönlünü al', 'Yolun açık olsun'],
  },
  'Yine yeni liste': {
    body: 'Mert Usta bordro listesini bu ay üçüncü kez değiştirdi: “Ahmet çıktı, Kemal girdi, bir de yeni çırak var.” Telefon çalarken ofisin içi nefes nefese.',
    labels: ['Sabırla baştan hazırla', 'Son değişiklik tarihi koy'],
  },
  'Not defteri': {
    body: 'Mert Usta bu sefer cep telefonuna aldığı notları getirdi: “Her şey burada, ama sırası biraz karışık.”',
    labels: ['Birlikte düzenle', 'Ek hizmet bedeli iste'],
  },
  'Fatura itirazı': {
    body: 'Mert Usta tarihe uymadı, şimdi düzeltme faturası için kapıda: “Ben ne bileyim, siz bilirsiniz!”',
    labels: ['Yine de yardım et', 'Kuralı hatırlat'],
  },
  'Mert Usta teşekkür ediyor': {
    body: 'Mert Usta defterini düzene sokmuş! “Evladım, sayende rahatladım. Nalbur esnafına da senden bahsettim.”',
    labels: ['Tavsiyeyi değerlendir', 'Teşekkür et, lokum al'],
  },
  'Usta kararsız': {
    body: 'Mert Usta artık bordro konusunda sakin ama içinde bir kıpırtı var: “Belki de bu işi kendim halletmeliyim.”',
    labels: ['Sabit takvim öner', 'Yolun açık olsun'],
  },
  'Selin Hanım’ın acelesi': {
    body: 'Deniz Kafe’nin İK sorumlusu Selin Hanım koşarak geldi: “Hafta sonu işe girenlerin bildirgesi bugün lazım, yoksa ceza yeriz!”',
    labels: ['Hemen çıkar', 'Plana uy, yarın yetişir'],
  },
  'Selin Hanım terfi etti': {
    body: 'Selin Hanım büyük bir şirkete İK müdürü oldu. “Orada da bordroya ihtiyaç var, seni önereyim mi?” diyor.',
    labels: ['Çok sağ ol, tanıştır', 'Önce Deniz Kafe’ye odaklan'],
  },
  'Yeni İK, yeni sorular': {
    body: 'Selin Hanım şirketten ayrıldı. Yeni yönetici her şeyi sorguluyor: “Bu ofisle neden çalışıyoruz, kıyaslayabilir miyiz?”',
    labels: ['Sunum yap', 'Bekle gör'],
  },
  'Market el değiştirdi': {
    body: 'Kuzey Market’i bir holding satın aldı. Yeni genel müdür kravatını düzeltiyor: “Tüm hizmet sözleşmelerini gözden geçiriyoruz.”',
    labels: ['Yeni fiyat listesi sun', 'Mevcut fiyatla devam'],
  },
  'Holding bordroyu birleştiriyor': {
    body: 'Holding muhasebesi araya girdi: “Bordroyu tek elden istiyoruz; iki şube daha var, onları da alır mısınız?”',
    labels: ['Şubeleri de üstlen', 'Mevcut kapsamda kal'],
  },
  'Standart fiyat dayatması': {
    body: 'Holdingin satın alma müdürü “fiyatları standartlaştırıyoruz” diyor ve küçük bir indirim bekliyor.',
    labels: ['İndirimi kabul et', 'Hayır de'],
  },
  'Yaz sezonu açıldı': {
    body: 'Sahil Pansiyon’un sahibi güneş gözlüğüyle geldi: “Sezon başlıyor, on mevsimlik eleman alacağım. Bordrosunu da sen yaparsın, değil mi?”',
    labels: ['Mevsimlik bordroyu al', 'Yalnızca kadrolular'],
  },
  'Sezon bitti': {
    body: 'Sezon kapandı, odalar boş. Pansiyoncu cebini yokluyor: “Bu ayın ücretini iki parçaya bölsek?”',
    labels: ['Taksitlendir', 'Tam ödeme iste'],
  },
  'Pansiyoncunun otelci arkadaşı': {
    body: 'Pansiyoncu kışı atlattı: “Arkadaşım otel işletiyor, bordroda dertli. Senden bahsettim, uğrayacak.”',
    labels: ['Otelciyle görüş', 'Teşekkür et'],
  },
  'Pansiyoncu hâlâ dargın': {
    body: 'Pansiyoncu tam ödeme isteğini unutmamış: “Zor günümde bir indirim yapmadın.” Kapıda bir tatlı kutusu var ama mesaj soğuk.',
    labels: ['Gönlünü al', 'Sen bilirsin'],
  },
  'Kuaför vitrini': {
    body: 'Yıldız Kuaför’ün sahibi vitrine “Bordromuzu emin ellere emanet ettik” yazdırmak istiyor, altında senin ofisinin adı.',
    labels: ['Olur, tabela asılsın', 'Tevazu göster'],
  },
  'Mahalle esnafı kapıda': {
    body: 'Tabelayı gören mahalle esnafı kapıyı çalıyor: “Biz de bordro derdindeyiz, siz miydiniz o ofis?”',
    labels: ['Hepsiyle görüş', 'Bu ay yoğunum'],
  },
  'Evrak yığını': {
    body: 'Kuaför bu kez bir kutu dolusu evrakla geldi, hepsi “acil” diye işaretli. Saç spreyi kokan bir yığın.',
    labels: ['Hepsini sırala', 'Randevu ver'],
  },
  'Kurum denetimi': {
    body: 'Lale Eczanesi’ne denetçiler gelecek. Eczacı soluk soluğa: “Bordro evraklarım tam mı, yoksa yarım mı? Bir bakar mısın?”',
    labels: ['Gece yarısına kadar hazırla', 'Eczacı kendi hazırlasın'],
  },
  'Denetim tertemiz': {
    body: 'Denetim tertemiz geçti. Eczacı bir kutu lokum ve bir zarf uzatıyor: “Prim, hakkın.”',
    labels: ['Zarfı kabul et', 'Tavsiye mektubu iste'],
  },
  'Denetimde eksik çıktı': {
    body: 'Denetçiler eksik evrak buldu, ceza kapıda. Eczacı mahcup: “Ne olacak şimdi, bir çaresi var mı?”',
    labels: ['Yine de yardım et', 'Biz uyarmıştık'],
  },
  'Ahmet Efendi ikinci dükkânı açıyor': {
    body: '“İlk işe giriş dosyalarımızı hatırlıyor musun? Şimdi yan mahallede bir dükkân açıyoruz.”',
    labels: ['Yeni ekibi de üstlen', 'Mevcut ekiple devam et'],
  },
  'Kahveci semt dışına çıkıyor': {
    body: '“Kahveyi kendimiz kavurmaya başladık. Yeni şubelerle birlikte bordroları tek yerde toplayalım mı?”',
    labels: ['Yeni ekibi de üstlen', 'Mevcut ekiple devam et'],
  },
  'Ahmet Efendi artık bir zincir': {
    body: '“Beş şubenin bordrosu var. İlk dükkândaki masayı hâlâ saklıyorum. Bu işi yine birlikte yürütelim mi?”',
    labels: ['Yeni ekibi de üstlen', 'Mevcut ekiple devam et'],
  },
  'Bakkalın ikinci kasası': {
    body: '“Komşu dükkânı tuttuk. Akşam vardiyasına üç kişi daha geliyor.”',
    labels: ['Yeni ekibi de üstlen', 'Mevcut ekiple devam et'],
  },
  'Çarşı Bakkal yeni mahallede': {
    body: '“Pazarın oradaki dükkân bizim oldu. İki ekibin bordrosunu aynı ofis yapabilir mi?”',
    labels: ['Yeni ekibi de üstlen', 'Mevcut ekiple devam et'],
  },
  'Bakkaldan üç şubeli markete': {
    body: '“Üç mağaza ve bir depo. Küçük defterde başladığımız işi bir de bu ölçekte deneyelim.”',
    labels: ['Yeni ekibi de üstlen', 'Mevcut ekiple devam et'],
  },
}

/** The body and labels of the chapter with this title (empty for an unknown title). */
export const storyText = (title: string): { body: string; labels: readonly [string, string] } => TEXTS[title] ?? { body: '', labels: ['', ''] }
