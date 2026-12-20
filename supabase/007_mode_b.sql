-- GP VOYAGE – 007 : mode B (le client publie une demande, les GP compatibles proposent un tarif).
-- À exécuter APRÈS 006_demande.sql. Peut être relancé sans danger.
-- Le mode A (le client choisit son GP) continue de fonctionner comme avant.

-- ---------- Nouveaux statuts ----------
alter type request_status add value if not exists 'awaiting_gp';          -- En attente d'un GP
alter type request_status add value if not exists 'proposals_received';   -- Propositions reçues

-- ---------- Demande : mode, villes propres, trajet facultatif, prix connus seulement après choix ----------
alter table shipment_requests add column if not exists mode text not null default 'direct';
alter table shipment_requests add column if not exists from_city text;
alter table shipment_requests add column if not exists to_city text;
update shipment_requests r set from_city = t.from_city, to_city = t.to_city
  from trips t where t.id = r.trip_id and r.from_city is null;
alter table shipment_requests alter column trip_id drop not null;
alter table shipment_requests alter column transport_price drop not null;
alter table shipment_requests alter column service_fee drop not null;
alter table shipment_requests alter column currency drop not null;
alter table shipment_requests alter column from_city set not null;
alter table shipment_requests alter column to_city set not null;
alter table shipment_requests drop constraint if exists shipment_requests_mode_check;
alter table shipment_requests add constraint shipment_requests_mode_check check (mode in ('direct', 'open'));
alter table shipment_requests drop constraint if exists shipment_requests_cities_check;
alter table shipment_requests add constraint shipment_requests_cities_check
  check (from_city in ('Dakar', 'Casablanca') and to_city in ('Dakar', 'Casablanca') and from_city <> to_city);
alter table shipment_requests drop constraint if exists shipment_requests_trip_check;
alter table shipment_requests add constraint shipment_requests_trip_check check (mode = 'open' or trip_id is not null);

-- ---------- Participants : l'expéditeur voit sa demande même sans trajet (demande ouverte) ----------
create or replace function is_request_participant(req uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from shipment_requests r
    left join trips t on t.id = r.trip_id
    where r.id = req and (r.sender_id = auth.uid() or t.traveler_id = auth.uid())
  );
$$;

-- ---------- Propositions des GP ----------
create table if not exists proposals (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references shipment_requests (id) on delete cascade,
  trip_id uuid not null references trips (id) on delete cascade,
  traveler_id uuid not null references profiles (id) on delete cascade,
  price_per_kg numeric(8, 2) not null check (price_per_kg > 0 and price_per_kg <= 1000),
  message text check (message is null or length(message) <= 300),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  unique (request_id, trip_id)
);
create index if not exists proposals_request_idx on proposals (request_id);
alter table proposals enable row level security;
revoke insert, update, delete on proposals from anon, authenticated;

create or replace function is_proposer(p_request uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from proposals where request_id = p_request and traveler_id = auth.uid());
$$;

drop policy if exists proposals_read on proposals;
create policy proposals_read on proposals for select to authenticated
  using (traveler_id = auth.uid() or is_request_sender(request_id) or is_admin());

-- Qui voit une demande ouverte : son auteur (déjà couvert), un GP validé dont un trajet est compatible, ou un GP ayant proposé
drop policy if exists requests_open_read on shipment_requests;
create policy requests_open_read on shipment_requests for select to authenticated
  using (
    mode = 'open'
    and status::text in ('awaiting_gp', 'proposals_received')
    and exists (select 1 from profiles p where p.id = auth.uid() and p.verification = 'approved')
    and exists (
      select 1 from trips t
      where t.traveler_id = auth.uid() and t.status = 'open'
        and t.from_city = shipment_requests.from_city and t.to_city = shipment_requests.to_city
        and t.flight_date >= current_date and t.kg_left >= shipment_requests.weight_kg
        and (shipment_requests.desired_date is null or shipment_requests.desired_date <= t.flight_date)
    )
  );
drop policy if exists requests_proposer_read on shipment_requests;
create policy requests_proposer_read on shipment_requests for select to authenticated
  using (is_proposer(id));

-- ---------- Résumé d'une demande (fonctionne avec ou sans trajet) ----------
create or replace function request_summary(p_request uuid) returns text
language sql stable security definer set search_path = public as $$
  select r.from_city || ' → ' || r.to_city || ' · ' || r.weight_kg || ' kg' from shipment_requests r where r.id = p_request;
$$;

-- ---------- Validation commune des informations du colis (interne) ----------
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
  if v_note is not null and length(v_note) > 200 then raise exception 'Information complémentaire trop longue'; end if;
end;
$$;
revoke execute on function check_parcel(numeric, text, numeric, jsonb, jsonb, date) from public, anon, authenticated;

