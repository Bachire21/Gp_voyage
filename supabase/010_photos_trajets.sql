-- GP VOYAGE · 010 : photos des annonces de trajet (publiques, jusqu'à 4 par annonce)
-- Peut être exécuté plusieurs fois sans danger.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trip-photos', 'trip-photos', true, 2097152, array['image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg'];

create table if not exists trip_photos (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips (id) on delete cascade,
  path text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists trip_photos_trip_idx on trip_photos (trip_id);
alter table trip_photos enable row level security;

-- Les photos d'une annonce sont publiques ; l'ajout passe uniquement par attach_trip_photo()
drop policy if exists trip_photos_read on trip_photos;
create policy trip_photos_read on trip_photos for select to anon, authenticated using (true);

-- Envoi dans le stockage : uniquement dans son propre dossier
drop policy if exists trip_photos_upload on storage.objects;
create policy trip_photos_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'trip-photos' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function attach_trip_photo(p_trip uuid, p_path text) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Connexion requise'; end if;
  if not exists (select 1 from trips where id = p_trip and traveler_id = v_uid and status = 'open') then
    raise exception 'Annonce introuvable';
  end if;
  if p_path !~ ('^' || v_uid::text || '/[a-z0-9-]{1,40}\.jpg$') then raise exception 'Chemin de photo invalide'; end if;
  if (select count(*) from trip_photos where trip_id = p_trip) >= 4 then raise exception '4 photos maximum'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'trip-photos' and name = p_path) then
    raise exception 'Photo introuvable : réessayez l''envoi';
  end if;
  insert into trip_photos (trip_id, path) values (p_trip, p_path) on conflict (path) do nothing;
end;
$$;
revoke execute on function attach_trip_photo(uuid, text) from public, anon;
grant execute on function attach_trip_photo(uuid, text) to authenticated;
