-- GP VOYAGE – 021 : le GP modifie sa présentation professionnelle sans redéposer son dossier.
-- À coller dans Supabase > SQL Editor (traduction du navigateur désactivée). Relançable sans risque.
-- Le statut de vérification ne change pas : seule la présentation (bio_pro) est mise à jour.

create or replace function gp_update_bio(p_bio text) returns void
language plpgsql security definer set search_path = public as $$
declare v_bio text := trim(coalesce(p_bio, ''));
begin
  if auth.uid() is null then raise exception 'Connexion requise'; end if;
  if char_length(v_bio) < 20 then raise exception 'La présentation doit faire au moins 20 caractères'; end if;
  if char_length(v_bio) > 1000 then raise exception 'La présentation est limitée à 1000 caractères'; end if;
  update gp_profiles set bio_pro = v_bio where user_id = auth.uid();
  if not found then raise exception 'Aucun dossier GP : déposez d''abord votre dossier'; end if;
end $$;
revoke all on function gp_update_bio(text) from public, anon;
grant execute on function gp_update_bio(text) to authenticated;
