import { useState, type ReactNode } from 'react';
import { CaretDown, DeviceMobile, PuzzlePiece, Warning, X } from '@phosphor-icons/react';
import { BRAND } from '../../lib/brand';
import { detectDevice, isInstalled, promptInstall, useCanInstall, type Device } from '../../lib/device';
import { toast } from '../../lib/toast';

/** Boş masa, ürünün nasıl kullanıldığını gösterir: seç → sağ tık → kaydet (telefonda: seç → Paylaş → Kesit). */
export function EmptyDesk() {
    const [device] = useState(detectDevice);
    const phone = device === 'android' || device === 'ios';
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
                    <p className="step__t">Bir {phone ? 'yazıda' : 'sayfada'} bir cümleyi seç</p>
                    <p className="step__demo">
                        Okuduğun her şeyin <span className="step__sel">en önemli cümlesi</span> burada kalsın.
                    </p>
                </li>
                {device === 'ios' ? (
                    <>
                        <li className="step">
                            <span className="step__n">2</span>
                            <p className="step__t">Kopyala</p>
                            <div className="ctx" aria-hidden>
                                <span className="ctx__row ctx__row--kesit">Kopyala</span>
                                <span className="ctx__row">Tümünü Seç</span>
                                <span className="ctx__row">Paylaş…</span>
                            </div>
                        </li>
                        <li className="step">
                            <span className="step__n">3</span>
                            <p className="step__t">Yukarıdaki kutuya yapıştır</p>
                            <p className="step__demo">
                                <b>Kes</b>’e dokun; kesit masana düşer. Kaynak adresini de yapıştırabilirsin.
                            </p>
                        </li>
                    </>
                ) : (
                    <>
                        <li className="step">
                            <span className="step__n">2</span>
                            <p className="step__t">{phone ? 'Paylaş’a dokun' : 'Sağ tıkla'}</p>
                            <div className="ctx" aria-hidden>
                                {phone ? (
                                    <>
                                        <span className="ctx__row">Kopyala</span>
                                        <span className="ctx__row">Tümünü seç</span>
                                        <span className="ctx__row ctx__row--kesit">
                                            <img src="/kesit.svg" alt="" /> Paylaş → {BRAND.name}
                                        </span>
                                    </>
                                ) : (
                                    <>
                                        <span className="ctx__row">Kopyala</span>
                                        <span className="ctx__row">Google'da ara</span>
                                        <span className="ctx__row ctx__row--kesit">
                                            <img src="/kesit.svg" alt="" /> {BRAND.name}'e kaydet
                                        </span>
                                        <span className="ctx__row">İncele</span>
                                    </>
                                )}
                            </div>
                        </li>
                        <li className="step">
                            <span className="step__n">3</span>
                            <p className="step__t">Masana düşer</p>
                            <p className="step__demo">
                                Kaynağı, bağlamı ve tarihiyle. Tıklayınca sayfa <b>o cümleye</b> kayarak açılır.
                            </p>
                        </li>
                    </>
                )}
            </ol>
            {device !== 'ios' && (
                <p className="empty__alt mono">ya da yukarıdaki kutuya yaz{phone ? '' : ' · kısayol: Alt+Shift+K'}</p>
            )}
        </section>
    );
}

// Not metni değişince yeni anahtar: "yakında" notunu kapatanlar mağaza bağlantısını yine görsün.
const HIDE_NOTE_KEY = 'kesit-eklenti-notu-gizli-2';

/**
 * Eklenti yokken masanın üstündeki not. Telefonda eklenti olmadığı için "ana ekrana ekle, Paylaş → Kesit";
 * bilgisayarda mağaza bağlantısı; yerel geliştirmede kurulum adımları.
 */
export function ExtensionBanner() {
    const [device] = useState(detectDevice);
    if (device === 'android' || device === 'ios') return <PhoneNote device={device} />;
    return import.meta.env.DEV ? <DevExtensionBanner /> : <ExtensionNote device={device} />;
}

