import { useSyncExternalStore } from 'react';

/** Hangi cihazda/tarayıcıdayız: eklenti notu ve telefona kurma ipucu buna göre değişir. */
export type Device = 'edge' | 'desktop' | 'android' | 'ios';

export function detectDevice(): Device {
    const ua = navigator.userAgent;
    // iPad masaüstü kimliğiyle gelir; dokunmatik Mac olmadığı için ekran noktası sayısından anlaşılır.
    if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
    const mobile = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData?.mobile;
    if (mobile || /Android|Mobi/i.test(ua)) return 'android';
    // Masaüstü Edge'in kimliğinde "Edg/" geçer; telefondaki Edge "EdgA/" ya da "EdgiOS/" yazar.
    return /\bEdg\//.test(ua) ? 'edge' : 'desktop';
}

/** Ana ekrana eklenmiş uygulama olarak mı açıldı? */
export function isInstalled(): boolean {
    return (
        window.matchMedia('(display-mode: standalone)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
}

// ── "Ana ekrana ekle" ─────────────────────────────────────────────────
// Chrome/Edge/Samsung, kurulabilir sayfada bir kez beforeinstallprompt yollar; saklayıp düğmeyle kullanırız.
// Olay sayfa açılır açılmaz gelebilir: bu dosya main.tsx'te erkenden yüklenir.

interface InstallEvent extends Event {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallEvent | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallEvent;
    emit();
});
window.addEventListener('appinstalled', () => {
    deferred = null;
    emit();
});

/** Tarayıcı "kur" penceresini açabiliyorsa true. */
export function useCanInstall(): boolean {
    return useSyncExternalStore(
        (l) => {
            listeners.add(l);
            return () => listeners.delete(l);
        },
        () => deferred !== null,
    );
}

/** Tarayıcının kendi "uygulamayı yükle" penceresini açar; kurulduysa true. */
export async function promptInstall(): Promise<boolean> {
    const e = deferred;
    if (!e) return false;
    deferred = null;
    emit();
    await e.prompt();
    return (await e.userChoice).outcome === 'accepted';
}
