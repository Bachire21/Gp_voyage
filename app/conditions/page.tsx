import Link from "next/link";
import SupportContact from "@/components/SupportContact";

export const metadata = { title: "Conditions d'utilisation · GP VOYAGE" };

export default function Conditions() {
  return (
    <main className="stack legal">
      <h1>Conditions d&apos;utilisation</h1>
      <div className="notice">Version provisoire, à faire relire par un juriste avant l&apos;ouverture au public.</div>
      <h2>1. Objet</h2>
      <p>GP Voyage met en relation des clients qui souhaitent envoyer un colis et des voyageurs (« GP ») qui se rendent entre le Maroc et le Sénégal. GP Voyage n&apos;est pas transporteur : la plateforme facilite la mise en relation.</p>
      <h2>2. Comptes</h2>
      <p>Les informations fournies à l&apos;inscription doivent être exactes. Chaque compte est personnel. Un compte Client ne permet pas de publier d&apos;annonces : le statut de voyageur GP exige une vérification d&apos;identité par l&apos;administration.</p>
      <h2>3. Colis</h2>
      <p>Il est interdit de faire transporter des objets illégaux, dangereux ou soumis à restriction (armes, stupéfiants, produits inflammables, contrefaçons, argent liquide en grande quantité, etc.). Le voyageur peut refuser tout colis qu&apos;il ne peut pas contrôler.</p>
      <h2>4. Responsabilités</h2>
      <p>GP Voyage est un intermédiaire : le transport est assuré par le GP, qui s&apos;engage envers le client. Les règles d&apos;annulation, de remise sécurisée du colis, de responsabilité, de remboursement et de réclamation sont détaillées dans la page <Link href="/politique-colis" className="inline-link">Annulation, remise et réclamations</Link>, valable au Maroc comme au Sénégal.</p>
      <h2>5. Suspension</h2>
      <p>L&apos;administration peut suspendre un compte en cas de fraude, de comportement abusif ou de non-respect des présentes conditions.</p>
      <h2>6. Contact</h2>
      <SupportContact fallback={<p>[Adresse de contact à renseigner par l&apos;éditeur]</p>} />
    </main>
  );
}
