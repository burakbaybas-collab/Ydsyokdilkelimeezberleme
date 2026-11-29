# YDS & YÖKDİL Kelime

Android telefonda çalışan, internetsiz kullanılabilen İngilizce kelime ezberleme uygulaması (PWA).

## Özellikler

- **Günlük plan:** Tekrar et → Yeni kelimeler öğren (günlük hedef) → Zor kelimeler → Günün okuması. Her görev bir öncekini bitirince açılır.
- **Yeni kelime dersi:** "Öğrenmek istiyorum / Bunu biliyorum" ile 5 kelime seç; tanıtım ve anlam kartlarından sonra çeviri, dinleme, boşluk doldurma ve yazma alıştırmaları. Sonunda kelimeler koleksiyona eklenir (♥ ile favori).
- **Aralıklı tekrar:** Kartı sağa kaydır = biliyorum, sola = bilmiyorum, dokun = çevir.
- **Pratik:** Slayt gösterisi, kart kaydırma, dinleme, yazma, çeviri testi, boşluk doldurma, eş anlamlılar, özel test; süre takibi ve günlük pratik hedefi.
- **Okuma:** YDS tarzı 12 akademik metin; kelimelere dokununca anlam, Türkçe çeviri, sesli dinleme.
- **İlerleme:** Seri, son 7 gün grafiği, 20'şer kelimelik seviyeler, tüm kelimeler ve favoriler listesi.
- **Toplu kelime ekleme:** Word (.docx), Excel (.xlsx), PDF, CSV, TXT ya da yapıştırılan listeden; önizlemede düzeltip seçerek ekle. Her liste İlerleme → Seviyeler'de ayrı deste olur. Dosyalar telefonda okunur, hiçbir yere gönderilmez ([fflate](https://github.com/101arrowz/fflate) ve [pdf.js](https://github.com/mozilla/pdf.js) ile, `vendor/`).
- **428 hazır kelime** (YDS/YÖKDİL'de sık çıkan fiil, sıfat, isim, zarf, phrasal verb ve bağlaçlar), kendi kelimeni ekleme, günlük hatırlatma bildirimi, koyu tema, yedekleme.

## Telefona kurulum (APK)

Telefonda şu bağlantıyı aç, inen **YDS-Kelime.apk** dosyasına dokun ve kur:

https://github.com/burakbaybas-collab/Ydsyokdilkelimeezberleme/releases/latest/download/YDS-Kelime.apk

İlk seferde "bilinmeyen kaynaklardan yükleme" izni istenir; izin ver. Her kod değişikliğinde GitHub yeni APK'yı otomatik derler; aynı bağlantıdan indirip üstüne kurunca ilerleme silinmez.

`signing/debug.keystore` sadece bu kişisel uygulamanın güncellemelerinin üstüne kurulabilmesi için var; Play Store'a yüklenecekse ayrı, gizli bir anahtar kullanılmalı.

## Alternatif: tarayıcıdan kurulum (PWA)

1. Uygulamanın adresini Android'de **Chrome** ile aç.
2. Ana sayfadaki **"Uygulamayı Telefona Yükle"** düğmesine dokun (ya da Chrome menüsü ⋮ → **Ana ekrana ekle / Uygulamayı yükle**).
3. Artık ana ekrandaki simgeden açılır ve internet olmadan da çalışır.

İlerleme telefonun kendi hafızasında tutulur. Telefon değiştirirken Ayarlar → **Yedeği İndir**.

## Yayınlama (GitHub Pages)

1. Bu dalı `main`'e birleştir.
2. GitHub'da depo **Settings → Pages → Build and deployment → Source: GitHub Actions** seç.
3. `main`'e her push'ta site `https://<kullanıcı-adı>.github.io/<depo-adı>/` adresinde yayınlanır.

## Bilgisayarda deneme

```bash
python3 -m http.server 8000
# tarayıcıda http://localhost:8000
```

## Kelime eklemek / düzenlemek

`words.js` içinde her satır: `[kelime, tür, Türkçe anlam, eş anlamlılar, örnek cümle]`.
Türler: `v` fiil, `n` isim, `adj` sıfat, `adv` zarf, `phr` phrasal verb, `conj` bağlaç.
Dosyaları değiştirdikten sonra `sw.js` içindeki `VERSION` değerini artır ki telefonlar yeni sürümü alsın.