/** Kapatılabilen sakin not; kapatıldığı bu tarayıcıda hatırlanır. */
function DismissibleNote({ hideKey, icon, children }: { hideKey: string; icon: ReactNode; children: ReactNode }) {
    const [hidden, setHidden] = useState(() => {
        try {
            return localStorage.getItem(hideKey) === '1';
        } catch {
            return false;
        }
    });
    if (hidden) return null;

    const hide = () => {
        setHidden(true);
        try {
            localStorage.setItem(hideKey, '1');
        } catch {
            /* gizli pencere vb.: yalnızca bu açılışta gizlenir */
        }
    };

    return (
        <div className="note">
            {icon}
            <div className="note__text">{children}</div>
            <button className="note__close" onClick={hide} aria-label="Notu kapat">
                <X size={16} weight="bold" />
            </button>
        </div>
    );
}

function ExtensionNote({ device }: { device: Device }) {
    const store = BRAND.extensionStore;
    return (
        <DismissibleNote hideKey={HIDE_NOTE_KEY} icon={<PuzzlePiece size={18} weight="bold" className="note__icon" />}>
            <p>
                {!store ? (
                    <>
                        <b>Sağ tıkla kaydetme</b> için tarayıcı eklentisi yakında. Şimdilik aşağıdaki kutuya
                        yazıp yapıştırarak kesit alabilirsin.
                    </>
                ) : device === 'edge' ? (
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
        </DismissibleNote>
    );
}

/** Telefonda: Android'de ana ekrana ekleyince Paylaş menüsünde Kesit çıkar; iPhone buna izin vermiyor. */
function PhoneNote({ device }: { device: 'android' | 'ios' }) {
    const [installed] = useState(isInstalled);
    const canInstall = useCanInstall();
    const icon = <DeviceMobile size={18} weight="bold" className="note__icon" />;
    // Kurmadan önce kapatan, kurduktan sonra "Paylaş → Kesit" ipucunu yine görsün.
    const hideKey = `kesit-telefon-notu-gizli-${device}-${installed ? 'kurulu' : 'tarayici'}`;

    if (device === 'ios') {
        return (
            <DismissibleNote hideKey={hideKey} icon={icon}>
                <p>
                    iPhone’da Paylaş menüsüne {BRAND.name} eklenemiyor. Metni kopyalayıp aşağıdaki kutuya yapıştırarak kesit
                    alabilirsin.
                    {!installed && (
                        <>
                            {' '}
                            Hızlı açmak için Safari’de <b>Paylaş → Ana Ekrana Ekle</b>.
                        </>
                    )}
                </p>
            </DismissibleNote>
        );
    }

    if (installed) {
        return (
            <DismissibleNote hideKey={hideKey} icon={icon}>
                <p>
                    Bir yazıda metni seç → <b>Paylaş</b> → <b>{BRAND.name}</b>. Kesit kaynağıyla birlikte masana düşer.
                </p>
            </DismissibleNote>
        );
    }

    const install = async () => {
        if (await promptInstall()) toast(`${BRAND.name} ana ekrana eklendi. Artık Paylaş menüsünde de var.`);
    };
    return (
        <DismissibleNote hideKey={hideKey} icon={icon}>
            <p>
                Telefonda kesit almak için {BRAND.name}’i <b>ana ekrana ekle</b>. Sonra bir yazıda metni seç →{' '}
                <b>Paylaş</b> → <b>{BRAND.name}</b>.
            </p>
            {canInstall ? (
                <button className="btn btn--hi btn--sm note__action" onClick={() => void install()}>
                    Ana ekrana ekle
                </button>
            ) : (
                <p className="note__hint">
                    Tarayıcı menüsünden (⋮) <b>Uygulamayı yükle</b> ya da <b>Ana ekrana ekle</b>’ye dokun.
                </p>
            )}
        </DismissibleNote>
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
