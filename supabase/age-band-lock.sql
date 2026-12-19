-- Verrouille la tranche d'âge déclarée. À appliquer après network.sql.
--
-- Avant : un membre pouvait changer age_band à tout moment depuis son profil ou
-- directement par l'API, et contourner ainsi les règles qui séparent les 12-17 ans
-- des 23 ans et plus (réseau et Talents).
--
-- Après : un membre connecté peut choisir sa tranche une seule fois, tant qu'elle
-- vaut 'unknown' (comptes Google, anciens comptes). Ensuite, seule l'administration
-- (connexion serveur, sans auth.uid()) peut la modifier.
--
-- La déclaration à l'inscription reste déclarative : ce verrou empêche de changer
-- de tranche après coup, il ne vérifie pas l'âge réel.
--
-- Additive et rejouable. Retour arrière : réappliquer la fonction de network.sql.

create or replace function public.protect_profile()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    if tg_op = 'INSERT' then
      new.is_admin := false;
      new.suspended_at := null;
      new.age_band := 'unknown';
    else
      new.is_admin := old.is_admin;
      new.suspended_at := old.suspended_at;
      new.created_at := old.created_at;
      if old.age_band <> 'unknown' or new.age_band is null then
        new.age_band := old.age_band;
      end if;
    end if;
  end if;
  return new;
end;
$$;
