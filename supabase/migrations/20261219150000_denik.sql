-- Deník: jeden zápis na den (text, volitelně nálada, štítky a fotka)

create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- den zápisu v místním čase
  day date not null,
  text text not null default '' check (char_length(text) <= 20000),
  -- 1 mizerně … 5 skvěle, nepovinné
  mood smallint check (mood between 1 and 5),
  tags text[] not null default '{}' check (cardinality(tags) <= 20),
  -- fotka v soukromém úložišti (bucket denik)
  storage_path text check (char_length(storage_path) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, day)
);

create index if not exists journal_entries_user_day on public.journal_entries (user_id, day desc);

alter table public.journal_entries enable row level security;

grant select, insert, update, delete on public.journal_entries to authenticated;

drop policy if exists "Vlastník spravuje svůj deník" on public.journal_entries;
create policy "Vlastník spravuje svůj deník"
  on public.journal_entries for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "bez uctu tourdepub" on public.journal_entries;
create policy "bez uctu tourdepub"
  on public.journal_entries as restrictive for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'tourdepub')) is null);

-- Fotky: soukromý bucket, každý vidí jen soubory ve složce se svým id
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('denik', 'denik', false, 10485760, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do nothing;

drop policy if exists "Vlastník čte své fotky Deníku" on storage.objects;
create policy "Vlastník čte své fotky Deníku"
  on storage.objects for select to authenticated
  using (bucket_id = 'denik' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Vlastník nahrává své fotky Deníku" on storage.objects;
create policy "Vlastník nahrává své fotky Deníku"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'denik' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "Vlastník maže své fotky Deníku" on storage.objects;
create policy "Vlastník maže své fotky Deníku"
  on storage.objects for delete to authenticated
  using (bucket_id = 'denik' and (storage.foldername(name))[1] = (select auth.uid())::text);
