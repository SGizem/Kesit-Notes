import { useState } from 'react';
import { ArrowsClockwise } from '@phosphor-icons/react';
import { ago } from '../lib/format';
import { toast } from '../lib/toast';
import { disableSync, enableSync, syncNow, useSync, type SyncState } from '../sync/sync';

/** Hesap menüsündeki "Cihazlar arası eşitle" anahtarı ve durum satırı. */
export function SyncToggle({ dev }: { dev?: boolean }) {
    const sync = useSync();
    const [busy, setBusy] = useState(false);
    const on = sync.status !== 'off';

    const turnOn = async () => {
        setBusy(true);
        try {
            await enableSync();
            toast('Eşitleme açıldı. Diğer cihazında da açınca kesitlerin orada görünür.');
        } finally {
            setBusy(false);
        }
    };

    const turnOff = async () => {
        if (!window.confirm('Bu cihazda eşitleme kapatılsın mı?\n\nBuradaki kesitlerin ve notların yerinde kalır.')) return;
        const wipe = window.confirm(
            'Sunucudaki kopya da silinsin mi?\n\n' +
                'Tamam: Supabase’teki kopya silinir; eşitlemenin açık olduğu diğer cihazların da bir daha eşitlenmez, ama oradaki kesitler yerinde kalır.\n' +
                'İptal: sunucudaki kopya kalır, diğer cihazların eşitlenmeye devam eder.',
        );
        setBusy(true);
        try {
            await disableSync(wipe);
            toast(wipe ? 'Eşitleme kapatıldı, sunucudaki kopya silindi.' : 'Bu cihazda eşitleme kapatıldı.');
        } catch (e) {
            toast((e as Error).message, 'error');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="sync">
            <label className="sync__row">
                <span className="sync__label">Cihazlar arası eşitle</span>
                <input
                    type="checkbox"
                    role="switch"
                    className="switch"
                    checked={on}
                    disabled={dev || busy}
                    onChange={() => void (on ? turnOff() : turnOn())}
                />
            </label>
            <p className="sync__note">
                {dev ? 'Geliştirici hesabında eşitleme yok.' : on ? <Status sync={sync} /> : 'Kesitlerin ve notların diğer cihazlarında da görünsün. Açınca Supabase’te (AB) saklanır; dosyalar eşitlenmez.'}
            </p>
        </div>
    );
}

function Status({ sync }: { sync: SyncState }) {
    if (sync.status === 'syncing') return <>Eşitleniyor…</>;
    if (sync.status === 'offline') return <>İnternet yok; bağlantı gelince eşitlenir.</>;
    const retry = (
        <button className="sync__now" onClick={() => void syncNow()} title="Şimdi eşitle" aria-label="Şimdi eşitle">
            <ArrowsClockwise size={13} weight="bold" />
        </button>
    );
    if (sync.status === 'error') {
        return (
            <span className="sync__err">
                {sync.message} {retry}
            </span>
        );
    }
    if (sync.status !== 'idle') return null;
    return (
        <>
            Eşitlendi · {ago(sync.lastAt)} {retry}
            {sync.skipped > 0 && <span className="sync__err"> {sync.skipped} çok büyük kayıt yalnızca bu cihazda.</span>}
        </>
    );
}
