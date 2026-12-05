import Dexie, { type EntityTable } from 'dexie';
import { extractTags } from '../lib/tags';

/** Fosforlu kalem renkleri — eklentideki capture.js ile aynı anahtarlar. */
export const MARKERS = ['lime', 'orange', 'pink', 'violet'] as const;
export type Marker = (typeof MARKERS)[number];

export type ClipKind = 'text' | 'image' | 'link' | 'page' | 'manual';

export interface Clip {
    id: string;
    kind: ClipKind;
    text: string;
    /** Seçimin etrafındaki paragraf; "bu ne demekti?" sorusunun cevabı. */
    context?: string;
    comment?: string;
    color: Marker;
    url?: string;
    /** Kaynağı açınca seçili cümleye kaydıran #:~:text= bağlantısı. */
    fragmentUrl?: string;
    title?: string;
    domain?: string;
    favicon?: string;
    imageUrl?: string;
    /** Yorumdaki #etiketler + elle eklenenler; küçük harf. */
    tags: string[];
    /** Bu kesitin eklendiği notlar. */
    noteIds: string[];
    /** Uygulamaya yüklenmiş bir dosyadan alındıysa: dosya ve (PDF'te) sayfa. */
    fileId?: string;
    page?: number;
    createdAt: number;
    updatedAt: number;
    /** Eşitleme alanları; yalnızca bu cihazda anlamlı, sunucuya gönderilmez. Bkz. watchForSync. */
    dirty?: 0 | 1;
    lrev?: number;
}

export interface Note {
    id: string;
    title: string;
    /** TipTap HTML çıktısı. */
    html: string;
    /** Arama ve önizleme için düz metin. */
    plain: string;
    pinned: 0 | 1;
    createdAt: number;
    updatedAt: number;
    dirty?: 0 | 1;
    lrev?: number;
}

/**
 * Cihazlar arası eşitleme için her kesit ve notta tutulan iki alan. Veritabanı kancaları
 * (aşağıda) bunları her yazışta kendisi doldurur; uygulama kodu elle yazmaz.
 * - dirty: 1 ise bu cihazdaki değişiklik henüz sunucuya gitmedi.
 * - lrev: son değişikliğin zamanı (ms). İki cihaz aynı kaydı değiştirdiyse büyük olan kazanır.
 */
/** Silinen bir kesit ya da notun izi: eşitleme açıksa sunucuya "silindi" olarak gider. */
export interface Tombstone {
    key: string;
    kind: SyncKind;
    id: string;
    at: number;
}
export type SyncKind = 'clip' | 'note';

export type FileKind = 'pdf' | 'docx' | 'xlsx' | 'csv' | 'txt' | 'md';

export interface Sheet {
    name: string;
    /** Hücreler metin; '=' ile başlayan formüldür. */
    rows: string[][];
}

export interface StoredFile {
    id: string;
    name: string;
    kind: FileKind;
    size: number;
    /** Yüklenen asıl dosya; PDF görüntüleme ve "aslını indir" için. */
    blob: Blob;
    /** docx: düzenlenen içerik (TipTap HTML). */
    html?: string;
    /** txt / md: düzenlenen metin. */
    text?: string;
    /** xlsx / csv: düzenlenen tablolar. */
    sheets?: Sheet[];
    /** Arama için düz metin (PDF'te ilk açılışta çıkarılır). */
    plain?: string;
    /** Düzenlendi mi? (asıl dosyadan farklı) */
    edited: 0 | 1;
    createdAt: number;
    updatedAt: number;
}

/** Cevapta atıf yapılabilecek bir kaynak (soru sorulurken Claude'a belge olarak gider). */
export interface SourceRef {
    kind: 'clip' | 'note' | 'file';
    id: string;
    title: string;
    /** Uygulama içi bağlantı: kesit masada, not editörde, dosya görüntüleyicide açılır. */
    href: string;
    color?: Marker;
}

/** Cevabın bir parçası ve dayandığı kaynaklar (sources dizisindeki sıra numaraları). */
export interface AnswerPart {
    text: string;
    cites: { doc: number; quote: string }[];
}

export interface ChatTurn {
    q: string;
    parts: AnswerPart[];
    sources: SourceRef[];
    status: 'done' | 'error' | 'stopped';
    error?: string;
    /** Cevabı yazan motor: model adı, "claude" ya da "yapay zekasız". */
    engine?: string;
    at: number;
}

