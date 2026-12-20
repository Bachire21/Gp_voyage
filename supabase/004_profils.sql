-- GP VOYAGE : profils personnalisables, paramètres, profil public
-- À exécuter dans Supabase > SQL Editor APRÈS 002 et 003. Peut être relancé sans risque.

-- ---------- Présentation personnelle (publique) ----------
alter table profiles add column if not exists bio text;
alter table profiles drop constraint if exists bio_length;
alter table profiles add constraint bio_length check (bio is null or char_length(bio) <= 300);

-- ---------- Paramètres (privés, dans profile_private : pas de nouvelle table) ----------
alter table profile_private
  add column if not exists notif_enabled boolean not null default true,
  add column if not exists notif_parcels boolean not null default true,
  add column if not exists notif_bookings boolean not null default true,
  add column if not exists show_location boolean not null default false,
  add column if not exists show_member_since boolean not null default true;

-- ---------- Droits d'écriture : l'utilisateur ne modifie que ce qui est prévu ----------
revoke insert, update on profile_private from authenticated;
grant insert (user_id, phone) on profile_private to authenticated;
grant update (phone, first_name, last_name, country, city,
              notif_enabled, notif_parcels, notif_bookings, show_location, show_member_since)
  on profile_private to authenticated;
revoke update on profiles from authenticated;
grant update (full_name, avatar_path, avatar_url, bio) on profiles to authenticated;

-- ---------- Contrôles côté serveur sur les données personnelles ----------
create or replace function validate_profile_private() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_type account_type;
  v_ver verification_status;
begin
  if new.phone is not null then
    new.phone := regexp_replace(new.phone, '[\s.\-]', '', 'g');
    if new.phone !~ '^\+(212|221)[0-9]{9}$' then raise exception 'Numéro de téléphone invalide'; end if;
  end if;
  if new.first_name is not null and (char_length(btrim(new.first_name)) not between 1 and 60) then
    raise exception 'Prénom invalide';
  end if;
  if new.last_name is not null and (char_length(btrim(new.last_name)) not between 1 and 60) then
    raise exception 'Nom invalide';
  end if;
  if new.country is not null and new.country not in ('Maroc', 'Sénégal') then raise exception 'Pays invalide'; end if;
  if new.city is not null and (char_length(btrim(new.city)) not between 2 and 80) then
    raise exception 'Ville invalide';
  end if;
  -- Nom légal d'un GP vérifié : modifiable seulement après une nouvelle vérification par l'administration
  if tg_op = 'UPDATE'
     and (new.first_name is distinct from old.first_name or new.last_name is distinct from old.last_name)
     and auth.uid() is not null then
    select account_type, verification into v_type, v_ver from profiles where id = new.user_id;
    if v_type = 'gp' and v_ver = 'approved' then
      raise exception 'Votre nom est vérifié : contactez l''administration pour le modifier';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists profile_private_validate on profile_private;
create trigger profile_private_validate before insert or update on profile_private
  for each row execute function validate_profile_private();

-- Le nom affiché suit le prénom et le nom
create or replace function sync_full_name() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.first_name is not null and new.last_name is not null
     and (tg_op = 'INSERT' or new.first_name is distinct from old.first_name or new.last_name is distinct from old.last_name) then
    update profiles set full_name = btrim(new.first_name) || ' ' || btrim(new.last_name) where id = new.user_id;
  end if;
  return new;
end;
$$;
drop trigger if exists profile_private_sync_name on profile_private;
create trigger profile_private_sync_name after update on profile_private
  for each row execute function sync_full_name();

-- ---------- Profil public : seules les informations autorisées par la personne sortent ----------
create or replace function public_profile(p_id uuid)
returns table (
  id uuid, full_name text, avatar_path text, avatar_url text, bio text, member_since timestamptz,
  city text, country text, rating_avg numeric, reviews_count integer,
  account_type account_type, verification verification_status
)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.avatar_path, p.avatar_url, p.bio,
         case when coalesce(pp.show_member_since, true) then p.created_at end,
         case when coalesce(pp.show_location, false) then pp.city end,
         case when coalesce(pp.show_location, false) then pp.country end,
         p.rating_avg, p.deliveries_count, p.account_type, p.verification
  from profiles p
  left join profile_private pp on pp.user_id = p.id
  where p.id = p_id;
$$;
revoke execute on function public_profile(uuid) from public;
grant execute on function public_profile(uuid) to anon, authenticated;
