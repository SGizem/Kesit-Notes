import { BRAND } from '../../lib/brand';

/**
 * Gizlilik politikası. Edge Add-ons mağazası eklenti için bir gizlilik adresi istiyor: /gizlilik
 * Burada yazan her şey kodun bugünkü davranışıyla birebir uyuşmalı; davranış değişirse burası da değişir.
 */
export function PrivacyPage() {
    return (
        <article className="legal">
            <p className="legal__kicker mono">Son güncelleme: 5 Aralık 2026</p>
            <h1 className="legal__title">
                <span className="mark">Gizlilik</span>
            </h1>
            <p className="legal__lead">
                Kısaca: Kesitlerin, notların ve dosyaların senin tarayıcında durur; sunucuda yalnızca hesabın (adın ve e-posta adresin)
                tutulur. “Cihazlar arası eşitle”yi açarsan kesitlerin ve notların da, diğer cihazlarında görünsün diye, Supabase’te (AB)
                saklanır. Reklam ve izleme yok.
            </p>

            <h2>Ne kaydediliyor, nerede duruyor?</h2>
            <ul>
                <li>
                    <b>Hesap:</b> Google ile giriş yaptığında Google'dan adın, e-posta adresin ve profil fotoğrafının adresi gelir. Bunlar ve giriş
                    zamanların, hesabını tanımak için Supabase'te (Avrupa Birliği'ndeki sunucu) tutulur. Google, {BRAND.name}'e giriş yaptığını bilir;
                    şifren {BRAND.name}'e hiç gelmez. Profil fotoğrafın uygulamada gösterilmez.
                </li>
                <li>
                    <b>Uygulama:</b> Kesitlerin, notların ve yüklediğin dosyalar tarayıcının yerel deposunda (IndexedDB), bu cihazda durur. Site
                    yalnızca uygulamanın kendisini (sayfa ve kod dosyalarını) sunar.
                </li>
                <li>
                    <b>Cihazlar arası eşitleme (isteğe bağlı, varsayılan kapalı):</b> Hesap menüsünden açarsan kesitlerin (metin, kaynak adresi ve
                    başlığı, çevresindeki paragraf, yorum, etiketler, renk) ve notların, hesabına bağlı olarak Supabase’te (Avrupa Birliği’ndeki
                    sunucu) saklanır ve aynı hesapla eşitlemeyi açtığın diğer cihazlara aktarılır. Kayıtlarını yalnızca sen okuyabilirsin.
                    Yüklediğin dosyalar (PDF, Word, Excel…) eşitlenmez, bu cihazda kalır. Ayar cihaz başınadır; kapatırken sunucudaki kopyayı da
                    silebilirsin.
                </li>
                <li>
                    <b>Eklenti:</b> Sağ tıklayıp kaydettiğinde seçtiğin metin (ya da görselin veya bağlantının adresi), sayfanın adresi ve başlığı,
                    seçimin çevresindeki paragraf ve eklediğin yorum kaydedilir. Bunlar önce eklentinin tarayıcıdaki yerel deposuna yazılır,{' '}
                    {BRAND.name} sekmesi açılınca uygulamaya aktarılır. Eklenti ayrıca açılır pencere, yan panel ve sayfadaki çizgiler için son
                    kesitlerinin hafif bir kopyasını (en fazla 1000) yerelde tutar.
                </li>
                <li>
                    Eşitlemeyi açmadıkça kesitlerin, notların ve dosyaların hiçbir sunucuya gönderilmez. Açtığında da yalnızca senin için
                    saklanır; satılmaz, üçüncü taraflarla paylaşılmaz, reklam için kullanılmaz. Analitik, çerez, reklam ya da izleme kodu yoktur.
                    Yazı tipleri de sitenin içindedir.
                </li>
            </ul>

            <h2>Eklenti izinleri neden gerekli?</h2>
            <dl className="legal__perms">
                <dt>Sağ tık menüsü (contextMenus)</dt>
                <dd>Menüdeki “{BRAND.name}’e kaydet” satırı için.</dd>
                <dt>Etkin sekme ve betik (activeTab, scripting)</dt>
                <dd>Yalnızca sen kaydettiğin anda, o sekmede seçili metni ve çevresini okumak ve sayfada kaydedildi kartını göstermek için.</dd>
                <dt>Yerel depo (storage)</dt>
                <dd>Kesitleri uygulamaya aktarılana kadar ve ayarlarını cihazında tutmak için.</dd>
                <dt>Yan panel (sidePanel)</dt>
                <dd>Gezinirken kesitlerini yanda göstermek için.</dd>
                <dt>Tüm sitelere erişim (isteğe bağlı, varsayılan kapalı)</dt>
                <dd>
                    Yalnızca açılır penceredeki “Sayfalarda göster” ayarını açarsan istenir: daha önce kesit aldığın bir sayfaya döndüğünde o cümleleri
                    fosforla çizmek için. Sayfanın içeriği hiçbir yere gönderilmez.
                </dd>
            </dl>

            <h2>Verini nasıl indirir ya da silersin?</h2>
            <ul>
                <li>
                    Uygulamada <kbd>Ctrl</kbd>+<kbd>K</kbd> → “Yedek indir (JSON)” tüm kesitlerini ve notlarını indirir. Yüklediğin dosyalar bu
                    yedeğe girmez; onları Dosyalar bölümünden tek tek indirebilirsin.
                </li>
                <li>
                    Tarayıcıda bu sitenin verilerini silmek bu cihazdaki her şeyi siler; eklentiyi kaldırmak eklentinin yerel deposunu siler.
                    Eşitleme kapalıysa ve yedeğin yoksa silinen veri geri gelmez, çünkü başka bir yerde kopyası yoktur.
                </li>
                <li>
                    <b>Eşitlenmiş kopyayı silmek için:</b> hesap menüsünde “Cihazlar arası eşitle”yi kapat ve “Sunucudaki kopya da silinsin mi?”
                    sorusuna Tamam de. Bu cihazdaki kesitlerin yerinde kalır.
                </li>
                <li>Çıkış yapınca eklentideki kesit kopyası da temizlenir.</li>
                <li>
                    <b>Hesabını silmek için:</b> uygulamada sol alttaki baş harfine tıkla → “Hesabımı sil”. Hesap kaydın ve eşitlenmiş kopyan
                    Supabase’ten, kesitlerin, notların ve dosyaların bu tarayıcıdan hemen silinir. Başka bir tarayıcıda da giriş yaptıysan oradaki kopya o tarayıcıda kalır;
                    o tarayıcıda bu sitenin verilerini temizleyerek silebilirsin.
                </li>
            </ul>

            <h2>İletişim</h2>
            <p>
                Soruların ve isteklerin için:{' '}
                <a href={BRAND.support} target="_blank" rel="noreferrer">
                    GitHub’daki geri bildirim sayfası
                </a>
                . Oraya yazılanlar herkese açıktır; kişisel bilgi paylaşma.
            </p>

            <h2>Barındırma</h2>
            <p>
                Site Vercel üzerinde yayınlanır. Vercel, her web sunucusu gibi, sayfayı sana ulaştırmak için IP adresi gibi teknik bilgileri
                işleyebilir. {BRAND.name} bu kayıtlara erişmez ve onları kullanmaz.
            </p>

            <h2>Değişiklikler</h2>
            <p>
                5 Aralık 2026: isteğe bağlı cihazlar arası eşitleme eklendi (yukarıda). Kodun davranışı değişirse bu sayfa, değişiklik yayına
                girmeden önce güncellenir.
            </p>

            <section className="legal__en" lang="en">
                <h2>In English</h2>
                <p>
                    You sign in with Google; your name, email address and profile picture URL are stored in Supabase (EU) to identify your
                    account. Clips, notes and files are stored in your browser (IndexedDB and the extension’s local storage) on your device. If you
                    turn on the optional “Cihazlar arası eşitle” (sync across devices) setting, off by default, your clips and notes (not your
                    files) are also stored in Supabase (EU) under your account so they appear on your other devices; only you can read them, and
                    you can delete the synced copy when turning sync off. When you save a clip, the extension records the selected text (or image/link URL), the page URL
                    and title, the surrounding paragraph and your comment, keeps it in local extension storage and hands it to the {BRAND.name} tab.
                    Your content is never sold or shared with third parties; there are no analytics, cookies, ads or trackers, and fonts are self-hosted. The
                    optional “all sites” permission is requested only if you turn on “Sayfalarda göster” (show highlights on pages) and is used
                    solely to draw your existing highlights. Clearing this site’s data or removing the extension deletes everything on this device. To delete
                    your account, open the account menu (your initial, bottom left) and choose “Hesabımı sil”: your account record and synced copy are
                    removed from Supabase and your clips, notes and files are removed from this browser. The site is hosted on Vercel, which
                    may process technical data such as IP addresses to deliver it. Questions:{' '}
                    <a href={BRAND.support} target="_blank" rel="noreferrer">
                        GitHub issues
                    </a>
                    .
                </p>
            </section>
        </article>
    );
}