export interface Chat {
    id: string;
    title: string;
    turns: ChatTurn[];
    createdAt: number;
    updatedAt: number;
}

export type KesitDb = Dexie & {
    clips: EntityTable<Clip, 'id'>;
    notes: EntityTable<Note, 'id'>;
    files: EntityTable<StoredFile, 'id'>;
    chats: EntityTable<Chat, 'id'>;
    tombstones: EntityTable<Tombstone, 'key'>;
};

/** Sunucudan gelen değişiklikleri yazan işlem bu işareti taşır; kancalar onu "yerel değişiklik" saymaz. */
const REMOTE = Symbol('uzaktan');
type Tx = { [REMOTE]?: true; storeNames: string[]; table: (name: string) => import('dexie').Table };

/** Sunucudan gelen kayıtları yazmak için: bu işlemdeki yazışlar "eşitlenmedi" diye işaretlenmez, iz bırakmaz. */
export function remoteTransaction<T>(tables: string[], fn: () => Promise<T>): Promise<T> {
    return db.transaction('rw', tables, async (tx) => {
        (tx as unknown as Tx)[REMOTE] = true;
        return fn();
    });
}

let lastStamp = 0;
/**
 * Artan zaman damgası: aynı milisaniyedeki iki değişiklik de sıralanabilsin. Düzenlenen kaydın
 * sürümünden her zaman büyüktür; başka bir cihazın saati ileride olsa bile düzenleme kaybolmaz.
 */
const stamp = (after = 0) => (lastStamp = Math.max(Date.now(), lastStamp + 1, after + 1));

/** Kayıttan eşitleme alanlarını çıkarır: yedek dosyası ve sunucu yalnızca asıl veriyi görür. */
export function withoutSyncFields<T extends { dirty?: unknown; lrev?: unknown }>(r: T): Omit<T, 'dirty' | 'lrev'> {
    const { dirty: _d, lrev: _l, ...rest } = r;
    return rest;
}

type ChangeListener = () => void;
const changeListeners = new Set<ChangeListener>();
/** Bir kesit ya da not bu cihazda değişince haber verir (eşitlemeyi tetiklemek için). */
export function onLocalChange(fn: ChangeListener) {
    changeListeners.add(fn);
    return () => changeListeners.delete(fn);
}
const notifyChange = () => queueMicrotask(() => changeListeners.forEach((l) => l()));

/**
 * Kesit ve not tablolarına kancalar: her yerel yazış kaydı "eşitlenmedi" diye işaretler, her
 * silme bir iz (tombstone) bırakır. Böylece hangi koddan yazılırsa yazılsın değişiklik kaçmaz.
 * İz, ancak silme işlemi tombstones tablosunu da kapsıyorsa yazılabilir; silen kod bunu sağlar
 * (deleteClip, deleteNote).
 */
function watchForSync(d: KesitDb) {
    const pairs: [SyncKind, typeof d.clips | typeof d.notes][] = [
        ['clip', d.clips],
        ['note', d.notes],
    ];
    for (const [kind, table] of pairs) {
        table.hook('creating', (_key, obj, tx) => {
            if ((tx as unknown as Tx)[REMOTE]) return;
            obj.dirty = 1;
            obj.lrev = stamp();
            notifyChange();
        });
        table.hook('updating', (_mods, _key, obj, tx) => {
            if ((tx as unknown as Tx)[REMOTE]) return;
            notifyChange();
            return { dirty: 1, lrev: stamp(obj.lrev) };
        });
        table.hook('deleting', (key, _obj, tx) => {
            const t = tx as unknown as Tx;
            if (t[REMOTE]) return;
            if (!t.storeNames.includes('tombstones')) {
                if (import.meta.env.DEV) console.warn(`[kesit] ${kind} silindi ama iz bırakılamadı; işleme tombstones tablosunu ekle`);
                return;
            }
            const id = String(key);
            void t.table('tombstones').put({ key: `${kind}:${id}`, kind, id, at: stamp() });
            notifyChange();
        });
    }
}

