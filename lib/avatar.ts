import type { SupabaseClient } from "@supabase/supabase-js";

// La photo enregistrée dans GP Voyage passe avant la photo Google éventuelle.
export function avatarUrl(sb: SupabaseClient, path: string | null | undefined, external?: string | null) {
  return path ? sb.storage.from("avatars").getPublicUrl(path).data.publicUrl : external ?? null;
}

// Envoie la photo, met à jour le profil, puis supprime l'ancienne (un nouveau nom évite les caches périmés).
export async function saveAvatar(sb: SupabaseClient, uid: string, blob: Blob, oldPath?: string | null) {
  const path = `${uid}/avatar-${Date.now()}.jpg`;
  const up = await sb.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" });
  if (up.error) throw new Error(up.error.message);
  const upd = await sb.from("profiles").update({ avatar_path: path, avatar_url: null }).eq("id", uid);
  if (upd.error) throw new Error(upd.error.message);
  if (oldPath) await sb.storage.from("avatars").remove([oldPath]);
  return path;
}

// Retire la photo (celle de GP Voyage comme celle de Google).
export async function removeAvatar(sb: SupabaseClient, uid: string, oldPath: string | null) {
  const upd = await sb.from("profiles").update({ avatar_path: null, avatar_url: null }).eq("id", uid);
  if (upd.error) throw new Error(upd.error.message);
  if (oldPath) await sb.storage.from("avatars").remove([oldPath]);
}
