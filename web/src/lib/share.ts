/**
 * Telefonun Paylaş menüsünden gelen içerik (manifest.webmanifest → share_target).
 * Uygulamalar bunu farklı yollar: Chrome seçili metni tırnak içinde ve altına "o cümleye götüren"
 * bağlantıyla (#:~:text=) `text` alanında gönderir; bazıları adresi `url` alanına, bazıları metnin
 * içine koyar. Hepsini aynı biçime getiririz.
 */
export interface Shared {
    text: string;
    url?: string;
    /** Kaynağı açınca paylaşılan cümleye kaydıran bağlantı. */
    fragmentUrl?: string;
    title?: string;
}

const URL_IN_TEXT = /https?:\/\/[^\s"'“”<>]+/gi;
const QUOTES: [string, string][] = [
    ['"', '"'],
    ['“', '”'],
    ['«', '»'],
    ['„', '“'],
    ["'", "'"],
];

function unquote(s: string): string {
    const t = s.trim();
    for (const [a, b] of QUOTES) {
        if (t.length > 1 && t.startsWith(a) && t.endsWith(b)) return t.slice(a.length, -b.length).trim();
    }
    return t;
}

// Tire, virgül ve & #:~:text= içinde ayraç sayılır; onları da kodla (eklentideki capture.js ile aynı).
const enc = (s: string) => encodeURIComponent(s).replace(/-/g, '%2D').replace(/,/g, '%2C').replace(/&/g, '%26');
const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

function fragmentFor(url: string, text: string): string {
    const words = squash(text).split(' ');
    const directive =
        words.length <= 8
            ? `text=${enc(words.join(' '))}`
            : `text=${enc(words.slice(0, 4).join(' '))},${enc(words.slice(-4).join(' '))}`;
    return url.includes('#') ? `${url}:~:${directive}` : `${url}#:~:${directive}`;
}

const cleanUrl = (u: string) => u.replace(/[.,;:!?)\]]+$/, '');

export function parseShared(params: URLSearchParams): Shared | null {
    const rawText = (params.get('text') ?? '').trim();
    const rawTitle = (params.get('title') ?? '').trim();
    let url = (params.get('url') ?? '').trim() || undefined;

    // Metnin içindeki bağlantılar: tek başına bir satırda ya da sonda duruyorsa kaynak adresidir.
    let text = rawText;
    const found = rawText.match(URL_IN_TEXT)?.map(cleanUrl) ?? [];
    if (!url && found.length) {
        const last = found[found.length - 1];
        const rest = rawText.slice(0, rawText.lastIndexOf(last)).trim();
        // Bağlantı metnin sonundaysa ayır; ortasındaysa metnin parçasıdır, olduğu gibi kalsın.
        if (rawText.trim().endsWith(last) || rawText.trim().endsWith(last + ')')) {
            url = last;
            text = rest;
        }
    } else if (url && found.includes(cleanUrl(url))) {
        text = rawText.replace(url, '').trim();
    }

    let fragmentUrl: string | undefined;
    if (url && /#:~:text=/.test(url)) {
        fragmentUrl = url;
        url = url.slice(0, url.indexOf('#'));
    }
    if (url && !/^https?:\/\//i.test(url)) url = undefined;

    text = unquote(text);
    // Paylaşan uygulama başlığı metnin başına da koyduysa tekrar etmesin.
    if (rawTitle && text.startsWith(rawTitle + '\n')) text = text.slice(rawTitle.length).trim();
    // Bağlantı cümleye götürmüyorsa eklentideki gibi biz kurarız.
    if (url && text && !fragmentUrl) fragmentUrl = fragmentFor(url, text);

    if (!text && !url) return null;
    return { text, url, fragmentUrl, title: rawTitle || undefined };
}
