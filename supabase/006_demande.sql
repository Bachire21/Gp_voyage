-- GP VOYAGE – 006 : demande de colis complète (type, quantité, adresses, date souhaitée, destinataire, photos).
-- À exécuter APRÈS 005_transport.sql. Peut être relancé sans danger.

-- ---------- Informations générales du colis (lisibles par l'expéditeur et le GP concerné) ----------
alter table shipment_requests add column if not exists parcel_type text;
alter table shipment_requests add column if not exists quantity int not null default 1;
alter table shipment_requests add column if not exists dimensions text;
alter table shipment_requests add column if not exists instructions text;
alter table shipment_requests add column if not exists desired_date date;

-- ---------- Coordonnées sensibles : adresses + destinataire (protégées) ----------
create table if not exists request_contacts (
  request_id uuid primary key references shipment_requests (id) on delete cascade,
  pickup_address text not null,
  delivery_address text not null,
  recipient_first_name text not null,
  recipient_last_name text not null,
  recipient_phone text not null,
  recipient_note text
);
alter table request_contacts enable row level security;
revoke insert, update, delete on request_contacts from anon, authenticated;

-- L'expéditeur voit toujours ses données ; le GP seulement après acceptation et tant que le colis est en cours.
create or replace function can_read_contacts(p_request uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from shipment_requests r join trips t on t.id = r.trip_id
    where r.id = p_request and (
      r.sender_id = auth.uid()
      or (t.traveler_id = auth.uid() and r.status in ('accepted','paid','picked_up','handed_over','in_transit','arrived','disputed'))
    )
  ) or is_admin();
$$;
drop policy if exists contacts_read on request_contacts;
create policy contacts_read on request_contacts for select to authenticated using (can_read_contacts(request_id));

-- ---------- Photos du colis (bucket privé) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('parcel-photos', 'parcel-photos', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;

create table if not exists request_photos (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references shipment_requests (id) on delete cascade,
  path text not null unique,
  created_at timestamptz not null default now()
);
alter table request_photos enable row level security;
revoke insert, update, delete on request_photos from anon, authenticated;
drop policy if exists photos_read on request_photos;
create policy photos_read on request_photos for select to authenticated
  using (is_request_participant(request_id) or is_admin());

create or replace function is_request_sender(p_request uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from shipment_requests where id = p_request and sender_id = auth.uid());
$$;

drop policy if exists parcel_photos_insert on storage.objects;
drop policy if exists parcel_photos_read on storage.objects;
create policy parcel_photos_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'parcel-photos'
    and (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and is_request_sender(((storage.foldername(name))[1])::uuid)
  );
create policy parcel_photos_read on storage.objects for select to authenticated
  using (
    bucket_id = 'parcel-photos'
    and (storage.foldername(name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and (is_request_participant(((storage.foldername(name))[1])::uuid) or is_admin())
  );

-- L'expéditeur rattache une photo envoyée (3 maximum, tant que la demande est en attente)
create or replace function attach_photo(p_request uuid, p_path text) returns void
language plpgsql security definer set search_path = public as $$
declare r shipment_requests%rowtype;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from shipment_requests where id = p_request;
  if not found or r.sender_id <> auth.uid() then raise exception 'Non autorisé'; end if;
  if r.status <> 'pending' then raise exception 'Les photos ne peuvent plus être ajoutées'; end if;
  if p_path !~ ('^' || p_request::text || '/[a-z0-9-]{1,40}\.jpg$') then raise exception 'Chemin de photo invalide'; end if;
  if (select count(*) from request_photos where request_id = p_request) >= 3 then raise exception '3 photos maximum'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'parcel-photos' and name = p_path) then
    raise exception 'Photo introuvable : réessayez l''envoi';
  end if;
  insert into request_photos (request_id, path) values (p_request, p_path) on conflict (path) do nothing;
end;
$$;
revoke execute on function attach_photo(uuid, text) from public, anon;
grant execute on function attach_photo(uuid, text) to authenticated;

-- ---------- Création de la demande : toutes les validations côté serveur ----------
drop function if exists create_request(uuid, numeric, text, numeric);
create or replace function create_request(
  p_trip uuid, p_weight numeric, p_description text, p_declared numeric,
  p_details jsonb default '{}'::jsonb, p_contact jsonb default '{}'::jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  t trips%rowtype;
  v_price numeric;
  v_fee numeric;
  v_id uuid;
  v_type text := nullif(trim(p_details ->> 'parcel_type'), '');
  v_qty int;
  v_dim text := nullif(trim(p_details ->> 'dimensions'), '');
  v_ins text := nullif(trim(p_details ->> 'instructions'), '');
  v_date date;
  v_pickup text := trim(coalesce(p_contact ->> 'pickup_address', ''));
  v_deliv text := trim(coalesce(p_contact ->> 'delivery_address', ''));
  v_first text := trim(coalesce(p_contact ->> 'recipient_first_name', ''));
  v_last text := trim(coalesce(p_contact ->> 'recipient_last_name', ''));
  v_phone text := trim(coalesce(p_contact ->> 'recipient_phone', ''));
  v_note text := nullif(trim(p_contact ->> 'recipient_note'), '');
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into t from trips where id = p_trip and status = 'open';
  if not found then raise exception 'Trajet indisponible'; end if;
  if t.traveler_id = auth.uid() then raise exception 'Vous ne pouvez pas envoyer un colis sur votre propre trajet'; end if;
  if p_weight <= 0 or p_weight > t.kg_left then raise exception 'Poids supérieur aux kilos disponibles'; end if;
  if p_declared < 0 or p_declared > 150 then raise exception 'Valeur déclarée maximale : 150 EUR'; end if;
  if p_description is null or length(trim(p_description)) < 3 or length(p_description) > 500 then
    raise exception 'Décrivez le contenu du colis (3 à 500 caractères)';
  end if;
  if v_type is null or v_type not in ('vetements','alimentaire','electronique','cosmetique','documents','autre') then
    raise exception 'Type de colis invalide';
  end if;
  begin v_qty := coalesce((p_details ->> 'quantity')::int, 1); exception when others then raise exception 'Quantité invalide'; end;
  if v_qty < 1 or v_qty > 100 then raise exception 'Quantité invalide (1 à 100)'; end if;
  if v_dim is not null and length(v_dim) > 60 then raise exception 'Dimensions trop longues'; end if;
  if v_ins is not null and length(v_ins) > 300 then raise exception 'Instructions trop longues (300 caractères maximum)'; end if;
  begin v_date := nullif(p_details ->> 'desired_date', '')::date; exception when others then raise exception 'Date souhaitée invalide'; end;
  if v_date is not null and (v_date < current_date or v_date > t.flight_date) then
    raise exception 'La date souhaitée doit être comprise entre aujourd''hui et la date du vol';
  end if;
  if length(v_pickup) < 3 or length(v_pickup) > 200 then raise exception 'Adresse de récupération invalide'; end if;
  if length(v_deliv) < 3 or length(v_deliv) > 200 then raise exception 'Adresse de livraison invalide'; end if;
  if length(v_first) < 1 or length(v_first) > 60 or length(v_last) < 1 or length(v_last) > 60 then
    raise exception 'Nom et prénom du destinataire obligatoires';
  end if;
  if v_phone !~ '^\+(212|221)[0-9]{9}$' then raise exception 'Téléphone du destinataire invalide'; end if;
  if v_note is not null and length(v_note) > 200 then raise exception 'Information complémentaire trop longue'; end if;

  v_price := round(p_weight * t.price_per_kg, 2);
  v_fee := round(v_price * 0.10, 2);
  insert into shipment_requests (trip_id, sender_id, weight_kg, description, declared_value_eur,
                                 transport_price, service_fee, currency,
                                 parcel_type, quantity, dimensions, instructions, desired_date)
  values (p_trip, auth.uid(), p_weight, trim(p_description), p_declared, v_price, v_fee, t.currency,
          v_type, v_qty, v_dim, v_ins, v_date)
  returning id into v_id;
  insert into request_contacts (request_id, pickup_address, delivery_address, recipient_first_name,
                                recipient_last_name, recipient_phone, recipient_note)
  values (v_id, v_pickup, v_deliv, v_first, v_last, v_phone, v_note);
  insert into delivery_codes (request_id, code)
  values (v_id, lpad((abs(('x' || substr(md5(gen_random_uuid()::text), 1, 7))::bit(28)::int) % 1000000)::text, 6, '0'));
  perform log_status(v_id, null, 'pending', 'Demande créée');
  perform notify(t.traveler_id, v_id, 'new_request', 'parcels', 'Nouvelle demande à traiter', request_summary(v_id));
  return v_id;
end;
$$;
revoke execute on function create_request(uuid, numeric, text, numeric, jsonb, jsonb) from public, anon;
grant execute on function create_request(uuid, numeric, text, numeric, jsonb, jsonb) to authenticated;
