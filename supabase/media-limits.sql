-- Limites des médias des membres. À appliquer après network.sql.
--   photos et images d'article : 10 Mo (avant 8 Mo) ;
--   vidéos : 50 Mo et 5 minutes (avant 30 Mo et 15 secondes). 50 Mo est le maximum
--   par fichier de Supabase gratuit : le navigateur compresse les vidéos plus lourdes.
-- Garder aligné avec lib/network/constants.ts.
-- Rejouable. Retour arrière : remettre 8388608, 31457280 et 15 (network.sql).

update storage.buckets set file_size_limit = 10485760 where id in ('post-images', 'article-images');
update storage.buckets set file_size_limit = 52428800 where id = 'post-videos';

alter table public.post_media drop constraint if exists post_media_file_size_check;
alter table public.post_media
  add constraint post_media_file_size_check check (file_size > 0 and file_size <= 52428800);
alter table public.post_media drop constraint if exists post_media_duration_check;
alter table public.post_media
  add constraint post_media_duration_check check (duration is null or (duration > 0 and duration <= 300));