-- ---------- Mode A : même règles qu'avant, avec les villes enregistrées sur la demande ----------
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
                                recipient_last_name, recipient_phone, recipient_note)
  values (v_id, trim(p_contact ->> 'pickup_address'), trim(p_contact ->> 'delivery_address'),
          trim(p_contact ->> 'recipient_first_name'), trim(p_contact ->> 'recipient_last_name'),
          trim(p_contact ->> 'recipient_phone'), nullif(trim(p_contact ->> 'recipient_note'), ''));
  insert into delivery_codes (request_id, code)
  values (v_id, lpad((abs(('x' || substr(md5(gen_random_uuid()::text), 1, 7))::bit(28)::int) % 1000000)::text, 6, '0'));
  perform log_status(v_id, null, 'pending', 'Demande créée');
  perform notify(t.traveler_id, v_id, 'new_request', 'parcels', 'Nouvelle demande à traiter', request_summary(v_id));
  return v_id;
end;
$$;

-- ---------- Mode B : publication d'une demande ouverte ----------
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
                                recipient_last_name, recipient_phone, recipient_note)
  values (v_id, trim(p_contact ->> 'pickup_address'), trim(p_contact ->> 'delivery_address'),
          trim(p_contact ->> 'recipient_first_name'), trim(p_contact ->> 'recipient_last_name'),
          trim(p_contact ->> 'recipient_phone'), nullif(trim(p_contact ->> 'recipient_note'), ''));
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

