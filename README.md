# Payroll Tycoon

Tek kişilik bir bordro ofisinden büyüyen şirket yönetimi oyunu. İlk hedef, telefonda yatay ekranda açılan ve bir oyun ayı tamamlanabilen küçük bir web prototipi.

## Güncel başlangıç noktası

- [Web Prototype Brief v0.2](docs/WEB_PROTOTYPE_BRIEF_v0.2.md): uygulama kapsamı, görsel üretim ve kabul koşulları.
- [OpenCode çalışma planı](docs/OPENCODE_WORK_PLAN.md): model seçimi, görev dağılımı ve yönetici kontrolü.
- [GDD v1.1](docs/reference/Payroll_Tycoon_GDD_v1_1.md): bütün oyunun ana vizyonu.
- [Sanat rehberi v1.0](docs/reference/Payroll_Tycoon_Art_Direction_Guide_v1_0.pdf): görsel standartlar ve konsept.

Kaynak belgeler değişmeden korunur. İlk web prototipinde kapsam ve teknoloji için Web Prototype Brief v0.2 uygulanır; sonraki seviyeler için GDD referans alınır. Çelişen veya kapsamı genişleten bir karar yönetici tarafından çözülür.

## Kurulum ve komutlar

Gereksinim: Node.js ve npm. Bu kurulumda kontrol edilen sürümler Node v26.13.1 ve npm 11.20.0. Paket yöneticisi npm'dir; `package-lock.json` tek kilit dosyasıdır.

```bash
npm install          # bağımlılıkları kurar ve package-lock.json üretir
npm run dev          # geliştirme sunucusunu başlatır (http://localhost:5173)
npm run typecheck    # TypeScript denetimi (tsc --noEmit)
npm run build        # typecheck + üretim derlemesi (dist/)
npm run preview      # üretim derlemesini yerelde önizler
```

30 Kasım 2026'da gerçekten çalıştırılan kontroller ve sonuçları:

- `npm install` → 25 paket kuruldu, 0 güvenlik açığı, `package-lock.json` oluşturuldu.
- `npm run typecheck` → hata yok (çıkış kodu 0).
- `npm run build` → `dist/index.html` (0.60 kB), bir CSS ve bir JS bundle üretildi, hata yok.
- `npm run dev` → sunucu açıldı; `http://localhost:5173/` HTTP 200 döndürdü.

## Mevcut kapsam (PT-P0-01 proje iskeleti)

- React + TypeScript + Vite uygulaması. Ek bağımlılık olarak yalnızca React, React DOM ve gerekli Vite/TypeScript araçları/types paketleri vardır; UI kütüphanesi, ikon paketi, yönlendirici, backend, auth, Phaser veya CSS çerçevesi yoktur.
- Türkçe ilk ekran: "Payroll Tycoon" başlığı, "İlk Bordro Dönemi" başlığı ve üç P0 alanı — Müşteri, Bordro, Finans. Bunlar şimdilik statik metindir; simüle edilmiş para/durum veya çalışmayan düğme vaadi yoktur.
- Palet: Payroll Navy `#24364B`, Paper Cream `#F3EEE5`, Office Teal `#5E9FA8`, Slate Blue `#486A87`. Sistem yazı tipi, gövde metni en az 16 px, dokunma alanları 44–48 px, klavye odağı ve hareket azaltma (`prefers-reduced-motion`) destekli.
- Yatay mobil hedefi: dikey telefonlarda kısa "Telefonunu yatay çevir" ekranı; yatay telefon ve masaüstünde güvenli alan (`env(safe-area-inset-*)`) destekli tam sayfa oyun çerçevesi.
- `public/assets` altındaki ofis PNG'leri henüz arayüze bağlanmadı; katmanlama ve görsel entegrasyon sonraki görevin (PT-P0-03) kapsamıdır.
- Simülasyon, oyun kuralları, kayıt/kurtarma ve bu alanların testleri sonraki görevlerdedir (PT-P0-02 ve PT-P0-04). Bu görevde statik markayı yansıtan test eklenmedi.
