"use client";

import { useEffect, useState } from "react";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { PublicSettings, fetchPublicSettings } from "@/lib/events";

// Coordonnées d'assistance saisies par l'administration (jamais inventées : rien ne s'affiche tant qu'elles ne sont pas renseignées).
export default function SupportContact({ fallback, title }: { fallback?: React.ReactNode; title?: string }) {
  const [s, setS] = useState<PublicSettings | null>(null);
  useEffect(() => { fetchPublicSettings().then(setS); }, []);
  const email = s?.support_email, phone = s?.support_phone, wa = s?.support_whatsapp;
  if (!email && !phone && !wa) return <>{fallback ?? null}</>;
  return (
    <div className="stack support">
      {title && <h2>{title}</h2>}
      {email && <a className="inline-link" href={`mailto:${email}`}><Mail size={16} aria-hidden="true" /> {email}</a>}
      {phone && <a className="inline-link" href={`tel:${phone}`}><Phone size={16} aria-hidden="true" /> {phone}</a>}
      {wa && <a className="inline-link" href={`https://wa.me/${wa.replace(/\D/g, "")}`} target="_blank" rel="noopener"><MessageCircle size={16} aria-hidden="true" /> WhatsApp {wa}</a>}
    </div>
  );
}
