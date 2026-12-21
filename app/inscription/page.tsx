import Link from "next/link";
import { ChevronRight, Package, Plane } from "lucide-react";

export const metadata = { title: "Créer un compte · GP VOYAGE" };

export default function Inscription() {
  return (
    <main className="stack">
      <h1>Créer un compte</h1>
      <p className="muted">Choisissez le type de compte qui vous correspond.</p>

      <Link href="/inscription/client" className="card choice">
        <span className="choice-icon" aria-hidden="true"><Package size={26} /></span>
        <span className="choice-body">
          <strong>Créer un compte Client</strong>
          <span className="muted">Vous souhaitez envoyer ou recevoir des colis ? Rejoignez GP Voyage.</span>
          <span className="btn choice-btn">S&apos;inscrire comme Client</span>
        </span>
        <ChevronRight size={20} aria-hidden="true" className="choice-chev" />
      </Link>

      <Link href="/inscription/gp" className="card choice">
        <span className="choice-icon" aria-hidden="true"><Plane size={26} /></span>
        <span className="choice-body">
          <strong>Devenir Voyageur GP</strong>
          <span className="muted">Vous voyagez entre le Maroc et le Sénégal et souhaitez proposer vos services ? Rejoignez les voyageurs GP.</span>
          <span className="btn choice-btn">Devenir Voyageur GP</span>
        </span>
        <ChevronRight size={20} aria-hidden="true" className="choice-chev" />
      </Link>

      <Link href="/connexion" className="text-link">J&apos;ai déjà un compte : me connecter</Link>
    </main>
  );
}
