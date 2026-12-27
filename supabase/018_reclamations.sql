-- GP VOYAGE – 018 : réponse de l'équipe aux réclamations.
-- À coller dans Supabase > SQL Editor (traduction du navigateur désactivée). Relançable sans risque.

alter table reports add column if not exists resolution_note text;
alter table reports add column if not exists resolved_at timestamptz;
alter table reports add column if not exists resolved_by uuid references profiles (id) on delete set null;

-- L'auteur peut lire sa propre réclamation (statut + réponse) ; les admins lisent tout.
alter table reports enable row level security;
drop policy if exists reports_read_own on reports;
create policy reports_read_own on reports for select to authenticated using (author_id = auth.uid() or is_admin());

-- Clôture d'une réclamation : administrateur seul, réponse obligatoire, journalisée, auteur notifié.
create or replace function admin_report_resolve(p_report uuid, p_note text)
returns void language plpgsql security definer set search_path = public as $$
declare
  r reports%rowtype;
  v_note text := trim(coalesce(p_note, ''));
begin
  if not is_admin() then raise exception 'Réservé aux administrateurs'; end if;
  if char_length(v_note) < 3 then raise exception 'Écrivez une réponse pour le client'; end if;
  if char_length(v_note) > 1000 then raise exception 'Réponse trop longue (1000 caractères maximum)'; end if;
  select * into r from reports where id = p_report for update;
  if not found then raise exception 'Signalement introuvable'; end if;
  if r.status <> 'open' then raise exception 'Ce signalement est déjà traité'; end if;
  update reports set status = 'closed', resolution_note = v_note, resolved_at = now(), resolved_by = auth.uid() where id = p_report;
  insert into admin_audit_log (actor_id, action, target_user, details)
  values (auth.uid(), 'report_resolved', r.author_id, jsonb_build_object('report', p_report, 'request', r.request_id, 'trip', r.trip_id, 'note', v_note));
  if r.request_id is not null then
    perform notify(r.author_id, r.request_id, 'report_answered', 'parcels', 'L''équipe a répondu à votre réclamation', v_note);
  end if;
end $$;
revoke execute on function admin_report_resolve(uuid, text) from public, anon;
grant execute on function admin_report_resolve(uuid, text) to authenticated;
