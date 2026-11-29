# YDS & YÖKDİL Kelime

Android telefonda çalışan, internetsiz kullanılabilen İngilizce kelime ezberleme uygulaması (PWA).

## Özellikler

- **428 hazır kelime:** YDS/YÖKDİL'de sık çıkan fiiller, sıfatlar, isimler, zarflar, phrasal verb'ler ve bağlaçlar. Her kelimenin Türkçe anlamı, eş anlamlıları ve örnek cümlesi var.
- **Aralıklı tekrar (SRS):** Bildiğin kelimeleri seyrek, zorlandıklarını sık sorar. Günlük yeni kelime sayısı ayarlanabilir.
- **Testler:** İngilizce→Türkçe, Türkçe→İngilizce, eş anlamlı bulma, cümlede boşluk doldurma (sınav formatı). Yanlışlar "Zor Kelimeler" listesine düşer.
- **Telaffuz:** Telefonun İngilizce sesiyle kelimeyi okur.
- **Kelime listesi:** Arama, kategori/durum filtresi, yıldızlama.
- **Kendi kelimeni ekle**, yedeği indir/yükle, koyu tema, günlük seri.

## Telefona kurulum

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