-- ---------- Un GP propose un tarif ----------
create or replace function propose(p_request uuid, p_trip uuid, p_price numeric, p_message text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if p_price is null or p_price <= 0 or p_price > 1000 then raise exception 'Tarif invalide'; end if;
  if p_message is not null and length(p_message) > 300 then raise exception 'Message trop long (300 caractères maximum)'; end if;
  select * into r from shipment_requests where id = p_request for update;
  if not found or r.mode <> 'open' then raise exception 'Demande introuvable'; end if;
  if r.status not in ('awaiting_gp', 'proposals_received') then raise exception 'Cette demande n''accepte plus de propositions'; end if;
  if r.sender_id = auth.uid() then raise exception 'Vous ne pouvez pas répondre à votre propre demande'; end if;
  if not exists (select 1 from profiles where id = auth.uid() and verification = 'approved') then
    raise exception 'Votre compte GP doit être validé pour proposer un tarif';
  end if;
  select * into t from trips where id = p_trip;
  if not found or t.traveler_id <> auth.uid() then raise exception 'Trajet non autorisé'; end if;
  if t.status <> 'open' or t.flight_date < current_date then raise exception 'Ce trajet n''est plus ouvert'; end if;
  if t.from_city <> r.from_city or t.to_city <> r.to_city then raise exception 'Ce trajet ne correspond pas au sens demandé'; end if;
  if t.kg_left < r.weight_kg then raise exception 'Vous n''avez pas assez de kilos disponibles sur ce trajet'; end if;
  if r.desired_date is not null and r.desired_date > t.flight_date then raise exception 'Votre vol est avant la date souhaitée par le client'; end if;
  if exists (select 1 from proposals where request_id = p_request and trip_id = p_trip and status in ('pending', 'accepted')) then
    raise exception 'Vous avez déjà fait une proposition pour cette demande';
  end if;
  delete from proposals where request_id = p_request and trip_id = p_trip and status in ('declined', 'withdrawn');
  insert into proposals (request_id, trip_id, traveler_id, price_per_kg, message)
  values (p_request, p_trip, auth.uid(), p_price, nullif(trim(p_message), ''))
  returning id into v_id;
  if r.status = 'awaiting_gp' then
    update shipment_requests set status = 'proposals_received' where id = r.id;
    perform log_status(r.id, 'awaiting_gp', 'proposals_received', 'Première proposition reçue');
  end if;
  perform notify(r.sender_id, r.id, 'proposal', 'parcels', 'Un GP vous a fait une proposition', request_summary(r.id));
  return v_id;
end;
$$;

create or replace function withdraw_proposal(p_proposal uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  pr proposals%rowtype;
  r shipment_requests%rowtype;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from shipment_requests where id = (select request_id from proposals where id = p_proposal) for update;
  select * into pr from proposals where id = p_proposal for update;
  if not found or pr.traveler_id <> auth.uid() then raise exception 'Non autorisé'; end if;
  if pr.status <> 'pending' then raise exception 'Cette proposition ne peut plus être retirée'; end if;
  update proposals set status = 'withdrawn' where id = pr.id;
  if r.status = 'proposals_received' and not exists (select 1 from proposals where request_id = r.id and status = 'pending') then
    update shipment_requests set status = 'awaiting_gp' where id = r.id;
    perform log_status(r.id, 'proposals_received', 'awaiting_gp', 'Toutes les propositions ont été retirées');
  end if;
end;
$$;

-- ---------- Le client choisit : tarif confirmé, GP sélectionné, les autres propositions sont refusées ----------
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
  v_price := round(r.weight_kg * pr.price_per_kg, 2);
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

-- ---------- Annulation (couvre aussi les demandes ouvertes) ----------
create or replace function cancel_request(p_request uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
  v_other uuid;
  o record;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if p_note is not null and length(p_note) > 300 then raise exception 'Note trop longue (300 caractères maximum)'; end if;
  select * into r from shipment_requests where id = p_request for update;
  if not found then raise exception 'Demande introuvable'; end if;
  if r.trip_id is not null then select * into t from trips where id = r.trip_id for update; end if;
  if auth.uid() is distinct from r.sender_id and auth.uid() is distinct from t.traveler_id then raise exception 'Non autorisé'; end if;
  if r.status not in ('pending', 'accepted', 'paid', 'awaiting_gp', 'proposals_received') then
    raise exception 'Annulation impossible : le colis est déjà pris en charge. Signalez un problème si besoin.';
  end if;
  if r.status in ('accepted', 'paid') and r.trip_id is not null then
    update trips set kg_left = least(kg_total, kg_left + r.weight_kg) where id = t.id;
  end if;
  update shipment_requests set status = 'cancelled' where id = r.id;
  perform log_status(r.id, r.status, 'cancelled', p_note);
  if r.mode = 'open' then
    for o in select id, traveler_id from proposals where request_id = r.id and status = 'pending' loop
      update proposals set status = 'declined' where id = o.id;
      perform notify(o.traveler_id, r.id, 'cancelled', 'bookings', 'Une demande a été annulée', request_summary(r.id));
    end loop;
  end if;
  v_other := case when auth.uid() = r.sender_id then t.traveler_id else r.sender_id end;
  if v_other is not null then
    perform notify(v_other, r.id, 'cancelled', 'bookings', 'Une demande a été annulée', request_summary(r.id));
  end if;
end;
$$;

-- ---------- Incident : accès strictement limité aux deux parties ----------
create or replace function report_incident(p_request uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
  v_other uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if p_reason is null or length(trim(p_reason)) < 5 then raise exception 'Décrivez le problème en quelques mots'; end if;
  if length(p_reason) > 1000 then raise exception 'Description trop longue (1000 caractères maximum)'; end if;
  select * into r from shipment_requests where id = p_request for update;
  if not found then raise exception 'Demande introuvable'; end if;
  if r.trip_id is not null then select * into t from trips where id = r.trip_id; end if;
  if auth.uid() is distinct from r.sender_id and auth.uid() is distinct from t.traveler_id then raise exception 'Non autorisé'; end if;
  insert into reports (request_id, author_id, reason) values (p_request, auth.uid(), trim(p_reason));
  if r.status in ('accepted', 'paid', 'picked_up', 'handed_over', 'in_transit', 'arrived') then
    update shipment_requests set status = 'disputed' where id = r.id;
    perform log_status(r.id, r.status, 'disputed', 'Incident signalé');
  end if;
  v_other := case when auth.uid() = r.sender_id then t.traveler_id else r.sender_id end;
  if v_other is not null then
    perform notify(v_other, r.id, 'incident', 'parcels', 'Un incident a été signalé', request_summary(r.id));
  end if;
end;
$$;

-- ---------- Messages : pas de destinataire tant qu'aucun GP n'est choisi ----------
create or replace function notify_new_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
  v_other uuid;
begin
  select * into r from shipment_requests where id = new.request_id;
  if r.trip_id is not null then select * into t from trips where id = r.trip_id; end if;
  v_other := case when new.author_id = r.sender_id then t.traveler_id else r.sender_id end;
  if v_other is not null then
    perform notify(v_other, new.request_id, 'message', 'parcels', 'Nouveau message', request_summary(new.request_id));
  end if;
  return new;
end;
$$;

-- ---------- Droits d'appel ----------
revoke execute on function create_open_request(text, text, numeric, text, numeric, jsonb, jsonb) from public, anon;
revoke execute on function propose(uuid, uuid, numeric, text) from public, anon;
revoke execute on function withdraw_proposal(uuid) from public, anon;
revoke execute on function choose_proposal(uuid) from public, anon;
revoke execute on function create_request(uuid, numeric, text, numeric, jsonb, jsonb) from public, anon;
revoke execute on function cancel_request(uuid, text) from public, anon;
revoke execute on function report_incident(uuid, text) from public, anon;
grant execute on function create_open_request(text, text, numeric, text, numeric, jsonb, jsonb) to authenticated;
grant execute on function propose(uuid, uuid, numeric, text) to authenticated;
grant execute on function withdraw_proposal(uuid) to authenticated;
grant execute on function choose_proposal(uuid) to authenticated;
grant execute on function create_request(uuid, numeric, text, numeric, jsonb, jsonb) to authenticated;
grant execute on function cancel_request(uuid, text) to authenticated;
grant execute on function report_incident(uuid, text) to authenticated;
revoke execute on function is_proposer(uuid) from public, anon;
grant execute on function is_proposer(uuid) to authenticated;
