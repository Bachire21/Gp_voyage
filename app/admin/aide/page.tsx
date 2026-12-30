"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BadgeCheck, CalendarDays, FileText, Info, LifeBuoy, Mail, MessageCircle, Phone, Settings, ShieldAlert } from "lucide-react";
import { fetchPublicSettings, type PublicSettings } from "@/lib/events";

const GUIDES: { href: string; Icon: typeof Info; title: string; text: string }[] = [
  { href: "/admin/gp", Icon: BadgeCheck, title: "Valider un voyageur GP", text: "Ouvrez le dossier, vérifiez l'identité et les informations, puis validez, demandez un complément ou refusez. Le GP ne peut publier qu'après validation." },
  { href: "/admin/reclamations", Icon: ShieldAlert, title: "Traiter une réclamation", text: "Lisez le signalement, répondez par écrit : la réponse est envoyée à la personne concernée, puis clôturez." },
  { href: "/admin/evenements", Icon: CalendarDays, title: "Publier un événement", text: "Créez une annonce (fête, nouveauté…) avec ses dates et son public : elle défile dans l'en-tête de l'application." },
  { href: "/admin/contenu", Icon: FileText, title: "Modifier la bannière d'accueil", text: "Ajoutez, ordonnez ou masquez les diapositives de l'accueil client." },
  { href: "/admin/parametres", Icon: Settings, title: "Réglages de la plateforme", text: "Contact d'assistance, documents GP obligatoires ou non, message d'information." },
];

// Aide et informations pour l'administrateur. Le contact affiché vient des Paramètres : rien n'est inventé.
export default function AdminAide() {
  const [s, setS] = useState<PublicSettings | null>(null);
  useEffect(() => { fetchPublicSettings().then(setS); }, []);
  const hasContact = !!(s && (s.support_email || s.support_phone || s.support_whatsapp));
  const wa = s?.support_whatsapp?.replace(/[^\d]/g, "");

  return (
    <div className="stack">
      <h1>Aide et informations</h1>
      <section className="card stack">
        <h2><LifeBuoy size={20} aria-hidden="true" /> Besoin d&apos;aide ?</h2>
        <p className="muted">Les actions les plus fréquentes de l&apos;administration :</p>
        <ul className="stack" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {GUIDES.map(({ href, Icon, title, text }) => (
            <li key={href}>
              <Link href={href} className="menu-item"><Icon size={20} aria-hidden="true" /><span><strong>{title}</strong><br /><small className="muted">{text}</small></span></Link>
            </li>
          ))}
        </ul>
      </section>
      <section className="card stack">
        <h2>Contact d&apos;assistance</h2>
        {s === null ? <p className="muted">Chargement…</p> : hasContact ? (
          <div className="stack">
            {s.support_email && <a className="inline-link" href={`mailto:${s.support_email}`}><Mail size={16} aria-hidden="true" /> {s.support_email}</a>}
            {s.support_phone && <a className="inline-link" href={`tel:${s.support_phone}`}><Phone size={16} aria-hidden="true" /> {s.support_phone}</a>}
            {wa && <a className="inline-link" href={`https://wa.me/${wa}`} target="_blank" rel="noopener"><MessageCircle size={16} aria-hidden="true" /> WhatsApp : {s.support_whatsapp}</a>}
          </div>
        ) : (
          <p className="muted">Aucun contact n&apos;est encore renseigné. Ajoutez-le dans <Link href="/admin/parametres" className="inline-link">Paramètres</Link> : il sera affiché aux utilisateurs dans « Aide & Support ».</p>
        )}
      </section>
      <section id="apropos" className="card stack">
        <h2><Info size={20} aria-hidden="true" /> À propos de SAMA-GP</h2>
        <p>SAMA-GP met en relation des clients qui veulent envoyer un colis et des voyageurs (GP) qui se rendent entre le Maroc et le Sénégal. La plateforme n&apos;encaisse aucun paiement : le règlement se fait directement entre le client et le voyageur.</p>
        <p className="muted">Trois espaces séparés : Client, Travailleur GP et Administration. Les pièces d&apos;identité des GP ne sont jamais publiques.</p>
        <div className="stack">
          <a href="/a-propos" target="_blank" rel="noopener" className="inline-link">Page « À propos » publique</a>
          <a href="/conditions" target="_blank" rel="noopener" className="inline-link">Conditions d&apos;utilisation</a>
          <a href="/confidentialite" target="_blank" rel="noopener" className="inline-link">Politique de confidentialité</a>
          <a href="/aide" target="_blank" rel="noopener" className="inline-link">Aide vue par les utilisateurs</a>
        </div>
      </section>
    </div>
  );
}
