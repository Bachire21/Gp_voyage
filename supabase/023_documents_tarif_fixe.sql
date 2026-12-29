-- SAMA-GP – 023 : les documents administratifs (enveloppe, casier judiciaire, extrait…) ne sont pas facturés au kilo.
-- Le GP peut indiquer un tarif fixe « par document » (colonne trips.doc_price, facultative). Prix = nombre de documents x tarif.
-- Un GP sans tarif document n'accepte pas les documents en demande directe. Pour une demande ouverte, la proposition du GP
-- est alors un prix par document.

alter table trips add column if not exists doc_price numeric(8, 2) check (doc_price is null or (doc_price > 0 and doc_price <= 100000));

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
  v_doc boolean := coalesce(trim(p_details ->> 'parcel_type'), '') = 'documents';
  v_qty int;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into t from trips where id = p_trip and status = 'open';
  if not found then raise exception 'Trajet indisponible'; end if;
  if t.traveler_id = auth.uid() then raise exception 'Vous ne pouvez pas envoyer un colis sur votre propre trajet'; end if;
  if p_weight <= 0 or p_weight > t.kg_left then raise exception 'Poids supérieur aux kilos disponibles'; end if;
  perform check_parcel(p_weight, p_description, p_declared, p_details, p_contact, t.flight_date);
  if v_doc then
    -- Document administratif : tarif fixe par document, jamais au kilo.
    if t.doc_price is null then raise exception 'Ce voyageur n''accepte pas les documents administratifs'; end if;
    v_qty := coalesce((p_details ->> 'quantity')::int, 1);
    v_price := round(v_qty * t.doc_price, 2);
  else
    v_price := round(p_weight * t.price_per_kg, 2);
  end if;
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


create or replace function choose_proposal(p_proposal uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  pr proposals%rowtype;
  r shipment_requests%rowtype;
  t trips%rowtype;
  v_price numeric;
  o record;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from shipment_requests where id = (select request_id from proposals where id = p_proposal) for update;
  if not found then raise exception 'Proposition introuvable'; end if;
  if r.sender_id <> auth.uid() then raise exception 'Non autorisé'; end if;
  if r.status not in ('awaiting_gp', 'proposals_received') then raise exception 'Un GP a déjà été choisi pour cette demande'; end if;
  select * into pr from proposals where id = p_proposal for update;
  if pr.status <> 'pending' then raise exception 'Cette proposition n''est plus disponible'; end if;
  select * into t from trips where id = pr.trip_id for update;
  if t.status <> 'open' then raise exception 'Ce trajet n''est plus ouvert'; end if;
  if t.kg_left < r.weight_kg then raise exception 'Ce GP n''a plus assez de kilos disponibles'; end if;
  if not exists (select 1 from profiles where id = t.traveler_id and verification = 'approved') then
    raise exception 'Ce GP n''est plus validé';
  end if;
  if r.parcel_type = 'documents' then
    v_price := round(coalesce(r.quantity, 1) * pr.price_per_kg, 2); -- tarif par document
  else
    v_price := round(r.weight_kg * pr.price_per_kg, 2);
  end if;
  update trips set kg_left = kg_left - r.weight_kg where id = t.id;
  update shipment_requests
     set trip_id = t.id, transport_price = v_price, service_fee = round(v_price * 0.10, 2),
         currency = t.currency, status = 'accepted'
   where id = r.id;
  update proposals set status = 'accepted' where id = pr.id;
  perform log_status(r.id, r.status, 'accepted', 'GP sélectionné et tarif accepté par le client');
  perform notify(t.traveler_id, r.id, 'proposal_accepted', 'bookings', 'Votre proposition a été retenue', request_summary(r.id));
  for o in select id, traveler_id from proposals where request_id = r.id and status = 'pending' and id <> pr.id loop
    update proposals set status = 'declined' where id = o.id;
    perform notify(o.traveler_id, r.id, 'proposal_declined', 'parcels', 'Une autre proposition a été retenue', request_summary(r.id));
  end loop;
end;
$$;


-- Le GP fixe ou retire le tarif « document » d'une de ses annonces ouvertes (prix vide = n'accepte pas les documents).
create or replace function gp_set_doc_price(p_trip uuid, p_price numeric) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if p_price is not null and (p_price <= 0 or p_price > 100000) then raise exception 'Tarif invalide'; end if;
  update trips set doc_price = p_price where id = p_trip and traveler_id = auth.uid();
  if not found then raise exception 'Annonce introuvable'; end if;
end;
$$;
revoke execute on function gp_set_doc_price(uuid, numeric) from public, anon;
grant execute on function gp_set_doc_price(uuid, numeric) to authenticated;
