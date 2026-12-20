import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata = { title: "À propos · GP VOYAGE" };

export default function APropos() {
  return (
    <main className="stack legal">
      <Link href="/profil" className="back"><ArrowLeft size={20} aria-hidden="true" /> Retour</Link>
      <h1>À propos de GP Voyage</h1>
      <p>GP Voyage met en relation des clients qui souhaitent envoyer un colis et des voyageurs qui se rendent entre le Maroc et le Sénégal. Le voyageur transporte le colis dans ses bagages, au tarif au kilo qu&apos;il annonce.</p>
      <p>Les voyageurs doivent faire vérifier leur identité par l&apos;administration avant de publier un trajet. Leurs documents ne sont jamais affichés publiquement.</p>
      <p>GP Voyage n&apos;est pas transporteur : la plateforme facilite la mise en relation.</p>
      <Link href="/conditions" className="inline-link">Conditions d&apos;utilisation</Link>
      <Link href="/confidentialite" className="inline-link">Politique de confidentialité</Link>
    </main>
  );
}
