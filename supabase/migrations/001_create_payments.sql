-- À exécuter dans Supabase > SQL Editor.
-- Le navigateur n'accède jamais directement à cette table ; les fonctions Netlify
-- utilisent la clé service_role conservée côté serveur.
create extension if not exists pgcrypto;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  member_name text not null check (char_length(trim(member_name)) between 1 and 120),
  amount numeric(12, 2) not null check (amount > 0),
  paid_at date not null default current_date,
  created_at timestamptz not null default now()
);

create index if not exists payments_paid_at_idx on public.payments (paid_at desc, created_at desc);

alter table public.payments enable row level security;
-- Aucun accès public : seuls les appels serveur avec la clé service_role peuvent accéder aux données.
grant all on table public.payments to service_role;
