-- Sdílený Hláškomat: členové kruhu (quote_circle) vidí a spravují hlášky všech členů,
-- ostatní účty dál jen svoje. Členy přidává jen správce v SQL Editoru (docs/NASTAVENI.md), z appky to nejde.

create table if not exists public.quote_circle (
  user_id uuid primary key references auth.users (id) on delete cascade,
  -- jméno u hlášek, které přidal někdo jiný („přidal Václav“)
  name text not null check (length(trim(name)) > 0),
  added_at timestamptz not null default now()
);

alter table public.quote_circle enable row level security;

grant select on public.quote_circle to authenticated;

-- Je účet v kruhu? security definer, aby se pravidla tabulek nevolala dokola; ve schématu private,
-- které se přes /rest nevystavuje (nejde volat jako RPC).
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.in_quote_circle(uid uuid) returns boolean
  language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.quote_circle where user_id = uid)
$$;

revoke all on function private.in_quote_circle(uuid) from public, anon;
grant execute on function private.in_quote_circle(uuid) to authenticated;

drop policy if exists "Členové kruhu vidí jména" on public.quote_circle;
create policy "Členové kruhu vidí jména"
  on public.quote_circle for select to authenticated
  using (private.in_quote_circle((select auth.uid())));

drop policy if exists "bez uctu tourdepub" on public.quote_circle;
create policy "bez uctu tourdepub"
  on public.quote_circle as restrictive for all to authenticated
  using ((select (auth.jwt() -> 'app_metadata' ->> 'tourdepub')) is null);

drop policy if exists "Vlastník spravuje své hlášky" on public.quotes;
drop policy if exists "Vlastník a sdílený kruh spravují hlášky" on public.quotes;
create policy "Vlastník a sdílený kruh spravují hlášky"
  on public.quotes for all to authenticated
  using ((select auth.uid()) = user_id or (private.in_quote_circle((select auth.uid())) and private.in_quote_circle(user_id)))
  with check ((select auth.uid()) = user_id or (private.in_quote_circle((select auth.uid())) and private.in_quote_circle(user_id)));
