import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = { title: "Aide et assistance · GP VOYAGE" };

const FAQ: { q: string; a: string }[] = [
  {
    q: "Comment envoyer un colis ?",
    a: "Ouvrez « Trouver un GP », choisissez le sens du trajet, la date et le poids, puis sélectionnez un voyageur. Envoyez-lui votre demande avec le poids et la description du colis. Il peut l'accepter ou la refuser. Vous suivez ensuite la demande dans « Mes colis » et vous pouvez échanger avec lui par messages.",
  },
  {
    q: "À quoi sert le code de livraison ?",
    a: "Chaque colis accepté reçoit un code à 4 chiffres, visible uniquement par l'expéditeur. Vous le communiquez au destinataire, qui le donne au voyageur à la remise du colis. Le voyageur le saisit pour confirmer la livraison.",
  },
  {
    q: "Que puis-je transporter ?",
    a: "Les objets illégaux, dangereux ou soumis à restriction sont interdits. Le voyageur peut refuser tout colis qu'il ne peut pas contrôler. Consultez les conditions d'utilisation pour les détails.",
  },
  {
    q: "Le paiement en ligne est-il disponible ?",
    a: "Non, pas encore. Il n'est pas actif pour le moment sur GP Voyage.",
  },
  {
    q: "Comment signaler un problème ?",
    a: "Ouvrez le colis concerné dans « Mes colis » et utilisez le bouton de signalement. L'administration est alertée.",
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
      <div className="stack">
        <Link href="/conditions" className="inline-link">Conditions d&apos;utilisation</Link>
        <Link href="/confidentialite" className="inline-link">Politique de confidentialité</Link>
      </div>
    </main>
  );
}
