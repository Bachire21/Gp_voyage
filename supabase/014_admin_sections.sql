-- GP VOYAGE · 014 : sections Administration (Utilisateurs, Annonces GP, Demandes de colis, Paramètres)
-- Dépend de 008 et 009. Peut être exécuté plusieurs fois sans danger. Toutes les fonctions sont réservées aux administrateurs.

create or replace function admin_users_list(p_q text default null, p_type text default null, p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  return coalesce((
    select jsonb_agg(x order by x->>'created_at' desc) from (
      select jsonb_build_object(
        'id', p.id, 'full_name', p.full_name, 'email', u.email, 'role', p.role::text,
        'account_type', p.account_type, 'verification', p.verification::text,
        'avatar_path', p.avatar_path, 'avatar_url', p.avatar_url, 'created_at', p.created_at) as x
      from profiles p join auth.users u on u.id = p.id
      where (p_q is null or btrim(p_q) = '' or p.full_name ilike '%' || btrim(p_q) || '%' or u.email ilike '%' || btrim(p_q) || '%')
        and (p_type is null or p_type = '' or
             (p_type = 'admin' and p.role::text = 'admin') or
             (p_type = 'gp' and p.account_type = 'gp' and p.role::text <> 'admin') or
             (p_type = 'client' and p.account_type <> 'gp' and p.role::text <> 'admin'))
      order by p.created_at desc
      limit least(greatest(coalesce(p_limit, 100), 1), 300)
    ) q), '[]'::jsonb);
end $$;

create or replace function admin_trips_list(p_status text default null, p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  return coalesce((
    select jsonb_agg(x order by x->>'created_at' desc) from (
      select jsonb_build_object(
        'id', t.id, 'from_city', t.from_city, 'to_city', t.to_city, 'flight_date', t.flight_date,
        'kg_total', t.kg_total, 'kg_left', t.kg_left, 'price_per_kg', t.price_per_kg, 'currency', t.currency::text,
        'status', t.status::text, 'created_at', t.created_at, 'traveler_id', t.traveler_id, 'traveler_name', p.full_name,
        'reports_open', (select count(*) from reports r where r.trip_id = t.id and r.status = 'open'),
        'requests_active', (select count(*) from shipment_requests s where s.trip_id = t.id and s.status::text in ('pending','accepted','paid','handed_over','picked_up','in_transit','arrived'))) as x
      from trips t join profiles p on p.id = t.traveler_id
      where (p_status is null or p_status = '' or t.status::text = p_status)
      order by t.created_at desc
      limit least(greatest(coalesce(p_limit, 100), 1), 300)
    ) q), '[]'::jsonb);
end $$;

-- Retire une annonce du site (statut « annulée »), avec motif obligatoire, refusée s'il reste des colis en cours.
create or replace function admin_trip_cancel(p_trip uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  if char_length(v_reason) < 3 then raise exception 'Le motif est obligatoire'; end if;
  if char_length(v_reason) > 300 then raise exception 'Motif : 300 caractères maximum'; end if;
  if not exists (select 1 from trips where id = p_trip and status::text = 'open') then raise exception 'Annonce introuvable ou déjà retirée'; end if;
  if exists (select 1 from shipment_requests where trip_id = p_trip and status::text in ('pending','accepted','paid','handed_over','picked_up','in_transit','arrived')) then
    raise exception 'Des colis sont en cours sur cette annonce : impossible de la retirer';
  end if;
  update trips set status = 'cancelled' where id = p_trip;
  insert into admin_audit_log (actor_id, action, target_user, details)
  values (auth.uid(), 'trip_cancelled', (select traveler_id from trips where id = p_trip), jsonb_build_object('trip', p_trip, 'reason', v_reason));
end $$;

create or replace function admin_requests_list(p_group text default null, p_limit int default 100)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  return coalesce((
    select jsonb_agg(x order by x->>'created_at' desc) from (
      select jsonb_build_object(
        'id', s.id, 'status', s.status::text, 'from_city', s.from_city, 'to_city', s.to_city, 'weight_kg', s.weight_kg,
        'transport_price', s.transport_price, 'currency', s.currency::text, 'created_at', s.created_at,
        'sender_name', sp.full_name, 'gp_name', gp.full_name) as x
      from shipment_requests s
      join profiles sp on sp.id = s.sender_id
      left join trips t on t.id = s.trip_id
      left join profiles gp on gp.id = t.traveler_id
      where (p_group is null or p_group = '' or
             (p_group = 'wait' and s.status::text in ('pending','awaiting_gp','proposals_received','accepted','paid')) or
             (p_group = 'move' and s.status::text in ('handed_over','picked_up','in_transit','arrived')) or
             (p_group = 'done' and s.status::text in ('delivered','closed')) or
             (p_group = 'issue' and s.status::text in ('disputed','refused','cancelled')))
      order by s.created_at desc
      limit least(greatest(coalesce(p_limit, 100), 1), 300)
    ) q), '[]'::jsonb);
end $$;

create or replace function admin_settings_get() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  return jsonb_build_object('gp_docs_required', docs_required());
end $$;

create or replace function admin_set_gp_docs_required(p_value boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  if p_value is null then raise exception 'Valeur invalide'; end if;
  insert into app_settings (key, value) values ('gp_docs_required', case when p_value then 'true' else 'false' end)
  on conflict (key) do update set value = excluded.value;
  insert into admin_audit_log (actor_id, action, details) values (auth.uid(), 'setting_docs_required', jsonb_build_object('value', p_value));
end $$;

revoke all on function admin_users_list(text, text, int) from public, anon;
revoke all on function admin_trips_list(text, int) from public, anon;
revoke all on function admin_trip_cancel(uuid, text) from public, anon;
revoke all on function admin_requests_list(text, int) from public, anon;
revoke all on function admin_settings_get() from public, anon;
revoke all on function admin_set_gp_docs_required(boolean) from public, anon;
grant execute on function admin_users_list(text, text, int) to authenticated;
grant execute on function admin_trips_list(text, int) to authenticated;
grant execute on function admin_trip_cancel(uuid, text) to authenticated;
grant execute on function admin_requests_list(text, int) to authenticated;
grant execute on function admin_settings_get() to authenticated;
grant execute on function admin_set_gp_docs_required(boolean) to authenticated;
