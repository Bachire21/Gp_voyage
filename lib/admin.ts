import { supabase } from "@/lib/supabase";

export type GpStatus = "pending" | "in_review" | "needs_info" | "approved" | "rejected";

export const GP_STATUS_LABEL: Record<GpStatus, string> = {
  pending: "En attente",
  in_review: "En cours de vérification",
  needs_info: "Informations complémentaires demandées",
  approved: "Validé",
  rejected: "Refusé",
};
export const GP_STATUS_ORDER: GpStatus[] = ["pending", "in_review", "needs_info", "approved", "rejected"];
export const GP_KIND_LABEL: Record<string, string> = { independent: "GP indépendant", company_member: "Membre d'une entreprise" };

export type GpListItem = {
  user_id: string;
  full_name: string;
  avatar_path: string | null;
  avatar_url: string | null;
  kind: string;
  business_name: string | null;
  company_name: string | null;
  status: GpStatus;
  submitted_at: string;
  city: string | null;
  country: string | null;
};

export type GpDetail = GpListItem & {
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  phone: string | null;
  member_since: string;
  manager_email: string | null;
  bio_pro: string;
  admin_message: string | null;
  decided_at: string | null;
  decided_by_name: string | null;
  documents: { id_doc_path: string | null; selfie_path: string | null; ticket_path: string | null; sent_at: string } | null;
  history: { action: string; message: string | null; admin: string | null; at: string }[];
};

export type Dashboard = {
  users_total: number; clients: number; gps_approved: number;
  gp_pending: number; gp_in_review: number; gp_needs_info: number; gp_rejected: number;
  trips_open: number; requests_total: number; requests_open: number; requests_active: number; requests_delivered: number;
  reports_open: number;
};

export const ACTION_LABEL: Record<string, string> = {
  gp_submitted: "Dossier déposé",
  gp_resubmitted: "Dossier complété par le candidat",
  gp_review_started: "Examen commencé",
  gp_approve: "Compte validé",
  gp_reject: "Compte refusé",
  gp_request_info: "Informations demandées",
};

// Les droits sont vérifiés dans la base (fonctions et règles RLS) ; ce contrôle ne sert qu'à l'affichage.
export async function fetchIsAdmin(uid: string): Promise<boolean> {
  const { data } = await supabase().from("profiles").select("role").eq("id", uid).maybeSingle();
  return data?.role === "admin";
}

export async function rpcAdmin<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase().rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

// Lien signé de 2 minutes vers un document privé (le droit de lecture est contrôlé par le stockage).
export async function openPrivateDoc(path: string): Promise<void> {
  const { data, error } = await supabase().storage.from("identity").createSignedUrl(path, 120);
  if (error || !data) throw new Error("Document introuvable ou accès refusé");
  window.open(data.signedUrl, "_blank", "noopener");
}
