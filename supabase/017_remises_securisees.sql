-- 017 : colis sécurisé en deux remises — client -> GP (code / QR de prise en charge), GP -> destinataire (code / QR de livraison)
-- + villes libres dans chaque pays (le client peut venir de n'importe quelle ville du Maroc ou du Sénégal).
-- À coller dans Supabase > SQL Editor (traduction du navigateur désactivée), après 016. Relançable sans risque.
--  * Remise 1 (client -> GP) : le client montre son QR / code ; le GP le scanne ou le saisit (confirm_pickup).
--    Le GP ne peut plus déclarer « colis récupéré » sans ce code. 5 essais faux = blocage 15 minutes.
--  * Remise 2 (GP -> destinataire) : code de livraison existant (confirm_delivery), maintenant aussi sous forme de QR.
--  * Villes de récupération et de livraison enregistrées avec la demande (les vols restent Dakar <-> Casablanca).

alter table request_contacts add column if not exists pickup_city text;
alter table request_contacts add column if not exists delivery_city text;
alter table request_contacts drop constraint if exists request_contacts_cities_check;
alter table request_contacts add constraint request_contacts_cities_check
  check ((pickup_city is null or length(pickup_city) between 2 and 60) and (delivery_city is null or length(delivery_city) between 2 and 60));

alter table delivery_codes add column if not exists pickup_code text;
alter table delivery_codes add column if not exists pickup_attempts int not null default 0;
alter table delivery_codes add column if not exists pickup_locked_until timestamptz;
alter table delivery_codes alter column pickup_code set default lpad((abs(('x' || substr(md5(gen_random_uuid()::text), 1, 7))::bit(28)::int) % 1000000)::text, 6, '0');
update delivery_codes set pickup_code = lpad((abs(('x' || substr(md5(gen_random_uuid()::text), 1, 7))::bit(28)::int) % 1000000)::text, 6, '0') where pickup_code is null;
alter table delivery_codes alter column pickup_code set not null;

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
  if p_to = 'picked_up' then raise exception 'La prise en charge se valide avec le code du client (scan du QR ou saisie)'; end if;
  if p_to not in ('in_transit', 'arrived') then raise exception 'Étape inconnue'; end if;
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
  if length(trim(coalesce(p_contact ->> 'pickup_city', ''))) not between 2 and 60 then raise exception 'Indiquez la ville de récupération'; end if;
  if length(trim(coalesce(p_contact ->> 'delivery_city', ''))) not between 2 and 60 then raise exception 'Indiquez la ville de livraison'; end if;
  insert into request_contacts (request_id, pickup_address, delivery_address, recipient_first_name,
                                recipient_last_name, recipient_phone, recipient_note, handover_mode, pickup_city, delivery_city)
  values (p_request, trim(p_contact ->> 'pickup_address'), trim(p_contact ->> 'delivery_address'),
          trim(p_contact ->> 'recipient_first_name'), trim(p_contact ->> 'recipient_last_name'),
          trim(p_contact ->> 'recipient_phone'), nullif(trim(p_contact ->> 'recipient_note'), ''),
          nullif(trim(p_contact ->> 'handover_mode'), ''),
          trim(p_contact ->> 'pickup_city'), trim(p_contact ->> 'delivery_city'))
  on conflict (request_id) do update set
    pickup_address = excluded.pickup_address, delivery_address = excluded.delivery_address,
    recipient_first_name = excluded.recipient_first_name, recipient_last_name = excluded.recipient_last_name,
    recipient_phone = excluded.recipient_phone, recipient_note = excluded.recipient_note,
    handover_mode = excluded.handover_mode, pickup_city = excluded.pickup_city, delivery_city = excluded.delivery_city;
  select * into t from trips where id = r.trip_id;
  if t.traveler_id is not null then
    perform notify(t.traveler_id, p_request, 'details_completed', 'parcels', 'Informations de livraison renseignées', request_summary(p_request));
  end if;
end;
$$;

-- ---------- Remise 1 : le GP valide la prise en charge avec le code du client ----------
create or replace function confirm_pickup(p_request uuid, p_code text) returns text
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
  if t.traveler_id is distinct from auth.uid() then raise exception 'Non autorisé'; end if;
  if r.status not in ('accepted', 'paid') then raise exception 'La prise en charge n''est possible qu''après l''acceptation et avant le départ'; end if;
  if not exists (select 1 from request_contacts where request_id = p_request and pickup_address is not null and recipient_phone is not null) then
    raise exception 'Le client doit d''abord renseigner l''adresse et le destinataire';
  end if;
  select * into c from delivery_codes where request_id = p_request for update;
  if not found then raise exception 'Code de prise en charge indisponible'; end if;
  if c.pickup_locked_until is not null and c.pickup_locked_until > now() then return 'locked'; end if;
  if c.pickup_code <> trim(coalesce(p_code, '')) then
    if c.pickup_attempts + 1 >= 5 then
      update delivery_codes set pickup_attempts = 0, pickup_locked_until = now() + interval '15 minutes' where request_id = p_request;
      return 'locked';
    end if;
    update delivery_codes set pickup_attempts = pickup_attempts + 1 where request_id = p_request;
    return 'wrong';
  end if;
  update delivery_codes set pickup_attempts = 0, pickup_locked_until = null where request_id = p_request;
  update shipment_requests set status = 'picked_up' where id = p_request;
  insert into deliveries (request_id, handed_over_at) values (p_request, now())
    on conflict (request_id) do update set handed_over_at = now();
  perform log_status(p_request, r.status, 'picked_up', 'Colis remis au GP et validé avec le code du client');
  perform notify(r.sender_id, p_request, 'picked_up', 'parcels', 'Colis récupéré par le GP', request_summary(p_request));
  return 'ok';
end;
$$;

revoke execute on function confirm_pickup(uuid, text) from public, anon;
revoke execute on function advance_request(uuid, text, text) from public, anon;
revoke execute on function complete_request_details(uuid, jsonb) from public, anon;
grant execute on function confirm_pickup(uuid, text) to authenticated;
grant execute on function advance_request(uuid, text, text) to authenticated;
grant execute on function complete_request_details(uuid, jsonb) to authenticated;
