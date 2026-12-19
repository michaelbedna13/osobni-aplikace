-- Filmy, seriály a knihy: deník poznámek s datem (myšlenka, citát, strana / díl) místo jednoho pole Poznámka

create table if not exists public.media_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  media_id uuid not null references public.media_items (id) on delete cascade,
  text text not null check (char_length(trim(text)) between 1 and 5000),
  -- kde v knize / seriálu / filmu: „str. 120“, „S2E5“, „1:20:00“
  place text check (char_length(place) <= 60),
  created_at timestamptz not null default now()
);

create index if not exists media_notes_media_created on public.media_notes (media_id, created_at desc);
create index if not exists media_notes_user on public.media_notes (user_id);

alter table public.media_notes enable row level security;

grant select, insert, update, delete on public.media_notes to authenticated;

drop policy if exists "Vlastník spravuje své poznámky k filmům a knihám" on public.media_notes;
create policy "Vlastník spravuje své poznámky k filmům a knihám"
  on public.media_notes for all to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.media_items m where m.id = media_id and m.user_id = (select auth.uid()))
  );

drop policy if exists "bez uctu tourdepub" on public.media_notes;
create policy "bez uctu tourdepub"
  on public.media_notes as restrictive for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'tourdepub')) is null);

-- dosavadní poznámky se přesunou do deníku (s datem přidání položky) a staré pole se vyprázdní
insert into public.media_notes (user_id, media_id, text, created_at)
select m.user_id, m.id, trim(m.note), m.created_at
from public.media_items m
where m.note is not null and trim(m.note) <> '';

update public.media_items set note = null where note is not null;
