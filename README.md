# YDS & YÖKDİL Kelime

Android telefonda çalışan, internetsiz kullanılabilen İngilizce kelime ezberleme uygulaması (PWA).

## Özellikler

- **428 hazır kelime:** YDS/YÖKDİL'de sık çıkan fiiller, sıfatlar, isimler, zarflar, phrasal verb'ler ve bağlaçlar. Her kelimenin Türkçe anlamı, eş anlamlıları ve örnek cümlesi var.
- **Aralıklı tekrar (SRS):** Bildiğin kelimeleri seyrek, zorlandıklarını sık sorar. Günlük yeni kelime sayısı ayarlanabilir.
- **Testler:** İngilizce→Türkçe, Türkçe→İngilizce, eş anlamlı bulma, cümlede boşluk doldurma (sınav formatı). Yanlışlar "Zor Kelimeler" listesine düşer.
- **Kaydırmalı kartlar:** Sağa kaydır = biliyorum, sola = bilmiyorum, dokun = çevir.
- **Seviyeler:** 20'şer kelimelik desteler; bir seviyenin %80'i çalışılınca sıradaki açılır.
- **Okuma:** YDS tarzı 12 kısa akademik metin; kelimelere dokununca anlamı açılır, Türkçe çeviri ve sesli dinleme var.
- **Günlük hatırlatma:** Seçilen saatte telefon bildirimi (APK sürümünde).
- **Telaffuz:** Telefonun İngilizce sesiyle kelimeyi okur.
- **Kelime listesi:** Arama, kategori/durum filtresi, yıldızlama.
- **Kendi kelimeni ekle**, yedeği indir/yükle, koyu tema, günlük seri.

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
