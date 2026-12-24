-- Vitrine des talents : informations facultatives, visibilité choisie par section,
-- moyens de contact choisis, résumé du client, réalisations avec images ordonnées.
-- Aucun paiement. Se rejoue sans erreur (if not exists / or replace).

-- 1. Informations facultatives de la vitrine, lisibles seulement par leur auteur.
--    Les autres les lisent via talent_public_details(), qui applique la visibilité.
create table if not exists public.talent_showcase (
  user_id uuid primary key references public.talent_profiles (user_id) on delete cascade,
  location text not null default '' check (char_length(location) <= 60),
  rate_cents integer check (rate_cents is null or (rate_cents > 0 and rate_cents <= 100000000)),
  rate_currency text not null default 'HTG' check (rate_currency in ('HTG', 'USD')),
  rate_unit text not null default 'heure' check (rate_unit in ('heure', 'jour', 'projet')),
  response_time text not null default '' check (response_time in ('', 'heures', 'jour', 'semaine')),
  experience_years integer check (experience_years is null or experience_years between 0 and 60),
  links text[] not null default '{}',
  contact_email text not null default '' check (char_length(contact_email) <= 120),
  contact_url text not null default '' check (char_length(contact_url) <= 200),
  visibility jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create or replace function public.talent_visibility_valid(input jsonb)
returns boolean
language sql
immutable
as $$
  select jsonb_typeof(input) = 'object'
    and not exists (
      select 1 from jsonb_each_text(input) as entry(key, value)
      where entry.key not in ('location', 'rate', 'experience', 'links', 'contact', 'skills', 'portfolio', 'reviews')
         or entry.value not in ('public', 'membres', 'masque')
         or (entry.key = 'reviews' and entry.value = 'masque')
    );
$$;

create or replace function public.guard_talent_showcase()
returns trigger
language plpgsql
as $$
declare
  owner_age text;
  link text;
begin
  if auth.uid() is not null and auth.uid() <> new.user_id then
    raise exception 'profil';
  end if;
  if exists (select 1 from public.profiles where id = new.user_id and suspended_at is not null) then
    raise exception 'suspendu';
  end if;
  new.location := btrim(new.location);
  if public.talent_risk(new.location) then
    raise exception 'contenu';
  end if;
  if cardinality(new.links) > 6 then
    raise exception 'liens';
  end if;
  foreach link in array new.links loop
    if link !~ '^https://[a-z0-9.-]+\.[a-z]{2,}(/[^\s]*)?$' or char_length(link) > 200 then
      raise exception 'liens';
    end if;
  end loop;
  if not public.talent_visibility_valid(new.visibility) then
    raise exception 'visibilite';
  end if;
  new.contact_email := lower(btrim(new.contact_email));
  new.contact_url := btrim(new.contact_url);
  if new.contact_email <> '' and new.contact_email !~ '^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$' then
    raise exception 'contact';
  end if;
  if new.contact_url <> '' and new.contact_url !~ '^https://[a-z0-9.-]+\.[a-z]{2,}(/[^\s]*)?$' then
    raise exception 'contact';
  end if;
  -- Un contact hors de TY Space n'est possible que pour un membre majeur.
  if new.contact_email <> '' or new.contact_url <> '' then
    select age_band into owner_age from public.profiles where id = new.user_id;
    if coalesce(owner_age, 'unknown') not in ('18-22', '23+') then
      raise exception 'age';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists talent_showcase_guard on public.talent_showcase;
create trigger talent_showcase_guard before insert or update on public.talent_showcase
for each row execute function public.guard_talent_showcase();

alter table public.talent_showcase enable row level security;
revoke all on public.talent_showcase from anon;
grant select, insert, update on public.talent_showcase to authenticated;

drop policy if exists "users read own showcase" on public.talent_showcase;
create policy "users read own showcase" on public.talent_showcase for select to authenticated using (user_id = auth.uid());
drop policy if exists "users insert own showcase" on public.talent_showcase;
create policy "users insert own showcase" on public.talent_showcase for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "users update own showcase" on public.talent_showcase;
create policy "users update own showcase" on public.talent_showcase for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 2. Visibilité d'une section pour la personne qui regarde.
--    public : tout le monde ; membres : membres connectés ; masque : l'auteur seulement.
create or replace function public.talent_section_visible(owner uuid, section text)
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  setting text;
begin
  if owner is null then
    return false;
  end if;
  if auth.uid() = owner then
    return true;
  end if;
  select visibility ->> section into setting from public.talent_showcase where user_id = owner;
  setting := coalesce(setting, case when section = 'contact' then 'membres' else 'public' end);
  if setting = 'public' then
    return true;
  end if;
  if setting = 'membres' then
    return auth.uid() is not null;
  end if;
  return false;
end;
$$;

-- Une réalisation jointe à une candidature reste visible pour le client concerné,
-- même si la section Réalisations est masquée sur la vitrine.
create or replace function public.portfolio_shared_with_viewer(item uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null and exists (
    select 1
    from public.application_works aw
    join public.applications a on a.id = aw.application_id
    join public.opportunities o on o.id = a.opportunity_id
    where aw.item_id = item and o.client_id = auth.uid() and a.status <> 'draft'
  );
$$;

-- 3. Informations de vitrine filtrées pour la personne qui regarde.
create or replace function public.talent_public_details(target uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  row public.talent_showcase;
  viewer_age text;
  result jsonb := '{}'::jsonb;
  mine boolean := auth.uid() = target;
begin
  if not mine and not exists (
    select 1 from public.talent_profiles
    where user_id = target and status = 'published' and show_public and not moderation_hold
  ) then
    return null;
  end if;
  if not mine and auth.uid() is not null and exists (
    select 1 from public.blocks
    where (blocker_id = auth.uid() and blocked_id = target) or (blocker_id = target and blocked_id = auth.uid())
  ) then
    return null;
  end if;
  select * into row from public.talent_showcase where user_id = target;
  if not found then
    return result;
  end if;
  if row.location <> '' and public.talent_section_visible(target, 'location') then
    result := result || jsonb_build_object('location', row.location);
  end if;
  if row.rate_cents is not null and public.talent_section_visible(target, 'rate') then
    result := result || jsonb_build_object('rate_cents', row.rate_cents, 'rate_currency', row.rate_currency, 'rate_unit', row.rate_unit);
  end if;
  if row.response_time <> '' then
    result := result || jsonb_build_object('response_time', row.response_time);
  end if;
  if row.experience_years is not null and public.talent_section_visible(target, 'experience') then
    result := result || jsonb_build_object('experience_years', row.experience_years);
  end if;
  if cardinality(row.links) > 0 and public.talent_section_visible(target, 'links') then
    result := result || jsonb_build_object('links', to_jsonb(row.links));
  end if;
  if (row.contact_email <> '' or row.contact_url <> '') and public.talent_section_visible(target, 'contact') then
    -- Les coordonnées hors de TY Space ne sont montrées qu'à des membres majeurs, sans blocage.
    select age_band into viewer_age from public.profiles where id = auth.uid();
    if mine or (coalesce(viewer_age, 'unknown') in ('18-22', '23+') and not public.minor_contact_blocked(auth.uid(), target)) then
      result := result || jsonb_build_object('contact_email', row.contact_email, 'contact_url', row.contact_url);
    end if;
  end if;
  return result;
end;
$$;

revoke all on function public.talent_public_details(uuid) from public;
grant execute on function public.talent_public_details(uuid) to anon, authenticated;

-- Même chose pour une liste de cartes (au plus 48 profils par appel).
create or replace function public.talent_public_details_many(targets uuid[])
returns table (user_id uuid, details jsonb)
language sql
stable
security definer
set search_path = public
as $$
  select target, public.talent_public_details(target)
  from (select distinct unnest(targets[1:48]) as target) as list
  where target is not null;
$$;

revoke all on function public.talent_public_details_many(uuid[]) from public;
grant execute on function public.talent_public_details_many(uuid[]) to anon, authenticated;

-- 4. Ce qu'un talent peut savoir d'un client avant de répondre : uniquement des totaux.
create or replace function public.talent_client_summary(client uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if auth.uid() is null or client is null then
    return null;
  end if;
  if exists (
    select 1 from public.blocks
    where (blocker_id = auth.uid() and blocked_id = client) or (blocker_id = client and blocked_id = auth.uid())
  ) then
    return null;
  end if;
  select jsonb_build_object(
    'member_since', p.created_at,
    'published', (select count(*) from public.opportunities o where o.client_id = client and o.published_at is not null and o.status not in ('removed', 'suspended')),
    'open', (select count(*) from public.opportunities o where o.client_id = client and o.status = 'published'),
    'projects', (select count(*) from public.talent_projects t where t.client_id = client),
    'done', (select count(*) from public.talent_projects t where t.client_id = client and t.status = 'done'),
    'cancelled', (select count(*) from public.talent_projects t where t.client_id = client and t.status = 'cancelled'),
    'reviews', (select count(*) from public.talent_reviews r where r.subject_id = client and r.status = 'published'),
    'rating', (select round(avg(r.rating)::numeric, 1) from public.talent_reviews r where r.subject_id = client and r.status = 'published')
  ) into result
  from public.profiles p
  where p.id = client;
  return result;
end;
$$;

revoke all on function public.talent_client_summary(uuid) from public;
grant execute on function public.talent_client_summary(uuid) to authenticated;

-- 5. Images des réalisations : ordre, texte alternatif, couverture = la première.
alter table public.portfolio_media
  add column if not exists sort_order integer not null default 0,
  add column if not exists alt_text text not null default '' check (char_length(alt_text) <= 120);

create index if not exists portfolio_media_order_idx on public.portfolio_media (item_id, sort_order, created_at);

drop policy if exists "users update own portfolio media" on public.portfolio_media;
create policy "users update own portfolio media" on public.portfolio_media for update to authenticated
using (exists (select 1 from public.portfolio_items item where item.id = portfolio_media.item_id and item.user_id = auth.uid()))
with check (exists (select 1 from public.portfolio_items item where item.id = portfolio_media.item_id and item.user_id = auth.uid()));

-- 6. Les politiques de lecture suivent maintenant la visibilité choisie.
drop policy if exists "talent skills readable" on public.talent_skills;
create policy "talent skills readable" on public.talent_skills for select to anon, authenticated using (
  exists (
    select 1 from public.talent_profiles tp
    where tp.user_id = talent_skills.user_id
      and (tp.user_id = auth.uid() or (tp.status = 'published' and tp.show_public and not tp.moderation_hold))
  )
  and public.talent_section_visible(talent_skills.user_id, 'skills')
);

drop policy if exists "portfolio items readable" on public.portfolio_items;
create policy "portfolio items readable" on public.portfolio_items for select to anon, authenticated using (
  user_id = auth.uid() or (
    status = 'published' and exists (
      select 1 from public.talent_profiles tp
      where tp.user_id = portfolio_items.user_id and tp.status = 'published' and tp.show_public and not tp.moderation_hold
    )
    and (public.talent_section_visible(portfolio_items.user_id, 'portfolio') or public.portfolio_shared_with_viewer(portfolio_items.id))
  )
);

drop policy if exists "portfolio skills readable" on public.portfolio_skills;
create policy "portfolio skills readable" on public.portfolio_skills for select to anon, authenticated using (
  exists (select 1 from public.portfolio_items item where item.id = portfolio_skills.item_id)
);

drop policy if exists "portfolio media readable" on public.portfolio_media;
create policy "portfolio media readable" on public.portfolio_media for select to anon, authenticated using (
  exists (select 1 from public.portfolio_items item where item.id = portfolio_media.item_id)
);

-- Les avis ne peuvent pas être masqués, seulement réservés aux membres connectés.
drop policy if exists "reviews readable" on public.talent_reviews;
create policy "reviews readable" on public.talent_reviews for select to anon, authenticated using (
  auth.uid() in (author_id, subject_id)
  or (status = 'published' and public.talent_section_visible(subject_id, 'reviews'))
);
