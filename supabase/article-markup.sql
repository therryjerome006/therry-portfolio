-- Mise en forme des articles. À appliquer après content-levels.sql.
--
-- L'éditeur des membres enregistre le gras, les polices et l'alignement dans le texte.
-- Le filtre doit lire les mots sans ces marques : « un <strong>baiser</strong> » est un
-- bisou, et un mot coupé par du gras reste un seul mot.
-- Garder article_text aligné avec plainText (lib/blog/plain.ts).
-- Additive et rejouable. Retour arrière : réappliquer guard_article de content-levels.sql.

create or replace function public.article_text(body text)
returns text
language sql
immutable
set search_path = public
as $$
  select regexp_replace(
    regexp_replace(
      regexp_replace(coalesce(body, ''), '<br\s*/?>', ' ', 'gi'),
      '</?[a-z][^>]*>', '', 'gi'
    ),
    '\*+|\+\+|~~|`|\\(?=[^a-zA-Z0-9\s])', '', 'g'
  );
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
    level := public.content_level(new.title || ' ' || public.article_text(new.body) || ' ' || array_to_string(new.tags, ' '));
    -- Le texte brut contient aussi les adresses des liens.
    if public.content_level(new.body) = 'explicit' then
      level := 'explicit';
    end if;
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
