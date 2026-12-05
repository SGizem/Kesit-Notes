import { useSyncExternalStore } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import { db, onLocalChange, remoteTransaction, withoutSyncFields, type Clip, type Note, type SyncKind } from '../db/db';
import { supabaseClient } from '../lib/auth';

/**
 * Cihazlar arası eşitleme (isteğe bağlı, varsayılan kapalı).
 *
 * Açıkken kesitler ve notlar Supabase'teki `kayitlar` tablosuna da yazılır (kurulum:
 * supabase/esitleme.sql). Her cihaz kendi tarayıcı veritabanıyla çalışmaya devam eder; bu modül
 * arada iki iş yapar:
 *   - çek: sunucuda, son çekişten beri değişen kayıtları (sira > imleç) bu cihaza yazar,
 *   - gönder: bu cihazda "eşitlenmedi" (dirty) işaretli kayıtları ve silme izlerini sunucuya yazar.
 * Aynı kayıt iki cihazda değiştiyse son değişiklik (lrev / degisti) kazanır.
 * Dosyalar (PDF, Word…) büyük oldukları için şimdilik eşitlenmez.
 *
 * Ayar cihaz başınadır: her cihazda bir kez açılır.
 */

export type SyncState =
    | { status: 'off' }
    | { status: 'syncing'; lastAt?: number }
    | { status: 'idle'; lastAt: number; skipped: number }
    | { status: 'offline'; lastAt?: number }
    | { status: 'error'; lastAt?: number; message: string };

interface Row {
    tur: SyncKind;
    id: string;
    /** null: kayıt silindi. */
    veri: Record<string, unknown> | null;
    degisti: number;
    sira: number;
}

const PUSH_BATCH = 200;
const PULL_PAGE = 500;
/** Bundan büyük bir kayıt (ör. içine resim gömülmüş dev bir not) gönderilmez, bu cihazda kalır. */
const MAX_CHARS = 1_000_000;
const EVERY = 60_000;
const AFTER_CHANGE = 3_000;

const flagKey = (uid: string) => `kesit.esitleme.${uid}`;
const cursorKey = (uid: string) => `kesit.esitleme.imlec.${uid}`;

function read(key: string) {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}
function write(key: string, value: string | null) {
    try {
        if (value === null) localStorage.removeItem(key);
        else localStorage.setItem(key, value);
    } catch {
        /* gizli pencere vb.: ayar bu açılışla sınırlı kalır */
    }
}

let uid: string | null = null;
let lastAt: number | undefined;
let state: SyncState = { status: 'off' };
const listeners = new Set<() => void>();
function set(next: SyncState) {
    state = next;
    listeners.forEach((l) => l());
}

export function useSync(): SyncState {
    return useSyncExternalStore(
        (cb) => {
            listeners.add(cb);
            return () => listeners.delete(cb);
        },
        () => state,
    );
}

export const syncEnabled = (accountId: string) => read(flagKey(accountId)) === '1';

// ---- ne zaman çalışır ----

let debounce: ReturnType<typeof setTimeout> | undefined;
let interval: ReturnType<typeof setInterval> | undefined;
let unsubscribe: (() => void) | undefined;

const schedule = () => {
    clearTimeout(debounce);
    debounce = setTimeout(() => void syncNow(), AFTER_CHANGE);
};
const onWake = () => {
    if (document.visibilityState === 'visible' && navigator.onLine) void syncNow();
};

function attach() {
    detach();
    unsubscribe = onLocalChange(schedule);
    interval = setInterval(() => document.visibilityState === 'visible' && void syncNow(), EVERY);
    window.addEventListener('online', onWake);
    document.addEventListener('visibilitychange', onWake);
}

function detach() {
    unsubscribe?.();
    unsubscribe = undefined;
    clearTimeout(debounce);
    clearInterval(interval);
    window.removeEventListener('online', onWake);
    document.removeEventListener('visibilitychange', onWake);
}

/** Hesabın veritabanı açılınca çağrılır. Bu cihazda eşitleme açıksa hemen bir tur çalışır. */
export function startSync(accountId: string) {
    detach();
    uid = accountId;
    lastAt = undefined;
    if (!syncEnabled(accountId)) return set({ status: 'off' });
    attach();
    void syncNow();
}

/**
 * Bu cihazda eşitlemeyi açar. Buradaki her şey bir kez baştan gönderilir, sunucudaki her şey
 * baştan çekilir: iki cihazın kesitleri birleşir, hiçbiri silinmez.
 */
export async function enableSync() {
    if (!uid) return;
    write(flagKey(uid), '1');
    write(cursorKey(uid), null);
    await remoteTransaction(['clips', 'notes'], async () => {
        await db.clips.toCollection().modify({ dirty: 1 });
        await db.notes.toCollection().modify({ dirty: 1 });
    });
    attach();
    await syncNow();
}

/**
 * Bu cihazda eşitlemeyi kapatır. deleteRemote: sunucudaki kopyayı da siler (bütün cihazlar için);
 * bu cihazdaki kesitler ve notlar yerinde kalır.
 */
export async function disableSync(deleteRemote: boolean) {
    if (!uid) return;
    if (deleteRemote) {
        const sb = await supabaseClient();
        const { error } = await sb.rpc('kayitlari_sil');
        if (error) {
            console.error('[kesit] sunucudaki kopya silinemedi', error);
            throw new Error('Sunucudaki kopya silinemedi. İnternet bağlantını kontrol edip yeniden dene.');
        }
    }
    write(flagKey(uid), null);
    write(cursorKey(uid), null);
    detach();
    set({ status: 'off' });
}

// ---- bir eşitleme turu ----

