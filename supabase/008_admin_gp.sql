-- GP VOYAGE – 008 : espace Administrateur, validation des comptes GP, journal des décisions.
-- À exécuter APRÈS 007_mode_b.sql. Peut être relancé sans danger.
-- Toutes les décisions passent par des fonctions serveur qui vérifient le rôle administrateur dans la base.

-- ---------- Statut d'un dossier GP ----------
do $$ begin
  create type gp_status as enum ('pending', 'in_review', 'needs_info', 'approved', 'rejected');
exception when duplicate_object then null; end $$;

-- ---------- Dossier professionnel du candidat GP ----------
create table if not exists gp_profiles (
  user_id uuid primary key references profiles (id) on delete cascade,
  kind text not null check (kind in ('independent', 'company_member')),
  business_name text check (business_name is null or length(business_name) <= 80),
  company_name text check (company_name is null or length(company_name) <= 80),
  manager_email text check (manager_email is null or length(manager_email) <= 120),
  bio_pro text not null check (length(bio_pro) between 20 and 1000),
  status gp_status not null default 'pending',
  admin_message text,
  decided_by uuid references profiles (id) on delete set null,
  decided_at timestamptz,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table gp_profiles enable row level security;
revoke insert, update, delete on gp_profiles from anon, authenticated;
drop policy if exists gp_profiles_read on gp_profiles;
create policy gp_profiles_read on gp_profiles for select to authenticated using (user_id = auth.uid() or is_admin());

-- ---------- Journal d'audit de l'administration (lecture : administrateurs uniquement) ----------
create table if not exists admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles (id) on delete set null,
  action text not null,
  target_user uuid references profiles (id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists audit_target_idx on admin_audit_log (target_user, created_at);
alter table admin_audit_log enable row level security;
revoke insert, update, delete on admin_audit_log from anon, authenticated;
drop policy if exists audit_read on admin_audit_log;
create policy audit_read on admin_audit_log for select to authenticated using (is_admin());

-- ---------- Notifications de compte ----------
alter table notifications drop constraint if exists notifications_category_check;
alter table notifications add constraint notifications_category_check check (category in ('parcels', 'bookings', 'account'));

-- ---------- Règles : seuls les comptes GP déposent un dossier, et seulement via gp_submit() ----------
drop policy if exists idcheck_insert_own on identity_checks;
revoke insert on identity_checks from anon, authenticated;

drop policy if exists trips_insert on trips;
create policy trips_insert on trips for insert to authenticated
  with check (
    traveler_id = auth.uid()
    and exists (select 1 from profiles where id = auth.uid() and verification = 'approved' and account_type = 'gp')
  );

-- L'ancienne décision d'identité est désactivée : toute décision passe par admin_gp_decide()
create or replace function approve_identity(p_check uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  raise exception 'Utilisez la validation des comptes GP de l''espace administration';
end;
$$;

-- ---------- Le candidat dépose ou complète son dossier ----------
create or replace function gp_submit(
  p_kind text, p_business text, p_company text, p_manager_email text, p_bio text,
  p_id_path text default null, p_selfie_path text default null, p_ticket_path text default null
) returns void
language plpgsql security definer set search_path = public as $$
declare
  g gp_profiles%rowtype;
  v_uid uuid := auth.uid();
  v_first boolean;
  v_has_docs boolean := p_id_path is not null or p_selfie_path is not null or p_ticket_path is not null;
  v_path text;
  a record;
begin
  if v_uid is null then raise exception 'Connexion requise'; end if;
  if not exists (select 1 from profiles where id = v_uid and account_type = 'gp') then
    raise exception 'Réservé aux comptes Travailleur GP';
  end if;
  if p_kind not in ('independent', 'company_member') then raise exception 'Type de GP invalide'; end if;
  p_business := nullif(trim(p_business), ''); p_company := nullif(trim(p_company), ''); p_manager_email := nullif(lower(trim(p_manager_email)), '');
  p_bio := trim(coalesce(p_bio, ''));
  if length(p_bio) < 20 or length(p_bio) > 1000 then raise exception 'Présentation : 20 à 1000 caractères'; end if;
  if p_business is not null and length(p_business) > 80 then raise exception 'Nom professionnel trop long'; end if;
  if p_kind = 'company_member' then
    if p_company is null or length(p_company) < 2 or length(p_company) > 80 then raise exception 'Indiquez le nom de l''entreprise'; end if;
    if p_manager_email is null or p_manager_email !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' or length(p_manager_email) > 120 then
      raise exception 'Indiquez l''e-mail du responsable de l''entreprise';
    end if;
  else
    p_company := null; p_manager_email := null;
  end if;

  select * into g from gp_profiles where user_id = v_uid for update;
  v_first := not found;
  if not v_first and g.status <> 'needs_info' then raise exception 'Votre dossier ne peut plus être modifié'; end if;
  if v_first and (p_id_path is null or p_selfie_path is null) then
    raise exception 'La pièce d''identité et le selfie sont obligatoires';
  end if;
  foreach v_path in array array[p_id_path, p_selfie_path, p_ticket_path] loop
    if v_path is not null then
      if v_path !~ ('^' || v_uid::text || '/[A-Za-z0-9._-]{1,80}$') then raise exception 'Document invalide'; end if;
      if not exists (select 1 from storage.objects where bucket_id = 'identity' and name = v_path) then
        raise exception 'Document introuvable : réessayez l''envoi';
      end if;
    end if;
  end loop;

  if v_first then
    insert into gp_profiles (user_id, kind, business_name, company_name, manager_email, bio_pro)
    values (v_uid, p_kind, p_business, p_company, p_manager_email, p_bio);
  else
    update gp_profiles set kind = p_kind, business_name = p_business, company_name = p_company,
      manager_email = p_manager_email, bio_pro = p_bio, status = 'pending', admin_message = null,
      submitted_at = now(), updated_at = now() where user_id = v_uid;
  end if;
  if v_has_docs then
    insert into identity_checks (user_id, id_doc_path, selfie_path, ticket_path, status)
    values (v_uid, p_id_path, p_selfie_path, p_ticket_path, 'pending');
  end if;
  insert into admin_audit_log (actor_id, action, target_user, details)
  values (v_uid, case when v_first then 'gp_submitted' else 'gp_resubmitted' end, v_uid, jsonb_build_object('kind', p_kind));
  for a in select id from profiles where role = 'admin' loop
    perform notify(a.id, null, 'gp_application', 'account',
      case when v_first then 'Nouveau dossier GP à examiner' else 'Dossier GP complété' end,
      (select full_name from profiles where id = v_uid));
  end loop;
end;
$$;

-- ---------- Administration : fonctions réservées au rôle admin ----------
create or replace function admin_dashboard() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Non autorisé'; end if;
  return jsonb_build_object(
    'users_total', (select count(*) from profiles),
    'clients', (select count(*) from profiles where account_type = 'client' and role = 'user'),
    'gps_approved', (select count(*) from gp_profiles where status = 'approved'),
    'gp_pending', (select count(*) from gp_profiles where status = 'pending'),
    'gp_in_review', (select count(*) from gp_profiles where status = 'in_review'),
    'gp_needs_info', (select count(*) from gp_profiles where status = 'needs_info'),
    'gp_rejected', (select count(*) from gp_profiles where status = 'rejected'),
    'trips_open', (select count(*) from trips where status = 'open'),
    'requests_total', (select count(*) from shipment_requests),
    'requests_open', (select count(*) from shipment_requests where status::text in ('awaiting_gp', 'proposals_received')),
    'requests_active', (select count(*) from shipment_requests where status::text in ('pending', 'accepted', 'paid', 'picked_up', 'handed_over', 'in_transit', 'arrived')),
    'requests_delivered', (select count(*) from shipment_requests where status::text in ('delivered', 'closed')),
    'reports_open', (select count(*) from reports where status = 'open')
  );
end;
$$;

create or replace function admin_gp_list(p_status text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if not is_admin() then raise exception 'Non autorisé'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'user_id', g.user_id, 'full_name', p.full_name, 'avatar_path', p.avatar_path, 'avatar_url', p.avatar_url,
      'kind', g.kind, 'business_name', g.business_name, 'company_name', g.company_name, 'status', g.status,
      'submitted_at', g.submitted_at, 'city', pp.city, 'country', pp.country) order by g.submitted_at desc), '[]'::jsonb)
    into v
  from gp_profiles g
  join profiles p on p.id = g.user_id
  left join profile_private pp on pp.user_id = g.user_id
  where p_status is null or g.status::text = p_status;
  return v;
end;
$$;

create or replace function admin_gp_detail(p_user uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if not is_admin() then raise exception 'Non autorisé'; end if;
  select jsonb_build_object(
    'user_id', g.user_id, 'full_name', p.full_name, 'avatar_path', p.avatar_path, 'avatar_url', p.avatar_url,
    'first_name', pp.first_name, 'last_name', pp.last_name, 'email', u.email, 'phone', pp.phone,
    'country', pp.country, 'city', pp.city, 'member_since', p.created_at,
    'kind', g.kind, 'business_name', g.business_name, 'company_name', g.company_name, 'manager_email', g.manager_email,
    'bio_pro', g.bio_pro, 'status', g.status, 'admin_message', g.admin_message,
    'submitted_at', g.submitted_at, 'decided_at', g.decided_at,
    'decided_by_name', (select full_name from profiles where id = g.decided_by),
    'documents', (select jsonb_build_object('id_doc_path', c.id_doc_path, 'selfie_path', c.selfie_path,
                    'ticket_path', c.ticket_path, 'sent_at', c.created_at)
                  from identity_checks c where c.user_id = g.user_id order by c.created_at desc limit 1),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('action', l.action, 'message', l.details ->> 'message',
                    'admin', (select full_name from profiles where id = l.actor_id), 'at', l.created_at) order by l.created_at desc), '[]'::jsonb)
                from admin_audit_log l where l.target_user = g.user_id)
  ) into v
  from gp_profiles g
  join profiles p on p.id = g.user_id
  left join profile_private pp on pp.user_id = g.user_id
  left join auth.users u on u.id = g.user_id
  where g.user_id = p_user;
  if v is null then raise exception 'Dossier introuvable'; end if;
  return v;
