-- GP VOYAGE · 009 : documents d'identité facultatifs pendant la phase de test
-- Réglage unique : pour les rendre de nouveau obligatoires avant l'ouverture au public, exécuter :
--   update app_settings set value = 'true' where key = 'gp_docs_required';
-- Peut être exécuté plusieurs fois sans danger.

create table if not exists app_settings (
  key text primary key,
  value text not null
);
alter table app_settings enable row level security;
-- aucune règle de lecture/écriture publique : seules les fonctions du serveur y accèdent
insert into app_settings (key, value) values ('gp_docs_required', 'false') on conflict (key) do nothing;

create or replace function docs_required() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'true' from app_settings where key = 'gp_docs_required'), true);
$$;
revoke execute on function docs_required() from public, anon;
grant execute on function docs_required() to authenticated;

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
  if v_first and docs_required() and (p_id_path is null or p_selfie_path is null) then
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
    if docs_required() and (not found or c.id_doc_path is null or c.selfie_path is null) then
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

revoke execute on function gp_submit(text, text, text, text, text, text, text, text) from public, anon;
revoke execute on function admin_gp_decide(uuid, text, text) from public, anon;
grant execute on function gp_submit(text, text, text, text, text, text, text, text) to authenticated;
grant execute on function admin_gp_decide(uuid, text, text) to authenticated;
