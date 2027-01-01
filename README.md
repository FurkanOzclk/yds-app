# YDS Hazırlık Uygulaması

YDS'ye hazırlananlar için tamamen çevrimdışı çalışan kelime, gramer ve soru uygulaması. Hesap ya da sunucu gerektirmez, bütün ilerleme telefonda kalır.

*An offline-first Expo app for Turkey's YDS English exam, with FSRS spaced repetition, original mock exams and event-sourced local storage.*

| Bugün | Oyunlar | Gelişim |
|---|---|---|
| <img src="docs/screenshots/bugun.png" width="220"> | <img src="docs/screenshots/oyunlar.png" width="220"> | <img src="docs/screenshots/gelisim.png" width="220"> |

| Hız turu | Eşleştir | Açık tema |
|---|---|---|
| <img src="docs/screenshots/hiz-turu.png" width="220"> | <img src="docs/screenshots/eslestir.png" width="220"> | <img src="docs/screenshots/bugun-acik.png" width="220"> |

## Özellikler

- **Aralıklı tekrar:** FSRS algoritmasıyla kişiye göre kart takvimi
- **Sorular:** 11 soru tipi, yanlışlar defteri ve iki özgün deneme sınavı
- **Gramer:** 22 konu ve alıştırmaları
- **Plan:** sınav tarihine göre haftalık odak ve günlük görevler
- **Mini oyunlar:** eşleştir, hız turu, harf avı, dinle ve seç
- **Birden çok profil**, yedekleme ve cihazlar arası birleştirme
- Telefon ve tablet düzeni, açık ve koyu tema

## Teknik yapı

- **Olay günlüğü:** Her cevap silinmeyen bir olay olarak SQLite'a yazılır. Kart durumları, puan ve seri bu günlükten hesaplanır. Bu sayede iki yedek çakışmadan birleşir.
- **Arayüzden bağımsız mantık:** `src/lib` ve `src/state` React'a bağlı değildir ve Jest ile test edilir. Veri testleri gerçek SQL çalıştırır.
- **Doğrulanan içerik:** Derleme betiği içeriği `zod` ile denetler, hata varsa derlemeyi durdurur.

Teknolojiler: Expo SDK 58, React Native, TypeScript, Expo Router, expo-sqlite, ts-fsrs, zod

```
app/src/app/      Ekranlar
app/src/lib/      Tekrar, oyun, soru ve plan mantığı
app/src/db/       SQLite şeması ve olay günlüğü
app/src/state/    Uygulama durumu
content/          Gramer, bağlaç, kalıp ve özgün soru içeriği
design/           Tasarım belirteçleri
```

## Kurulum

```bash
cd app
npm ci
npm test             # içeriği derler ve testleri çalıştırır
npm run typecheck
npm run ios          # veya: npm run android
```

## Bu depodaki içerik

Tam uygulamadaki bazı içerikler telif veya boyut nedeniyle burada yoktur:

- ÖSYM soruları ve sınavlardan alıntılanan cümleler. Buradaki soruların tamamı özgündür.
- Yaklaşık 6.900 kelimelik liste. Yerine 38 kelimelik örnek gelir.
- Ses kayıtları. Uygulama cihazın kendi seslendirmesini kullanır.

Tam içerik gerektiren iki test bu depoda atlanır.

## Kaynaklar

Kelime seviyeleri: CEFR-J Vocabulary Profile (Tono Laboratory, TUFS) ve Octanove Vocabulary Profile C1/C2 (CC BY-SA 4.0).
Sıklık listeleri: NGSL ve NAWL (Browne, Culligan, Phillips; CC BY-SA 4.0) ile AWL (Coxhead).
İçerik metinleri yapay zekâ desteğiyle hazırlanmıştır.

ÖSYM ile bağlantısı yoktur.
