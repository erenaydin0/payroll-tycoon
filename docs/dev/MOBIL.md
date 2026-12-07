# Mobil kurallar

Hedef cihaz: dikey tutulan telefon, 360–430 px genişlik, tek elle kullanım. Yatay yön ve masaüstü desteklenmez.

## Yerleşim ve dokunma
- Dokunma hedefi en az 44×44 px; yan yana hedefler arasında en az 8 px.
- Birincil eylemler ekranın alt yarısında, başparmağın eriştiği yerde durur. Üst köşeye yalnızca seyrek kullanılan şeyler konur.
- Güvenli alan: `env(safe-area-inset-*)` üst çubukta, alt gezinmede, alt sayfalarda (sheet) ve tam ekran pencerelerde uygulanır. `viewport-fit=cover` açık.
- Yükseklik için `dvh`; çıplak `vh` yok. Yatay kaydırma yok; 360 px'te hiçbir öğe taşmaz.
- Hareketler: alt sayfa aşağı çekilerek kapanır, listeler dikey kayar. Her hareketin görünür bir düğme karşılığı vardır.
- Metin en az 14 px; sayılar `tabular-nums`. Sistem yazı boyutu büyütüldüğünde düzen bozulmaz.
- Üzerine gelme (hover) ile açılan bilgi yok; bilgi dokununca açılır.

## Performans ve pil
- Açılış: ilk boyama için tek JS paketi 700 KB'yi (sıkıştırılmamış) geçmez; ağır ekranlar gerektiğinde yüklenir.
- Sonsuz CSS animasyonları uygulama arka plandayken ve sahne görünmüyorken durur (`animation-play-state`, `visibilitychange`, Capacitor `pause`).
- `prefers-reduced-motion` açıkken sahne animasyonları kapalıdır.
- Zamanlayıcı: oyun saati için saniyede en çok bir `TICK`; arka planda zamanlayıcı çalışmaz, dönüşte tek `TICK` aradaki süreyi işler.
- Görseller küçük PNG katmanlarıdır; ağdan yazı tipi ya da başka dosya istenmez (yazı tipi pakete gömülü).

## Yaşam döngüsü ve kayıt güvenliği
- Kayıt her anlamlı değişiklikte yazılır; ayrıca uygulama arka plana geçerken (`visibilitychange: hidden`, `pagehide`, Capacitor `App.pause`) bekleyen yazma boşaltılır.
- Saklama `src/platform/storage` üzerinden geçer: açılışta bir kez okunur (hydrate), okuma bellekteki kopyadan eşzamanlı, yazma arkadan kalıcı depoya. Yerelde Capacitor Preferences, tarayıcıda `localStorage`.
- Dönüşte: önce `TICK` ile geçen süre işlenir, sonra "Dönüş özeti" gösterilir. Cihaz saati geri alınmışsa süre sıfır sayılır.
- Kesinti (arama, bildirim, uygulama değiştirme) hiçbir kararı kaybettirmez; yarım kalan pencere dönüşte aynı yerde açılır.
- Ses: kullanıcı dokunmadan çalmaz; arka planda durur; dönüşte `AudioContext.resume`.

## Paketleme
- Capacitor: `capacitor.config.ts`, `ios/` (Swift Package Manager) ve `android/` projeleri depoda durur. `npm run build && npx cap sync` ile güncellenir.
- Yerel pakette servis çalışanı (service worker) kaydedilmez.
- Reklam, uygulama içi satın alma ve bildirimler `src/platform/` içindeki arayüzlerin arkasındadır. Varsayılan uygulama sahte (stub) sağlayıcıdır; gerçek sağlayıcı kimlikleri ortam ayarından gelir ve depoya yazılmaz.
- Bu makinede yalnızca iOS simülatörü vardır (Xcode 27). Android derlemesi için JDK ve Android SDK gerekir; kullanıcı kurar.

## Kontrol listesi (her ekran işi)
- [ ] 360, 390 ve 430 px ekran görüntüsüne bakıldı; taşma ve kesilen metin yok.
- [ ] Bütün düğmeler en az 44 px.
- [ ] Çentikli cihazda (iOS simülatörü) üst ve alt güvenli alan doğru.
- [ ] Arka plana alıp dönünce durum yerinde.
- [ ] Klavye açıldığında (ad girişi) düğmeler erişilebilir.
