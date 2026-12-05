-- Kesit: cihazlar arası eşitleme
--
-- Supabase → SQL Editor → New query → bu dosyanın tamamını yapıştır → Run. Bir kez çalıştırman yeter;
-- yeniden çalıştırmak zarar vermez.
--
-- Eşitlemeyi açan kullanıcının kesitleri ve notları burada durur (dosyalar değil). Herkes yalnızca
-- KENDİ kayıtlarını okuyabilir; yazma ve silme yalnızca aşağıdaki iki işlevle, isteği yapanın
-- kimliğiyle (auth.uid()) olur. Hesap silinince kayıtları da silinir (on delete cascade).

create sequence if not exists public.kayit_sira;

create table if not exists public.kayitlar (
    user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
    tur text not null check (tur in ('clip', 'note')),
    id text not null check (char_length(id) <= 100),
    -- Kesitin ya da notun kendisi; null: silindi (diğer cihazlar da silsin diye iz kalır).
    veri jsonb,
    -- Son değişikliğin zamanı (ms, cihazın saati). Aynı kayıt iki cihazda değişirse büyük olan kalır.
    degisti bigint not null,
    -- Sunucudaki yazılma sırası: cihaz "en son nerede kalmıştım"ı bununla bilir.
    sira bigint not null default nextval('public.kayit_sira'),
    primary key (user_id, tur, id)
);

create index if not exists kayitlar_kullanici_sira on public.kayitlar (user_id, sira);

alter table public.kayitlar enable row level security;

drop policy if exists "kendi kayitlarini okur" on public.kayitlar;
create policy "kendi kayitlarini okur" on public.kayitlar
    for select to authenticated
    using (user_id = (select auth.uid()));

revoke all on public.kayitlar from anon, authenticated;
grant select on public.kayitlar to authenticated;

-- Değişiklikleri yazar. Daha eski bir değişiklik, yenisinin üzerine yazılmaz.
create or replace function public.kayit_yaz(satirlar jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
    if auth.uid() is null then
        raise exception 'giriş gerekli';
    end if;
    if jsonb_array_length(satirlar) > 500 then
        raise exception 'tek seferde en fazla 500 kayıt';
    end if;

    insert into public.kayitlar as k (user_id, tur, id, veri, degisti)
    select auth.uid(), x.tur, x.id, x.veri, x.degisti
    from jsonb_to_recordset(satirlar) as x (tur text, id text, veri jsonb, degisti bigint)
    on conflict (user_id, tur, id) do update
        set veri = excluded.veri,
            degisti = excluded.degisti,
            sira = nextval('public.kayit_sira')
        where excluded.degisti > k.degisti;
end;
$$;

-- Eşitlemeyi kapatırken "sunucudaki kopyayı da sil" seçilirse.
create or replace function public.kayitlari_sil()
returns void
language sql
security definer
set search_path = ''
as $$
    delete from public.kayitlar where user_id = auth.uid();
$$;

revoke all on function public.kayit_yaz(jsonb) from public, anon;
revoke all on function public.kayitlari_sil() from public, anon;
grant execute on function public.kayit_yaz(jsonb) to authenticated;
grant execute on function public.kayitlari_sil() to authenticated;
