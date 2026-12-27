-- GP VOYAGE – 020 : événements et annonces dans l'application, coordonnées d'assistance, message de maintenance.
-- À coller dans Supabase > SQL Editor (traduction du navigateur désactivée), après 014. Relançable sans risque.

-- ---------- Événements (Noël, Magal de Touba, Tabaski, annonces…) ----------
create table if not exists app_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 80),
  message text not null check (char_length(message) between 3 and 400),
  kind text not null default 'event' check (kind in ('event', 'info', 'alert')),
  emoji text check (emoji is null or char_length(emoji) <= 8),
  link_url text check (link_url is null or link_url ~ '^(/[^/]|/$|https://)'),
  audience text not null default 'all' check (audience in ('all', 'client', 'gp')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  active boolean not null default true,
  created_by uuid references profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
alter table app_events enable row level security;
revoke insert, update, delete on app_events from anon, authenticated;
grant select on app_events to anon, authenticated;
drop policy if exists events_read on app_events;
-- Tout le monde lit les événements en cours et actifs ; les administrateurs lisent tout.
create policy events_read on app_events for select to anon, authenticated
  using ((active and starts_at <= now() and ends_at >= now()) or is_admin());

create or replace function admin_event_save(p_id uuid, p_title text, p_message text, p_kind text, p_emoji text, p_link text, p_audience text, p_starts timestamptz, p_ends timestamptz, p_active boolean)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid := p_id;
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  if coalesce(trim(p_link), '') <> '' and trim(p_link) !~ '^(/[^/]|/$|https://)' then raise exception 'Le lien doit commencer par / (page de l''application) ou https://'; end if;
  if p_starts is null or p_ends is null or p_ends <= p_starts then raise exception 'La date de fin doit être après la date de début'; end if;
  if v_id is null then
    insert into app_events (title, message, kind, emoji, link_url, audience, starts_at, ends_at, active, created_by)
    values (trim(p_title), trim(p_message), coalesce(p_kind, 'event'), nullif(trim(coalesce(p_emoji, '')), ''), nullif(trim(coalesce(p_link, '')), ''), coalesce(p_audience, 'all'), p_starts, p_ends, coalesce(p_active, true), auth.uid())
    returning id into v_id;
  else
    update app_events set title = trim(p_title), message = trim(p_message), kind = coalesce(p_kind, 'event'), emoji = nullif(trim(coalesce(p_emoji, '')), ''),
      link_url = nullif(trim(coalesce(p_link, '')), ''), audience = coalesce(p_audience, 'all'), starts_at = p_starts, ends_at = p_ends, active = coalesce(p_active, true)
    where id = v_id;
    if not found then raise exception 'Événement introuvable'; end if;
  end if;
  insert into admin_audit_log (actor_id, action, details) values (auth.uid(), 'event_saved', jsonb_build_object('event', v_id, 'title', trim(p_title)));
  return v_id;
end $$;

create or replace function admin_event_delete(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  delete from app_events where id = p_id;
  insert into admin_audit_log (actor_id, action, details) values (auth.uid(), 'event_deleted', jsonb_build_object('event', p_id));
end $$;

-- ---------- Réglages d'affichage : coordonnées d'assistance + message de maintenance ----------
-- Lecture publique (aide, conditions, bandeau) : uniquement ces clés.
create or replace function public_settings() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb)
  from app_settings where key in ('support_email', 'support_phone', 'support_whatsapp', 'notice_message');
$$;
revoke all on function public_settings() from public;
grant execute on function public_settings() to anon, authenticated;

create or replace function admin_settings_save(p_email text, p_phone text, p_whatsapp text, p_notice text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_email text := trim(coalesce(p_email, ''));
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[\s.\-]', '', 'g');
  v_wa text := regexp_replace(coalesce(p_whatsapp, ''), '[\s.\-]', '', 'g');
  v_notice text := trim(coalesce(p_notice, ''));
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  if v_email <> '' and v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Adresse e-mail d''assistance invalide'; end if;
  if v_phone <> '' and v_phone !~ '^\+[0-9]{8,15}$' then raise exception 'Téléphone d''assistance invalide (format +212… ou +221…)'; end if;
  if v_wa <> '' and v_wa !~ '^\+[0-9]{8,15}$' then raise exception 'Numéro WhatsApp invalide (format +212… ou +221…)'; end if;
  if char_length(v_notice) > 300 then raise exception 'Message trop long (300 caractères maximum)'; end if;
  insert into app_settings (key, value) values ('support_email', v_email), ('support_phone', v_phone), ('support_whatsapp', v_wa), ('notice_message', v_notice)
  on conflict (key) do update set value = excluded.value;
  insert into admin_audit_log (actor_id, action, details) values (auth.uid(), 'settings_saved', jsonb_build_object('support_email', v_email <> '', 'support_phone', v_phone <> '', 'support_whatsapp', v_wa <> '', 'notice', v_notice <> ''));
end $$;

revoke all on function admin_event_save(uuid, text, text, text, text, text, text, timestamptz, timestamptz, boolean) from public, anon;
revoke all on function admin_event_delete(uuid) from public, anon;
revoke all on function admin_settings_save(text, text, text, text) from public, anon;
grant execute on function admin_event_save(uuid, text, text, text, text, text, text, timestamptz, timestamptz, boolean) to authenticated;
grant execute on function admin_event_delete(uuid) to authenticated;
grant execute on function admin_settings_save(text, text, text, text) to authenticated;
