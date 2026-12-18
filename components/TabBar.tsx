import Link from "next/link";

export default function TabBar() {
  return (
    <nav className="tabbar" aria-label="Navigation principale">
      <Link href="/">Accueil</Link>
      <Link href="/publier">Je voyage</Link>
      <Link href="/mes-colis">Mes colis</Link>
      <Link href="/connexion">Compte</Link>
    </nav>
  );
}
