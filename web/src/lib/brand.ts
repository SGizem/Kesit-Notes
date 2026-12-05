/** Ürün adı tek yerden değişsin diye. Eklentide de manifest.json → name. */
export const BRAND = {
    name: 'Kesit',
    tagline: 'altını çizdiğin her şey',
    /** Sorular ve geri bildirim (gizlilik sayfası, mağaza ilanı). */
    support: 'https://github.com/SGizem/Kesit-Notes/issues',
    /** Eklentinin mağaza sayfası (şimdilik yalnızca Edge; Chrome mağazası ücretli). Boşken sitede "yakında" yazar. */
    extensionStore: 'https://microsoftedge.microsoft.com/addons/detail/kesit/fnndpiblaokoljojofeallghncgfbmnh',
} as const;

/**
 * Özellik anahtarları.
 * sor: "Kesit'e sor" (yerel yapay zeka ile kayıtlara soru). 2026-10-18'de kullanıcı isteğiyle kapatıldı;
 * kod duruyor, true yapınca menü, yol ve komut paleti geri gelir (sunucu için: npm run dev:sor).
 */
export const FEATURES = {
    sor: false,
} as const;
