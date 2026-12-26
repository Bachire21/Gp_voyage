-- 016 : parcours en deux temps + accord de remise + délai de réponse du GP.
-- À coller dans Supabase > SQL Editor (traduction du navigateur désactivée), après 015. Relançable sans risque.
--  1. La demande de colis devient courte (type, poids, contenu, valeur) : le destinataire et les adresses se
--     renseignent APRÈS l'acceptation du GP (complete_request_details), pour ne pas faire perdre de temps au client.
--  2. La remise du colis est convenue avec le GP : l'un propose (mode, lieu, moment), l'autre confirme
--     (propose_handover / confirm_handover). La proposition apparaît dans la discussion.
--  3. Une demande directe sans réponse du GP au bout de 48 h est annulée automatiquement et le client est prévenu
--     (expire_stale_requests, appelée par l'application : aucune tâche planifiée nécessaire).

alter table request_contacts alter column pickup_address drop not null;
alter table request_contacts alter column delivery_address drop not null;
alter table request_contacts alter column recipient_first_name drop not null;
alter table request_contacts alter column recipient_last_name drop not null;
alter table request_contacts alter column recipient_phone drop not null;

create or replace function check_contact(p_contact jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_phone text := trim(coalesce(p_contact ->> 'recipient_phone', ''));
  v_note text := nullif(trim(p_contact ->> 'recipient_note'), '');
  v_handover text := trim(coalesce(p_contact ->> 'handover_mode', ''));
begin
  if length(trim(coalesce(p_contact ->> 'pickup_address', ''))) not between 3 and 200 then raise exception 'Adresse de récupération invalide'; end if;
  if length(trim(coalesce(p_contact ->> 'delivery_address', ''))) not between 3 and 200 then raise exception 'Adresse de livraison invalide'; end if;
  if length(trim(coalesce(p_contact ->> 'recipient_first_name', ''))) not between 1 and 60
     or length(trim(coalesce(p_contact ->> 'recipient_last_name', ''))) not between 1 and 60 then
    raise exception 'Nom et prénom du destinataire obligatoires';
  end if;
  if v_phone !~ '^\+(212|221)[0-9]{9}$' then raise exception 'Téléphone du destinataire invalide'; end if;
  if v_handover <> '' and v_handover not in ('gp_collects', 'meeting_point', 'airport') then raise exception 'Mode de remise invalide'; end if;
  if v_note is not null and length(v_note) > 200 then raise exception 'Information complémentaire trop longue'; end if;
end;
$$;
revoke execute on function check_contact(jsonb) from public, anon, authenticated;

create or replace function check_parcel(p_weight numeric, p_description text, p_declared numeric, p_details jsonb, p_contact jsonb, p_max_date date)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_type text := nullif(trim(p_details ->> 'parcel_type'), '');
  v_qty int;
  v_dim text := nullif(trim(p_details ->> 'dimensions'), '');
  v_ins text := nullif(trim(p_details ->> 'instructions'), '');
  v_date date;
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
  if p_contact is not null and p_contact <> '{}'::jsonb then perform check_contact(p_contact); end if;
end;
$$;
revoke execute on function check_parcel(numeric, text, numeric, jsonb, jsonb, date) from public, anon, authenticated;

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
  if p_contact is not null and p_contact <> '{}'::jsonb then
  insert into request_contacts (request_id, pickup_address, delivery_address, recipient_first_name,
                                  recipient_last_name, recipient_phone, recipient_note, handover_mode)
    values (v_id, trim(p_contact ->> 'pickup_address'), trim(p_contact ->> 'delivery_address'),
            trim(p_contact ->> 'recipient_first_name'), trim(p_contact ->> 'recipient_last_name'),
            trim(p_contact ->> 'recipient_phone'), nullif(trim(p_contact ->> 'recipient_note'), ''),
            nullif(trim(p_contact ->> 'handover_mode'), ''));
  end if;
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
  if p_contact is not null and p_contact <> '{}'::jsonb then
  insert into request_contacts (request_id, pickup_address, delivery_address, recipient_first_name,
                                  recipient_last_name, recipient_phone, recipient_note, handover_mode)
    values (v_id, trim(p_contact ->> 'pickup_address'), trim(p_contact ->> 'delivery_address'),
            trim(p_contact ->> 'recipient_first_name'), trim(p_contact ->> 'recipient_last_name'),
            trim(p_contact ->> 'recipient_phone'), nullif(trim(p_contact ->> 'recipient_note'), ''),
            nullif(trim(p_contact ->> 'handover_mode'), ''));
  end if;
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

-- ---------- Compléter les informations de livraison après l'acceptation ----------
create or replace function complete_request_details(p_request uuid, p_contact jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from shipment_requests where id = p_request for update;
  if not found or r.sender_id <> auth.uid() then raise exception 'Non autorisé'; end if;
  if r.status not in ('accepted', 'paid') then raise exception 'Les informations de livraison se renseignent une fois la demande acceptée et avant la prise en charge'; end if;
  perform check_contact(p_contact);
  insert into request_contacts (request_id, pickup_address, delivery_address, recipient_first_name,
                                recipient_last_name, recipient_phone, recipient_note, handover_mode)
  values (p_request, trim(p_contact ->> 'pickup_address'), trim(p_contact ->> 'delivery_address'),
          trim(p_contact ->> 'recipient_first_name'), trim(p_contact ->> 'recipient_last_name'),
          trim(p_contact ->> 'recipient_phone'), nullif(trim(p_contact ->> 'recipient_note'), ''),
          nullif(trim(p_contact ->> 'handover_mode'), ''))
  on conflict (request_id) do update set
    pickup_address = excluded.pickup_address, delivery_address = excluded.delivery_address,
    recipient_first_name = excluded.recipient_first_name, recipient_last_name = excluded.recipient_last_name,
    recipient_phone = excluded.recipient_phone, recipient_note = excluded.recipient_note,
    handover_mode = excluded.handover_mode;
  select * into t from trips where id = r.trip_id;
  if t.traveler_id is not null then
    perform notify(t.traveler_id, p_request, 'details_completed', 'parcels', 'Informations de livraison renseignées', request_summary(p_request));
  end if;
end;
$$;

-- ---------- Accord de remise : l'un propose, l'autre confirme ----------
create table if not exists handover_agreements (
  request_id uuid primary key references shipment_requests (id) on delete cascade,
  mode text not null check (mode in ('gp_collects', 'meeting_point', 'airport')),
  place text not null check (length(place) between 3 and 200),
  when_text text check (when_text is null or length(when_text) <= 100),
  proposed_by uuid not null references profiles (id) on delete cascade,
  proposed_at timestamptz not null default now(),
  confirmed_by uuid references profiles (id) on delete set null,
  confirmed_at timestamptz
);
alter table handover_agreements enable row level security;
revoke insert, update, delete on handover_agreements from anon, authenticated;
drop policy if exists handover_read on handover_agreements;
create policy handover_read on handover_agreements for select to authenticated
  using (is_request_participant(request_id) or is_admin());

create or replace function handover_label(p_mode text) returns text
language sql immutable as $$
  select case p_mode when 'gp_collects' then 'Le GP vient récupérer le colis'
                     when 'meeting_point' then 'Rendez-vous à un point convenu'
                     when 'airport' then 'Remise à l''aéroport' else p_mode end;
$$;

create or replace function propose_handover(p_request uuid, p_mode text, p_place text, p_when text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
  v_place text := trim(coalesce(p_place, ''));
  v_when text := nullif(trim(coalesce(p_when, '')), '');
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from shipment_requests where id = p_request for update;
  if not found then raise exception 'Demande introuvable'; end if;
  if r.trip_id is not null then select * into t from trips where id = r.trip_id; end if;
  if auth.uid() is distinct from r.sender_id and auth.uid() is distinct from t.traveler_id then raise exception 'Non autorisé'; end if;
  if r.status not in ('accepted', 'paid') then raise exception 'La remise se convient une fois la demande acceptée et avant la prise en charge'; end if;
  if p_mode not in ('gp_collects', 'meeting_point', 'airport') then raise exception 'Mode de remise invalide'; end if;
  if length(v_place) not between 3 and 200 then raise exception 'Indiquez le lieu de remise (3 à 200 caractères)'; end if;
  if v_when is not null and length(v_when) > 100 then raise exception 'Date et heure trop longues (100 caractères maximum)'; end if;
  insert into handover_agreements (request_id, mode, place, when_text, proposed_by, proposed_at, confirmed_by, confirmed_at)
  values (p_request, p_mode, v_place, v_when, auth.uid(), now(), null, null)
  on conflict (request_id) do update set mode = excluded.mode, place = excluded.place, when_text = excluded.when_text,
    proposed_by = excluded.proposed_by, proposed_at = now(), confirmed_by = null, confirmed_at = null;
  -- La proposition apparaît dans la discussion (et prévient l'autre personne via la notification de message).
  insert into messages (request_id, author_id, body)
  values (p_request, auth.uid(), left('📍 Remise proposée : ' || handover_label(p_mode) || ' — ' || v_place || coalesce(' — ' || v_when, ''), 2000));
end;
$$;

create or replace function confirm_handover(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
  h handover_agreements%rowtype;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from shipment_requests where id = p_request for update;
  if not found then raise exception 'Demande introuvable'; end if;
  if r.trip_id is not null then select * into t from trips where id = r.trip_id; end if;
  if auth.uid() is distinct from r.sender_id and auth.uid() is distinct from t.traveler_id then raise exception 'Non autorisé'; end if;
  select * into h from handover_agreements where request_id = p_request for update;
  if not found then raise exception 'Aucune proposition de remise à confirmer'; end if;
  if h.confirmed_at is not null then raise exception 'Cette remise est déjà confirmée'; end if;
  if h.proposed_by = auth.uid() then raise exception 'C''est à l''autre personne de confirmer votre proposition'; end if;
  if r.status not in ('accepted', 'paid') then raise exception 'La remise ne peut plus être modifiée'; end if;
  update handover_agreements set confirmed_by = auth.uid(), confirmed_at = now() where request_id = p_request;
  insert into messages (request_id, author_id, body)
  values (p_request, auth.uid(), left('✅ Remise confirmée : ' || handover_label(h.mode) || ' — ' || h.place || coalesce(' — ' || h.when_text, ''), 2000));
end;
$$;

-- ---------- Délai de réponse du GP : 48 h ----------
create or replace function expire_stale_requests() returns integer
language plpgsql security definer set search_path = public as $$
declare
  r record;
  n integer := 0;
begin
  if auth.uid() is null then return 0; end if;
  for r in
    select id, sender_id from shipment_requests
    where status = 'pending' and mode = 'direct' and created_at < now() - interval '48 hours'
    for update skip locked
  loop
    update shipment_requests set status = 'cancelled' where id = r.id;
    perform log_status(r.id, 'pending', 'cancelled', 'Sans réponse du GP sous 48 h : demande annulée automatiquement');
    perform notify(r.sender_id, r.id, 'expired', 'parcels', 'Le GP n''a pas répondu', 'Votre demande est annulée au bout de 48 h sans réponse. Vous pouvez choisir un autre GP.');
    n := n + 1;
  end loop;
  return n;
end;
$$;

revoke execute on function complete_request_details(uuid, jsonb) from public, anon;
revoke execute on function propose_handover(uuid, text, text, text) from public, anon;
revoke execute on function confirm_handover(uuid) from public, anon;
revoke execute on function expire_stale_requests() from public, anon;
grant execute on function complete_request_details(uuid, jsonb) to authenticated;
grant execute on function propose_handover(uuid, text, text, text) to authenticated;
grant execute on function confirm_handover(uuid) to authenticated;
grant execute on function expire_stale_requests() to authenticated;
revoke execute on function create_request(uuid, numeric, text, numeric, jsonb, jsonb) from public, anon;
revoke execute on function create_open_request(text, text, numeric, text, numeric, jsonb, jsonb) from public, anon;
grant execute on function create_request(uuid, numeric, text, numeric, jsonb, jsonb) to authenticated;
grant execute on function create_open_request(text, text, numeric, text, numeric, jsonb, jsonb) to authenticated;
