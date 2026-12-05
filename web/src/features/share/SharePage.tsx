import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { upsertClip } from '../../db/clips';
import { newId } from '../../db/db';
import { domainOf } from '../../lib/format';
import { parseShared } from '../../lib/share';
import { extractTags } from '../../lib/tags';
import { toast } from '../../lib/toast';

/**
 * /paylas: telefonda "Paylaş → Kesit" buraya gelir (manifest.webmanifest → share_target).
 * Kesiti kaydeder, masaya döner. Adres geçmişte kalmasın diye yönlendirme replace ile.
 */
export function SharePage() {
    const [params] = useSearchParams();
    const navigate = useNavigate();
    const done = useRef(false);

    useEffect(() => {
        // StrictMode'da etki iki kez çalışır; kesit bir kez kaydedilsin.
        if (done.current) return;
        done.current = true;

        const shared = parseShared(params);
        if (!shared) {
            toast('Paylaşılan içerikte metin ya da bağlantı yoktu.', 'error');
            navigate('/', { replace: true });
            return;
        }
        const { text, url, fragmentUrl, title } = shared;
        void upsertClip({
            id: newId(),
            // Metin + kaynak: normal kesit. Yalnızca bağlantı: bağlantı kesiti. Kaynaksız metin: elle yazılmış gibi.
            kind: text ? (url ? 'text' : 'manual') : 'link',
            text: text || url!,
            url,
            fragmentUrl,
            title,
            domain: url ? domainOf(url) : undefined,
            tags: extractTags(text),
        })
            .then(() => toast('Kesit masana eklendi.'))
            .catch((e: Error) => toast(`Kaydedilemedi: ${e.message}`, 'error'))
            .finally(() => navigate('/', { replace: true }));
    }, [params, navigate]);

    return <div className="boot" aria-busy="true" />;
}
