-- Compteur des tentatives de mot de passe administrateur, partagé par tous les serveurs.
-- Seule la connexion serveur (DATABASE_URL) y accède : RLS active, aucune politique, aucun droit.
-- Additive et rejouable. Retour arrière : drop table public.login_throttle;

create table if not exists public.login_throttle (
  key text primary key,
  count integer not null default 0,
  until timestamptz not null
);

alter table public.login_throttle enable row level security;
revoke all on public.login_throttle from public, anon, authenticated;
