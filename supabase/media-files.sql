-- Registre des fichiers des membres rangés dans Cloudflare R2 ou Backblaze B2 :
-- quel stockage garde chaque fichier, et combien d'espace chacun utilise (pour rester
-- dans les offres gratuites). Les fichiers de Supabase n'y sont pas : leur taille vient
-- de storage.objects.
-- Seule la connexion serveur (DATABASE_URL) y accède : RLS active, aucune politique, aucun droit.
-- Additive et rejouable. Retour arrière : drop table public.media_files;

create table if not exists public.media_files (
  -- "post-images/<membre>/<uuid>.jpg"
  key text primary key check (key ~ '^[a-z-]+/[A-Za-z0-9/_-]+\.[a-z0-9]+$'),
  store text not null check (store in ('r2', 'b2')),
  bytes bigint not null check (bytes >= 0),
  -- false : adresse d'envoi donnée, fichier pas encore vérifié ni utilisé.
  claimed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists media_files_store_idx on public.media_files (store);
create index if not exists media_files_pending_idx on public.media_files (created_at) where not claimed;

alter table public.media_files enable row level security;
revoke all on public.media_files from public, anon, authenticated;
