-- Plateforme GP Sénégal ↔ Maroc : schéma Supabase (PostgreSQL)
-- À coller dans Supabase > SQL Editor > New query, puis Run.

create extension if not exists pgcrypto;

-- ---------- Types ----------
create type user_role as enum ('user', 'admin');
create type verification_status as enum ('none', 'pending', 'approved', 'rejected');
create type trip_status as enum ('open', 'closed', 'cancelled');
create type request_status as enum (
  'pending', 'accepted', 'refused', 'cancelled', 'paid',
  'handed_over', 'delivered', 'closed', 'disputed'
);
create type payment_status as enum ('held', 'released', 'refunded');
create type currency_code as enum ('EUR', 'XOF', 'MAD');

-- ---------- Tables ----------
create table profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  role user_role not null default 'user',
  verification verification_status not null default 'none',
  rating_avg numeric(3, 2),
  deliveries_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- Données privées, visibles uniquement par leur propriétaire
create table profile_private (
  user_id uuid primary key references profiles (id) on delete cascade,
  phone text
);

create table identity_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles (id) on delete cascade,
  id_doc_path text,
  selfie_path text,
  ticket_path text,
  status verification_status not null default 'pending',
  reviewed_by uuid references profiles (id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table trips (
  id uuid primary key default gen_random_uuid(),
  traveler_id uuid not null references profiles (id) on delete cascade,
  from_city text not null check (from_city in ('Dakar', 'Casablanca')),
  to_city text not null check (to_city in ('Dakar', 'Casablanca')),
  flight_date date not null,
  kg_total numeric(6, 1) not null check (kg_total > 0),
  kg_left numeric(6, 1) not null check (kg_left >= 0),
  price_per_kg numeric(8, 2) not null check (price_per_kg > 0),
  currency currency_code not null default 'EUR',
  pickup_notes text,
  status trip_status not null default 'open',
  created_at timestamptz not null default now(),
  check (from_city <> to_city),
  check (kg_left <= kg_total)
);
create index trips_search_idx on trips (from_city, to_city, flight_date) where status = 'open';

create table shipment_requests (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips (id) on delete cascade,
  sender_id uuid not null references profiles (id) on delete cascade,
  weight_kg numeric(6, 1) not null check (weight_kg > 0),
  description text not null,
  declared_value_eur numeric(8, 2) not null check (declared_value_eur >= 0 and declared_value_eur <= 150),
  transport_price numeric(10, 2) not null,
  service_fee numeric(10, 2) not null,
  currency currency_code not null,
  status request_status not null default 'pending',
  created_at timestamptz not null default now()
);

-- Code de livraison : visible uniquement par l'expéditeur
create table delivery_codes (
  request_id uuid primary key references shipment_requests (id) on delete cascade,
  code text not null
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references shipment_requests (id) on delete cascade,
  amount numeric(10, 2) not null,
  currency currency_code not null,
  status payment_status not null default 'held',
  provider text,
  provider_ref text,
  created_at timestamptz not null default now()
);

create table deliveries (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references shipment_requests (id) on delete cascade,
  handover_photo_path text,
  handed_over_at timestamptz,
  delivered_at timestamptz
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references shipment_requests (id) on delete cascade,
  author_id uuid not null references profiles (id) on delete cascade,
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_request_idx on messages (request_id, created_at);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references shipment_requests (id) on delete cascade,
  author_id uuid not null references profiles (id) on delete cascade,
  target_id uuid not null references profiles (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (request_id, author_id)
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references shipment_requests (id) on delete set null,
  author_id uuid not null references profiles (id) on delete cascade,
  reason text not null,
  details text,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

-- ---------- Fonctions utilitaires ----------
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function is_request_participant(req uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from shipment_requests r
    join trips t on t.id = r.trip_id
    where r.id = req and (r.sender_id = auth.uid() or t.traveler_id = auth.uid())
  );
$$;

-- Création automatique du profil à l'inscription
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- Fonctions métier (les prix sont calculés côté serveur) ----------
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
  insert into delivery_codes (request_id, code) values (v_id, lpad((floor(random() * 10000))::int::text, 4, '0'));
  return v_id;
end;
$$;

create or replace function respond_request(p_request uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from shipment_requests where id = p_request and status = 'pending';
  if not found then raise exception 'Demande introuvable'; end if;
  select * into t from trips where id = r.trip_id;
  if t.traveler_id <> auth.uid() then raise exception 'Non autorisé'; end if;
  if p_accept then
    if r.weight_kg > t.kg_left then raise exception 'Plus assez de kilos disponibles'; end if;
    update trips set kg_left = kg_left - r.weight_kg where id = t.id;
    update shipment_requests set status = 'accepted' where id = r.id;
  else
    update shipment_requests set status = 'refused' where id = r.id;
  end if;
end;
$$;

-- Le voyageur saisit le code donné par le destinataire pour confirmer la livraison
create or replace function confirm_delivery(p_request uuid, p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare
  r shipment_requests%rowtype;
  t trips%rowtype;
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  select * into r from shipment_requests where id = p_request;
  if not found then raise exception 'Demande introuvable'; end if;
  select * into t from trips where id = r.trip_id;
  if t.traveler_id <> auth.uid() then raise exception 'Non autorisé'; end if;
  -- 'accepted' est autorisé tant que le prestataire de paiement n'est pas branché (MVP sans séquestre).
  -- Une fois le paiement en place, ne garder que ('paid', 'handed_over').
  if r.status not in ('accepted', 'paid', 'handed_over') then raise exception 'La demande n''est pas en cours de livraison'; end if;
  if not exists (select 1 from delivery_codes where request_id = p_request and code = p_code) then
    raise exception 'Code incorrect';
  end if;
  update shipment_requests set status = 'delivered' where id = p_request;
  insert into deliveries (request_id, delivered_at) values (p_request, now())
    on conflict (request_id) do update set delivered_at = now();
  -- La libération du paiement vers le voyageur se fait via le prestataire de paiement (webhook), pas ici.
end;
$$;

-- Recalcul de la note moyenne après un avis
create or replace function refresh_rating() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update profiles p set
    rating_avg = (select round(avg(rating)::numeric, 2) from reviews where target_id = new.target_id),
    deliveries_count = (select count(*) from reviews where target_id = new.target_id)
  where p.id = new.target_id;
  return new;
end;
$$;
create trigger reviews_refresh after insert on reviews
  for each row execute function refresh_rating();

-- Le profil passe en « vérification en cours » quand un dossier est envoyé
create or replace function mark_verification_pending() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update profiles set verification = 'pending' where id = new.user_id and verification <> 'approved';
  return new;
end;
$$;
create trigger identity_checks_pending after insert on identity_checks
  for each row execute function mark_verification_pending();

-- Décision administrateur sur une vérification d'identité
create or replace function approve_identity(p_check uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare c identity_checks%rowtype;
begin
  if not is_admin() then raise exception 'Non autorisé'; end if;
  select * into c from identity_checks where id = p_check;
  if not found then raise exception 'Dossier introuvable'; end if;
  update identity_checks set status = case when p_approve then 'approved'::verification_status else 'rejected'::verification_status end,
    reviewed_by = auth.uid(), reviewed_at = now() where id = p_check;
  update profiles set verification = case when p_approve then 'approved'::verification_status else 'rejected'::verification_status end
    where id = c.user_id;
end;
$$;
revoke execute on function approve_identity(uuid, boolean) from public, anon;
grant execute on function approve_identity(uuid, boolean) to authenticated;

-- ---------- Sécurité : accès par ligne ----------
alter table profiles enable row level security;
alter table profile_private enable row level security;
alter table identity_checks enable row level security;
alter table trips enable row level security;
alter table shipment_requests enable row level security;
alter table delivery_codes enable row level security;
alter table payments enable row level security;
alter table deliveries enable row level security;
alter table messages enable row level security;
alter table reviews enable row level security;
alter table reports enable row level security;

-- profiles : lecture publique pour les connectés, seul le nom est modifiable par l'utilisateur
create policy profiles_read on profiles for select to anon, authenticated using (true);
create policy profiles_update_own on profiles for update to authenticated using (id = auth.uid());
revoke update on profiles from authenticated;
grant update (full_name) on profiles to authenticated;

create policy private_own on profile_private for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- identity_checks : propriétaire et administrateurs
create policy idcheck_insert_own on identity_checks for insert to authenticated
  with check (user_id = auth.uid());
create policy idcheck_read on identity_checks for select to authenticated
  using (user_id = auth.uid() or is_admin());
create policy idcheck_admin_update on identity_checks for update to authenticated
  using (is_admin());

-- trips : lecture des trajets ouverts, publication réservée aux voyageurs vérifiés
create policy trips_read on trips for select to anon, authenticated
  using (status = 'open' or traveler_id = auth.uid() or is_admin());
create policy trips_insert on trips for insert to authenticated
  with check (
    traveler_id = auth.uid()
    and exists (select 1 from profiles where id = auth.uid() and verification = 'approved')
  );
create policy trips_update_own on trips for update to authenticated
  using (traveler_id = auth.uid());

-- shipment_requests : seuls l'expéditeur, le voyageur et l'admin lisent ; création via create_request()
create policy requests_read on shipment_requests for select to authenticated
  using (is_request_participant(id) or is_admin());

-- delivery_codes : uniquement l'expéditeur
create policy codes_sender_read on delivery_codes for select to authenticated
  using (exists (select 1 from shipment_requests r where r.id = request_id and r.sender_id = auth.uid()));

create policy payments_read on payments for select to authenticated
  using (is_request_participant(request_id) or is_admin());
create policy deliveries_read on deliveries for select to authenticated
  using (is_request_participant(request_id) or is_admin());

create policy messages_read on messages for select to authenticated
  using (is_request_participant(request_id) or is_admin());
create policy messages_insert on messages for insert to authenticated
  with check (author_id = auth.uid() and is_request_participant(request_id));

create policy reviews_read on reviews for select to anon, authenticated using (true);
create policy reviews_insert on reviews for insert to authenticated
  with check (
    author_id = auth.uid()
    and is_request_participant(request_id)
    and exists (select 1 from shipment_requests where id = request_id and status in ('delivered', 'closed'))
  );

create policy reports_insert on reports for insert to authenticated
  with check (author_id = auth.uid());
create policy reports_read on reports for select to authenticated
  using (author_id = auth.uid() or is_admin());
create policy reports_admin_update on reports for update to authenticated using (is_admin());

-- Les appels aux fonctions métier sont réservés aux utilisateurs connectés
revoke execute on function create_request(uuid, numeric, text, numeric) from public, anon;
revoke execute on function respond_request(uuid, boolean) from public, anon;
revoke execute on function confirm_delivery(uuid, text) from public, anon;
grant execute on function create_request(uuid, numeric, text, numeric) to authenticated;
grant execute on function respond_request(uuid, boolean) to authenticated;
grant execute on function confirm_delivery(uuid, text) to authenticated;

-- ---------- Réglages du site (personnalisables par l'administrateur) ----------
-- Contenu de la bannière d'accueil : { "title": "...", "subtitle": "...", "image_url": "https://..." }
create table if not exists site_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references profiles (id),
  updated_at timestamptz not null default now()
);
alter table site_settings enable row level security;
create policy settings_read on site_settings for select to anon, authenticated using (true);
create policy settings_admin_write on site_settings for all to authenticated
  using (is_admin()) with check (is_admin());

-- ---------- Stockage privé des documents d'identité ----------
-- 1) Dans Supabase > Storage, créer un bucket PRIVÉ nommé « identity ».
-- 2) Puis exécuter ces règles : chaque utilisateur n'écrit et ne lit que son dossier (nommé avec son id).
create policy identity_own_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'identity' and (storage.foldername(name))[1] = auth.uid()::text);
create policy identity_own_read on storage.objects for select to authenticated
  using (bucket_id = 'identity' and ((storage.foldername(name))[1] = auth.uid()::text or is_admin()));

-- ---------- Premier administrateur ----------
-- Après votre première connexion, exécutez (remplacez l'adresse e-mail) :
-- update profiles set role = 'admin' where id = (select id from auth.users where email = 'vous@exemple.com');
