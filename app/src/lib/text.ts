/**
 * Intl'siz küçük harf. Hermes/Android'de toLocaleLowerCase(locale) ve normalize() her çağrıda JNI ile
 * Intl'e gider; sıcak döngülerde (binlerce kelime) saniyelerce kilitler. İçerik derlemede NFC.
 */
export const lowerEn = (s: string) => s.toLowerCase();
/** Türkçe kurallı: İ→i, I→ı, gerisi toLowerCase (içerikteki tüm metinlerde toLocaleLowerCase('tr') ile aynı). */
export const lowerTr = (s: string) => s.replace(/İ/g, 'i').replace(/I/g, 'ı').toLowerCase();
