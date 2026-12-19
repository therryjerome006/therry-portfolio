-- Contenus sensibles. À appliquer après groups.sql et age-band-lock.sql.
--
-- Avant : un seul mot comme « baiser » (un bisou) ou « sexuel » refusait toute la
-- publication, ce qui bloquait des textes ordinaires sur l'amour ou la santé.
--
-- Après, pour les publications et les articles :
--   explicit  : pornographie et sollicitation, toujours refusées ;
--   sensitive : publiées pour les 18 ans et plus seulement, avec un avertissement.
--               Le texte d'un membre de 12 à 17 ans part en relecture (status 'pending') ;
--   ok        : inchangé.
-- L'auteur peut marquer son texte comme sensible. Seule l'administration retire la marque.
-- Les noms, commentaires et autres champs gardent le refus des deux niveaux.
--
-- Garder les listes alignées avec lib/network/safety.ts.
-- Additive et rejouable. Retour arrière : réappliquer contains_explicit (groups.sql),
-- guard_post et guard_article (groups.sql) et les politiques de network.sql. Les colonnes
-- « sensitive » et le statut 'pending' peuvent rester.

create or replace function public.content_level(input text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  normalized text;
begin
  if input is null or btrim(input) = '' then
    return 'ok';
  end if;
  normalized := translate(lower(input), 'àáâãäåèéêëìíîïòóôõöùúûüýÿçñ', 'aaaaaaeeeeiiiiooooouuuuyycn');
  normalized := replace(replace(normalized, 'œ', 'oe'), 'æ', 'ae');
  -- « un baiser », « le premier baiser », « des baisers » : un bisou, pas le verbe.
  normalized := regexp_replace(
    normalized,
    '(^|[^a-z0-9])(un|le|ce|mon|ton|son|du|des|les|ces|mes|tes|ses|nos|vos|leur|leurs|premier|premiers|doux|tendre|tendres|gros|petit|petits)\s+baisers?(?=[^a-z0-9]|$)',
    '\1\2',
    'g'
  );
  if normalized ~ '(^|[^a-z0-9])(pornographie|pornographique|porno|porn|onlyfans|nudes|sextape|sex tape|xxx|plan cul|fellation|sperme|ejaculation|ejaculer|masturbation|masturber|niquer|nique|niques)([^a-z0-9]|$)' then
    return 'explicit';
  end if;
  if normalized ~ '(^|[^a-z0-9])(sexe|sexes|sexuel|sexuelle|sexuels|sexuelles|sexualite|sexy|erotique|erotisme|penis|vagin|vulve|orgasme|baiser|baise|baises|chatte|chattes|couille|couilles|nude|seins nus|toute nue|tout nu)([^a-z0-9]|$)' then
    return 'sensitive';
  end if;
  return 'ok';
end;
$$;

-- Noms, commentaires, notes : refus des deux niveaux, comme avant, mais un baiser passe.
create or replace function public.contains_explicit(input text)
returns boolean
language plpgsql
immutable
set search_path = public
as $$
begin
  return public.content_level(input) <> 'ok';
end;
$$;

alter table public.posts add column if not exists sensitive boolean not null default false;
alter table public.community_articles add column if not exists sensitive boolean not null default false;

alter table public.posts drop constraint if exists posts_status_check;
alter table public.posts
  add constraint posts_status_check check (status in ('published', 'pending', 'hidden', 'removed'));
alter table public.community_articles drop constraint if exists community_articles_status_check;
alter table public.community_articles
  add constraint community_articles_status_check check (status in ('published', 'pending', 'hidden'));

create index if not exists posts_pending_idx on public.posts (created_at) where status = 'pending';
create index if not exists community_articles_pending_idx on public.community_articles (created_at) where status = 'pending';

-- Applies the sensitive rules to a row written by a member (auth.uid() set).
-- The server connection (administration) has no auth.uid() and keeps full control.
create or replace function public.apply_sensitive_rules(
  author uuid,
  text_changed boolean,
  level text,
  is_insert boolean,
  was_sensitive boolean,
  inout sensitive boolean,
  inout status text,
  inout audience text[]
)
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  author_age text;
begin
  if level = 'sensitive' and (is_insert or text_changed) then
    sensitive := true;
  end if;
  if auth.uid() is null then
    return;
  end if;
  if was_sensitive then
    sensitive := true;
  end if;
  if not sensitive then
    return;
  end if;
  select age_band into author_age from public.profiles where id = author;
  if author_age in ('12-15', '16-17') then
    if is_insert or text_changed or not was_sensitive then
      status := 'pending';
    end if;
  else
    select coalesce(array_agg(band order by band), array['18-22', '23+']::text[])
      into audience
      from unnest(audience) as band
      where band in ('18-22', '23+');
  end if;
end;
$$;

create or replace function public.guard_post()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  text_changed boolean := tg_op = 'INSERT' or new.body is distinct from old.body;
  level text := 'ok';
  rules record;
begin
  if text_changed then
    level := public.content_level(new.body);
    if level = 'explicit' then
      raise exception 'Les contenus pour adultes et les messages trop explicites ne sont pas autorisés.';
    end if;
  end if;
  select * into rules from public.apply_sensitive_rules(
    new.user_id, text_changed, level, tg_op = 'INSERT',
    case when tg_op = 'UPDATE' then old.sensitive else false end,
    new.sensitive, new.status, new.audience
  );
  new.sensitive := rules.sensitive;
  new.status := rules.status;
  new.audience := rules.audience;
  if tg_op = 'INSERT' or new.audience is distinct from old.audience then
    perform public.assert_audience(new.user_id, new.audience);
  end if;
  if new.school_id is null then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.school_id is not distinct from old.school_id and new.community_id is not distinct from old.community_id then
    return new;
  end if;
  if new.community_id is null or not exists (
    select 1
    from public.school_members member
    join public.schools school on school.id = member.school_id
    join public.community_groups grp on grp.id = school.group_id
    where member.user_id = new.user_id
      and member.school_id = new.school_id
      and grp.community_id = new.community_id
      and grp.kind = 'schools'
  ) then
    raise exception 'L''insigne de l''école ne peut pas être utilisé ici.';
  end if;
  return new;
end;
$$;

create or replace function public.guard_article()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  text_changed boolean := tg_op = 'INSERT'
    or new.title is distinct from old.title
    or new.body is distinct from old.body
    or new.tags is distinct from old.tags;
  level text := 'ok';
  rules record;
begin
  if text_changed then
    level := public.content_level(new.title || ' ' || new.body || ' ' || array_to_string(new.tags, ' '));
    if level = 'explicit' then
      raise exception 'Les contenus pour adultes et les messages trop explicites ne sont pas autorisés.';
    end if;
  end if;
  select * into rules from public.apply_sensitive_rules(
    new.user_id, text_changed, level, tg_op = 'INSERT',
    case when tg_op = 'UPDATE' then old.sensitive else false end,
    new.sensitive, new.status, new.audience
  );
  new.sensitive := rules.sensitive;
  new.status := rules.status;
  new.audience := rules.audience;
  if tg_op = 'INSERT' or new.audience is distinct from old.audience then
    perform public.assert_audience(new.user_id, new.audience);
  end if;
  return new;
end;
$$;

-- RLS checks run after the triggers: a member's row may now come out as 'pending'.
drop policy if exists "users insert own posts" on public.posts;
create policy "users insert own posts" on public.posts
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and status in ('published', 'pending')
    and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.suspended_at is not null)
  );

drop policy if exists "users update own posts" on public.posts;
create policy "users update own posts" on public.posts
  for update to authenticated
  using (user_id = auth.uid() and status = 'published')
  with check (user_id = auth.uid() and status in ('published', 'pending'));

drop policy if exists "users insert own articles" on public.community_articles;
create policy "users insert own articles" on public.community_articles
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and status in ('published', 'pending')
    and not exists (select 1 from public.profiles p where p.id = auth.uid() and p.suspended_at is not null)
  );

drop policy if exists "users update own articles" on public.community_articles;
create policy "users update own articles" on public.community_articles
  for update to authenticated
  using (user_id = auth.uid() and status = 'published')
  with check (user_id = auth.uid() and status in ('published', 'pending'));

revoke all on function public.apply_sensitive_rules(uuid, boolean, text, boolean, boolean, boolean, text, text[]) from public, anon, authenticated;
