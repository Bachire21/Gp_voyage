-- 015 : espace Client — mode de remise du colis au voyageur.
-- À coller dans Supabase > SQL Editor (traduction du navigateur désactivée). Peut être relancé sans risque.
-- Ajoute le choix « comment remettre le colis au GP » (le GP vient le chercher / point de rendez-vous / aéroport),
-- obligatoire et vérifié côté serveur pour les deux modes de demande.

alter table request_contacts add column if not exists handover_mode text;
alter table request_contacts drop constraint if exists request_contacts_handover_mode_check;
alter table request_contacts add constraint request_contacts_handover_mode_check
  check (handover_mode is null or handover_mode in ('gp_collects', 'meeting_point', 'airport'));

create or replace function check_parcel(p_weight numeric, p_description text, p_declared numeric, p_details jsonb, p_contact jsonb, p_max_date date)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_type text := nullif(trim(p_details ->> 'parcel_type'), '');
  v_qty int;
  v_dim text := nullif(trim(p_details ->> 'dimensions'), '');
  v_ins text := nullif(trim(p_details ->> 'instructions'), '');
  v_date date;
  v_phone text := trim(coalesce(p_contact ->> 'recipient_phone', ''));
  v_note text := nullif(trim(p_contact ->> 'recipient_note'), '');
  v_handover text := trim(coalesce(p_contact ->> 'handover_mode', ''));
begin
  if p_weight is null or p_weight <= 0 or p_weight > 50 then raise exception 'Poids invalide (50 kg maximum)'; end if;
  if p_declared is null or p_declared < 0 or p_declared > 150 then raise exception 'Valeur déclarée maximale : 150 EUR'; end if;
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
  if v_date is not null and (v_date < current_date or (p_max_date is not null and v_date > p_max_date)) then
    raise exception 'La date souhaitée doit être comprise entre aujourd''hui et la date du vol';
  end if;
  if length(trim(coalesce(p_contact ->> 'pickup_address', ''))) not between 3 and 200 then raise exception 'Adresse de récupération invalide'; end if;
  if length(trim(coalesce(p_contact ->> 'delivery_address', ''))) not between 3 and 200 then raise exception 'Adresse de livraison invalide'; end if;
  if length(trim(coalesce(p_contact ->> 'recipient_first_name', ''))) not between 1 and 60
     or length(trim(coalesce(p_contact ->> 'recipient_last_name', ''))) not between 1 and 60 then
    raise exception 'Nom et prénom du destinataire obligatoires';
  end if;
  if v_phone !~ '^\+(212|221)[0-9]{9}$' then raise exception 'Téléphone du destinataire invalide'; end if;
  if v_handover not in ('gp_collects', 'meeting_point', 'airport') then raise exception 'Choisissez comment remettre le colis au voyageur'; end if;
  if v_note is not null and length(v_note) > 200 then raise exception 'Information complémentaire trop longue'; end if;
end;
$$;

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
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into t from trips where id = p_trip and status = 'open';
  if not found then raise exception 'Trajet indisponible'; end if;
  if t.traveler_id = auth.uid() then raise exception 'Vous ne pouvez pas envoyer un colis sur votre propre trajet'; end if;
  if p_weight <= 0 or p_weight > t.kg_left then raise exception 'Poids supérieur aux kilos disponibles'; end if;
  perform check_parcel(p_weight, p_description, p_declared, p_details, p_contact, t.flight_date);
  v_price := round(p_weight * t.price_per_kg, 2);
  v_fee := round(v_price * 0.10, 2);
  insert into shipment_requests (trip_id, sender_id, weight_kg, description, declared_value_eur,
                                 transport_price, service_fee, currency, from_city, to_city, mode,
                                 parcel_type, quantity, dimensions, instructions, desired_date)
  values (p_trip, auth.uid(), p_weight, trim(p_description), p_declared, v_price, v_fee, t.currency, t.from_city, t.to_city, 'direct',
          trim(p_details ->> 'parcel_type'), coalesce((p_details ->> 'quantity')::int, 1),
          nullif(trim(p_details ->> 'dimensions'), ''), nullif(trim(p_details ->> 'instructions'), ''),
          nullif(p_details ->> 'desired_date', '')::date)
  returning id into v_id;
  insert into request_contacts (request_id, pickup_address, delivery_address, recipient_first_name,
                                recipient_last_name, recipient_phone, recipient_note, handover_mode)
  values (v_id, trim(p_contact ->> 'pickup_address'), trim(p_contact ->> 'delivery_address'),
          trim(p_contact ->> 'recipient_first_name'), trim(p_contact ->> 'recipient_last_name'),
          trim(p_contact ->> 'recipient_phone'), nullif(trim(p_contact ->> 'recipient_note'), ''),
          trim(p_contact ->> 'handover_mode'));
  insert into delivery_codes (request_id, code)
  values (v_id, lpad((abs(('x' || substr(md5(gen_random_uuid()::text), 1, 7))::bit(28)::int) % 1000000)::text, 6, '0'));
  perform log_status(v_id, null, 'pending', 'Demande créée');
  perform notify(t.traveler_id, v_id, 'new_request', 'parcels', 'Nouvelle demande à traiter', request_summary(v_id));
  return v_id;
