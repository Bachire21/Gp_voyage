-- GP VOYAGE – 005 : suivi du transport, historique, notifications, livraison sécurisée.
-- À exécuter APRÈS schema.sql, 002, 003 et 004. Peut être relancé sans danger.
-- (Les avertissements « destructive operation » portent sur des fonctions remplacées : aucune donnée n'est supprimée.)

-- ---------- Nouveaux statuts du colis ----------
alter type request_status add value if not exists 'picked_up';   -- Colis récupéré par le GP
alter type request_status add value if not exists 'in_transit';  -- En cours de transport
alter type request_status add value if not exists 'arrived';     -- Arrivé à destination
-- 'disputed' est conservé comme « Incident signalé ».

-- ---------- Historique des changements de statut ----------
create table if not exists request_status_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references shipment_requests (id) on delete cascade,
  from_status request_status,
  to_status request_status not null,
  changed_by uuid references profiles (id) on delete set null,
  note text check (note is null or length(note) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists status_history_idx on request_status_history (request_id, created_at);
alter table request_status_history enable row level security;
drop policy if exists history_read on request_status_history;
create policy history_read on request_status_history for select to authenticated
  using (is_request_participant(request_id) or is_admin());
revoke insert, update, delete on request_status_history from anon, authenticated;

-- ---------- Notifications réelles ----------
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  request_id uuid references shipment_requests (id) on delete cascade,
  kind text not null,
  category text not null default 'parcels' check (category in ('parcels', 'bookings')),
  title text not null,
  detail text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications (user_id, created_at desc);
alter table notifications enable row level security;
drop policy if exists notif_read_own on notifications;
drop policy if exists notif_update_own on notifications;
create policy notif_read_own on notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update_own on notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, update, delete on notifications from anon, authenticated;
grant update (read_at) on notifications to authenticated;

-- Création interne uniquement (jamais appelable depuis l'application)
create or replace function notify(p_user uuid, p_request uuid, p_kind text, p_category text, p_title text, p_detail text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_kind = 'message' and exists (
    select 1 from notifications where user_id = p_user and request_id = p_request and kind = 'message' and read_at is null
  ) then
    update notifications set created_at = now() where user_id = p_user and request_id = p_request and kind = 'message' and read_at is null;
    return;
  end if;
  insert into notifications (user_id, request_id, kind, category, title, detail)
  values (p_user, p_request, p_kind, p_category, p_title, p_detail);
end;
$$;
revoke execute on function notify(uuid, uuid, text, text, text, text) from public, anon, authenticated;

-- Écrit une ligne d'historique (interne)
create or replace function log_status(p_request uuid, p_from request_status, p_to request_status, p_note text)
returns void language sql security definer set search_path = public as $$
  insert into request_status_history (request_id, from_status, to_status, changed_by, note)
  values (p_request, p_from, p_to, auth.uid(), nullif(trim(p_note), ''));
$$;
revoke execute on function log_status(uuid, request_status, request_status, text) from public, anon, authenticated;

-- Résumé « Dakar → Casablanca · 12 kg » (interne)
create or replace function request_summary(p_request uuid) returns text
language sql stable security definer set search_path = public as $$
  select t.from_city || ' → ' || t.to_city || ' · ' || r.weight_kg || ' kg'
  from shipment_requests r join trips t on t.id = r.trip_id where r.id = p_request;
$$;
revoke execute on function request_summary(uuid) from public, anon, authenticated;

-- ---------- Code de livraison : 6 chiffres, essais limités ----------
alter table delivery_codes add column if not exists attempts int not null default 0;
alter table delivery_codes add column if not exists locked_until timestamptz;

-- ---------- Création d'une demande : historique + notification + code à 6 chiffres ----------
create or replace function create_request(
  p_trip uuid, p_weight numeric, p_description text, p_declared numeric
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
  if p_declared < 0 or p_declared > 150 then raise exception 'Valeur déclarée maximale : 150 EUR'; end if;
  v_price := round(p_weight * t.price_per_kg, 2);
  v_fee := round(v_price * 0.10, 2);
  insert into shipment_requests (trip_id, sender_id, weight_kg, description, declared_value_eur,
                                 transport_price, service_fee, currency)
  values (p_trip, auth.uid(), p_weight, p_description, p_declared, v_price, v_fee, t.currency)
  returning id into v_id;
  insert into delivery_codes (request_id, code)
  values (v_id, lpad((abs(('x' || substr(md5(gen_random_uuid()::text), 1, 7))::bit(28)::int) % 1000000)::text, 6, '0'));
  perform log_status(v_id, null, 'pending', 'Demande créée');
  perform notify(t.traveler_id, v_id, 'new_request', 'parcels', 'Nouvelle demande à traiter', request_summary(v_id));
  return v_id;
end;
$$;

-- ---------- Réponse du GP : verrou de ligne (pas de double acceptation), GP validé obligatoire ----------
create or replace function respond_request(p_request uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from shipment_requests where id = p_request for update;
  if not found then raise exception 'Demande introuvable'; end if;
  if r.status <> 'pending' then raise exception 'Cette demande a déjà reçu une réponse'; end if;
  select * into t from trips where id = r.trip_id for update;
  if t.traveler_id <> auth.uid() then raise exception 'Non autorisé'; end if;
  if p_accept then
    if not exists (select 1 from profiles where id = auth.uid() and verification = 'approved') then
      raise exception 'Votre compte GP doit être validé pour accepter une mission';
    end if;
    if t.status <> 'open' then raise exception 'Ce trajet n''est plus ouvert'; end if;
    if r.weight_kg > t.kg_left then raise exception 'Plus assez de kilos disponibles'; end if;
    update trips set kg_left = kg_left - r.weight_kg where id = t.id;
    update shipment_requests set status = 'accepted' where id = r.id;
    perform log_status(r.id, 'pending', 'accepted', 'Demande acceptée par le GP');
    perform notify(r.sender_id, r.id, 'accepted', 'bookings', 'Votre demande a été acceptée', request_summary(r.id));
  else
    update shipment_requests set status = 'refused' where id = r.id;
    perform log_status(r.id, 'pending', 'refused', 'Demande refusée par le GP');
    perform notify(r.sender_id, r.id, 'refused', 'parcels', 'Votre demande a été refusée', request_summary(r.id));
  end if;
end;
$$;

-- ---------- Avancement du transport par le GP ----------
-- accepted/paid -> picked_up -> in_transit -> arrived. La livraison n'est possible que par confirm_delivery.
create or replace function advance_request(p_request uuid, p_to text, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
  v_to request_status;
  v_ok boolean;
  v_title text;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if p_note is not null and length(p_note) > 300 then raise exception 'Note trop longue (300 caractères maximum)'; end if;
  select * into r from shipment_requests where id = p_request for update;
  if not found then raise exception 'Demande introuvable'; end if;
  select * into t from trips where id = r.trip_id;
  if t.traveler_id <> auth.uid() then raise exception 'Non autorisé'; end if;
  if p_to not in ('picked_up', 'in_transit', 'arrived') then raise exception 'Étape inconnue'; end if;
  v_to := p_to::request_status;
  v_ok := (v_to = 'picked_up' and r.status in ('accepted', 'paid'))
       or (v_to = 'in_transit' and r.status in ('picked_up', 'handed_over'))
       or (v_to = 'arrived' and r.status = 'in_transit');
  if not v_ok then raise exception 'Cette étape n''est pas possible après le statut actuel'; end if;
  update shipment_requests set status = v_to where id = r.id;
  if v_to = 'picked_up' then
    insert into deliveries (request_id, handed_over_at) values (r.id, now())
      on conflict (request_id) do update set handed_over_at = now();
  end if;
  v_title := case v_to
    when 'picked_up' then 'Colis récupéré par le GP'
    when 'in_transit' then 'Votre colis est en cours de transport'
    else 'Votre colis est arrivé à destination' end;
  perform log_status(r.id, r.status, v_to, p_note);
  perform notify(r.sender_id, r.id, p_to, 'parcels', v_title, request_summary(r.id));
end;
$$;

-- ---------- Livraison : seulement après l'arrivée, code vérifié ici, essais limités ----------
drop function if exists confirm_delivery(uuid, text);
create or replace function confirm_delivery(p_request uuid, p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
  c delivery_codes%rowtype;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from shipment_requests where id = p_request for update;
  if not found then raise exception 'Demande introuvable'; end if;
  select * into t from trips where id = r.trip_id;
  if t.traveler_id <> auth.uid() then raise exception 'Non autorisé'; end if;
  if r.status <> 'arrived' then raise exception 'Le colis doit d''abord être marqué « arrivé à destination »'; end if;
  select * into c from delivery_codes where request_id = p_request for update;
  if not found then raise exception 'Code de livraison indisponible'; end if;
  if c.locked_until is not null and c.locked_until > now() then return 'locked'; end if;
  if c.code <> trim(coalesce(p_code, '')) then
    if c.attempts + 1 >= 5 then
      update delivery_codes set attempts = 0, locked_until = now() + interval '15 minutes' where request_id = p_request;
      return 'locked';
    end if;
    update delivery_codes set attempts = attempts + 1 where request_id = p_request;
    return 'wrong';
  end if;
  update delivery_codes set attempts = 0, locked_until = null where request_id = p_request;
  update shipment_requests set status = 'delivered' where id = p_request;
  insert into deliveries (request_id, delivered_at) values (p_request, now())
    on conflict (request_id) do update set delivered_at = now();
  perform log_status(p_request, 'arrived', 'delivered', 'Livraison confirmée avec le code du destinataire');
  perform notify(r.sender_id, p_request, 'delivered', 'parcels', 'Votre colis a été livré', request_summary(p_request));
  return 'ok';
end;
$$;

-- ---------- Annulation (avant la récupération du colis) ----------
create or replace function cancel_request(p_request uuid, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
  v_other uuid;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if p_note is not null and length(p_note) > 300 then raise exception 'Note trop longue (300 caractères maximum)'; end if;
  select * into r from shipment_requests where id = p_request for update;
  if not found then raise exception 'Demande introuvable'; end if;
  select * into t from trips where id = r.trip_id for update;
  if auth.uid() <> r.sender_id and auth.uid() <> t.traveler_id then raise exception 'Non autorisé'; end if;
  if r.status not in ('pending', 'accepted', 'paid') then
    raise exception 'Annulation impossible : le colis est déjà pris en charge. Signalez un problème si besoin.';
  end if;
  if r.status in ('accepted', 'paid') then
    update trips set kg_left = least(kg_total, kg_left + r.weight_kg) where id = t.id;
  end if;
  update shipment_requests set status = 'cancelled' where id = r.id;
  perform log_status(r.id, r.status, 'cancelled', p_note);
  v_other := case when auth.uid() = r.sender_id then t.traveler_id else r.sender_id end;
  perform notify(v_other, r.id, 'cancelled', 'bookings', 'Une demande a été annulée', request_summary(r.id));
end;
$$;

-- ---------- Incident : signalement lié au colis ----------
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
  select * into t from trips where id = r.trip_id;
  if auth.uid() <> r.sender_id and auth.uid() <> t.traveler_id then raise exception 'Non autorisé'; end if;
  insert into reports (request_id, author_id, reason) values (p_request, auth.uid(), trim(p_reason));
  if r.status in ('accepted', 'paid', 'picked_up', 'handed_over', 'in_transit', 'arrived') then
    update shipment_requests set status = 'disputed' where id = r.id;
    perform log_status(r.id, r.status, 'disputed', 'Incident signalé');
  end if;
  v_other := case when auth.uid() = r.sender_id then t.traveler_id else r.sender_id end;
  perform notify(v_other, r.id, 'incident', 'parcels', 'Un incident a été signalé', request_summary(r.id));
end;
$$;

-- ---------- Nouveau message : notification (regroupée tant qu'elle n'est pas lue) ----------
create or replace function notify_new_message() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
  v_other uuid;
begin
  select * into r from shipment_requests where id = new.request_id;
  select * into t from trips where id = r.trip_id;
  v_other := case when new.author_id = r.sender_id then t.traveler_id else r.sender_id end;
  perform notify(v_other, new.request_id, 'message', 'parcels', 'Nouveau message', request_summary(new.request_id));
  return new;
end;
$$;
drop trigger if exists on_message_created on messages;
create trigger on_message_created after insert on messages for each row execute function notify_new_message();

-- ---------- Droits d'appel ----------
revoke execute on function create_request(uuid, numeric, text, numeric) from public, anon;
revoke execute on function respond_request(uuid, boolean) from public, anon;
revoke execute on function advance_request(uuid, text, text) from public, anon;
revoke execute on function confirm_delivery(uuid, text) from public, anon;
revoke execute on function cancel_request(uuid, text) from public, anon;
revoke execute on function report_incident(uuid, text) from public, anon;
grant execute on function create_request(uuid, numeric, text, numeric) to authenticated;
grant execute on function respond_request(uuid, boolean) to authenticated;
grant execute on function advance_request(uuid, text, text) to authenticated;
grant execute on function confirm_delivery(uuid, text) to authenticated;
grant execute on function cancel_request(uuid, text) to authenticated;
grant execute on function report_incident(uuid, text) to authenticated;

-- ---------- Reprise des demandes déjà existantes (données réelles, sans doublon) ----------
insert into request_status_history (request_id, from_status, to_status, changed_by, note, created_at)
select r.id, null, 'pending', r.sender_id, 'Demande créée', r.created_at
from shipment_requests r
where not exists (select 1 from request_status_history h where h.request_id = r.id);

insert into notifications (user_id, request_id, kind, category, title, detail, created_at)
select t.traveler_id, r.id, 'new_request', 'parcels', 'Nouvelle demande à traiter',
       t.from_city || ' → ' || t.to_city || ' · ' || r.weight_kg || ' kg', r.created_at
from shipment_requests r join trips t on t.id = r.trip_id
where r.status = 'pending'
  and not exists (select 1 from notifications n where n.request_id = r.id and n.kind = 'new_request');
