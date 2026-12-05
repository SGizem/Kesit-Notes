import { useState } from 'react';
import { CaretDown, PuzzlePiece, Warning, X } from '@phosphor-icons/react';
import { BRAND } from '../../lib/brand';

/** Boş masa, ürünün nasıl kullanıldığını gösterir: seç → sağ tık → kaydet. */
export function EmptyDesk() {
    return (
        <section className="empty">
            <h2 className="empty__title">
                Masan boş.
                <br />
                İlk <span className="mark">kesitini</span> al.
            </h2>
            <ol className="steps">
                <li className="step">
                    <span className="step__n">1</span>
                    <p className="step__t">Bir sayfada bir cümleyi seç</p>
                    <p className="step__demo">
                        Okuduğun her şeyin <span className="step__sel">en önemli cümlesi</span> burada kalsın.
                    </p>
                </li>
                <li className="step">
                    <span className="step__n">2</span>
                    <p className="step__t">Sağ tıkla</p>
                    <div className="ctx" aria-hidden>
                        <span className="ctx__row">Kopyala</span>
                        <span className="ctx__row">Google'da ara</span>
                        <span className="ctx__row ctx__row--kesit">
                            <img src="/kesit.svg" alt="" /> {BRAND.name}'e kaydet
                        </span>
                        <span className="ctx__row">İncele</span>
                    </div>
                </li>
                <li className="step">
                    <span className="step__n">3</span>
                    <p className="step__t">Masana düşer</p>
                    <p className="step__demo">
                        Kaynağı, bağlamı ve tarihiyle. Tıklayınca sayfa <b>o cümleye</b> kayarak açılır.
                    </p>
                </li>
            </ol>
            <p className="empty__alt mono">ya da yukarıdaki kutuya yaz · kısayol: Alt+Shift+K</p>
        </section>
    );
}

// Not metni değişince yeni anahtar: "yakında" notunu kapatanlar mağaza bağlantısını yine görsün.
const HIDE_NOTE_KEY = 'kesit-eklenti-notu-gizli-2';

/** Eklenti yokken: yayındaki sitede ziyaretçiye sakin bir not, yerelde geliştirici için kurulum adımları. */
export function ExtensionBanner() {
    return import.meta.env.DEV ? <DevExtensionBanner /> : <ExtensionNote />;
}

type Browser = 'edge' | 'other' | 'phone';

/** Masaüstü Edge'in kimliğinde "Edg/" geçer; telefondaki Edge "EdgA/" ya da "EdgiOS/" yazar. */
function detectBrowser(): Browser {
    const ua = navigator.userAgent;
    const mobile = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile;
    // iPad masaüstü kimliğiyle gelir; dokunmatik Mac olmadığı için ekran noktası sayısından anlaşılır.
    if (mobile || /Android|iPhone|iPad|iPod|Mobi/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
        return 'phone';
    }
    return /\bEdg\//.test(ua) ? 'edge' : 'other';
}

function ExtensionNote() {
    const [browser] = useState(detectBrowser);
    const [hidden, setHidden] = useState(() => {
        try {
            return localStorage.getItem(HIDE_NOTE_KEY) === '1';
        } catch {
            return false;
        }
    });
    // Telefonda eklenti de sağ tık da yok; not yalnızca kafa karıştırır.
    if (hidden || browser === 'phone') return null;

    const hide = () => {
        setHidden(true);
        try {
            localStorage.setItem(HIDE_NOTE_KEY, '1');
        } catch {
            /* gizli pencere vb.: yalnızca bu açılışta gizlenir */
        }
    };

    const store = BRAND.extensionStore;
    return (
        <div className="note">
            <PuzzlePiece size={18} weight="bold" className="note__icon" />
            <p className="note__text">
                {!store ? (
                    <>
                        <b>Sağ tıkla kaydetme</b> için tarayıcı eklentisi yakında. Şimdilik aşağıdaki kutuya
                        yazıp yapıştırarak kesit alabilirsin.
                    </>
                ) : browser === 'edge' ? (
                    <>
                        Sayfalarda sağ tıkla kaydetmek için{' '}
                        <a href={store} target="_blank" rel="noreferrer">
                            {BRAND.name} eklentisini kur
                        </a>
                        . Kurunca bu sekmeyi yenile.
                    </>
                ) : (
                    <>
                        <b>Sağ tıkla kaydetme</b> eklentisi şimdilik yalnızca{' '}
                        <a href={store} target="_blank" rel="noreferrer">
                            Microsoft Edge
                        </a>{' '}
                        için var. Bu tarayıcıda aşağıdaki kutuya yazıp yapıştırarak kesit alabilirsin.
                    </>
                )}
            </p>
            <button className="note__close" onClick={hide} aria-label="Notu kapat">
                <X size={16} weight="bold" />
            </button>
        </div>
    );
}

function DevExtensionBanner() {
    const [open, setOpen] = useState(false);
    return (
        <div className="banner">
            <button className="banner__head" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
                <Warning size={18} weight="bold" />
                <span>
                    <b>Eklenti bağlı değil.</b> Sağ tıkla kaydetmek için {BRAND.name} eklentisini kur.
                </span>
                <CaretDown size={16} weight="bold" className="banner__caret" />
            </button>
            {open && (
                <ol className="banner__steps">
                    <li>
                        Chrome'da <code>chrome://extensions</code> (Edge'de <code>edge://extensions</code>) adresini aç.
                    </li>
                    <li>Sağ üstten <b>Geliştirici modu</b>'nu aç.</li>
                    <li>
                        <b>Paketlenmemiş öğe yükle</b> → proje içindeki <code>extension</code> klasörünü seç.
                    </li>
                    <li>Bu sekmeyi yenile. Soldaki nokta yeşile döner.</li>
                </ol>
            )}
        </div>
    );
}