let running: Promise<void> | null = null;
let again = false;

/** Bir tur çalıştırır; tur sürerken gelen istek, tur bitince bir tur daha demektir. */
export function syncNow(): Promise<void> {
    const id = uid;
    if (!id || !syncEnabled(id)) return Promise.resolve();
    if (running) {
        again = true;
        return running;
    }
    running = (async () => {
        do {
            again = false;
            await runOnce(id);
        } while (again && uid === id);
    })().finally(() => {
        running = null;
    });
    return running;
}

async function runOnce(id: string) {
    if (!navigator.onLine) return set({ status: 'offline', lastAt });
    set({ status: 'syncing', lastAt });
    try {
        const sb = await supabaseClient();
        await pull(sb, id);
        const skipped = await push(sb);
        lastAt = Date.now();
        set({ status: 'idle', lastAt, skipped });
    } catch (err) {
        console.error('[kesit] eşitleme', err);
        if (!navigator.onLine) return set({ status: 'offline', lastAt });
        set({ status: 'error', lastAt, message: 'Eşitlenemedi; birazdan yeniden denenecek.' });
    }
}

const tableOf = (kind: SyncKind) => (kind === 'clip' ? db.clips : db.notes);

async function pull(sb: SupabaseClient, id: string) {
    let cursor = Number(read(cursorKey(id)) ?? 0) || 0;
    for (;;) {
        const { data, error } = await sb
            .from('kayitlar')
            .select('tur,id,veri,degisti,sira')
            .gt('sira', cursor)
            .order('sira', { ascending: true })
            .limit(PULL_PAGE);
        if (error) throw error;
        const rows = (data ?? []) as Row[];
        if (!rows.length) return;
        await apply(rows);
        cursor = rows[rows.length - 1].sira;
        write(cursorKey(id), String(cursor));
        if (rows.length < PULL_PAGE) return;
    }
}

/** Sunucudan gelen değişiklikleri bu cihaza yazar. Bu cihazda daha yeni bir değişiklik varsa o kalır. */
async function apply(rows: Row[]) {
    await remoteTransaction(['clips', 'notes', 'tombstones'], async () => {
        for (const row of rows) {
            if (row.tur !== 'clip' && row.tur !== 'note') continue;
            const table = tableOf(row.tur);
            const local = (await table.get(row.id)) as (Clip | Note) | undefined;
            // Bu cihazda henüz gönderilmemiş, daha yeni bir değişiklik var: o kazanır, birazdan gönderilir.
            if (local?.dirty === 1 && (local.lrev ?? 0) >= row.degisti) continue;
            const key = `${row.tur}:${row.id}`;
            const tomb = await db.tombstones.get(key);
            if (tomb) {
                if (tomb.at >= row.degisti) continue; // burada daha sonra silindi
                await db.tombstones.delete(key);
            }
            if (row.veri === null) {
                if (local) await table.delete(row.id);
                continue;
            }
            if (local && local.dirty !== 1 && local.lrev === row.degisti) continue; // zaten aynısı
            const record = { ...row.veri, id: row.id, dirty: 0 as const, lrev: row.degisti };
            if (row.tur === 'clip') {
                const c = record as unknown as Clip;
                c.tags = Array.isArray(c.tags) ? c.tags : [];
                c.noteIds = Array.isArray(c.noteIds) ? c.noteIds : [];
                await db.clips.put(c);
            } else {
                await db.notes.put(record as unknown as Note);
            }
        }
    });
}

/** "Eşitlenmedi" işaretli kayıtları ve silme izlerini gönderir. Gönderilemeyecek kadar büyük kayıt sayısını döner. */
async function push(sb: SupabaseClient): Promise<number> {
    let skipped = 0;
    for (const kind of ['clip', 'note'] as const) {
        const table = tableOf(kind);
        const dirty = (await table.where('dirty').equals(1).toArray()) as (Clip | Note)[];
        for (let i = 0; i < dirty.length; i += PUSH_BATCH) {
            const rows: Omit<Row, 'sira'>[] = [];
            const sent = new Map<string, number | undefined>();
            for (const r of dirty.slice(i, i + PUSH_BATCH)) {
                const veri = withoutSyncFields(r) as unknown as Record<string, unknown>;
                if (JSON.stringify(veri).length > MAX_CHARS) {
                    skipped++;
                    continue;
                }
                rows.push({ tur: kind, id: r.id, veri, degisti: r.lrev ?? r.updatedAt });
                sent.set(r.id, r.lrev);
            }
            if (!rows.length) continue;
            const { error } = await sb.rpc('kayit_yaz', { satirlar: rows });
            if (error) throw error;
            // Gönderim sürerken yeniden düzenlenen kayıt işaretli kalır; bir sonraki turda gider.
            await remoteTransaction([table.name], async () => {
                for (const [rid, lrev] of sent) {
                    const cur = (await table.get(rid)) as (Clip | Note) | undefined;
                    if (cur && cur.lrev === lrev) await table.update(rid, { dirty: 0 });
                }
            });
        }
    }

    const tombs = await db.tombstones.toArray();
    for (let i = 0; i < tombs.length; i += PUSH_BATCH) {
        const chunk = tombs.slice(i, i + PUSH_BATCH);
        const { error } = await sb.rpc('kayit_yaz', {
            satirlar: chunk.map((t) => ({ tur: t.kind, id: t.id, veri: null, degisti: t.at })),
        });
        if (error) throw error;
        await remoteTransaction(['tombstones'], async () => {
            for (const t of chunk) {
                const cur = await db.tombstones.get(t.key);
                if (cur && cur.at === t.at) await db.tombstones.delete(t.key);
            }
        });
    }
    return skipped;
}
