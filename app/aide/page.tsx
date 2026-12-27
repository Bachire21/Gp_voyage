import Link from "next/link";
import SupportContact from "@/components/SupportContact";
import { ArrowLeft } from "lucide-react";

export const metadata = { title: "Aide et assistance · GP VOYAGE" };

const FAQ: { q: string; a: string }[] = [
  {
    q: "Comment envoyer un colis ?",
    a: "Touchez « Envoyer un colis » sur l'accueil : décrivez votre colis (sens, poids, contenu, valeur déclarée), choisissez un voyageur compatible, puis envoyez la demande. Vous pouvez aussi parcourir les voyageurs avec « Trouver un GP » et leur envoyer une demande depuis leur fiche. Le voyageur accepte ou refuse. Vous suivez ensuite la demande dans « Mes colis » et vous échangez avec lui par messages.",
  },
  {
    q: "À quoi servent les codes et les QR codes ?",
    a: "Le colis change de mains deux fois, et chaque remise est validée par un code à 6 chiffres (aussi en QR code), visible uniquement par le client. Remise 1 : vous montrez votre QR code au GP quand vous lui remettez le colis ; il le scanne ou saisit le code. Remise 2 : vous donnez le code de livraison à votre destinataire, qui le remet au GP à la réception. Ne donnez jamais un code avant d'avoir remis ou reçu le colis.",
  },
  {
    q: "Que se passe-t-il si le GP ne répond pas ?",
    a: "Au bout de 48 heures sans réponse, votre demande est annulée automatiquement, sans frais, et vous pouvez choisir un autre GP. Vous pouvez discuter avec le GP dès l'envoi de la demande.",
  },
  {
    q: "Comment annuler une demande ?",
    a: "Ouvrez le colis dans « Mes colis » et touchez « Annuler la demande ». C'est possible tant que le GP n'a pas pris le colis en charge. Les règles détaillées sont dans la page Annulation, remise et réclamations.",
  },
  {
    q: "Que puis-je transporter ?",
    a: "Les objets illégaux, dangereux ou soumis à restriction sont interdits (armes, stupéfiants, médicaments sur ordonnance, argent liquide, contrefaçons…). Le voyageur peut refuser tout colis qu'il ne peut pas contrôler. Voir la page Annulation, remise et réclamations.",
  },
  {
    q: "Le paiement en ligne est-il disponible ?",
    a: "Non, pas encore. Il n'est pas actif pour le moment sur GP Voyage.",
  },
  {
    q: "Comment signaler un problème ?",
    a: "Ouvrez le colis concerné dans « Mes colis », touchez « Signaler un problème », choisissez le type de problème et décrivez-le. L'autre personne et l'équipe GP VOYAGE sont alertées, et vous suivez le statut dans « Mes signalements ».",
  },
  {
    q: "Mes informations sont-elles protégées ?",
    a: "Votre e-mail et votre téléphone ne sont jamais affichés sur votre profil. Vous choisissez dans les paramètres si votre ville et votre date d'inscription sont visibles. Voir la politique de confidentialité.",
  },
];

export default function Aide() {
  return (
    <main className="stack">
      <Link href="/profil" className="back"><ArrowLeft size={20} aria-hidden="true" /> Retour</Link>
      <h1>Aide et assistance</h1>
      <div className="card faq">
        {FAQ.map((f) => (
          <details key={f.q}>
            <summary>{f.q}</summary>
            <p>{f.a}</p>
          </details>
        ))}
      </div>
      <SupportContact title="Nous contacter" />
      <div className="stack">
        <Link href="/politique-colis" className="inline-link">Annulation, remise et réclamations</Link>
        <Link href="/conditions" className="inline-link">Conditions d&apos;utilisation</Link>
        <Link href="/confidentialite" className="inline-link">Politique de confidentialité</Link>
      </div>
    </main>
  );
}
