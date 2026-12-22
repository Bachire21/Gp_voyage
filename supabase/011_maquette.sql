-- GP VOYAGE · 011 : fonctions de la nouvelle maquette
-- Annonces enregistrées, messages non lus, signalement d'annonce, statistiques GP, activité administrateur.
-- Peut être exécuté plusieurs fois sans danger.

-- ---------- Annonces enregistrées ----------
create table if not exists saved_trips (
  user_id uuid not null references profiles (id) on delete cascade,
  trip_id uuid not null references trips (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, trip_id)
);
alter table saved_trips enable row level security;
drop policy if exists saved_own_read on saved_trips;
drop policy if exists saved_own_insert on saved_trips;
drop policy if exists saved_own_delete on saved_trips;
create policy saved_own_read on saved_trips for select to authenticated using (user_id = auth.uid());
create policy saved_own_insert on saved_trips for insert to authenticated with check (user_id = auth.uid());
create policy saved_own_delete on saved_trips for delete to authenticated using (user_id = auth.uid());

-- ---------- Messages non lus ----------
create table if not exists message_reads (
  user_id uuid not null references profiles (id) on delete cascade,
  request_id uuid not null references shipment_requests (id) on delete cascade,
  last_read_at timestamptz not null default now(),
  primary key (user_id, request_id)
);
alter table message_reads enable row level security;
-- aucune règle publique : tout passe par les fonctions ci-dessous

create or replace function mark_conversation_read(p_request uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if not is_request_participant(p_request) then raise exception 'Conversation introuvable'; end if;
  insert into message_reads (user_id, request_id, last_read_at) values (auth.uid(), p_request, now())
  on conflict (user_id, request_id) do update set last_read_at = now();
end;
$$;

create or replace function unread_messages() returns integer
language sql stable security definer set search_path = public as $$
  select count(*)::int from messages m
  where auth.uid() is not null
    and m.author_id <> auth.uid()
    and is_request_participant(m.request_id)
    and m.created_at > coalesce((select r.last_read_at from message_reads r where r.user_id = auth.uid() and r.request_id = m.request_id), 'epoch'::timestamptz);
$$;

-- ---------- Signalement d'une annonce ----------
alter table reports add column if not exists trip_id uuid references trips (id) on delete set null;

create or replace function report_trip(p_trip uuid, p_reason text, p_details text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_details text := nullif(trim(coalesce(p_details, '')), '');
begin
  if v_uid is null then raise exception 'Connexion requise'; end if;
  if p_reason not in ('Contenu trompeur', 'Prix abusif', 'Objet interdit', 'Comportement suspect', 'Autre') then raise exception 'Motif invalide'; end if;
  if v_details is not null and length(v_details) > 500 then raise exception 'Précisions : 500 caractères maximum'; end if;
  if not exists (select 1 from trips where id = p_trip) then raise exception 'Annonce introuvable'; end if;
  if exists (select 1 from trips where id = p_trip and traveler_id = v_uid) then raise exception 'Vous ne pouvez pas signaler votre propre annonce'; end if;
  if exists (select 1 from reports where trip_id = p_trip and author_id = v_uid and status = 'open') then raise exception 'Vous avez déjà signalé cette annonce'; end if;
  insert into reports (trip_id, author_id, reason, details) values (p_trip, v_uid, p_reason, v_details);
end;
$$;

-- ---------- Statistiques et clients du GP ----------
create or replace function gp_stats() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'trips_total', (select count(*) from trips where traveler_id = auth.uid()),
    'trips_open', (select count(*) from trips where traveler_id = auth.uid() and status = 'open'),
    'clients', (select count(distinct r.sender_id) from shipment_requests r join trips t on t.id = r.trip_id
                where t.traveler_id = auth.uid() and r.status::text in ('accepted','paid','picked_up','in_transit','arrived','delivered')),
    'delivered', (select count(*) from shipment_requests r join trips t on t.id = r.trip_id where t.traveler_id = auth.uid() and r.status::text = 'delivered'),
    'rating_avg', (select rating_avg from profiles where id = auth.uid()),
    'reviews_count', (select count(*) from reviews where target_id = auth.uid())
  );
$$;

create or replace function gp_clients() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'last_at' desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'user_id', p.id, 'full_name', p.full_name, 'avatar_path', p.avatar_path, 'avatar_url', p.avatar_url,
      'requests', count(*), 'delivered', count(*) filter (where r.status::text = 'delivered'),
      'last_at', max(r.created_at)) as x
    from shipment_requests r
    join trips t on t.id = r.trip_id
    join profiles p on p.id = r.sender_id
    where t.traveler_id = auth.uid() and r.status::text in ('accepted','paid','picked_up','in_transit','arrived','delivered')
    group by p.id
  ) q;
$$;

-- ---------- Activité de la plateforme (administrateur) ----------
create or replace function admin_activity() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare v jsonb;
begin
  if not is_admin() then raise exception 'Non autorisé'; end if;
  select jsonb_build_object(
    'days', (select jsonb_agg(jsonb_build_object(
        'day', d::date,
        'users', (select count(*) from profiles where created_at::date = d::date),
        'trips', (select count(*) from trips where created_at::date = d::date),
        'requests', (select count(*) from shipment_requests where created_at::date = d::date)) order by d)
      from generate_series(current_date - 6, current_date, interval '1 day') d),
    'week', jsonb_build_object(
      'users', (select count(*) from profiles where created_at >= now() - interval '7 days'),
      'users_prev', (select count(*) from profiles where created_at >= now() - interval '14 days' and created_at < now() - interval '7 days'),
      'trips', (select count(*) from trips where created_at >= now() - interval '7 days'),
      'trips_prev', (select count(*) from trips where created_at >= now() - interval '14 days' and created_at < now() - interval '7 days'),
      'requests', (select count(*) from shipment_requests where created_at >= now() - interval '7 days'),
      'requests_prev', (select count(*) from shipment_requests where created_at >= now() - interval '14 days' and created_at < now() - interval '7 days'),
      'gp_validated', (select count(*) from admin_audit_log where action = 'gp_approve' and created_at >= now() - interval '7 days'),
      'gp_validated_prev', (select count(*) from admin_audit_log where action = 'gp_approve' and created_at >= now() - interval '14 days' and created_at < now() - interval '7 days')),
    'recent', coalesce((select jsonb_agg(e order by e->>'at' desc) from (
        select jsonb_build_object('kind', l.action, 'who', p.full_name, 'at', l.created_at, 'user_id', l.target_user) as e
        from admin_audit_log l left join profiles p on p.id = l.target_user
        where l.action in ('gp_submitted', 'gp_resubmitted', 'gp_approve', 'gp_reject')
        order by l.created_at desc limit 6
      ) a), '[]'::jsonb),
    'reports_open', (select count(*) from reports where status = 'open')
  ) into v;
  return v;
end;
$$;

-- ---------- Droits d'appel ----------
revoke execute on function mark_conversation_read(uuid) from public, anon;
revoke execute on function unread_messages() from public, anon;
revoke execute on function report_trip(uuid, text, text) from public, anon;
revoke execute on function gp_stats() from public, anon;
revoke execute on function gp_clients() from public, anon;
revoke execute on function admin_activity() from public, anon;
grant execute on function mark_conversation_read(uuid) to authenticated;
grant execute on function unread_messages() to authenticated;
grant execute on function report_trip(uuid, text, text) to authenticated;
grant execute on function gp_stats() to authenticated;
grant execute on function gp_clients() to authenticated;
grant execute on function admin_activity() to authenticated;