end;
$$;

create or replace function admin_gp_start_review(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g gp_profiles%rowtype;
begin
  if not is_admin() then raise exception 'Non autorisé'; end if;
  select * into g from gp_profiles where user_id = p_user for update;
  if not found then raise exception 'Dossier introuvable'; end if;
  if g.status <> 'pending' then raise exception 'Ce dossier n''est plus en attente'; end if;
  update gp_profiles set status = 'in_review', updated_at = now() where user_id = p_user;
  insert into admin_audit_log (actor_id, action, target_user) values (auth.uid(), 'gp_review_started', p_user);
end;
$$;

-- Décision : approve | reject | request_info (motif ou message obligatoire hors validation)
create or replace function admin_gp_decide(p_user uuid, p_decision text, p_message text default null) returns void
language plpgsql security definer set search_path = public as $$
declare
  g gp_profiles%rowtype;
  c identity_checks%rowtype;
  v_msg text := nullif(trim(coalesce(p_message, '')), '');
begin
  if not is_admin() then raise exception 'Non autorisé'; end if;
  if p_decision not in ('approve', 'reject', 'request_info') then raise exception 'Décision inconnue'; end if;
  if v_msg is not null and length(v_msg) > 500 then raise exception 'Message trop long (500 caractères maximum)'; end if;
  select * into g from gp_profiles where user_id = p_user for update;
  if not found then raise exception 'Dossier introuvable'; end if;
  if g.status in ('approved', 'rejected') then raise exception 'Ce dossier a déjà reçu une décision définitive'; end if;
  select * into c from identity_checks where user_id = p_user order by created_at desc limit 1 for update;

  if p_decision = 'approve' then
    if g.status = 'needs_info' then raise exception 'Le candidat doit d''abord renvoyer son dossier complété'; end if;
    if not found or c.id_doc_path is null or c.selfie_path is null then
      raise exception 'Impossible de valider : pièce d''identité ou selfie non transmis';
    end if;
    update gp_profiles set status = 'approved', admin_message = null, decided_by = auth.uid(), decided_at = now(), updated_at = now() where user_id = p_user;
    update profiles set verification = 'approved' where id = p_user;
    update identity_checks set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now() where id = c.id;
    perform notify(p_user, null, 'gp_decision', 'account', 'Votre compte GP est validé', 'Vous pouvez publier des trajets.');
  elsif p_decision = 'reject' then
    if v_msg is null or length(v_msg) < 5 then raise exception 'Indiquez le motif du refus'; end if;
    update gp_profiles set status = 'rejected', admin_message = v_msg, decided_by = auth.uid(), decided_at = now(), updated_at = now() where user_id = p_user;
    update profiles set verification = 'rejected' where id = p_user;
    if c.id is not null then update identity_checks set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now() where id = c.id; end if;
    perform notify(p_user, null, 'gp_decision', 'account', 'Votre dossier GP a été refusé', v_msg);
  else
    if g.status = 'needs_info' then raise exception 'Un complément a déjà été demandé'; end if;
    if v_msg is null or length(v_msg) < 5 then raise exception 'Précisez les informations demandées'; end if;
    update gp_profiles set status = 'needs_info', admin_message = v_msg, updated_at = now() where user_id = p_user;
    perform notify(p_user, null, 'gp_decision', 'account', 'Informations complémentaires demandées', v_msg);
  end if;
  insert into admin_audit_log (actor_id, action, target_user, details)
  values (auth.uid(), 'gp_' || p_decision, p_user, jsonb_build_object('message', v_msg));
end;
$$;

-- Attribution du rôle administrateur (jamais depuis l'inscription ni Google)
create or replace function set_admin_role(p_user uuid, p_admin boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Non autorisé'; end if;
  if not exists (select 1 from profiles where id = p_user) then raise exception 'Utilisateur introuvable'; end if;
  if not p_admin then
    if p_user = auth.uid() then raise exception 'Vous ne pouvez pas retirer votre propre rôle'; end if;
    if (select count(*) from profiles where role = 'admin') <= 1 then raise exception 'Il doit rester au moins un administrateur'; end if;
  end if;
  update profiles set role = case when p_admin then 'admin'::user_role else 'user'::user_role end where id = p_user;
  insert into admin_audit_log (actor_id, action, target_user, details)
  values (auth.uid(), case when p_admin then 'admin_granted' else 'admin_revoked' end, p_user, '{}'::jsonb);
end;
$$;

-- ---------- Droits d'appel ----------
revoke execute on function gp_submit(text, text, text, text, text, text, text, text) from public, anon;
revoke execute on function admin_dashboard() from public, anon;
revoke execute on function admin_gp_list(text) from public, anon;
revoke execute on function admin_gp_detail(uuid) from public, anon;
revoke execute on function admin_gp_start_review(uuid) from public, anon;
revoke execute on function admin_gp_decide(uuid, text, text) from public, anon;
revoke execute on function set_admin_role(uuid, boolean) from public, anon;
grant execute on function gp_submit(text, text, text, text, text, text, text, text) to authenticated;
grant execute on function admin_dashboard() to authenticated;
grant execute on function admin_gp_list(text) to authenticated;
grant execute on function admin_gp_detail(uuid) to authenticated;
grant execute on function admin_gp_start_review(uuid) to authenticated;
grant execute on function admin_gp_decide(uuid, text, text) to authenticated;
grant execute on function set_admin_role(uuid, boolean) to authenticated;

-- ---------- Reprise de l'existant (données réelles) ----------
-- Les comptes déjà vérifiés ou en attente deviennent des comptes GP avec un dossier cohérent.
update profiles set account_type = 'gp' where verification in ('approved', 'pending') and account_type <> 'gp' and role = 'user';
insert into gp_profiles (user_id, kind, bio_pro, status, decided_at, submitted_at)
select p.id, 'independent', 'Dossier repris avant la mise en place de la validation GP.',
       case when p.verification = 'approved' then 'approved'::gp_status else 'pending'::gp_status end,
       case when p.verification = 'approved' then now() end,
       coalesce((select min(c.created_at) from identity_checks c where c.user_id = p.id), p.created_at)
from profiles p
where p.verification in ('approved', 'pending') and p.account_type = 'gp' and p.role = 'user'
  and not exists (select 1 from gp_profiles g where g.user_id = p.id);
