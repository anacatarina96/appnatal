-- AppNatal: tabelas e regras de acesso. Correr no Supabase → SQL Editor.
-- Cada pessoa só vê e altera os seus próprios dados.

create table if not exists public.apps (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  cat text,
  link text,
  nota text,
  feito text default '',        -- dia (AAAA-MM-DD) em que o prémio foi resgatado
  criado bigint
);

create table if not exists public.gifts (
  id text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null,
  preco text,
  link text,
  foto text,                    -- imagem pequena em data URL
  comprado boolean default false,
  criado bigint
);

create table if not exists public.push_subs (
  endpoint text primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  sub jsonb not null,
  hora int not null default 9,  -- hora local do aviso (0–23)
  tz text default 'Europe/Lisbon',
  ultimo text                   -- último dia em que o aviso foi enviado
);

alter table public.apps enable row level security;
alter table public.gifts enable row level security;
alter table public.push_subs enable row level security;

drop policy if exists "proprios dados" on public.apps;
drop policy if exists "proprios dados" on public.gifts;
drop policy if exists "proprios dados" on public.push_subs;
create policy "proprios dados" on public.apps for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "proprios dados" on public.gifts for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "proprios dados" on public.push_subs for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
