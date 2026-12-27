-- GP VOYAGE – 019 : adresses géolocalisées (facultatives) et numéro du correspondant pour appeler.
-- À coller dans Supabase > SQL Editor (traduction du navigateur désactivée), après 017. Relançable sans risque.

alter table request_contacts add column if not exists pickup_lat numeric(9,6) check (pickup_lat between -90 and 90);
alter table request_contacts add column if not exists pickup_lng numeric(9,6) check (pickup_lng between -180 and 180);
alter table request_contacts add column if not exists delivery_lat numeric(9,6) check (delivery_lat between -90 and 90);
alter table request_contacts add column if not exists delivery_lng numeric(9,6) check (delivery_lng between -180 and 180);

-- Lit une coordonnée facultative du JSON ; refuse une valeur hors limites ; les deux (lat, lng) vont ensemble.
create or replace function _coord(p jsonb, k text, lo numeric, hi numeric) returns numeric
language plpgsql immutable as $$
declare v numeric;
begin
  if p ->> k is null or trim(p ->> k) = '' then return null; end if;
  begin v := (p ->> k)::numeric; exception when others then raise exception 'Position invalide'; end;
  if v < lo or v > hi then raise exception 'Position invalide'; end if;
  return round(v, 6);
end $$;

create or replace function complete_request_details(p_request uuid, p_contact jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
  v_plat numeric := _coord(p_contact, 'pickup_lat', -90, 90);
  v_plng numeric := _coord(p_contact, 'pickup_lng', -180, 180);
  v_dlat numeric := _coord(p_contact, 'delivery_lat', -90, 90);
  v_dlng numeric := _coord(p_contact, 'delivery_lng', -180, 180);
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from shipment_requests where id = p_request for update;
  if not found or r.sender_id <> auth.uid() then raise exception 'Non autorisé'; end if;
  if r.status not in ('accepted', 'paid') then raise exception 'Les informations de livraison se renseignent une fois la demande acceptée et avant la prise en charge'; end if;
  perform check_contact(p_contact);
  if length(trim(coalesce(p_contact ->> 'pickup_city', ''))) not between 2 and 60 then raise exception 'Indiquez la ville de récupération'; end if;
  if length(trim(coalesce(p_contact ->> 'delivery_city', ''))) not between 2 and 60 then raise exception 'Indiquez la ville de livraison'; end if;
  if (v_plat is null) <> (v_plng is null) or (v_dlat is null) <> (v_dlng is null) then raise exception 'Position invalide'; end if;
  insert into request_contacts (request_id, pickup_address, delivery_address, recipient_first_name,
                                recipient_last_name, recipient_phone, recipient_note, handover_mode, pickup_city, delivery_city,
                                pickup_lat, pickup_lng, delivery_lat, delivery_lng)
  values (p_request, trim(p_contact ->> 'pickup_address'), trim(p_contact ->> 'delivery_address'),
          trim(p_contact ->> 'recipient_first_name'), trim(p_contact ->> 'recipient_last_name'),
          trim(p_contact ->> 'recipient_phone'), nullif(trim(p_contact ->> 'recipient_note'), ''),
          nullif(trim(p_contact ->> 'handover_mode'), ''),
          trim(p_contact ->> 'pickup_city'), trim(p_contact ->> 'delivery_city'),
          v_plat, v_plng, v_dlat, v_dlng)
  on conflict (request_id) do update set
    pickup_address = excluded.pickup_address, delivery_address = excluded.delivery_address,
    recipient_first_name = excluded.recipient_first_name, recipient_last_name = excluded.recipient_last_name,
    recipient_phone = excluded.recipient_phone, recipient_note = excluded.recipient_note,
    handover_mode = excluded.handover_mode, pickup_city = excluded.pickup_city, delivery_city = excluded.delivery_city,
    pickup_lat = excluded.pickup_lat, pickup_lng = excluded.pickup_lng,
    delivery_lat = excluded.delivery_lat, delivery_lng = excluded.delivery_lng;
  select * into t from trips where id = r.trip_id;
  if t.traveler_id is not null then
    perform notify(t.traveler_id, p_request, 'details_completed', 'parcels', 'Informations de livraison renseignées', request_summary(p_request));
  end if;
end;
$$;
revoke execute on function complete_request_details(uuid, jsonb) from public, anon;
grant execute on function complete_request_details(uuid, jsonb) to authenticated;

-- Numéro de l'autre partie, pour l'appeler : participants seulement, une fois la demande acceptée.
create or replace function counterpart_phone(p_request uuid) returns text
language plpgsql stable security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
  v_other uuid;
  v_phone text;
begin
  if auth.uid() is null then return null; end if;
  select * into r from shipment_requests where id = p_request;
  if not found then return null; end if;
  select * into t from trips where id = r.trip_id;
  if auth.uid() = r.sender_id then v_other := t.traveler_id;
  elsif auth.uid() = t.traveler_id then v_other := r.sender_id;
  else return null; end if;
  if r.status::text not in ('accepted','paid','handed_over','picked_up','in_transit','arrived','delivered') then return null; end if;
  select phone into v_phone from profile_private where user_id = v_other;
  return v_phone;
end $$;
revoke execute on function counterpart_phone(uuid) from public, anon;
grant execute on function counterpart_phone(uuid) to authenticated;
