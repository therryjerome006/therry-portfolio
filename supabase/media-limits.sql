-- Limites des médias des membres. À appliquer après network.sql.
--   photos et images d'article : 10 Mo (avant 8 Mo) ;
--   vidéos : 60 Mo et 5 minutes (avant 30 Mo et 15 secondes). Elles vont dans
--   Cloudflare R2 ; le dossier Supabase post-videos (secours tant que R2 n'est pas
--   configuré) reste à 50 Mo, le maximum par fichier de Supabase gratuit.
-- Garder aligné avec lib/network/constants.ts.
-- Rejouable. Retour arrière : remettre 8388608, 31457280 et 15 (network.sql).

update storage.buckets set file_size_limit = 10485760 where id in ('post-images', 'article-images');
update storage.buckets set file_size_limit = 52428800 where id = 'post-videos';

alter table public.post_media drop constraint if exists post_media_file_size_check;
alter table public.post_media
  add constraint post_media_file_size_check check (file_size > 0 and file_size <= 62914560);
alter table public.post_media drop constraint if exists post_media_duration_check;
alter table public.post_media
  add constraint post_media_duration_check check (duration is null or (duration > 0 and duration <= 300));
