-- Kalendář: připomínky (dají se odškrtnout) a události (proběhnou), s opakováním a upozorněním.
-- Datum a čas jsou místní (Europe/Prague), jak je člověk zapsal; čas null = celý den.

create table if not exists public.calendar_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('pripominka', 'udalost')),
  title text not null check (char_length(title) between 1 and 200),
  note text check (char_length(note) <= 2000),
  date date not null,
  time text check (time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  -- vícedenní událost (chata Pá–Ne) a konec v čase (zubař 14:30–15:30)
  end_date date check (end_date is null or end_date >= date),
  end_time text check (end_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  repeat text not null default 'ne' check (repeat in ('ne', 'den', 'tyden', 'mesic', 'rok')),
  -- upozornění: kolik minut před začátkem (celodenní = od půlnoci, záporné = v ten den, -480 = v 8:00); null = žádné
  remind integer check (remind between -1440 and 20160),
  -- odškrtnuté výskyty připomínky: všechny do tohoto dne (u opakované poslední odškrtnutý výskyt)
  done_through date,
  created_at timestamptz not null default now()
);

create index if not exists calendar_items_user_date on public.calendar_items (user_id, date);

alter table public.calendar_items enable row level security;

grant select, insert, update, delete on public.calendar_items to authenticated;
grant select on public.calendar_items to service_role;

drop policy if exists "Vlastník spravuje svůj kalendář" on public.calendar_items;
create policy "Vlastník spravuje svůj kalendář"
  on public.calendar_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- stejně jako ostatní tabulky: účty appky tourdepub (jiný projekt ve stejné databázi) sem nesmí
drop policy if exists "bez uctu tourdepub" on public.calendar_items;
create policy "bez uctu tourdepub"
  on public.calendar_items as restrictive for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'tourdepub')) is null);

-- Tajný klíč pro odběr kalendáře v iPhonu (funkce untrois-kalendar); jde kdykoliv vyměnit v appce
alter table public.user_settings
  add column if not exists calendar_token uuid not null default gen_random_uuid();

create unique index if not exists user_settings_calendar_token on public.user_settings (calendar_token);

-- Upozornění: kontrola každých 5 minut (připomínky v čas), denní upozornění se dál pošlou jednou za den
select cron.unschedule(jobid) from cron.job where jobname = 'untrois-upozorneni';

select cron.schedule(
  'untrois-upozorneni',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://nvjyxwsyrcslaruvqkkm.supabase.co/functions/v1/untrois-push',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := '{"run": "cron"}'::jsonb,
    timeout_milliseconds := 30000
  );
  $$
);