function makeDb(name: string): KesitDb {
    const d = new Dexie(name) as KesitDb;

    d.version(1).stores({
        clips: 'id, createdAt, domain, color, *noteIds',
        notes: 'id, updatedAt, pinned',
    });

    // v2: etiketler. Eski kesitlerin yorumlarındaki #etiketler geriye dönük çıkarılır.
    d.version(2)
        .stores({ clips: 'id, createdAt, domain, color, *noteIds, *tags' })
        .upgrade((tx) =>
            tx
                .table('clips')
                .toCollection()
                .modify((c: Clip) => {
                    c.tags = extractTags(c.comment);
                }),
        );

    // v3: dosyalar (PDF, Word, Excel, metin) ve dosyadan alınan kesitler.
    d.version(3).stores({
        clips: 'id, createdAt, domain, color, *noteIds, *tags, fileId',
        files: 'id, updatedAt, kind',
    });

    // v4: "Kesit'e sor" sohbetleri.
    d.version(4).stores({ chats: 'id, updatedAt' });

    // v5: cihazlar arası eşitleme. Var olan her şey "henüz eşitlenmedi" sayılır; eşitleme hiç
    // açılmazsa bu işaretin bir etkisi yoktur.
    d.version(5)
        .stores({
            clips: 'id, createdAt, domain, color, *noteIds, *tags, fileId, dirty',
            notes: 'id, updatedAt, pinned, dirty',
            tombstones: 'key',
        })
        .upgrade(async (tx) => {
            (tx as unknown as Tx)[REMOTE] = true;
            for (const name of ['clips', 'notes']) {
                await tx
                    .table(name)
                    .toCollection()
                    .modify((r: Clip | Note) => {
                        r.dirty = 1;
                        r.lrev = r.updatedAt || r.createdAt || Date.now();
                    });
            }
        });

    watchForSync(d);
    return d;
}

/** Hesaplardan önceki (ve geliştirici oturumundaki) veritabanı. */
export const LEGACY_DB = 'kesit';
const CLAIM_KEY = 'kesit.eski-veri-sahibi';

/**
 * Etkin hesabın veritabanı. Her hesabın verisi ayrı bir IndexedDB'de durur: aynı tarayıcıda
 * iki kişi giriş yapsa birbirinin kesitlerini görmez. Giriş yapılınca openAccountDb ile değişir;
 * `import { db }` canlı bağlama olduğu için her yer yenisini görür.
 */
export let db: KesitDb = makeDb(LEGACY_DB);

export const dbNameFor = (uid: string, dev = false) => (dev ? LEGACY_DB : `kesit-${uid}`);

/**
 * Hesabın veritabanını aç. İlk girişte, bu tarayıcıda hesaplardan önce biriken veri (eski "kesit"
 * veritabanı) bir kez, ilk giren hesaba kopyalanır. Eski veritabanı silinmez; yedek olarak kalır.
 */
export async function openAccountDb(uid: string, dev = false): Promise<{ moved: number }> {
    const name = dbNameFor(uid, dev);
    if (db.name !== name) {
        db.close();
        db = makeDb(name);
    }
    if (dev) return { moved: 0 };

    let claimed: string | null = null;
    try {
        claimed = localStorage.getItem(CLAIM_KEY);
    } catch {}
    if (claimed || !(await Dexie.exists(LEGACY_DB))) return { moved: 0 };

    const old = makeDb(LEGACY_DB);
    try {
        const [clips, notes, files, chats] = await Promise.all([old.clips.toArray(), old.notes.toArray(), old.files.toArray(), old.chats.toArray()]);
        const moved = clips.length + notes.length + files.length;
        if (moved) {
            await db.transaction('rw', [db.clips, db.notes, db.files, db.chats], async () => {
                await db.clips.bulkPut(clips);
                await db.notes.bulkPut(notes);
                await db.files.bulkPut(files);
                await db.chats.bulkPut(chats);
            });
        }
        try {
            localStorage.setItem(CLAIM_KEY, uid);
        } catch {}
        return { moved };
    } finally {
        old.close();
    }
}

/**
 * Hesap silinince bu tarayıcıdaki verisini sil: hesabın veritabanı ve, ilk girişte bu hesaba
 * taşındıysa, hesaplardan önceki eski veritabanı. Başka tarayıcılardaki kopyalara dokunulamaz.
 */
export async function deleteAccountDb(uid: string) {
    let claimed: string | null = null;
    try {
        claimed = localStorage.getItem(CLAIM_KEY);
    } catch {}
    await db.delete();
    if (claimed === uid) {
        await Dexie.delete(LEGACY_DB);
        try {
            localStorage.removeItem(CLAIM_KEY);
        } catch {}
    }
}

export const newId = () => crypto.randomUUID();
