-- GP VOYAGE : connexion / inscription Client avec Google
-- À exécuter dans Supabase > SQL Editor APRÈS 002_inscription.sql. Peut être relancé sans risque.

-- Photo Google : adresse externe, posée uniquement par le serveur à la création du compte,
-- et que l'utilisateur peut seulement retirer ou remplacer (la contrainte n'accepte que des adresses Google).
alter table profiles add column if not exists avatar_url text;
alter table profiles drop constraint if exists avatar_url_google_only;
alter table profiles add constraint avatar_url_google_only
  check (avatar_url is null or avatar_url ~ '^https://[a-z0-9-]+\.googleusercontent\.com/');

revoke update on profiles from authenticated;
grant update (full_name, avatar_path, avatar_url) on profiles to authenticated;

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_first text;
  v_last text;
  v_phone text;
  v_country text;
  v_city text;
  v_full text;
  v_pic text;
  v_type account_type := 'client';
begin
  -- Compte créé avec Google. « provider » vient de raw_app_meta_data, écrit par Supabase Auth
  -- et impossible à falsifier par un visiteur. Toujours rôle utilisateur et compte Client.
  if (new.raw_app_meta_data ->> 'provider') = 'google' then
    v_first := left(btrim(coalesce(m ->> 'given_name', '')), 60);
    v_last := left(btrim(coalesce(m ->> 'family_name', '')), 60);
    v_full := left(btrim(coalesce(nullif(m ->> 'full_name', ''), nullif(m ->> 'name', ''),
                                  split_part(new.email, '@', 1))), 120);
    v_pic := coalesce(m ->> 'picture', m ->> 'avatar_url');
    if v_pic is null or v_pic !~ '^https://[a-z0-9-]+\.googleusercontent\.com/' then v_pic := null; end if;
    insert into profiles (id, full_name, account_type, avatar_url)
    values (new.id, v_full, 'client', v_pic);
    insert into profile_private (user_id, first_name, last_name, terms_accepted_at, privacy_accepted_at)
    values (new.id, nullif(v_first, ''), nullif(v_last, ''), now(), now());
    return new;
  end if;

  -- Compte créé sans formulaire (tableau de bord Supabase) : profil minimal
  if not (m ? 'first_name') then
    insert into profiles (id, full_name)
    values (new.id, coalesce(nullif(m ->> 'full_name', ''), split_part(new.email, '@', 1)));
    return new;
  end if;

  v_first := btrim(coalesce(m ->> 'first_name', ''));
  v_last := btrim(coalesce(m ->> 'last_name', ''));
  v_phone := regexp_replace(coalesce(m ->> 'phone', ''), '[\s.\-]', '', 'g');
  v_country := coalesce(m ->> 'country', '');
  v_city := btrim(coalesce(m ->> 'city', ''));

  if length(v_first) not between 1 and 60 or length(v_last) not between 1 and 60 then
    raise exception 'Nom ou prénom invalide';
  end if;
  if v_phone !~ '^\+(212|221)[0-9]{9}$' then raise exception 'Numéro de téléphone invalide'; end if;
  if v_country not in ('Maroc', 'Sénégal') then raise exception 'Pays invalide'; end if;
  if length(v_city) not between 2 and 80 then raise exception 'Ville invalide'; end if;
  if coalesce(m ->> 'terms', '') <> 'true' or coalesce(m ->> 'privacy', '') <> 'true' then
    raise exception 'Les conditions doivent être acceptées';
  end if;
  if (m ->> 'account_type') = 'gp' then v_type := 'gp';
  elsif coalesce(m ->> 'account_type', 'client') <> 'client' then raise exception 'Type de compte invalide';
  end if;

  insert into profiles (id, full_name, account_type)
  values (new.id, v_first || ' ' || v_last, v_type);
  insert into profile_private (user_id, phone, first_name, last_name, country, city, terms_accepted_at, privacy_accepted_at)
  values (new.id, v_phone, v_first, v_last, v_country, v_city, now(), now());
  return new;
end;
$$;
