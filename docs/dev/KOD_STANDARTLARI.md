# Kod standartları

## Genel
- TypeScript `strict`, `noUnusedLocals`, `noUnusedParameters`. `any` ve `as unknown as` yalnızca test verisinde.
- Tanımlayıcılar, yorumlar ve commit mesajları İngilizce. Arayüz metni Türkçe ve doğru Türkçe karakterlerle yazılır.
- Yeni bağımlılık eklemeden önce gerekçesini `docs/UYGULAMA_PLANI.md` "Kararlar" bölümüne yaz. Varsayılan: bağımlılık ekleme.
- Bir dosya bir iş yapar. 300 satırı geçen dosya bölünmeye adaydır; 500 satırı geçen yeni dosya kabul edilmez.
- Ölü kod, kullanılmayan dışa aktarım ve yorum satırına alınmış kod bırakılmaz. Bir şeyi değiştirirken eskisini sil.
- Aynı formül iki yerde yazılmaz. İkinci kullanım ortak işlevi çağırır.
- Sabitler adlandırılır ve kuralın yanında durur (`CORPORATE_TAX_PERCENT`), sihirli sayı yazılmaz.
- Yorum, kodun neden öyle olduğunu söyler; ne yaptığını tekrar etmez.

## Kurallar katmanı
- Saf işlev: girdi durum, çıktı yeni durum. Yerinde değiştirme (mutation) yok.
- Para kuruş cinsinden tam sayı. Yüzdeler tam sayı puan. Yuvarlama tek yerde ve açıkça yapılır.
- Rastgelelik yalnızca tohumlu RNG ile; saat yalnızca `TICK` eyleminin `now` alanıyla girer.
- Her yeni eylem: `GameAction` birleşimine tür, ilgili `*Actions.ts` dosyasında işleyici, reddedilme hâlinde `feedback` kodu, doğrulayıcıda yeni alanlar, birim testi.
- Arayüzün ihtiyaç duyduğu her türetilmiş değer bir seçici işlevdir (`incentiveStatus(portfolio, month)` gibi). Bileşen içinde kural hesaplanmaz.

## Arayüz katmanı
- İşlev bileşenleri ve kancalar. Bileşen `state` ve `dispatch` alır, kural hesaplamaz.
- CSS düz dosyalardır. Renk, aralık ve boyut `:root` değişkenlerinden gelir; yeni sabit renk kodu yazılmaz.
- Dokunma hedefi en az 44×44 px (`--control-size`). Yalnızca üzerine gelince (hover) çalışan etkileşim yok.
- Sayılar `src/format.ts` ile biçimlenir (`tl`, `countText`).
- Erişilebilirlik: düğmeler `<button>`, pencereler `role="dialog"`, simge düğmelerinde `aria-label`.

## Commit
- Küçük ve anlamlı commit'ler, İngilizce emir kipi başlık (`Add corporate tax from floor 2`).
- Mesaj şu satırla biter: `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`
- `.claude/`, `dist/`, `shots/` commit edilmez. Push yapılmaz.
