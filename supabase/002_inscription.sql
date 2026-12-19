-- GP VOYAGE : inscription Client / Travailleur GP
-- À exécuter dans Supabase > SQL Editor APRÈS schema.sql. Peut être relancé sans risque.
--
-- Avant : Supabase > Storage > New bucket
--   nom : avatars   |   Public bucket : OUI   |   taille max : 2 MB   |   types : image/jpeg, image/png, image/webp

-- ---------- Colonnes ----------
do $$ begin
  create type account_type as enum ('client', 'gp');
exception when duplicate_object then null; end $$;

alter table profiles add column if not exists account_type account_type not null default 'client';
alter table profiles add column if not exists avatar_path text;

-- Un chemin de photo ne peut désigner que le dossier de son propriétaire
alter table profiles drop constraint if exists avatar_in_own_folder;
alter table profiles add constraint avatar_in_own_folder
  check (avatar_path is null or avatar_path like id::text || '/%');

-- Données personnelles : privées (visibles seulement par leur propriétaire)
alter table profile_private
  add column if not exists first_name text,
  add column if not exists last_name text,
  add column if not exists country text,
  add column if not exists city text,
  add column if not exists terms_accepted_at timestamptz,
  add column if not exists privacy_accepted_at timestamptz;

-- L'utilisateur peut modifier son nom et sa photo, jamais son rôle, son type de compte ni sa vérification
revoke update on profiles from authenticated;
grant update (full_name, avatar_path) on profiles to authenticated;

-- ---------- Création du profil à l'inscription (contrôles côté serveur) ----------
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_first text;
  v_last text;
  v_phone text;
  v_country text;
  v_city text;
  v_type account_type := 'client';
begin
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
  -- Seuls « client » et « gp » existent ; le rôle administrateur n'est JAMAIS lu depuis l'inscription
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

-- ---------- Photos de profil ----------
-- Bucket public en lecture (l'adresse d'une photo suffit pour l'afficher), écriture limitée au dossier de l'utilisateur.
drop policy if exists avatars_insert_own on storage.objects;
drop policy if exists avatars_select_own on storage.objects;
drop policy if exists avatars_delete_own on storage.objects;
create policy avatars_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_select_own on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
