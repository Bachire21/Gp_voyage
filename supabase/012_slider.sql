-- GP VOYAGE · 012 : bannière d'accueil défilante, gérée par l'administrateur
-- Peut être exécuté plusieurs fois sans danger.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

-- Seul un administrateur peut envoyer ou supprimer des fichiers ; la lecture est publique (bucket public).
drop policy if exists site_media_admin_insert on storage.objects;
create policy site_media_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'site-media' and is_admin());
drop policy if exists site_media_admin_delete on storage.objects;
create policy site_media_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'site-media' and is_admin());

create table if not exists home_slides (
  id uuid primary key default gen_random_uuid(),
  image_path text not null,
  title text not null default '' check (char_length(title) <= 80),
  subtitle text not null default '' check (char_length(subtitle) <= 200),
  cta_label text not null default '' check (char_length(cta_label) <= 30),
  cta_href text not null default '' check (cta_href = '' or cta_href ~ '^(/[^/]|/$|https://)'),
  position int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table home_slides enable row level security;
revoke insert, update, delete on home_slides from anon, authenticated;
drop policy if exists slides_read on home_slides;
create policy slides_read on home_slides for select to anon, authenticated using (active or is_admin());

create or replace function admin_slide_save(
  p_id uuid, p_path text, p_title text, p_subtitle text, p_cta_label text, p_cta_href text, p_active boolean
) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  p_title := btrim(coalesce(p_title, '')); p_subtitle := btrim(coalesce(p_subtitle, ''));
  p_cta_label := btrim(coalesce(p_cta_label, '')); p_cta_href := btrim(coalesce(p_cta_href, ''));
  if char_length(p_title) > 80 then raise exception 'Titre : 80 caractères maximum'; end if;
  if char_length(p_subtitle) > 200 then raise exception 'Sous-titre : 200 caractères maximum'; end if;
  if char_length(p_cta_label) > 30 then raise exception 'Bouton : 30 caractères maximum'; end if;
  if p_cta_href <> '' and p_cta_href !~ '^(/[^/]|/$|https://)' then
    raise exception 'Lien invalide : commencez par / (page du site) ou https://';
  end if;
  if (p_cta_label = '') <> (p_cta_href = '') then
    raise exception 'Renseignez le texte ET le lien du bouton, ou aucun des deux';
  end if;
  if p_id is null then
    if p_path is null or p_path !~ '^slides/[a-z0-9-]{1,40}\.(jpg|png|webp)$' then raise exception 'Image invalide'; end if;
    if not exists (select 1 from storage.objects where bucket_id = 'site-media' and name = p_path) then
      raise exception 'Image introuvable : réessayez l''envoi';
    end if;
    insert into home_slides (image_path, title, subtitle, cta_label, cta_href, active, position)
    values (p_path, p_title, p_subtitle, p_cta_label, p_cta_href, coalesce(p_active, true),
            coalesce((select max(position) + 1 from home_slides), 0))
    returning id into v_id;
    insert into admin_audit_log (actor_id, action, details) values (auth.uid(), 'slide_create', jsonb_build_object('slide', v_id));
  else
    if not exists (select 1 from home_slides where id = p_id) then raise exception 'Diapositive introuvable'; end if;
    if p_path is not null then
      if p_path !~ '^slides/[a-z0-9-]{1,40}\.(jpg|png|webp)$' then raise exception 'Image invalide'; end if;
      if not exists (select 1 from storage.objects where bucket_id = 'site-media' and name = p_path) then
        raise exception 'Image introuvable : réessayez l''envoi';
      end if;
    end if;
    update home_slides set image_path = coalesce(p_path, image_path), title = p_title, subtitle = p_subtitle,
      cta_label = p_cta_label, cta_href = p_cta_href, active = coalesce(p_active, active), updated_at = now()
    where id = p_id;
    v_id := p_id;
    insert into admin_audit_log (actor_id, action, details) values (auth.uid(), 'slide_update', jsonb_build_object('slide', v_id));
  end if;
  return v_id;
end $$;

-- Supabase interdit de supprimer directement dans storage.objects (il faut passer par l'API de stockage) :
-- la fonction supprime donc seulement la ligne et renvoie le chemin ; l'application retire ensuite le fichier.
drop function if exists admin_slide_delete(uuid);
create or replace function admin_slide_delete(p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare v_path text;
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  delete from home_slides where id = p_id returning image_path into v_path;
  if v_path is null then raise exception 'Diapositive introuvable'; end if;
  insert into admin_audit_log (actor_id, action, details) values (auth.uid(), 'slide_delete', jsonb_build_object('slide', p_id));
  return v_path;
end $$;

-- p_dir : -1 = monter, 1 = descendre. Renumérote proprement toutes les positions.
create or replace function admin_slide_move(p_id uuid, p_dir int) returns void
language plpgsql security definer set search_path = public as $$
declare ids uuid[]; i int;
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  if p_dir not in (-1, 1) then raise exception 'Direction invalide'; end if;
  select array_agg(id order by position, created_at) into ids from home_slides;
  i := array_position(ids, p_id);
  if i is null then raise exception 'Diapositive introuvable'; end if;
  if i + p_dir >= 1 and i + p_dir <= array_length(ids, 1) then
    ids[i] := ids[i + p_dir]; ids[i + p_dir] := p_id;
  end if;
  for i in 1 .. array_length(ids, 1) loop
    update home_slides set position = i where id = ids[i];
  end loop;
end $$;

create or replace function admin_slider_interval(p_seconds int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Accès réservé aux administrateurs'; end if;
  if p_seconds not between 10 and 15 then raise exception 'La durée doit être comprise entre 10 et 15 secondes'; end if;
  insert into site_settings (key, value, updated_by) values ('home_slider', jsonb_build_object('seconds', p_seconds), auth.uid())
  on conflict (key) do update set value = excluded.value, updated_by = auth.uid(), updated_at = now();
  insert into admin_audit_log (actor_id, action, details) values (auth.uid(), 'slider_interval', jsonb_build_object('seconds', p_seconds));
end $$;

revoke all on function admin_slide_save(uuid, text, text, text, text, text, boolean) from public, anon;
revoke all on function admin_slide_delete(uuid) from public, anon;
revoke all on function admin_slide_move(uuid, int) from public, anon;
revoke all on function admin_slider_interval(int) from public, anon;
grant execute on function admin_slide_save(uuid, text, text, text, text, text, boolean) to authenticated;
grant execute on function admin_slide_delete(uuid) to authenticated;
grant execute on function admin_slide_move(uuid, int) to authenticated;
grant execute on function admin_slider_interval(int) to authenticated;
