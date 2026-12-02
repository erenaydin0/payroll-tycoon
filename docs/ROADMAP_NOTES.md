# Yol haritası notları (kullanıcı kararları, henüz yapılmadı)

Bu dosya, oyun sahibinin ileride kullanılmak üzere verdiği kararları saklar. Vakti gelince buradan uygulanır.

## Seviye 4: Göksel Bey (YAPILDI, bkz. IMPLEMENTATION_LOG P13)
- 4. seviye ofiste özel karakter **Göksel Bey** gelir.
- Gözlüklü bir karakter; **ayrı bir masada** oturur (diğer çalışan masalarından bağımsız).
- Etkisi: **bordro karmaşıklığını azaltır** (müşteri iş yükü formülüne bir indirim).
- **Her ay sabit bir gideri** olur (maaş benzeri, kapasite katkısı yok).
- Not: 4. seviye ofisin tasarımı da önceki üçünden farklı olmalı ("kötü ofisten iyi ofise" çizgisi).

## Seviye 5: Kendi bordro programımız ve yazılım departmanı (YAPILDI, bkz. IMPLEMENTATION_LOG P18)
- "Kendi bordro programımız" **5. seviyede** ve **yazılım departmanıyla birlikte** açılır.
- **Yazılımcıların da seviyesi olur** (çalışan arketiplerine benzer, ayrı bir meslek ağacı).
- Program geliştirme **zamanlı bir projedir**; yazılımcılar bu süreyi **kısaltır** (daha çok ve daha üst seviye yazılımcı = daha kısa süre).
- Satın alınan **Basit Bordro Programı** (3. seviye) bunun öncülüdür; kendi programımız onun yerine geçer.

## Kurallar (uygulandı, hatırlatma)
- Happy Hour yalnızca 2. seviye ofiste ve en az bir çalışan varken açıktır.
- Kalıcı yatırımlar (koltuk, monitör, satış köşesi) 2. seviyede; Basit Bordro Programı 3. seviyede.

## Geç oyun: sıra (kullanıcı kararı, 2026-12)
Sırayla yapılacak: 1) yazılım projeleri (izin modülü, fazla mesai modülü dahil), 2) yıllık ofis organizasyonları, 3) fuar ve etkinlik harcamaları (gerçek İK ve bordro etkinlik adlarıyla), 4) rakip firma baskısı, 5) şube ofisi (yapıldı).

### Şube ofisi (YAPILDI, bkz. IMPLEMENTATION_LOG P24)
- İkinci bir bordro ofisi: başka şehir, kendi müşteri havuzu, kendi müdürü. Ekranda ofisler arası oklarla geçiş (5. seviyedeki ‹ › altyapısı var).
- Büyük yatırım (örn. 300.000 TL) ister. Şubeyi oyuncu doğrudan yönetmez: müdür seçilir, aylık sonuç raporu gelir, ara sıra "şubede sorun var" olayı çıkar.
- Gerekir: yeni kayıt alanları, ikinci portföy mantığı, yeni sahne çizimi.

### Fuarlar (kullanıcı kararı: dört tane, üç ayda bir)
Mart: CHRO Summit (5. seviye) · Haziran: İK Zirvesi, Kariyer.net (3. seviye) · Eylül: New HR Summit (4. seviye) · Aralık, yıl sonu: GPA, Global Payroll Association (5. seviye). Her biri yılda bir kez, yalnızca kendi ayında. Diğer araştırılan adlar (Türkiye Bordro Derneği, İSG Fuarı, SAP HR Connect, ACE, Global İK Zirvesi) kaldırıldı.

### Aylık oynanış (YAPILDI, bkz. IMPLEMENTATION_LOG P26)
Haftalık dokunuş kalktı, "Ayı çalış" ayı oynatır, olayda durur; mesai ayarı eklendi.

### İş dağıtım tahtası (YAPILDI, bkz. IMPLEMENTATION_LOG P35)
- Şu an iş, ekibin ortak kapasitesinden otomatik dağıtılıyor. Fikir: ay başında oyuncu hangi çalışanın hangi müşteriye bakacağını seçer.
- Çalışanlara sektör uzmanlığı, müşterilere karmaşıklık/sektör eşleşmesi gerekir; doğru eşleşme hızı ve doğruluğu artırır, yanlış eşleşme hata riskini yükseltir.
- Önce: mevcut `allocateWeek` kapasite havuzunu kişi bazlı havuzlara bölmek; sonra uzmanlık verisi ve dengelenmesi (simülasyonla).
- Mesai ayarı ve öncelik seçimi bu tahtanın içine taşınabilir (henüz taşınmadı; ikisi eski yerlerinde).
