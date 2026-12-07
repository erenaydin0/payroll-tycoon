# Mağaza hazırlığı

Oyun sahibinin mağazaya çıkmadan önce kendisinin yapması gerekenler. Sonraki görevler bu listeyi genişletir.

## Bu makinede olan ve olmayan
- Var: Node 22, Xcode 27 ve iOS simülatörleri. iOS uygulaması simülatörde derlenip açılıyor (`docs/dev/MOBIL.md`, "Paketleme").
- Yok: Java (JDK), Android Studio ve Android SDK. Android projesi (`android/`) üretildi ve `npx cap sync android` çalışıyor ama uygulama **hiç derlenmedi**.
- Capacitor 8.6 kullanılıyor. Capacitor 9'a geçmek için önce Node 24 kurulmalı (9'un komut satırı aracı Node 24 istiyor).

## Android
1. Android Studio 2025.2.1 (Otter) ya da daha yenisini kur; uygun JDK onunla birlikte gelir, ayrıca JDK kurmak gerekmez.
2. SDK Manager'dan güncel Android SDK Platform ve Build Tools'u indir, lisansları kabul et.
3. Bir öykünücü (emulator) oluştur ya da USB hata ayıklaması açık bir telefon bağla.
4. Depoda: `npm install`, sonra `npm run android` (derler, eşler, cihaz listesinden seçtirir). Android Studio'da açmak için `npx cap open android`.
5. Kontrol: oyun açılıyor, dikey kalıyor, üst çubuk ve alt gezinme sistem çubuklarının altında kalmıyor, uygulamayı kapatıp açınca kayıt duruyor.

## İmzalama
- **iOS:** Apple Developer Program üyeliği (yıllık ücretli). Xcode'da `ios/App/App.xcodeproj` → App hedefi → Signing & Capabilities: takım seçilir, paket kimliği `com.payrolltycoon.app`. Sürüm numarası `MARKETING_VERSION`, derleme numarası `CURRENT_PROJECT_VERSION`.
- **Android:** bir yükleme anahtarı (keystore) oluşturulur ve depo dışında, yedekli saklanır; Play App Signing açılır. Anahtar dosyaları (`*.jks`, `*.keystore`) depoya girmez (`android/.gitignore`). Sürüm `android/app/build.gradle` içindeki `versionCode` ve `versionName`.

## Mağaza hesapları
- **App Store Connect:** uygulama kaydı (paket kimliği `com.payrolltycoon.app`), gizlilik bilgileri, yaş derecelendirmesi, ekran görüntüleri, açıklama.
- **Google Play Console:** geliştirici hesabı (tek seferlik ücret, kimlik doğrulaması), uygulama kaydı, veri güvenliği formu, içerik derecelendirmesi, kapalı test.
- Reklam ve satın alma hesapları (AdMob ya da AppLovin, mağaza ürünleri) sonraki görevde eklenecek; kimlikler depoya yazılmaz.

## Henüz yapılmayanlar
- Uygulama simgesi ve açılış görseli: şimdilik Capacitor'ın varsayılanları duruyor; çizim görevi bitince yerine konacak.
- Yazı tipi hâlâ Google Fonts'tan yükleniyor; pakete gömme işi ayrı görevde. Çevrimdışı açılışta yazı tipi sistem yazı tipine düşer.