end;
$$;

create or replace function create_open_request(
  p_from text, p_to text, p_weight numeric, p_description text, p_declared numeric,
  p_details jsonb default '{}'::jsonb, p_contact jsonb default '{}'::jsonb
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  r record;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if p_from not in ('Dakar', 'Casablanca') or p_to not in ('Dakar', 'Casablanca') or p_from = p_to then
    raise exception 'Trajet invalide';
  end if;
  perform check_parcel(p_weight, p_description, p_declared, p_details, p_contact, null);
  insert into shipment_requests (trip_id, sender_id, weight_kg, description, declared_value_eur,
                                 from_city, to_city, mode, status,
                                 parcel_type, quantity, dimensions, instructions, desired_date)
  values (null, auth.uid(), p_weight, trim(p_description), p_declared, p_from, p_to, 'open', 'awaiting_gp',
          trim(p_details ->> 'parcel_type'), coalesce((p_details ->> 'quantity')::int, 1),
          nullif(trim(p_details ->> 'dimensions'), ''), nullif(trim(p_details ->> 'instructions'), ''),
          nullif(p_details ->> 'desired_date', '')::date)
  returning id into v_id;
  insert into request_contacts (request_id, pickup_address, delivery_address, recipient_first_name,
                                recipient_last_name, recipient_phone, recipient_note, handover_mode)
  values (v_id, trim(p_contact ->> 'pickup_address'), trim(p_contact ->> 'delivery_address'),
          trim(p_contact ->> 'recipient_first_name'), trim(p_contact ->> 'recipient_last_name'),
          trim(p_contact ->> 'recipient_phone'), nullif(trim(p_contact ->> 'recipient_note'), ''),
          trim(p_contact ->> 'handover_mode'));
  insert into delivery_codes (request_id, code)
  values (v_id, lpad((abs(('x' || substr(md5(gen_random_uuid()::text), 1, 7))::bit(28)::int) % 1000000)::text, 6, '0'));
  perform log_status(v_id, null, 'awaiting_gp', 'Demande publiée');
  -- Notification réelle des GP validés dont un trajet est compatible
  for r in
    select distinct t.traveler_id from trips t
    join profiles p on p.id = t.traveler_id and p.verification = 'approved'
    where t.status = 'open' and t.from_city = p_from and t.to_city = p_to
      and t.flight_date >= current_date and t.kg_left >= p_weight
      and (nullif(p_details ->> 'desired_date', '') is null or (p_details ->> 'desired_date')::date <= t.flight_date)
      and t.traveler_id <> auth.uid()
  loop
    perform notify(r.traveler_id, v_id, 'open_request', 'parcels', 'Nouvelle demande compatible', request_summary(v_id));
  end loop;
  return v_id;
end;
$$;

revoke execute on function check_parcel(numeric, text, numeric, jsonb, jsonb, date) from public, anon, authenticated;
revoke execute on function create_request(uuid, numeric, text, numeric, jsonb, jsonb) from public, anon;
revoke execute on function create_open_request(text, text, numeric, text, numeric, jsonb, jsonb) from public, anon;
grant execute on function create_request(uuid, numeric, text, numeric, jsonb, jsonb) to authenticated;
grant execute on function create_open_request(text, text, numeric, text, numeric, jsonb, jsonb) to authenticated;
