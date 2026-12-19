-- Finance: příjmy, pravidelné (výplata, pronájem) i jednorázové (prodej, faktura, dárek)

create table if not exists public.incomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  amount numeric(12, 2) not null check (amount >= 0),
  -- jednou = jednorázový příjem (received_on), jinak pravidelný
  period text not null default 'mesic' check (period in ('jednou', 'mesic', 'ctvrtleti', 'rok')),
  -- den v měsíci, kdy chodí (jen u měsíčních)
  due_day smallint check (due_day between 1 and 31),
  received_on date,
  note text check (char_length(note) <= 500),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check (period <> 'jednou' or received_on is not null)
);

create index if not exists incomes_user_created on public.incomes (user_id, created_at desc);

alter table public.incomes enable row level security;

grant select, insert, update, delete on public.incomes to authenticated;

drop policy if exists "Vlastník spravuje své příjmy" on public.incomes;
create policy "Vlastník spravuje své příjmy"
  on public.incomes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "bez uctu tourdepub" on public.incomes;
create policy "bez uctu tourdepub"
  on public.incomes as restrictive for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'tourdepub')) is null);
